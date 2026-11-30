"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  ArrowLeft,
  User,
  ShieldCheck,
  Sparkle,
  Camera,
  Trash,
  Crop,
  Headset,
  UsersThree,
  SignOut,
} from "@phosphor-icons/react";
import { matrixService } from "@/lib/matrix/instance";
import { markOnboardingCompleted } from "@/lib/onboarding";
import { performLogout } from "@/features/auth/logout";
import { useEchoApi } from "@/lib/api/echoApi";
import { useUiStore } from "@/stores/uiStore";
import { useOnboardingStore } from "@/stores/onboardingStore";
import { useProfileStore } from "@/stores/profileStore";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import ImageEditor from "@/components/media/ImageEditor";
import { getProfileMock } from "@/lib/profile/profileMock";

type Step = "welcome" | "profile";

export default function OnboardingScreen({
  onComplete,
}: {
  /** Chamado quando o onboarding é concluído com sucesso. */
  onComplete: () => void;
}) {
  const [step, setStep] = useState<Step>("welcome");
  const [nickname, setNickname] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Avatar states
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [rawAvatarUrl, setRawAvatarUrl] = useState<string | null>(null);
  const [avatarEditorOpen, setAvatarEditorOpen] = useState(false);

  // Banner states
  const [bannerFile, setBannerFile] = useState<File | null>(null);
  const [bannerPreview, setBannerPreview] = useState<string | null>(null);
  const [rawBannerUrl, setRawBannerUrl] = useState<string | null>(null);
  const [bannerEditorOpen, setBannerEditorOpen] = useState(false);

  const avatarInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);

  const myUserId = useUiStore((s) => s.myUserId);
  const onboardingDone = useOnboardingStore((s) => s.completed);

  // Se já foi concluído, não renderizar (defensivo)
  const notifiedRef = useRef(false);
  useEffect(() => {
    if (onboardingDone && !notifiedRef.current) {
      notifiedRef.current = true;
      onComplete();
    }
  }, [onboardingDone, onComplete]);

  // Pré-preenche o nickname e avatar uma única vez por usuário, sem sobrescrever edições manuais
  const prefilledUserRef = useRef<string | null>(null);
  useEffect(() => {
    if (!myUserId || prefilledUserRef.current === myUserId) return;
    prefilledUserRef.current = myUserId;

    const loadCurrentProfile = async () => {
      try {
        const currentName = await matrixService.getDisplayName(myUserId);
        if (currentName) {
          setNickname((prev) => (prev.trim() ? prev : currentName));
        }
        const storeAvatar = useProfileStore.getState().appwriteAvatarUrl ?? useProfileStore.getState().avatarUrl;
        if (storeAvatar) {
          setAvatarPreview((prev) => prev ?? storeAvatar);
        }
      } catch {
        // ignore falha defensiva
      }
    };
    void loadCurrentProfile();
  }, [myUserId]);

  // Limpeza de Object URLs ao desmontar
  useEffect(() => {
    return () => {
      if (rawAvatarUrl) URL.revokeObjectURL(rawAvatarUrl);
      if (avatarPreview && avatarPreview.startsWith("blob:")) URL.revokeObjectURL(avatarPreview);
      if (rawBannerUrl) URL.revokeObjectURL(rawBannerUrl);
      if (bannerPreview && bannerPreview.startsWith("blob:")) URL.revokeObjectURL(bannerPreview);
    };
  }, [rawAvatarUrl, avatarPreview, rawBannerUrl, bannerPreview]);

  const handleAvatarSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Selecione um arquivo de imagem válido.");
      return;
    }
    const url = URL.createObjectURL(file);
    if (rawAvatarUrl) URL.revokeObjectURL(rawAvatarUrl);
    setRawAvatarUrl(url);
    setAvatarEditorOpen(true);
    e.target.value = "";
  };

  const handleAvatarConfirm = (croppedFile: File) => {
    setAvatarFile(croppedFile);
    if (avatarPreview && avatarPreview.startsWith("blob:")) {
      URL.revokeObjectURL(avatarPreview);
    }
    setAvatarPreview(URL.createObjectURL(croppedFile));
    setAvatarEditorOpen(false);
  };

  const handleBannerSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("Selecione um arquivo de imagem válido.");
      return;
    }
    const url = URL.createObjectURL(file);
    if (rawBannerUrl) URL.revokeObjectURL(rawBannerUrl);
    setRawBannerUrl(url);
    setBannerEditorOpen(true);
    e.target.value = "";
  };

  const handleBannerConfirm = (croppedFile: File) => {
    setBannerFile(croppedFile);
    if (bannerPreview && bannerPreview.startsWith("blob:")) {
      URL.revokeObjectURL(bannerPreview);
    }
    setBannerPreview(URL.createObjectURL(croppedFile));
    setBannerEditorOpen(false);
  };

  const echoApi = useEchoApi();

  const handleSubmit = useCallback(async () => {
    if (!nickname.trim()) return;
    if (!myUserId) return;

    setIsLoading(true);
    setError(null);

    try {
      let finalAvatarUrl: string | null = avatarPreview && !avatarPreview.startsWith("blob:") ? avatarPreview : null;
      let finalBannerUrl: string | null = bannerPreview && !bannerPreview.startsWith("blob:") ? bannerPreview : null;

      if (avatarFile) {
        finalAvatarUrl = await echoApi.uploadChatMedia(avatarFile);
      }
      if (bannerFile) {
        finalBannerUrl = await echoApi.uploadChatMedia(bannerFile);
      }

      await matrixService.setDisplayName(nickname.trim());

      if (finalAvatarUrl) {
        await matrixService.setAvatarUrl(finalAvatarUrl);
      }

      // Sincroniza avatar e dados com Profile API (Postgres)
      try {
        if (typeof (echoApi as any)?.patchGlobalProfile === "function") {
          await echoApi.patchGlobalProfile({
            avatarUrl: finalAvatarUrl ?? undefined,
            bannerUrl: finalBannerUrl ?? undefined,
            nickname: nickname.trim(),
          });
        }
      } catch (profileErr) {
        console.warn("[OnboardingScreen] Falha ao sincronizar profile Postgres:", profileErr);
      }

      // Atualiza store imediatamente
      useProfileStore.getState().setDisplayName(nickname.trim());
      useProfileStore.getState().setNickname(nickname.trim());
      if (finalAvatarUrl) {
        useProfileStore.getState().setAvatarUrl(finalAvatarUrl);
        useProfileStore.getState().setAppwriteAvatarUrl(finalAvatarUrl);
      }
      if (finalBannerUrl) {
        useProfileStore.getState().setBannerUrl(finalBannerUrl);
        useProfileStore.getState().setAppwriteBannerUrl(finalBannerUrl);
      }
      await useProfileStore.getState().loadProfile();

      markOnboardingCompleted(myUserId ?? undefined);
      useOnboardingStore.getState().setCompleted(true);
    } catch {
      setError("Não foi possível salvar o perfil. Tente novamente.");
    } finally {
      setIsLoading(false);
    }
  }, [nickname, myUserId, avatarFile, avatarPreview, bannerFile, bannerPreview, echoApi]);

  const handleSwitchAccount = useCallback(async () => {
    await performLogout();
  }, []);

  const effectiveHandle = myUserId ? myUserId.replace(/^@/, "").split(":")[0] : "";
  const profileMock = useMemo(() => getProfileMock(myUserId, nickname), [myUserId, nickname]);

  if (onboardingDone) {
    return null;
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#0b0e14] p-4 font-ui relative overflow-hidden select-none">
      {/* Brilho sutil de fundo Echo Teal Glow */}
      <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[520px] h-[520px] bg-[#0FB9A8]/5 rounded-full blur-3xl pointer-events-none" />

      {/* Container Principal seguindo Padrão Guild Modal (GEMINI.md Seção 4) */}
      <div className="w-full sm:max-w-[480px] max-h-[90vh] overflow-y-auto scrollbar-thin rounded-2xl border border-white/[0.08] bg-[#12161f] shadow-2xl animate-in fade-in-0 zoom-in-95 duration-150 p-0 gap-0 relative z-10 flex flex-col">
        {/* Cabeçalho Superior Fixo */}
        <div className="relative p-6 pb-4 border-b border-white/[0.06] flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-acc text-bg flex items-center justify-center font-display font-bold text-sm shadow-md shadow-acc/20 shrink-0">
              {step === "welcome" ? (
                <Sparkle size={20} weight="bold" />
              ) : (
                <User size={20} weight="bold" />
              )}
            </div>
            <div>
              <h1 className="font-display text-lg font-semibold text-txt">
                {step === "welcome" ? "Bem-vindo ao Echo" : "Configurar seu perfil"}
              </h1>
              <p className="text-xs text-mut/80 mt-0.5">
                {step === "welcome"
                  ? "Seu novo espaço seguro para conversar e reunir comunidades."
                  : "Escolha sua foto e como você vai aparecer para os outros."}
              </p>
            </div>
          </div>
          <span className="shrink-0 rounded-full border border-white/[0.08] bg-white/[0.04] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-mut">
            {step === "welcome" ? "Etapa 1 de 2" : "Etapa 2 de 2"}
          </span>
        </div>

        {/* Conteúdo Dinâmico por Etapa */}
        <div className="p-6 space-y-5">
          {step === "welcome" && (
            <div className="space-y-4">
              <p className="text-txt/90 text-sm leading-relaxed">
                O Echo combina ergonomia moderna com a privacidade de uma rede segura e descentralizada. Em poucos segundos seu perfil estará pronto:
              </p>

              <div className="grid grid-cols-1 gap-2.5 pt-1">
                <div className="flex items-center gap-3 text-sm text-mut bg-white/[0.03] p-3.5 rounded-xl border border-white/[0.06]">
                  <UsersThree size={20} weight="bold" className="text-acc shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-txt">Guildas, Canais e Mensagens Diretas</p>
                    <p className="text-[11px] text-mut/70">Converse em tempo real, envie arquivos, áudios e descubra novas pessoas.</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 text-sm text-mut bg-white/[0.03] p-3.5 rounded-xl border border-white/[0.06]">
                  <Headset size={20} weight="bold" className="text-acc shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-txt">Voz e Vídeo em HD (LiveKit SFU)</p>
                    <p className="text-[11px] text-mut/70">Chamadas com supressão de ruído, transmissão de tela e webcam simultânea.</p>
                  </div>
                </div>

                <div className="flex items-center gap-3 text-sm text-mut bg-white/[0.03] p-3.5 rounded-xl border border-white/[0.06]">
                  <ShieldCheck size={20} weight="bold" className="text-acc shrink-0" />
                  <div>
                    <p className="text-xs font-semibold text-txt">Privacidade e Rede Descentralizada</p>
                    <p className="text-[11px] text-mut/70">
                      Conectado em <span className="font-mono text-txt/80">echo.litteris.online</span> sem rastreamento comercial.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {step === "profile" && (
            <div className="space-y-5">
              {/* Hero Preview Interativo (Banner + Avatar Sobreposto - Padrão Guild Modal) */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-mut/80 px-0.5">
                  <span>Prévia do Perfil</span>
                  <span className="text-[10px] font-normal lowercase tracking-normal text-mut/50">
                    Clique na foto ou banner para alterar
                  </span>
                </div>

                <div className="relative rounded-2xl overflow-hidden border border-white/[0.08] bg-[#0b0e14] shadow-inner group/hero">
                  {/* Área do Banner (16:9) */}
                  <div
                    onClick={() => bannerInputRef.current?.click()}
                    className="relative h-32 w-full cursor-pointer overflow-hidden group/banner flex items-center justify-center transition-all"
                    style={bannerPreview ? undefined : profileMock.bannerStyle}
                    title="Clique para adicionar ou trocar banner"
                  >
                    {bannerPreview ? (
                      <img
                        src={bannerPreview}
                        alt="Banner do perfil"
                        className="w-full h-full object-cover group-hover/banner:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <>
                        <div
                          className="absolute inset-0 opacity-[0.04] pointer-events-none"
                          style={{
                            backgroundImage: "radial-gradient(circle at 2px 2px, white 1px, transparent 0)",
                            backgroundSize: "24px 24px",
                          }}
                        />
                        <div className="relative z-10 flex flex-col items-center justify-center text-white/80 gap-1.5 transition-colors group-hover/banner:text-white">
                          <div className="p-2 rounded-xl bg-black/40 border border-white/10 backdrop-blur-sm group-hover/banner:bg-black/60 group-hover/banner:border-acc/40 transition-all shadow-md">
                            <Camera size={18} className="group-hover/banner:text-acc transition-colors" />
                          </div>
                          <span className="text-[11px] font-medium drop-shadow">Adicionar banner (16:9)</span>
                        </div>
                      </>
                    )}

                    {/* Overlay do Banner no Hover */}
                    {bannerPreview && (
                      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover/banner:opacity-100 flex items-center justify-center gap-2 transition-opacity">
                        <span className="px-3 py-1.5 rounded-xl bg-black/60 text-xs font-medium text-white backdrop-blur-md flex items-center gap-1.5 border border-white/10">
                          <Camera size={14} /> Trocar banner
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setBannerFile(null);
                            setBannerPreview(null);
                          }}
                          className="cursor-pointer p-1.5 rounded-xl bg-red-500/20 text-red-300 hover:bg-red-500/40 transition-colors"
                          title="Remover banner"
                        >
                          <Trash size={14} />
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Avatar Sobreposto (-mt-9) com Iniciais Dinâmicas em Tempo Real */}
                  <div className="px-5 pb-3.5 -mt-9 flex items-end justify-between relative z-10">
                    <div
                      onClick={() => avatarInputRef.current?.click()}
                      className="relative h-20 w-20 rounded-2xl border-4 border-[#12161f] bg-[#161b26] cursor-pointer shadow-xl overflow-hidden group/avatar flex items-center justify-center shrink-0"
                      title="Clique para escolher e recortar sua foto"
                    >
                      {avatarPreview ? (
                        <img
                          src={avatarPreview}
                          alt="Foto do perfil"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div
                          className="w-full h-full flex items-center justify-center font-display text-2xl font-bold tracking-wider text-white select-none shadow-inner"
                          style={profileMock.avatarStyle}
                        >
                          <span>{profileMock.initials}</span>
                        </div>
                      )}

                      {/* Overlay do Avatar no Hover */}
                      <div className="absolute inset-0 bg-black/60 opacity-0 group-hover/avatar:opacity-100 flex flex-col items-center justify-center gap-1 text-white transition-opacity">
                        <Camera size={18} weight="bold" />
                        <span className="text-[9px] font-bold uppercase tracking-wider">
                          {avatarPreview ? "Trocar" : "Foto"}
                        </span>
                      </div>
                    </div>

                    <div className="text-right pb-1 max-w-[240px] truncate">
                      <p className="font-semibold text-sm text-txt truncate">
                        {nickname.trim() || "Seu Nome"}
                      </p>
                      <p className="text-[11px] text-mut/70 truncate flex items-center justify-end gap-1">
                        @{effectiveHandle || "membro"}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Ações Auxiliares Visíveis de Foto */}
                <div className="flex items-center justify-center gap-3 pt-1 text-xs">
                  <button
                    type="button"
                    onClick={() => avatarInputRef.current?.click()}
                    className="text-acc hover:underline flex items-center gap-1.5 cursor-pointer font-medium"
                  >
                    <Camera size={14} weight="bold" />
                    <span>{avatarPreview ? "Alterar minha foto" : "Escolher foto"}</span>
                  </button>
                  {rawAvatarUrl && (
                    <>
                      <span className="text-mut/40">·</span>
                      <button
                        type="button"
                        onClick={() => setAvatarEditorOpen(true)}
                        className="text-mut hover:text-txt hover:underline flex items-center gap-1.5 cursor-pointer"
                      >
                        <Crop size={14} weight="bold" />
                        <span>Ajustar recorte</span>
                      </button>
                    </>
                  )}
                  {avatarPreview && (
                    <>
                      <span className="text-mut/40">·</span>
                      <button
                        type="button"
                        onClick={() => {
                          setAvatarFile(null);
                          setAvatarPreview(null);
                        }}
                        className="text-red-400 hover:text-red-300 hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <Trash size={14} weight="bold" />
                        <span>Remover</span>
                      </button>
                    </>
                  )}
                </div>

                {/* Inputs de arquivo ocultos acionados pelo clique no preview */}
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarSelected}
                  className="hidden"
                />
                <input
                  ref={bannerInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleBannerSelected}
                  className="hidden"
                />
              </div>

              {/* Campo Nome de Exibição */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="nickname" className="text-xs font-semibold uppercase tracking-wider text-mut">
                    Nome de exibição
                  </Label>
                  <span className="text-[11px] text-mut font-mono">{nickname.length}/64</span>
                </div>
                <Input
                  id="nickname"
                  type="text"
                  value={nickname}
                  onChange={(e) => {
                    setNickname(e.target.value);
                    if (error) setError(null);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !isLoading && nickname.trim()) {
                      void handleSubmit();
                    }
                  }}
                  placeholder="Seu nome ou apelido"
                  maxLength={64}
                  required
                  autoFocus
                  className="w-full rounded-xl border border-white/[0.08] bg-white/[0.03] px-3.5 py-2.5 text-sm text-txt outline-none placeholder:text-mut/50 focus:border-acc/50 focus:bg-white/[0.05] focus:ring-1 focus:ring-acc/30 hover:border-white/[0.15] transition-all"
                />
                <p className="text-[11px] text-mut/70">
                  Como você será visto por outros membros nos canais, amigos e conversas.
                </p>
              </div>

              {error && (
                <p role="alert" className="rounded-xl bg-red-500/10 border border-red-500/30 p-3 text-xs text-red-400 font-medium animate-in fade-in-50 duration-150 text-center">
                  {error}
                </p>
              )}
            </div>
          )}
        </div>

        {/* Rodapé de Ações seguindo Padrão Guild Modal */}
        <div className="p-6 pt-2 pb-6 border-t border-white/[0.06] flex items-center gap-3">
          {step === "welcome" ? (
            <>
              <button
                type="button"
                onClick={handleSwitchAccount}
                className="cursor-pointer flex-1 rounded-xl border border-white/[0.08] bg-white/[0.03] text-mut hover:text-txt hover:bg-white/[0.08] active:scale-95 transition-all py-2.5 text-xs font-medium flex items-center justify-center gap-1.5"
                title="Voltar para a tela de login com outra conta"
              >
                <SignOut size={14} weight="bold" />
                <span>Trocar conta</span>
              </button>
              <button
                type="button"
                onClick={() => setStep("profile")}
                className="cursor-pointer flex-1 rounded-xl bg-acc text-bg font-semibold shadow-lg shadow-acc/20 hover:bg-acc-press active:scale-95 transition-all flex items-center justify-center gap-2 py-2.5 text-sm"
              >
                <span>Avançar</span>
                <ArrowRight size={16} weight="bold" />
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setStep("welcome")}
                disabled={isLoading}
                className="cursor-pointer flex-1 rounded-xl border border-white/[0.08] bg-white/[0.03] text-txt hover:bg-white/[0.08] active:scale-95 transition-all py-2.5 text-sm font-medium flex items-center justify-center gap-1.5"
              >
                <ArrowLeft size={16} weight="bold" />
                <span>Voltar</span>
              </button>
              <button
                type="button"
                onClick={handleSubmit}
                disabled={isLoading || !nickname.trim()}
                className="cursor-pointer flex-1 rounded-xl bg-acc text-bg font-semibold shadow-lg shadow-acc/20 hover:bg-acc-press active:scale-95 transition-all flex items-center justify-center gap-2 py-2.5 text-sm disabled:opacity-50 disabled:pointer-events-none"
              >
                {isLoading ? "Salvando perfil…" : "Concluir e entrar"}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Editor Modal de Avatar (Alta Resolução 512x512) */}
      <ImageEditor
        open={avatarEditorOpen}
        imageSrc={rawAvatarUrl}
        title="Recortar foto de perfil"
        aspect={1}
        outputWidth={512}
        outputHeight={512}
        onConfirm={handleAvatarConfirm}
        onClose={() => setAvatarEditorOpen(false)}
        onSelectNewImage={(newFile) => {
          const url = URL.createObjectURL(newFile);
          if (rawAvatarUrl) URL.revokeObjectURL(rawAvatarUrl);
          setRawAvatarUrl(url);
        }}
      />

      {/* Editor Modal de Banner (Alta Resolução 1280x720) */}
      <ImageEditor
        open={bannerEditorOpen}
        imageSrc={rawBannerUrl}
        title="Recortar banner de perfil"
        aspect={16 / 9}
        outputWidth={1280}
        outputHeight={720}
        onConfirm={handleBannerConfirm}
        onClose={() => setBannerEditorOpen(false)}
        onSelectNewImage={(newFile) => {
          const url = URL.createObjectURL(newFile);
          if (rawBannerUrl) URL.revokeObjectURL(rawBannerUrl);
          setRawBannerUrl(url);
        }}
      />
    </main>
  );
}

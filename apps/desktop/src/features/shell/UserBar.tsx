import { useState, useMemo } from "react";
import { useUiStore } from "@/stores/uiStore";
import { useProfileStore } from "@/stores/profileStore";
import { useSettingsStore } from "@/stores/settingsStore";
import { audioEngine } from "@/lib/media/audioEngine";
import { useVoiceStore } from "@/stores/voiceStore";
import { useSyncStore } from "@/stores/syncStore";
import MxcImage from "@/components/media/MxcImage";
import { getProfileMock } from "@/lib/profile/profileMock";
import { Gear, Headphones, Microphone, MicrophoneSlash, Smiley, PhoneDisconnect, SpeakerHigh, Broadcast, SlidersHorizontal } from "@phosphor-icons/react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import AudioDeviceQuickMenu from "./AudioDeviceQuickMenu";
import PresenceQuickPopover from "./PresenceQuickPopover";
import DockQuickAccess from "./DockQuickAccess";
import { useGlobalVoiceShortcuts } from "@/features/voice/useGlobalVoiceShortcuts";

export interface UserBarProps {
  onOpenProfile?: () => void;
  onOpenSettings?: () => void;
  onOpenVoiceSettings?: () => void;
}

/**
 * Dock Central do Echo — Acesso rápido completo com status de chamada integrado.
 * Layout |___ : identidade à esquerda, card de voz ao centro, controles à direita.
 */
export default function UserBar({ onOpenProfile, onOpenSettings, onOpenVoiceSettings }: UserBarProps) {
  useGlobalVoiceShortcuts();
  const myUserId = useUiStore((s) => s.myUserId);
  const username = useProfileStore((s) => s.username);
  const nickname = useProfileStore((s) => s.nickname);
  const displayName = useProfileStore((s) => s.displayName);
  const avatarUrl = useProfileStore((s) => s.avatarUrl ?? s.appwriteAvatarUrl);
  const presence = useProfileStore((s) => s.presence);
  const customStatus = useProfileStore((s) => s.customStatus);

  const microphoneEnabled = useSettingsStore((s) => s.microphoneEnabled);
  const setMicrophoneEnabled = useSettingsStore((s) => s.setMicrophoneEnabled);
  const headphonesEnabled = useSettingsStore((s) => s.headphonesEnabled);
  const setHeadphonesEnabled = useSettingsStore((s) => s.setHeadphonesEnabled);

  const isConnected = useVoiceStore((s) => s.isConnected);
  const setSpeaking = useVoiceStore((s) => s.setSpeaking);
  const isSpeaking = useVoiceStore((s) => s.isSpeaking);
  const setParticipantMuted = useVoiceStore((s) => s.setParticipantMuted);
  const setParticipantDeafened = useVoiceStore((s) => s.setParticipantDeafened);

  const isUserSpeaking = isConnected && microphoneEnabled && headphonesEnabled && isSpeaking;

  const activeVoiceChannelName = useVoiceStore((s) => s.activeVoiceChannelName);
  const activeVoiceGuildName = useVoiceStore((s) => s.activeVoiceGuildName);
  const isConnecting = useVoiceStore((s) => s.isConnecting);
  const pingMs = useVoiceStore((s) => s.pingMs);
  const disconnectVoice = useVoiceStore((s) => s.disconnectVoice);
  const inputMode = useSettingsStore((s) => s.inputMode);
  const setInputMode = useSettingsStore((s) => s.setInputMode);

  const [audioQuickOpen, setAudioQuickOpen] = useState(false);
  const [presenceQuickOpen, setPresenceQuickOpen] = useState(false);
 const [quickAccessOpen, setQuickAccessOpen] = useState(false);

  const activeGuildId = useUiStore((s) => s.activeGuildId);
  const guildProfiles = useSyncStore((s) =>
    activeGuildId && activeGuildId !== "home" && myUserId ? s.guildMemberProfiles[activeGuildId] : undefined,
  );
  const myGuildNick = myUserId && guildProfiles ? guildProfiles[myUserId]?.nickname : null;

  const effectiveAvatar = avatarUrl;
  const effectiveHandle = username || myUserId?.replace(/^@/, "").split(":")[0] || "";
  const effectiveName = myGuildNick || nickname || displayName || effectiveHandle || "Usuário";
  const userTag = effectiveHandle ? `@${effectiveHandle}` : "";

  const presenceColor =
    presence === "dnd"
      ? "bg-dnd"
      : presence === "idle"
        ? "bg-idle"
        : presence === "offline"
          ? "bg-offline"
          : "bg-online";

  const userMock = useMemo(
    () => getProfileMock(myUserId, effectiveName),
    [myUserId, effectiveName],
  );

  const latencyLabel = pingMs < 60 ? "Excelente" : pingMs < 120 ? "Boa" : pingMs < 200 ? "Instável" : "Ruim";
  const latencyColor = pingMs < 60 ? "text-online" : pingMs < 120 ? "text-amber-400" : pingMs < 200 ? "text-orange-400" : "text-err";
  const barActive = (threshold: number, color: string) => pingMs < threshold ? color : "bg-white/[0.1]";

  return (
    <footer
      data-testid="user-bar"
      className="flex h-[56px] w-full shrink-0 items-center justify-between bg-surf/95 backdrop-blur-md border-t border-white/[0.08] text-txt z-30 select-none px-3 gap-3"
    >
      {/* ── Esquerda: Identidade ── */}
      <div className="flex min-w-0 items-center flex-1 gap-3 mr-3">
        <Popover open={presenceQuickOpen} onOpenChange={(v) => { setPresenceQuickOpen(v); if (v) setQuickAccessOpen(false); }}>
          <PopoverTrigger asChild>
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); setPresenceQuickOpen(true); }}
              title="Alterar status de presença"
              aria-label="Alterar status de presença"
              className="relative shrink-0 cursor-pointer outline-none active:scale-95 transition-all duration-200 rounded-lg hover:bg-white/[0.08] focus-visible:ring-2 focus-visible:ring-acc/50 p-0.5"
            >
              {effectiveAvatar ? (
                <MxcImage
                  mxcUrl={effectiveAvatar}
                  alt={effectiveName}
                  name={effectiveName}
                  userId={myUserId}
                  fallbackShape="circle"
                  className={`h-8 w-8 rounded-full object-cover transition-all duration-200 ${
                    isUserSpeaking
                      ? "ring-2 ring-online shadow-[0_0_8px_rgba(16,185,129,0.4)]"
                      : "ring-[1.5px] ring-white/[0.08]"
                  }`}
                  width={32}
                  height={32}
                />
              ) : (
                <div
                  className={`flex h-8 w-8 items-center justify-center rounded-full font-display text-xs font-bold text-white transition-all duration-200 ${
                    isUserSpeaking
                      ? "ring-2 ring-online shadow-[0_0_8px_rgba(16,185,129,0.4)]"
                      : "ring-[1.5px] ring-white/[0.08]"
                  }`}
                  style={userMock.avatarStyle}
                >
                  {userMock.initials}
                </div>
              )}
              <span
                className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-surf ${presenceColor}`}
                aria-hidden="true"
              />
            </button>
          </PopoverTrigger>
          <PopoverContent side="top" align="start" sideOffset={10} className="p-0 border-0 bg-transparent shadow-none w-auto">
            <PresenceQuickPopover onClose={() => setPresenceQuickOpen(false)} />
          </PopoverContent>
        </Popover>

        <button
          type="button"
          onClick={onOpenProfile}
          title="Abrir perfil"
          className="min-w-0 leading-tight text-left cursor-pointer group/name outline-none overflow-hidden rounded-md px-1.5 py-1 hover:bg-white/[0.06] transition-colors"
        >
          <p className="truncate text-[13px] font-semibold text-txt group-hover/name:text-acc transition-colors leading-snug" title={effectiveName}>
            {effectiveName}
          </p>
          {customStatus ? (
            <p className="truncate text-[11px] text-acc/90 flex items-center gap-1 font-medium leading-snug" title={customStatus.text}>
              {customStatus.emoji ? <Smiley size={12} weight="fill" className="shrink-0 text-acc/80" /> : null}
              <span className="truncate">{customStatus.text}</span>
            </p>
          ) : (
            <p className="truncate text-[11px] text-mut font-mono leading-snug" title={userTag}>{userTag}</p>
          )}
        </button>
      </div>

      {/* ── Centro: Card de Chamada (apenas quando conectado) ── */}
      {isConnected && (
        <div className="hidden md:flex items-center gap-3 px-4 py-2 rounded-lg bg-white/[0.04] border border-white/[0.06] mx-1 min-w-[260px] max-w-[340px] transition-all duration-200 hover:bg-white/[0.06]">
          {/* Indicador de conexão animado */}
          <div className="relative flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-online/15 text-online border border-online/25 shadow-[0_0_8px_rgba(16,185,129,0.15)]">
            {isConnecting ? (
              <Broadcast size={12} className="animate-spin text-warn" />
            ) : (
              <>
                <SpeakerHigh size={12} weight="fill" />
                <span className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-online animate-pulse shadow-[0_0_4px_rgba(16,185,129,0.6)]" />
              </>
            )}
          </div>

          {/* Canal e servidor */}
          <div className="flex flex-col min-w-0 leading-none flex-1 gap-0.5">
            <span className="truncate text-[11px] font-semibold text-online tracking-wide">
              {activeVoiceChannelName ?? "Canal de voz"}
            </span>
            {activeVoiceGuildName && (
              <span className="truncate text-[9px] text-mut/80 font-medium">{activeVoiceGuildName}</span>
            )}
          </div>

          {/* Separador vertical */}
          <div className="h-6 w-px bg-white/[0.08] shrink-0" />

          {/* Controles rápidos integrados */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Badge de modo: AUTO / PTT */}
            <button
              type="button"
              onClick={() => setInputMode(inputMode === "voice_activity" ? "push_to_talk" : "voice_activity")}
              className={`flex items-center gap-1 h-6 px-2 rounded-md text-[9px] font-bold uppercase tracking-wider border transition-all duration-150 active:scale-95 ${
                inputMode === "push_to_talk"
                  ? "bg-acc/15 text-acc border-acc/30 hover:bg-acc/25"
                  : "bg-white/[0.06] text-mut border-white/[0.1] hover:bg-white/[0.12] hover:text-txt"
              }`}
              title={inputMode === "push_to_talk" ? "Push-to-Talk ativo • Clique para alternar" : "Detecção automática ativa • Clique para alternar"}
            >
              <Microphone size={9} weight="bold" />
              {inputMode === "push_to_talk" ? "PTT" : "AUTO"}
            </button>

            {/* Latência: barras de sinal + valor numérico */}
            <div
              className="flex items-center gap-1.5 group/latency cursor-default"
              title={`${pingMs}ms • ${latencyLabel}`}
            >
              <div className="flex items-end gap-[2px] h-3 opacity-80 group-hover/latency:opacity-100 transition-opacity">
                <div className={`w-[3px] rounded-sm transition-colors duration-300 ${pingMs < 200 ? barActive(60, "bg-online") : "bg-err"}`} style={{ height: "4px" }} />
                <div className={`w-[3px] rounded-sm transition-colors duration-300 ${barActive(120, pingMs < 60 ? "bg-online" : "bg-amber-400")}`} style={{ height: "7px" }} />
                <div className={`w-[3px] rounded-sm transition-colors duration-300 ${barActive(60, "bg-online")}`} style={{ height: "10px" }} />
              </div>
              <span className={`text-[9px] font-mono tabular-nums leading-none opacity-70 group-hover/latency:opacity-100 transition-opacity ${latencyColor}`}>
                {pingMs}
              </span>
            </div>

            {/* Desconectar */}
            <button
              type="button"
              onClick={disconnectVoice}
              aria-label="Desconectar da chamada"
              className="flex h-6 w-6 items-center justify-center rounded-md bg-err/10 text-err/80 hover:bg-err hover:text-bg border border-transparent hover:border-err/30 transition-all duration-150 active:scale-90"
              title="Desconectar"
            >
              <PhoneDisconnect size={12} weight="bold" />
            </button>
          </div>
        </div>
      )}

      {/* ── Direita: Controles de Áudio e Configurações ── */}
      <div className="flex items-center gap-1.5 shrink-0 pl-2 border-l border-white/[0.06]">
        <Popover open={audioQuickOpen} onOpenChange={(v) => { setAudioQuickOpen(v); if (v) setQuickAccessOpen(false); }}>
          <PopoverTrigger asChild>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label={microphoneEnabled ? "Silenciar microfone" : "Ativar microfone"}
                title={microphoneEnabled ? "Silenciar (clique direito: dispositivos)" : "Ativar microfone (clique direito: dispositivos)"}
                onClick={() => {
                  const next = !microphoneEnabled;
                  setMicrophoneEnabled(next);
                  void audioEngine.playVoiceCue(next ? "unmute" : "mute");
                  if (myUserId) setParticipantMuted(myUserId, !next);
                  setParticipantMuted("me", !next);
                  if (!next) setSpeaking(false);
                }}
                onContextMenu={(e) => { e.preventDefault(); setAudioQuickOpen(true); }}
                className={`cursor-pointer flex h-8 w-8 items-center justify-center rounded-lg transition-all duration-150 active:scale-95 border border-transparent ${
                  microphoneEnabled
                    ? "text-txt hover:bg-white/[0.08] hover:border-white/[0.06]"
                    : "text-err bg-err/10 hover:bg-err/20 border-err/20"
                }`}
              >
                {microphoneEnabled ? <Microphone size={16} weight="fill" /> : <MicrophoneSlash size={16} weight="bold" />}
              </button>

              <button
                type="button"
                aria-label={headphonesEnabled ? "Desativar áudio" : "Ativar áudio"}
                title={headphonesEnabled ? "Desativar áudio (clique direito: dispositivos)" : "Ativar áudio (clique direito: dispositivos)"}
                onClick={() => {
                  const next = !headphonesEnabled;
                  setHeadphonesEnabled(next);
                  void audioEngine.playVoiceCue(next ? "undeafen" : "deafen");
                  if (myUserId) setParticipantDeafened(myUserId, !next);
                  setParticipantDeafened("me", !next);
                  if (!next) setSpeaking(false);
                }}
                onContextMenu={(e) => { e.preventDefault(); setAudioQuickOpen(true); }}
                className={`cursor-pointer flex h-8 w-8 items-center justify-center rounded-lg transition-all duration-150 active:scale-95 border border-transparent ${
                  headphonesEnabled
                    ? "text-txt hover:bg-white/[0.08] hover:border-white/[0.06]"
                    : "text-err bg-err/10 hover:bg-err/20 border-err/20"
                }`}
              >
                <Headphones size={16} weight={headphonesEnabled ? "fill" : "bold"} />
              </button>
            </div>
          </PopoverTrigger>
          <PopoverContent side="top" align="end" sideOffset={10} className="p-0 border-0 bg-transparent shadow-none w-auto">
            <AudioDeviceQuickMenu
              onClose={() => setAudioQuickOpen(false)}
              onOpenVoiceSettings={() => {
                setAudioQuickOpen(false);
                if (onOpenVoiceSettings) onOpenVoiceSettings();
                else if (onOpenSettings) onOpenSettings();
              }}
            />
          </PopoverContent>
        </Popover>
 {/* Quick Access */}
 <Popover open={quickAccessOpen} onOpenChange={(v) => { setQuickAccessOpen(v); if (v) { setAudioQuickOpen(false); setPresenceQuickOpen(false); } }}>
 <PopoverTrigger asChild>
 <button
 type="button"
 aria-label="Acesso rápido"
 title="Acesso rápido"
 onClick={() => setQuickAccessOpen((prev) => !prev)}
 className={`cursor-pointer group flex h-8 w-8 items-center justify-center rounded-lg transition-all duration-150 active:scale-95 ${
 quickAccessOpen
 ? "bg-white/[0.1] text-txt border border-white/[0.1]"
 : "text-mut hover:text-txt hover:bg-white/[0.08]"
 }`}
 >
 <SlidersHorizontal size={16} className={`transition-transform duration-300 ${quickAccessOpen ? "rotate-45" : ""}`} />
 </button>
 </PopoverTrigger>
 <PopoverContent side="top" align="end" sideOffset={10} className="p-0 border-0 bg-transparent shadow-none w-auto">
 <DockQuickAccess onClose={() => setQuickAccessOpen(false)} />
 </PopoverContent>
 </Popover>



        <button
          type="button"
          aria-label="Configurações"
          title="Configurações"
          onClick={onOpenSettings}
          className="cursor-pointer group flex h-8 w-8 items-center justify-center rounded-lg text-mut hover:text-txt hover:bg-white/[0.08] transition-all duration-150 active:scale-95"
        >
          <Gear size={16} className="transition-transform duration-500 ease-out group-hover:rotate-90" />
        </button>
      </div>
    </footer>
  );
}

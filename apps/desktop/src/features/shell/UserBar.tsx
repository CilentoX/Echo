import { useState, useMemo } from "react";
import { useUiStore } from "@/stores/uiStore";
import { useProfileStore } from "@/stores/profileStore";
import { useSettingsStore } from "@/stores/settingsStore";
import { audioEngine } from "@/lib/media/audioEngine";
import { useVoiceStore } from "@/stores/voiceStore";
import { useSyncStore } from "@/stores/syncStore";
import MxcImage from "@/components/media/MxcImage";
import { getProfileMock } from "@/lib/profile/profileMock";
import { Gear, Headphones, Microphone, MicrophoneSlash, Smiley } from "@phosphor-icons/react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import AudioDeviceQuickMenu from "./AudioDeviceQuickMenu";
import PresenceQuickPopover from "./PresenceQuickPopover";
import { useGlobalVoiceShortcuts } from "@/features/voice/useGlobalVoiceShortcuts";

export interface UserBarProps {
  onOpenProfile?: () => void;
  onOpenSettings?: () => void;
  onOpenVoiceSettings?: () => void;
}

/**
 * Dock Inferior Persistente do Echo — Padrão profissional (Discord/Element):
 * Ancorada na base da Coluna 2 (Sidebar de 232px).
 * Altura compacta de 52px, controles com estados visuais baseados em opacidade,
 * indicador de fala integrado ao ring do avatar.
 *
 * Craft Floor (Impeccable):
 * - Zero emojis como ícones: custom status usa SVG Smiley do Phosphor
 * - Todos os hover states têm fundo visível (hover:bg-white/[0.08])
 * - Controles secundários com transição suave e feedback tátil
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

  // Usuário só é considerado falando se estiver conectado na call, com mic ativo e sem ensurdecimento
  const isUserSpeaking = isConnected && microphoneEnabled && headphonesEnabled && isSpeaking;

  const [audioQuickOpen, setAudioQuickOpen] = useState(false);
  const [presenceQuickOpen, setPresenceQuickOpen] = useState(false);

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

  return (
    <footer
      data-testid="user-bar"
      className="flex h-[52px] w-full shrink-0 items-center justify-between bg-surf border-t border-white/[0.06] text-txt z-30 select-none px-2"
    >
      {/* Esquerda: Cápsula de Perfil (Avatar + Nome) */}
      <div className="flex min-w-0 items-center flex-1 mr-2">
        <Popover open={presenceQuickOpen} onOpenChange={setPresenceQuickOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setPresenceQuickOpen(true);
              }}
              title="Alterar status de presença"
              aria-label="Alterar status de presença"
              className="relative shrink-0 cursor-pointer outline-none active:scale-95 transition-transform rounded-lg hover:bg-white/[0.06]"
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

              {/* Indicador de presença */}
              <span
                className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-surf ${presenceColor}`}
                aria-hidden="true"
              />
            </button>
          </PopoverTrigger>

          <PopoverContent
            side="top"
            align="start"
            sideOffset={10}
            className="p-0 border-0 bg-transparent shadow-none w-auto"
          >
            <PresenceQuickPopover onClose={() => setPresenceQuickOpen(false)} />
          </PopoverContent>
        </Popover>

        {/* Nome e @tag ou Status Customizado */}
        <button
          type="button"
          onClick={onOpenProfile}
          title="Abrir perfil"
          className="flex-1 min-w-0 ml-2.5 leading-tight text-left cursor-pointer group/name outline-none overflow-hidden rounded-md px-1 py-0.5 hover:bg-white/[0.06] transition-colors"
        >
          <p
            className="truncate text-[13px] font-semibold text-txt group-hover/name:text-acc transition-colors leading-snug"
            title={effectiveName}
          >
            {effectiveName}
          </p>
          {customStatus ? (
            <p className="truncate text-[11px] text-acc/90 flex items-center gap-1 font-medium leading-snug" title={customStatus.text}>
              {/* Impeccable Craft Floor: nunca usar emoji como ícone — usar SVG consistente */}
              {customStatus.emoji ? (
                <Smiley size={12} weight="fill" className="shrink-0 text-acc/80" />
              ) : null}
              <span className="truncate">{customStatus.text}</span>
            </p>
          ) : (
            <p className="truncate text-[11px] text-mut font-mono leading-snug" title={userTag}>
              {userTag}
            </p>
          )}
        </button>
      </div>

      {/* Direita: Controles de Áudio e Configurações */}
      <div className="flex items-center gap-1 shrink-0">
        <Popover open={audioQuickOpen} onOpenChange={setAudioQuickOpen}>
          <PopoverTrigger asChild>
            <div className="flex items-center gap-1">
              {/* Microfone */}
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
                onContextMenu={(e) => {
                  e.preventDefault();
                  setAudioQuickOpen(true);
                }}
                className={`cursor-pointer flex h-8 w-8 items-center justify-center rounded-lg transition-all duration-150 active:scale-95 ${
                  microphoneEnabled
                    ? "text-txt hover:bg-white/[0.08]"
                    : "text-err bg-err/10 hover:bg-err/20"
                }`}
              >
                {microphoneEnabled ? <Microphone size={16} weight="fill" /> : <MicrophoneSlash size={16} weight="bold" />}
              </button>

              {/* Fone de ouvido */}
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
                onContextMenu={(e) => {
                  e.preventDefault();
                  setAudioQuickOpen(true);
                }}
                className={`cursor-pointer flex h-8 w-8 items-center justify-center rounded-lg transition-all duration-150 active:scale-95 ${
                  headphonesEnabled
                    ? "text-txt hover:bg-white/[0.08]"
                    : "text-err bg-err/10 hover:bg-err/20"
                }`}
              >
                <Headphones size={16} weight={headphonesEnabled ? "fill" : "bold"} />
              </button>
            </div>
          </PopoverTrigger>

          <PopoverContent
            side="top"
            align="end"
            sideOffset={10}
            className="p-0 border-0 bg-transparent shadow-none w-auto"
          >
            <AudioDeviceQuickMenu
              onClose={() => setAudioQuickOpen(false)}
              onOpenVoiceSettings={() => {
                setAudioQuickOpen(false);
                if (onOpenVoiceSettings) {
                  onOpenVoiceSettings();
                } else if (onOpenSettings) {
                  onOpenSettings();
                }
              }}
            />
          </PopoverContent>
        </Popover>

        {/* Configurações */}
        <button
          type="button"
          aria-label="Configurações"
          title="Configurações"
          onClick={onOpenSettings}
          className="cursor-pointer group flex h-8 w-8 items-center justify-center rounded-lg text-mut hover:text-txt hover:bg-white/[0.08] transition-all duration-150 active:scale-95"
        >
          <Gear size={16} className="transition-transform duration-300 group-hover:rotate-45" />
        </button>
      </div>
    </footer>
  );
}
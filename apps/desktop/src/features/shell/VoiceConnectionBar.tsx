"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import { useVoiceStore } from "@/stores/voiceStore";
import { useUiStore } from "@/stores/uiStore";
import { useSyncStore } from "@/stores/syncStore";
import { useSettingsStore } from "@/stores/settingsStore";
import {
  PhoneDisconnect,
  Broadcast,
  SpeakerHigh,
  Screencast,
  Sliders,
  DotsSixVertical,
  WifiHigh,
  WifiMedium,
  WifiLow,
  WifiX,
  Microphone,
  MicrophoneSlash,
} from "@phosphor-icons/react";
import { useVoiceActivity } from "@/features/voice/useVoiceActivity";
import { usePushToTalk } from "@/features/voice/usePushToTalk";
import { matrixService } from "@/lib/matrix/instance";
import MxcImage from "@/components/media/MxcImage";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

export interface VoiceConnectionBarProps {
  onOpenVoiceSettings?: () => void;
}

/** Ping signal indicator — visual replacement for numeric ms display */
function PingIndicator({ pingMs }: { pingMs: number }) {
  const level =
    pingMs < 60 ? "good" : pingMs < 120 ? "fair" : pingMs < 200 ? "poor" : "bad";

  const config = {
    good: { icon: WifiHigh, color: "text-online", label: `${pingMs}ms — Excelente` },
    fair: { icon: WifiMedium, color: "text-amber-400", label: `${pingMs}ms — Bom` },
    poor: { icon: WifiLow, color: "text-orange-400", label: `${pingMs}ms — Instável` },
    bad: { icon: WifiX, color: "text-err", label: `${pingMs}ms — Ruim` },
  } as const;

  const { icon: Icon, color, label } = config[level];

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className={`flex items-center ${color} transition-colors duration-300`}>
          <Icon size={14} weight="fill" />
        </span>
      </TooltipTrigger>
      <TooltipContent side="top" align="center">
        <span className="text-xs font-mono">{label}</span>
      </TooltipContent>
    </Tooltip>
  );
}

/** Mini avatar stack showing active voice participants */
function ParticipantAvatars({
  participants,
  maxVisible = 5,
}: {
  participants: Array<{ userId: string; username: string; avatarUrl?: string | null }>;
  maxVisible?: number;
}) {
  if (participants.length === 0) return null;

  const visible = participants.slice(0, maxVisible);
  const overflow = participants.length - maxVisible;

  return (
    <div className="flex items-center -space-x-1.5 shrink-0">
      {visible.map((p) => (
        <div
          key={p.userId}
          className="relative h-5 w-5 rounded-full border-2 border-surf overflow-hidden bg-surf2 ring-1 ring-white/[0.06]"
          title={p.username}
        >
          {p.avatarUrl ? (
            <MxcImage
              mxcUrl={p.avatarUrl}
              alt={p.username}
              className="h-full w-full object-cover"
              width={20}
              height={20}
            />
          ) : (
            <span className="flex h-full w-full items-center justify-center text-[8px] font-bold text-txt bg-surf2">
              {p.username.charAt(0).toUpperCase()}
            </span>
          )}
        </div>
      ))}
      {overflow > 0 && (
        <div className="flex h-5 w-5 items-center justify-center rounded-full border-2 border-surf bg-surf2 text-[8px] font-semibold text-mut">
          +{overflow}
        </div>
      )}
    </div>
  );
}

export default function VoiceConnectionBar({ onOpenVoiceSettings }: VoiceConnectionBarProps) {
  const isConnected = useVoiceStore((s) => s.isConnected);
  const isConnecting = useVoiceStore((s) => s.isConnecting);
  const microphoneEnabled = useSettingsStore((s) => s.microphoneEnabled);
  const headphonesEnabled = useSettingsStore((s) => s.headphonesEnabled);
  const inputMode = useSettingsStore((s) => s.inputMode);
  const setInputMode = useSettingsStore((s) => s.setInputMode);
  const setSpeaking = useVoiceStore((s) => s.setSpeaking);
  const setParticipantSpeaking = useVoiceStore((s) => s.setParticipantSpeaking);
  const myUserId = useUiStore((s) => s.myUserId);
  const effectiveUserId =
    myUserId || (typeof matrixService?.getUserId === "function" ? matrixService.getUserId() : "") || "me";
  const activeVoiceChannelName = useVoiceStore((s) => s.activeVoiceChannelName);
  const activeVoiceGuildName = useVoiceStore((s) => s.activeVoiceGuildName);
  const pingMs = useVoiceStore((s) => s.pingMs);
  const disconnectVoice = useVoiceStore((s) => s.disconnectVoice);
  const isScreenSharing = useVoiceStore((s) => s.isScreenSharing);
  const participants = useVoiceStore((s) => s.participants);

  // Disconnect confirmation state
  const [disconnectConfirming, setDisconnectConfirming] = useState(false);
  const disconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  usePushToTalk();

  useVoiceActivity({
    enabled: isConnected && microphoneEnabled && headphonesEnabled && inputMode === "voice_activity",
    isMuted: !microphoneEnabled || !headphonesEnabled,
    onSpeakingChange: (speaking) => {
      setSpeaking(speaking);
      if (effectiveUserId) {
        setParticipantSpeaking(effectiveUserId, speaking);
      }
      setParticipantSpeaking("me", speaking);
    },
  });

  // Reset disconnect confirmation after 2s timeout
  useEffect(() => {
    if (disconnectConfirming) {
      disconnectTimerRef.current = setTimeout(() => {
        setDisconnectConfirming(false);
      }, 2000);
      return () => {
        if (disconnectTimerRef.current) clearTimeout(disconnectTimerRef.current);
      };
    }
  }, [disconnectConfirming]);

  const handleDisconnectClick = useCallback(() => {
    if (disconnectConfirming) {
      // Second click within window — actually disconnect
      if (disconnectTimerRef.current) clearTimeout(disconnectTimerRef.current);
      setDisconnectConfirming(false);

      const currentActiveVoiceId = useVoiceStore.getState().activeVoiceChannelId;
      disconnectVoice();
      const currentActiveChannelId = useUiStore.getState().activeChannelId;
      if (currentActiveChannelId === currentActiveVoiceId) {
        const activeGuildId = useUiStore.getState().activeGuildId;
        const guildChannels = (activeGuildId ? useSyncStore.getState().channelsByGuild[activeGuildId] : []) ?? [];
        const firstTextChannel = guildChannels.find((c) => c.type !== "voice");
        useUiStore.getState().setActiveChannel(firstTextChannel?.channelId ?? null);
      }
    } else {
      // First click — enter confirmation state
      setDisconnectConfirming(true);
    }
  }, [disconnectConfirming, disconnectVoice]);

  const handleNavigateToVoice = (e: React.MouseEvent) => {
    e.stopPropagation();
    const voiceChannelId = useVoiceStore.getState().activeVoiceChannelId;
    if (voiceChannelId) {
      useUiStore.getState().setActiveChannel(voiceChannelId);
      const syncGuilds = useSyncStore.getState().guilds;
      for (const g of syncGuilds) {
        const channels = useSyncStore.getState().channelsByGuild[g.guildId] ?? [];
        if (channels.some((c) => c.channelId === voiceChannelId)) {
          useUiStore.getState().setActiveGuild(g.guildId);
          break;
        }
      }
    }
  };

  const handleToggleScreenShare = (e: React.MouseEvent) => {
    e.stopPropagation();
    window.dispatchEvent(new CustomEvent("echo:toggle-screenshare"));
  };

  const handleToggleInputMode = (e: React.MouseEvent) => {
    e.stopPropagation();
    setInputMode(inputMode === "voice_activity" ? "push_to_talk" : "voice_activity");
  };

  if (!isConnected && !isConnecting) {
    return null;
  }

  const isMuted = !microphoneEnabled;

  return (
    <div
      data-testid="voice-connection-bar"
      className="flex w-full shrink-0 flex-col border-t border-white/[0.06] bg-surf/80 backdrop-blur-xl z-20 select-none animate-in fade-in-0 slide-in-from-bottom-2 duration-200"
    >
      {/* Row 1: Status info + participant avatars */}
      <div className="flex h-7 items-center justify-between px-2 gap-2">
        {/* Drag handle + status */}
        <button
          type="button"
          draggable
          onDragStart={(e) => {
            e.stopPropagation();
            e.dataTransfer.setData(
              "application/x-echo-voice-member",
              JSON.stringify({ userId: myUserId || "me", username: "Você", isMe: true }),
            );
            e.dataTransfer.setData("text/plain", myUserId || "me");
            e.dataTransfer.effectAllowed = "move";
          }}
          onClick={handleNavigateToVoice}
          className="cursor-grab active:cursor-grabbing flex items-center gap-1.5 min-w-0 flex-1 group"
          title="Arraste para mover • Clique para ver a chamada"
        >
          {/* Grip dots affordance — hover-only per Impeccable Craft Floor */}
          <DotsSixVertical
            size={12}
            className="shrink-0 text-mut/30 group-hover:text-mut transition-opacity opacity-0 group-hover:opacity-100"
            weight="bold"
          />

          {/* Connection indicator */}
          <div className="relative flex h-5 w-5 shrink-0 items-center justify-center rounded-lg bg-online/10 text-online border border-online/20">
            {isConnecting ? (
              <Broadcast size={11} className="animate-spin text-warn" />
            ) : (
              <>
                <SpeakerHigh size={11} weight="bold" />
                <span className="absolute -top-0.5 -right-0.5 h-1.5 w-1.5 rounded-full bg-online animate-pulse" />
              </>
            )}
          </div>

          {/* Channel name */}
          <div className="flex flex-col min-w-0 leading-none">
            <span className="truncate text-[11px] font-semibold text-online group-hover:underline">
              {isConnecting ? "Conectando..." : activeVoiceChannelName ?? "voz"}
            </span>
            {activeVoiceGuildName && (
              <span className="truncate text-[9px] text-mut/70">
                {activeVoiceGuildName}
              </span>
            )}
          </div>
        </button>

        {/* Right side: ping + avatars */}
        <div className="flex items-center gap-2 shrink-0">
          {!isConnecting && <PingIndicator pingMs={pingMs} />}
          <ParticipantAvatars participants={participants} />
        </div>
      </div>

      {/* Row 2: Audio controls + actions */}
      <div className="flex h-8 items-center justify-between border-t border-white/[0.04] px-2 gap-1">
        {/* Left: mute/deafen + input mode badge */}
        <div className="flex items-center gap-1">
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                aria-label={isMuted ? "Ativar microfone" : "Silenciar microfone"}
                className={`cursor-pointer flex h-7 w-7 items-center justify-center rounded-lg transition-all active:scale-95 ${
                  isMuted
                    ? "bg-err/15 text-err border border-err/20"
                    : "text-txt hover:bg-white/[0.08]"
                }`}
              >
                {isMuted ? <MicrophoneSlash size={15} weight="bold" /> : <Microphone size={15} />}
              </button>
            </TooltipTrigger>
            <TooltipContent side="top">{isMuted ? "Ativar microfone" : "Silenciar"}</TooltipContent>
          </Tooltip>

          {/* VAD / PTT toggle badge */}
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={handleToggleInputMode}
                className={`cursor-pointer flex h-5 items-center rounded px-1.5 text-[9px] font-bold uppercase tracking-wide transition-all active:scale-95 border ${
                  inputMode === "push_to_talk"
                    ? "bg-acc/15 text-acc border-acc/25 hover:bg-acc/25"
                    : "bg-white/[0.06] text-mut border-white/[0.08] hover:bg-white/[0.1] hover:text-txt"
                }`}
              >
                {inputMode === "push_to_talk" ? "PTT" : "VAD"}
              </button>
            </TooltipTrigger>
            <TooltipContent side="top">
              {inputMode === "push_to_talk"
                ? "Modo Push-to-Talk • Clique para alternar"
                : "Modo Detecção de Voz • Clique para alternar"}
            </TooltipContent>
          </Tooltip>
        </div>

        {/* Right: screen share + settings + disconnect */}
        <div className="flex items-center gap-1">
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={handleToggleScreenShare}
                title={isScreenSharing ? "Parar compartilhamento" : "Compartilhar tela"}
                aria-label="Compartilhar tela"
                className={`cursor-pointer flex h-7 w-7 items-center justify-center rounded-lg transition-all active:scale-95 ${
                  isScreenSharing
                    ? "bg-acc/20 text-acc border border-acc/30"
                    : "text-mut hover:text-txt hover:bg-white/[0.08]"
                }`}
              >
                <Screencast size={15} weight={isScreenSharing ? "bold" : "regular"} />
              </button>
            </TooltipTrigger>
            <TooltipContent side="top">
              {isScreenSharing ? "Parar compartilhamento" : "Compartilhar tela"}
            </TooltipContent>
          </Tooltip>

          {onOpenVoiceSettings && (
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  type="button"
                  onClick={onOpenVoiceSettings}
                  title="Configurações de voz"
                  aria-label="Configurações de voz"
                  className="cursor-pointer flex h-7 w-7 items-center justify-center rounded-lg text-mut hover:text-txt hover:bg-white/[0.08] transition-all active:scale-95"
                >
                  <Sliders size={15} />
                </button>
              </TooltipTrigger>
              <TooltipContent side="top">Configurações</TooltipContent>
            </Tooltip>
          )}

          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                data-testid="voice-disconnect-btn"
                aria-label={disconnectConfirming ? "Confirmar desconexão" : "Desconectar"}
                onClick={handleDisconnectClick}
                className={`cursor-pointer flex h-7 items-center justify-center rounded-lg transition-all active:scale-95 ${
                  disconnectConfirming
                    ? "w-auto px-2.5 bg-err text-bg font-semibold text-[11px] animate-pulse"
                    : "w-7 bg-err/10 text-err/80 hover:bg-err hover:text-bg border border-err/20"
                }`}
              >
                {disconnectConfirming ? (
                  "Sair?"
                ) : (
                  <PhoneDisconnect size={15} weight="bold" />
                )}
              </button>
            </TooltipTrigger>
            <TooltipContent side="top">
              {disconnectConfirming ? "Clique novamente para confirmar" : "Desconectar"}
            </TooltipContent>
          </Tooltip>
        </div>
      </div>
    </div>
  );
}
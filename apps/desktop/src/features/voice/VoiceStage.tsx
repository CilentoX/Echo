"use client";

import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import {
  SpeakerHigh,
  Microphone,
  MicrophoneSlash,
  Headphones,
  PhoneDisconnect,
  Waveform,
  Lock,
  Screencast,
  VideoCamera,
  VideoCameraSlash,
  StopCircle,
  Television,
  PictureInPicture,
  ArrowsInSimple,
  SquaresFour,
  Broadcast,
  DotsSixVertical,
  Columns,
  Gear,
  WifiHigh,
  WifiMedium,
  WifiLow,
  WifiX,
  Timer,
  Eye,
  ArrowsHorizontal,
  ArrowsOut,
  ArrowsIn,
  Gauge,
} from "@phosphor-icons/react";
import { useVoiceActivity } from "./useVoiceActivity";
import { useVoiceStore } from "@/stores/voiceStore";
import { useUiStore } from "@/stores/uiStore";
import { useSyncStore } from "@/stores/syncStore";
import { useProfileStore } from "@/stores/profileStore";
import { useSettingsStore } from "@/stores/settingsStore";
import { matrixService } from "@/lib/matrix/instance";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { hasChannelPermission } from "@/lib/permissions/channelPermissions";
import SoundboardPopover, { playSoundboardById, type SoundEffect } from "./SoundboardPopover";
import ScreenShareModal from "./ScreenShareModal";
import type { ScreenShareConfig } from "@/stores/voiceStore";
import { isTauri } from "@/lib/updater";
import { voiceTransport } from "@/lib/media/voiceTransport";
import { getVoiceSessionId } from "@/lib/media/voiceSession";
import ParticipantCard from "./components/ParticipantCard";
import StatsPanel from "./components/StatsPanel";

function RemoteParticipantVideo({ stream }: { stream: MediaStream }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.muted = true;
      if (videoRef.current.srcObject !== stream) {
        videoRef.current.srcObject = stream;
      }
      videoRef.current.play().catch(() => {});
    }
  }, [stream]);

  return (
    <video
      ref={videoRef}
      autoPlay
      playsInline
      muted
      className="w-full h-full object-cover"
    />
  );
}

const EMPTY_ROLES: string[] = [];
const EMPTY_GUILD_ROLES: any[] = [];

/** Normaliza a checagem de "participante sou eu" (userId real, "me" ou id do store). */
function isMeId(userId: string, effectiveUserId: string, myUserId: string | null | undefined): boolean {
  return userId === effectiveUserId || userId === "me" || (myUserId != null && userId === myUserId);
}

/**
 * Identifica o participante local deste dispositivo.
 * Quando há sessionId, a mesma conta em outro dispositivo é um participante distinto (não "eu").
 */
function isMeParticipant(
  participant: { userId: string; sessionId?: string | null },
  effectiveUserId: string,
  myUserId: string | null | undefined,
  mySessionId: string,
): boolean {
  if (participant.sessionId && mySessionId) {
    return participant.sessionId === mySessionId;
  }
  return isMeId(participant.userId, effectiveUserId, myUserId);
}

// Persistência global da câmera entre re-renders/remontagens do VoiceStage
let globalCameraStream: MediaStream | null = null;

export interface VoiceStageProps {
  channelId: string;
  channelName: string;
  topic?: string | null;
  guildId?: string | null;
  guildName?: string | null;
}

export default function VoiceStage({
  channelId,
  channelName,
  topic,
  guildId,
  guildName,
}: VoiceStageProps) {
  const activeVoiceChannelId = useVoiceStore((s) => s.activeVoiceChannelId);
  const isConnected = useVoiceStore((s) => s.isConnected);
  const isConnecting = useVoiceStore((s) => s.isConnecting);
  const pingMs = useVoiceStore((s) => s.pingMs);
  const participants = useVoiceStore((s) => s.participants);
  const speakingMembers = useVoiceStore((s) => s.speakingMembers);
  const isSpeaking = useVoiceStore((s) => s.isSpeaking);
  const microphoneEnabled = useSettingsStore((s) => s.microphoneEnabled);
  const headphonesEnabled = useSettingsStore((s) => s.headphonesEnabled);
  const connectVoice = useVoiceStore((s) => s.connectVoice);
  const disconnectVoice = useVoiceStore((s) => s.disconnectVoice);
  const setSpeaking = useVoiceStore((s) => s.setSpeaking);
  const toggleMute = useVoiceStore((s) => s.toggleMute);
  const toggleDeafen = useVoiceStore((s) => s.toggleDeafen);
  const isScreenSharing = useVoiceStore((s) => s.isScreenSharing);
  const isCameraOn = useVoiceStore((s) => s.isCameraOn);
  const setScreenSharing = useVoiceStore((s) => s.setScreenSharing);
  const setCameraOn = useVoiceStore((s) => s.setCameraOn);
  const screenShareConfig = useVoiceStore((s) => s.screenShareConfig);
  const setScreenShareConfig = useVoiceStore((s) => s.setScreenShareConfig);
  const setParticipantSpeaking = useVoiceStore((s) => s.setParticipantSpeaking);
  const screenShareLayout = useVoiceStore((s) => s.screenShareLayout);
  const setScreenShareLayout = useVoiceStore((s) => s.setScreenShareLayout);
  const webcamShape = useVoiceStore((s) => s.webcamShape);
  const setWebcamShape = useVoiceStore((s) => s.setWebcamShape);
  const webcamSize = useVoiceStore((s) => s.webcamSize);
  const setWebcamSize = useVoiceStore((s) => s.setWebcamSize);
  const isScreenDetached = useVoiceStore((s) => s.isScreenDetached);
  const setScreenDetached = useVoiceStore((s) => s.setScreenDetached);
  const remoteVideoStreams = useVoiceStore((s) => s.remoteVideoStreams);
  const remoteScreenStreams = useVoiceStore((s) => s.remoteScreenStreams);
  const remoteCameraStreams = useVoiceStore((s) => s.remoteCameraStreams);
 const focusedParticipantId = useVoiceStore((s) => s.focusedParticipantId);
 const autoAttenuationEnabled = useVoiceStore((s) => s.autoAttenuationEnabled);
 const autoAttenuationThreshold = useVoiceStore((s) => s.autoAttenuationThreshold);
 const autoAttenuationVolume = useVoiceStore((s) => s.autoAttenuationVolume);
 const setFocusedParticipant = useVoiceStore((s) => s.setFocusedParticipant);
 const setAutoAttenuationEnabled = useVoiceStore((s) => s.setAutoAttenuationEnabled);
 const setAutoAttenuationVolume = useVoiceStore((s) => s.setAutoAttenuationVolume);
 const [ariaAnnouncement, setAriaAnnouncement] = useState<string>("");
  const activeStreamUserId = useVoiceStore((s) => s.activeStreamUserId);
  const setActiveStreamUserId = useVoiceStore((s) => s.setActiveStreamUserId);
  const setParticipantVolume = useVoiceStore((s) => s.setParticipantVolume);
  const setScreenShareVolume = useVoiceStore((s) => s.setScreenShareVolume);

  const participantVolumes = useSettingsStore((s) => s.participantVolumes);

 // Auto-attenuation: reduz volume dos não-focados quando há muitos participantes
 useEffect(() => {
 if (!autoAttenuationEnabled || participants.length < autoAttenuationThreshold) return;
 const myId = useUiStore.getState().myUserId || "me";
 const focusId = focusedParticipantId ?? activeStreamUserId;
 for (const p of participants) {
 if (p.userId === myId || p.userId === "me") continue;
 const isFocused = focusId != null && p.userId === focusId;
 const targetVol = isFocused ? 100 : autoAttenuationVolume;
 const currentVol = participantVolumes[p.userId] ?? p.volume ?? 100;
 if (currentVol !== targetVol) setParticipantVolume(p.userId, targetVol);
 }
 }, [participants.length, focusedParticipantId, activeStreamUserId, autoAttenuationEnabled, autoAttenuationThreshold, autoAttenuationVolume, participantVolumes, setParticipantVolume]);

 // ARIA announcements for auto-attenuation state changes
 useEffect(() => {
 if (!autoAttenuationEnabled || participants.length < autoAttenuationThreshold) {
 setAriaAnnouncement("Auto-attenuação desativada.");
 return;
 }
 const focusId = focusedParticipantId ?? activeStreamUserId;
 if (focusId) {
 const focused = participants.find((p) => p.userId === focusId);
 const name = focused?.username || "participante";
 setAriaAnnouncement(`Auto-attenuação ativa. Focado em ${name}. Volume dos demais reduzido.`);
 } else {
 setAriaAnnouncement(`Auto-attenuação ativa para ${participants.length} participantes. Clique em alguém para focar.`);
 }
 }, [autoAttenuationEnabled, participants.length, focusedParticipantId, activeStreamUserId, autoAttenuationThreshold, participants]);

  const [audioSettingsOpen, setAudioSettingsOpen] = useState(false);
  const [_diagnosticsOpen, _setDiagnosticsOpen] = useState(false);
  const [availableMics, setAvailableMics] = useState<MediaDeviceInfo[]>([]);
  const [availableSpeakers, setAvailableSpeakers] = useState<MediaDeviceInfo[]>([]);
  const microphoneDevice = useSettingsStore((s) => s.microphoneDevice);
  const headphonesDevice = useSettingsStore((s) => s.headphonesDevice);
  const setMicrophoneDevice = useSettingsStore((s) => s.setMicrophoneDevice);
  const setHeadphonesDevice = useSettingsStore((s) => s.setHeadphonesDevice);
  const screenShareVolumes = useSettingsStore((s) => s.screenShareVolumes);
  // Persistência da webcam do Estúdio no store (sobrevive a remontagens).
  const webcamPosition = useVoiceStore((s) => s.webcamPosition);
  const setWebcamPosition = useVoiceStore((s) => s.setWebcamPosition);
  const webcamOpacity = useVoiceStore((s) => s.webcamOpacity);
  const setWebcamOpacity = useVoiceStore((s) => s.setWebcamOpacity);
  const webcamMirrored = useVoiceStore((s) => s.webcamMirrored);
  const setWebcamMirrored = useVoiceStore((s) => s.setWebcamMirrored);
  const showStatsPanel = useVoiceStore((s) => s.showStatsPanel);
  const toggleStatsPanel = useVoiceStore((s) => s.toggleStatsPanel);
  const [screenShareElapsed, setScreenShareElapsed] = useState(0);
  const [screenShareModalOpen, setScreenShareModalOpen] = useState(false);
 const _earlyEffectiveUserId = useUiStore.getState().myUserId || (typeof matrixService?.getUserId === "function" ? matrixService.getUserId() : "") || "me";
 const unmutedCount = participants.filter((p) => p.userId !== _earlyEffectiveUserId && !p.isMuted).length;
  const [activeSoundboardByUser, setActiveSoundboardByUser] = useState<Record<string, { emoji: string; name: string }>>({});
  const [isStageFullscreen, setIsStageFullscreen] = useState(false);

  useEffect(() => {
    const handleRemoteSoundboard = (ev: Event) => {
      const detail = (ev as CustomEvent<{ fromUserId: string; soundId: string }>).detail;
      if (!detail?.soundId) return;
      const effect = playSoundboardById(detail.soundId);
      if (effect && detail.fromUserId) {
        setActiveSoundboardByUser((prev) => ({
          ...prev,
          [detail.fromUserId]: { emoji: effect.emoji, name: effect.name },
        }));
        setTimeout(() => {
          setActiveSoundboardByUser((prev) => {
            const copy = { ...prev };
            if (copy[detail.fromUserId]?.name === effect.name) {
              delete copy[detail.fromUserId];
            }
            return copy;
          });
        }, 2000);
      }
    };
    window.addEventListener("echo:soundboard-play", handleRemoteSoundboard);
    return () => window.removeEventListener("echo:soundboard-play", handleRemoteSoundboard);
  }, []);
  const screenShareStartRef = useRef<number | null>(null);
  const screenStreamRef = useRef<MediaStream | null>(null);
  const cameraStreamRef = useRef<MediaStream | null>(null);
  const screenVideoRef = useRef<HTMLVideoElement | null>(null);
  const cameraVideoRef = useRef<HTMLVideoElement | null>(null);

  // Enumera dispositivos de áudio ao abrir o painel de configurações
  useEffect(() => {
    if (!audioSettingsOpen) return;
    let cancelled = false;
    void navigator.mediaDevices?.enumerateDevices().then((devices) => {
      if (cancelled) return;
      setAvailableMics(devices.filter((d) => d.kind === "audioinput"));
      setAvailableSpeakers(devices.filter((d) => d.kind === "audiooutput"));
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [audioSettingsOpen]);

  // Timer de duração da transmissão de tela
  useEffect(() => {
    if (isScreenSharing) {
      screenShareStartRef.current = Date.now();
      setScreenShareElapsed(0);
      const interval = setInterval(() => {
        if (screenShareStartRef.current) {
          setScreenShareElapsed(Math.floor((Date.now() - screenShareStartRef.current) / 1000));
        }
      }, 1000);
      return () => clearInterval(interval);
    } else {
      screenShareStartRef.current = null;
      setScreenShareElapsed(0);
    }
  }, [isScreenSharing]);

  // Formata segundos em HH:MM:SS para o timer AO VIVO
  const formatElapsed = useCallback((totalSeconds: number) => {
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = totalSeconds % 60;
    if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }, []);

  // Indicador visual de qualidade de conexão baseado no ping
  const connectionQuality = pingMs <= 50 ? "excellent" : pingMs <= 100 ? "good" : pingMs <= 200 ? "fair" : "poor";
  const ConnectionIcon = connectionQuality === "excellent" ? WifiHigh : connectionQuality === "good" ? WifiMedium : connectionQuality === "fair" ? WifiLow : WifiX;
  const connectionColor = connectionQuality === "excellent" ? "text-online" : connectionQuality === "good" ? "text-online/80" : connectionQuality === "fair" ? "text-amber-400" : "text-err";

  // Sincroniza a câmera local imediatamente na montagem
  const setCameraVideoRef = useCallback((node: HTMLVideoElement | null) => {
    cameraVideoRef.current = node;
    if (node && cameraStreamRef.current) {
      if (node.srcObject !== cameraStreamRef.current) {
        node.srcObject = cameraStreamRef.current;
      }
      node.play().catch(() => {});
    }
  }, []);
  const screenContainerRef = useRef<HTMLDivElement | null>(null);

  // Fullscreen real do palco (Fullscreen API) + atalho de teclado F
  const handleToggleStageFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (screenContainerRef.current?.requestFullscreen) {
        await screenContainerRef.current.requestFullscreen();
      }
    } catch {
      // Fullscreen API indisponível — ignora silenciosamente
    }
  }, []);

  useEffect(() => {
    const onFsChange = () => setIsStageFullscreen(Boolean(document.fullscreenElement));
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
 // Alt+1..9: foco rápido nos primeiros 9 participantes
 if (e.altKey && !e.ctrlKey && !e.metaKey && /^[1-9]$/.test(e.key)) {
 e.preventDefault();
 const idx = parseInt(e.key, 10) - 1;
 const remoteParticipants = participants.filter((p) => p.userId !== effectiveUserId);
 if (idx < remoteParticipants.length) {
 const targetId = remoteParticipants[idx].userId;
 setFocusedParticipant(targetId);
 setActiveStreamUserId(targetId);
 }
 return;
 }
      if (e.key.toLowerCase() === "f" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        void handleToggleStageFullscreen();
      }
    };
    document.addEventListener("fullscreenchange", onFsChange);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("fullscreenchange", onFsChange);
      window.removeEventListener("keydown", onKey);
    };
  }, [handleToggleStageFullscreen]);

  const isDraggingRef = useRef(false);
  const dragStartRef = useRef<{ startX: number; startY: number; startXPercent: number; startYPercent: number }>({
    startX: 0,
    startY: 0,
    startXPercent: 74,
    startYPercent: 60,
  });

  // Tamanho real da webcam em px (espelha getWebcamSizeClass)
  const getWebcamPx = () => {
    if (webcamShape === "circle") {
      const s = webcamSize === "sm" ? 80 : webcamSize === "lg" ? 144 : 112;
      return { w: s, h: s };
    }
    return webcamSize === "sm"
      ? { w: 144, h: 80 }
      : webcamSize === "lg"
        ? { w: 256, h: 144 }
        : { w: 192, h: 112 };
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    e.stopPropagation();
    isDraggingRef.current = true;
    dragStartRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      startXPercent: webcamPosition.xPercent,
      startYPercent: webcamPosition.yPercent,
    };
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDraggingRef.current || !screenContainerRef.current) return;
    const rect = screenContainerRef.current.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const deltaX = e.clientX - dragStartRef.current.startX;
    const deltaY = e.clientY - dragStartRef.current.startY;
    const deltaXPercent = (deltaX / rect.width) * 100;
    const deltaYPercent = (deltaY / rect.height) * 100;

    // Limites dinâmicos: webcam 100% dentro do palco, considerando seu tamanho real
    const { w, h } = getWebcamPx();
    const wPct = (w / rect.width) * 100;
    const hPct = (h / rect.height) * 100;
    const sideMargin = 2;
    const topMargin = 7; // evita colidir com o header do palco
    const bottomMargin = 3;
    const nextX = Math.max(sideMargin, Math.min(100 - wPct - sideMargin, dragStartRef.current.startXPercent + deltaXPercent));
    const nextY = Math.max(topMargin, Math.min(100 - hPct - bottomMargin, dragStartRef.current.startYPercent + deltaYPercent));
    setWebcamPosition({ xPercent: nextX, yPercent: nextY });
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    isDraggingRef.current = false;
    try {
      (e.target as HTMLElement).releasePointerCapture?.(e.pointerId);
    } catch {}
  };

  const snapCorner = (corner: "tl" | "tr" | "bl" | "br") => {
    const rect = screenContainerRef.current?.getBoundingClientRect();
    const { w, h } = getWebcamPx();
    const wPct = rect && rect.width > 0 ? (w / rect.width) * 100 : 22;
    const hPct = rect && rect.height > 0 ? (h / rect.height) * 100 : 22;
    const sideMargin = 2;
    const topMargin = 7;
    const bottomMargin = 3;
    const left = sideMargin;
    const right = 100 - wPct - sideMargin;
    const top = topMargin;
    const bottom = 100 - hPct - bottomMargin;
    switch (corner) {
      case "tl":
        setWebcamPosition({ xPercent: left, yPercent: top });
        break;
      case "tr":
        setWebcamPosition({ xPercent: right, yPercent: top });
        break;
      case "bl":
        setWebcamPosition({ xPercent: left, yPercent: bottom });
        break;
      case "br":
        setWebcamPosition({ xPercent: right, yPercent: bottom });
        break;
    }
  };

  const handleTogglePiP = async () => {
    try {
      if (typeof document !== "undefined" && (document as any).pictureInPictureElement) {
        await (document as any).exitPictureInPicture();
        setScreenDetached(false);
      } else if (
        screenVideoRef.current &&
        typeof document !== "undefined" &&
        (document as any).pictureInPictureEnabled
      ) {
        await screenVideoRef.current.requestPictureInPicture();
        setScreenDetached(true);
      } else {
        setScreenDetached(!isScreenDetached);
      }
    } catch {
      setScreenDetached(!isScreenDetached);
    }
  };

  const getWebcamSizeClass = () => {
    if (webcamShape === "circle") {
      switch (webcamSize) {
        case "sm":
          return "w-20 h-20";
        case "lg":
          return "w-36 h-36";
        default:
          return "w-28 h-28";
      }
    } else {
      switch (webcamSize) {
        case "sm":
          return "w-36 h-20";
        case "lg":
          return "w-64 h-36";
        default:
          return "w-48 h-28";
      }
    }
  };

  const handleToggleScreenShare = async () => {
    if (isScreenSharing) {
      if (screenStreamRef.current) {
        screenStreamRef.current.getTracks().forEach((t) => t.stop());
        screenStreamRef.current = null;
      }
      setScreenSharing(false);
      setScreenShareConfig(null);
      void voiceTransport.setLocalScreenShare(null);
      return;
    }

    setScreenShareModalOpen(true);
  };

  useEffect(() => {
    const handleCustomToggle = () => {
      void handleToggleScreenShare();
    };
    window.addEventListener("echo:toggle-screenshare", handleCustomToggle);
    return () => {
      window.removeEventListener("echo:toggle-screenshare", handleCustomToggle);
    };
  }, [isScreenSharing]);

  const handleStartScreenShare = async (config: ScreenShareConfig) => {
    setScreenShareConfig(config);
    try {
      if (typeof navigator === "undefined" || !navigator.mediaDevices) {
        setScreenSharing(false);
        setScreenShareConfig(null);
        return;
      }

      let stream: MediaStream;
      const standardConstraints: DisplayMediaStreamOptions["video"] = {
        frameRate: { ideal: config.fps, max: config.fps },
        width: { ideal: config.resolution === "1080p" ? 1920 : 1280 },
        height: { ideal: config.resolution === "1080p" ? 1080 : 720 },
        displaySurface: config.sourceType === "screen" ? "monitor" : "window",
      };
      const wantSystemAudio = config.shareAudio !== false;

      // No Tauri com sourceId específico: usa constraints proprietárias do Chromium
      // para capturar janela/tela específica COM áudio do sistema
      if (isTauri() && config.sourceId && config.sourceId !== "system-picker") {
        const isWindow = config.sourceType === "window";
        const mediaSourceId = isWindow
          ? config.sourceId.replace("window:", "")
          : config.sourceId.replace("screen:", "");
        const chromeConstraints: Record<string, unknown> = {
          video: {
            mandatory: {
              chromeMediaSource: "desktop",
              chromeMediaSourceId: mediaSourceId,
              maxWidth: config.resolution === "1080p" ? 1920 : 1280,
              maxHeight: config.resolution === "1080p" ? 1080 : 720,
              maxFrameRate: config.fps,
            },
          },
          audio: wantSystemAudio
            ? { mandatory: { chromeMediaSource: "desktop", chromeMediaSourceId: mediaSourceId } }
            : false,
        };
        try {
          stream = await (navigator.mediaDevices as any).getUserMedia(chromeConstraints);
        } catch (chromeErr: any) {
          console.warn("[VoiceStage] Chromium desktop capture falhou, fallback para getDisplayMedia:", chromeErr);
          const audioConstraints = wantSystemAudio
            ? { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
            : false;
          stream = await navigator.mediaDevices.getDisplayMedia({
            video: standardConstraints,
            audio: audioConstraints,
          } as MediaStreamConstraints);
        }
      } else {
        // Web ou system-picker: usa getDisplayMedia padrão
        const audioConstraints = wantSystemAudio
          ? { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
          : false;
        try {
          stream = await navigator.mediaDevices.getDisplayMedia({
            video: standardConstraints,
            audio: audioConstraints,
          } as MediaStreamConstraints);
        } catch (firstErr: any) {
          if (firstErr?.name === "NotAllowedError" || firstErr?.name === "AbortError") throw firstErr;
          if (wantSystemAudio) {
            console.warn("[VoiceStage] Captura de áudio do sistema falhou, tentando apenas vídeo");
            stream = await navigator.mediaDevices.getDisplayMedia({
              video: standardConstraints,
              audio: false,
            } as MediaStreamConstraints);
          } else {
            throw firstErr;
          }
        }
      }
        screenStreamRef.current = stream;
        const videoTrack = stream.getVideoTracks()[0];
        if (videoTrack) {
          videoTrack.onended = () => {
            screenStreamRef.current = null;
            setScreenSharing(false);
            setScreenShareConfig(null);
            void voiceTransport.setLocalScreenShare(null);
          };
        }
        if (screenVideoRef.current) {
          screenVideoRef.current.srcObject = stream;
          screenVideoRef.current.play().catch(() => {});
        }
        setScreenSharing(true);
        void voiceTransport.setLocalScreenShare(stream, {
          contentHint: config.contentHint,
          qualityPreset: config.qualityPreset,
        });
    } catch {
      // Se prompt for cancelado pelo usuário ou sem permissão
      setScreenSharing(false);
      setScreenShareConfig(null);
    }
  };

  const handleToggleCamera = async () => {
    if (isCameraOn) {
      // Para a câmera mas mantém o stream global para possível reativação rápida
      if (cameraStreamRef.current) {
        cameraStreamRef.current.getTracks().forEach((t) => t.stop());
        cameraStreamRef.current = null;
      }
      globalCameraStream = null;
      setCameraOn(false);
      void voiceTransport.setLocalCamera(null);
      return;
    }

    try {
      if (typeof navigator !== "undefined" && navigator.mediaDevices?.getUserMedia) {
        // Reutiliza stream global se ainda estiver ativo, senão captura novo
        let stream = globalCameraStream;
        const isGlobalLive = stream && stream.getVideoTracks().some((t) => t.readyState === "live");
        if (!isGlobalLive) {
          stream = await navigator.mediaDevices.getUserMedia({ video: true });
          globalCameraStream = stream;
        }
        cameraStreamRef.current = stream;
        const videoTrack = stream!.getVideoTracks()[0];
        if (videoTrack) {
          videoTrack.onended = () => {
            cameraStreamRef.current = null;
            globalCameraStream = null;
            setCameraOn(false);
            void voiceTransport.setLocalCamera(null);
          };
        }
        setCameraOn(true);
        void voiceTransport.setLocalCamera(stream!);
      } else {
        setCameraOn(true);
      }
    } catch {
      // Sem permissão de câmera ou cancelado
    }
  };

  useEffect(() => {
    return () => {
      if (screenStreamRef.current) {
        screenStreamRef.current.getTracks().forEach((t) => t.stop());
        screenStreamRef.current = null;
        void voiceTransport.setLocalScreenShare(null);
      }
      if (cameraStreamRef.current) {
        cameraStreamRef.current.getTracks().forEach((t) => t.stop());
        cameraStreamRef.current = null;
        void voiceTransport.setLocalCamera(null);
      }
    };
  }, []);

  const [openMemberId, setOpenMemberId] = useState<string | null>(null);
  const [lastSound, setLastSound] = useState<SoundEffect | null>(null);

  const myUserId = useUiStore((s) => s.myUserId);
  const activeGuildId = useUiStore((s) => s.activeGuildId ?? guildId ?? "");
  const setActiveChannel = useUiStore((s) => s.setActiveChannel);
  const channelsByGuild = useSyncStore((s) => s.channelsByGuild);

  const profileDisplayName = useProfileStore((s) => s.displayName);
  const profileAvatarUrl = useProfileStore((s) => s.avatarUrl);
  const myAppwriteAvatarUrl = useProfileStore((s) => s.appwriteAvatarUrl);

  const guildProfiles = useSyncStore((s) =>
    activeGuildId && activeGuildId !== "home" ? s.guildMemberProfiles[activeGuildId] : undefined,
  );

  const activeGuild = useSyncStore((s) => s.guilds.find((g) => g.guildId === activeGuildId));
  const effectiveUserId =
    myUserId || (typeof matrixService?.getUserId === "function" ? matrixService.getUserId() : "") || "me";
  const myVoiceSessionId = getVoiceSessionId();
  const isGuildOwner = Boolean(
    activeGuild && (activeGuild as any).createdBy && effectiveUserId && (activeGuild as any).createdBy === effectiveUserId,
  );
  const guildRoles = useSyncStore((s) => (activeGuildId ? s.guildRoles[activeGuildId] ?? EMPTY_GUILD_ROLES : EMPTY_GUILD_ROLES));
  const userRoleIds = useSyncStore((s) =>
    activeGuildId && effectiveUserId ? s.guildMemberRoles[activeGuildId]?.[effectiveUserId] ?? EMPTY_ROLES : EMPTY_ROLES,
  );
  const channelConfig = useSyncStore((s) => s.channelPermissions[channelId]);

 // Atenuação automática: reduz volume de participantes fora do foco em calls 10+
 // Foco = activeStreamUserId ou quem está falando; demais ficam a 30% do volume base
 useEffect(() => {
 if (!isConnected || participants.length < 5) return;
 const speakingIds = new Set(participants.filter((p) => p.isSpeaking).map((p) => p.userId));
 participants.forEach((p) => {
 if (p.userId === effectiveUserId) return; // nunca atenuar a si mesmo
 const isFocused = activeStreamUserId === p.userId || speakingIds.has(p.userId);
 const baseVol = participantVolumes[p.userId] ?? 100;
 const targetVol = isFocused ? baseVol : Math.round(baseVol * 0.3);
 voiceTransport.setParticipantVolume(p.userId, targetVol);
 });
 }, [activeStreamUserId, isConnected, participants, participantVolumes, effectiveUserId]);

  const canConnectVoice = hasChannelPermission("CONNECT_VOICE", {
    userId: effectiveUserId,
    isGuildOwner,
    userRoleIds: userRoleIds || [],
    guildRoles: (guildRoles as any[]) || [],
    channelConfig,
    channelType: "voice",
  });

  const canSpeak = hasChannelPermission("SPEAK", {
    userId: effectiveUserId,
    isGuildOwner,
    userRoleIds: userRoleIds || [],
    guildRoles: (guildRoles as any[]) || [],
    channelConfig,
    channelType: "voice",
  });

  const canMuteOthers = hasChannelPermission("MUTE_MEMBERS", {
    userId: effectiveUserId,
    isGuildOwner,
    userRoleIds: userRoleIds || [],
    guildRoles: (guildRoles as any[]) || [],
    channelConfig,
    channelType: "voice",
  });

  const handleMuteAll = () => {
    const unmutedCount = participants.filter((p) => p.userId !== effectiveUserId && !p.isMuted).length;
    if (!canMuteOthers || unmutedCount === 0) return;
    const confirmed = window.confirm(`Silenciar ${unmutedCount} participante${unmutedCount > 1 ? "s" : ""}? Esta ação não pode ser desfeita em massa.`);
    if (!confirmed) return;
    participants.forEach((p) => {
      if (p.userId !== effectiveUserId && !p.isMuted) {
        voiceTransport.muteRemoteParticipant(p.userId, true);
      }
    });
  };
  // Participante do usuário local
  const myGuildProfile = effectiveUserId ? guildProfiles?.[effectiveUserId] : undefined;
  const myEffectiveName =
    myGuildProfile?.nickname || profileDisplayName || effectiveUserId.split(":")[0].replace("@", "") || "Você";
  const myEffectiveAvatar =
    (effectiveUserId ? guildProfiles?.[effectiveUserId]?.avatarUrl : null) ||
    profileAvatarUrl ||
    myAppwriteAvatarUrl ||
    null;

  const lastConnectedChannelRef = useRef<string | null>(null);

  // Canal de áudio é estritamente de áudio: ao abrir o canal, conecta automaticamente à voz (se permitido)
  useEffect(() => {
    if (!canConnectVoice) return;
    if (lastConnectedChannelRef.current !== channelId && activeVoiceChannelId !== channelId) {
      lastConnectedChannelRef.current = channelId;
      // Preserva participantes remotos já conhecidos caso existentes
      const existingOthers = useVoiceStore.getState().participants.filter((p) => {
        const sameUser = p.userId === effectiveUserId || p.userId === "me" || p.userId === myUserId;
        if (!sameUser) return true;
        // Mantém a mesma conta em outro dispositivo/call; remove apenas esta sessão
        return p.sessionId ? p.sessionId !== getVoiceSessionId() : false;
      });
      connectVoice(
        guildId ?? activeGuildId ?? "",
        guildName ?? "Comunidade Echo",
        channelId,
        channelName,
        [
          {
            userId: effectiveUserId,
            username: myEffectiveName,
            avatarUrl: myEffectiveAvatar,
            isMuted: !canSpeak,
            isDeafened: false,
            isSpeaking: false,
            volume: 100,
          },
          ...existingOthers,
        ],
      );
    }
  }, [channelId, activeVoiceChannelId, activeGuildId, guildId, guildName, effectiveUserId, myEffectiveName, myEffectiveAvatar, connectVoice, canConnectVoice, canSpeak]);

  // Ao sair/desconectar do canal de voz, volta imediatamente para o canal de texto da guilda
  const handleDisconnect = () => {
    lastConnectedChannelRef.current = channelId;
    if (screenStreamRef.current) {
      screenStreamRef.current.getTracks().forEach((t) => t.stop());
      screenStreamRef.current = null;
      void voiceTransport.setLocalScreenShare(null);
    }
    if (cameraStreamRef.current) {
      cameraStreamRef.current.getTracks().forEach((t) => t.stop());
      cameraStreamRef.current = null;
      void voiceTransport.setLocalCamera(null);
    }
    disconnectVoice();
    const tempChannel = (channelsByGuild[activeGuildId ?? ""] ?? []).find(
      (c) => c.channelId === channelId,
    );
    if ((tempChannel?.isTemporary || channelId.startsWith("temp-voice-")) && activeGuildId) {
      const existing = (channelsByGuild[activeGuildId] ?? []).filter((c) => c.channelId !== channelId);
      useSyncStore.getState().setChannels(activeGuildId, existing);
      // Salas temporárias persistidas (channelId real + isTemporary=true) precisam ser
      // deletadas do servidor também, senão o fetchChannels periódico as re-adiciona.
      if (tempChannel && !channelId.startsWith("temp-voice-")) {
        void matrixService.deleteChannel(channelId).catch(() => {});
      }
    }
    const guildChannels = (activeGuildId ? channelsByGuild[activeGuildId] : []) ?? [];
    const firstTextChannel = guildChannels.find((c) => c.type !== "voice");
    setActiveChannel(firstTextChannel?.channelId ?? null);
  };

  const myParticipant = participants.find((p) =>
    isMeParticipant(p, effectiveUserId, myUserId, myVoiceSessionId),
  );
  const isMyMuted = !canSpeak || (myParticipant?.isMuted ?? false);
  const isMyDeafened = myParticipant?.isDeafened ?? false;

  const isStudioWebcamActive = Boolean(
    isScreenSharing && isCameraOn && screenShareLayout === "studio" && !isScreenDetached,
  );

  useVoiceActivity({
    enabled: Boolean(isConnected && canConnectVoice && canSpeak && !isMyMuted && !isMyDeafened),
    isMuted: isMyMuted || isMyDeafened,
    onSpeakingChange: (speaking) => {
      setSpeaking(speaking);
      if (effectiveUserId) {
        setParticipantSpeaking(effectiveUserId, speaking);
      }
      setParticipantSpeaking("me", speaking);
    },
  });

  const localIsSharing = isScreenSharing;
  const remoteSharers = participants.filter((p) => {
    const isMe = isMeParticipant(p, effectiveUserId, myUserId, myVoiceSessionId);
    if (isMe) return false;
    return Boolean(p.isScreenSharing || remoteScreenStreams[p.userId] || (!p.hasCamera && remoteVideoStreams[p.userId]));
  });
  const hasAnyScreenShare = localIsSharing || remoteSharers.length > 0;

  // Participante cuja transmissão de tela está em foco no palco principal
  let activeParticipant: {
    userId: string;
    username: string;
    isMe: boolean;
    stream: MediaStream | null;
    config: ScreenShareConfig | null;
  } | null = null;

  if (activeStreamUserId) {
    const isMe =
      activeStreamUserId === effectiveUserId ||
      activeStreamUserId === "me" ||
      activeStreamUserId === myUserId;

    if (isMe && localIsSharing) {
      activeParticipant = {
        userId: effectiveUserId,
        username: "Você",
        isMe: true,
        stream: screenStreamRef.current,
        config: screenShareConfig,
      };
    } else {
      const p = participants.find((part) => part.userId === activeStreamUserId);
      const stream =
        remoteScreenStreams[activeStreamUserId] ||
        voiceTransport.getRemoteScreenStream(activeStreamUserId) ||
        remoteVideoStreams[activeStreamUserId] ||
        voiceTransport.getRemoteVideoStream(activeStreamUserId);
      if (p || stream) {
        activeParticipant = {
          userId: activeStreamUserId,
          username: p ? (guildProfiles?.[p.userId]?.nickname || p.username) : activeStreamUserId,
          isMe: false,
          stream: stream ?? null,
          config: null,
        };
      }
    }
  }

  // Fallback para o primeiro participante transmitindo se nenhum estiver focado
  if (!activeParticipant) {
    if (localIsSharing) {
      activeParticipant = {
        userId: effectiveUserId,
        username: "Você",
        isMe: true,
        stream: screenStreamRef.current,
        config: screenShareConfig,
      };
    } else if (remoteSharers.length > 0) {
      const first = remoteSharers[0];
      const stream =
        remoteScreenStreams[first.userId] ||
        voiceTransport.getRemoteScreenStream(first.userId) ||
        remoteVideoStreams[first.userId] ||
        voiceTransport.getRemoteVideoStream(first.userId);
      activeParticipant = {
        userId: first.userId,
        username: guildProfiles?.[first.userId]?.nickname || first.username,
        isMe: false,
        stream: stream ?? null,
        config: null,
      };
    }
  }

  const displayedStream = activeParticipant?.stream ?? null;

  // Sincroniza o MediaStream imediatamente em qualquer montagem/remontagem de layout sem tela preta
  const setScreenVideoRef = useCallback(
    (node: HTMLVideoElement | null) => {
      screenVideoRef.current = node;
      if (node && displayedStream) {
        node.muted = true;
        if (node.srcObject !== displayedStream) {
          node.srcObject = displayedStream;
        }
        node.play().catch(() => {});
      }
    },
    [displayedStream],
  );

  useEffect(() => {
    if (screenVideoRef.current) {
      if (displayedStream) {
        screenVideoRef.current.muted = true;
        if (screenVideoRef.current.srcObject !== displayedStream) {
          screenVideoRef.current.srcObject = displayedStream;
        }
        screenVideoRef.current.play().catch(() => {});
      } else {
        screenVideoRef.current.srcObject = null;
      }
    }
  }, [displayedStream, screenShareLayout, isScreenDetached]);

  useEffect(() => {
    const video = screenVideoRef.current;
    if (!video) return;

    const onEnterPiP = () => setScreenDetached(true);
    const onLeavePiP = () => setScreenDetached(false);

    video.addEventListener("enterpictureinpicture", onEnterPiP);
    video.addEventListener("leavepictureinpicture", onLeavePiP);

    return () => {
      video.removeEventListener("enterpictureinpicture", onEnterPiP);
      video.removeEventListener("leavepictureinpicture", onLeavePiP);
    };
  }, [hasAnyScreenShare, screenShareLayout]);

  useEffect(() => {
    if (isCameraOn && cameraVideoRef.current && cameraStreamRef.current) {
      if (cameraVideoRef.current.srcObject !== cameraStreamRef.current) {
        cameraVideoRef.current.srcObject = cameraStreamRef.current;
      }
      cameraVideoRef.current.play().catch(() => {});
    }
  }, [isCameraOn, screenShareLayout, isScreenDetached]);

  if (!canConnectVoice) {
    return (
      <div
        data-testid="voice-stage-restricted"
        className="flex flex-1 flex-col items-center justify-center h-full w-full bg-bg p-6 text-center select-none"
      >
        <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400 mb-4 shadow-lg shadow-amber-500/10">
          <Lock size={32} weight="bold" />
        </div>
        <h2 className="font-display text-xl font-bold text-txt">Acesso Restrito ao Canal de Áudio</h2>
        <p className="mt-1.5 text-xs text-mut max-w-md leading-relaxed">
          Você não tem permissão para conectar neste canal de voz (<span className="text-txt font-semibold">#{channelName}</span>).
        </p>
        <button
          type="button"
          onClick={handleDisconnect}
          className="mt-5 px-4 py-2 rounded-xl bg-acc text-bg text-xs font-semibold shadow-lg shadow-acc/20 hover:opacity-90 active:scale-95 transition-all cursor-pointer"
        >
          Voltar para os canais de texto
        </button>
      </div>
    );
  } const renderParticipantCard = (participant: (typeof participants)[number]) => { const isMe = isMeParticipant(participant, effectiveUserId, myUserId, myVoiceSessionId);
    const memberUserId = isMe ? effectiveUserId : participant.userId;
    const memberNick = guildProfiles?.[memberUserId]?.nickname || participant.username;
    const memberAvatar =
      (isMe ? myEffectiveAvatar : null) ||
      guildProfiles?.[memberUserId]?.avatarUrl ||
      participant.avatarUrl ||
      null;

    const isParticipantMuted = Boolean(
      participant.isMuted ||
      participant.isDeafened ||
      (isMe && (!microphoneEnabled || !headphonesEnabled))
    );

    const participantSpeaking =
      !isParticipantMuted &&
      (participant.isSpeaking ||
        speakingMembers.includes(participant.userId) ||
        (isMe && isConnected && (isSpeaking || speakingMembers.includes("me") || (effectiveUserId ? speakingMembers.includes(effectiveUserId) : false))));

    const isSharingScreen = isMe
      ? localIsSharing
      : Boolean(
          participant.isScreenSharing ||
            remoteScreenStreams[participant.userId] ||
            (!participant.hasCamera && remoteVideoStreams[participant.userId]),
        );

    const isCurrentScreenFocus = activeParticipant?.userId === memberUserId;

    const cameraStream = isMe
      ? (isCameraOn && !isStudioWebcamActive ? cameraStreamRef.current : null)
      : remoteCameraStreams[memberUserId] ||
        voiceTransport.getRemoteCameraStream(memberUserId) ||
        (!participant.isScreenSharing ? remoteVideoStreams[memberUserId] : undefined) ||
        null;

    const activeSoundboard =
      activeSoundboardByUser[memberUserId] ||
      (isMe ? activeSoundboardByUser["me"] : undefined) ||
      null;

    return (
      <ParticipantCard
        isMe={isMe}
        memberUserId={memberUserId}
        memberNick={memberNick}
        memberAvatar={memberAvatar}
        isMuted={isParticipantMuted}
        isSpeaking={participantSpeaking}
        isSharingScreen={isSharingScreen}
        isCurrentScreenFocus={isCurrentScreenFocus}
        activeSoundboard={activeSoundboard}
        cameraStream={cameraStream}
        isStudioBadge={isMe && isCameraOn && isStudioWebcamActive}
        volume={participant.volume ?? participantVolumes[memberUserId] ?? 100}
        onVolumeChange={setParticipantVolume}
        onFocusStream={setActiveStreamUserId}
          onFocusParticipant={setFocusedParticipant}
 
        openMemberId={openMemberId}
        setOpenMemberId={setOpenMemberId}
       canMuteOthers={canMuteOthers}
       onMuteRemote={(uid) => voiceTransport.muteRemoteParticipant(uid, true)}
      />
    );
  };
  const renderScreenShareStage = () => {
    if (!hasAnyScreenShare || !activeParticipant) return null;

    const isCurrentActiveMe = activeParticipant.isMe;

    return (
      <div
        ref={screenContainerRef}
        className={`relative w-full mb-6 rounded-2xl overflow-hidden shadow-2xl flex flex-col ${
          isScreenDetached
            ? "bg-surf/90 border border-acc/30 p-8 items-center justify-center text-center"
            : `bg-black/95 border border-white/[0.1] ${isStageFullscreen ? "w-full h-full max-h-none" : "aspect-video max-h-[520px]"}`
        } animate-in fade-in-0 duration-200 select-none`}
      >
        {isScreenDetached ? (
          <div className="flex flex-col items-center justify-center text-center py-4 animate-in fade-in-0 duration-200">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-acc/15 border border-acc/30 text-acc mb-3 shadow-lg shadow-acc/10">
              <PictureInPicture size={30} weight="bold" />
            </div>
            <h3 className="font-display text-base font-bold text-txt">Tela Destacada do Palco</h3>
            <p className="text-xs text-mut max-w-md mt-1 mb-5 leading-relaxed">
              A transmissão está em janela flutuante / Picture-in-Picture. Você pode movê-la livremente pela área de trabalho ou para outro monitor.
            </p>
            <button
              type="button"
              onClick={handleTogglePiP}
              className="cursor-pointer flex items-center gap-2 px-5 py-2.5 rounded-xl bg-acc text-bg text-xs font-semibold shadow-lg shadow-acc/20 hover:opacity-90 active:scale-95 transition-all"
            >
              <ArrowsInSimple size={16} weight="bold" />
              <span>Fixar Tela de Volta ao Palco</span>
            </button>
          </div>
        ) : (
          <>
            {/* Header Superior da Transmissão e Controles de Layout */}
            <div className="absolute top-0 left-0 right-0 z-20 flex flex-wrap items-center justify-between gap-2 p-3 bg-gradient-to-b from-black/90 via-black/50 to-transparent">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="flex h-2.5 w-2.5 rounded-full bg-red-500 animate-ping" />
                <span className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                  <Television size={16} weight="bold" className="text-acc" />
                  <span>
                    {isCurrentActiveMe
                      ? "Transmitindo Tela"
                      : `${activeParticipant.username} transmitindo`}
                  </span>
                  {isCurrentActiveMe && screenShareConfig?.sourceName && (
                    <span className="text-white/60 font-normal lowercase truncate max-w-[130px] sm:max-w-xs">
                      ({screenShareConfig.sourceName})
                    </span>
                  )}
                </span>
                {isCurrentActiveMe && (
                  <span className="px-2 py-0.5 rounded-md bg-white/[0.1] text-[10px] font-mono text-white/80">
                    {(() => {
                      const track = screenStreamRef.current?.getVideoTracks()[0];
                      const s = track?.getSettings?.() as MediaTrackSettings | undefined;
                      const w = s?.width, h = s?.height;
                      const f = s?.frameRate ? Math.round(s.frameRate) : null;
                      return w && h ? `${w}x${h}${f ? ` ${f}fps` : ""}` : (screenShareConfig ? `${screenShareConfig.resolution} ${screenShareConfig.fps}fps` : "1080p 60fps");
                    })()}
                  </span>
                )}
                {!isCurrentActiveMe && (
                  <span className="px-2 py-0.5 rounded-md bg-red-500/20 border border-red-500/40 text-[10px] font-semibold text-red-300">
                    AO VIVO
                  </span>
                )}

                {/* Seletor rápido de quem assistir se houver múltiplas transmissões */}
                {((localIsSharing ? 1 : 0) + remoteSharers.length) > 1 && (
                  <div className="flex items-center gap-1 bg-black/60 border border-white/[0.12] rounded-xl p-0.5 backdrop-blur-md ml-2">
                    {localIsSharing && (
                      <button
                        type="button"
                        aria-label="Alternar para sua tela"
                        onClick={() => setActiveStreamUserId(effectiveUserId)}
                        className={`cursor-pointer px-2 py-0.5 rounded-lg text-[11px] font-semibold transition-all ${
                          isCurrentActiveMe
                            ? "bg-acc text-bg shadow-xs"
                            : "text-white/70 hover:text-white hover:bg-white/[0.06]"
                        }`}
                      >
                        Você
                      </button>
                    )}
                    {remoteSharers.map((rs) => {
                      const rsNick = guildProfiles?.[rs.userId]?.nickname || rs.username;
                      const isSelected = activeParticipant?.userId === rs.userId;
                      return (
                        <button
                          key={rs.userId}
                          type="button"
                          aria-label={`Alternar para tela de ${rsNick}`}
                          onClick={() => setActiveStreamUserId(rs.userId)}
                          className={`cursor-pointer px-2 py-0.5 rounded-lg text-[11px] font-semibold transition-all truncate max-w-[100px] ${
                            isSelected
                              ? "bg-acc text-bg shadow-xs"
                              : "text-white/70 hover:text-white hover:bg-white/[0.06]"
                          }`}
                        >
                          {rsNick}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                {/* Seletor de Modos de Visualização */}
                <div className="flex items-center bg-black/60 border border-white/[0.12] rounded-xl p-0.5 backdrop-blur-md">
                  {isCurrentActiveMe && (
                    <button
                      type="button"
                      onClick={() => setScreenShareLayout("studio")}
                      title="Modo Estúdio: Câmera sobreposta à tela como webcam de streamer"
                      className={`cursor-pointer flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
                        screenShareLayout === "studio"
                          ? "bg-acc text-bg shadow-sm"
                          : "text-white/70 hover:text-white hover:bg-white/[0.05]"
                      }`}
                    >
                      <Broadcast size={14} weight="bold" />
                      <span>Estúdio</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setScreenShareLayout("split")}
                    title="Modo Split / Grade: Tela lado a lado com os participantes"
                    className={`cursor-pointer flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
                      screenShareLayout === "split"
                        ? "bg-acc text-bg shadow-sm"
                        : "text-white/70 hover:text-white hover:bg-white/[0.05]"
                    }`}
                  >
                    <Columns size={14} weight="bold" />
                    <span>Grade</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setScreenShareLayout("fullscreen")}
                    title="Modo Cinema: Tela limpa e focada"
                    className={`cursor-pointer flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold transition-all ${
                      screenShareLayout === "fullscreen"
                        ? "bg-acc text-bg shadow-sm"
                        : "text-white/70 hover:text-white hover:bg-white/[0.05]"
                    }`}
                  >
                    <SquaresFour size={14} weight="bold" />
                    <span>Cinema</span>
                  </button>
                </div>

                {/* Botão Tela Cheia real (Fullscreen API) */}
                <button
                  type="button"
                  onClick={handleToggleStageFullscreen}
                  title={isStageFullscreen ? "Sair da tela cheia (F)" : "Tela cheia (F)"}
                  aria-label="Alternar tela cheia do palco"
                  className="cursor-pointer flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white/[0.1] hover:bg-white/[0.2] text-white text-xs font-semibold backdrop-blur-md transition-all active:scale-95 border border-white/[0.1]"
                >
                  {isStageFullscreen ? <ArrowsIn size={15} weight="bold" /> : <ArrowsOut size={15} weight="bold" />}
                  <span className="hidden sm:inline">Tela Cheia</span>
                </button>

                {/* Botão Painel de Stats reais */}
                <button
                  type="button"
                  onClick={toggleStatsPanel}
                  title={showStatsPanel ? "Ocultar estatísticas" : "Estatísticas da transmissão"}
                  aria-label="Alternar estatísticas da transmissão"
                  className={`cursor-pointer flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-semibold backdrop-blur-md transition-all active:scale-95 border ${
                    showStatsPanel
                      ? "bg-acc/20 text-acc border-acc/40"
                      : "bg-white/[0.1] hover:bg-white/[0.2] text-white border-white/[0.1]"
                  }`}
                >
                  <Gauge size={15} weight="bold" />
                  <span className="hidden sm:inline">Stats</span>
                </button>

                {/* Volume do Áudio da Transmissão de Tela (para quem assiste) */}
                {!isCurrentActiveMe && (
                  <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-black/60 border border-white/[0.12] backdrop-blur-md">
                    <SpeakerHigh size={13} weight="bold" className="text-acc shrink-0" />
                    <input
                      type="range"
                      min={0}
                      max={200}
                      step={5}
                      value={screenShareVolumes[activeParticipant.userId] ?? 100}
                      onChange={(e) => setScreenShareVolume(activeParticipant.userId, Number(e.target.value))}
                      aria-label="Volume da transmissão de tela"
                      className="w-16 sm:w-20 h-1 accent-acc cursor-pointer"
                    />
                    <span className="text-[10px] font-mono text-white/80 w-7 text-right tabular-nums">
                      {screenShareVolumes[activeParticipant.userId] ?? 100}%
                    </span>
                  </div>
                )}

                {/* Botão Soltar Tela / Picture-in-Picture */}
                <button
                  type="button"
                  onClick={handleTogglePiP}
                  title="Soltar tela em janela flutuante / Picture-in-Picture para mover livremente para outro monitor"
                  aria-label="Soltar tela em janela flutuante"
                  className="cursor-pointer flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white/[0.1] hover:bg-white/[0.2] text-white text-xs font-semibold backdrop-blur-md transition-all active:scale-95 border border-white/[0.1]"
                >
                  <PictureInPicture size={15} weight="bold" />
                  <span className="hidden sm:inline">Soltar Tela</span>
                </button>

                {/* Botão Parar Transmissão / Parar de Assistir */}
                {isCurrentActiveMe ? (
                  <button
                    type="button"
                    onClick={handleToggleScreenShare}
                    className="cursor-pointer flex items-center gap-1.5 px-3 py-1 rounded-xl bg-red-500 hover:bg-red-600 text-white text-xs font-semibold shadow-md active:scale-95 transition-all"
                  >
                    <StopCircle size={15} weight="bold" />
                    <span>Parar Transmissão</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setActiveStreamUserId(null)}
                    title="Parar de assistir tela em destaque"
                    className="cursor-pointer flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white/[0.1] hover:bg-white/[0.18] text-white text-xs font-semibold border border-white/[0.12] active:scale-95 transition-all"
                  >
                    <StopCircle size={15} weight="bold" />
                    <span>Parar de Assistir</span>
                  </button>
                )}
              </div>
            </div>
          </>
        )}

        {/* AO VIVO Badge + Timer (apenas quando o usuário local está transmitindo) */}
        {isCurrentActiveMe && isScreenSharing && !isScreenDetached && (
          <div className="absolute top-4 left-4 z-20 flex items-center gap-2">
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-red-600/90 backdrop-blur-sm shadow-lg border border-red-500/30">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-white" />
              </span>
              <span className="text-[11px] font-bold text-white tracking-wide">AO VIVO</span>
            </div>
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/60 backdrop-blur-sm border border-white/[0.08]">
              <Timer size={12} weight="bold" className="text-mut" />
              <span className="text-[11px] font-mono font-semibold text-txt tabular-nums">{formatElapsed(screenShareElapsed)}</span>
            </div>
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/60 backdrop-blur-sm border border-white/[0.08]">
              <Eye size={12} weight="bold" className="text-mut" />
              <span className="text-[11px] font-semibold text-txt">{participants.length}</span>
            </div>
          </div>
        )}

        {/* Video Player Principal da Tela */}
        <video
          ref={setScreenVideoRef}
          autoPlay
          playsInline
          muted
          className={
            isScreenDetached
              ? "opacity-0 pointer-events-none absolute w-1 h-1 -z-50"
              : "w-full h-full object-contain"
          }
        />

        {/* Painel de estatísticas reais (fps/bitrate/frames/RTT) */}
        {!isScreenDetached && showStatsPanel && <StatsPanel />}

        {/* Overlaid Draggable Webcam in Studio Mode */}
        {!isScreenDetached && isStudioWebcamActive && (
          <div
            role="region"
            aria-label="Webcam Flutuante do Modo Estúdio"
            style={{
              position: "absolute",
              left: `${webcamPosition.xPercent}%`,
              top: `${webcamPosition.yPercent}%`,
              touchAction: "none",
              zIndex: 30,
            }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            className={`group cursor-grab active:cursor-grabbing select-none transition-shadow ${getWebcamSizeClass()} ${
              webcamShape === "circle" ? "rounded-full aspect-square" : "rounded-2xl"
            } overflow-hidden shadow-2xl border-2 ${
              isSpeaking
                ? "border-online ring-4 ring-online/60 shadow-[0_0_25px_rgba(16,185,129,0.45)] scale-[1.02]"
                : "border-white/30 hover:border-white/60"
            } bg-black/90 backdrop-blur-md`}
          >
            {/* Câmera da Webcam */}
            <video
              ref={setCameraVideoRef}
              autoPlay
              playsInline
              muted
              style={{ opacity: webcamOpacity, transform: webcamMirrored ? "scaleX(-1)" : undefined }}
              className="w-full h-full object-cover pointer-events-none transition-transform duration-200"
            />

            {/* Controles de Hover da Webcam */}
            <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex flex-col justify-between p-2 pointer-events-auto">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1 text-[10px] font-semibold text-white/90 bg-black/70 px-1.5 py-0.5 rounded-md backdrop-blur-sm">
                  <DotsSixVertical size={12} weight="bold" />
                  <span>Mover</span>
                </span>
                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    title="Fixar Topo Esquerda"
                    onClick={(e) => { e.stopPropagation(); snapCorner("tl"); }}
                    className="cursor-pointer px-1 py-0.5 rounded bg-black/70 hover:bg-black/90 text-white/80 hover:text-white text-[9px] font-mono"
                  >
                    TL
                  </button>
                  <button
                    type="button"
                    title="Fixar Topo Direita"
                    onClick={(e) => { e.stopPropagation(); snapCorner("tr"); }}
                    className="cursor-pointer px-1 py-0.5 rounded bg-black/70 hover:bg-black/90 text-white/80 hover:text-white text-[9px] font-mono"
                  >
                    TR
                  </button>
                  <button
                    type="button"
                    title="Fixar Base Esquerda"
                    onClick={(e) => { e.stopPropagation(); snapCorner("bl"); }}
                    className="cursor-pointer px-1 py-0.5 rounded bg-black/70 hover:bg-black/90 text-white/80 hover:text-white text-[9px] font-mono"
                  >
                    BL
                  </button>
                  <button
                    type="button"
                    title="Fixar Base Direita"
                    onClick={(e) => { e.stopPropagation(); snapCorner("br"); }}
                    className="cursor-pointer px-1 py-0.5 rounded bg-black/70 hover:bg-black/90 text-white/80 hover:text-white text-[9px] font-mono"
                  >
                    BR
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <button
                  type="button"
                  title={webcamShape === "rectangle" ? "Mudar para Círculo" : "Mudar para Retângulo"}
                  onClick={(e) => {
                    e.stopPropagation();
                    setWebcamShape(webcamShape === "rectangle" ? "circle" : "rectangle");
                  }}
                  className="cursor-pointer px-2 py-0.5 rounded bg-black/70 hover:bg-black text-white text-[10px] font-medium"
                >
                  {webcamShape === "rectangle" ? "Redondo" : "Retangular"}
                </button>
                <div className="flex items-center gap-1 bg-black/70 rounded p-0.5">
                  {(["sm", "md", "lg"] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={(e) => { e.stopPropagation(); setWebcamSize(s); }}
                      className={`cursor-pointer px-1.5 py-0.5 rounded text-[9px] uppercase font-bold ${
                        webcamSize === s ? "bg-acc text-bg" : "text-white/70 hover:text-white"
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Badge de Fala Ativa na Webcam */}
            {isSpeaking && (
              <div className="absolute bottom-1.5 left-1.5 flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-online/90 text-bg text-[9px] font-bold shadow-md">
                <Waveform size={10} weight="bold" />
                <span>Você</span>
              </div>
            )}
          </div>
        )}

        {/* Webcam Remota Sobreposta (Modo Estúdio Remoto) */}
        {!isScreenDetached &&
          activeParticipant &&
          !activeParticipant.isMe &&
          (remoteCameraStreams[activeParticipant.userId] ||
            voiceTransport.getRemoteCameraStream(activeParticipant.userId)) && (
            <div
              role="region"
              aria-label={`Webcam de ${activeParticipant.username}`}
              className="absolute bottom-4 right-4 z-30 w-44 h-28 rounded-2xl overflow-hidden shadow-2xl border-2 border-white/30 bg-black/90 backdrop-blur-md"
            >
              <RemoteParticipantVideo
                stream={
                  (remoteCameraStreams[activeParticipant.userId] ||
                    voiceTransport.getRemoteCameraStream(activeParticipant.userId))!
                }
              />
              <div className="absolute bottom-1.5 left-1.5 flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/70 text-white text-[10px] font-semibold backdrop-blur-sm">
                <VideoCamera size={10} weight="fill" className="text-online" />
                <span className="truncate max-w-[100px]">{activeParticipant.username}</span>
              </div>
            </div>
          )}

        {/* Studio Control Bar — aparece apenas no modo estúdio quando transmitindo */}
        {isCurrentActiveMe && isScreenSharing && !isScreenDetached && screenShareLayout === "studio" && (
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 px-3 py-2 rounded-2xl bg-black/80 backdrop-blur-md border border-white/[0.1] shadow-xl">
            {/* Opacidade da Webcam */}
            <div className="flex items-center gap-1.5 pr-2 border-r border-white/[0.1]">
              <span className="text-[10px] font-semibold text-mut uppercase tracking-wide">Opacidade</span>
              <input
                type="range"
                min={30}
                max={100}
                value={Math.round(webcamOpacity * 100)}
                onChange={(e) => setWebcamOpacity(Number(e.target.value) / 100)}
                className="w-16 h-1 accent-acc cursor-pointer"
              />
            </div>

            {/* Espelhar Webcam */}
            <button
              type="button"
              onClick={() => setWebcamMirrored(!webcamMirrored)}
              title={webcamMirrored ? "Desespelhar câmera" : "Espelhar câmera"}
              className={`cursor-pointer p-1.5 rounded-lg transition-all active:scale-95 ${
                webcamMirrored ? "bg-acc/20 text-acc" : "text-mut hover:text-txt hover:bg-white/[0.08]"
              }`}
            >
              <ArrowsHorizontal size={14} weight="bold" />
            </button>

            </div>
        )}
      </div>
    );
  };

  return (
    <div
      data-testid="voice-stage"
      role="region"
      aria-label="Palco de voz"
      className="flex flex-1 flex-col h-full w-full overflow-hidden bg-bg font-ui select-none"
    >
      {/* ARIA live region for auto-attenuation announcements */}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
        role="status"
      >
        {ariaAnnouncement}
      </div>
      {/* Header do Canal de Áudio — Estilo original com foco central (commit 129fd1a) */}
      <header className="flex h-12 w-full shrink-0 items-center justify-between border-b border-bd-subtle bg-surf/80 px-4 backdrop-blur-md z-10">
        {/* Esquerda: Ícone em caixa + Nome + Badge de status passivo */}
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-online/10 text-online border border-online/20 shadow-xs shrink-0">
            <SpeakerHigh size={18} weight="bold" />
          </div>

          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="font-display text-sm font-bold text-txt truncate">
                {channelName}
              </h1>
              {/* Badge de status passivo — não clicável, diagnóstico vai para UserBar */}
              {isConnecting ? (
                <span className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-[10px] font-semibold text-amber-400 shadow-xs animate-pulse">
                  <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-ping" />
                  <span>Conectando...</span>
                </span>
              ) : (
                <span className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-online/15 border border-online/30 text-[10px] font-semibold text-online shadow-xs">
                  <ConnectionIcon size={12} weight="bold" className={connectionColor} />
                  <span>Voz Conectada</span>
                </span>
              )}
              {!canSpeak && !isConnecting && (
                <span className="text-[10px] font-medium text-amber-400/80 bg-amber-500/10 px-1.5 py-0.5 rounded">
                  Ouvinte
                </span>
              )}
            </div>
            {topic && <p className="text-[11px] text-mut truncate mt-0.5">{topic}</p>}
          </div>
        </div>

        {/* Direita: Participantes + Desconectar (diagnóstico movido para UserBar) */}
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-xs text-mut/80 font-medium bg-surf2/80 px-2.5 py-1 rounded-xl border border-bd-subtle">
            {participants.length} membro(s) no áudio
          </span>

          <button
            type="button"
            onClick={handleDisconnect}
            aria-label="Desconectar do canal de voz"
            title="Sair do canal de áudio e voltar ao canal de texto"
            className="cursor-pointer flex h-8 items-center gap-1.5 px-3 rounded-xl bg-err/15 text-err border border-err/30 hover:bg-err hover:text-white transition-all active:scale-95 text-xs font-semibold shadow-xs"
          >
            <PhoneDisconnect size={15} weight="bold" />
            <span>Sair</span>
          </button>
        </div>
      </header>

      {/* Conteúdo Principal: Palco 100% de Áudio com Cards dos Participantes */}
      <div className="flex flex-1 min-h-0 w-full flex-col justify-between overflow-y-auto p-6 scrollbar-thin">

        {participants.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center text-center max-w-md mx-auto my-auto animate-in fade-in-0 duration-200">
            <div className="relative mb-4 flex h-20 w-20 items-center justify-center rounded-3xl bg-online/10 text-online border border-online/25 shadow-xl shadow-online/15">
              <SpeakerHigh size={40} weight="bold" />
            </div>
            <h2 className="font-display text-xl font-bold text-txt">
              Canal de Áudio #{channelName}
            </h2>
            <p className="mt-1 text-xs text-mut leading-relaxed max-w-sm">
              Conectando aos servidores de voz com baixa latência e animação em tempo real...
            </p>
          </div>
        ) : (
          <div className="flex flex-col w-full">
            {/* Modo Split / Grade: Tela Lado a Lado com os Participantes */}
            {hasAnyScreenShare && !isScreenDetached && screenShareLayout === "split" ? (
              <div className="flex flex-col lg:flex-row gap-6 w-full items-start">
                <div className="flex-1 w-full min-w-0">
                  {renderScreenShareStage()}
                </div>
                <div className="w-full lg:w-80 shrink-0 flex flex-col gap-3 max-h-[520px] overflow-y-auto scrollbar-thin bg-card-bg/40 p-3 rounded-2xl border border-bd-subtle">
                  <div className="flex items-center justify-between pb-2 border-b border-bd-subtle">
                    <span className="text-xs font-semibold text-mut uppercase tracking-wider">
                      Grade ({participants.length})
                    </span>
                    <span className="text-[10px] text-acc font-mono">Modo Grade</span>
                  </div>
                  <div className="flex flex-col gap-3">
                    {participants.map((p) => (
                      <Fragment key={p.sessionId ? `${p.userId}#${p.sessionId}` : p.userId}>
                        {renderParticipantCard(p)}
                      </Fragment>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-col w-full">
                {renderScreenShareStage()}
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4 w-full auto-rows-fr">
                  {participants.map((p) => (
                    <Fragment key={p.sessionId ? `${p.userId}#${p.sessionId}` : p.userId}>
                      {renderParticipantCard(p)}
                    </Fragment>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Floating Soundboard Notification Badge — Impeccable: SVG only, no emojis */}
        {lastSound && (
          <div className="flex justify-center w-full mb-2 animate-in fade-in-0 slide-in-from-bottom-2 duration-150">
            <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-acc/15 border border-acc/25 text-acc text-[11px] font-semibold shadow-lg backdrop-blur-md">
              <Waveform size={14} weight="bold" />
              <span>{lastSound.name}</span>
            </div>
          </div>
        )}

        {/* Barra Flutuante Inferior de Controles de Áudio — Impeccable Craft Floor */}
        <div className="mt-auto pt-4 pb-2 flex justify-center w-full">
          <div className="flex items-center gap-1 px-2 py-1.5 rounded-2xl bg-surf/90 border border-white/[0.06] backdrop-blur-xl shadow-2xl">
            {/* Botão Microfone */}
            <button
              type="button"
              disabled={!canSpeak}
              onClick={() => canSpeak && toggleMute()}
              aria-label={!canSpeak ? "Modo ouvinte" : isMyMuted ? "Ativar microfone" : "Silenciar microfone"}
              title={!canSpeak ? "Modo ouvinte" : isMyMuted ? "Ativar microfone" : "Silenciar"}
              className={`flex h-9 w-9 items-center justify-center rounded-xl transition-all duration-150 active:scale-95 ${
                !canSpeak
                  ? "cursor-not-allowed opacity-40 bg-white/[0.03] text-mut"
                  : isMyMuted
                    ? "cursor-pointer bg-err/15 text-err border border-err/25 hover:bg-err/25"
                    : isSpeaking
                      ? "cursor-pointer bg-online/20 text-online border border-online/40 shadow-[0_0_8px_rgba(16,185,129,0.3)]"
                      : "cursor-pointer text-txt hover:bg-white/[0.08]"
              }`}
            >
              {isMyMuted || !canSpeak ? <MicrophoneSlash size={17} weight="bold" /> : <Microphone size={17} weight="fill" />}
            </button>

            {/* Botão Fone de Ouvido */}
            <button
              type="button"
              onClick={() => toggleDeafen()}
              aria-label={isMyDeafened ? "Reativar áudio" : "Ensurdecer"}
              title={isMyDeafened ? "Reativar áudio" : "Ensurdecer"}
              className={`cursor-pointer flex h-9 w-9 items-center justify-center rounded-xl transition-all duration-150 active:scale-95 ${
                isMyDeafened
                  ? "bg-err/15 text-err border border-err/25 hover:bg-err/25"
                  : "text-txt hover:bg-white/[0.08]"
              }`}
            >
              <Headphones size={17} weight={isMyDeafened ? "bold" : "fill"} />
            </button>

            {/* Botão Mute All — apenas moderadores */}
            {canMuteOthers && participants.some((p) => p.userId !== effectiveUserId && !p.isMuted) && (
              <button
                type="button"
                onClick={handleMuteAll}
                aria-label="Silenciar todos"
                title={`Silenciar ${unmutedCount} participante${unmutedCount > 1 ? "s" : ""}`}
                className="cursor-pointer flex h-9 w-9 items-center justify-center rounded-xl text-yellow-400 hover:bg-yellow-400/15 border border-yellow-400/25 transition-all duration-150 active:scale-95"
              >
                <MicrophoneSlash size={17} weight="bold" />
              </button>
            )}

            {/* Soundboard Comunitário */}
            <SoundboardPopover
              onPlaySound={(sound) => {
                setLastSound(sound);
                const uid = myUserId || "me";
                setActiveSoundboardByUser((prev) => ({
                  ...prev,
                  [uid]: { emoji: sound.emoji, name: sound.name },
                }));
                setTimeout(() => {
                  setLastSound((curr) => (curr?.id === sound.id ? null : curr));
                  setActiveSoundboardByUser((prev) => {
                    const copy = { ...prev };
                    if (copy[uid]?.name === sound.name) delete copy[uid];
                    return copy;
                  });
                }, 2500);
              }}
            />

            {/* Botão Câmera */}
            <button
              type="button"
              onClick={handleToggleCamera}
              aria-label={isCameraOn ? "Desativar câmera" : "Ativar câmera"}
              title={isCameraOn ? "Desativar câmera" : "Ativar câmera"}
              className={`cursor-pointer flex h-9 w-9 items-center justify-center rounded-xl transition-all duration-150 active:scale-95 ${
                isCameraOn
                  ? "bg-online/20 text-online border border-online/40"
                  : "text-txt hover:bg-white/[0.08]"
              }`}
            >
              {isCameraOn ? <VideoCamera size={17} weight="bold" /> : <VideoCameraSlash size={17} weight="bold" />}
            </button>

            {/* Botão Compartilhar Tela */}
            <button
              type="button"
              onClick={handleToggleScreenShare}
              aria-label={isScreenSharing ? "Parar compartilhamento" : "Compartilhar tela"}
              title={isScreenSharing ? "Parar compartilhamento" : "Compartilhar tela"}
              className={`cursor-pointer flex h-9 items-center gap-1.5 px-2.5 rounded-xl transition-all duration-150 active:scale-95 text-[11px] font-semibold ${
                isScreenSharing
                  ? "bg-acc/20 text-acc border border-acc/30"
                  : "text-txt hover:bg-white/[0.08]"
              }`}
            >
              <Screencast size={17} weight="bold" />
              <span className="hidden sm:inline">{isScreenSharing ? "Compartilhando" : "Tela"}</span>
            </button>

            {/* Botão Configurações de Áudio */}
            <Popover open={audioSettingsOpen} onOpenChange={setAudioSettingsOpen}>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  aria-label="Configurações de áudio"
                  title="Dispositivos de áudio"
                  className="cursor-pointer flex h-9 w-9 items-center justify-center rounded-xl text-mut hover:text-txt hover:bg-white/[0.08] transition-all duration-150 active:scale-95"
                >
                  <Gear size={17} weight="bold" />
                </button>
              </PopoverTrigger>
              <PopoverContent side="top" align="center" sideOffset={12} className="w-72 p-4 rounded-2xl bg-card-bg border border-bd-subtle shadow-2xl backdrop-blur-xl">
                <div className="flex flex-col gap-3">
                  <span className="text-xs font-bold text-txt uppercase tracking-wider">Dispositivos de Áudio</span>

                  {/* Seletor de Microfone */}
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[11px] font-semibold text-mut flex items-center gap-1.5">
                      <Microphone size={12} weight="bold" />
                      <span>Microfone</span>
                    </label>
                    <select
                      value={microphoneDevice ?? ""}
                      onChange={(e) => setMicrophoneDevice(e.target.value || null)}
                      className="w-full px-3 py-2 rounded-lg bg-surf2/80 border border-bd-subtle text-xs text-txt focus:outline-none focus:border-acc cursor-pointer"
                    >
                      <option value="">Padrão do Sistema</option>
                      {availableMics.map((d) => (
                        <option key={d.deviceId} value={d.deviceId}>
                          {d.label || `Microfone (${d.deviceId.slice(0, 8)})`}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Seletor de Alto-falante */}
                  <div className="flex flex-col gap-1.5">
                    <label className="text-[11px] font-semibold text-mut flex items-center gap-1.5">
                      <SpeakerHigh size={12} weight="bold" />
                      <span>Alto-falante</span>
                    </label>
                    <select
                      value={headphonesDevice ?? ""}
                      onChange={(e) => setHeadphonesDevice(e.target.value || null)}
                      className="w-full px-3 py-2 rounded-lg bg-surf2/80 border border-bd-subtle text-xs text-txt focus:outline-none focus:border-acc cursor-pointer"
                    >
                      <option value="">Padrão do Sistema</option>
                      {availableSpeakers.map((d) => (
                        <option key={d.deviceId} value={d.deviceId}>
                          {d.label || `Alto-falante (${d.deviceId.slice(0, 8)})`}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Auto-Attenuation Toggle */}
                  <div className="flex flex-col gap-1.5 pt-2 border-t border-bd-subtle mt-1">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-semibold text-mut flex items-center gap-1.5">
                        <SpeakerHigh size={12} weight="bold" />
                        <span>Auto-Attenuation ({autoAttenuationThreshold}+)</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setAutoAttenuationEnabled(!autoAttenuationEnabled)}
                        className={`cursor-pointer px-2 py-0.5 rounded text-[10px] font-bold uppercase transition-all ${autoAttenuationEnabled ? "bg-online/20 text-online border border-online/30" : "bg-white/[0.06] text-mut border border-white/[0.08]"}`}
                      >
                        {autoAttenuationEnabled ? "ON" : "OFF"}
                      </button>
                    </div>
                    <p className="text-[9px] text-mut/70 leading-relaxed">
                      Reduz volume de participantes não-focados em chamadas grandes.
 </p>
 <div className="flex items-center gap-2 mt-1">
 <span className="text-[9px] text-mut/70 w-8 shrink-0">{autoAttenuationVolume}%</span>
 <input
 type="range"
 min={0}
 max={100}
 step={5}
 value={autoAttenuationVolume}
 onChange={(e) => setAutoAttenuationVolume(Number(e.target.value))}
 disabled={!autoAttenuationEnabled}
 className="flex-1 h-1.5 rounded-full appearance-none cursor-pointer accent-acc bg-white/[0.08] disabled:opacity-40 disabled:cursor-not-allowed"
 aria-label="Volume da auto-attenuação"
 />
 </div>
                  </div>
                </div>
              </PopoverContent>
            </Popover>

            <div className="h-5 w-[1px] bg-white/[0.08] mx-0.5" />

            {/* Botão Desconectar */}
            <button
              type="button"
              onClick={handleDisconnect}
              aria-label="Desconectar da chamada"
              title="Desconectar e voltar ao canal de texto"
              className="cursor-pointer flex h-9 w-9 items-center justify-center rounded-xl bg-err/10 text-err/80 border border-err/20 hover:bg-err hover:text-white transition-all duration-150 active:scale-95"
            >
              <PhoneDisconnect size={16} weight="bold" />
            </button>
          </div>
        </div>
      </div>

      {/* Modal Nativo do Echo para Seleção de Tela e Janela (Padrão Discord, sem webview/barra externa) */}
      <ScreenShareModal
        open={screenShareModalOpen}
        onClose={() => setScreenShareModalOpen(false)}
        onStartShare={handleStartScreenShare}
      />
    </div>
  );
}

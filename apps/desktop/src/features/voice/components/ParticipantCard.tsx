"use client";

 import { useEffect, useRef, useState, useMemo } from "react";
import {
  MicrophoneSlash,
  Waveform,
  VideoCamera,
  WifiHigh,
  WifiMedium,
  WifiLow,
  WifiX,
  SpeakerHigh,
  Television,
  Eye,
} from "@phosphor-icons/react";
import MxcImage from "@/components/media/MxcImage";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import MemberDropdownContent from "@/features/shell/MemberDropdownContent";
import MemberContextMenu from "@/features/shell/MemberContextMenu";
import { getProfileMock } from "@/lib/profile/profileMock";

export interface ParticipantCardProps {
  isMe: boolean;
  memberUserId: string;
  memberNick: string;
  memberAvatar: string | null;
  isMuted: boolean;
  isSpeaking: boolean;
  isSharingScreen: boolean;
  isCurrentScreenFocus: boolean;
  /** Badge ativo do soundboard para este participante. */
  activeSoundboard?: { emoji: string; name: string } | null;
  cameraStream: MediaStream | null;
  /** Mostra o badge "Webcam no Estúdio" (câmera sobreposta ao palco). */
  isStudioBadge?: boolean;
  volume: number;
  onVolumeChange: (userId: string, volume: number) => void;
 /** Se true, mostra botão de mute remoto (moderador). */
 canMuteOthers?: boolean;
 /** Callback para silenciar remotamente este participante. */
 onMuteRemote?: (userId: string) => void;
  onFocusStream: (userId: string) => void;
 /** Callback para focar participante na auto-attenuation (diferente de screen share focus). */
 onFocusParticipant?: (userId: string) => void;
  openMemberId: string | null;
  setOpenMemberId: (id: string | null) => void;
}

/**
 * Card de participante do palco de voz.
 * O trigger do popover NAO e um button envolvendo todo o card: conteudo
 * interativo (slider de volume, badge Ao Vivo) fica fora do controle que
 * abre o perfil, evitando DOM invalido e comportamento imprevisivel de foco.
 */
export default function ParticipantCard({
  isMe,
  memberUserId,
  memberNick,
  memberAvatar,
  isMuted,
  isSpeaking,
  isSharingScreen,
  isCurrentScreenFocus,
  activeSoundboard,
  cameraStream,
  isStudioBadge = false,
  volume,
  onVolumeChange,
 canMuteOthers,
 onMuteRemote,
  onFocusStream,
  openMemberId,
 onFocusParticipant,
  setOpenMemberId,
 isFocused,
 focusIndex,}: ParticipantCardProps) {
  const cameraVideoRef = useRef<HTMLVideoElement>(null);
 const cardRef = useRef<HTMLDivElement>(null);
 const [isVisible, setIsVisible] = useState(true);

 // Pausa vídeo remoto quando card sai da viewport (performance 10+ participantes)
 useEffect(() => {
   const el = cardRef.current;
   if (!el || typeof IntersectionObserver === "undefined") return;
   const obs = new IntersectionObserver(
     ([entry]) => setIsVisible(entry.isIntersecting),
     { rootMargin: "100px" },
   );
   obs.observe(el);
   return () => obs.disconnect();
 }, []);

  useEffect(() => {
    const video = cameraVideoRef.current;
   if (video && cameraStream && isVisible) {
      video.muted = true;
      if (video.srcObject !== cameraStream) video.srcObject = cameraStream;
      video.play().catch(() => {});
   } else if (video && !isVisible) {
     // Libera decoder quando fora da viewport
     video.pause();
     if (video.srcObject) video.srcObject = null;
    }
 }, [cameraStream, isVisible]);

 // Indicador de qualidade de rede por participante (polling leve a cada 3s)
 const [peerQuality, setPeerQuality] = useState<{ rttMs: number | null; framesDropped: number | null }>({ rttMs: null, framesDropped: null });
 useEffect(() => {
   if (isMe) return; // stats locais já estão no StatsPanel
   let cancelled = false;
   const tick = async () => {
     try {
       const { voiceTransport } = await import("@/lib/media/voiceTransport");
       const s = await voiceTransport.getPeerStats(memberUserId);
       if (!cancelled) setPeerQuality(s);
     } catch { /* silencioso */ }
   };
   void tick();
   const iv = setInterval(() => void tick(), 3000);
   return () => { cancelled = true; clearInterval(iv); };
 }, [memberUserId, isMe]);

 const qualityIcon = useMemo(() => {
   const { rttMs, framesDropped } = peerQuality;
   if (rttMs === null && framesDropped === null) return null;
   if ((rttMs !== null && rttMs > 400) || (framesDropped !== null && framesDropped > 10)) return <WifiX size={12} weight="bold" className="text-red-400" />;
   if ((rttMs !== null && rttMs > 200) || (framesDropped !== null && framesDropped > 3)) return <WifiLow size={12} weight="bold" className="text-yellow-400" />;
   if (rttMs !== null && rttMs > 100) return <WifiMedium size={12} weight="bold" className="text-orange-300" />;
   return <WifiHigh size={12} weight="bold" className="text-green-400" />;
 }, [peerQuality]);

  const memberMock = getProfileMock(memberUserId, memberNick);
  const initial = memberMock.initials;

  return (
    <MemberContextMenu
      userId={memberUserId}
      displayName={memberNick}
      avatarUrl={memberAvatar}
      onOpenProfile={() => setOpenMemberId(memberUserId)}
    >
      <div ref={cardRef} className="group relative w-full">
        <Popover
          open={openMemberId === memberUserId}
          onOpenChange={(open) => setOpenMemberId(open ? memberUserId : null)}
        >
          {/* Area clicavel de perfil: apenas avatar + nome (sem controles internos). */}
          <PopoverTrigger asChild>
            <button
              type="button"
              aria-label={`Perfil de ${memberNick}`}
           className={`cursor-pointer relative flex flex-col items-center justify-center w-full min-h-[190px] p-4 rounded-2xl transition-all duration-200 select-none ${
                isSpeaking
                  ? "bg-card-bg/95 border-2 border-online shadow-xl shadow-online/20 scale-[1.02]"
                  : "bg-card-bg/70 hover:bg-card-bg/90 border border-bd-subtle hover:border-white/[0.15] shadow-sm hover:scale-[1.01]"
              }`}
            >
              {/* Badge do Soundboard - canto superior DIREITO */}
             {/* Botão Mute Remoto — moderador, apenas em participantes remotos não silenciados */}
             {!isMe && canMuteOthers && !isMuted && onMuteRemote && (
               <button
                 type="button"
                 onClick={(e) => { e.stopPropagation(); onMuteRemote(memberUserId); }}
                 aria-label={`Silenciar ${memberNick}`}
                 title="Silenciar participante"
                 className="absolute top-3 right-3 z-30 flex h-6 w-6 items-center justify-center rounded-full bg-err/20 text-err hover:bg-err/40 border border-err/30 transition-all duration-150 active:scale-90"
               >
                 <MicrophoneSlash size={12} weight="bold" />
               </button>
             )} {/* Badge de atalho Alt+N */}
 {focusIndex != null && focusIndex >= 1 && focusIndex <= 9 && !isMe && (
 <div className="absolute top-3 left-3 z-20 flex items-center justify-center w-5 h-5 rounded bg-white/[0.12] border border-white/[0.15] text-[10px] font-bold text-txt/80 backdrop-blur-sm" title={`Alt+${focusIndex} para focar`}>
 {focusIndex}
 </div>
 )}
              {/* Badge de Foco Auto-Attenuation */}
              {isFocused && !isMe && (
                <div className="absolute top-3 right-10 z-20 flex items-center gap-1 rounded-full bg-acc/20 border border-acc/40 px-1.5 py-0.5 text-[9px] font-bold text-acc backdrop-blur-sm">
                  <Eye size={10} weight="bold" />
                  <span>Focado</span>
                </div>
              )}

              {/* Indicador de qualidade de rede - canto superior ESQUERDO */}
              {!isMe && qualityIcon && (
                <div
                  className="absolute top-3 left-3 z-20 flex items-center gap-1 rounded-full bg-black/60 backdrop-blur-sm px-1.5 py-0.5"
                  title={`RTT: ${peerQuality.rttMs ?? "--"}ms | Perdas: ${peerQuality.framesDropped ?? "--"}`}
                >
                  {qualityIcon}
                </div>
              )}
              {activeSoundboard && (
                <div
                  className="absolute top-3 right-3 z-20 flex items-center gap-1 rounded-full bg-acc text-bg px-2.5 py-0.5 text-[11px] font-bold shadow-lg shadow-acc/30 animate-bounce"
                  title={activeSoundboard.name}
                >
                  <span>{activeSoundboard.emoji}</span>
                  <span className="truncate max-w-[80px]">{activeSoundboard.name}</span>
                </div>
              )}

              {/* Camera Ao Vivo ou Avatar */}
              {cameraStream ? (
                <div className="relative w-full h-36 rounded-xl overflow-hidden border border-white/[0.1] shadow-inner bg-black mb-2">
                  <video
                    ref={cameraVideoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute bottom-2 left-2 flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/60 backdrop-blur-md text-[10px] text-white">
                    <VideoCamera size={12} weight="fill" className="text-online" />
                    <span>{isMe ? "Câmera ativa" : "Câmera"}</span>
                  </div>
                </div>
              ) : (
                <div className="relative mt-2">
                  {memberAvatar ? (
                    <MxcImage
                      mxcUrl={memberAvatar}
                      alt={memberNick}
                      name={memberNick}
                      userId={memberUserId}
                      className={`h-20 w-20 rounded-full object-cover shadow-lg transition-all duration-150 ${
                        isSpeaking
                          ? "ring-4 ring-online shadow-[0_0_30px_rgba(16,185,129,0.5)] border-online/50 scale-[1.03] animate-speaking-ring"
                          : "ring-2 ring-bd-subtle group-hover:ring-acc/50"
                      }`}
                      width={80}
                      height={80}
                    />
                  ) : (
                    <div
                      className={`flex h-20 w-20 items-center justify-center rounded-full bg-acc text-bg font-display text-2xl font-black shadow-lg transition-all duration-150 ${
                        isSpeaking
                          ? "ring-4 ring-online shadow-[0_0_30px_rgba(16,185,129,0.5)] border-online/50 scale-[1.03] animate-speaking-ring"
                          : "ring-2 ring-bd-subtle group-hover:ring-acc/50"
                      }`}
                    >
                      {initial}
                    </div>
                  )}

                  {/* Badge de microfone mutado */}
                  {isMuted && (
                    <div
                      className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-err text-white ring-2 ring-card-bg shadow-sm"
                      title="Microfone mutado"
                    >
                      <MicrophoneSlash size={13} weight="bold" />
                    </div>
                  )}
                </div>
              )}

              {isStudioBadge && (
                <span className="mt-1 px-2 py-0.5 rounded-md bg-acc/15 text-acc text-[10px] font-semibold border border-acc/30">
                  Webcam no Estúdio
                </span>
              )}

              <div className="mt-3 flex flex-col items-center max-w-[90%]">
                <span className="font-display text-sm font-bold text-txt truncate group-hover:text-acc transition-colors">
                  {memberNick}
                </span>
                <span className="text-[11px] text-mut/80 font-mono truncate">
                  {isMe ? "(você)" : `@${memberUserId.split(":")[0].replace("@", "")}`}
                </span>
              </div>

              {/* Badge de texto de fala */}
              {isSpeaking && (
                <span className="mt-2 flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-online/15 border border-online/30 text-[9px] font-bold uppercase tracking-wider text-online animate-speaking-badge">
                  <Waveform size={11} weight="bold" />
                  <span>Falando</span>
                </span>
              )}

              {/* Equalizer de fala - canto ESQUERDO (nao sobrepoe soundboard) */}
              {isSpeaking && (
                <div
                  className="absolute top-3 left-3 z-20 flex items-center gap-0.5 px-2 py-1 rounded-full bg-online/15 border border-online/30 animate-speaking-badge"
                  title="Falando agora"
                >
                  <span className="w-1 h-3 rounded-full bg-online animate-[pulse_0.6s_ease-in-out_infinite]" />
                  <span className="w-1 h-4 rounded-full bg-online animate-[pulse_0.4s_ease-in-out_infinite_150ms]" />
                  <span className="w-1 h-2 rounded-full bg-online animate-[pulse_0.5s_ease-in-out_infinite_300ms]" />
                </div>
              )}
            </button>
          </PopoverTrigger>

          <PopoverContent
            side="bottom"
            align="center"
            sideOffset={8}
            collisionPadding={16}
            className="w-auto p-0 border-0 bg-transparent shadow-none max-w-none outline-none z-50"
          >
            <MemberDropdownContent
              userId={memberUserId}
              initialDisplayName={memberNick}
              initialAvatarUrl={memberAvatar}
              onClose={() => setOpenMemberId(null)}
            />
          </PopoverContent>
        </Popover>

        {/* Badge Ao Vivo FORA do trigger - controle proprio clicavel */}
        {isSharingScreen && (
          <div
            role="button"
            tabIndex={0}
            onClick={() => { onFocusStream(memberUserId); onFocusParticipant?.(memberUserId); }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onFocusStream(memberUserId);
              }
            }}
            title={isMe ? "Você está transmitindo tela" : `Assistir transmissão de ${memberNick}`}
            className={`absolute bottom-12 left-3 z-30 flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider shadow-lg transition-all cursor-pointer ${
              isCurrentScreenFocus
                ? "bg-red-500 text-white shadow-red-500/30 animate-pulse"
                : "bg-red-500/20 border border-red-500/40 text-red-400 hover:bg-red-500 hover:text-white"
            }`}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-current animate-ping" />
            <Television size={13} weight="bold" />
            <span>{isCurrentScreenFocus ? "Assistindo" : "Ao Vivo"}</span>
          </div>
        )}

        {/* Slider de volume FORA do trigger - sem DOM invalido */}
        {!isMe && (
          <div
            className="absolute bottom-2 right-2 left-2 z-30"
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-black/80 backdrop-blur-md border border-white/[0.1] opacity-0 group-hover:opacity-100 transition-opacity duration-150">
              <SpeakerHigh size={12} weight="bold" className="text-mut shrink-0" />
              <input
                type="range"
                min={0}
                max={200}
                step={5}
                value={volume}
                onChange={(e) => onVolumeChange(memberUserId, Number(e.target.value))}
                aria-label={`Volume de ${memberNick}`}
                className="w-full h-1 accent-acc cursor-pointer"
              />
              <span className="text-[9px] font-mono text-mut w-7 text-right tabular-nums">
                {volume}%
              </span>
            </div>
          </div>
        )}
      </div>
    </MemberContextMenu>
  );
}

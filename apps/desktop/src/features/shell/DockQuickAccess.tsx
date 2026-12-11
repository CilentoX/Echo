import { useSettingsStore } from "@/stores/settingsStore";
import { useProfileStore } from "@/stores/profileStore";
import { useVoiceStore } from "@/stores/voiceStore";
import {
  Microphone,
  MicrophoneSlash,
  Headphones,
  SpeakerHigh,
  Waveform,
  Lightning,
  Keyboard,
  Eye,
  EyeSlash,
  Smiley,
  Trash,
  MonitorPlay,
} from "@phosphor-icons/react";
import { Slider } from "@/components/ui/slider";

interface DockQuickAccessProps {
  onClose: () => void;
}

/**
 * DockQuickAccess — Painel unificado de acesso rápido da dock central.
 * 3 seções: Áudio & Dispositivos | Voz & Chamada | Presença & Status
 */
export default function DockQuickAccess({ onClose: _onClose }: DockQuickAccessProps) {
  // ── Audio settings ──
  const microphoneEnabled = useSettingsStore((s) => s.microphoneEnabled);
  const setMicrophoneEnabled = useSettingsStore((s) => s.setMicrophoneEnabled);
  const headphonesEnabled = useSettingsStore((s) => s.headphonesEnabled);
  const setHeadphonesEnabled = useSettingsStore((s) => s.setHeadphonesEnabled);
  const inputVolume = useSettingsStore((s) => s.inputVolume);
  const setInputVolume = useSettingsStore((s) => s.setInputVolume);
  const outputVolume = useSettingsStore((s) => s.outputVolume);
  const setOutputVolume = useSettingsStore((s) => s.setOutputVolume);
  const noiseSuppression = useSettingsStore((s) => s.noiseSuppression);
  const setNoiseSuppression = useSettingsStore((s) => s.setNoiseSuppression);
  const echoCancellation = useSettingsStore((s) => s.echoCancellation);
  const setEchoCancellation = useSettingsStore((s) => s.setEchoCancellation);

  // ── Voice settings ──
  const inputMode = useSettingsStore((s) => s.inputMode);
  const setInputMode = useSettingsStore((s) => s.setInputMode);
  const pushToTalkKey = useSettingsStore((s) => s.pushToTalkKey);
  const vadSensitivity = useSettingsStore((s) => s.vadSensitivity);
  const setVadSensitivity = useSettingsStore((s) => s.setVadSensitivity);
  const voiceSoundsEnabled = useSettingsStore((s) => s.voiceSoundsEnabled);
  const setVoiceSoundsEnabled = useSettingsStore((s) => s.setVoiceSoundsEnabled);
  const isConnected = useVoiceStore((s) => s.isConnected);
  const isScreenSharing = useVoiceStore((s) => s.isScreenSharing);

  // ── Presence ──
  const presence = useProfileStore((s) => s.presence ?? "online");
  const setPresence = useProfileStore((s) => s.setPresence);
  const customStatus = useProfileStore((s) => s.customStatus);
  const setCustomStatus = useProfileStore((s) => s.setCustomStatus);
  const onlineStatusVisible = useSettingsStore((s) => s.onlineStatusVisible);
  const setOnlineStatusVisible = useSettingsStore((s) => s.setOnlineStatusVisible);

  const statusOptions = [
    { id: "online", label: "Online", icon: null, color: "bg-online" },
    { id: "idle", label: "Ausente", icon: null, color: "bg-idle" },
    { id: "dnd", label: "Não perturbe", icon: null, color: "bg-dnd" },
    { id: "offline", label: "Invisível", icon: null, color: "bg-offline" },
  ] as const;

  return (
    <div
      data-testid="dock-quick-access"
      className="w-80 max-h-[480px] overflow-y-auto rounded-xl border border-white/[0.08] bg-surf/95 p-3 shadow-2xl backdrop-blur-xl select-none text-txt font-ui space-y-3"
      role="dialog"
      aria-label="Acesso rápido"
    >
      {/* ═══ SEÇÃO A: ÁUDIO & DISPOSITIVOS ═══ */}
      <section>
        <h3 className="text-[9px] font-bold uppercase tracking-wider text-mut mb-2">Áudio</h3>

        <div className="space-y-2">
          {/* Mic toggle */}
          <button
            type="button"
            onClick={() => setMicrophoneEnabled(!microphoneEnabled)}
            className={`flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-xs transition-all ${
              microphoneEnabled
                ? "text-txt hover:bg-white/[0.06]"
                : "text-err bg-err/10 hover:bg-err/15"
            }`}
          >
            {microphoneEnabled ? <Microphone size={16} weight="fill" /> : <MicrophoneSlash size={16} weight="bold" />}
            <span className="flex-1 text-left">{microphoneEnabled ? "Microfone ativo" : "Microfone silenciado"}</span>
            <span className={`h-2 w-2 rounded-full ${microphoneEnabled ? "bg-online" : "bg-err"}`} />
          </button>

          {/* Deafen toggle */}
          <button
            type="button"
            onClick={() => setHeadphonesEnabled(!headphonesEnabled)}
            className={`flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-xs transition-all ${
              headphonesEnabled
                ? "text-txt hover:bg-white/[0.06]"
                : "text-err bg-err/10 hover:bg-err/15"
            }`}
          >
            {headphonesEnabled ? <SpeakerHigh size={16} weight="fill" /> : <Headphones size={16} weight="bold" />}
            <span className="flex-1 text-left">{headphonesEnabled ? "Áudio ativo" : "Áudio desativado"}</span>
            <span className={`h-2 w-2 rounded-full ${headphonesEnabled ? "bg-online" : "bg-err"}`} />
          </button>

          {/* Volume sliders */}
          <Slider label="Entrada" value={inputVolume} onChange={setInputVolume} />
          <Slider label="Saída" value={outputVolume} onChange={setOutputVolume} />

          {/* Processing toggles */}
          <div className="flex gap-1.5 pt-1">
            <button
              type="button"
              onClick={() => setNoiseSuppression(!noiseSuppression)}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-[10px] font-medium transition-all ${
                noiseSuppression
                  ? "border-acc/30 bg-acc/10 text-acc"
                  : "border-white/[0.08] bg-white/[0.03] text-mut hover:bg-white/[0.06]"
              }`}
              title="Supressão de ruído"
            >
              <Waveform size={12} weight="bold" />
              Ruído
            </button>
            <button
              type="button"
              onClick={() => setEchoCancellation(!echoCancellation)}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-[10px] font-medium transition-all ${
                echoCancellation
                  ? "border-acc/30 bg-acc/10 text-acc"
                  : "border-white/[0.08] bg-white/[0.03] text-mut hover:bg-white/[0.06]"
              }`}
              title="Cancelamento de eco"
            >
              <Lightning size={12} weight="bold" />
              Eco
            </button>
          </div>
        </div>
      </section>

      <div className="border-b border-white/[0.06]" />

      {/* ═══ SEÇÃO B: VOZ & CHAMADA ═══ */}
      <section>
        <h3 className="text-[9px] font-bold uppercase tracking-wider text-mut mb-2">Voz</h3>

        <div className="space-y-2">
          {/* Input mode */}
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-mut w-16 shrink-0">Modo</span>
            <button
              type="button"
              onClick={() => setInputMode(inputMode === "voice_activity" ? "push_to_talk" : "voice_activity")}
              className={`flex items-center gap-1.5 h-7 px-3 rounded-md text-[10px] font-bold uppercase tracking-wider border transition-all active:scale-95 ${
                inputMode === "push_to_talk"
                  ? "bg-acc/15 text-acc border-acc/30 hover:bg-acc/25"
                  : "bg-white/[0.06] text-mut border-white/[0.1] hover:bg-white/[0.12] hover:text-txt"
              }`}
            >
              <Keyboard size={10} weight="bold" />
              {inputMode === "push_to_talk" ? "PTT" : "AUTO"}
            </button>
          </div>

          {/* PTT key display */}
          {inputMode === "push_to_talk" && (
            <div className="flex items-center gap-2">
              <span className="text-[10px] text-mut w-16 shrink-0">Tecla</span>
              <span className="flex-1 rounded-md border border-white/[0.08] bg-white/[0.04] px-2 py-1 text-[10px] font-mono text-txt">
                {pushToTalkKey.replace(/^(Key|Digit)/, "")}
              </span>
            </div>
          )}

          {/* VAD sensitivity (only when AUTO) */}
          {inputMode === "voice_activity" && (
            <Slider label="Sensibilidade" value={vadSensitivity} onChange={setVadSensitivity} />
          )}

          {/* Voice sounds toggle */}
          <button
            type="button"
            onClick={() => setVoiceSoundsEnabled(!voiceSoundsEnabled)}
            className={`flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-xs transition-all ${
              voiceSoundsEnabled
                ? "text-txt hover:bg-white/[0.06]"
                : "text-mut hover:bg-white/[0.06]"
            }`}
          >
            <span className="flex-1 text-left">Sons de notificação</span>
            <span className={`h-2 w-2 rounded-full ${voiceSoundsEnabled ? "bg-online" : "bg-white/[0.15]"}`} />
          </button>

          {/* Screen share (only when in call) */}
          {isConnected && (
            <div className="flex items-center gap-2 pt-1">
              <MonitorPlay
                size={14}
                weight={isScreenSharing ? "fill" : "regular"}
                className={isScreenSharing ? "text-acc" : "text-mut"}
              />
              <span className={`text-xs ${isScreenSharing ? "text-acc font-medium" : "text-mut"}`}>
                {isScreenSharing ? "Compartilhando tela" : "Tela não compartilhada"}
              </span>
            </div>
          )}
        </div>
      </section>

      <div className="border-b border-white/[0.06]" />

      {/* ═══ SEÇÃO C: PRESENÇA & STATUS ═══ */}
      <section>
        <h3 className="text-[9px] font-bold uppercase tracking-wider text-mut mb-2">Presença</h3>

        <div className="space-y-2">
          {/* Status selector grid */}
          <div className="grid grid-cols-2 gap-1.5">
            {statusOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPresence?.(opt.id)}
                className={`flex items-center gap-2 rounded-lg border px-2 py-1.5 text-[11px] font-medium transition-all ${
                  presence === opt.id
                    ? "border-white/[0.15] bg-white/[0.08] text-txt"
                    : "border-transparent bg-white/[0.03] text-mut hover:bg-white/[0.06] hover:text-txt"
                }`}
              >
                <span className={`h-2.5 w-2.5 rounded-full ${opt.color}`} />
                {opt.label}
              </button>
            ))}
          </div>

          {/* Custom status display + clear */}
          <div className="flex items-center gap-2 rounded-lg border border-white/[0.06] bg-white/[0.03] px-2 py-1.5">
            <Smiley size={14} className="shrink-0 text-mut" />
            <span className="flex-1 truncate text-[11px] text-txt">
              {customStatus?.text || "Sem status customizado"}
            </span>
            {customStatus && (
              <button
                type="button"
                onClick={() => setCustomStatus?.(null)}
                className="shrink-0 rounded p-0.5 text-mut hover:text-err hover:bg-err/10 transition-all"
                title="Limpar status"
              >
                <Trash size={12} weight="bold" />
              </button>
            )}
          </div>

          {/* Online visibility toggle */}
          <button
            type="button"
            onClick={() => setOnlineStatusVisible(!onlineStatusVisible)}
            className={`flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-xs transition-all ${
              onlineStatusVisible
                ? "text-txt hover:bg-white/[0.06]"
                : "text-mut hover:bg-white/[0.06]"
            }`}
          >
            {onlineStatusVisible ? <Eye size={14} /> : <EyeSlash size={14} />}
            <span className="flex-1 text-left">
              {onlineStatusVisible ? "Status visível para outros" : "Status oculto"}
            </span>
            <span className={`h-2 w-2 rounded-full ${onlineStatusVisible ? "bg-online" : "bg-white/[0.15]"}`} />
          </button>
        </div>
      </section>
    </div>
  );
}

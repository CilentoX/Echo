import { create } from "zustand";
import { desktopConfig, type AppAudioConfig } from "@/lib/storage/desktopConfig";

export interface SettingsState {
  /** Notificações */
  nativeNotifications: boolean;   // banners do SO + click-to-focus
  messageSound: boolean;          // áudio ao receber mensagem
  mentionOnly: boolean;           // notificar apenas menções

  /** Voz e vídeo */
  microphoneEnabled: boolean;     // permitir uso do microfone / não mutado
  microphoneDevice: string | null; // ID do dispositivo selecionado
  cameraEnabled: boolean;         // permitir uso da câmera
  cameraDevice: string | null;    // ID do dispositivo selecionado
  headphonesEnabled: boolean;     // permitir saída de áudio / não ensurdecido (deafened)
  headphonesDevice: string | null; // ID do dispositivo selecionado

  /** Configurações Avançadas de Áudio */
  inputVolume: number;            // 0 a 100
  outputVolume: number;           // 0 a 100
  noiseSuppression: boolean;      // cancelamento de ruído
  echoCancellation: boolean;      // cancelamento de eco
  autoGainControl: boolean;       // controle automático de ganho
  inputMode: "voice_activity" | "push_to_talk";
  pushToTalkKey: string;
  pttActive: boolean;
  vadAutoSensitivity: boolean;    // determinação automática de sensibilidade
  vadSensitivity: number;         // limiar de sensibilidade manual (0 a 100)
  voiceSoundsEnabled: boolean;    // reproduzir chimes ao entrar/sair/mutar

  /** Privacidade */
  onlineStatusVisible: boolean;   // outros veem se você está online
  readReceipts: boolean;          // enviar recibos de leitura
  typingVisible: boolean;         // mostrar "está digitando…"

  /** Screen Share Preferences (persistidas) */
  screenShareResolution: "720p" | "1080p";
  screenShareFps: 30 | 60;
  screenShareAudio: boolean;
  screenShareQuality: "auto" | "low" | "medium" | "high";
  screenShareContentHint: "auto" | "detail" | "motion" | "text";

  /** Quick Switch Favorites — IDs de canais/guildas/DMs fixados pelo usuário */
  quickSwitchFavorites: string[];

  /** Volumes individuais persistidos (0 a 200) por participante e por transmissão de tela */
  participantVolumes: Record<string, number>;
  screenShareVolumes: Record<string, number>;

 /** Auto-Attenuation preferences (persisted) */
 autoAttenuationEnabled: boolean;
 autoAttenuationThreshold: number;
 autoAttenuationVolume: number;
 focusedParticipantId: string | null;

  /** Sessões */
  currentSessionDevice: string | null;

  toggleQuickSwitchFavorite(id: string): void;
  setQuickSwitchFavorites(ids: string[]): void;
  setParticipantVolume(userId: string, volume: number): void;
  setScreenShareVolume(userId: string, volume: number): void;
  setAutoAttenuationEnabled(v: boolean): void;
  setAutoAttenuationThreshold(v: number): void;
  setAutoAttenuationVolume(v: number): void;
  setFocusedParticipantId(v: string | null): void;

  setScreenShareResolution(v: "720p" | "1080p"): void;
  setScreenShareFps(v: 30 | 60): void;
  setScreenShareAudio(v: boolean): void;
  setScreenShareQuality(v: "auto" | "low" | "medium" | "high"): void;
  setScreenShareContentHint(v: "auto" | "detail" | "motion" | "text"): void;

  setNativeNotifications(v: boolean): void;
  setMessageSound(v: boolean): void;
  setMentionOnly(v: boolean): void;

  setMicrophoneEnabled(v: boolean): void;
  setMicrophoneDevice(id: string | null): void;
  setCameraEnabled(v: boolean): void;
  setCameraDevice(id: string | null): void;
  setHeadphonesEnabled(v: boolean): void;
  setHeadphonesDevice(id: string | null): void;

  setInputVolume(v: number): void;
  setOutputVolume(v: number): void;
  setNoiseSuppression(v: boolean): void;
  setEchoCancellation(v: boolean): void;
  setAutoGainControl(v: boolean): void;
  setInputMode(mode: "voice_activity" | "push_to_talk"): void;
  setPushToTalkKey(key: string): void;
  setPttActive(v: boolean): void;
  setVadAutoSensitivity(v: boolean): void;
  setVadSensitivity(v: number): void;
  setVoiceSoundsEnabled(v: boolean): void;

  setOnlineStatusVisible(v: boolean): void;
  setReadReceipts(v: boolean): void;
  setTypingVisible(v: boolean): void;
  setCurrentSessionDevice(id: string | null): void;

  initFromDesktopConfig(): void;
  reset(): void;
}

function persistAudioConfig(state: Partial<SettingsState>) {
  try {
    const existing = (desktopConfig.get("audio") as AppAudioConfig) || {};
    desktopConfig.set("audio", {
      ...existing,
      inputDeviceId: state.microphoneDevice !== undefined ? state.microphoneDevice : existing.inputDeviceId,
      outputDeviceId: state.headphonesDevice !== undefined ? state.headphonesDevice : existing.outputDeviceId,
      inputVolume: state.inputVolume !== undefined ? state.inputVolume : existing.inputVolume,
      outputVolume: state.outputVolume !== undefined ? state.outputVolume : existing.outputVolume,
      muted: state.microphoneEnabled !== undefined ? !state.microphoneEnabled : existing.muted,
      deafened: state.headphonesEnabled !== undefined ? !state.headphonesEnabled : existing.deafened,
      noiseSuppression: state.noiseSuppression !== undefined ? state.noiseSuppression : existing.noiseSuppression,
      echoCancellation: state.echoCancellation !== undefined ? state.echoCancellation : existing.echoCancellation,
      autoGainControl: state.autoGainControl !== undefined ? state.autoGainControl : existing.autoGainControl,
      inputMode: state.inputMode !== undefined ? state.inputMode : existing.inputMode,
      pushToTalkKey: state.pushToTalkKey !== undefined ? state.pushToTalkKey : existing.pushToTalkKey,
      vadAutoSensitivity: state.vadAutoSensitivity !== undefined ? state.vadAutoSensitivity : existing.vadAutoSensitivity,
      vadSensitivity: state.vadSensitivity !== undefined ? state.vadSensitivity : existing.vadSensitivity,
      voiceSoundsEnabled: state.voiceSoundsEnabled !== undefined ? state.voiceSoundsEnabled : existing.voiceSoundsEnabled,
    });
  } catch {}
}

export const useSettingsStore = create<SettingsState>()((set, get) => ({
  nativeNotifications: (() => {
    try {
      const raw = localStorage.getItem("echo:nativeNotifications");
      return raw !== null ? JSON.parse(raw) : true;
    } catch { return true; }
  })(),
  messageSound: (() => {
    try {
      const raw = localStorage.getItem("echo:messageSound");
      return raw !== null ? JSON.parse(raw) : true;
    } catch { return true; }
  })(),
  mentionOnly: (() => {
    try {
      const raw = localStorage.getItem("echo:mentionOnly");
      return raw !== null ? JSON.parse(raw) : false;
    } catch { return false; }
  })(),

  microphoneEnabled: true,
  microphoneDevice: null,
  cameraEnabled: true,
  cameraDevice: null,
  headphonesEnabled: true,
  headphonesDevice: null,

  inputVolume: 100,
  outputVolume: 100,
  noiseSuppression: true,
  echoCancellation: true,
  autoGainControl: true,
  inputMode: "voice_activity",
  pushToTalkKey: "ControlLeft",
  pttActive: false,
  vadAutoSensitivity: true,
  vadSensitivity: 40,
  voiceSoundsEnabled: true,

  onlineStatusVisible: true,
  readReceipts: true,
  typingVisible: true,

  screenShareResolution: "1080p",
  screenShareFps: 60,
  screenShareAudio: true,
  screenShareQuality: "auto",
  screenShareContentHint: "auto",

  quickSwitchFavorites: (() => {
    try {
      const raw = localStorage.getItem("echo:quickSwitchFavorites");
      return raw !== null ? JSON.parse(raw) : [];
    } catch { return [] as string[]; }
  })(),

  participantVolumes: (() => {
    try {
      const raw = localStorage.getItem("echo:participantVolumes");
      return raw !== null ? JSON.parse(raw) : {};
    } catch { return {} as Record<string, number>; }
  })(),

  screenShareVolumes: (() => {
    try {
      const raw = localStorage.getItem("echo:screenShareVolumes");
      return raw !== null ? JSON.parse(raw) : {};
    } catch { return {} as Record<string, number>; }
  })(),

 autoAttenuationEnabled: (() => {
 try {
 const raw = localStorage.getItem("echo:autoAttenuationEnabled");
 return raw !== null ? JSON.parse(raw) : true;
 } catch { return true; }
 })(),
 autoAttenuationThreshold: (() => {
 try {
 const raw = localStorage.getItem("echo:autoAttenuationThreshold");
 return raw !== null ? JSON.parse(raw) : 10;
 } catch { return 10; }
 })(),
 autoAttenuationVolume: (() => {
 try {
 const raw = localStorage.getItem("echo:autoAttenuationVolume");
 return raw !== null ? JSON.parse(raw) : 30;
 } catch { return 30; }
 })(),

 focusedParticipantId: (() => {
 try {
 const raw = localStorage.getItem("echo:focusedParticipantId");
 return raw !== null ? JSON.parse(raw) : null;
 } catch { return null; }
 })(),

  currentSessionDevice: null,

  setParticipantVolume: (userId, volume) => {
    set((s) => {
      const next = { ...s.participantVolumes, [userId]: volume };
      try { localStorage.setItem("echo:participantVolumes", JSON.stringify(next)); } catch {}
      return { participantVolumes: next };
    });
  },

  setScreenShareVolume: (userId, volume) => {
    set((s) => {
      const next = { ...s.screenShareVolumes, [userId]: volume };
      try { localStorage.setItem("echo:screenShareVolumes", JSON.stringify(next)); } catch {}
      return { screenShareVolumes: next };
    });
  },

 setAutoAttenuationEnabled: (v: boolean) => {
 set({ autoAttenuationEnabled: v });
 try { localStorage.setItem("echo:autoAttenuationEnabled", JSON.stringify(v)); } catch {}
 },
 setAutoAttenuationThreshold: (v: number) => {
 set({ autoAttenuationThreshold: v });
 try { localStorage.setItem("echo:autoAttenuationThreshold", JSON.stringify(v)); } catch {}
 },
 setAutoAttenuationVolume: (v: number) => {
 set({ autoAttenuationVolume: v });
 try { localStorage.setItem("echo:autoAttenuationVolume", JSON.stringify(v)); } catch {}
 },

 setFocusedParticipantId: (v: string | null) => {
 set({ focusedParticipantId: v });
 try { localStorage.setItem("echo:focusedParticipantId", JSON.stringify(v)); } catch {}
 },

  toggleQuickSwitchFavorite: (id) => {
    const current = get().quickSwitchFavorites;
    const next = current.includes(id)
      ? current.filter((f) => f !== id)
      : [...current, id];
    set({ quickSwitchFavorites: next });
    try { localStorage.setItem("echo:quickSwitchFavorites", JSON.stringify(next)); } catch {}
  },
  setQuickSwitchFavorites: (ids) => {
    set({ quickSwitchFavorites: ids });
    try { localStorage.setItem("echo:quickSwitchFavorites", JSON.stringify(ids)); } catch {}
  },

  setScreenShareResolution: (v) => set({ screenShareResolution: v }),
  setScreenShareFps: (v) => set({ screenShareFps: v }),
  setScreenShareAudio: (v) => set({ screenShareAudio: v }),
  setScreenShareQuality: (v) => set({ screenShareQuality: v }),
  setScreenShareContentHint: (v) => set({ screenShareContentHint: v }),

  setNativeNotifications: (v) => {
    set({ nativeNotifications: v });
    try { localStorage.setItem("echo:nativeNotifications", JSON.stringify(v)); } catch {}
  },
  setMessageSound: (v) => {
    set({ messageSound: v });
    try { localStorage.setItem("echo:messageSound", JSON.stringify(v)); } catch {}
  },
  setMentionOnly: (v) => {
    set({ mentionOnly: v });
    try { localStorage.setItem("echo:mentionOnly", JSON.stringify(v)); } catch {}
  },

  setMicrophoneEnabled: (v) => {
    set({ microphoneEnabled: v });
    persistAudioConfig({ microphoneEnabled: v });
  },
  setMicrophoneDevice: (id) => {
    set({ microphoneDevice: id });
    persistAudioConfig({ microphoneDevice: id });
    import("@/lib/media/voiceTransport").then(({ voiceTransport: webrtcVoice }) => {
      void webrtcVoice.switchMicrophone(id);
    }).catch(() => {});
  },
  setCameraEnabled: (v) => set({ cameraEnabled: v }),
  setCameraDevice: (id) => set({ cameraDevice: id }),
  setHeadphonesEnabled: (v) => {
    set({ headphonesEnabled: v });
    persistAudioConfig({ headphonesEnabled: v });
  },
  setHeadphonesDevice: (id) => {
    set({ headphonesDevice: id });
    persistAudioConfig({ headphonesDevice: id });
    // Aplica setSinkId em todos os peers remotos ativos via webrtcVoice
    import("@/lib/media/voiceTransport").then(({ voiceTransport: webrtcVoice }) => {
      void webrtcVoice.setOutputDevice(id);
    }).catch(() => {});
  },

  setInputVolume: (v) => {
    set({ inputVolume: v });
    persistAudioConfig({ inputVolume: v });
  },
  setOutputVolume: (v) => {
    set({ outputVolume: v });
    persistAudioConfig({ outputVolume: v });
    import("@/lib/media/voiceTransport").then(({ voiceTransport: webrtcVoice }) => {
      webrtcVoice.setMasterOutputVolume(v);
    }).catch(() => {});
  },
  setNoiseSuppression: (v) => {
    set({ noiseSuppression: v });
    persistAudioConfig({ noiseSuppression: v });
    import("@/lib/media/voiceTransport").then(({ voiceTransport: webrtcVoice }) => {
      void webrtcVoice.updateAudioConstraints({ noiseSuppression: v });
    }).catch(() => {});
  },
  setEchoCancellation: (v) => {
    set({ echoCancellation: v });
    persistAudioConfig({ echoCancellation: v });
    import("@/lib/media/voiceTransport").then(({ voiceTransport: webrtcVoice }) => {
      void webrtcVoice.updateAudioConstraints({ echoCancellation: v });
    }).catch(() => {});
  },
  setAutoGainControl: (v) => {
    set({ autoGainControl: v });
    persistAudioConfig({ autoGainControl: v });
    import("@/lib/media/voiceTransport").then(({ voiceTransport: webrtcVoice }) => {
      void webrtcVoice.updateAudioConstraints({ autoGainControl: v });
    }).catch(() => {});
  },
  setInputMode: (mode) => {
    set({ inputMode: mode });
    persistAudioConfig({ inputMode: mode });
  },
  setPushToTalkKey: (key) => {
    set({ pushToTalkKey: key });
    persistAudioConfig({ pushToTalkKey: key });
  },
  setPttActive: (v) => set({ pttActive: v }),
  setVadAutoSensitivity: (v) => {
    set({ vadAutoSensitivity: v });
    persistAudioConfig({ vadAutoSensitivity: v });
  },
  setVadSensitivity: (v) => {
    set({ vadSensitivity: v });
    persistAudioConfig({ vadSensitivity: v });
  },
  setVoiceSoundsEnabled: (v) => {
    set({ voiceSoundsEnabled: v });
    persistAudioConfig({ voiceSoundsEnabled: v });
  },

  setOnlineStatusVisible: (v) => set({ onlineStatusVisible: v }),
  setReadReceipts: (v) => set({ readReceipts: v }),
  setTypingVisible: (v) => set({ typingVisible: v }),
  setCurrentSessionDevice: (id) => set({ currentSessionDevice: id }),

  initFromDesktopConfig: () => {
    try {
      const audio = desktopConfig.get("audio") as AppAudioConfig | undefined;
      if (audio) {
        set({
          microphoneDevice: audio.inputDeviceId ?? get().microphoneDevice,
          headphonesDevice: audio.outputDeviceId ?? get().headphonesDevice,
          inputVolume: typeof audio.inputVolume === "number" ? audio.inputVolume : get().inputVolume,
          outputVolume: typeof audio.outputVolume === "number" ? audio.outputVolume : get().outputVolume,
          microphoneEnabled: audio.muted !== undefined ? !audio.muted : get().microphoneEnabled,
          headphonesEnabled: audio.deafened !== undefined ? !audio.deafened : get().headphonesEnabled,
          noiseSuppression: audio.noiseSuppression !== undefined ? audio.noiseSuppression : get().noiseSuppression,
          echoCancellation: audio.echoCancellation !== undefined ? audio.echoCancellation : get().echoCancellation,
          autoGainControl: audio.autoGainControl !== undefined ? audio.autoGainControl : get().autoGainControl,
          inputMode: audio.inputMode ?? get().inputMode,
          pushToTalkKey: audio.pushToTalkKey ?? get().pushToTalkKey,
          vadAutoSensitivity: audio.vadAutoSensitivity !== undefined ? audio.vadAutoSensitivity : get().vadAutoSensitivity,
          vadSensitivity: typeof audio.vadSensitivity === "number" ? audio.vadSensitivity : get().vadSensitivity,
          voiceSoundsEnabled: audio.voiceSoundsEnabled !== undefined ? audio.voiceSoundsEnabled : get().voiceSoundsEnabled,
        });
      }
    } catch {}
  },

  reset: () =>
    set({
      nativeNotifications: true,
      messageSound: true,
      mentionOnly: false,
      microphoneEnabled: true,
      microphoneDevice: null,
      cameraEnabled: true,
      cameraDevice: null,
      headphonesEnabled: true,
      headphonesDevice: null,
      inputVolume: 100,
      outputVolume: 100,
      noiseSuppression: true,
      echoCancellation: true,
      autoGainControl: true,
      inputMode: "voice_activity",
      pushToTalkKey: "ControlLeft",
      pttActive: false,
      vadAutoSensitivity: true,
      vadSensitivity: 40,
      voiceSoundsEnabled: true,
      onlineStatusVisible: true,
      readReceipts: true,
      typingVisible: true,
      participantVolumes: {},
      screenShareVolumes: {},
 autoAttenuationEnabled: true,
 autoAttenuationThreshold: 10,
 autoAttenuationVolume: 30,
 focusedParticipantId: null,
      currentSessionDevice: null,
    }),
}));

// Inicializa a partir do desktopConfig se disponível
useSettingsStore.getState().initFromDesktopConfig();

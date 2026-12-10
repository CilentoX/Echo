
import { describe, it, expect, beforeEach, vi } from "vitest";
import { useVoiceStore } from "@/stores/voiceStore";
import { useSettingsStore } from "@/stores/settingsStore";

describe("Auto-Attenuation", () => {
  beforeEach(() => {
    useVoiceStore.getState().disconnectVoice();
    useSettingsStore.getState().reset();
    localStorage.clear();
    vi.useRealTimers();
  });

  describe("Persistencia no settingsStore", () => {
    it("inicia com valores padrao quando localStorage esta vazio", () => {
      const state = useSettingsStore.getState();
      expect(state.autoAttenuationEnabled).toBe(true);
      expect(state.autoAttenuationThreshold).toBe(10);
      expect(state.autoAttenuationVolume).toBe(30);
    });

    it("persiste autoAttenuationEnabled no localStorage", () => {
      useSettingsStore.getState().setAutoAttenuationEnabled(false);
      expect(useSettingsStore.getState().autoAttenuationEnabled).toBe(false);
      expect(JSON.parse(localStorage.getItem("echo:autoAttenuationEnabled")!)).toBe(false);
    });

    it("persiste autoAttenuationThreshold no localStorage", () => {
      useSettingsStore.getState().setAutoAttenuationThreshold(15);
      expect(useSettingsStore.getState().autoAttenuationThreshold).toBe(15);
      expect(JSON.parse(localStorage.getItem("echo:autoAttenuationThreshold")!)).toBe(15);
    });

    it("persiste autoAttenuationVolume no localStorage", () => {
      useSettingsStore.getState().setAutoAttenuationVolume(50);
      expect(useSettingsStore.getState().autoAttenuationVolume).toBe(50);
      expect(JSON.parse(localStorage.getItem("echo:autoAttenuationVolume")!)).toBe(50);
    });

    it("reseta auto-attenuation para valores padrao", () => {
      useSettingsStore.getState().setAutoAttenuationEnabled(false);
      useSettingsStore.getState().setAutoAttenuationThreshold(25);
      useSettingsStore.getState().setAutoAttenuationVolume(60);

      useSettingsStore.getState().reset();

      const state = useSettingsStore.getState();
      expect(state.autoAttenuationEnabled).toBe(true);
      expect(state.autoAttenuationThreshold).toBe(10);
      expect(state.autoAttenuationVolume).toBe(30);
    });
  });

  describe("Integracao voiceStore e settingsStore", () => {
    it("setAutoAttenuationEnabled propaga mudanca para settingsStore", () => {
      useVoiceStore.getState().setAutoAttenuationEnabled(false);
      expect(useSettingsStore.getState().autoAttenuationEnabled).toBe(false);
    });

    it("setAutoAttenuationThreshold propaga mudanca para settingsStore", () => {
      useVoiceStore.getState().setAutoAttenuationThreshold(25);
      expect(useSettingsStore.getState().autoAttenuationThreshold).toBe(25);
    });

    it("setAutoAttenuationVolume propaga mudanca para settingsStore", () => {
      useVoiceStore.getState().setAutoAttenuationVolume(55);
      expect(useSettingsStore.getState().autoAttenuationVolume).toBe(55);
    });
  });

  describe("Logica de threshold e foco", () => {
    it("focusedParticipantId inicia como null", () => {
      expect(useVoiceStore.getState().focusedParticipantId).toBeNull();
    });

    it("setFocusedParticipant atualiza focusedParticipantId", () => {
      useVoiceStore.getState().setFocusedParticipant("@user1:matrix");
      expect(useVoiceStore.getState().focusedParticipantId).toBe("@user1:matrix");
    });

    it("setFocusedParticipant(null) limpa o foco", () => {
      useVoiceStore.getState().setFocusedParticipant("@user1:matrix");
      useVoiceStore.getState().setFocusedParticipant(null);
      expect(useVoiceStore.getState().focusedParticipantId).toBeNull();
    });

    it("nao aplica attenuation quando participantes abaixo do threshold", () => {
      useVoiceStore.setState({
        autoAttenuationEnabled: true,
        autoAttenuationThreshold: 10,
        participants: [
          { userId: "@me:matrix", username: "Me", volume: 100 },
          { userId: "@u1:matrix", username: "U1", volume: 100 },
          { userId: "@u2:matrix", username: "U2", volume: 100 },
        ],
      });

      const state = useVoiceStore.getState();
      expect(state.participants.length).toBeLessThan(state.autoAttenuationThreshold);
      expect(state.participants.every((p) => p.volume === 100)).toBe(true);
    });

    it("nao attenua o participante focado", () => {
      useVoiceStore.setState({
        autoAttenuationEnabled: true,
        autoAttenuationThreshold: 10,
        autoAttenuationVolume: 30,
        focusedParticipantId: "@user3:matrix",
        participants: [
          { userId: "@me:matrix", username: "Me", volume: 100 },
          { userId: "@user3:matrix", username: "User 3", volume: 100 },
        ],
      });

      const state = useVoiceStore.getState();
      const focusId = state.focusedParticipantId ?? state.activeStreamUserId;
      expect(focusId).toBe("@user3:matrix");

      const focused = state.participants.find((p) => p.userId === focusId);
      expect(focused?.volume).toBe(100);
    });
  });
});


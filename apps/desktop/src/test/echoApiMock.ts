import { vi } from "vitest";

// Hoisted mock for echoApi to prevent unhandled rejections in tests
const mockEchoApi = vi.hoisted(() => ({
  getVoiceToken: vi.fn().mockResolvedValue({ enabled: false, serverUrl: null, token: null }),
  joinVoiceChannel: vi.fn().mockResolvedValue({ success: true, participants: [] }),
  leaveVoiceChannel: vi.fn().mockResolvedValue({ success: true }),
  voiceHeartbeat: vi.fn().mockResolvedValue({ success: true }),
  sendVoiceSignal: vi.fn().mockResolvedValue({ success: true }),
  getVoiceSignals: vi.fn().mockResolvedValue({ signals: [] }),
  getGuildVoiceState: vi.fn().mockResolvedValue({ participants: [] }),
  moveVoiceMember: vi.fn().mockResolvedValue({ success: true }),
}));

vi.mock("@/lib/api/echoApi", async (importOriginal) => {
  const actual = await importOriginal() as Record<string, any>;
  return {
    ...actual,
    useEchoApi: () => mockEchoApi,
  };
});

export { mockEchoApi };
import { describe, it, expect, beforeEach, vi } from "vitest";
import { voiceTransport } from "@/lib/media/voiceTransport";
import { livekitVoice } from "@/lib/media/livekitVoice";

// Mock MediaStream for jsdom environment
class MockMediaStream {
  tracks: MediaStreamTrack[] = [];
  constructor(tracks: MediaStreamTrack[] = []) {
    this.tracks = tracks;
  }
  getTracks() { return this.tracks; }
  getAudioTracks() { return this.tracks.filter(t => t.kind === "audio"); }
  getVideoTracks() { return this.tracks.filter(t => t.kind === "video"); }
}

const mockGetVoiceToken = vi.fn();

vi.mock("@/lib/api/echoApi", () => ({
  useEchoApi: () => ({
    getVoiceToken: mockGetVoiceToken,
    joinVoiceChannel: vi.fn().mockResolvedValue({ success: true, participants: [] }),
    leaveVoiceChannel: vi.fn().mockResolvedValue({ success: true }),
    voiceHeartbeat: vi.fn().mockResolvedValue({ success: true }),
    sendVoiceSignal: vi.fn().mockResolvedValue({ success: true }),
    getVoiceSignals: vi.fn().mockResolvedValue({ signals: [] }),
  }),
}));

describe("VoiceTransportRouter (LiveKit SFU Only)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("usa LiveKit SFU quando /voice/token retorna enabled=true com serverUrl e token", async () => {
    mockGetVoiceToken.mockResolvedValue({
      enabled: true,
      serverUrl: "wss://livekit.litteris.online",
      token: "lk-jwt-token",
    });

    const lkJoinSpy = vi.spyOn(livekitVoice, "join").mockResolvedValue();

    await voiceTransport.join("g1", "ch1", "@u1:hs", "Lucas", null, false, false, {});

    expect(lkJoinSpy).toHaveBeenCalledWith(
      "g1",
      "ch1",
      "@u1:hs",
      "Lucas",
      null,
      false,
      false,
      {},
      { serverUrl: "wss://livekit.litteris.online", token: "lk-jwt-token" },
    );

    lkJoinSpy.mockRestore();
  });

  it("chama onError e onConnectionStateChange quando LiveKit não está habilitado", async () => {
    mockGetVoiceToken.mockResolvedValue({
      enabled: false,
      serverUrl: null,
      token: null,
    });

    const lkJoinSpy = vi.spyOn(livekitVoice, "join").mockResolvedValue();
    const onError = vi.fn();
    const onConnectionStateChange = vi.fn();

    await voiceTransport.join("g1", "ch1", "@u1:hs", "Lucas", null, false, false, {
      onError,
      onConnectionStateChange,
    });

    expect(lkJoinSpy).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalledWith(expect.any(Error));
    expect(onConnectionStateChange).toHaveBeenCalledWith("disconnected");

    lkJoinSpy.mockRestore();
  });

  it("chama onError e onConnectionStateChange quando /voice/token falha", async () => {
    mockGetVoiceToken.mockImplementation(() => Promise.reject(new Error("Network error")));

    const lkJoinSpy = vi.spyOn(livekitVoice, "join").mockResolvedValue();
    const onError = vi.fn();
    const onConnectionStateChange = vi.fn();

    await voiceTransport.join("g1", "ch1", "@u1:hs", "Lucas", null, false, false, {
      onError,
      onConnectionStateChange,
    });

    expect(lkJoinSpy).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalledWith(expect.any(Error));
    expect(onConnectionStateChange).toHaveBeenCalledWith("disconnected");

    lkJoinSpy.mockRestore();
  });

  it("delega leave() para livekitVoice", async () => {
    const lkLeaveSpy = vi.spyOn(livekitVoice, "leave").mockResolvedValue();

    await voiceTransport.leave();

    expect(lkLeaveSpy).toHaveBeenCalled();

    lkLeaveSpy.mockRestore();
  });

  it("delega setMicrophoneMuted para livekitVoice", () => {
    const lkSpy = vi.spyOn(livekitVoice, "setMicrophoneMuted");

    voiceTransport.setMicrophoneMuted(true);

    expect(lkSpy).toHaveBeenCalledWith(true);

    lkSpy.mockRestore();
  });

  it("delega setDeafened para livekitVoice", () => {
    const lkSpy = vi.spyOn(livekitVoice, "setDeafened");

    voiceTransport.setDeafened(true);

    expect(lkSpy).toHaveBeenCalledWith(true);

    lkSpy.mockRestore();
  });

  it("delega setParticipantVolume para livekitVoice", () => {
    const lkSpy = vi.spyOn(livekitVoice, "setParticipantVolume");

    voiceTransport.setParticipantVolume("@peer1", 150);

    expect(lkSpy).toHaveBeenCalledWith("@peer1", 150);

    lkSpy.mockRestore();
  });

  it("delega setScreenShareVolume para livekitVoice", () => {
    const lkSpy = vi.spyOn(livekitVoice, "setScreenShareVolume");

    voiceTransport.setScreenShareVolume("@peer1", 80);

    expect(lkSpy).toHaveBeenCalledWith("@peer1", 80);

    lkSpy.mockRestore();
  });

  it("delega setMasterOutputVolume para livekitVoice", () => {
    const lkSpy = vi.spyOn(livekitVoice, "setMasterOutputVolume");

    voiceTransport.setMasterOutputVolume(75);

    expect(lkSpy).toHaveBeenCalledWith(75);

    lkSpy.mockRestore();
  });

  it("delega muteRemoteParticipant para livekitVoice", () => {
    const lkSpy = vi.spyOn(livekitVoice, "muteRemoteParticipant");

    voiceTransport.muteRemoteParticipant("@peer1", true);

    expect(lkSpy).toHaveBeenCalledWith("@peer1", true);

    lkSpy.mockRestore();
  });

  it("delega getLocalStream para livekitVoice", () => {
    const mockStream = new MockMediaStream() as unknown as MediaStream;
    const lkSpy = vi.spyOn(livekitVoice, "getLocalStream").mockReturnValue(mockStream);

    const result = voiceTransport.getLocalStream();

    expect(result).toBe(mockStream);
    expect(lkSpy).toHaveBeenCalled();

    lkSpy.mockRestore();
  });

  it("delega setPrewarmedStream para livekitVoice", () => {
    const mockStream = new MockMediaStream() as unknown as MediaStream;
    const lkSpy = vi.spyOn(livekitVoice, "setPrewarmedStream");

    voiceTransport.setPrewarmedStream(mockStream);

    expect(lkSpy).toHaveBeenCalledWith(mockStream);

    lkSpy.mockRestore();
  });

  it("delega getAudioConstraints para livekitVoice", () => {
    const mockConstraints = { echoCancellation: true };
    const lkSpy = vi.spyOn(livekitVoice, "getAudioConstraints").mockReturnValue(mockConstraints);

    const result = voiceTransport.getAudioConstraints();

    expect(result).toBe(mockConstraints);
    expect(lkSpy).toHaveBeenCalled();

    lkSpy.mockRestore();
  });
});
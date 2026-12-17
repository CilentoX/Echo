import { useEchoApi } from "@/lib/api/echoApi";
import { livekitVoice } from "./livekitVoice";
import { getVoiceSessionId } from "./voiceSession";

/**
 * Voice callbacks interface (formerly WebRtcCallbacks).
 * Used by LiveKitVoiceManager and VoiceTransportRouter for event propagation.
 */
export interface VoiceCallbacks {
  onParticipantsUpdate?: (participants: any[]) => void;
  onParticipantUpdated?: (userId: string, data: Partial<any>) => void;
  onSpeakingChange?: (isSpeaking: boolean) => void;
  onParticipantSpeaking?: (userId: string, isSpeaking: boolean) => void;
  onRemoteVideoStream?: (userId: string, stream: MediaStream | null, kind: "screen" | "camera") => void;
  onRttUpdate?: (rttMs: number) => void;
  onPeerConnected?: (userId: string) => void;
  onPeerDisconnected?: (userId: string) => void;
  onConnectionStateChange?: (state: "disconnected" | "connecting" | "connected") => void;
  onSoundboardEffect?: (fromUserId: string, soundId: string) => void;
  onError?: (err: Error) => void;
}

/**
 * Wrapper fino sobre LiveKitVoiceManager — único transporte de voz (sem fallback WebRTC).
 */
class VoiceTransportRouter {
  public async join(
    guildId: string,
    channelId: string,
    userId: string,
    username: string,
    avatarUrl: string | null,
    isMuted: boolean,
    isDeafened: boolean,
    callbacks: VoiceCallbacks,
  ): Promise<void> {
    const api = useEchoApi();
    if (typeof api?.getVoiceToken !== "function") {
      const err = new Error("LiveKit token endpoint unavailable");
      callbacks.onError?.(err);
      callbacks.onConnectionStateChange?.("disconnected");
      return;
    }

    let res: any;
    try {
      res = await api.getVoiceToken(channelId, {
        username,
        avatarUrl,
        sessionId: getVoiceSessionId(),
        guildId,
      });
    } catch (err) {
      callbacks.onError?.(err instanceof Error ? err : new Error(String(err)));
      callbacks.onConnectionStateChange?.("disconnected");
      return;
    }

    if (!res?.enabled || !res.serverUrl || !res.token) {
      const err = new Error("LiveKit SFU not enabled or token unavailable");
      callbacks.onError?.(err);
      callbacks.onConnectionStateChange?.("disconnected");
      return;
    }

    callbacks.onConnectionStateChange?.("connecting");

    try {
      await livekitVoice.join(
        guildId,
        channelId,
        userId,
        username,
        avatarUrl,
        isMuted,
        isDeafened,
        callbacks,
        { serverUrl: res.serverUrl, token: res.token },
      );
    } catch (err) {
      callbacks.onError?.(err instanceof Error ? err : new Error(String(err)));
      callbacks.onConnectionStateChange?.("disconnected");
    }
  }

  public async leave(): Promise<void> {
    await livekitVoice.leave();
  }

  public setMicrophoneMuted(muted: boolean) {
    livekitVoice.setMicrophoneMuted(muted);
  }

  public setDeafened(deafened: boolean) {
    livekitVoice.setDeafened(deafened);
  }

  public setParticipantVolume(userId: string, volume: number) {
    livekitVoice.setParticipantVolume(userId, volume);
  }

  public setScreenShareVolume(userId: string, volume: number) {
    livekitVoice.setScreenShareVolume(userId, volume);
  }

  public setMasterOutputVolume(volume: number) {
    livekitVoice.setMasterOutputVolume(volume);
  }

  public async setOutputDevice(deviceId: string | null): Promise<void> {
    await livekitVoice.setOutputDevice(deviceId);
  }

  public async switchMicrophone(deviceId: string | null): Promise<void> {
    await livekitVoice.switchMicrophone(deviceId);
  }

  public async updateAudioConstraints(overrides?: Partial<MediaTrackConstraints>): Promise<void> {
    await livekitVoice.updateAudioConstraints(overrides);
  }

  public async setLocalScreenShare(
    stream: MediaStream | null,
    options?: {
      contentHint?: "auto" | "detail" | "motion" | "text";
      qualityPreset?: "auto" | "low" | "medium" | "high";
    },
  ): Promise<void> {
    await livekitVoice.setLocalScreenShare(stream, options);
  }

  public async setLocalCamera(stream: MediaStream | null): Promise<void> {
    await livekitVoice.setLocalCamera(stream);
  }

  public async sendSoundboardEffect(soundId: string): Promise<void> {
    await livekitVoice.sendSoundboardEffect(soundId);
  }

  public getRemoteScreenStream(peerId: string): MediaStream | null {
    return livekitVoice.getRemoteScreenStream(peerId);
  }

  public getRemoteCameraStream(peerId: string): MediaStream | null {
    return livekitVoice.getRemoteCameraStream(peerId);
  }

  public getRemoteVideoStream(peerId: string): MediaStream | null {
    return livekitVoice.getRemoteVideoStream(peerId);
  }

  public getLocalStream(): MediaStream | null {
    return livekitVoice.getLocalStream();
  }

  public setPrewarmedStream(stream: MediaStream | null) {
    livekitVoice.setPrewarmedStream(stream);
  }

  public setSpatialAudioEnabled(enabled: boolean) {
    livekitVoice.setSpatialAudioEnabled(enabled);
  }

  public async tickHeartbeat(): Promise<void> {
    await livekitVoice.tickHeartbeat();
  }

  /**
   * Estatísticas reais do stream ativo (fps/resolução/bitrate/frames perdidos/RTT).
   * Delega para LiveKitVoiceManager.getStreamStats().
   */
  public async getStreamStats(): Promise<{
    fps: number | null;
    width: number | null;
    height: number | null;
    bitrateKbps: number | null;
    framesDropped: number | null;
    rttMs: number | null;
  }> {
    return livekitVoice.getStreamStats();
  }

  public async getPeerStats(peerId: string): Promise<{ rttMs: number | null; framesDropped: number | null }> {
    return livekitVoice.getPeerStats(peerId);
  }

  /**
   * Silencia remotamente um participante (moderador).
   * Usa LiveKit setTrackSubscriptionPermissions (client-side mute).
   * Para mute global verdadeiro, implementar endpoint no backend via LiveKit Server SDK.
   */
  public muteRemoteParticipant(userId: string, muted: boolean) {
    livekitVoice.muteRemoteParticipant(userId, muted);
  }

  public getAudioConstraints(): MediaTrackConstraints {
    return livekitVoice.getAudioConstraints();
  }
}

export const voiceTransport = new VoiceTransportRouter();
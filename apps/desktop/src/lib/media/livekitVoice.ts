import {
  Room,
  RoomEvent,
  Track,
  type RemoteParticipant,
  type RemoteTrack,
  type RemoteTrackPublication,
} from "livekit-client";
import { useSettingsStore } from "@/stores/settingsStore";
import { useEchoApi } from "@/lib/api/echoApi";
import type { VoiceCallbacks } from "./voiceTransport";
import { getVoiceSessionId } from "./voiceSession";

export interface LiveKitConnectOptions {
  serverUrl: string;
  token: string;
}

/**
 * Motor de Áudio, Webcam e Live via LiveKit SFU (Self-Hosted).
 * Mantém a mesma interface de callbacks do WebRtcVoiceManager para integração
 * transparente com voiceStore e VoiceStage.
 */
class LiveKitVoiceManager {
  private room: Room | null = null;
  private callbacks: VoiceCallbacks = {};
  private currentGuildId: string | null = null;
  private currentChannelId: string | null = null;
  private myUserId: string = "";
  private isMuted: boolean = false;
  private isDeafened: boolean = false;
  private isScreenSharing: boolean = false;
  private isCameraOn: boolean = false;
  private masterOutputVolume: number = 100;

  private audioContext: AudioContext | null = null;
  private peerVolumes: Map<string, number> = new Map();
  private screenVolumes: Map<string, number> = new Map();
  private peerAudioNodes: Map<string, { gain: GainNode; source: MediaStreamAudioSourceNode; stream: MediaStream }> =
    new Map();
  private screenAudioNodes: Map<string, { gain: GainNode; source: MediaStreamAudioSourceNode; stream: MediaStream }> =
    new Map();
  private audioElements: Map<string, HTMLAudioElement> = new Map();
  private remoteScreenStreams: Map<string, MediaStream> = new Map();
  private remoteCameraStreams: Map<string, MediaStream> = new Map();
  private publishedScreenTracks: MediaStreamTrack[] = [];
  private publishedCameraTracks: MediaStreamTrack[] = [];
  private heartbeatInterval: ReturnType<typeof setInterval> | null = null;
  private _mutedIdentities: Set<string> = new Set();

  /**
   * Resolves the real user ID (Matrix ID) from a LiveKit participant.
   * LiveKit identity is `${userId}#${sessionId}`; metadata also carries userId.
   */
  private resolveParticipantUserId(p: any): string {
    try {
      if (p?.metadata) {
        const parsed = JSON.parse(p.metadata);
        if (parsed && typeof parsed.userId === "string" && parsed.userId) {
          return parsed.userId;
        }
      }
    } catch {}
    const identity = String(p?.identity ?? "");
    const hashIdx = identity.indexOf("#");
    return hashIdx > 0 ? identity.slice(0, hashIdx) : identity;
  }

  private resolveParticipantSessionId(p: any): string | null {
    try {
      if (p?.metadata) {
        const parsed = JSON.parse(p.metadata);
        if (parsed && typeof parsed.sessionId === "string" && parsed.sessionId) {
          return parsed.sessionId;
        }
      }
    } catch {}
    const identity = String(p?.identity ?? "");
    const hashIdx = identity.indexOf("#");
    return hashIdx > 0 ? identity.slice(hashIdx + 1) || null : null;
  }

  private findLiveKitIdentityForUser(userId: string): string | null {
    if (!this.room) return null;
    for (const p of [this.room.localParticipant, ...this.room.remoteParticipants.values()]) {
      if (this.resolveParticipantUserId(p) === userId) {
        return p.identity;
      }
    }
    return null;
  }

  public async join(
    guildId: string,
    channelId: string,
    userId: string,
    username: string,
    avatarUrl: string | null,
    isMuted: boolean,
    isDeafened: boolean,
    callbacks: VoiceCallbacks,
    lkConfig: LiveKitConnectOptions,
  ): Promise<void> {
    await this.leave();

    this.currentGuildId = guildId;
    this.currentChannelId = channelId;
    this.myUserId = userId;
    this.isMuted = isMuted;
    this.isDeafened = isDeafened;
    this.callbacks = callbacks;

    const settings = useSettingsStore.getState();
    this.masterOutputVolume = settings.outputVolume ?? 100;

    const room = new Room({
      adaptiveStream: true,
      dynacast: true,
      audioCaptureDefaults: {
        deviceId:
          settings.microphoneDevice && settings.microphoneDevice !== "default"
            ? { ideal: settings.microphoneDevice }
            : undefined,
        echoCancellation: settings.echoCancellation ?? true,
        noiseSuppression: settings.noiseSuppression ?? true,
        autoGainControl: settings.autoGainControl ?? true,
      },
      videoCaptureDefaults: {
        deviceId:
          settings.cameraDevice && settings.cameraDevice !== "default"
            ? { ideal: settings.cameraDevice }
            : undefined,
      },
    });

    this.room = room;
    this.bindRoomEvents(room);

    this.callbacks.onConnectionStateChange?.("connecting");

    try {
      await room.connect(lkConfig.serverUrl, lkConfig.token);
      this.callbacks.onConnectionStateChange?.("connected");

      // Publica microfone inicial respeitando estado de mudo
      await room.localParticipant.setMicrophoneEnabled(!isMuted, {
        deviceId:
          settings.microphoneDevice && settings.microphoneDevice !== "default"
            ? { ideal: settings.microphoneDevice }
            : undefined,
        echoCancellation: settings.echoCancellation ?? true,
        noiseSuppression: settings.noiseSuppression ?? true,
        autoGainControl: settings.autoGainControl ?? true,
      });

      if (settings.headphonesDevice && settings.headphonesDevice !== "default") {
        await this.setOutputDevice(settings.headphonesDevice);
      }

      this.syncParticipantsFromRoom();

      // Mantém presença sincronizada no echo-api para a barra lateral da guilda
      const api = useEchoApi();
      if (typeof api?.joinVoiceChannel === "function") {
        void api
          .joinVoiceChannel(channelId, {
            guildId,
            username,
            avatarUrl,
            isMuted,
            isDeafened,
            isScreenSharing: false,
            hasCamera: false,
            sessionId: getVoiceSessionId(),
          })
          .catch(() => {});
      }

      this.heartbeatInterval = setInterval(() => {
        void this.tickHeartbeat(username, avatarUrl);
      }, 3000);
    } catch (err) {
      this.callbacks.onConnectionStateChange?.("disconnected");
      this.callbacks.onError?.(err instanceof Error ? err : new Error(String(err)));
      throw err;
    }
  }

  private bindRoomEvents(room: Room) {
    room.on(RoomEvent.ParticipantConnected, (participant: RemoteParticipant) => {
      this.syncParticipantsFromRoom();
      this.callbacks.onPeerConnected?.(this.resolveParticipantUserId(participant));
    });

    room.on(RoomEvent.ParticipantDisconnected, (participant: RemoteParticipant) => {
      const pid = this.resolveParticipantUserId(participant);
      this.cleanupRemoteAudio(pid);
      this.remoteScreenStreams.delete(pid);
      this.remoteCameraStreams.delete(pid);
      this.callbacks.onRemoteVideoStream?.(pid, null, "screen");
      this.callbacks.onRemoteVideoStream?.(pid, null, "camera");
      this.callbacks.onPeerDisconnected?.(pid);
      this.syncParticipantsFromRoom();
    });

    room.on(
      RoomEvent.TrackSubscribed,
      (track: RemoteTrack, pub: RemoteTrackPublication, participant: RemoteParticipant) => {
        const pid = this.resolveParticipantUserId(participant);
        const stream = new MediaStream([track.mediaStreamTrack]);

        if (track.kind === Track.Kind.Audio) {
          const isScreenAudio = pub.source === Track.Source.ScreenShareAudio;
          this.attachRemoteAudio(pid, stream, isScreenAudio);
        } else if (track.kind === Track.Kind.Video) {
          const kind: "screen" | "camera" =
            pub.source === Track.Source.ScreenShare ? "screen" : "camera";
          if (kind === "screen") {
            this.remoteScreenStreams.set(pid, stream);
          } else {
            this.remoteCameraStreams.set(pid, stream);
          }
          this.callbacks.onRemoteVideoStream?.(pid, stream, kind);
          this.syncParticipantsFromRoom();
        }
      },
    );

    room.on(
      RoomEvent.TrackUnsubscribed,
      (track: RemoteTrack, pub: RemoteTrackPublication, participant: RemoteParticipant) => {
        const pid = this.resolveParticipantUserId(participant);
        if (track.kind === Track.Kind.Audio) {
          const isScreenAudio = pub.source === Track.Source.ScreenShareAudio;
          this.cleanupRemoteAudio(pid, isScreenAudio);
        } else if (track.kind === Track.Kind.Video) {
          const kind: "screen" | "camera" =
            pub.source === Track.Source.ScreenShare ? "screen" : "camera";
          if (kind === "screen") {
            this.remoteScreenStreams.delete(pid);
          } else {
            this.remoteCameraStreams.delete(pid);
          }
          this.callbacks.onRemoteVideoStream?.(pid, null, kind);
          this.syncParticipantsFromRoom();
        }
      },
    );

    room.on(RoomEvent.TrackMuted, () => this.syncParticipantsFromRoom());
    room.on(RoomEvent.TrackUnmuted, () => this.syncParticipantsFromRoom());

    room.on(RoomEvent.ActiveSpeakersChanged, (speakers) => {
      const speakingIds = new Set(speakers.map((s) => this.resolveParticipantUserId(s)));
      const localSpeaking = !this.isMuted && !this.isDeafened && speakingIds.has(this.myUserId);
      this.callbacks.onSpeakingChange?.(localSpeaking);

      for (const p of room.remoteParticipants.values()) {
        const uid = this.resolveParticipantUserId(p);
        this.callbacks.onParticipantSpeaking?.(uid, speakingIds.has(uid));
      }
    });

    room.on(RoomEvent.DataReceived, (payload: Uint8Array, participant?: RemoteParticipant) => {
      try {
        const decoded = JSON.parse(new TextDecoder().decode(payload));
        if (decoded?.type === "soundboard" && typeof decoded.soundId === "string" && !this.isDeafened) {
          const fromUserId = participant ? this.resolveParticipantUserId(participant) : "";
          if (typeof window !== "undefined") {
            window.dispatchEvent(
              new CustomEvent("echo:soundboard-play", {
                detail: { fromUserId, soundId: decoded.soundId },
              }),
            );
          }
          this.callbacks.onSoundboardEffect?.(fromUserId, decoded.soundId);
        }
      } catch {}
    });

    room.on(RoomEvent.Disconnected, () => {
      this.callbacks.onConnectionStateChange?.("disconnected");
    });
  }

  private syncParticipantsFromRoom() {
    if (!this.room) return;
    const list: any[] = [];

    const mapParticipant = (p: any, isLocal: boolean) => {
      let avatarUrl: string | null = null;
      try {
        if (p.metadata) {
          avatarUrl = JSON.parse(p.metadata)?.avatarUrl ?? null;
        }
      } catch {}

      const hasScreen = Array.from(p.trackPublications?.values?.() ?? []).some(
        (pub: any) => pub.source === Track.Source.ScreenShare && !pub.isMuted,
      );
      const hasCam = Array.from(p.trackPublications?.values?.() ?? []).some(
        (pub: any) => pub.source === Track.Source.Camera && !pub.isMuted,
      );

      const userId = this.resolveParticipantUserId(p);
      return {
        userId,
        sessionId: this.resolveParticipantSessionId(p),
        username: p.name || userId.replace(/^@/, "").split(":")[0],
        avatarUrl,
        isMuted: isLocal ? this.isMuted : !p.isMicrophoneEnabled,
        isDeafened: isLocal ? this.isDeafened : false,
        isSpeaking: Boolean(p.isSpeaking),
        isScreenSharing: isLocal ? this.isScreenSharing : hasScreen,
        hasCamera: isLocal ? this.isCameraOn : hasCam,
      };
    };

    list.push(mapParticipant(this.room.localParticipant, true));
    for (const remote of this.room.remoteParticipants.values()) {
      list.push(mapParticipant(remote, false));
    }
    this.callbacks.onParticipantsUpdate?.(list);
  }

  private getEffectiveGain(peerId: string, isScreenAudio = false): number {
    if (this.isDeafened) return 0;
    const settings = useSettingsStore.getState();
    const userVol = isScreenAudio
      ? (this.screenVolumes.get(peerId) ?? settings.screenShareVolumes[peerId] ?? 100)
      : (this.peerVolumes.get(peerId) ?? settings.participantVolumes[peerId] ?? 100);
    return Math.max(0, (userVol / 100) * (this.masterOutputVolume / 100));
  }

  private attachRemoteAudio(peerId: string, stream: MediaStream, isScreenAudio: boolean) {
    this.cleanupRemoteAudio(peerId, isScreenAudio);
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      if (!this.audioContext || this.audioContext.state === "closed") {
        this.audioContext = new AudioCtx();
        const devId = useSettingsStore.getState().headphonesDevice;
        if (devId && devId !== "default" && typeof (this.audioContext as any).setSinkId === "function") {
          void (this.audioContext as any).setSinkId(devId).catch(() => {});
        }
      }
      if (this.audioContext.state === "suspended") {
        void this.audioContext.resume().catch(() => {});
      }

      const source = this.audioContext.createMediaStreamSource(stream);
      const gain = this.audioContext.createGain();
      gain.gain.value = this.getEffectiveGain(peerId);
      gain.connect(this.audioContext.destination);

      const targetMap = isScreenAudio ? this.screenAudioNodes : this.peerAudioNodes;
      targetMap.set(peerId, { gain, source, stream });
    } catch {
      const audio = document.createElement("audio");
      audio.autoplay = true;
      audio.srcObject = stream;
      audio.muted = this.isDeafened;
      audio.volume = Math.max(0, Math.min(1, this.getEffectiveGain(peerId)));
      this.audioElements.set(`${peerId}:${isScreenAudio ? "screen" : "mic"}`, audio);
      void audio.play().catch(() => {});
    }
  }

  private cleanupRemoteAudio(peerId: string, onlyScreen = false) {
    if (!onlyScreen) {
      const micNode = this.peerAudioNodes.get(peerId);
      if (micNode) {
        try {
          micNode.gain.disconnect();
          micNode.source.disconnect();
        } catch {}
        this.peerAudioNodes.delete(peerId);
      }
      const el = this.audioElements.get(`${peerId}:mic`);
      if (el) {
        try { el.pause(); el.srcObject = null; } catch {}
        this.audioElements.delete(`${peerId}:mic`);
      }
    }
    const scrNode = this.screenAudioNodes.get(peerId);
    if (scrNode) {
      try {
        scrNode.gain.disconnect();
        scrNode.source.disconnect();
      } catch {}
      this.screenAudioNodes.delete(peerId);
    }
    const scrEl = this.audioElements.get(`${peerId}:screen`);
    if (scrEl) {
      try { scrEl.pause(); scrEl.srcObject = null; } catch {}
      this.audioElements.delete(`${peerId}:screen`);
    }
  }

  public setMicrophoneMuted(muted: boolean) {
    this.isMuted = muted;
    if (this.room) {
      void this.room.localParticipant.setMicrophoneEnabled(!muted).catch(() => {});
    }
    if (muted) {
      this.callbacks.onSpeakingChange?.(false);
    }
  }

 /**
 * Silencia um participante remoto do ponto de vista do moderador (client-side).
 * Usa setTrackSubscriptionPermissions para bloquear/desbloquear tracks de áudio
 * do alvo. Não é server-mute global, mas evita que o moderador receba o áudio.
 * Para mute global verdadeiro, implementar endpoint no backend via LiveKit Server SDK.
 */
 public muteRemoteParticipant(userId: string, muted: boolean) {
 if (!this.room) return;
 if (muted) this._mutedIdentities.add(userId);
 else this._mutedIdentities.delete(userId);
 try {
 const permissions = Array.from(this._mutedIdentities)
 .map((id) => this.findLiveKitIdentityForUser(id) || id)
 .map((identity) => ({
 participantIdentity: identity,
 allowed: false,
 }));
 this.room.localParticipant.setTrackSubscriptionPermissions(true, permissions as any);
 } catch {}
 }

  public setDeafened(deafened: boolean) {
    this.isDeafened = deafened;
    for (const [pid, node] of this.peerAudioNodes.entries()) {
      node.gain.gain.value = this.getEffectiveGain(pid, false);
    }
    for (const [pid, node] of this.screenAudioNodes.entries()) {
      node.gain.gain.value = this.getEffectiveGain(pid, true);
    }
    for (const el of this.audioElements.values()) {
      el.muted = deafened;
    }
    if (deafened) {
      this.setMicrophoneMuted(true);
    }
  }

  public setParticipantVolume(userId: string, volume: number) {
    this.peerVolumes.set(userId, volume);
    const eff = this.getEffectiveGain(userId, false);
    const micNode = this.peerAudioNodes.get(userId);
    if (micNode) micNode.gain.gain.value = eff;
  }

  public setScreenShareVolume(userId: string, volume: number) {
    this.screenVolumes.set(userId, volume);
    const eff = this.getEffectiveGain(userId, true);
    const scrNode = this.screenAudioNodes.get(userId);
    if (scrNode) scrNode.gain.gain.value = eff;
  }

  public setMasterOutputVolume(volume: number) {
    this.masterOutputVolume = volume;
    for (const [pid, node] of this.peerAudioNodes.entries()) {
      node.gain.gain.value = this.getEffectiveGain(pid, false);
    }
    for (const [pid, node] of this.screenAudioNodes.entries()) {
      node.gain.gain.value = this.getEffectiveGain(pid, true);
    }
  }

  public async setOutputDevice(deviceId: string | null): Promise<void> {
    if (this.room) {
      try {
        await this.room.switchActiveDevice("audiooutput", deviceId || "default");
      } catch {}
    }
    if (this.audioContext && typeof (this.audioContext as any).setSinkId === "function") {
      try {
        await (this.audioContext as any).setSinkId(deviceId && deviceId !== "default" ? deviceId : "");
      } catch {}
    }
  }

  public async switchMicrophone(deviceId: string | null): Promise<void> {
    if (this.room) {
      try {
        await this.room.switchActiveDevice("audioinput", deviceId || "default");
      } catch {}
    }
  }

  public async updateAudioConstraints(overrides?: Partial<MediaTrackConstraints>): Promise<void> {
    if (!this.room) return;
    const s = useSettingsStore.getState();
    try {
      await this.room.localParticipant.setMicrophoneEnabled(!this.isMuted, {
        deviceId: s.microphoneDevice ? { exact: s.microphoneDevice } : undefined,
        echoCancellation:
          typeof overrides?.echoCancellation === "boolean"
            ? overrides.echoCancellation
            : s.echoCancellation,
        noiseSuppression:
          typeof overrides?.noiseSuppression === "boolean"
            ? overrides.noiseSuppression
            : s.noiseSuppression,
        autoGainControl:
          typeof overrides?.autoGainControl === "boolean"
            ? overrides.autoGainControl
            : s.autoGainControl,
      });
    } catch {}
  }

  public async setLocalScreenShare(
    stream: MediaStream | null,
    options?: {
      contentHint?: "auto" | "detail" | "motion" | "text";
      qualityPreset?: "auto" | "low" | "medium" | "high";
    },
  ): Promise<void> {
    if (!this.room) return;

    // Despublica faixas antigas de screen share
    for (const oldTrack of this.publishedScreenTracks) {
      try {
        await this.room.localParticipant.unpublishTrack(oldTrack, false);
      } catch {}
    }
    this.publishedScreenTracks = [];

    if (!stream) {
      this.isScreenSharing = false;
      return;
    }

    this.isScreenSharing = true;
    const videoTrack = stream.getVideoTracks()[0];
    const audioTrack = stream.getAudioTracks()[0];

    const bitrates: Record<string, number> = {
      low: 1_500_000,
      medium: 3_000_000,
      high: 4_500_000,
      auto: 4_500_000,
    };
    const maxBitrate = bitrates[options?.qualityPreset ?? "auto"] ?? 4_500_000;

    if (videoTrack) {
      if ("contentHint" in videoTrack) {
        videoTrack.contentHint = options?.contentHint && options.contentHint !== "auto" ? options.contentHint : "detail";
      }
      await this.room.localParticipant.publishTrack(videoTrack, {
        source: Track.Source.ScreenShare,
        simulcast: true,
        videoEncoding: { maxBitrate, maxFramerate: 60 },
      });
      this.publishedScreenTracks.push(videoTrack);
    }

    if (audioTrack) {
      await this.room.localParticipant.publishTrack(audioTrack, {
        source: Track.Source.ScreenShareAudio,
      });
      this.publishedScreenTracks.push(audioTrack);
    }
  }

  public async setLocalCamera(stream: MediaStream | null): Promise<void> {
    if (!this.room) return;

    for (const oldTrack of this.publishedCameraTracks) {
      try {
        await this.room.localParticipant.unpublishTrack(oldTrack, false);
      } catch {}
    }
    this.publishedCameraTracks = [];

    if (!stream) {
      this.isCameraOn = false;
      return;
    }

    this.isCameraOn = true;
    const videoTrack = stream.getVideoTracks()[0];
    if (videoTrack) {
      await this.room.localParticipant.publishTrack(videoTrack, {
        source: Track.Source.Camera,
        simulcast: true,
      });
      this.publishedCameraTracks.push(videoTrack);
    }
  }

  public async sendSoundboardEffect(soundId: string): Promise<void> {
    if (!this.room) return;
    try {
      const payload = new TextEncoder().encode(JSON.stringify({ type: "soundboard", soundId }));
      await this.room.localParticipant.publishData(payload, { reliable: true });
    } catch {}
  }

  public getRemoteScreenStream(peerId: string): MediaStream | null {
    return this.remoteScreenStreams.get(peerId) ?? null;
  }

  public getRemoteCameraStream(peerId: string): MediaStream | null {
    return this.remoteCameraStreams.get(peerId) ?? null;
  }

  public getRemoteVideoStream(peerId: string): MediaStream | null {
    return this.remoteScreenStreams.get(peerId) ?? this.remoteCameraStreams.get(peerId) ?? null;
  }

  public isConnected(): boolean {
    return Boolean(this.room);
  }

  public async tickHeartbeat(username?: string, avatarUrl?: string | null): Promise<void> {
    if (!this.currentChannelId || !this.currentGuildId) return;
    try {
      const api = useEchoApi();
      if (typeof api?.voiceHeartbeat === "function") {
        await api.voiceHeartbeat(this.currentChannelId, {
          guildId: this.currentGuildId,
          username: username || this.myUserId,
          avatarUrl: avatarUrl ?? null,
          sessionId: getVoiceSessionId(),
          isSpeaking: false,
          isMuted: this.isMuted,
          isDeafened: this.isDeafened,
          isScreenSharing: this.isScreenSharing,
          hasCamera: this.isCameraOn,
        });
      }
    } catch {}
  }

  public async leave(): Promise<void> {
    if (this.heartbeatInterval) {
      clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }

    const chId = this.currentChannelId;
    if (chId) {
      try {
        const api = useEchoApi();
        if (typeof api?.leaveVoiceChannel === "function") {
          await api.leaveVoiceChannel(chId, getVoiceSessionId()).catch(() => {});
        }
      } catch {}
    }

    for (const pid of Array.from(this.peerAudioNodes.keys())) {
      this.cleanupRemoteAudio(pid);
    }
    this.remoteScreenStreams.clear();
    this.remoteCameraStreams.clear();
    this.publishedScreenTracks = [];
    this.publishedCameraTracks = [];

    if (this.room) {
      try {
        await this.room.disconnect();
      } catch {}
      this.room = null;
    }

    if (this.audioContext) {
      try {
        await this.audioContext.close();
      } catch {}
      this.audioContext = null;
    }

    this.isScreenSharing = false;
    this.isCameraOn = false;
    this.currentGuildId = null;
    this.currentChannelId = null;
    this._mutedIdentities.clear();
  }

  /**
   * Retorna o stream local agregado (microfone + câmera + screen share)
   * para uso pelo VAD e outros consumidores.
   */
  public getLocalStream(): MediaStream | null {
    if (!this.room) return null;
    const tracks: MediaStreamTrack[] = [];
    const localPub = this.room.localParticipant.trackPublications;
    for (const pub of localPub.values()) {
      const track = pub.track;
      if (track && "mediaStreamTrack" in track && track.mediaStreamTrack) {
        tracks.push(track.mediaStreamTrack);
      }
    }
    return tracks.length > 0 ? new MediaStream(tracks) : null;
  }

  /**
   * Armazena stream pré-aquecido para VAD.
   * Se stream fornecido, publica track de microfone reutilizando constraints.
   */
  public setPrewarmedStream(stream: MediaStream | null) {
    // Store for VAD; actual publishing happens in join() via settings
    // This is a no-op for LiveKit since we publish directly in join()
    // but kept for API parity with voiceTransport interface.
    if (stream) {
      // Could cache for quick reconnect, but not needed for now
    }
  }

  /**
   * Retorna estatísticas reais do publisher local (fps, resolução, bitrate, frames perdidos, RTT).
   * Nota: LiveKit client SDK expõe stats via Room.getStats() ou Track.stats em versões mais novas.
   * Esta implementação retorna nulls por enquanto; pode ser estendida quando a API estiver disponível.
   */
  public async getStreamStats(): Promise<{
    fps: number | null;
    width: number | null;
    height: number | null;
    bitrateKbps: number | null;
    framesDropped: number | null;
    rttMs: number | null;
  }> {
    if (!this.room) {
      return { fps: null, width: null, height: null, bitrateKbps: null, framesDropped: null, rttMs: null };
    }

    // Try to get stats from Room if available (newer SDK versions)
    try {
      const roomAny = this.room as any;
      if (typeof roomAny.getStats === "function") {
        const stats = await roomAny.getStats();
        let videoStats: any = null;
        let audioStats: any = null;
        for (const [, stat] of stats) {
          if (stat.kind === "video" && stat.trackType === "local" && !videoStats) videoStats = stat;
          if (stat.kind === "audio" && stat.trackType === "local" && !audioStats) audioStats = stat;
        }
        return {
          fps: videoStats?.fps ?? null,
          width: videoStats?.dimensions?.width ?? null,
          height: videoStats?.dimensions?.height ?? null,
          bitrateKbps: videoStats?.bitrate ?? audioStats?.bitrate ?? null,
          framesDropped: videoStats?.framesDropped ?? null,
          rttMs: audioStats?.rtt ?? videoStats?.rtt ?? null,
        };
      }
    } catch {}

    // Fallback: try track.stats (older SDK)
    try {
      let videoStats: any = null;
      let audioStats: any = null;
      for (const pub of this.room.localParticipant.trackPublications.values()) {
        const track = pub.track;
        if (track && typeof (track as any).getStats === "function") {
          const stats = await (track as any).getStats();
          for (const stat of stats) {
            if (stat.kind === "video" && !videoStats) videoStats = stat;
            if (stat.kind === "audio" && !audioStats) audioStats = stat;
          }
        }
      }
      return {
        fps: videoStats?.fps ?? null,
        width: videoStats?.dimensions?.width ?? null,
        height: videoStats?.dimensions?.height ?? null,
        bitrateKbps: videoStats?.bitrate ?? audioStats?.bitrate ?? null,
        framesDropped: videoStats?.framesDropped ?? null,
        rttMs: audioStats?.rtt ?? videoStats?.rtt ?? null,
      };
    } catch {}

    return { fps: null, width: null, height: null, bitrateKbps: null, framesDropped: null, rttMs: null };
  }

  /**
   * Retorna estatísticas de um peer remoto (RTT, frames perdidos).
   * Nota: LiveKit client SDK expõe stats via Room.getStats() ou Track.stats em versões mais novas.
   */
  public async getPeerStats(peerId: string): Promise<{ rttMs: number | null; framesDropped: number | null }> {
    if (!this.room) return { rttMs: null, framesDropped: null };

    const identity = this.findLiveKitIdentityForUser(peerId);
    const participant = identity ? this.room.remoteParticipants.get(identity) : undefined;
    if (!participant) return { rttMs: null, framesDropped: null };

    // Try Room.getStats first (newer SDK)
    try {
      const roomAny = this.room as any;
      if (typeof roomAny.getStats === "function") {
        const stats = await roomAny.getStats();
        let rttMs: number | null = null;
        let framesDropped: number | null = null;
        for (const [, stat] of stats) {
          if (stat.participantId === peerId || stat.participantIdentity === peerId || stat.participantIdentity === identity) {
            if (stat.rtt !== undefined && rttMs === null) rttMs = stat.rtt;
            if (stat.framesDropped !== undefined && framesDropped === null) framesDropped = stat.framesDropped;
          }
        }
        return { rttMs, framesDropped };
      }
    } catch {}

    // Fallback: try track.getStats (older SDK)
    try {
      let rttMs: number | null = null;
      let framesDropped: number | null = null;
      for (const pub of participant.trackPublications.values()) {
        const track = pub.track;
        if (track && typeof (track as any).getStats === "function") {
          const stats = await (track as any).getStats();
          for (const stat of stats) {
            if (stat.rtt !== undefined && rttMs === null) rttMs = stat.rtt;
            if (stat.framesDropped !== undefined && framesDropped === null) framesDropped = stat.framesDropped;
          }
        }
      }
      return { rttMs, framesDropped };
    } catch {}

    return { rttMs: null, framesDropped: null };
  }

  /**
   * Spatial audio não é suportado nativamente no LiveKit client-side.
   * Mantido para paridade de API; loga warning se enabled=true.
   */
  public setSpatialAudioEnabled(enabled: boolean) {
    if (enabled) {
      console.warn("[livekitVoice] Spatial audio not supported in LiveKit client; ignoring.");
    }
  }

  /**
   * Retorna constraints de áudio atuais (para VAD).
   */
  public getAudioConstraints(): MediaTrackConstraints {
    const s = useSettingsStore.getState();
    return {
      deviceId: s.microphoneDevice && s.microphoneDevice !== "default" ? { ideal: s.microphoneDevice } : undefined,
      echoCancellation: s.echoCancellation ?? true,
      noiseSuppression: s.noiseSuppression ?? true,
      autoGainControl: s.autoGainControl ?? true,
    };
  }
}

export const livekitVoice = new LiveKitVoiceManager();

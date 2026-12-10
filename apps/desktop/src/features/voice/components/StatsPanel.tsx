"use client";

import { useEffect, useState } from "react";
import { Gauge } from "@phosphor-icons/react";
import { voiceTransport } from "@/lib/media/voiceTransport";

interface StatsSnapshot {
  fps: number | null;
  width: number | null;
  height: number | null;
  bitrateKbps: number | null;
  framesDropped: number | null;
  rttMs: number | null;
}

const EMPTY: StatsSnapshot = {
  fps: null,
  width: null,
  height: null,
  bitrateKbps: null,
  framesDropped: null,
  rttMs: null,
};

function fmt(v: number | null, suffix: string): string {
  return v === null ? "--" : `${v}${suffix}`;
}

/**
 * Painel "stats for nerds" do palco de transmissão: fps, resolução,
 * bitrate e frames perdidos reais via getStats() do WebRTC + RTT médio.
 */
export default function StatsPanel() {
  const [stats, setStats] = useState<StatsSnapshot>(EMPTY);

  useEffect(() => {
    let cancelled = false;
    const tick = async () => {
      try {
        const next = await voiceTransport.getStreamStats();
        if (!cancelled) setStats(next);
      } catch {
        if (!cancelled) setStats(EMPTY);
      }
    };
    void tick();
    const interval = setInterval(() => void tick(), 2000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  return (
    <div
      data-testid="stream-stats-panel"
      role="status"
      aria-label="Estatísticas da transmissão"
      className="absolute top-12 right-3 z-30 flex flex-col gap-0.5 px-2.5 py-2 rounded-xl bg-black/80 backdrop-blur-md border border-white/[0.1] text-[10px] font-mono text-white/90 shadow-xl select-none"
    >
      <span className="flex items-center gap-1 text-[9px] font-bold uppercase tracking-wider text-acc mb-0.5">
        <Gauge size={10} weight="bold" />
        Stats
      </span>
      <span>
        Res: {fmt(stats.width, "x")}{stats.height ?? "--"}
      </span>
      <span>FPS: {fmt(stats.fps, "")}</span>
      <span>Bitrate: {fmt(stats.bitrateKbps, " kbps")}</span>
      <span>Perdas: {fmt(stats.framesDropped, " fr")}</span>
      <span>RTT: {fmt(stats.rttMs, " ms")}</span>
    </div>
  );
}

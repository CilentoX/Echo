import type { CSSProperties } from "react";

export interface ProfileMockTheme {
  id: string;
  name: string;
  accent: string;
  /** Classes Tailwind para gradiente do avatar */
  avatarClass: string;
  /** Estilo CSS inline para o avatar (funciona independente de Tailwind) */
  avatarStyle: CSSProperties;
  /** Classes Tailwind para gradiente do banner */
  bannerClass: string;
  /** Estilo CSS inline para o banner */
  bannerStyle: CSSProperties;
}

export const PROFILE_MOCK_THEMES: ProfileMockTheme[] = [
  {
    id: "teal",
    name: "Echo Teal",
    accent: "#0FB9A8",
    avatarClass: "bg-gradient-to-br from-teal-400 to-emerald-600 text-white",
    avatarStyle: { background: "linear-gradient(135deg, #0FB9A8 0%, #059669 100%)", color: "#FFFFFF" },
    bannerClass: "bg-gradient-to-br from-teal-950/80 via-emerald-950/40 to-[#0b0e14]",
    bannerStyle: { background: "linear-gradient(135deg, rgba(15,185,168,0.35) 0%, rgba(5,150,105,0.15) 50%, #0b0e14 100%)" },
  },
  {
    id: "indigo",
    name: "Indigo Horizon",
    accent: "#6366F1",
    avatarClass: "bg-gradient-to-br from-indigo-500 to-blue-600 text-white",
    avatarStyle: { background: "linear-gradient(135deg, #6366F1 0%, #2563EB 100%)", color: "#FFFFFF" },
    bannerClass: "bg-gradient-to-br from-indigo-950/80 via-blue-950/40 to-[#0b0e14]",
    bannerStyle: { background: "linear-gradient(135deg, rgba(99,102,241,0.35) 0%, rgba(37,99,235,0.15) 50%, #0b0e14 100%)" },
  },
  {
    id: "violet",
    name: "Cyber Violet",
    accent: "#8B5CF6",
    avatarClass: "bg-gradient-to-br from-violet-500 to-purple-600 text-white",
    avatarStyle: { background: "linear-gradient(135deg, #8B5CF6 0%, #7C3AED 100%)", color: "#FFFFFF" },
    bannerClass: "bg-gradient-to-br from-purple-950/80 via-violet-950/40 to-[#0b0e14]",
    bannerStyle: { background: "linear-gradient(135deg, rgba(139,92,246,0.35) 0%, rgba(124,58,237,0.15) 50%, #0b0e14 100%)" },
  },
  {
    id: "rose",
    name: "Neon Rose",
    accent: "#F43F5E",
    avatarClass: "bg-gradient-to-br from-rose-500 to-pink-600 text-white",
    avatarStyle: { background: "linear-gradient(135deg, #F43F5E 0%, #DB2777 100%)", color: "#FFFFFF" },
    bannerClass: "bg-gradient-to-br from-rose-950/80 via-pink-950/40 to-[#0b0e14]",
    bannerStyle: { background: "linear-gradient(135deg, rgba(244,63,94,0.35) 0%, rgba(219,39,119,0.15) 50%, #0b0e14 100%)" },
  },
  {
    id: "amber",
    name: "Electric Amber",
    accent: "#F59E0B",
    avatarClass: "bg-gradient-to-br from-amber-400 to-orange-600 text-white",
    avatarStyle: { background: "linear-gradient(135deg, #F59E0B 0%, #D97706 100%)", color: "#FFFFFF" },
    bannerClass: "bg-gradient-to-br from-amber-950/80 via-orange-950/40 to-[#0b0e14]",
    bannerStyle: { background: "linear-gradient(135deg, rgba(245,158,11,0.35) 0%, rgba(217,119,6,0.15) 50%, #0b0e14 100%)" },
  },
  {
    id: "cyan",
    name: "Cyan Pulse",
    accent: "#06B6D4",
    avatarClass: "bg-gradient-to-br from-cyan-400 to-teal-600 text-white",
    avatarStyle: { background: "linear-gradient(135deg, #06B6D4 0%, #0D9488 100%)", color: "#FFFFFF" },
    bannerClass: "bg-gradient-to-br from-cyan-950/80 via-teal-950/40 to-[#0b0e14]",
    bannerStyle: { background: "linear-gradient(135deg, rgba(6,182,212,0.35) 0%, rgba(13,148,136,0.15) 50%, #0b0e14 100%)" },
  },
  {
    id: "emerald",
    name: "Emerald Matrix",
    accent: "#10B981",
    avatarClass: "bg-gradient-to-br from-emerald-400 to-green-600 text-white",
    avatarStyle: { background: "linear-gradient(135deg, #10B981 0%, #059669 100%)", color: "#FFFFFF" },
    bannerClass: "bg-gradient-to-br from-emerald-950/80 via-green-950/40 to-[#0b0e14]",
    bannerStyle: { background: "linear-gradient(135deg, rgba(16,185,129,0.35) 0%, rgba(5,150,105,0.15) 50%, #0b0e14 100%)" },
  },
  {
    id: "sunset",
    name: "Sunset Flare",
    accent: "#FB923C",
    avatarClass: "bg-gradient-to-br from-orange-400 to-rose-600 text-white",
    avatarStyle: { background: "linear-gradient(135deg, #FB923C 0%, #E11D48 100%)", color: "#FFFFFF" },
    bannerClass: "bg-gradient-to-br from-orange-950/80 via-rose-950/40 to-[#0b0e14]",
    bannerStyle: { background: "linear-gradient(135deg, rgba(251,146,60,0.35) 0%, rgba(225,29,72,0.15) 50%, #0b0e14 100%)" },
  },
  {
    id: "sky",
    name: "Sky Blue",
    accent: "#0EA5E9",
    avatarClass: "bg-gradient-to-br from-sky-400 to-indigo-600 text-white",
    avatarStyle: { background: "linear-gradient(135deg, #0EA5E9 0%, #4F46E5 100%)", color: "#FFFFFF" },
    bannerClass: "bg-gradient-to-br from-sky-950/80 via-indigo-950/40 to-[#0b0e14]",
    bannerStyle: { background: "linear-gradient(135deg, rgba(14,165,233,0.35) 0%, rgba(79,70,229,0.15) 50%, #0b0e14 100%)" },
  },
  {
    id: "fuchsia",
    name: "Fuchsia Dream",
    accent: "#D946EF",
    avatarClass: "bg-gradient-to-br from-fuchsia-400 to-purple-600 text-white",
    avatarStyle: { background: "linear-gradient(135deg, #D946EF 0%, #9333EA 100%)", color: "#FFFFFF" },
    bannerClass: "bg-gradient-to-br from-fuchsia-950/80 via-purple-950/40 to-[#0b0e14]",
    bannerStyle: { background: "linear-gradient(135deg, rgba(217,70,239,0.35) 0%, rgba(147,51,234,0.15) 50%, #0b0e14 100%)" },
  },
  {
    id: "ruby",
    name: "Ruby Crimson",
    accent: "#E11D48",
    avatarClass: "bg-gradient-to-br from-red-500 to-rose-700 text-white",
    avatarStyle: { background: "linear-gradient(135deg, #EF4444 0%, #BE123C 100%)", color: "#FFFFFF" },
    bannerClass: "bg-gradient-to-br from-red-950/80 via-rose-950/40 to-[#0b0e14]",
    bannerStyle: { background: "linear-gradient(135deg, rgba(239,68,68,0.35) 0%, rgba(190,18,60,0.15) 50%, #0b0e14 100%)" },
  },
  {
    id: "cobalt",
    name: "Deep Cobalt",
    accent: "#3B82F6",
    avatarClass: "bg-gradient-to-br from-blue-500 to-cyan-600 text-white",
    avatarStyle: { background: "linear-gradient(135deg, #3B82F6 0%, #0284C7 100%)", color: "#FFFFFF" },
    bannerClass: "bg-gradient-to-br from-blue-950/80 via-cyan-950/40 to-[#0b0e14]",
    bannerStyle: { background: "linear-gradient(135deg, rgba(59,130,246,0.35) 0%, rgba(2,132,199,0.15) 50%, #0b0e14 100%)" },
  },
];

/**
 * Gera um hash numérico determinístico a partir de uma string.
 */
export function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0;
  }
  return Math.abs(hash);
}

/**
 * Extrai 1 ou 2 letras de iniciais a partir do nome ou identificador.
 */
export function getInitials(name: string | null | undefined): string {
  if (!name) return "E";
  const clean = name.replace(/^@/, "").split(":")[0].trim();
  if (!clean) return "E";

  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length === 1) {
    // 1 palavra: pega a primeira letra
    return words[0].charAt(0).toUpperCase();
  }
  // 2 palavras: pega a inicial de cada uma
  return (words[0].charAt(0) + words[1].charAt(0)).toUpperCase();
}

/**
 * Retorna o tema determinístico (cores, gradiente de avatar e gradiente de banner)
 * baseado no userId ou nome.
 */
export function getProfileMockTheme(
  userId?: string | null,
  name?: string | null,
): ProfileMockTheme {
  const seed = (userId || name || "echo").trim().toLowerCase();
  const hash = hashString(seed);
  return PROFILE_MOCK_THEMES[hash % PROFILE_MOCK_THEMES.length];
}

export interface ProfileMock {
  initials: string;
  theme: ProfileMockTheme;
  accent: string;
  avatarClass: string;
  avatarStyle: CSSProperties;
  bannerClass: string;
  bannerStyle: CSSProperties;
}

/**
 * Retorna as informações completas de mock (iniciais, tema, estilos de avatar e banner).
 */
export function getProfileMock(
  userId?: string | null,
  name?: string | null,
): ProfileMock {
  const initials = getInitials(name || userId);
  const theme = getProfileMockTheme(userId, name);

  return {
    initials,
    theme,
    accent: theme.accent,
    avatarClass: theme.avatarClass,
    avatarStyle: theme.avatarStyle,
    bannerClass: theme.bannerClass,
    bannerStyle: theme.bannerStyle,
  };
}

/**
 * Gera uma Data URL de SVG para avatar com a letra do nome e cor em gradiente.
 * Útil para fallbacks em tags <img> nativas ou para salvar como padrão.
 */
export function generateMockAvatarDataUrl(
  name?: string | null,
  userId?: string | null,
  size = 128,
): string {
  const { initials, theme } = getProfileMock(userId, name);
  const fontSize = Math.round(size * 0.44);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <defs>
    <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${theme.accent}"/>
      <stop offset="100%" stop-color="#0b0e14"/>
    </linearGradient>
  </defs>
  <circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}" fill="url(#g)"/>
  <text x="50%" y="54%" text-anchor="middle" dominant-baseline="middle" fill="#FFFFFF" font-family="system-ui, -apple-system, sans-serif" font-weight="700" font-size="${fontSize}px" letter-spacing="-0.02em">${initials}</text>
</svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

/**
 * Gera uma Data URL de SVG para banner com gradiente e padrão decorativo.
 */
export function generateMockBannerDataUrl(
  name?: string | null,
  userId?: string | null,
  width = 800,
  height = 240,
): string {
  const { theme } = getProfileMock(userId, name);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${theme.accent}" stop-opacity="0.35"/>
      <stop offset="60%" stop-color="#12161f"/>
      <stop offset="100%" stop-color="#0b0e14"/>
    </linearGradient>
    <pattern id="grid" width="24" height="24" patternUnits="userSpaceOnUse">
      <circle cx="2" cy="2" r="1" fill="#FFFFFF" fill-opacity="0.04"/>
    </pattern>
  </defs>
  <rect width="100%" height="100%" fill="url(#bg)"/>
  <rect width="100%" height="100%" fill="url(#grid)"/>
</svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

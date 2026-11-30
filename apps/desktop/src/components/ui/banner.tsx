"use client";

import { useMemo, type CSSProperties, type ReactNode } from "react";
import MxcImage from "@/components/media/MxcImage";
import { getProfileMock } from "@/lib/profile/profileMock";

export interface BannerProps {
  /** URL mxc:// ou HTTP(S)/blob/data para o banner customizado */
  bannerUrl?: string | null | undefined;
  /** Nome do usuário ou guilda */
  name?: string | null | undefined;
  /** ID único (userId ou guildId) para gerar o gradiente determinístico */
  userId?: string | null | undefined;
  /** Classe CSS adicional */
  className?: string;
  /** Estilo inline */
  style?: CSSProperties;
  /** Altura desejada em px para otimização de imagem */
  height?: number;
  /** Largura desejada em px */
  width?: number;
  /** Filhos renderizados sobre o banner (ex: botões, overlays) */
  children?: ReactNode;
}

export default function Banner({
  bannerUrl,
  name,
  userId,
  className = "h-32 w-full",
  style,
  height,
  width,
  children,
}: BannerProps) {
  const mock = useMemo(() => getProfileMock(userId, name), [userId, name]);

  const hasImage = Boolean(
    bannerUrl &&
      (bannerUrl.startsWith("mxc://") ||
        bannerUrl.startsWith("http://") ||
        bannerUrl.startsWith("https://") ||
        bannerUrl.startsWith("blob:") ||
        bannerUrl.startsWith("data:")),
  );

  return (
    <div
      className={`relative overflow-hidden transition-all duration-300 ${className}`}
      style={{
        ...(hasImage ? {} : mock.bannerStyle),
        ...style,
      }}
      role="region"
      aria-label={name ? `Banner de ${name}` : "Banner do perfil"}
    >
      {hasImage ? (
        <MxcImage
          mxcUrl={bannerUrl}
          alt={name ? `Banner de ${name}` : "Banner do perfil"}
          className="absolute inset-0 h-full w-full object-cover"
          width={width}
          height={height}
          fallback={
            <div
              className="absolute inset-0 h-full w-full"
              style={mock.bannerStyle}
            />
          }
        />
      ) : null}

      {/* Padrão geométrico suave de overlay característico do Echo Dark Glassmorphism */}
      <div
        className="absolute inset-0 opacity-[0.035] pointer-events-none"
        style={{
          backgroundImage: "radial-gradient(circle at 2px 2px, white 1px, transparent 0)",
          backgroundSize: "24px 24px",
        }}
      />

      {/* Gradiente sutil de profundidade na base */}
      <div className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-black/40 to-transparent pointer-events-none" />

      {/* Conteúdo sobreposto */}
      {children}
    </div>
  );
}

export { Banner };

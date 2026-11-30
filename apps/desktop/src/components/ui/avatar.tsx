"use client";

import { useMemo } from "react";
import MxcImage from "@/components/media/MxcImage";
import { getProfileMock } from "@/lib/profile/profileMock";

export interface AvatarProps {
  /** URL mxc:// do Matrix ou HTTP(S)/blob/data para a foto do perfil */
  mxcUrl?: string | null | undefined;
  /** Nome do usuário (displayName, nickname ou username) */
  name?: string | null | undefined;
  /** ID único do usuário (MXID) para gerar cor determinística */
  userId?: string | null | undefined;
  /** Tamanho do avatar em pixels */
  size?: number;
  /** Classe CSS adicional */
  className?: string;
  /** Estilo inline */
  style?: React.CSSProperties;
  /** Alt text para acessibilidade */
  alt?: string;
  /** Formato do avatar */
  shape?: "circle" | "square" | "rounded";
}

const SHAPE_CLASSES = {
  circle: "rounded-full",
  square: "rounded-none",
  rounded: "rounded-2xl",
} as const;

export default function Avatar({
  mxcUrl,
  name,
  userId,
  size = 40,
  className,
  style,
  alt,
  shape = "circle",
}: AvatarProps) {
  const mock = useMemo(() => getProfileMock(userId, name), [userId, name]);
  const shapeClass = SHAPE_CLASSES[shape];
  const fontSize = Math.max(10, Math.round(size * 0.44));

  const hasImage = Boolean(
    mxcUrl &&
      (mxcUrl.startsWith("mxc://") ||
        mxcUrl.startsWith("http://") ||
        mxcUrl.startsWith("https://") ||
        mxcUrl.startsWith("blob:") ||
        mxcUrl.startsWith("data:")),
  );

  const fallbackNode = (
    <div
      className={`flex items-center justify-center ${shapeClass} font-display font-bold select-none shadow-sm ring-1 ring-white/10 ${className ?? ""}`}
      style={{
        width: size,
        height: size,
        fontSize: `${fontSize}px`,
        ...mock.avatarStyle,
        ...style,
      }}
      aria-hidden="true"
    >
      {mock.initials}
    </div>
  );

  return (
    <div
      className={`relative flex-shrink-0 ${shapeClass} ${className ?? ""}`}
      style={{ width: size, height: size, ...style }}
      role="img"
      aria-label={alt || name || `Avatar de ${mock.initials}`}
    >
      {hasImage ? (
        <MxcImage
          mxcUrl={mxcUrl}
          width={size}
          height={size}
          alt={alt || name || `Avatar de ${mock.initials}`}
          className={`${shapeClass} w-full h-full object-cover`}
          fallback={fallbackNode}
          fallbackToThumbnail={true}
          name={name}
          userId={userId}
        />
      ) : (
        fallbackNode
      )}
    </div>
  );
}

export { Avatar };

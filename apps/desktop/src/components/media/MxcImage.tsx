import { useEffect, useMemo, useState } from "react";
import { getCachedMediaUrl, resolveCanonicalMediaUrl } from "@/lib/media/mediaDiskCache";
import { getProfileMock } from "@/lib/profile/profileMock";

export interface MxcImageProps {
  /** URI mxc://serverName/mediaId */
  mxcUrl: string | null | undefined;
  /** Largura desejada (px) */
  width?: number;
  /** Altura desejada (px) */
  height?: number;
  /** Método de thumbnail: "crop" ou "scale" */
  method?: "crop" | "scale";
  /** Texto alternativo */
  alt?: string;
  /** Classe CSS */
  className?: string;
  /** Estilo inline */
  style?: React.CSSProperties;
  /** Callback quando a imagem carrega */
  onLoad?: () => void;
  /** Callback quando há erro ao carregar */
  onError?: () => void;
  /** Fallback personalizado */
  fallback?: React.ReactNode;
  /** Tentar fallback automático para thumbnail se download falhar */
  fallbackToThumbnail?: boolean;
  /** Mostrar indicador de carregamento */
  showLoading?: boolean;
  /** Usar URL autenticada (com access token) para evitar M_FORBIDDEN */
  useAuth?: boolean;
  /** Nome do usuário para fallback com inicial */
  name?: string | null | undefined;
  /** ID único do usuário (MXID) para gerar cor determinística no fallback */
  userId?: string | null | undefined;
  /** Formato do fallback (aplica-se ao container do fallback) */
  fallbackShape?: "circle" | "square" | "rounded";
}

/**
 * Componente de imagem que converte automaticamente URLs mxc:// do Matrix
 * em URLs HTTP acessíveis via endpoint de media do Synapse.
 *
 * Usa thumbnails quando width/height são fornecidos, caso contrário usa
 * o endpoint de download direto.
 *
 * Inclui fallback automático e tratamento de erros CORS/404.
 * Suporta URLs autenticadas (com access token) para evitar M_FORBIDDEN.
 */
export default function MxcImage({
  mxcUrl: rawMxcUrl,
  width,
  height,
  alt = "",
  className,
  style,
  onLoad,
  onError,
  fallback,
  fallbackToThumbnail: _fallbackToThumbnail = true,
  showLoading = true,
  useAuth = true,
  name,
  userId,
  fallbackShape = "circle",
}: MxcImageProps) {
  // Trata strings inválidas como "null", "undefined", vazias ou espaços
  const mxcUrl =
    rawMxcUrl && rawMxcUrl !== "null" && rawMxcUrl !== "undefined" && rawMxcUrl.trim() !== ""
      ? rawMxcUrl.trim()
      : null;

  const [error, setError] = useState(false);
  // Inicia em loading=true apenas para URLs mxc:// que precisam de download/cache.
  // URLs http(s)://, data: e blob: já estão prontas e não precisam de spinner.
  const needsFetch = !!mxcUrl && mxcUrl.startsWith("mxc://");
  const [loading, setLoading] = useState(needsFetch);
  const initialUrl = useMemo(
    () => (mxcUrl ? resolveCanonicalMediaUrl(mxcUrl, { width, height, useAuth }) : null),
    [mxcUrl, width, height, useAuth],
  );
  const [httpUrl, setHttpUrl] = useState<string | null>(initialUrl);
  const [prevMxcUrl, setPrevMxcUrl] = useState<string | null | undefined>(mxcUrl);

  // Sincronização imediata na fase de render quando a prop da imagem mudar,
  // impedindo qualquer vazamento visual da foto de outro usuário entre renders.
  if (prevMxcUrl !== mxcUrl) {
    setPrevMxcUrl(mxcUrl);
    setHttpUrl(initialUrl);
    setError(false);
  }

  useEffect(() => {
    if (!mxcUrl) {
      setHttpUrl(null);
      setLoading(false);
      return;
    }

    // URLs data: e blob: locais passam direto sem necessidade de download
    if (mxcUrl.startsWith("data:") || mxcUrl.startsWith("blob:")) {
      setHttpUrl(mxcUrl);
      setLoading(false);
      return;
    }

    const canonical = resolveCanonicalMediaUrl(mxcUrl, { width, height, useAuth });
    if (canonical) {
      setHttpUrl(canonical);
    }

    let isMounted = true;

    void getCachedMediaUrl(mxcUrl, { width, height, useAuth })
      .then((url) => {
        if (!isMounted || !url) return;
        setHttpUrl(url);
        setLoading(false);
      })
      .catch(() => {
        if (!isMounted) return;
        setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [mxcUrl, width, height, useAuth]);

  // Se nenhuma URL for fornecida, renderiza o mock imediatamente
  if (!mxcUrl) {
    const fallbackName = name || alt;
    const mock = getProfileMock(userId, fallbackName);
    const shapeClass =
      fallbackShape === "circle" ? "rounded-full" : fallbackShape === "square" ? "rounded-none" : "rounded-2xl";

    return (
      <div
        className={`flex items-center justify-center ${shapeClass} font-display font-bold select-none text-white shadow-sm ring-1 ring-white/10 ${className ?? ""}`}
        style={{ width, height, ...mock.avatarStyle, ...style }}
        role="img"
        aria-label={alt || name || `Avatar de ${mock.initials}`}
      >
        {fallback || <span>{mock.initials}</span>}
      </div>
    );
  }

  const handleError = () => {
    // Falha de carregamento: remove imediatamente o elemento <img> quebrado
    // e ativa o estado de fallback para exibir o mock colorido com iniciais
    setLoading(false);
    setError(true);
    onError?.();
  };

  const handleLoad = () => {
    setLoading(false);
    onLoad?.();
  };

  // Show loading state
  if (showLoading && loading && !error) {
    return (
      <div
        className={`flex items-center justify-center rounded-full bg-surf2/50 ${className ?? ""}`}
        style={style}
        role="img"
        aria-label={alt || "Carregando..."}
      >
        <div className="w-6 h-6 border-2 border-acc border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // Show error fallback
  if (!httpUrl || error) {
    const fallbackName = name || alt;
    const mock = getProfileMock(userId, fallbackName);
    const initial = fallbackName
      ? mock.initials
      : mxcUrl
        ? mxcUrl.split("/").pop()?.charAt(0).toUpperCase() || "?"
        : "?";
    const shapeClass =
      fallbackShape === "circle" ? "rounded-full" : fallbackShape === "square" ? "rounded-none" : "rounded-2xl";

    return (
      <div
        className={`flex items-center justify-center ${shapeClass} font-display font-bold select-none text-white shadow-sm ring-1 ring-white/10 ${className ?? ""}`}
        style={{ width, height, ...mock.avatarStyle, ...style }}
        role="img"
        aria-label={alt || name || `Avatar de ${mock.initials}`}
      >
        {fallback || <span>{initial}</span>}
      </div>
    );
  }

  // Success - render the actual image
  return (
    <img
      src={httpUrl}
      alt={alt}
      className={className}
      style={style}
      onLoad={handleLoad}
      onError={handleError}
    />
  );
}
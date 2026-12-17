const STORAGE_KEY = "echo:voiceSessionId";

let cachedSessionId: string | null = null;

function generateSessionId(): string {
  try {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
  } catch {}
  return `s-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

/**
 * Identificador estável por dispositivo/instalação para sessões de voz.
 * Permite que a mesma conta participe de chamadas em dispositivos diferentes
 * sem que uma sessão sobrescreva a presença da outra.
 */
export function getVoiceSessionId(): string {
  if (cachedSessionId) return cachedSessionId;
  try {
    const existing = localStorage.getItem(STORAGE_KEY);
    if (existing && existing.trim()) {
      cachedSessionId = existing.trim();
      return cachedSessionId;
    }
    const created = generateSessionId();
    localStorage.setItem(STORAGE_KEY, created);
    cachedSessionId = created;
    return created;
  } catch {
    cachedSessionId = generateSessionId();
    return cachedSessionId;
  }
}

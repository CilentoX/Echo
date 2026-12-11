/**
 * Utilitário para sinalizar operações pendentes ao backend Tauri.
 * Previne encerramento prematuro do app durante uploads, gravações ou syncs críticos.
 *
 * Uso:
 *   import { withPendingOp } from "@/lib/pendingOps";
 *   await withPendingOp(async () => {
 *     await uploadFile(file);
 *   });
 */
import { isTauri } from "./updater";

let tauriCore: typeof import("@tauri-apps/api/core") | null = null;

async function getTauriCore() {
  if (!tauriCore && isTauri()) {
    tauriCore = await import("@tauri-apps/api/core");
  }
  return tauriCore;
}

export async function incrementPendingOps(): Promise<void> {
  const core = await getTauriCore();
  if (core) {
    try {
      await core.invoke("increment_pending_ops");
    } catch {
      // Silencioso: não bloqueia operação se IPC falhar
    }
  }
}

export async function decrementPendingOps(): Promise<void> {
  const core = await getTauriCore();
  if (core) {
    try {
      await core.invoke("decrement_pending_ops");
    } catch {
      // Silencioso
    }
  }
}

/**
 * Wrapper que incrementa/decrementa automaticamente o contador de pending ops.
 * Garante decremento mesmo em caso de erro via finally.
 */
export async function withPendingOp<T>(fn: () => Promise<T>): Promise<T> {
  await incrementPendingOps();
  try {
    return await fn();
  } finally {
    await decrementPendingOps();
  }
}

/**
 * Verifica se há operações pendentes. Útil para confirmar antes de ações destrutivas.
 */
export async function hasPendingOps(): Promise<boolean> {
  const core = await getTauriCore();
  if (core) {
    try {
      return await core.invoke<boolean>("has_pending_ops");
    } catch {
      return false;
    }
  }
  return false;
}

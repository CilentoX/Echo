import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";

vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn(),
}));

vi.mock("@/lib/updater", () => ({
  isTauri: vi.fn(() => false),
}));

import { invoke } from "@tauri-apps/api/core";
import { isTauri } from "@/lib/updater";
import ScreenShareModal from "@/features/voice/ScreenShareModal";

function renderModal(onStart = vi.fn(), onClose = vi.fn()) {
  render(
    <ScreenShareModal open={true} onClose={onClose} onStartShare={onStart} />,
  );
  return { onStart, onClose };
}

describe("ScreenShareModal", () => {
  beforeEach(() => {
    vi.mocked(isTauri).mockReturnValue(false);
    vi.mocked(invoke).mockReset();
  });

  it("modo web: sem fontes fake, avisa que a escolha acontece no seletor do SO", () => {
    renderModal();
    expect(screen.getByText("Compartilhar Sua Tela")).toBeTruthy();
    expect(screen.getByText("Telas Inteiras")).toBeTruthy();
    expect(screen.getByText("Janelas de Aplicativos")).toBeTruthy();
    expect(screen.queryByText("Visual Studio Code")).toBeNull();
    expect(screen.queryByText("Google Chrome")).toBeNull();
    expect(screen.getByText(/seletor do sistema operacional/i)).toBeTruthy();
  });

  it("modo web: Transmitir repassa qualidade escolhida e sourceId do seletor do sistema", () => {
    const { onStart, onClose } = renderModal();
    fireEvent.click(screen.getByRole("button", { name: "720p" }));
    fireEvent.click(screen.getByRole("button", { name: "30 FPS" }));
    fireEvent.click(screen.getByRole("button", { name: /Transmitir ao Vivo/i }));
    expect(onStart).toHaveBeenCalledWith(
      expect.objectContaining({
        sourceId: "system-picker",
        sourceName: "Seleção do sistema",
        resolution: "720p",
        fps: 30,
        qualityPreset: "auto",
        contentHint: "auto",
      }),
    );
    expect(onClose).toHaveBeenCalled();
  });

  it("modo web: Cancelar fecha sem iniciar transmissão", () => {
    const { onStart, onClose } = renderModal();
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(onClose).toHaveBeenCalled();
    expect(onStart).not.toHaveBeenCalled();
  });

  it("modo Tauri: lista fontes nativas reais e inicia com a fonte selecionada", async () => {
    vi.mocked(isTauri).mockReturnValue(true);
    vi.mocked(invoke).mockImplementation(async (cmd: string) => {
      if (cmd === "get_desktop_sources") {
        return [
          { id: "screen:99", name: "Monitor Gamer 144Hz", type: "screen", subtitle: "Monitor Desktop Primário", resolution: "2560x1440" },
          { id: "window:1234", name: "Counter-Strike 2", type: "window", subtitle: "cs2.exe", resolution: "1920x1080" },
        ];
      }
      return null;
    });
    const { onStart } = renderModal();

    expect(await screen.findByText("Monitor Gamer 144Hz")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Janelas de Aplicativos/i }));
    fireEvent.click(await screen.findByText("Counter-Strike 2"));
    fireEvent.click(screen.getByRole("button", { name: /Transmitir ao Vivo/i }));
    expect(onStart).toHaveBeenCalledWith(
      expect.objectContaining({
        sourceId: "window:1234",
        sourceName: "Counter-Strike 2",
        sourceType: "window",
      }),
    );
  });
});

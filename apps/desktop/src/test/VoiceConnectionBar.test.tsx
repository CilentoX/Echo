import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TooltipProvider } from "@/components/ui/tooltip";
import VoiceConnectionBar from "@/features/shell/VoiceConnectionBar";
import { useVoiceStore } from "@/stores/voiceStore";

// jsdom não implementa ResizeObserver, exigido pelos Popovers/Tooltip do Radix
if (typeof globalThis.ResizeObserver === "undefined") {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
}

describe("VoiceConnectionBar Component", () => {
  beforeEach(() => {
    useVoiceStore.getState().disconnectVoice();
  });

  it("não renderiza nada quando desconectado", () => {
    const { container } = render(<TooltipProvider><VoiceConnectionBar /></TooltipProvider>);
    expect(container.firstChild).toBeNull();
  });

  it("renderiza indicador de conexão e detalhes do canal quando conectado", () => {
    useVoiceStore.setState({
      isConnected: true,
      isConnecting: false,
      activeVoiceGuildName: "Guilda dos Devs",
      activeVoiceChannelName: "Sala de Reunião",
      pingMs: 22,
    });

    render(<TooltipProvider><VoiceConnectionBar /></TooltipProvider>);

    expect(screen.getByTestId("voice-connection-bar")).toBeTruthy();
    // UI atual: nome do canal e da guilda em spans separados, ping via PingIndicator
    expect(screen.getByText("Sala de Reunião")).toBeTruthy();
    expect(screen.getByText("Guilda dos Devs")).toBeTruthy();
    // O ping (22ms) só aparece no TooltipContent — não é texto visível sem hover
  });

  it("permite desconectar da chamada ao clicar no botão de desconectar", async () => {
    useVoiceStore.setState({
      isConnected: true,
      isConnecting: false,
      activeVoiceChannelId: "ch-1",
      activeVoiceChannelName: "Voz Geral",
    });

    render(<TooltipProvider><VoiceConnectionBar /></TooltipProvider>);

    const disconnectBtn = screen.getByTestId("voice-disconnect-btn");
    await userEvent.click(disconnectBtn);
    // O botão agora exige confirmação em dois cliques (UX anti-desconexão acidental)
    await userEvent.click(disconnectBtn);

    expect(useVoiceStore.getState().isConnected).toBe(false);
    expect(useVoiceStore.getState().activeVoiceChannelId).toBeNull();
  });

  it("dispara evento de compartilhamento de tela ao clicar no botão de tela", async () => {
    useVoiceStore.setState({
      isConnected: true,
      isConnecting: false,
      activeVoiceChannelId: "ch-1",
      activeVoiceChannelName: "Voz Geral",
    });

    const listener = vi.fn();
    window.addEventListener("echo:toggle-screenshare", listener);

    render(<TooltipProvider><VoiceConnectionBar /></TooltipProvider>);

    const screenBtn = screen.getByRole("button", { name: "Compartilhar tela" });
    await userEvent.click(screenBtn);

    expect(listener).toHaveBeenCalledTimes(1);
    window.removeEventListener("echo:toggle-screenshare", listener);
  });
});


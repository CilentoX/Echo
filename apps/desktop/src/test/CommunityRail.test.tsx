import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";
import type { GuildSummary } from "@/lib/matrix/types";
import CommunityRail from "@/features/shell/CommunityRail";
import { useSyncStore } from "@/stores/syncStore";
import { useUiStore } from "@/stores/uiStore";
import { useUnreadStore } from "@/stores/unreadStore";

function makeGuild(overrides: Partial<GuildSummary> = {}): GuildSummary {
  return {
    guildId: "!g1:hs",
    name: "Echo Guild",
    avatarUrl: null,
    unreadCount: 0,
    ...overrides,
  };
}

function resetStores() {
  useSyncStore.setState({
    status: "connecting",
    guilds: [],
    channelsByGuild: {},
    timelineByChannel: {},
  });
  useUiStore.setState({ activeGuildId: null, activeChannelId: null });
  useUnreadStore.getState().resetAll();
}

describe("CommunityRail", () => {
  beforeEach(resetStores);

  it("renderiza as guildas do store pelo nome", () => {
    useSyncStore.getState().setGuilds([
      makeGuild({ name: "Echo Guild" }),
      makeGuild({ guildId: "!g2:hs", name: "Litteris" }),
    ]);
    render(<CommunityRail />);

    expect(screen.getByRole("button", { name: "Echo Guild" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Litteris" })).toBeTruthy();
  });

  it("mostra badge de não-lidas quando unreadStore tem contagem > 0", () => {
    const guild = makeGuild();
    useSyncStore.getState().setGuilds([guild]);
    // Popula unread via store (simula mensagem recebida)
    useUnreadStore.setState({
      unreadByChannel: { "ch-1": 3 },
      mentionsByChannel: {},
      unreadByDm: {},
    });
    useSyncStore.setState({
      channelsByGuild: { [guild.guildId]: [{ channelId: "ch-1", name: "geral", unreadCount: 0 } as any] },
    });
    render(<CommunityRail />);

    expect(screen.getByText("3")).toBeTruthy();
  });

  it("não mostra badge quando unreadStore está vazio", () => {
    useSyncStore.getState().setGuilds([makeGuild()]);
    render(<CommunityRail />);

    expect(screen.queryByText("0")).toBeNull();
  });

  it("clique na guilda a seleciona no uiStore (activeGuildId)", async () => {
    useSyncStore.getState().setGuilds([
      makeGuild(),
      makeGuild({ guildId: "!g2:hs", name: "Litteris" }),
    ]);
    render(<CommunityRail />);

    await userEvent.click(screen.getByRole("button", { name: "Litteris" }));

    expect(useUiStore.getState().activeGuildId).toBe("!g2:hs");
  });

  it("a guilda ativa tem o indicador de pill (aria-current)", () => {
    useSyncStore.getState().setGuilds([
      makeGuild(),
      makeGuild({ guildId: "!g2:hs", name: "Litteris" }),
    ]);
    useUiStore.getState().setActiveGuild("!g2:hs");
    render(<CommunityRail />);

    const active = screen.getByRole("button", { name: "Litteris" });
    expect(active.getAttribute("aria-current")).toBe("true");
    expect(
      screen.getByRole("button", { name: "Echo Guild" }).getAttribute("aria-current"),
    ).toBeNull();
  });

  it("renderiza o botão de criar guilda", () => {
    render(<CommunityRail />);

    expect(screen.getByRole("button", { name: "Criar guilda" })).toBeTruthy();
  });

  it("renderiza o botão de descobrir pessoas e comunidades e altera a aba ao clicar", async () => {
    render(<CommunityRail />);

    const discoverBtn = screen.getByRole("button", { name: "Descobrir pessoas e comunidades" });
    expect(discoverBtn).toBeTruthy();

    await userEvent.click(discoverBtn);
    expect(useUiStore.getState().activeGuildId).toBe("home");
    expect(useUiStore.getState().homeTab).toBe("discover");
  });

  it("renderiza o botão de entrar em guilda", () => {
    render(<CommunityRail />);

    expect(screen.getByRole("button", { name: "Entrar em uma guilda" })).toBeTruthy();
  });
});

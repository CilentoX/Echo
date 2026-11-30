import { beforeEach, describe, expect, it } from "vitest";
import { useUiStore } from "./uiStore";

describe("uiStore navigation", () => {
  beforeEach(() => {
    useUiStore.setState({ activeView: "chat", activeGuildId: null, activeChannelId: null, myUserId: null });
  });

  it("switches views without losing the current chat context", () => {
    useUiStore.getState().setActiveGuild("!space:hs");
    useUiStore.getState().setActiveChannel("!room:hs");
    useUiStore.getState().setActiveView("settings");

    expect(useUiStore.getState()).toMatchObject({
      activeView: "settings",
      activeGuildId: "!space:hs",
      activeChannelId: "!room:hs",
    });
  });
});

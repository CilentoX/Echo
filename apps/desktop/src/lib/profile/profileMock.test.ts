import { describe, expect, it } from "vitest";
import {
  getInitials,
  getProfileMock,
  getProfileMockTheme,
  generateMockAvatarDataUrl,
  generateMockBannerDataUrl,
} from "./profileMock";

describe("profileMock", () => {
  it("extracts initials correctly", () => {
    expect(getInitials("Lucas")).toBe("L");
    expect(getInitials("Lucas Cilento")).toBe("LC");
    expect(getInitials("@amigao:echo.litteris.online")).toBe("A");
    expect(getInitials("")).toBe("E");
    expect(getInitials(null)).toBe("E");
  });

  it("produces deterministic themes based on userId or name", () => {
    const t1 = getProfileMockTheme("@user1:hs", "João");
    const t2 = getProfileMockTheme("@user1:hs", "João");
    expect(t1.id).toBe(t2.id);
    expect(t1.accent).toBe(t2.accent);

    const mock = getProfileMock("@user1:hs", "João Silva");
    expect(mock.initials).toBe("JS");
    expect(mock.avatarStyle).toBeDefined();
    expect(mock.bannerStyle).toBeDefined();
  });

  it("generates valid SVG data URLs for avatar and banner", () => {
    const avatarUrl = generateMockAvatarDataUrl("Lucas", "@lucas:hs", 96);
    expect(avatarUrl.startsWith("data:image/svg+xml")).toBe(true);
    expect(avatarUrl).toContain("L");

    const bannerUrl = generateMockBannerDataUrl("Lucas", "@lucas:hs", 800, 240);
    expect(bannerUrl.startsWith("data:image/svg+xml")).toBe(true);
  });
});

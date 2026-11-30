import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import Avatar from "./avatar";
import Banner from "./banner";

describe("Avatar component with mock system", () => {
  it("renders mock with name initial and deterministic color when mxcUrl is missing", () => {
    render(<Avatar name="Lucas Cilento" userId="@lucas:hs" size={48} />);

    const avatar = screen.getByRole("img", { name: /Lucas/i });
    expect(avatar).toBeTruthy();
    expect(avatar.textContent).toBe("LC");
  });

  it("renders fallback with 'E' when no name or userId is given", () => {
    render(<Avatar />);

    const avatar = screen.getByRole("img");
    expect(avatar).toBeTruthy();
    expect(avatar.textContent).toBe("E");
  });

  it("scales font size proportionally to avatar size", () => {
    const { container } = render(<Avatar name="Echo" size={80} />);
    const inner = container.querySelector("div[style*='font-size']");
    expect(inner).toBeTruthy();
    expect(inner?.getAttribute("style")).toContain("font-size: 35px");
  });
});

describe("Banner component with mock system", () => {
  it("renders deterministic mock banner gradient when bannerUrl is missing", () => {
    render(<Banner name="Echo Server" userId="!guild123:hs" />);

    const banner = screen.getByRole("region", { name: /Banner de Echo Server/i });
    expect(banner).toBeTruthy();
    expect(banner.getAttribute("style")).toContain("linear-gradient");
  });

  it("renders overlay children on top of mock banner", () => {
    render(
      <Banner name="Lucas" userId="@lucas:hs">
        <button type="button">Editar</button>
      </Banner>
    );

    expect(screen.getByRole("button", { name: "Editar" })).toBeTruthy();
  });
});

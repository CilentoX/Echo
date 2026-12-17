import { describe, it, expect, beforeEach } from "vitest";
import { getVoiceSessionId } from "./voiceSession";

describe("voiceSession", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("gera e persiste um sessionId estável por dispositivo", () => {
    const id = getVoiceSessionId();
    expect(typeof id).toBe("string");
    expect(id.length).toBeGreaterThan(0);
    expect(localStorage.getItem("echo:voiceSessionId")).toBe(id);
  });
});

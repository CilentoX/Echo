import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// Import hoisted mock for echoApi (must be imported before test files)
import "./echoApiMock";

afterEach(() => {
  cleanup();
});

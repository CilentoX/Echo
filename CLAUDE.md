# Echo — Claude Code Project Guide

## 📌 Project Overview
Echo is a decentralized desktop communication client featuring voice channels (WebRTC), Matrix-federated text chat, customizable guilds, direct messaging, rich embeds, and integrated presence.

* **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Zustand, Radix UI Primitives, Phosphor Icons.
* **Desktop Shell:** Tauri v2 (Rust 2021 edition).
* **Protocols & Backend:** Matrix Synapse Homeserver (`https://echo.litteris.online`), Fastify presence API (`https://echo-api.litteris.online`).

---

## 📖 Primary Guidelines & Context Files
Before designing UI components, modifying styles, or interacting with servers, consult:
* **UI/UX & Design Rules:** [GEMINI.md](file:///F:/Echo/echo/GEMINI.md) (Discord ergonomics, Echo Dark Glassmorphism, `#0FB9A8` teal accent, Guild modal architecture).
* **Infrastructure & Server Topology:** [CLAUDE_CODE_INFRA_AND_MCP.md](file:///F:/Echo/echo/CLAUDE_CODE_INFRA_AND_MCP.md) (Coolify apps, OCI VPS `152.67.46.168`, Cloudflare DNS, Docker networks).

---

## 🛡️ Zero-Shortcut & Exhaustive Implementation Mandate

Cutting corners, delivering half-baked solutions, or leaving placeholders is strictly forbidden:
1. **No Stubs or Placeholders:** Never write `// TODO`, `/* implement later */`, `pass`, or `...`. Every function, hook or component must be fully implemented and production-ready.
2. **Never Truncate Edits:** Never output `// ... rest of the file remains the same ...`. Always write complete, working code blocks for modified scopes.
3. **End-to-End Delivery:** If a change impacts multiple files (e.g. types in `matrix/types.ts`, state in `stores/`, and UI in `ChannelSidebar.tsx`), modify all of them in the same task. Never leave loose ends.
4. **Look Before You Leap:** Never guess props, state shapes, or component signatures. Read the target files or inspect symbols via Serena before editing.
5. **No Cosmetic Band-Aids:** Fix the architectural root cause. Empty `catch` blocks or defensive `return null` statements that mask real bugs are prohibited.

---

## 🎨 Autonomous UI Engineering Mandate (Impeccable Craft Floor)

You operate with the high-craft design standards of **Impeccable** (Paul Bakaus) and **Superpowers** (Jesse Vincent). Do NOT wait for manual commands:

1. **Autonomous Visual Inspection (chrome-devtools):**
   - If Vite is running (`http://localhost:5173`), autonomously call `chrome-devtools`: `navigate_page` and `take_screenshot`.
   - Inspect the screenshot with your multimodal vision.
2. **Impeccable Craft Floor (Non-Negotiable):**
   - **No Emojis as Icons:** Never render an SVG next to an emoji in channel titles (e.g., `🔊` + `<SpeakerHigh />`). Icons must come strictly from Phosphor Icons.
   - **Hide Secondary Controls at Rest:** Drag handles (`DotsSixVertical`), settings gears and action buttons MUST have `opacity-0 group-hover:opacity-100 transition-opacity`.
   - **Zero Premature Truncation:** Channel names and labels must NOT truncate early (`Sala de cilen...`). Ensure `flex-1 min-w-0 truncate` and keep compact paddings (`px-2 py-1`).
   - **No Duplicated Action Buttons:** Never render the same action button (e.g. "Criar Sala de Voz Temporária") inside multiple categories.
   - **No Nested Cards or AI Slop:** Keep dark glassmorphism clean (`#0b0e14`, `#10141d`, subtle `border-white/[0.06]`, `#0FB9A8` teal accent).
3. **Loop Until Polished:** If the screenshot reveals misaligned elements, bloated containers or visual clutter, self-correct immediately and take another screenshot before replying.
4. **Codebase Navigation with Serena:** Use Serena MCP AST tools (`find_symbol`, `get_symbols_overview`) for semantic navigation across React components and TypeScript stores, avoiding blind grep dumps.
5. **Superpowers Discipline:** Always run `pnpm --prefix apps/desktop tsc --noEmit` and `pnpm --prefix apps/desktop test` before concluding any code change. Evidence before assertions.

---

## 🛠️ Verification & Build Commands

Always run these commands to verify changes:

```bash
# 1. Type check (must always pass with 0 errors)
pnpm --prefix apps/desktop tsc --noEmit

# 2. Run unit tests (must pass 100%)
pnpm --prefix apps/desktop test

# 3. Rust check (when modifying src-tauri)
cargo check --manifest-path apps/desktop/src-tauri/Cargo.toml

# 4. Local development servers
pnpm --prefix apps/desktop dev
pnpm --prefix apps/desktop tauri dev
```

---

## ⚠️ Claude Code Context & Exploration Best Practices
To prevent context truncation, token exhaustion, and API overload errors:
1. **Never run recursive directory dumps** (e.g. `ls -laR` or `find .`) on the whole project or into `.git`.
2. **Use targeted reads**: Read only specific files or line ranges required for the task.
3. **One project at a time**: Focus either on `echo` (desktop), `echo-api`, or `echo-site` individually rather than sweeping all 3 simultaneously in one prompt session.


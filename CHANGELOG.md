# Changelog

All notable changes built and refined across this development session for **8051.sim** are documented below in reverse chronological order (newest first), covering verified commits (`e0384c7` through `866dc8a`) and the current unreleased changes.

---

## Remove Auth, Open Trainer Kit & Local Personal Accounts (`2026-12-13`)

### Removed
- **Complete Clerk Authentication & Restriction Removal (`package.json`, `package-lock.json`, `src/main.jsx`, `src/App.jsx`)**
  - Uninstalled `@clerk/react` and removed `<ClerkProvider>` / `ClerkAuthStateProvider`, auth configuration (`src/utils/clerkConfig.js`), `AuthUI.jsx` / `AuthUI.css`, `ProtectedFeature.jsx` / `ProtectedFeature.css`, `GuestUpgradePrompt.jsx`, and `AUTHENTICATION.md`.
  - Removed the 10-run per-device execution limit and the Trainer Kit access gate so Simulator, Trainer Kits, Serial Monitor, Trace, HEX, and Snippets work without restriction.
  - Updated [Footer.jsx](file:///X:/8051Sim_DEC26/src/components/Footer.jsx), [README.md](file:///X:/8051Sim_DEC26/README.md), [SETUP_QUICK.md](file:///X:/8051Sim_DEC26/SETUP_QUICK.md), [QUICK_REFERENCE.md](file:///X:/8051Sim_DEC26/QUICK_REFERENCE.md), and [.env.example](file:///X:/8051Sim_DEC26/.env.example) to reflect local-only storage without external authentication.

### Added
- **Creative Personas, Line-Art PFPs & Faint Per-User Background Patterns (`src/data/profileStyles.js`, `src/components/ProfileArt.jsx`)**
  - Added 8 distinct creative hardware/CS personas (`Ada Pulse`, `Alan Trace`, `Grace Lattice`, `Nikola Orbit`, `Hedy Harmonic`, `Sophie Die`, `Claude Knot`, `Ken Quartz`) with unique SVG line-art avatar styles (`LineArtAvatar`) and faint repeating line-art background patterns (`ProfileBackgroundPattern`) behind the Account modal.
  - Assigned each newly created profile an unused creative persona, avatar style, and sticky background pattern persisted in `localStorage`, while allowing users to switch patterns, pick any preset PFP, or upload a custom photo (`192px` canvas resize).
- **First-Time Personal Rename Popup (`src/components/FirstTimeNameModal.jsx`)**
  - Added a one-time workspace personalization popup (`!activeProfile.hasNamedProfile`) inviting new users to set a personal display name, shuffle personas, or pick a line-art PFP style instead of using a generic `"Developer"` name.
- **Local Accounts & Saved Code Library (`src/components/UserProfileMenu.jsx`, `src/components/SaveCodeModal.jsx`, `src/utils/storage.js`)**
  - Replaced the top-right auth slot in both mobile and desktop headers with a circular PFP profile button (`UserProfileMenu`) that manages local accounts, saved program history, search, reuse in editor, single/multi-select `.asm` exports, single/multi-select deletes, and full history clearing.
  - Wired the header **`Save`** button to save/update code in browser `localStorage` under the active user profile (`SaveCodeModal`) and added a dedicated **`Export`** button to download the current code as `.asm`.
  - Added a **Clear Local Browser Data** control with a mandatory **two-step confirmation** (`Confirm (1 of 2)` -> `Final Confirmation (2 of 2)`) before resetting saved profiles, PFPs, code history, drafts, and preferences.

---

## [2026-12-13] Tubular Pulley `8051sim` Footer Artwork (`866dc8a`)

### Changed
- **Mechanical Pulley & Wire Wordmark Design (`src/components/LineArt8051.jsx`)**
  - Replaced the footer `8051sim` line-art geometry (`viewBox="0 0 1280 260"`) with continuous bus wire segments (`W0–W6`), horizontal terminal rings, unified Bauhaus tubular glyphs (`8 0 5 1 s i m`), and 7 spoked mechanical pulleys (`P1–P7`), preserving scroll-triggered `IntersectionObserver` animation and theme-matched styling across all 8 themes.

---

## [2026-12-13] Mobile Header Polish, Compact Auth Avatar, Theme Footer & `8051sim` Line Art (`b5f7264`)

### Changed
- **Compact User Avatar Auth UI (`src/components/AuthUI.jsx`, `src/components/AuthUI.css`)**
  - Replaced the oversized signed-in profile box (duplicate avatar, full name, and full email address) with Clerk's compact circular `<UserButton afterSignOutUrl="/" />` profile picture (`32px`/`36px`).
  - Tightened `.auth-sign-in-btn` dimensions for cleaner alignment on phone headers.
- **Mobile Header Reorganization (`src/App.jsx`, `src/components/CodeEditor.jsx`)**
  - Converted the view tabs on mobile (`< 640px`) into a unified 5-column segmented strip (`Sim`, `Kit`, `Serial`, `Trace`, `Hex`) so tabs stay on a single clean row without `Hex` wrapping onto an orphan second line.
  - Grouped `Snippets` and `Save` inside a bordered pill and used responsive `order` utilities (`order-1` tabs above `order-2` file actions and `order-3` run controls) to eliminate awkward empty spacing and full-width gaps on narrow screens.
  - Tuned mobile `CodeEditor` height (`h-[44vh] min-h-[260px] lg:h-full`) and root scroll flow (`min-h-screen flex-col`) so the IDE fills the desktop viewport while allowing smooth scrolling to the bottom footer on both desktop and mobile.

### Added
- **Theme-Adaptive Footer & Visitor Counter (`src/components/Footer.jsx`)**
  - Designed a subtle editorial footer compatible with all 8 simulator color themes, featuring a concise user-facing project summary and legal attribution (`Copyright © 2026 Swaroop Kumar Yadav · MIT License`).
  - Added single-set external pill links for **Repo (`github.com/s2sofficial/8051sim`)**, **X (`x.com/S2SmeX`)**, and **Creator GitHub (`github.com/s2sofficial`)**.
  - Added interactive **Privacy Policy** and **MIT License** modals rendered in the active simulator theme.
  - Added a footer **Visitor Counter** pill powered by `https://abacus.jasoncameron.dev` (`/hit` once per browser tab session via `sessionStorage`, `/get` on repeat renders) with a `localStorage` fallback cache (`8051sim_cached_visitors_v1`) when offline or blocked.
- **Scroll-Animated `8051sim` Line Art (`src/components/LineArt8051.jsx`)**
  - Built an SVG monoline artwork spelling **`8051sim`** with continuous rounded paths, nested colored circular eyelet accents (including the `i`-dot), and transparent hollow end rings matching any theme background.
  - Triggered smooth stroke drawing (`stroke-dashoffset`) and staggered node pop-in via `IntersectionObserver` when scrolling to the bottom of the page, with `prefers-reduced-motion` support and click-to-replay behavior.

---

## [2026-12-13] Trainer Kit Gating, 10-Run Device Limit, Code Persistence & `Embedded.sim` Portal (`396a8e9`)

### Added
- **Safe Clerk Configuration & Auth Context (`src/utils/clerkConfig.js`, `src/components/ClerkAuthStateProvider.jsx`)**
  - Validated `VITE_CLERK_PUBLISHABLE_KEY` (`isClerkConfigured`, `getClerkConfigIssue`), rejecting empty strings, the `.env.example` placeholder `your_publishable_key_here`, and non-`pk_test_`/`pk_live_` keys.
  - Bridged Clerk's `useAuth()` (`isLoaded`, `isSignedIn`) through `ClerkAuthContext` / `useSafeClerkAuth()` mounted only inside `<ClerkProvider>`, preventing hook errors when Clerk configuration is missing.
- **Persistent Code, Workspace & 10-Run Guest Counter (`src/utils/storage.js`)**
  - Persisted assembly code drafts (`8051sim_editor_code_v1` in `localStorage`), active workspace/view state (`8051sim_workspace_open_v1` & `8051sim_active_view_v1` in `sessionStorage`), and guest run count (`8051sim_guest_runs_v1` in `localStorage`, `GUEST_RUN_LIMIT = 10`) so editor code and workspace state survive Clerk sign-in redirects, sign-out refreshes, and page reloads.
- **`Embedded.sim` Collapsible Board Portal Sidebar (`src/components/EmbeddedPortalSidebar.jsx`, `src/App.jsx`)**
  - Added an **`Embedded.sim`** toggle button in the top navigation bar that opens a collapsible bare-metal board switcher sidebar (push-docked on desktop, slide-over drawer with backdrop on mobile).
  - Kept **Intel 8051 (MCS-51)** active and selectable while rendering upcoming hardware targets (**TI LaunchPad Series**, **NXP FRDM MCX Series**, and **STM32 Boards**) with blurred interiors beneath unblurred **"Under Development"** overlays.

### Changed
- **Scoped Authentication UX Gate (`src/main.jsx`, `src/App.jsx`, `src/components/AuthUI.jsx`, `src/components/ProtectedFeature.jsx`)**
  - Conditionally wrapped `<App />` with `<ClerkProvider>` and `<ClerkAuthStateProvider>` only when configured.
  - Displayed a disabled `Auth Off` button with configuration tooltip in `AuthUI.jsx` and a themed **Sign-In Not Configured** screen in `ProtectedFeature.jsx` when `VITE_CLERK_PUBLISHABLE_KEY` is absent or invalid.
  - Gated **Trainer Kit** behind Clerk sign-in as a client-side UX gate (`ProtectedFeature`), leaving Snippets, Serial, Trace, HEX, and downloads open to guests while guarding `isTrainerFull` and trainer execution controls.
- **10-Run Per-Device Guest Execution Limit (`src/App.jsx`, `src/components/GuestUpgradePrompt.jsx`)**
  - Updated `GuestUpgradePrompt.jsx` from a 2-run draft to a 10-run per-device sign-in prompt and wired execution tracking in `App.jsx` (`0/10` guest badge, blocking `RUN`, `Reset & Run`, and `StepForward` once `10/10` guest runs are reached while preserving unlimited execution for signed-in users).
- **Documentation Cleanup (`AUTHENTICATION.md`, `SETUP_QUICK.md`, `QUICK_REFERENCE.md`, `README.md`)**
  - Removed stale Firebase / Google OAuth / `AuthContext.jsx` instructions and updated docs and the `README.md` roadmap to accurately document Clerk auth, missing-key behavior, client-side gating scope, guest run allowance, and local code persistence without implying cloud profile saves.

---

## [2026-12-08] README Update & Showcase Screenshots (`0a0c72a`, `d7ac89f`)

### Changed
- **Comprehensive `README.md` Revision (`README.md`, `Screenshots/`)**
  - Added documentation covering the 111+ MCS-51 instruction variants, two-pass assembler directives, UART Serial Monitor, `ST8051-01` & `AT89S51` Hardware Trainer Kits, 24 snippets across 7 categories, and 8 VS Code-inspired color themes.
  - Added project structure breakdown, npm commands, and screenshots gallery assets (`HOME.png`, `Serial.png`, `TrainerKit1.png`, `TrainerKit2.png`, `CodeSnippets.png`, and theme captures under `Screenshots/`).

---

## [2026-12-08] Interactive Hardware Trainer Kits (`cbff60a`)

### Added
- **Interactive 8051 Trainer Kits (`src/components/trainer/TrainerBoards.jsx`, `src/components/trainer/TrainerKitView.jsx`, `TrainerKit/8051_training_kit.tsx`)**
  - Built the **`ST8051-01`** Trainer Kit PCB UI with a 6-digit 7-segment display, 30-key hex and monitor function keypad (`0–F`, `EXAMINE`, `EXNEXT`, `INCR`, `DECR`, `STORE`, `FETCH`, `RUN`, `PULL`, `CLEAR`), raw ROM opcode entry and peek window, RS232 activity LED, `+5V` power switch, and interactive component inspector.
  - Built the **`AT89S51`** Development Board UI with 8 `P1` LEDs, 8 active-low tactile `P3` switches (`SW1–SW8`), 2-digit multiplexed 7-segment display (`P0` / `P2.0–P2.1`) with brightness control, `L293D` dual motor direction indicators (`P2.4–P2.7`), Web Audio piezo buzzer (`P2.3` with mute toggle), `RESET` trigger, and Bluetooth UART indicator.
  - Added Split View (side-by-side with `CodeEditor`) and Full-Width PCB Mode integrated via `src/App.jsx`.

### Changed
- Extended `src/engine/assembler.js`, `src/engine/cpu8051.js`, `src/data/constants.js`, and `src/data/snippets.js` (`toggleExternalP3Switch`, board switch handling, and `Trainer Kits` presets expanding the snippet library to 24 examples).

---

## [2026-12-08] VS Code Themes, Trace Scroll Fixes & Command Polish (`30910d3`)

### Added
- **Multi-Theme System (`src/components/ThemePicker.jsx`, `src/data/constants.js`)**
  - Added 8 themes persisted to `localStorage` (`8051_theme_id`): `Solarized Light`, `GitHub Light`, `Slate Dark`, `VS Code Dark+`, `One Dark Pro`, `Dracula`, `Monokai`, and `Tokyo Night`.

### Fixed & Changed
- **Execution Trace & Cross-Component UI Fixes (`src/components/TraceView.jsx`, `src/App.jsx`, `src/components/CodeEditor.jsx`, `src/components/SyntaxHighlighter.jsx`, `src/components/ErrorTerminal.jsx`, `src/components/GPIOView.jsx`, `src/components/LandingPage.jsx`, `src/components/RegisterView.jsx`, `src/components/SerialMonitor.jsx`, `src/components/SnippetModal.jsx`)**
  - Fixed Execution Trace bottom-scroll text overlap and header misalignment using sticky headers and aligned tabular row widths inside a constrained overflow container.
  - Updated syntax highlighting tokens and theme classes consistently across every panel and modal.
  - Refined 8051 instruction and assembler edge cases in `src/engine/assembler.js` and `src/engine/cpu8051.js`.

---

## [2026-12-08] UART Serial Monitor, Two-Pass Assembler & Modular CPU Engine (`e0384c7`)

### Added
- **Interactive UART Serial Monitor (`src/components/SerialMonitor.jsx`, `src/App.jsx`)**
  - Implemented both an inline Simulator UART widget and an expandable full-height **`Serial`** view with three sub-tabs: **Console** (decoded ASCII/control stream), **Log** (cycle, direction, mode, ASCII, HEX, BIN, and 9th-bit table with `.txt` export), and **UART / SCON** (clickable `SCON` bit toggles, live `TX/RX SBUF`, XTAL `11.0592 MHz` / `12 MHz` / `24 MHz`, `Accurate` vs `Fast` UART timing, and baud presets).
  - Added RX injection supporting ASCII strings and space-separated HEX bytes with selectable line endings (`No NL`, `LF`, `CR`, `CRLF`).
- **Modular 8051 Assembler & CPU Engine (`src/engine/assembler.js`, `src/engine/cpu8051.js`, `src/utils/helpers.js`)**
  - Extracted two-pass 8051 assembly, Intel HEX / listing output, separated Lower/Upper Internal RAM, SFRs, `MOVX` XRAM, `MOVC` ROM, Timers 0 & 1, prioritized interrupts, and UART Modes 0–3 (`TX`/`RX` state machines, Timer 1 baud calculation, `SMOD` doubling, and `SM2` filtering) into dedicated pure engine modules.
  - Added UART and microcontroller snippet examples in `src/data/snippets.js`, updated `src/data/constants.js` SFR/UART definitions, and refreshed `src/components/RegisterView.jsx`, `src/components/ResetDialog.jsx`, `src/components/SnippetModal.jsx`, `src/components/SyntaxHighlighter.jsx`, and `src/components/TraceView.jsx`.

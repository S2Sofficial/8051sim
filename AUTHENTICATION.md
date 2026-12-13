# Authentication (Clerk)

This project uses `@clerk/react` for optional **client-side authentication** in Vite + React.

> **Client-Side Access Gate Notice:** Authentication in this app is strictly a client-side UX/access gate for opening the **Trainer Kit** view—not backend security. There are no backend APIs, user databases, roles, billing tiers, or cloud/profile saves.

## Guest vs. Signed-In Access

- **Open to Guests (Up to 10 Code Runs per Device):**
  - **Simulator** (8051 assembly editor, assembler, registers, memory, and execution up to `10` runs per device via `localStorage`)
  - **Snippets** modal (`24` built-in examples with Load & Copy)
  - **Serial** monitor (UART TX/RX simulation and terminal output)
  - **Trace** view (step-by-step execution trace table)
  - **Hex** view (machine listing, Intel HEX, and formatted dump)
  - **Downloads & Exports** (`.asm`, `.hex`, and `.txt` downloads + copy)
  - **Embedded.sim** collapsible hardware portal preview (`Intel 8051` active; upcoming targets blurred as under development)
- **Requires Clerk Sign-In:**
  - **Unlimited Execution** after `10` free guest runs on a device (`GuestUpgradePrompt`)
  - **Trainer Kit** tab (`TrainerKitView`, gated via `<ProtectedFeature feature="Trainer Kit">`)

## Editor Code Persistence Across Sign-In / Sign-Out

- `src/utils/storage.js` saves assembly source code in `localStorage` (`8051sim_editor_code_v1`) and workspace/view session state in `sessionStorage`, preserving active editor code across Clerk sign-in, sign-out (`afterSignOutUrl="/"`), and page refreshes.

## Setup

1. Copy `.env.example` to `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
2. Set a valid Clerk publishable key from your Clerk Dashboard (`pk_test_...` or `pk_live_...`):
   ```env
   VITE_CLERK_PUBLISHABLE_KEY=pk_test_your_actual_publishable_key
   ```
3. Start or restart the Vite dev server so `import.meta.env.VITE_CLERK_PUBLISHABLE_KEY` reloads:
   ```bash
   npm run dev
   ```

## Missing or Invalid Configuration Behavior

`src/utils/clerkConfig.js` checks `VITE_CLERK_PUBLISHABLE_KEY` at startup and rejects empty values, the `.env.example` placeholder (`your_publishable_key_here`), or malformed keys that do not begin with `pk_test_` / `pk_live_`.

When Clerk is **not configured**:

1. `src/main.jsx` renders `<App />` without `<ClerkProvider>`, preventing `@clerk/react` startup or hook crashes.
2. The header auth control (`src/components/AuthUI.jsx`) renders a disabled **`Auth Off`** button with an explanatory tooltip instead of a broken login control.
3. Selecting **Trainer Kit** displays a **"Sign-In Not Configured for Trainer Kit"** notice explaining how to set `VITE_CLERK_PUBLISHABLE_KEY` in `.env.local`, plus a **Back to Simulator** action—guests do not bypass the Trainer Kit gate silently, while all guest features continue to work normally.

## Architecture & Key Files

- `src/utils/clerkConfig.js`: Validates `VITE_CLERK_PUBLISHABLE_KEY` (`isClerkConfigured`, `getClerkConfigIssue`) and exports `ClerkAuthContext` + `useSafeClerkAuth()` with safe guest defaults when Clerk is absent.
- `src/components/ClerkAuthStateProvider.jsx`: Mounted only inside `<ClerkProvider>` when configured; forwards Clerk's `useAuth()` (`isLoaded`, `isSignedIn`) into `ClerkAuthContext`.
- `src/main.jsx`: Conditionally wraps `<App />` with `<ClerkProvider>` and `<ClerkAuthStateProvider>` when `isClerkConfigured` is true.
- `src/components/AuthUI.jsx` & `src/components/AuthUI.css`: Header login/account UI (`Auth Off` when unconfigured; Clerk `SignInButton` and `UserButton` when configured).
- `src/components/ProtectedFeature.jsx` & `src/components/ProtectedFeature.css`: Exports `ProtectedFeature`, `AuthGuard`, and `PublicGuard` built on `useSafeClerkAuth()` so gating never crashes outside `<ClerkProvider>`.
- `src/App.jsx`: Displays a lock indicator on the `Trainer Kit` tab when unauthenticated, wraps `<TrainerKitView />` in `<ProtectedFeature>`, and ensures full-screen trainer expansion / trainer run controls only activate when signed in.

## Troubleshooting

1. **Header shows disabled `Auth Off` button and Trainer Kit shows "Sign-In Not Configured":**
   - Confirm `.env.local` exists in the project root with a real `VITE_CLERK_PUBLISHABLE_KEY=pk_test_...` (not `your_publishable_key_here`), then restart `npm run dev`.
2. **Clerk sign-in modal fails to load or errors on redirect:**
   - Verify your local dev URL (e.g., `http://localhost:5173`) or deployed origin is permitted in the Clerk Dashboard.
3. **Need to test guest mode locally:**
   - Sign out via Clerk's user profile button in the header, or omit `VITE_CLERK_PUBLISHABLE_KEY` from `.env.local`. Simulator, Snippets, Serial, Trace, HEX, and downloads remain usable without signing in.

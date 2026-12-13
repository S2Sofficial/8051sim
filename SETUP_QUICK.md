# Quick Local Setup

Use this guide to run the 8051 simulator locally. Everything—including the Simulator, Serial Monitor, Trace, HEX output, Trainer Kits, and local user profiles/saved codes—runs in your browser with no external auth service required.

## Prerequisites

- Node.js 18+ and npm

## Setup Steps

```bash
npm install
npm run dev
```

Open the local URL printed by Vite (typically `http://localhost:5173`).

## Available Commands

- `npm run dev`: start Vite dev server
- `npm run build`: build production bundle into `dist/`
- `npm run preview`: preview production bundle
- `npm run lint`: run ESLint checks

## Local Persistence

- **Save button**: saves your active code snippet to browser `localStorage` under your selected local profile name.
- **Export button**: downloads `.asm` source directly (single or multiple from your user code history).
- **Right-corner avatar**: opens your local profile settings (custom name + PFP upload) and saved code history.

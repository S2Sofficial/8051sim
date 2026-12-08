# 8051.sim

Browser-based Intel MCS-51 (8051) microcontroller simulator, assembler, UART serial monitor, and interactive hardware trainer kit built with React and Vite.

<!-- Hero Screenshot: replace the URL or point to docs/screenshots/simulator.png when ready -->
<a href="https://8051sim.vercel.app/"><img width="1611" height="1011" alt="8051.sim Simulator Overview" src="https://github.com/user-attachments/assets/0e973622-9172-4b6b-ba34-9d4944d91d4e" />
</a>

Live demo: https://8051sim.vercel.app/

## What It Does

- **Full MCS-51 CPU & Two-Pass Assembler**
  - Executes all 111+ 8051 instruction variants across data transfer, arithmetic (`ADD`, `ADDC`, `SUBB`, `MUL`, `DIV`, `DA`), logic/bit operations, rotates, branches (`CJNE`, `DJNZ`, `JB`/`JNB`/`JBC`, `JMP @A+DPTR`), and subroutine/interrupt calls (`ACALL`, `LCALL`, `RET`, `RETI`).
  - Supports `ORG`, `EQU`, `SET`, `BIT`, `DATA`, `DB`, `DW`, `DS`, `END`, `0x` / `H` hex, `0b` / `B` binary, character literals (`'A'`, `'\r'`, `'\n'`), `$` PC references, and `:` multi-statement lines.
  - Models separated Lower/Upper Internal RAM (`00H–FFH`), Special Function Registers (`80H–FFH`), external data memory (`MOVX` XRAM), code memory (`MOVC`), Timers 0 & 1 (Modes 0–3), and prioritized interrupts (`INT0`, `T0`, `INT1`, `T1`, `SER`).
- **Interactive Serial Monitor (UART)**
  - Simulates 8051 UART Modes 0, 1, 2, and 3 with separate TX/RX `SBUF` registers, `PCON.SMOD` baud doubling, `SM2` 9-bit filtering, `REN` gating, and Timer 1 overflow baud generation.
  - Includes both an inline Simulator panel and a dedicated full-height **`Serial`** tab with **Console** (decoded stream + inline control tags), **Log** (cycle/ASCII/HEX/BIN/9th-bit packet table), and **UART / SCON** (interactive `SCON` bit toggles, `TX/RX SBUF`, XTAL selector for `11.0592 MHz` / `12 MHz` / `24 MHz`, `Accurate` vs `Fast` UART clock, and baud presets).
  - Supports sending multi-character ASCII strings or space-separated HEX bytes into the 8051 RX queue with selectable line endings (`No NL`, `LF`, `CR`, `CRLF`) and `.txt` log export.
- **Hardware Trainer Kits (`ST8051-01` & `AT89S51`)**
  - **`ST8051-01` Trainer Kit**: Interactive PCB with 6-digit 7-segment display, 30-key hex/function monitor keypad (`0–F`, `EXAMINE`, `EXNEXT`, `INCR`, `DECR`, `STORE`, `FETCH`, `RUN`, `PULL`, `CLEAR`), raw ROM opcode entry & peek window, RS232 indicator, `+5V` power switch, and hover component inspector.
  - **`AT89S51` Development Board**: Interactive PCB with 8 Output LEDs (`P1`), 8 active-low tactile switches (`SW1–SW8` on `P3`), 2-digit multiplex 7-segment display (`P0` / `P2.0–P2.1`) with brightness trimpot, `L293D` dual motor direction indicators (`P2.4–P2.7`), Web Audio piezo buzzer (`P2.3` with mute toggle), `RESET` button, and Bluetooth UART indicator.
  - Works in **Split View** (live alongside the Code Editor on the shared CPU core) or **Full-Width PCB Mode**.
- **Debugging, HEX Output & Themes**
  - Live Registers (`A`, `B`, `SP`, `PC`, `DPTR`, `PSW` bank/flags, `R0–R7`), clickable GPIO (`P0–P3`), paged Internal RAM (`00-7F` / `80-FF`), sticky-aligned Execution Trace, Error Terminal, and real machine-code Listing + Intel `.hex` copy/download.
  - Built-in Code Snippets modal (`24` examples across `7` categories, including `Serial & UART` and `Trainer Kits`) with one-click **Load** and **Copy**.
  - **8 Color Themes** via the header Theme Picker: `Solarized Light`, `GitHub Light`, `Slate Dark`, `VS Code Dark+`, `One Dark Pro`, `Dracula`, `Monokai`, and `Tokyo Night`.

## Screenshots

> Add updated screenshots under `docs/screenshots/` and replace or uncomment the image links below.

### Simulator & VS Code Themes
<!-- Add screenshot: docs/screenshots/simulator-vscode-dark.png -->
_Screenshot placeholder — Simulator view with `VS Code Dark+` theme, Registers, Serial Monitor, GPIO, and Internal RAM (`docs/screenshots/simulator-vscode-dark.png`)._

### Serial Monitor (UART Console & SCON Inspector)
<!-- Add screenshot: docs/screenshots/serial-monitor.png -->
_Screenshot placeholder — Dedicated `Serial` view showing decoded TX/RX stream, `SCON` bit toggles, `TX/RX SBUF`, and baud rate presets (`docs/screenshots/serial-monitor.png`)._

### Hardware Trainer Kits (`ST8051-01` & `AT89S51`)
<!-- Add screenshot: docs/screenshots/trainer-st8051.png -->
_Screenshot placeholder — `ST8051-01` Trainer Kit PCB with 6-digit 7-segment display and 30-key hex keypad (`docs/screenshots/trainer-st8051.png`)._

<!-- Add screenshot: docs/screenshots/trainer-at89s51.png -->
_Screenshot placeholder — `AT89S51` Development Board with 8 LEDs, tactile switches, 7-segment display, L293D motor indicators, and buzzer (`docs/screenshots/trainer-at89s51.png`)._

## Quick Start

```bash
git clone https://github.com/S2Sofficial/8051sim.git
cd 8051sim
npm install
npm run dev
```

Available npm scripts:

- `npm run dev`: start the Vite development server
- `npm run build`: build the production bundle into `dist/`
- `npm run preview`: preview the production build locally
- `npm run lint`: run ESLint across `src/`

## Project Structure

- `src/engine/assembler.js`: two-pass 8051 assembler, Intel HEX generator, and ROM opcode decoder
- `src/engine/cpu8051.js`: pure MCS-51 CPU execution core, timers, interrupts, and UART engine
- `src/components/SerialMonitor.jsx`: UART Serial Monitor UI (Console, Packet Log, SCON/Baud inspector)
- `src/components/trainer/`: `TrainerBoards.jsx` (SVG PCBs) and `TrainerKitView.jsx` (keypad, switches, audio buzzer, inspector)
- `src/components/ThemePicker.jsx`: VS Code-inspired theme selector (`THEMES` in `src/data/constants.js`)
- `src/data/snippets.js`: categorized 8051 assembly examples and Trainer Kit presets

## Documentation

All maintained docs are listed below.

- [SETUP_QUICK.md](SETUP_QUICK.md): local setup and run commands
- [AUTHENTICATION.md](AUTHENTICATION.md): Clerk auth integration and troubleshooting
- [QUICK_REFERENCE.md](QUICK_REFERENCE.md): frequently used commands and file map
- [TEST_PROGRAMS.md](TEST_PROGRAMS.md): assembly test programs for simulator validation
- [CONTRIBUTING.md](CONTRIBUTING.md): contribution process and coding expectations

## Roadmap

- Add automated unit and UI test suites to `package.json`
- Add interactive watchpoints and breakpoints in the editor
- Continue timer/interrupt edge-case and peripheral expansions (I2C/SPI/LCD modules)

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

MIT

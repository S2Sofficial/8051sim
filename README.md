# 8051.sim

Browser-based Intel MCS-51 (8051) microcontroller simulator, assembler, UART serial monitor, and interactive hardware trainer kit that runs locally.

<!-- Hero Screenshot: replace the URL or point to docs/screenshots/simulator.png when ready -->
<a href="https://8051sim.vercel.app/"><img width="1611" height="1011" alt="8051.sim Simulator Overview" src="https://github.com/user-attachments/assets/9305b908-29ac-43bc-a636-ee83d93ae27f" />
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


### Simulator Themes
<table>
  <tr>
    <td align="center">
      <img alt="DraculaTheme" src="https://github.com/user-attachments/assets/ea992cd1-9c76-4fbf-9ca8-4869992af70a" width="200">
      <br><b>Dracula Theme</b>
    </td>
    <td align="center">
      <img alt="VSCodeDarkTheme" src="https://github.com/user-attachments/assets/e6a3022a-1216-4117-b745-d24c0bcf1fee" width="200">
      <br><b>VS Code Dark Theme</b>
    </td>
  </tr>
  <tr>
    <td align="center">
      <img alt="TokyoNightTheme" src="https://github.com/user-attachments/assets/0c05b5d4-f0e7-44b9-971b-3522ccdc7198" width="200">
      <br><b>Tokyo Night Theme</b>
    </td>
    <td align="center">
      <img alt="StaleDarkTheme" src="https://github.com/user-attachments/assets/756e68be-42f2-4aef-ac95-43f93d97f6b5" width="200">
      <br><b>Stale Dark Theme</b>
    </td>
  </tr>
  <tr>
    <td align="center">
      <img alt="OneDarkProTheme" src="https://github.com/user-attachments/assets/2a4624b2-7ee8-4de1-870c-5816f9208d88" width="200">
      <br><b>One Dark Pro Theme</b>
    </td>
    <td align="center">
      <img alt="MonokaiTheme" src="https://github.com/user-attachments/assets/3b761a13-ff6e-4739-87ed-0c8de12f57d5" width="200">
      <br><b>Monokai Theme</b>
    </td>
  </tr>
  <tr>
    <td align="center">
      <img alt="HOME" src="https://github.com/user-attachments/assets/b27e3c47-3237-4718-9dca-c22a20c8a3e8" width="200">
      <br><b>Solarised Light</b>
    </td>
    <td align="center">
      <img alt="GithubLightTheme" src="https://github.com/user-attachments/assets/45d6666a-17d4-422a-bc96-7f9f9ef20f79" width="200">
      <br><b>GitHub Light Theme</b>
    </td>
  </tr>
</table>

### Serial Monitor (UART Console & SCON Inspector)
<img width="3840" height="2160" alt="Serial" src="https://github.com/user-attachments/assets/7b884ae8-e002-4abd-9f6c-ddad06dbd2ec" />

Dedicated `Serial` view showing decoded TX/RX stream, `SCON` bit toggles, `TX/RX SBUF`, and baud rate presets (`docs/screenshots/serial-monitor.png`).

### Hardware Trainer Kits (`ST8051-01` & `AT89S51`)
<img width="1396" height="933" alt="ST8051-01" src="https://github.com/user-attachments/assets/6a387484-5c78-407a-b3b8-69a0f9d7b210" />
<img width="1345" height="901" alt="AT89S51" src="https://github.com/user-attachments/assets/5fb9d937-80c9-4b93-95d5-53c01a53f23b" />

### Code Error 
<img width="1634" height="804" alt="error" src="https://github.com/user-attachments/assets/68aa3d15-e2e3-45ce-b82d-006527bd3cc8" />

### Code Snippet section
<img width="3840" height="2160" alt="CodeSnippets" src="https://github.com/user-attachments/assets/ed54d4e6-e9bf-4549-b6d7-5ccb906b66dc" />
Updated the code snippets section to directly load asm in the editor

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
- `src/components/UserProfileMenu.jsx` & `src/components/SaveCodeModal.jsx`: local user profiles, custom PFP upload, saved code history, reuse, delete, and `.asm` export
- `src/utils/storage.js`: browser persistence for local profiles, saved code history, active workspace, and drafts
- `src/data/snippets.js`: categorized 8051 assembly examples and Trainer Kit presets

## Documentation

All maintained docs are listed below.

- [SETUP_QUICK.md](SETUP_QUICK.md): local setup and run commands
- [QUICK_REFERENCE.md](QUICK_REFERENCE.md): frequently used commands and file map
- [TEST_PROGRAMS.md](TEST_PROGRAMS.md): assembly test programs for simulator validation
- [CONTRIBUTING.md](CONTRIBUTING.md): contribution process and coding expectations

## Roadmap

- Add C language support
- Expand multi-board bare-metal support inside the `Embedded.sim` portal
- Add automated unit and UI test suites to `package.json`
- Add interactive watchpoints and breakpoints in the editor
- Continue timer/interrupt edge-case and peripheral expansions (I2C/SPI/LCD modules)

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

MIT

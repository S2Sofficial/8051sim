import React, { useState } from 'react';
import {
  Cpu,
  CircuitBoard,
  PanelLeftClose,
  CheckCircle2,
  Wrench,
  Sparkles,
  ChevronRight,
} from 'lucide-react';

const PORTAL_BOARDS = [
  {
    id: '8051',
    name: 'Intel 8051 (MCS-51)',
    vendor: 'Intel / Atmel AT89S51 / ST8051-01',
    arch: '8-bit Harvard MCU • 11.0592 MHz',
    peripherals: ['Assembly & HEX', 'UART Serial', 'GPIO & Timers', 'Trainer Kits'],
    status: 'active',
  },
  {
    id: 'ti-launchpad',
    name: 'TI LaunchPad Series',
    vendor: 'Texas Instruments (TM4C123G / MSP430 / MSPM0)',
    arch: 'ARM Cortex-M4F & 16-bit RISC',
    peripherals: ['Bare-Metal C', 'Register View', 'eUSCI / PWM'],
    status: 'upcoming',
  },
  {
    id: 'nxp-frdm-mcx',
    name: 'NXP FRDM MCX Series',
    vendor: 'NXP Semiconductors (FRDM-MCXN947 / MCXA153)',
    arch: 'ARM Cortex-M33 • Dual-Core NPU',
    peripherals: ['CMSIS Bare-Metal', 'LPUART / I3C', 'FlexPWM'],
    status: 'upcoming',
  },
  {
    id: 'stm32',
    name: 'STM32 Boards',
    vendor: 'STMicroelectronics (Nucleo-F4 / Discovery-H7)',
    arch: 'ARM Cortex-M4 / M7',
    peripherals: ['LL / Register Map', 'DMA / TIMx', 'SPI / USART'],
    status: 'upcoming',
  },
];

export default function EmbeddedPortalSidebar({
  isOpen,
  onClose,
  theme,
  isDarkMode,
  onSelect8051,
}) {
  const [previewNotice, setPreviewNotice] = useState(null);

  if (!isOpen) return null;

  return (
    <>
      <div
        className={`fixed inset-0 z-30 lg:hidden ${theme.modalOverlay}`}
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        className={`fixed inset-y-0 left-0 z-40 w-72 sm:w-80 lg:static lg:z-auto shrink-0 border-r ${theme.border} ${theme.header} flex flex-col shadow-xl lg:shadow-none overflow-hidden`}
        aria-label="Embedded.sim Hardware Board Portal"
      >
        <div className={`p-3.5 border-b ${theme.border} ${theme.card} flex items-start justify-between gap-2`}>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded bg-[#2aa198] text-white flex items-center justify-center shrink-0">
                <CircuitBoard className="w-3.5 h-3.5" />
              </div>
              <span className={`font-mono font-bold text-sm tracking-tight ${theme.highlightText || theme.text}`}>
                Embedded<span className={theme.accent}>.sim</span>
              </span>
              <span
                className={`px-1.5 py-0.5 rounded text-[9px] font-mono font-bold uppercase tracking-wider border ${theme.border} ${theme.statusWarn}`}
              >
                Portal
              </span>
            </div>
            <p className={`text-[11px] mt-1 ${theme.textMuted}`}>
              Bare-metal multi-board workbench switcher
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className={`p-1.5 rounded border ${theme.border} ${theme.button} ${theme.textMuted} cursor-pointer shrink-0`}
            title="Collapse Embedded.sim sidebar"
            aria-label="Collapse Embedded.sim sidebar"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-2.5">
          <div className="flex items-center justify-between px-1">
            <span className={`text-[10px] font-bold uppercase tracking-wider ${theme.textMuted}`}>
              Hardware Target Boards
            </span>
            <span className={`text-[10px] font-mono ${theme.textMuted}`}>1 Active • 3 Dev</span>
          </div>

          {PORTAL_BOARDS.map((board) => {
            const isActive = board.status === 'active';

            if (isActive) {
              return (
                <button
                  key={board.id}
                  type="button"
                  onClick={() => {
                    setPreviewNotice(null);
                    onSelect8051?.();
                  }}
                  className={`w-full text-left rounded-xl p-3 border-2 transition-all cursor-pointer ${theme.card} ${
                    isDarkMode ? 'border-emerald-500/60 shadow-sm' : 'border-emerald-600/50 shadow-sm'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-7 h-7 rounded-lg bg-[#cb4b16] text-white flex items-center justify-center shrink-0">
                        <Cpu className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className={`text-xs font-bold truncate ${theme.highlightText || theme.text}`}>
                          {board.name}
                        </div>
                        <div className={`text-[10px] truncate ${theme.textMuted}`}>{board.vendor}</div>
                      </div>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-bold uppercase shrink-0 ${theme.statusSuccess}`}
                    >
                      <CheckCircle2 className="w-2.5 h-2.5" />
                      Active
                    </span>
                  </div>

                  <div className={`mt-2 text-[10px] font-mono ${theme.textMuted}`}>{board.arch}</div>

                  <div className="mt-2 flex flex-wrap gap-1">
                    {board.peripherals.map((tag) => (
                      <span
                        key={tag}
                        className={`px-1.5 py-0.5 rounded text-[9px] font-mono border ${theme.border} ${theme.header} ${theme.textMuted}`}
                      >
                        {tag}
                      </span>
                    ))}
                  </div>

                  <div className={`mt-2.5 pt-2 border-t ${theme.border} flex items-center justify-between text-[10px] font-bold ${theme.accent}`}>
                    <span>Running in current workspace</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </div>
                </button>
              );
            }

            return (
              <div
                key={board.id}
                role="button"
                tabIndex={0}
                onClick={() => setPreviewNotice(board.name)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setPreviewNotice(board.name);
                  }
                }}
                className={`relative rounded-xl border ${theme.border} ${theme.card} p-3 overflow-hidden cursor-not-allowed group`}
                aria-disabled="true"
                title={`${board.name} — Under Development`}
              >
                <div className="blur-[2.5px] opacity-55 select-none pointer-events-none">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className={`w-7 h-7 rounded-lg border ${theme.border} ${theme.header} flex items-center justify-center shrink-0`}>
                        <CircuitBoard className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className={`text-xs font-bold truncate ${theme.text}`}>{board.name}</div>
                        <div className={`text-[10px] truncate ${theme.textMuted}`}>{board.vendor}</div>
                      </div>
                    </div>
                  </div>
                  <div className={`mt-2 text-[10px] font-mono ${theme.textMuted}`}>{board.arch}</div>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {board.peripherals.map((tag) => (
                      <span
                        key={tag}
                        className={`px-1.5 py-0.5 rounded text-[9px] font-mono border ${theme.border} ${theme.header} ${theme.textMuted}`}
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="absolute inset-0 flex flex-col items-center justify-center p-2 text-center pointer-events-none">
                  <div
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border ${theme.border} ${theme.card} shadow-md text-[10px] font-bold uppercase tracking-wider ${theme.highlightText || theme.text}`}
                  >
                    <Wrench className={`w-3 h-3 ${theme.accent}`} />
                    <span>Under Development</span>
                  </div>
                  <span className={`mt-1 text-[10px] font-medium px-2 py-0.5 rounded ${theme.header} ${theme.textMuted} shadow-xs`}>
                    Coming soon to Embedded.sim
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <div className={`p-3 border-t ${theme.border} ${theme.card} space-y-1.5`}>
          {previewNotice ? (
            <div className={`text-[11px] rounded-lg px-2.5 py-2 border ${theme.border} ${theme.statusWarn}`}>
              <span className="font-bold">{previewNotice}</span> is under development and will unlock in a future Embedded.sim release.
            </div>
          ) : (
            <div className={`flex items-center gap-1.5 text-[11px] ${theme.textMuted}`}>
              <Sparkles className={`w-3.5 h-3.5 shrink-0 ${theme.accent}`} />
              <span>Preview portal for upcoming bare-metal MCUs.</span>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}

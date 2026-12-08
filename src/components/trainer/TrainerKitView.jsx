import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  CircuitBoard,
  Zap,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  Info,
  Cpu,
} from 'lucide-react';
import { SFR_MAP, HEX_TO_7SEG } from '../../data/constants';
import { TRAINER_KIT_PRESETS } from '../../data/snippets';
import { ST8051Board, AT89S51Board } from './TrainerBoards';

const toHex = (val, digits = 2) =>
  ((val >>> 0) & ((1 << (digits * 4)) - 1))
    .toString(16)
    .toUpperCase()
    .padStart(digits, '0');

export default function TrainerKitView({
  cpu,
  program,
  isRunning,
  powered,
  onTogglePower,
  selectedKit,
  onSelectKit,
  expanded,
  onToggleExpand,
  onReset,
  onStep,
  onJumpToAddress,
  onRunFromAddress,
  onWriteRomByte,
  onToggleSwitch,
  onLoadPreset,
  serialLog,
  theme,
}) {
  const [muted, setMuted] = useState(false);
  const [monitorMode, setMonitorMode] = useState('RUN'); // 'ADDR' | 'DATA' | 'RUN' | 'REG'
  const [monAddr, setMonAddr] = useState(() => program?.entryPc ?? 0x2000);
  const [activeKey, setActiveKey] = useState(null);
  const [lcdBrightness, setLcdBrightness] = useState(100);
  const [showMemPeek, setShowMemPeek] = useState(false);
  const [boardMessage, setBoardMessage] = useState('Synced with 8051.sim CPU — click Run/Step or operate board controls.');
  const [inspected, setInspected] = useState({
    title: 'ST8051-01 8051 Microcontroller Kit',
    detail: 'Hover over any IC, header, display, or switch to inspect its part number and role.',
  });

  const audioCtxRef = useRef(null);
  const oscRef = useRef(null);

  const p0 = cpu.SFR[SFR_MAP.P0] ?? 0;
  const p1 = cpu.SFR[SFR_MAP.P1] ?? 0;
  const p2 = cpu.SFR[SFR_MAP.P2] ?? 0;
  const switches = cpu.externalPins?.P3 ?? 0xFF;
  const p3Pins = (cpu.SFR[SFR_MAP.P3] ?? 0xFF) & switches;
  const rs232Active = Boolean(cpu.serial?.tx?.active) || (serialLog.length > 0 && isRunning);

  // Web Audio Piezo Buzzer Synthesis (AT89S51 P2.3)
  const buzzerActive = selectedKit === 'at89s51' && powered && isRunning && (p2 & 0x08) !== 0 && !muted;
  useEffect(() => {
    if (buzzerActive) {
      try {
        if (!audioCtxRef.current) {
          const Ctx = window.AudioContext || window.webkitAudioContext;
          if (Ctx) audioCtxRef.current = new Ctx();
        }
        const ctx = audioCtxRef.current;
        if (ctx && !oscRef.current) {
          if (ctx.state === 'suspended') ctx.resume();
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = 'square';
          osc.frequency.value = 2200;
          gain.gain.value = 0.04;
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start();
          oscRef.current = osc;
        }
      } catch {
        // Ignore browser autoplay restrictions
      }
    } else if (oscRef.current) {
      try {
        oscRef.current.stop();
        oscRef.current.disconnect();
      } catch {
        // Ignore cleanup errors
      }
      oscRef.current = null;
    }

    return () => {
      if (oscRef.current) {
        try {
          oscRef.current.stop();
          oscRef.current.disconnect();
        } catch {
          // Ignore
        }
        oscRef.current = null;
      }
    };
  }, [buzzerActive]);

  const handleSwitchKit = (kitId) => {
    onSelectKit(kitId);
    setInspected({
      title: kitId === 'st8051' ? 'ST8051-01 8051 Microcontroller Kit' : 'AT89S51 Development Board',
      detail: 'Hover over any IC, header, display, or switch to inspect its part number and role.',
    });
    setBoardMessage(
      kitId === 'st8051'
        ? 'ST8051-01 ready — use keypad monitor or load a preset to begin.'
        : 'AT89S51 ready — toggle SW1–SW8 (P3) or load a preset to drive LEDs, 7-seg, buzzer & L293D.'
    );
  };

  const handleKeypadPress = (key) => {
    if (!powered) {
      setBoardMessage('Board power is OFF. Flip +5V ON/OFF switch to power the trainer.');
      return;
    }
    setActiveKey(key);
    setTimeout(() => setActiveKey(null), 140);

    if (/^[0-9A-F]$/.test(key)) {
      const nib = parseInt(key, 16);
      if (monitorMode === 'DATA') {
        const cur = program.rom[monAddr & 0xFFFF] || 0;
        const nextVal = ((cur << 4) | nib) & 0xFF;
        onWriteRomByte(monAddr & 0xFFFF, nextVal);
        setBoardMessage(`Wrote ${toHex(nextVal, 2)}H at ${toHex(monAddr, 4)}H (press EXNEXT or STORE).`);
      } else {
        setMonitorMode('ADDR');
        setMonAddr((prev) => ((prev << 4) | nib) & 0xFFFF);
      }
      return;
    }

    switch (key) {
      case 'EXAMINE':
      case 'EXMR':
        setMonitorMode('DATA');
        setBoardMessage(`Examining ${toHex(monAddr, 4)}H = ${toHex(program.rom[monAddr & 0xFFFF] || 0, 2)}H. Press 0–F to edit.`);
        break;
      case 'EXNEXT':
      case 'INCR':
      case 'DUMPNEXT': {
        const nextAddr = (monAddr + 1) & 0xFFFF;
        setMonAddr(nextAddr);
        setMonitorMode('DATA');
        setBoardMessage(`Advanced to ${toHex(nextAddr, 4)}H = ${toHex(program.rom[nextAddr] || 0, 2)}H.`);
        break;
      }
      case 'DECR':
      case 'DUMPPRE': {
        const prevAddr = (monAddr - 1 + 0x10000) & 0xFFFF;
        setMonAddr(prevAddr);
        setMonitorMode('DATA');
        setBoardMessage(`Moved to ${toHex(prevAddr, 4)}H = ${toHex(program.rom[prevAddr] || 0, 2)}H.`);
        break;
      }
      case 'STORE':
        setMonitorMode('ADDR');
        setBoardMessage(`Stored ${toHex(program.rom[monAddr & 0xFFFF] || 0, 2)}H at ${toHex(monAddr, 4)}H.`);
        break;
      case 'FETCH':
        setMonitorMode('REG');
        setBoardMessage(`Fetched ACC = ${toHex(cpu.A, 2)}H, PC = ${toHex(cpu.PC, 4)}H.`);
        break;
      case 'RUN':
        setMonitorMode('RUN');
        onRunFromAddress(monAddr);
        setBoardMessage(`Executing from ${toHex(monAddr, 4)}H...`);
        break;
      case 'PULL':
        setMonitorMode('RUN');
        onStep();
        setBoardMessage(`Single-stepped at PC = ${toHex(cpu.PC, 4)}H.`);
        break;
      case 'CLEAR':
        setMonAddr(0x2000);
        setMonitorMode('ADDR');
        onJumpToAddress(0x2000);
        setBoardMessage('Cleared monitor & set PC = 2000H.');
        break;
      case 'SHIFT':
      case 'DISBR':
        setMonitorMode('ADDR');
        setBoardMessage(`Monitor ready — Address ${toHex(monAddr, 4)}H.`);
        break;
      default:
        break;
    }
  };

  // Effective display mode: if CPU is actively running, show live PC and Port 1
  const effectiveDisplayMode = isRunning ? 'RUN' : monitorMode;
  const stDisplayDigits = useMemo(() => {
    const addrVal = effectiveDisplayMode === 'RUN' ? cpu.PC : monAddr;
    const dataVal =
      effectiveDisplayMode === 'RUN'
        ? p1
        : effectiveDisplayMode === 'REG'
          ? cpu.A
          : program.rom[monAddr & 0xFFFF] || 0;

    const aStr = toHex(addrVal, 4);
    const dStr = toHex(dataVal, 2);
    return [
      { mask: HEX_TO_7SEG[parseInt(aStr[0], 16)], dp: false },
      { mask: HEX_TO_7SEG[parseInt(aStr[1], 16)], dp: false },
      { mask: HEX_TO_7SEG[parseInt(aStr[2], 16)], dp: false },
      { mask: HEX_TO_7SEG[parseInt(aStr[3], 16)], dp: effectiveDisplayMode === 'ADDR' },
      { mask: HEX_TO_7SEG[parseInt(dStr[0], 16)], dp: false },
      { mask: HEX_TO_7SEG[parseInt(dStr[1], 16)], dp: effectiveDisplayMode === 'DATA' },
    ];
  }, [effectiveDisplayMode, cpu.PC, cpu.A, monAddr, p1, program.rom]);

  const presets = TRAINER_KIT_PRESETS[selectedKit] || [];

  return (
    <div className={`${theme.card} rounded-lg shadow p-3 border ${theme.border} flex-1 min-h-[420px] lg:min-h-0 flex flex-col overflow-hidden gap-2.5`}>
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 flex-wrap">
          <div className={`text-xs font-bold ${theme.panelHeader} flex items-center gap-1.5`}>
            <CircuitBoard className="w-4 h-4" /> HARDWARE TRAINER
          </div>

          <div className={`inline-flex rounded-md border ${theme.border} overflow-hidden text-[11px] font-bold`}>
            <button
              type="button"
              onClick={() => handleSwitchKit('st8051')}
              className={`px-2.5 py-1 transition-colors ${
                selectedKit === 'st8051' ? theme.select : `${theme.header} ${theme.textMuted} ${theme.button}`
              }`}
            >
              ST8051-01 Kit
            </button>
            <button
              type="button"
              onClick={() => handleSwitchKit('at89s51')}
              className={`px-2.5 py-1 transition-colors ${
                selectedKit === 'at89s51' ? theme.select : `${theme.header} ${theme.textMuted} ${theme.button}`
              }`}
            >
              AT89S51 Board
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <select
            aria-label="Load Kit Sample"
            defaultValue=""
            onChange={(e) => {
              const found = presets.find((p) => p.id === e.target.value);
              if (found) {
                onLoadPreset(found.code);
                setMonitorMode('RUN');
                setBoardMessage(`Loaded "${found.title}" into editor. Press Run or Step!`);
              }
              e.target.value = '';
            }}
            className={`rounded px-2 py-1 text-[10px] font-bold border ${theme.border} ${theme.header} ${theme.text} outline-none`}
            title="Load a kit-specific sample assembly program"
          >
            <option value="" disabled>Load Kit Sample...</option>
            {presets.map((p) => (
              <option key={p.id} value={p.id}>{p.title}</option>
            ))}
          </select>

          <button
            type="button"
            onClick={onTogglePower}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[10px] font-bold border transition-colors ${
              powered
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-500'
                : `${theme.header} ${theme.border} ${theme.textMuted}`
            }`}
            title="Toggle +5V board power"
          >
            <Zap className="w-3 h-3" />
            {powered ? '+5V ON' : 'OFF'}
          </button>

          {selectedKit === 'at89s51' && (
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              className={`p-1 rounded border ${theme.border} ${theme.button} ${theme.textMuted}`}
              title={muted ? 'Unmute piezo buzzer' : 'Mute piezo buzzer'}
            >
              {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5 text-emerald-500" />}
            </button>
          )}

          {selectedKit === 'st8051' && (
            <button
              type="button"
              onClick={() => setShowMemPeek((v) => !v)}
              className={`px-2 py-1 rounded text-[10px] font-mono font-bold border ${theme.border} ${
                showMemPeek ? theme.select : `${theme.header} ${theme.textMuted} ${theme.button}`
              }`}
              title="Toggle Code Memory Keypad Window"
            >
              ROM {toHex(monAddr, 4)}H
            </button>
          )}

          <button
            type="button"
            onClick={onToggleExpand}
            className={`p-1 rounded border ${theme.border} ${theme.button} ${theme.textMuted}`}
            title={expanded ? 'Split view with Code Editor' : 'Expand Trainer Kit full width'}
          >
            {expanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Interactive PCB Stage */}
      <div className={`flex-1 min-h-0 rounded-lg border ${theme.border} ${theme.consoleBg || 'bg-[#0d1117]'} p-2 flex items-center justify-center overflow-auto`}>
        <div className={expanded ? 'w-full max-w-[980px] mx-auto' : 'w-full max-w-[780px] mx-auto'}>
          {selectedKit === 'st8051' ? (
            <ST8051Board
              powered={powered}
              onTogglePower={onTogglePower}
              displayDigits={stDisplayDigits}
              activeKey={activeKey}
              onKeyPress={handleKeypadPress}
              onInspect={setInspected}
              rs232Active={rs232Active}
            />
          ) : (
            <AT89S51Board
              powered={powered}
              onTogglePower={onTogglePower}
              onReset={onReset}
              p0={p0}
              p1={p1}
              p2={p2}
              switches={switches}
              onToggleSwitch={onToggleSwitch}
              lcdBrightness={lcdBrightness}
              onChangeBrightness={setLcdBrightness}
              onInspect={setInspected}
              btActive={rs232Active}
            />
          )}
        </div>
      </div>

      {/* Collapsible ST8051-01 Keypad Memory Peek */}
      {selectedKit === 'st8051' && showMemPeek && (
        <div className={`rounded border ${theme.border} ${theme.header} p-2 text-[10px] font-mono shrink-0`}>
          <div className="flex items-center justify-between mb-1">
            <span className={theme.textMuted}>
              Monitor ROM Window ({toHex(monAddr & 0xFFF0, 4)}H) • Mode: <strong className={theme.accent}>{effectiveDisplayMode}</strong>
            </span>
            <span className={theme.accent}>Cursor: {toHex(monAddr, 4)}H</span>
          </div>
          <div className="grid grid-cols-8 sm:grid-cols-16 gap-1">
            {Array.from({ length: 16 }, (_, idx) => {
              const a = ((monAddr & 0xFFF0) + idx) & 0xFFFF;
              const active = a === monAddr;
              return (
                <button
                  key={a}
                  type="button"
                  onClick={() => {
                    setMonAddr(a);
                    setMonitorMode('DATA');
                  }}
                  className={`py-0.5 rounded text-center border ${theme.border} ${
                    active ? theme.select + ' font-bold' : `${theme.card} ${theme.text}`
                  }`}
                >
                  {toHex(program.rom[a] || 0, 2)}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Component Inspector & Live Hardware Telemetry Strip */}
      <div className={`rounded border ${theme.border} ${theme.header} px-3 py-2 flex flex-col gap-1.5 text-[11px] shrink-0`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
          <div className="flex items-start gap-2 min-w-0">
            <Info className={`w-3.5 h-3.5 ${theme.accent} shrink-0 mt-0.5`} />
            <div className="min-w-0">
              <span className={`font-bold ${theme.text}`}>{inspected.title}: </span>
              <span className={theme.textMuted}>{inspected.detail}</span>
            </div>
          </div>
          <div className={`font-mono text-[10px] ${theme.accent} shrink-0 flex items-center gap-1.5`}>
            <Cpu className="w-3 h-3" />
            <span>PC:{toHex(cpu.PC, 4)}H | {cpu.lastInstruction || 'READY'}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono border-t border-current/10 pt-1">
          <span className={theme.textMuted}>{boardMessage}</span>
          <div className="flex items-center gap-2 shrink-0">
            <span>P0:{toHex(p0)}</span>
            <span>P1:{toHex(p1)}</span>
            <span>P2:{toHex(p2)}</span>
            <span>P3:{toHex(p3Pins)}</span>
            {selectedKit === 'at89s51' && (
              <span className={buzzerActive ? 'text-amber-500 font-bold' : theme.textMuted}>
                BUZ:{buzzerActive ? 'ON' : 'OFF'}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Terminal,
  Send,
  Trash2,
  Copy,
  Check,
  Maximize2,
  Minimize2,
  Download,
  AlertTriangle,
  FastForward,
  Cpu,
} from 'lucide-react';
import { SFR_MAP, XTAL_PRESETS } from '../data/constants';
import {
  SCON_SM0,
  SCON_SM1,
  SCON_SM2,
  SCON_REN,
  SCON_TB8,
  SCON_RB8,
  SCON_TI,
  SCON_RI,
  formatByteDisplay,
  getUartDiagnostics,
} from '../engine/cpu8051';

const SCON_BITS = [
  { bit: 7, name: 'SM0', mask: SCON_SM0, desc: 'Serial Mode bit 0' },
  { bit: 6, name: 'SM1', mask: SCON_SM1, desc: 'Serial Mode bit 1' },
  { bit: 5, name: 'SM2', mask: SCON_SM2, desc: 'Multiprocessor Comm Enable' },
  { bit: 4, name: 'REN', mask: SCON_REN, desc: 'Receiver Enable (1 = Enable RX)' },
  { bit: 3, name: 'TB8', mask: SCON_TB8, desc: '9th Transmit Bit (Modes 2 & 3)' },
  { bit: 2, name: 'RB8', mask: SCON_RB8, desc: '9th Receive / Stop Bit' },
  { bit: 1, name: 'TI', mask: SCON_TI, desc: 'Transmit Interrupt Flag (Clear in SW)' },
  { bit: 0, name: 'RI', mask: SCON_RI, desc: 'Receive Interrupt Flag (Clear in SW)' },
];

const LINE_ENDINGS = {
  none: { label: 'No NL', bytes: [] },
  lf: { label: 'LF (\\n)', bytes: [0x0A] },
  cr: { label: 'CR (\\r)', bytes: [0x0D] },
  crlf: { label: 'CRLF', bytes: [0x0D, 0x0A] },
};

const formatBaud = (baud) => {
  if (!baud) return '—';
  if (baud >= 1000000) return `${(baud / 1000000).toFixed(2)} Mbps`;
  if (baud >= 10000) return `${(baud / 1000).toFixed(1)} kbps`;
  return `${baud} bps`;
};

const parseHexBytes = (input) => {
  const cleaned = input.replace(/0x/gi, ' ').replace(/[,;]/g, ' ').trim();
  if (!cleaned) return { bytes: [], error: 'Enter hex bytes (e.g. 41 42 0D)' };
  const tokens = cleaned.split(/\s+/);
  const bytes = [];
  for (const tok of tokens) {
    if (!/^[0-9a-fA-F]{1,2}$/.test(tok)) {
      return { bytes: [], error: `Invalid hex byte "${tok}". Use 00-FF separated by spaces.` };
    }
    bytes.push(parseInt(tok, 16) & 0xFF);
  }
  return { bytes, error: null };
};

export default function SerialMonitor({
  cpu,
  serialLog,
  theme,
  isDarkMode,
  expanded = false,
  onToggleExpand,
  onSendSerial,
  onLatchNextRx,
  onClearQueue,
  onClearLog,
  onToggleSconBit,
  xtalHz,
  onChangeXtal,
  uartClockMode,
  onChangeUartClockMode,
}) {
  const [activeTab, setActiveTab] = useState('console');
  const [streamFilter, setStreamFilter] = useState('all'); // 'all' | 'TX' | 'RX'
  const [showControlHex, setShowControlHex] = useState(true);
  const [inputMode, setInputMode] = useState('ascii'); // 'ascii' | 'hex'
  const [lineEnding, setLineEnding] = useState('none');
  const [inputValue, setInputValue] = useState('');
  const [rxBit9, setRxBit9] = useState(1);
  const [inputNotice, setInputNotice] = useState(null);
  const [copied, setCopied] = useState(false);

  const consoleBoxRef = useRef(null);
  const diag = useMemo(() => getUartDiagnostics(cpu, xtalHz), [cpu, xtalHz]);

  const filteredLog = useMemo(() => {
    if (streamFilter === 'all') return serialLog;
    return serialLog.filter((entry) => entry.direction === streamFilter);
  }, [serialLog, streamFilter]);

  useEffect(() => {
    if (activeTab === 'console' && consoleBoxRef.current) {
      consoleBoxRef.current.scrollTop = consoleBoxRef.current.scrollHeight;
    }
  }, [filteredLog.length, activeTab]);

  // Build decoded terminal lines / tokens for Console tab
  const consoleRuns = useMemo(() => {
    const runs = [];
    let currentRun = null;

    const pushToken = (dir, item) => {
      if (!currentRun || currentRun.direction !== dir) {
        currentRun = { direction: dir, tokens: [] };
        runs.push(currentRun);
      }
      currentRun.tokens.push(item);
    };

    filteredLog.forEach((entry, idx) => {
      const info = formatByteDisplay(entry.byte);
      if (entry.byte === 0x0A) {
        pushToken(entry.direction, { key: idx, type: 'newline' });
      } else if (entry.byte === 0x0D) {
        pushToken(entry.direction, { key: idx, type: 'cr' });
      } else if (info.isPrintable) {
        pushToken(entry.direction, { key: idx, type: 'char', text: info.ascii, hex: info.hex });
      } else {
        pushToken(entry.direction, { key: idx, type: 'ctrl', text: info.ascii, hex: info.hex });
      }
    });

    return runs;
  }, [filteredLog]);

  const plainTextOutput = useMemo(
    () =>
      filteredLog
        .map((e) => {
          const b = e.byte & 0xFF;
          if (b === 0x0A) return '\n';
          if (b === 0x0D) return '';
          if (b >= 0x20 && b <= 0x7E) return String.fromCharCode(b);
          return `<0x${b.toString(16).toUpperCase().padStart(2, '0')}>`;
        })
        .join(''),
    [filteredLog]
  );

  const handleSend = () => {
    setInputNotice(null);
    let bytes = [];
    if (inputMode === 'hex') {
      const parsed = parseHexBytes(inputValue);
      if (parsed.error) {
        setInputNotice({ type: 'error', text: parsed.error });
        return;
      }
      bytes = parsed.bytes;
    } else {
      if (!inputValue && lineEnding === 'none') return;
      for (let i = 0; i < inputValue.length; i += 1) {
        bytes.push(inputValue.charCodeAt(i) & 0xFF);
      }
      bytes.push(...(LINE_ENDINGS[lineEnding]?.bytes || []));
    }

    if (bytes.length === 0) return;

    if (!diag.ren) {
      setInputNotice({
        type: 'warn',
        text: 'Queued in RX buffer (waiting for SCON.REN = 1 to clock into SBUF).',
      });
    }

    onSendSerial(bytes, diag.mode >= 2 ? rxBit9 : 1);
    setInputValue('');
  };

  const handleCopy = async () => {
    const text = plainTextOutput || '';
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard fallback ignored if blocked
    }
  };

  const handleExportLog = () => {
    const lines = serialLog.map(
      (e, i) =>
        `#${i + 1}\t${e.direction}\tcycle=${e.cycle}\tmode=${e.mode}\t${formatByteDisplay(e.byte).hex}\t${formatByteDisplay(e.byte).bin}\t${formatByteDisplay(e.byte).ascii}`
    );
    const blob = new Blob([lines.join('\n') || 'No serial activity recorded.'], {
      type: 'text/plain',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = '8051-serial-log.txt';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const txState = cpu.serial?.tx || {};
  const rxState = cpu.serial?.rx || {};
  const rxQueue = cpu.serial?.rxQueue || [];

  const txProgressPct = txState.active && txState.totalTicks > 0
    ? Math.min(100, Math.max(0, Math.round(((txState.totalTicks - txState.remainingTicks) / txState.totalTicks) * 100)))
    : 0;
  const rxProgressPct = rxState.active && rxState.totalTicks > 0
    ? Math.min(100, Math.max(0, Math.round(((rxState.totalTicks - rxState.remainingTicks) / rxState.totalTicks) * 100)))
    : 0;

  return (
    <div className={`${theme.card} rounded-lg shadow p-3 border ${theme.border} ${expanded ? 'h-full flex flex-col min-h-0' : 'shrink-0 flex flex-col'}`}>
      {/* Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-2 flex-wrap">
          <div className={`text-xs font-bold ${theme.panelHeader} flex items-center gap-1.5`}>
            <Terminal className="w-3.5 h-3.5" /> SERIAL MONITOR
          </div>
          <span
            className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold border ${theme.border} ${theme.header} ${theme.text}`}
            title={diag.modeInfo?.desc}
          >
            M{diag.mode}: {diag.modeInfo?.short}
          </span>
          <span
            className={`px-1.5 py-0.5 rounded text-[10px] font-mono border ${theme.border} ${
              diag.baudRate
                ? isDarkMode ? 'bg-emerald-950/60 text-emerald-300' : 'bg-emerald-50 text-emerald-700'
                : isDarkMode ? 'bg-amber-950/50 text-amber-300' : 'bg-amber-50 text-amber-700'
            }`}
            title={
              diag.baudRate
                ? `Active baud rate at ${(xtalHz / 1e6).toFixed(4)} MHz`
                : `Timer 1 stopped — theoretical reload baud: ${formatBaud(diag.theoreticalBaud)}`
            }
          >
            {diag.baudRate
              ? formatBaud(diag.baudRate)
              : diag.theoreticalBaud
                ? `T1 OFF (${formatBaud(diag.theoreticalBaud)})`
                : 'No Clock'}
          </span>
        </div>

        {/* Flag LEDs & Actions */}
        <div className="flex items-center gap-1.5">
          <div className="flex items-center gap-1 text-[10px] font-mono mr-1">
            <span
              className={`px-1.5 py-0.5 rounded font-bold border ${theme.border} ${
                diag.ren
                  ? 'bg-[#2aa198] text-white border-[#2aa198]'
                  : `${theme.header} ${theme.textMuted}`
              }`}
              title="SCON.4 REN (Receiver Enable)"
            >
              REN:{diag.ren}
            </span>
            <span
              className={`px-1.5 py-0.5 rounded font-bold border ${theme.border} ${
                diag.ti
                  ? 'bg-[#b58900] text-white border-[#b58900]'
                  : `${theme.header} ${theme.textMuted}`
              }`}
              title="SCON.1 TI (Transmit Interrupt Flag)"
            >
              TI:{diag.ti}
            </span>
            <span
              className={`px-1.5 py-0.5 rounded font-bold border ${theme.border} ${
                diag.ri
                  ? 'bg-[#268bd2] text-white border-[#268bd2]'
                  : `${theme.header} ${theme.textMuted}`
              }`}
              title="SCON.0 RI (Receive Interrupt Flag)"
            >
              RI:{diag.ri}
            </span>
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className={`p-1 rounded border ${theme.border} ${theme.button} ${theme.textMuted}`}
            title="Copy decoded console output"
          >
            {copied ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
          </button>
          <button
            type="button"
            onClick={handleExportLog}
            className={`p-1 rounded border ${theme.border} ${theme.button} ${theme.textMuted}`}
            title="Export serial packet log (.txt)"
          >
            <Download className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={onClearLog}
            className={`p-1 rounded border ${theme.border} ${theme.button} ${theme.textMuted}`}
            title="Clear serial log"
          >
            <Trash2 className="w-3 h-3" />
          </button>
          {onToggleExpand && (
            <button
              type="button"
              onClick={onToggleExpand}
              className={`p-1 rounded border ${theme.border} ${theme.button} ${theme.textMuted}`}
              title={expanded ? 'Return to Simulator view' : 'Open full Serial Monitor tab'}
            >
              {expanded ? <Minimize2 className="w-3 h-3" /> : <Maximize2 className="w-3 h-3" />}
            </button>
          )}
        </div>
      </div>

      {/* Sub-view Switcher & Stream Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div className={`inline-flex rounded border ${theme.border} overflow-hidden text-[10px] font-bold`}>
          {[
            { id: 'console', label: 'Console' },
            { id: 'log', label: `Log (${serialLog.length})` },
            { id: 'uart', label: 'UART / SCON' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-2 py-1 transition-colors ${
                activeTab === tab.id ? theme.select : `${theme.header} ${theme.textMuted} ${theme.button}`
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5 text-[10px]">
          {activeTab !== 'uart' && (
            <>
              <div className={`inline-flex rounded border ${theme.border} overflow-hidden font-mono`}>
                {['all', 'TX', 'RX'].map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setStreamFilter(f)}
                    className={`px-1.5 py-0.5 ${
                      streamFilter === f ? theme.select : `${theme.header} ${theme.textMuted}`
                    }`}
                  >
                    {f === 'all' ? 'All' : f}
                  </button>
                ))}
              </div>
              {activeTab === 'console' && (
                <button
                  type="button"
                  onClick={() => setShowControlHex((v) => !v)}
                  className={`px-1.5 py-0.5 rounded border ${theme.border} font-mono ${
                    showControlHex ? theme.select : `${theme.header} ${theme.textMuted}`
                  }`}
                  title="Show control characters (LF, CR, NUL) as inline hex/tag badges"
                >
                  CTRL
                </button>
              )}
            </>
          )}
          <button
            type="button"
            onClick={() => onChangeUartClockMode(uartClockMode === 'fast' ? 'accurate' : 'fast')}
            className={`px-1.5 py-0.5 rounded border ${theme.border} font-mono flex items-center gap-1 ${
              uartClockMode === 'fast'
                ? 'bg-[#2aa198]/20 text-[#2aa198] border-[#2aa198]/40 font-bold'
                : `${theme.header} ${theme.textMuted}`
            }`}
            title={
              uartClockMode === 'fast'
                ? 'Fast UART: TX/RX frames complete in 4-6 cycles (easier single-stepping)'
                : 'Cycle-Accurate 8051 UART: uses real Timer 1 overflow / machine-cycle timing'
            }
          >
            <FastForward className="w-2.5 h-2.5" />
            {uartClockMode === 'fast' ? 'Fast' : 'Accurate'}
          </button>
        </div>
      </div>

      {/* Main Content Body */}
      {activeTab === 'console' && (
        <div
          ref={consoleBoxRef}
          className={`${expanded ? 'flex-1 min-h-0' : 'h-28'} overflow-y-auto rounded border ${theme.border} ${
            theme.consoleBg || (isDarkMode ? 'bg-[#0b1120]' : 'bg-[#fdfaf2]')
          } p-2 font-mono text-xs leading-relaxed`}
        >
          {filteredLog.length === 0 ? (
            <div className={`italic text-[11px] ${theme.textMuted} flex flex-col gap-1`}>
              <span>No serial output yet.</span>
              <span className="text-[10px]">
                Write to <code className="font-bold">SBUF</code> to transmit (TX), or send ASCII/HEX below to receive (RX).
              </span>
            </div>
          ) : (
            <div className="space-y-1 break-all">
              {consoleRuns.map((run, rIdx) => (
                <div key={rIdx} className="flex items-start gap-1.5">
                  <span
                    className={`shrink-0 mt-0.5 px-1 rounded text-[9px] font-bold ${
                      run.direction === 'TX'
                        ? isDarkMode ? 'bg-amber-500/20 text-amber-300' : 'bg-amber-100 text-amber-800'
                        : isDarkMode ? 'bg-sky-500/20 text-sky-300' : 'bg-sky-100 text-sky-800'
                    }`}
                  >
                    {run.direction}
                  </span>
                  <div className={`flex-1 whitespace-pre-wrap ${theme.text}`}>
                    {run.tokens.map((tok) => {
                      if (tok.type === 'newline') {
                        return (
                          <React.Fragment key={tok.key}>
                            {showControlHex && (
                              <span className={`inline-block mx-0.5 px-1 rounded text-[9px] ${theme.header} ${theme.textMuted}`}>
                                \n
                              </span>
                            )}
                            {'\n'}
                          </React.Fragment>
                        );
                      }
                      if (tok.type === 'cr') {
                        return showControlHex ? (
                          <span key={tok.key} className={`inline-block mx-0.5 px-1 rounded text-[9px] ${theme.header} ${theme.textMuted}`}>
                            \r
                          </span>
                        ) : null;
                      }
                      if (tok.type === 'ctrl') {
                        return showControlHex ? (
                          <span
                            key={tok.key}
                            className={`inline-block mx-0.5 px-1 rounded text-[9px] border ${theme.border} ${theme.header} ${theme.accent}`}
                            title={tok.hex}
                          >
                            {tok.text}
                          </span>
                        ) : null;
                      }
                      return <span key={tok.key}>{tok.text}</span>;
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'log' && (
        <div
          className={`${expanded ? 'flex-1 min-h-0' : 'h-28'} overflow-y-auto rounded border ${theme.border} ${
            theme.consoleBg || (isDarkMode ? 'bg-[#0b1120]' : 'bg-[#fdfaf2]')
          } font-mono text-[10px]`}
        >
          {filteredLog.length === 0 ? (
            <div className={`p-2 italic ${theme.textMuted}`}>No serial frames logged yet.</div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead className={`sticky top-0 ${theme.header} ${theme.textMuted} border-b ${theme.border}`}>
                <tr>
                  <th className="py-1 px-1.5">#</th>
                  <th className="py-1 px-1.5">DIR</th>
                  <th className="py-1 px-1.5">CYC</th>
                  <th className="py-1 px-1.5">CHAR</th>
                  <th className="py-1 px-1.5">HEX</th>
                  <th className="py-1 px-1.5">BIN</th>
                  <th className="py-1 px-1.5">B9</th>
                </tr>
              </thead>
              <tbody>
                {filteredLog.map((entry, idx) => {
                  const info = formatByteDisplay(entry.byte);
                  return (
                    <tr key={idx} className={`border-b ${theme.border} border-dashed`}>
                      <td className={`py-0.5 px-1.5 ${theme.textMuted}`}>{idx + 1}</td>
                      <td className="py-0.5 px-1.5">
                        <span
                          className={`px-1 rounded font-bold ${
                            entry.direction === 'TX'
                              ? 'text-[#b58900]'
                              : 'text-[#268bd2]'
                          }`}
                        >
                          {entry.direction}
                        </span>
                      </td>
                      <td className={`py-0.5 px-1.5 ${theme.textMuted}`}>{entry.cycle}</td>
                      <td className={`py-0.5 px-1.5 font-bold ${theme.text}`}>{info.ascii}</td>
                      <td className={`py-0.5 px-1.5 ${theme.accent}`}>{info.hex}</td>
                      <td className={`py-0.5 px-1.5 ${theme.textMuted}`}>{info.bin}</td>
                      <td className={`py-0.5 px-1.5 ${theme.textMuted}`}>{entry.mode >= 2 ? entry.bit9 : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {activeTab === 'uart' && (
        <div
          className={`${expanded ? 'flex-1 min-h-0' : 'h-36'} overflow-y-auto rounded border ${theme.border} ${
            theme.consoleBg || (isDarkMode ? 'bg-[#0b1120]' : 'bg-[#fdfaf2]')
          } p-2 space-y-2 text-[10px] font-mono`}
        >
          {/* Interactive SCON Bit Breakdown */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className={`font-bold ${theme.text}`}>
                SCON (98H) = 0x{diag.scon.toString(16).toUpperCase().padStart(2, '0')}
              </span>
              <span className={theme.textMuted}>Click any bit to toggle</span>
            </div>
            <div className="grid grid-cols-8 gap-1">
              {SCON_BITS.map((b) => {
                const isSet = (diag.scon & b.mask) !== 0;
                return (
                  <button
                    key={b.name}
                    type="button"
                    onClick={() => onToggleSconBit(b.mask)}
                    title={`${b.name} (SCON.${b.bit}): ${b.desc}`}
                    className={`flex flex-col items-center py-1 px-0.5 rounded border transition-colors ${
                      isSet
                        ? 'bg-[#2aa198] text-white border-[#2aa198] font-bold'
                        : `${theme.header} ${theme.textMuted} ${theme.border}`
                    }`}
                  >
                    <span className="text-[8px] opacity-75">.{b.bit}</span>
                    <span>{b.name}</span>
                    <span className="font-bold">{isSet ? '1' : '0'}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dual SBUF + Timer1 + PCON summary */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            <div className={`p-1.5 rounded border ${theme.border} ${theme.header}`}>
              <div className={theme.textMuted}>TX SBUF (W)</div>
              <div className={`font-bold ${theme.accent}`}>
                0x{(cpu.serial?.txSbuf ?? 0).toString(16).toUpperCase().padStart(2, '0')}
                {' '}
                <span className={theme.textMuted}>({formatByteDisplay(cpu.serial?.txSbuf ?? 0).ascii})</span>
              </div>
            </div>
            <div className={`p-1.5 rounded border ${theme.border} ${theme.header}`}>
              <div className={theme.textMuted}>RX SBUF (R)</div>
              <div className={`font-bold text-[#268bd2]`}>
                0x{(rxState.sbuf ?? 0).toString(16).toUpperCase().padStart(2, '0')}
                {' '}
                <span className={theme.textMuted}>({formatByteDisplay(rxState.sbuf ?? 0).ascii})</span>
              </div>
            </div>
            <div className={`p-1.5 rounded border ${theme.border} ${theme.header}`}>
              <div className={theme.textMuted}>T1 (TH1 / TL1)</div>
              <div className={`font-bold ${theme.text}`}>
                {diag.th1.toString(16).toUpperCase().padStart(2, '0')}H / {diag.tl1.toString(16).toUpperCase().padStart(2, '0')}H
                <span className={`ml-1 ${diag.t1Running ? 'text-emerald-500' : theme.textMuted}`}>
                  ({diag.t1Running ? `M${diag.t1Mode} ON` : 'OFF'})
                </span>
              </div>
            </div>
            <div className={`p-1.5 rounded border ${theme.border} ${theme.header}`}>
              <div className={theme.textMuted}>PCON / IE</div>
              <div className={`font-bold ${theme.text}`}>
                SMOD:{diag.smod} | EA:{diag.ea ? 1 : 0} ES:{diag.es ? 1 : 0}
              </div>
            </div>
          </div>

          {/* XTAL & Baud Config */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <label className={`flex items-center gap-1.5 ${theme.textMuted}`}>
              <Cpu className="w-3 h-3" /> XTAL:
              <select
                value={xtalHz}
                onChange={(e) => onChangeXtal(Number(e.target.value))}
                className={`rounded px-1.5 py-0.5 border ${theme.border} ${theme.header} ${theme.text} outline-none`}
              >
                {XTAL_PRESETS.map((p) => (
                  <option key={p.hz} value={p.hz}>
                    {p.label}
                  </option>
                ))}
              </select>
            </label>
            <div className={theme.textMuted}>
              Overruns: <span className="font-bold">{rxState.overrunCount || 0}</span>
            </div>
          </div>

          {expanded && (
            <div className={`p-2 rounded border ${theme.border} ${theme.header} space-y-1`}>
              <div className={`font-bold ${theme.text}`}>Standard Timer 1 Mode 2 Baud Presets @ {(xtalHz / 1e6).toFixed(4)} MHz</div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[10px]">
                {[0xFD, 0xFA, 0xF4, 0xE8].map((th1Val) => {
                  const reload = 256 - th1Val;
                  const b0 = Math.round(xtalHz / (32 * 12 * reload));
                  const b1 = b0 * 2;
                  return (
                    <div key={th1Val} className={`p-1 rounded border ${theme.border} ${theme.card}`}>
                      <span className={`font-bold ${theme.accent}`}>TH1 = 0x{th1Val.toString(16).toUpperCase()}</span>
                      <div className={theme.textMuted}>SMOD=0: {b0} | SMOD=1: {b1}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Live Shift-Register / Queue / Diagnostic Strip */}
      {(txState.active || rxState.active || rxQueue.length > 0 || diag.warnings.length > 0) && (
        <div className="mt-2 space-y-1">
          {txState.active && (
            <div className={`flex items-center gap-2 text-[10px] font-mono px-2 py-1 rounded border ${theme.border} ${theme.header}`}>
              <span className="font-bold text-[#b58900] shrink-0">
                TX Shifting {formatByteDisplay(txState.byte).hex} ({formatByteDisplay(txState.byte).ascii})
              </span>
              {txState.stalled ? (
                <span className="text-orange-500 font-bold ml-auto">Paused: Set TR1=1 (Timer 1) or use Fast UART</span>
              ) : (
                <>
                  <div className={`flex-1 h-1.5 rounded-full overflow-hidden ${isDarkMode ? 'bg-slate-700' : 'bg-stone-200'}`}>
                    <div className="h-full bg-[#b58900] transition-all" style={{ width: `${txProgressPct}%` }} />
                  </div>
                  <span className={theme.textMuted}>{txProgressPct}%</span>
                </>
              )}
            </div>
          )}

          {rxState.active && (
            <div className={`flex items-center gap-2 text-[10px] font-mono px-2 py-1 rounded border ${theme.border} ${theme.header}`}>
              <span className="font-bold text-[#268bd2] shrink-0">
                RX Receiving {formatByteDisplay(rxState.byte).hex}
              </span>
              <div className={`flex-1 h-1.5 rounded-full overflow-hidden ${isDarkMode ? 'bg-slate-700' : 'bg-stone-200'}`}>
                <div className="h-full bg-[#268bd2] transition-all" style={{ width: `${rxProgressPct}%` }} />
              </div>
              <span className={theme.textMuted}>{rxProgressPct}%</span>
            </div>
          )}

          {rxQueue.length > 0 && (
            <div className={`flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono px-2 py-1 rounded border ${theme.border} ${theme.header}`}>
              <span className={theme.text}>
                RX Queue ({rxQueue.length}):{' '}
                <span className={theme.accent}>
                  {rxQueue.slice(0, 6).map((q) => formatByteDisplay(q.byte).ascii).join(' ')}
                  {rxQueue.length > 6 ? ' ...' : ''}
                </span>
                {!diag.ren && <span className="ml-1.5 text-orange-500">(Waiting for REN=1)</span>}
                {diag.ren && diag.ri === 1 && <span className="ml-1.5 text-orange-500">(Waiting for CLR RI)</span>}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={onLatchNextRx}
                  disabled={!diag.ren || diag.ri === 1}
                  className={`px-1.5 py-0.5 rounded border ${theme.border} font-bold ${
                    diag.ren && diag.ri === 0
                      ? `${theme.button} text-[#268bd2]`
                      : 'opacity-40 cursor-not-allowed'
                  }`}
                  title={
                    !diag.ren
                      ? 'Receiver disabled (SCON.REN = 0)'
                      : diag.ri === 1
                        ? 'Previous byte not yet read (RI = 1)'
                        : 'Latch next queued byte straight into RX SBUF and set RI=1'
                  }
                >
                  Latch Now
                </button>
                <button
                  type="button"
                  onClick={onClearQueue}
                  className={`px-1.5 py-0.5 rounded border ${theme.border} ${theme.button} ${theme.textMuted}`}
                  title="Clear RX queue"
                >
                  Clear
                </button>
              </div>
            </div>
          )}

          {(txState.stalled || inputNotice?.type === 'warn') && (
            <div className={`flex items-center gap-1.5 text-[10px] px-2 py-1 rounded ${theme.statusWarn}`}>
              <AlertTriangle className="w-3 h-3 shrink-0" />
              <span>{inputNotice?.type === 'warn' ? inputNotice.text : (diag.warnings[0] || 'UART clock paused')}</span>
            </div>
          )}
        </div>
      )}

      {inputNotice?.type === 'error' && (
        <div className="mt-1.5 text-[10px] text-red-500 font-mono">{inputNotice.text}</div>
      )}

      {/* Host -> 8051 RX Input Bar */}
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <div className={`inline-flex rounded border ${theme.border} overflow-hidden text-[10px] font-bold shrink-0`}>
          <button
            type="button"
            onClick={() => setInputMode('ascii')}
            className={`px-2 py-1 ${inputMode === 'ascii' ? theme.select : `${theme.header} ${theme.textMuted}`}`}
          >
            ASCII
          </button>
          <button
            type="button"
            onClick={() => setInputMode('hex')}
            className={`px-2 py-1 ${inputMode === 'hex' ? theme.select : `${theme.header} ${theme.textMuted}`}`}
          >
            HEX
          </button>
        </div>

        <input
          value={inputValue}
          onChange={(e) => {
            setInputValue(e.target.value);
            if (inputNotice) setInputNotice(null);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleSend();
            }
          }}
          placeholder={inputMode === 'ascii' ? 'Send ASCII string (e.g. Hello)...' : 'Hex bytes (e.g. 48 69 0D)...'}
          className={`flex-1 min-w-[120px] rounded px-2 py-1 text-xs font-mono ${theme.header} ${theme.text} border ${theme.border} outline-none`}
        />

        {diag.mode >= 2 && (
          <button
            type="button"
            onClick={() => setRxBit9((b) => (b ? 0 : 1))}
            className={`px-2 py-1 text-[10px] font-mono font-bold rounded border ${theme.border} ${
              rxBit9 ? 'bg-[#2aa198] text-white' : `${theme.header} ${theme.textMuted}`
            }`}
            title="9th received bit (RB8) for Modes 2 & 3"
          >
            B9:{rxBit9}
          </button>
        )}

        {inputMode === 'ascii' && (
          <select
            value={lineEnding}
            onChange={(e) => setLineEnding(e.target.value)}
            className={`rounded px-1.5 py-1 text-[10px] font-mono ${theme.header} ${theme.text} border ${theme.border} outline-none`}
            title="Append line ending when sending"
          >
            {Object.entries(LINE_ENDINGS).map(([k, v]) => (
              <option key={k} value={k}>
                {v.label}
              </option>
            ))}
          </select>
        )}

        <button
          type="button"
          onClick={handleSend}
          className={`px-2.5 py-1 text-[10px] font-bold rounded flex items-center gap-1 transition-colors border ${theme.border} bg-[#2aa198] hover:bg-[#207c74] text-white`}
          title="Send serial data to 8051 RX (P3.0 / SBUF)"
        >
          <Send className="w-3 h-3" /> Send
        </button>
      </div>
    </div>
  );
}

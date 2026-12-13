import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Save,
  Play,
  Activity,
  AlertCircle,
  CheckCircle,
  Cpu,
  Binary,
  StepForward,
  RotateCcw,
  Pause,
  Layers,
  Zap,
  BookOpen,
  History,
  Terminal,
  Copy,
  Check,
  Download,
  TerminalSquare,
  Trash2,
  CircuitBoard,
  Lock,
  LayoutGrid,
} from 'lucide-react';
import { Analytics } from '@vercel/analytics/react';

import { THEMES } from './data/constants';
import { DEFAULT_CODE } from './data/snippets';
import { assemble8051 } from './engine/assembler';
import {
  createInitialCpuState,
  stepCpu,
  enqueueSerialRx,
  clearSerialRxQueue,
  latchNextRxImmediately,
  toggleSconBit,
  toggleGpioPin,
  toggleExternalP3Switch,
} from './engine/cpu8051';
import LandingPage from './components/LandingPage';
import CodeEditor from './components/CodeEditor';
import RegisterView from './components/RegisterView';
import TraceView from './components/TraceView';
import GPIOView from './components/GPIOView';
import SerialMonitor from './components/SerialMonitor';
import SnippetsModal from './components/SnippetModal';
import AuthUI from './components/AuthUI';
import ResetDialog from './components/ResetDialog';
import ErrorTerminal from './components/ErrorTerminal';
import ThemePicker from './components/ThemePicker';
import TrainerKitView from './components/trainer/TrainerKitView';
import ProtectedFeature from './components/ProtectedFeature';
import GuestUpgradePrompt from './components/GuestUpgradePrompt';
import EmbeddedPortalSidebar from './components/EmbeddedPortalSidebar';
import Footer from './components/Footer';
import { useSafeClerkAuth } from './utils/clerkConfig';
import {
  GUEST_RUN_LIMIT,
  loadSavedCode,
  saveEditorCode,
  loadWorkspaceOpen,
  saveWorkspaceOpen,
  loadActiveView,
  saveActiveView,
  loadGuestRunCount,
  saveGuestRunCount,
} from './utils/storage';

const SPEED_PRESETS = {
  slow: { label: '10 Hz', intervalMs: 100, stepsPerTick: 1 },
  medium: { label: '50 Hz', intervalMs: 20, stepsPerTick: 1 },
  fast: { label: 'Fast', intervalMs: 20, stepsPerTick: 40 },
  turbo: { label: 'Turbo', intervalMs: 16, stepsPerTick: 300 },
};

const MAX_TRACE_ENTRIES = 500;
const MAX_SERIAL_ENTRIES = 2000;

export default function App() {
  const [hasStarted, setHasStarted] = useState(() => loadWorkspaceOpen());
  const [themeId, setThemeId] = useState(() => {
    const savedId = localStorage.getItem('8051_theme_id');
    if (savedId && THEMES[savedId]) return savedId;
    const legacy = localStorage.getItem('8051_theme');
    if (legacy === 'true') return 'dark';
    return 'light';
  });
  const theme = THEMES[themeId] || THEMES.light;
  const isDarkMode = Boolean(theme.isDark);

  useEffect(() => {
    localStorage.setItem('8051_theme_id', theme.id);
    localStorage.setItem('8051_theme', JSON.stringify(isDarkMode));
    document.documentElement.dataset.theme = isDarkMode ? 'dark' : 'light';
  }, [theme.id, isDarkMode]);

  useEffect(() => {
    saveWorkspaceOpen(hasStarted);
  }, [hasStarted]);

  const [initialCodeBundle] = useState(() => {
    const savedCode = loadSavedCode(DEFAULT_CODE);
    return {
      code: savedCode,
      assembled: assemble8051(savedCode),
    };
  });
  const codeRef = useRef(initialCodeBundle.code);
  const isModifiedRef = useRef(false);
  const [editorInitialCode, setEditorInitialCode] = useState(initialCodeBundle.code);
  const [editorSession, setEditorSession] = useState(0);

  const [program, setProgram] = useState(initialCodeBundle.assembled);
  const programRef = useRef(initialCodeBundle.assembled);
  const [hexProgram, setHexProgram] = useState(initialCodeBundle.assembled);

  const [cpu, setCpu] = useState(() => createInitialCpuState(initialCodeBundle.assembled.entryPc));
  const cpuRef = useRef(cpu);

  const [isRunning, setIsRunning] = useState(false);
  const [speedPreset, setSpeedPreset] = useState('fast');
  const [xtalHz, setXtalHz] = useState(11059200);
  const [uartClockMode, setUartClockMode] = useState('accurate');
  const [ramPage, setRamPage] = useState('lower');

  const [view, setView] = useState(() => loadActiveView('sim'));
  const [selectedKit, setSelectedKit] = useState('st8051');
  const [boardPowered, setBoardPowered] = useState(true);
  const [trainerExpanded, setTrainerExpanded] = useState(false);
  const [isPortalOpen, setIsPortalOpen] = useState(false);
  const [guestRunsUsed, setGuestRunsUsed] = useState(() => loadGuestRunCount());
  const guestRunsRef = useRef(guestRunsUsed);
  const [showUpgradePrompt, setShowUpgradePrompt] = useState(false);
  const { isConfigured: isClerkConfigured, isLoaded: isAuthLoaded, isSignedIn } = useSafeClerkAuth();
  const canAccessTrainer = isClerkConfigured && isSignedIn;
  const isGuestMode = !isClerkConfigured || !isSignedIn;

  useEffect(() => {
    saveActiveView(view);
  }, [view]);

  useEffect(() => {
    const persistCurrentCode = () => saveEditorCode(codeRef.current);
    window.addEventListener('beforeunload', persistCurrentCode);
    return () => window.removeEventListener('beforeunload', persistCurrentCode);
  }, []);

  const commitGuestRuns = useCallback((nextCount) => {
    const safeCount = Math.max(0, nextCount);
    guestRunsRef.current = safeCount;
    setGuestRunsUsed(safeCount);
    saveGuestRunCount(safeCount);
  }, []);

  const ensureCanRunAsGuest = useCallback(() => {
    if (isClerkConfigured && !isAuthLoaded) return false;
    if (isGuestMode && guestRunsRef.current >= GUEST_RUN_LIMIT) {
      setShowUpgradePrompt(true);
      return false;
    }
    return true;
  }, [isAuthLoaded, isClerkConfigured, isGuestMode]);
  const [hexSubView, setHexSubView] = useState('listing');
  const [hexCopied, setHexCopied] = useState(false);

  const [errorMsg, setErrorMsg] = useState(null);
  const [errorEntries, setErrorEntries] = useState([]);
  const [showErrorTerminal, setShowErrorTerminal] = useState(false);

  const [isModified, setIsModified] = useState(false);
  const [codeDirty, setCodeDirty] = useState(false);
  const [showResetDialog, setShowResetDialog] = useState(false);
  const [showSnippets, setShowSnippets] = useState(false);

  const [traceLog, setTraceLog] = useState([]);
  const [serialLog, setSerialLog] = useState([]);

  const commitCpu = useCallback((nextCpu) => {
    cpuRef.current = nextCpu;
    setCpu(nextCpu);
  }, []);

  const recordError = useCallback((type, message, pcVal, instruction = '—', details = null) => {
    setErrorMsg(message);
    setErrorEntries((prev) => [
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        type,
        timestamp: new Date().toLocaleTimeString(),
        pc: `0x${(pcVal ?? 0).toString(16).toUpperCase().padStart(4, '0')}`,
        instruction,
        message,
        details,
      },
      ...prev.slice(0, 99),
    ]);
  }, []);

  const handleCodeChange = useCallback((nextCode) => {
    codeRef.current = nextCode;
    saveEditorCode(nextCode);
    if (!isModifiedRef.current) {
      isModifiedRef.current = true;
      setIsModified(true);
      setCodeDirty(true);
    }
  }, []);

  const resetSim = useCallback((autoRun = false) => {
    const assembled = assemble8051(codeRef.current);
    programRef.current = assembled;
    setProgram(assembled);
    setHexProgram(assembled);

    const freshCpu = createInitialCpuState(assembled.entryPc);
    commitCpu(freshCpu);

    setTraceLog([]);
    setSerialLog([]);
    isModifiedRef.current = false;
    setIsModified(false);
    setCodeDirty(false);

    if (assembled.errors.length > 0) {
      const firstErr = assembled.errors[0];
      const msg = `Line ${firstErr.lineNumber}: ${firstErr.message}`;
      setIsRunning(false);
      recordError('ASSEMBLY ERROR', msg, firstErr.address, `Line ${firstErr.lineNumber}`, assembled.errors);
      return false;
    }

    setErrorMsg(null);
    if (autoRun) {
      if (!ensureCanRunAsGuest()) {
        setIsRunning(false);
        return false;
      }
      if (isGuestMode) {
        commitGuestRuns(guestRunsRef.current + 1);
      }
      setIsRunning(true);
    } else {
      setIsRunning(false);
    }
    return true;
  }, [commitCpu, commitGuestRuns, ensureCanRunAsGuest, isGuestMode, recordError]);

  const handleLoadSnippet = useCallback((snippetCode) => {
    codeRef.current = snippetCode;
    saveEditorCode(snippetCode);
    setEditorInitialCode(snippetCode);
    setEditorSession((s) => s + 1);
    const assembled = assemble8051(snippetCode);
    programRef.current = assembled;
    setProgram(assembled);
    setHexProgram(assembled);
    commitCpu(createInitialCpuState(assembled.entryPc));
    setTraceLog([]);
    setSerialLog([]);
    setIsRunning(false);
    setErrorMsg(null);
    isModifiedRef.current = false;
    setIsModified(false);
    setCodeDirty(false);
  }, [commitCpu]);

  const handleDownloadAsm = () => {
    const blob = new Blob([codeRef.current], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'code.asm';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleDownloadHex = () => {
    const content = hexProgram.intelHex.join('\n') + '\n';
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'firmware.hex';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleCopyHex = async () => {
    try {
      await navigator.clipboard.writeText(hexProgram.intelHex.join('\n'));
      setHexCopied(true);
      setTimeout(() => setHexCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const runSteps = useCallback((count) => {
    let current = cpuRef.current;
    const prog = programRef.current;
    const newTraces = [];
    const newSerial = [];
    let halted = false;
    let errInfo = null;

    for (let i = 0; i < count; i += 1) {
      const res = stepCpu(current, prog, { xtalHz, uartClockMode });
      current = res.nextCpu;
      if (res.traceEntry) newTraces.push(res.traceEntry);
      if (res.serialEvents.length > 0) newSerial.push(...res.serialEvents);
      if (res.error) {
        errInfo = { message: res.error, pc: res.traceEntry?.pc ?? current.PC, inst: res.traceEntry?.inst ?? '—' };
        halted = true;
        break;
      }
      if (res.halted) {
        halted = true;
        break;
      }
    }

    commitCpu(current);

    if (newTraces.length > 0) {
      const reversedBatch = [...newTraces].reverse();
      setTraceLog((old) => [...reversedBatch, ...old].slice(0, MAX_TRACE_ENTRIES));
    }

    if (newSerial.length > 0) {
      setSerialLog((old) => [...old, ...newSerial].slice(-MAX_SERIAL_ENTRIES));
    }

    if (errInfo) {
      setIsRunning(false);
      recordError('RUNTIME ERROR', errInfo.message, errInfo.pc, errInfo.inst);
    } else if (halted) {
      setIsRunning(false);
    }
  }, [commitCpu, recordError, uartClockMode, xtalHz]);

  const stepSim = useCallback(() => {
    if (!ensureCanRunAsGuest()) return;
    if (codeDirty) {
      setShowResetDialog(true);
      return;
    }
    runSteps(1);
  }, [codeDirty, ensureCanRunAsGuest, runSteps]);

  useEffect(() => {
    if (!isRunning) return undefined;
    const cfg = SPEED_PRESETS[speedPreset] || SPEED_PRESETS.fast;
    const id = setInterval(() => {
      runSteps(cfg.stepsPerTick);
    }, cfg.intervalMs);
    return () => clearInterval(id);
  }, [isRunning, speedPreset, runSteps]);

  const toggleGPIO = useCallback((addr, bit) => {
    commitCpu(toggleGpioPin(cpuRef.current, addr, bit));
  }, [commitCpu]);

  const handleSendSerial = useCallback((bytes, bit9 = 1) => {
    const items = bytes.map((b, i) => ({
      id: `${Date.now()}-${i}`,
      byte: b & 0xFF,
      bit9,
    }));
    commitCpu(enqueueSerialRx(cpuRef.current, items));
  }, [commitCpu]);

  const handleLatchNextRx = useCallback(() => {
    const { nextCpu, event } = latchNextRxImmediately(cpuRef.current);
    commitCpu(nextCpu);
    if (event) {
      setSerialLog((prev) => [...prev, event].slice(-MAX_SERIAL_ENTRIES));
    }
  }, [commitCpu]);

  const handleClearSerialQueue = useCallback(() => {
    commitCpu(clearSerialRxQueue(cpuRef.current));
  }, [commitCpu]);

  const handleToggleSconBit = useCallback((bitMask) => {
    commitCpu(toggleSconBit(cpuRef.current, bitMask));
  }, [commitCpu]);

  const handleToggleBoardPower = useCallback(() => {
    setBoardPowered((prev) => {
      const next = !prev;
      if (!next) setIsRunning(false);
      return next;
    });
  }, []);

  const handleToggleSwitch = useCallback((bit) => {
    commitCpu(toggleExternalP3Switch(cpuRef.current, bit));
  }, [commitCpu]);

  const handleWriteRomByte = useCallback((addr, byteVal) => {
    const a = addr & 0xFFFF;
    const prevProg = programRef.current;
    const nextRom = new Uint8Array(prevProg.rom);
    const nextWritten = new Uint8Array(prevProg.writtenMask || 65536);
    nextRom[a] = byteVal & 0xFF;
    nextWritten[a] = 1;
    const nextInstructions = { ...prevProg.instructions };
    delete nextInstructions[a];
    const updated = {
      ...prevProg,
      rom: nextRom,
      writtenMask: nextWritten,
      instructions: nextInstructions,
    };
    programRef.current = updated;
    setProgram(updated);
  }, []);

  const handleJumpToAddress = useCallback((addr) => {
    setIsRunning(false);
    commitCpu({ ...cpuRef.current, PC: addr & 0xFFFF });
  }, [commitCpu]);

  const handleRunFromAddress = useCallback((addr) => {
    setBoardPowered(true);
    commitCpu({ ...cpuRef.current, PC: addr & 0xFFFF });
    setIsRunning(true);
  }, [commitCpu]);

  const handleOpenHexView = () => {
    setHexProgram(assemble8051(codeRef.current));
    setView('hex');
  };

  if (!hasStarted) return <LandingPage onStart={() => setHasStarted(true)} isDark={isDarkMode} activeTheme={theme} />;

  const activeLineIndex = program.addressToLine[cpu.PC] ?? -1;
  const ramStart = ramPage === 'lower' ? 0 : 128;
  const isTrainerFull = view === 'trainer' && trainerExpanded && canAccessTrainer;

  return (
    <div className={`flex flex-col min-h-screen ${theme.bg} ${theme.text} font-sans selection:bg-opacity-30 selection:bg-blue-500`}>
      <header className={`flex-none p-2.5 sm:p-4 lg:px-6 border-b ${theme.border} ${theme.header} shadow-sm z-20`}>
        <div className="flex flex-col gap-2.5 sm:gap-3.5 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
            <div className="w-7 h-7 sm:w-8 sm:h-8 bg-[#cb4b16] rounded-sm flex items-center justify-center shadow-md shrink-0"><Cpu className="text-white w-4 h-4 sm:w-5 sm:h-5" /></div>
            <h1 className={`text-lg sm:text-2xl font-bold tracking-tight ${theme.text} font-mono`}>8051<span className={theme.accent}>.sim</span></h1>
            <button
              type="button"
              onClick={() => setIsPortalOpen((prev) => !prev)}
              aria-expanded={isPortalOpen}
              className={`px-2 sm:px-2.5 py-1 sm:py-1.5 rounded-md border text-[11px] sm:text-xs font-mono font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${theme.border} ${
                isPortalOpen ? theme.select : `${theme.card} ${theme.text} ${theme.button}`
              }`}
              title="Open Embedded.sim hardware board portal"
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Embedded.sim</span>
            </button>
            <div className="ml-auto flex items-center gap-1.5 sm:gap-2 xl:hidden">
              <button
                onClick={() => setShowErrorTerminal(true)}
                className={`p-2 rounded-full ${theme.button} ${errorEntries.length > 0 ? 'text-red-400' : theme.textMuted} transition-colors relative`}
                title="Open Error Terminal"
              >
                <TerminalSquare className="w-4 h-4" />
                {errorEntries.length > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-red-500" />
                )}
              </button>
              <ThemePicker themeId={theme.id} onChangeTheme={setThemeId} theme={theme} />
              <AuthUI />
            </div>
          </div>
          <div className="flex items-start gap-2.5 sm:gap-4 xl:items-center xl:justify-between">
            <div className="flex min-w-0 flex-1 items-center justify-between sm:justify-start gap-2 sm:gap-3 md:gap-4 flex-wrap">
              <div className={`order-2 sm:order-1 flex items-center gap-0.5 sm:gap-1 ${theme.card} sm:bg-transparent p-0.5 sm:p-0 rounded-md border ${theme.border} sm:border-0 sm:border-r sm:pr-3 md:pr-4 shadow-sm sm:shadow-none`}>
                <button onClick={() => setShowSnippets(true)} className={`flex items-center gap-1 sm:gap-1.5 text-[11px] sm:text-xs font-bold ${theme.textMuted} px-2 py-1.5 rounded ${theme.button} cursor-pointer`}><BookOpen className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> Snippets</button>
                <button onClick={handleDownloadAsm} className={`flex items-center gap-1 sm:gap-1.5 text-[11px] sm:text-xs font-bold ${theme.textMuted} px-2 py-1.5 rounded ${theme.button} cursor-pointer`}><Save className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> Save</button>
              </div>
              <div className={`order-1 sm:order-2 grid grid-cols-5 sm:inline-flex w-full sm:w-auto ${theme.card} rounded-md border ${theme.border} overflow-hidden shadow-sm`}>
                <button onClick={() => setView('sim')} className={`px-1 sm:px-3 py-2 text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap ${view === 'sim' ? theme.select : theme.button}`}><Zap className="w-3 h-3 shrink-0"/><span className="sm:hidden">Sim</span><span className="hidden sm:inline">Simulator</span></button>
                <button
                  onClick={() => setView('trainer')}
                  title={
                    canAccessTrainer
                      ? 'Open interactive Trainer Kit'
                      : isClerkConfigured
                        ? 'Sign in required to open Trainer Kit'
                        : 'Clerk sign-in is not configured'
                  }
                  className={`px-1 sm:px-3 py-2 text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap ${view === 'trainer' ? theme.select : theme.button}`}
                >
                  <CircuitBoard className="w-3 h-3 shrink-0"/>
                  <span className="sm:hidden">Kit</span>
                  <span className="hidden sm:inline">Trainer Kit</span>
                  {!canAccessTrainer && <Lock className="w-2.5 h-2.5 sm:w-3 sm:h-3 opacity-75 shrink-0" aria-hidden="true" />}
                </button>
                <button onClick={() => setView('serial')} className={`px-1 sm:px-3 py-2 text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap ${view === 'serial' ? theme.select : theme.button}`}>
                  <Terminal className="w-3 h-3 shrink-0"/> Serial
                  {serialLog.length > 0 && (
                    <span className={`px-1 rounded text-[9px] font-mono ${isDarkMode ? 'bg-slate-700 text-amber-300' : 'bg-stone-200 text-stone-700'}`}>
                      {serialLog.length}
                    </span>
                  )}
                </button>
                <button onClick={() => setView('trace')} className={`px-1 sm:px-3 py-2 text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap ${view === 'trace' ? theme.select : theme.button}`}><History className="w-3 h-3 shrink-0"/> Trace</button>
                <button onClick={handleOpenHexView} className={`px-1 sm:px-3 py-2 text-[11px] sm:text-xs font-bold flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap ${view === 'hex' ? theme.select : theme.button}`}><Binary className="w-3 h-3 shrink-0"/> Hex</button>
              </div>
              {(view === 'sim' || (view === 'trainer' && canAccessTrainer) || view === 'serial') && (
                <div className={`order-3 ml-auto sm:ml-0 flex flex-wrap items-center gap-1 ${theme.card} p-1 rounded border ${theme.border} shadow-sm`}>
                  <button onClick={() => resetSim(false)} className={`p-1.5 sm:p-2 rounded ${isModified ? 'text-[#d33682] animate-pulse' : theme.textMuted} ${theme.button}`} title="Reset & Assemble"><RotateCcw className="w-3.5 h-3.5 sm:w-4 sm:h-4" /></button>
                  <button
                    onClick={() => {
                      if (view === 'trainer' && !boardPowered) return;
                      stepSim();
                    }}
                    className={`p-1.5 sm:p-2 rounded text-[#268bd2] ${theme.button} ${view === 'trainer' && !boardPowered ? 'opacity-40 cursor-not-allowed' : ''}`}
                    title="Step Forward"
                  >
                    <StepForward className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </button>
                  <button
                    onClick={() => {
                      if (view === 'trainer' && !boardPowered) return;
                      if (isRunning) {
                        setIsRunning(false);
                        return;
                      }
                      if (codeDirty) {
                        if (!ensureCanRunAsGuest()) return;
                        setShowResetDialog(true);
                        return;
                      }
                      if (programRef.current.errors.length > 0) {
                        setShowErrorTerminal(true);
                        return;
                      }
                      if (!ensureCanRunAsGuest()) return;
                      if (isGuestMode) {
                        commitGuestRuns(guestRunsRef.current + 1);
                      }
                      setIsRunning(true);
                    }}
                    className={`py-1.5 px-2.5 sm:p-2 sm:px-3 rounded flex items-center gap-1.5 font-bold text-[11px] sm:text-xs shadow-sm transition-all ${view === 'trainer' && !boardPowered ? 'opacity-40 cursor-not-allowed' : ''} ${isRunning ? 'bg-[#b58900] text-white' : `${theme.card} border ${theme.border} text-[#859900] ${theme.button}`}`}
                  >
                    {isRunning ? <><Pause className="w-3 h-3"/> PAUSE</> : <><Play className="w-3 h-3"/> RUN</>}
                  </button>
                  {isGuestMode && (
                    <button
                      type="button"
                      onClick={() => setShowUpgradePrompt(true)}
                      className={`px-1.5 sm:px-2 py-1 rounded text-[10px] font-mono font-bold border ${theme.border} ${
                        guestRunsUsed >= GUEST_RUN_LIMIT
                          ? theme.statusWarn
                          : `${theme.header} ${theme.textMuted}`
                      } ${theme.button} cursor-pointer`}
                      title={
                        guestRunsUsed >= GUEST_RUN_LIMIT
                          ? 'Free device run limit reached (10/10). Click to sign in.'
                          : `${Math.max(0, GUEST_RUN_LIMIT - guestRunsUsed)} of ${GUEST_RUN_LIMIT} free guest runs remaining on this device`
                      }
                    >
                      {Math.min(guestRunsUsed, GUEST_RUN_LIMIT)}/{GUEST_RUN_LIMIT}
                    </button>
                  )}
                  <select
                    value={speedPreset}
                    onChange={(e) => setSpeedPreset(e.target.value)}
                    className={`rounded px-1.5 py-1 text-[10px] font-mono font-bold border ${theme.border} ${theme.header} ${theme.text} outline-none`}
                    title="Simulation speed"
                  >
                    {Object.entries(SPEED_PRESETS).map(([k, v]) => (
                      <option key={k} value={k}>{v.label}</option>
                    ))}
                  </select>
                </div>
              )}
            </div>
            <div className="hidden xl:flex shrink-0 items-center gap-2">
              <button
                onClick={() => setShowErrorTerminal(true)}
                className={`p-2 rounded-full ${theme.button} ${errorEntries.length > 0 ? 'text-red-400' : theme.textMuted} transition-colors relative`}
                title="Open Error Terminal"
              >
                <TerminalSquare className="w-4 h-4" />
                {errorEntries.length > 0 && (
                  <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-red-500" />
                )}
              </button>
              <ThemePicker themeId={theme.id} onChangeTheme={setThemeId} theme={theme} />
              <AuthUI />
            </div>
          </div>
        </div>
      </header>

      <SnippetsModal
        isOpen={showSnippets}
        onClose={() => setShowSnippets(false)}
        isDark={isDarkMode}
        theme={theme}
        onLoadSnippet={handleLoadSnippet}
      />
      <ResetDialog
        isOpen={showResetDialog}
        onClose={() => setShowResetDialog(false)}
        onResetAndRun={() => {
          setShowResetDialog(false);
          resetSim(true);
        }}
        theme={theme}
      />
      <ErrorTerminal
        isOpen={showErrorTerminal}
        entries={errorEntries}
        onToggle={() => setShowErrorTerminal(false)}
        onClear={() => {
          setErrorEntries([]);
          setErrorMsg(null);
        }}
        theme={theme}
      />

      <GuestUpgradePrompt
        isOpen={showUpgradePrompt && isGuestMode}
        onClose={() => setShowUpgradePrompt(false)}
        theme={theme}
        isDarkMode={isDarkMode}
        runsUsed={guestRunsUsed}
        maxRuns={GUEST_RUN_LIMIT}
        hasClerk={isClerkConfigured}
      />

      <div className="flex min-h-0 flex-1 lg:flex-none lg:h-[calc(100dvh-8.25rem)] xl:h-[calc(100dvh-4.75rem)] lg:min-h-[540px] lg:overflow-hidden relative">
        <EmbeddedPortalSidebar
          isOpen={isPortalOpen}
          onClose={() => setIsPortalOpen(false)}
          theme={theme}
          isDarkMode={isDarkMode}
          onSelect8051={() => {
            setView('sim');
            if (typeof window !== 'undefined' && window.innerWidth < 1024) {
              setIsPortalOpen(false);
            }
          }}
        />
        <main className={`flex-1 min-w-0 overflow-y-auto lg:overflow-hidden p-2 lg:p-4 grid grid-cols-1 ${isTrainerFull ? '' : 'lg:grid-cols-2'} gap-4`}>
        <div className={isTrainerFull ? 'hidden' : 'flex flex-col min-h-0 lg:h-full'}>
          <CodeEditor
            key={editorSession}
            initialCode={editorInitialCode}
            onCodeChange={handleCodeChange}
            theme={theme}
            isDarkMode={isDarkMode}
            pc={activeLineIndex}
            errorMsg={errorMsg}
          />
        </div>

        <div className="flex flex-col gap-3 overflow-visible lg:overflow-hidden min-h-0 h-auto lg:h-full">
          {view === 'sim' && (
            <div className="flex-1 flex flex-col gap-3 overflow-visible lg:overflow-y-auto min-h-0 pr-0.5">
              <div className={`p-2 text-xs font-bold rounded flex items-center gap-2 justify-center transition-colors shrink-0 ${
                errorMsg
                  ? 'bg-red-500/15 text-red-500 border border-red-500/30'
                  : isModified
                    ? theme.statusWarn
                    : `${theme.header} ${theme.textMuted}`
              }`}>
                {errorMsg ? (
                  <button type="button" onClick={() => setShowErrorTerminal(true)} className="flex items-center gap-2 hover:underline">
                    <AlertCircle className="w-4 h-4"/> {errorMsg} (Click for log)
                  </button>
                ) : isModified ? (
                  <><AlertCircle className="w-4 h-4"/> CODE CHANGED - PRESS RESET TO RELOAD</>
                ) : (
                  <><CheckCircle className="w-4 h-4"/> SIMULATOR READY - PRESS RUN OR STEP</>
                )}
              </div>

              <div className={`${theme.card} rounded-lg shadow p-3 border ${theme.border} shrink-0`}>
                <div className={`text-xs font-bold ${theme.panelHeader} mb-2 flex items-center gap-2`}><Activity className="w-3 h-3"/> REGISTERS</div>
                <RegisterView state={cpu} theme={theme} />
              </div>

              <SerialMonitor
                cpu={cpu}
                serialLog={serialLog}
                theme={theme}
                isDarkMode={isDarkMode}
                expanded={false}
                onToggleExpand={() => setView('serial')}
                onSendSerial={handleSendSerial}
                onLatchNextRx={handleLatchNextRx}
                onClearQueue={handleClearSerialQueue}
                onClearLog={() => setSerialLog([])}
                onToggleSconBit={handleToggleSconBit}
                xtalHz={xtalHz}
                onChangeXtal={setXtalHz}
                uartClockMode={uartClockMode}
                onChangeUartClockMode={setUartClockMode}
              />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 shrink-0 lg:flex-1 lg:min-h-[160px]">
                <div className={`${theme.card} rounded-lg shadow p-3 border ${theme.border} flex flex-col min-h-[150px] overflow-hidden`}>
                  <div className="text-xs font-bold text-[#2aa198] mb-2 flex items-center gap-2 shrink-0"><Layers className="w-3 h-3"/> GPIO (Click to Toggle)</div>
                  <div className="flex-1 overflow-y-auto"><GPIOView ram={cpu.SFR} onToggle={toggleGPIO} theme={theme} isDarkMode={isDarkMode} /></div>
                </div>
                <div className={`${theme.card} rounded-lg shadow p-3 border ${theme.border} flex flex-col min-h-[150px] overflow-hidden`}>
                  <div className="flex items-center justify-between mb-2 shrink-0">
                    <div className="text-xs font-bold text-[#d33682] flex items-center gap-2"><Binary className="w-3 h-3"/> INTERNAL RAM</div>
                    <div className={`inline-flex rounded border ${theme.border} overflow-hidden text-[9px] font-mono`}>
                      <button
                        type="button"
                        onClick={() => setRamPage('lower')}
                        className={`px-1.5 py-0.5 ${ramPage === 'lower' ? theme.select : `${theme.header} ${theme.textMuted}`}`}
                      >
                        00-7F
                      </button>
                      <button
                        type="button"
                        onClick={() => setRamPage('upper')}
                        className={`px-1.5 py-0.5 ${ramPage === 'upper' ? theme.select : `${theme.header} ${theme.textMuted}`}`}
                      >
                        80-FF
                      </button>
                    </div>
                  </div>
                  <div className="flex-1 overflow-y-auto">
                    <div className="space-y-0.5 text-[10px] font-mono">
                      {Array.from({ length: 16 }).map((_, row) => {
                        const rowAddr = ramStart + row * 8;
                        return (
                          <div key={rowAddr} className="grid grid-cols-9 gap-1 items-center">
                            <span className={`${theme.textMuted} text-[9px]`}>
                              {rowAddr.toString(16).toUpperCase().padStart(2, '0')}:
                            </span>
                            {Array.from({ length: 8 }).map((__, col) => {
                              const addr = rowAddr + col;
                              const val = cpu.RAM[addr] || 0;
                              const isSp = addr === cpu.SP;
                              return (
                                <div
                                  key={addr}
                                  title={`RAM[0x${addr.toString(16).toUpperCase().padStart(2, '0')}] = 0x${val.toString(16).toUpperCase().padStart(2, '0')} (${val})${isSp ? ' [SP]' : ''}`}
                                  className={`text-center p-0.5 rounded ${
                                    isSp
                                      ? 'ring-1 ring-[#268bd2] font-bold'
                                      : ''
                                  } ${
                                    val
                                      ? `${theme.header} ${theme.accent} font-bold`
                                      : `${theme.textMuted} opacity-55`
                                  }`}
                                >
                                  {val.toString(16).toUpperCase().padStart(2, '0')}
                                </div>
                              );
                            })}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {view === 'trainer' && (
            <ProtectedFeature
              feature="Trainer Kit"
              theme={theme}
              onBack={() => setView('sim')}
            >
              <TrainerKitView
                cpu={cpu}
                program={program}
                isRunning={isRunning}
                powered={boardPowered}
                onTogglePower={handleToggleBoardPower}
                selectedKit={selectedKit}
                onSelectKit={setSelectedKit}
                expanded={trainerExpanded}
                onToggleExpand={() => setTrainerExpanded((v) => !v)}
                onReset={() => resetSim(false)}
                onStep={stepSim}
                onJumpToAddress={handleJumpToAddress}
                onRunFromAddress={handleRunFromAddress}
                onWriteRomByte={handleWriteRomByte}
                onToggleSwitch={handleToggleSwitch}
                onLoadPreset={handleLoadSnippet}
                serialLog={serialLog}
                theme={theme}
              />
            </ProtectedFeature>
          )}

          {view === 'serial' && (
            <div className="flex-1 min-h-[380px] lg:min-h-0 flex flex-col">
              <SerialMonitor
                cpu={cpu}
                serialLog={serialLog}
                theme={theme}
                isDarkMode={isDarkMode}
                expanded={true}
                onToggleExpand={() => setView('sim')}
                onSendSerial={handleSendSerial}
                onLatchNextRx={handleLatchNextRx}
                onClearQueue={handleClearSerialQueue}
                onClearLog={() => setSerialLog([])}
                onToggleSconBit={handleToggleSconBit}
                xtalHz={xtalHz}
                onChangeXtal={setXtalHz}
                uartClockMode={uartClockMode}
                onChangeUartClockMode={setUartClockMode}
              />
            </div>
          )}

          {view === 'trace' && (
            <div className={`${theme.card} rounded-lg shadow p-3 border ${theme.border} flex-1 min-h-[340px] lg:min-h-0 flex flex-col overflow-hidden`}>
              <div className="flex items-center justify-between mb-2 shrink-0">
                <div className={`text-xs font-bold ${theme.panelHeader} flex items-center gap-2`}>
                  <History className="w-3 h-3"/> EXECUTION TRACE
                  {traceLog.length > 0 && (
                    <span className={`px-1.5 py-0.5 rounded text-[9px] font-mono border ${theme.border} ${theme.header} ${theme.textMuted}`}>
                      {traceLog.length}
                    </span>
                  )}
                </div>
                {traceLog.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setTraceLog([])}
                    className={`p-1 rounded border ${theme.border} ${theme.button} ${theme.textMuted}`}
                    title="Clear trace log"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
              <TraceView trace={traceLog} theme={theme} />
            </div>
          )}

          {view === 'hex' && (
            <div className={`flex-1 min-h-[340px] lg:min-h-0 ${theme.hexBg || 'bg-[#002b36]'} rounded-lg shadow flex flex-col overflow-hidden p-4 font-mono text-sm text-[#839496]`}>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[#586e75] pb-2">
                <div className="flex items-center gap-2">
                  <span className="text-[#2aa198] font-bold">Assembled Machine Code</span>
                  <div className="inline-flex rounded border border-[#586e75] overflow-hidden text-[10px]">
                    <button
                      type="button"
                      onClick={() => setHexSubView('listing')}
                      className={`px-2 py-0.5 ${hexSubView === 'listing' ? 'bg-[#2aa198] text-white font-bold' : 'text-[#93a1a1]'}`}
                    >
                      Listing
                    </button>
                    <button
                      type="button"
                      onClick={() => setHexSubView('ihex')}
                      className={`px-2 py-0.5 ${hexSubView === 'ihex' ? 'bg-[#2aa198] text-white font-bold' : 'text-[#93a1a1]'}`}
                    >
                      Intel HEX
                    </button>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 text-[10px]">
                  <button
                    type="button"
                    onClick={handleCopyHex}
                    className="px-2 py-1 rounded border border-[#586e75] hover:bg-white/5 flex items-center gap-1 text-[#93a1a1]"
                  >
                    {hexCopied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    {hexCopied ? 'Copied' : 'Copy .hex'}
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadHex}
                    className="px-2 py-1 rounded border border-[#586e75] hover:bg-white/5 flex items-center gap-1 text-[#93a1a1]"
                  >
                    <Download className="w-3 h-3" /> Download
                  </button>
                </div>
              </div>

              {hexProgram.errors.length > 0 && (
                <div className="mb-3 p-2 rounded bg-red-950/60 border border-red-500/40 text-red-300 text-xs space-y-1">
                  {hexProgram.errors.map((err, i) => (
                    <div key={i}>Line {err.lineNumber}: {err.message}</div>
                  ))}
                </div>
              )}

              <div className="flex-1 overflow-auto space-y-1 text-xs">
                {hexSubView === 'listing' ? (
                  hexProgram.hexListing.length === 0 ? (
                    <div className="italic opacity-60">No instructions assembled.</div>
                  ) : (
                    hexProgram.hexListing.map((line, i) => (
                      <div key={i} className="flex gap-3 hover:bg-[#ffffff]/5 px-1 py-0.5 rounded">
                        <span className="text-[#b58900] shrink-0">{line.address.toString(16).toUpperCase().padStart(4, '0')}:</span>
                        <span className="text-[#2aa198] w-28 shrink-0">
                          {line.bytes.map((b) => b.toString(16).toUpperCase().padStart(2, '0')).join(' ')}
                        </span>
                        <span className="text-[#93a1a1] truncate">{line.source}</span>
                      </div>
                    ))
                  )
                ) : (
                  hexProgram.intelHex.map((rec, i) => (
                    <div key={i} className="hover:bg-[#ffffff]/5 px-1 text-[#93a1a1] select-all">
                      {rec}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          <div className={`h-8 ${theme.hexBg || 'bg-[#002b36]'} text-[#839496] rounded-md shadow-inner flex items-center px-4 text-[10px] font-mono justify-between shrink-0`}>
            <div className="flex items-center gap-2">
              <div className={`w-2 h-2 rounded-full ${isRunning ? 'bg-[#859900] animate-pulse' : 'bg-[#dc322f]'}`}></div>
              {isRunning ? 'RUNNING' : 'HALTED'}
            </div>
            <div>PC: 0x{cpu.PC.toString(16).toUpperCase().padStart(4, '0')} | CYCLES: {cpu.cycles}</div>
          </div>
        </div>
        </main>
      </div>
      <Footer theme={theme} isDarkMode={isDarkMode} />
      <Analytics />
    </div>
  );
}

import { SFR_MAP, UART_MODES } from '../data/constants.js';
import { tryParseValue } from '../utils/helpers.js';
import {
  isAcc,
  isCarry,
  isDptr,
  isReg,
  regIdx,
  isIndReg,
  indRegIdx,
  isImm,
  resolveBitOperand,
  decodeRomInstruction,
} from './assembler.js';

// PSW Flag masks
export const FLAG_CY = 0x80;
export const FLAG_AC = 0x40;
export const FLAG_F0 = 0x20;
export const FLAG_RS1 = 0x10;
export const FLAG_RS0 = 0x08;
export const FLAG_OV = 0x04;
export const FLAG_P = 0x01;

// TCON masks
export const TCON_TF1 = 0x80;
export const TCON_TR1 = 0x40;
export const TCON_TF0 = 0x20;
export const TCON_TR0 = 0x10;
export const TCON_IE1 = 0x08;
export const TCON_IT1 = 0x04;
export const TCON_IE0 = 0x02;
export const TCON_IT0 = 0x01;

// SCON masks
export const SCON_SM0 = 0x80;
export const SCON_SM1 = 0x40;
export const SCON_SM2 = 0x20;
export const SCON_REN = 0x10;
export const SCON_TB8 = 0x08;
export const SCON_RB8 = 0x04;
export const SCON_TI = 0x02;
export const SCON_RI = 0x01;

// IE / IP masks
export const IE_EA = 0x80;
export const IE_ES = 0x10;
export const IE_ET1 = 0x08;
export const IE_EX1 = 0x04;
export const IE_ET0 = 0x02;
export const IE_EX0 = 0x01;

const createInitialSfr = () => {
  const sfr = new Array(256).fill(0);
  sfr[SFR_MAP.P0] = 0xFF;
  sfr[SFR_MAP.P1] = 0xFF;
  sfr[SFR_MAP.P2] = 0xFF;
  sfr[SFR_MAP.P3] = 0xFF;
  sfr[SFR_MAP.SP] = 0x07;
  return sfr;
};

export const createInitialCpuState = (entryPc = 0x0000) => ({
  A: 0,
  B: 0,
  PSW: 0,
  SP: 0x07,
  PC: entryPc & 0xFFFF,
  DPTR: 0,
  RAM: new Array(256).fill(0),
  SFR: createInitialSfr(),
  XRAM: {},
  externalPins: { P3: 0xFF },
  cycles: 0,
  lastInstruction: 'RESET',
  activeInterrupts: [],
  serial: {
    tx: {
      active: false,
      byte: 0,
      bit9: 0,
      remainingTicks: 0,
      totalTicks: 0,
      mode: 0,
      baudRate: null,
      stalled: false,
    },
    rx: {
      active: false,
      byte: 0,
      bit9: 1,
      remainingTicks: 0,
      totalTicks: 0,
      sbuf: 0,
      overrunCount: 0,
      framingErrorCount: 0,
    },
    txSbuf: 0,
    rxQueue: [],
  },
});

const cloneCpu = (cpu) => ({
  ...cpu,
  RAM: [...cpu.RAM],
  SFR: [...cpu.SFR],
  XRAM: { ...cpu.XRAM },
  externalPins: { P3: cpu.externalPins?.P3 ?? 0xFF },
  activeInterrupts: [...(cpu.activeInterrupts || [])],
  serial: {
    tx: { ...(cpu.serial?.tx || {}) },
    rx: { ...(cpu.serial?.rx || {}) },
    txSbuf: cpu.serial?.txSbuf ?? 0,
    rxQueue: [...(cpu.serial?.rxQueue || [])],
  },
});

const setFlag = (psw, flag, value) => (value ? (psw | flag) : (psw & ~flag));

const computeParity = (acc) => {
  let ones = 0;
  for (let i = 0; i < 8; i += 1) {
    ones ^= (acc >> i) & 1;
  }
  return ones === 1;
};

const syncAccAndParity = (next, value) => {
  const val = value & 0xFF;
  next.A = val;
  next.SFR[SFR_MAP.ACC] = val;
  next.PSW = setFlag(next.PSW, FLAG_P, computeParity(val));
  next.SFR[SFR_MAP.PSW] = next.PSW;
};

const syncDptr = (next, value) => {
  const val = value & 0xFFFF;
  next.DPTR = val;
  next.SFR[SFR_MAP.DPL] = val & 0xFF;
  next.SFR[SFR_MAP.DPH] = (val >> 8) & 0xFF;
};

const writeSfr = (next, addr, value, serialEventsMeta) => {
  const val = value & 0xFF;
  if (addr === SFR_MAP.SBUF) {
    // Writing SBUF writes to TX shift buffer; does NOT overwrite RX SBUF!
    next.serial.txSbuf = val;
    if (serialEventsMeta) serialEventsMeta.wroteSbuf = true;
    return;
  }
  next.SFR[addr] = val;
  if (addr === SFR_MAP.ACC) {
    syncAccAndParity(next, val);
  } else if (addr === SFR_MAP.B) {
    next.B = val;
  } else if (addr === SFR_MAP.PSW) {
    next.PSW = setFlag(val, FLAG_P, computeParity(next.A));
    next.SFR[SFR_MAP.PSW] = next.PSW;
  } else if (addr === SFR_MAP.SP) {
    next.SP = val;
  } else if (addr === SFR_MAP.DPL) {
    next.DPTR = (next.DPTR & 0xFF00) | val;
  } else if (addr === SFR_MAP.DPH) {
    next.DPTR = (next.DPTR & 0x00FF) | (val << 8);
  }
};

const readDirect = (cpu, addr, useLatch = false) => {
  const a = addr & 0xFF;
  if (a < 0x80) return cpu.RAM[a] || 0;
  if (a === SFR_MAP.SBUF) return cpu.serial?.rx?.sbuf ?? 0;
  if (a === SFR_MAP.P3 && !useLatch) {
    return (cpu.SFR[a] || 0) & (cpu.externalPins?.P3 ?? 0xFF);
  }
  return cpu.SFR[a] || 0;
};

const writeDirect = (next, addr, val, serialEventsMeta) => {
  const a = addr & 0xFF;
  const v = val & 0xFF;
  if (a < 0x80) {
    next.RAM[a] = v;
  } else {
    writeSfr(next, a, v, serialEventsMeta);
  }
};

const readIndirect = (cpu, addr) => cpu.RAM[addr & 0xFF] || 0;
const writeIndirect = (next, addr, val) => {
  next.RAM[addr & 0xFF] = val & 0xFF;
};

const pushStack = (next, value) => {
  next.SP = (next.SP + 1) & 0xFF;
  next.RAM[next.SP] = value & 0xFF;
  next.SFR[SFR_MAP.SP] = next.SP;
};

const popStack = (next) => {
  const value = next.RAM[next.SP] || 0;
  next.SP = (next.SP - 1) & 0xFF;
  next.SFR[SFR_MAP.SP] = next.SP;
  return value;
};

export const getUartDiagnostics = (cpu, xtalHz = 11059200) => {
  const scon = cpu.SFR[SFR_MAP.SCON] || 0;
  const pcon = cpu.SFR[SFR_MAP.PCON] || 0;
  const tmod = cpu.SFR[SFR_MAP.TMOD] || 0;
  const tcon = cpu.SFR[SFR_MAP.TCON] || 0;
  const th1 = cpu.SFR[SFR_MAP.TH1] || 0;
  const tl1 = cpu.SFR[SFR_MAP.TL1] || 0;
  const ie = cpu.SFR[SFR_MAP.IE] || 0;

  const sm0 = (scon >> 7) & 1;
  const sm1 = (scon >> 6) & 1;
  const sm2 = (scon >> 5) & 1;
  const ren = (scon >> 4) & 1;
  const tb8 = (scon >> 3) & 1;
  const rb8 = (scon >> 2) & 1;
  const ti = (scon >> 1) & 1;
  const ri = scon & 1;
  const mode = (sm0 << 1) | sm1;
  const smod = (pcon >> 7) & 1;

  const t1Mode = (tmod >> 4) & 0x03;
  const t1Running = (tcon & TCON_TR1) !== 0;
  const ea = (ie & IE_EA) !== 0;
  const es = (ie & IE_ES) !== 0;

  let baudRate = null;
  let theoreticalBaud = null;
  if (mode === 0) {
    baudRate = Math.round(xtalHz / 12);
    theoreticalBaud = baudRate;
  } else if (mode === 2) {
    baudRate = Math.round(((smod ? 2 : 1) * xtalHz) / 64);
    theoreticalBaud = baudRate;
  } else {
    const reload = 256 - th1;
    if (t1Mode === 2 && reload > 0) {
      theoreticalBaud = Math.round(((smod ? 2 : 1) * xtalHz) / (32 * 12 * reload));
      if (t1Running) baudRate = theoreticalBaud;
    } else if (t1Mode === 1) {
      const counts = 65536 - ((th1 << 8) | tl1);
      if (counts > 0) {
        theoreticalBaud = Math.round(((smod ? 2 : 1) * xtalHz) / (32 * 12 * counts));
        if (t1Running) baudRate = theoreticalBaud;
      }
    }
  }

  const warnings = [];
  if ((mode === 1 || mode === 3) && !t1Running) {
    warnings.push('Timer 1 is stopped (TR1=0): UART Mode ' + mode + ' baud clock is paused.');
  }
  if ((mode === 1 || mode === 3) && t1Mode !== 2 && t1Running) {
    warnings.push(`Timer 1 is in Mode ${t1Mode} (Mode 2 auto-reload is standard for UART).`);
  }
  if (!ren) {
    warnings.push('Receiver disabled (REN=0 in SCON). Incoming RX bytes wait in queue.');
  }

  return {
    mode,
    modeInfo: UART_MODES[mode],
    scon,
    pcon,
    smod,
    sm0,
    sm1,
    sm2,
    ren,
    tb8,
    rb8,
    ti,
    ri,
    t1Mode,
    t1Running,
    th1,
    tl1,
    ea,
    es,
    xtalHz,
    baudRate,
    theoreticalBaud,
    warnings,
  };
};

const applyTimerTicks = (next, cycles) => {
  const tcon = next.SFR[SFR_MAP.TCON] || 0;
  const tmod = next.SFR[SFR_MAP.TMOD] || 0;
  let timer1Overflows = 0;

  const tickTimer = (timerIndex) => {
    const isTimer1 = timerIndex === 1;
    const t0Mode = tmod & 0x03;
    const mode = isTimer1 ? ((tmod >> 4) & 0x03) : t0Mode;
    const trBit = isTimer1 ? TCON_TR1 : TCON_TR0;
    const tfBit = isTimer1 ? TCON_TF1 : TCON_TF0;
    const tlAddr = isTimer1 ? SFR_MAP.TL1 : SFR_MAP.TL0;
    const thAddr = isTimer1 ? SFR_MAP.TH1 : SFR_MAP.TH0;

    // Timer 1 stops in Mode 3; Timer 0 Mode 3 splits TL0 (TR0/TF0) and TH0 (TR1/TF1)
    if (isTimer1 && mode === 3) return;

    if (!isTimer1 && mode === 3) {
      let tl = next.SFR[SFR_MAP.TL0] || 0;
      let th = next.SFR[SFR_MAP.TH0] || 0;
      if (tcon & TCON_TR0) {
        for (let i = 0; i < cycles; i += 1) {
          tl = (tl + 1) & 0xFF;
          if (tl === 0) next.SFR[SFR_MAP.TCON] |= TCON_TF0;
        }
      }
      if (tcon & TCON_TR1) {
        for (let i = 0; i < cycles; i += 1) {
          th = (th + 1) & 0xFF;
          if (th === 0) next.SFR[SFR_MAP.TCON] |= TCON_TF1;
        }
      }
      next.SFR[SFR_MAP.TL0] = tl;
      next.SFR[SFR_MAP.TH0] = th;
      return;
    }

    if (!(tcon & trBit)) return;

    let tl = next.SFR[tlAddr] || 0;
    let th = next.SFR[thAddr] || 0;
    let overflow = false;

    for (let i = 0; i < cycles; i += 1) {
      if (mode === 0) {
        let val = (((th & 0xFF) << 5) | (tl & 0x1F)) + 1;
        if (val > 0x1FFF) {
          val = 0;
          overflow = true;
          if (isTimer1) timer1Overflows += 1;
        }
        th = (val >> 5) & 0xFF;
        tl = val & 0x1F;
      } else if (mode === 1) {
        let val = ((th << 8) | tl) + 1;
        if (val > 0xFFFF) {
          val = 0;
          overflow = true;
          if (isTimer1) timer1Overflows += 1;
        }
        th = (val >> 8) & 0xFF;
        tl = val & 0xFF;
      } else if (mode === 2) {
        tl = (tl + 1) & 0xFF;
        if (tl === 0x00) {
          tl = th;
          overflow = true;
          if (isTimer1) timer1Overflows += 1;
        }
      }
    }

    next.SFR[tlAddr] = tl;
    next.SFR[thAddr] = th;
    if (overflow) {
      next.SFR[SFR_MAP.TCON] |= tfBit;
    }
  };

  tickTimer(0);
  tickTimer(1);
  return { timer1Overflows };
};

const stepSerialHardware = (next, cyclesUsed, timer1Overflows, serialEventsMeta, options) => {
  const { uartClockMode = 'accurate', xtalHz = 11059200 } = options || {};
  const diag = getUartDiagnostics(next, xtalHz);
  const { mode, smod, sm2, ren, t1Running } = diag;
  const events = [];

  const getFrameTicks = (targetMode) => {
    if (uartClockMode === 'fast') {
      return targetMode === 0 ? 4 : 6;
    }
    if (targetMode === 0) return 8;
    if (targetMode === 2) return Math.round((11 * (smod ? 32 : 64)) / 12);
    const frameBits = targetMode === 1 ? 10 : 11;
    return (smod ? 16 : 32) * frameBits;
  };

  const getProgressAdvance = (targetMode) => {
    if (uartClockMode === 'fast') return cyclesUsed;
    if (targetMode === 0 || targetMode === 2) return cyclesUsed;
    return timer1Overflows;
  };

  // Start new TX if SBUF was written
  if (serialEventsMeta?.wroteSbuf) {
    const totalTicks = getFrameTicks(mode);
    next.serial.tx = {
      active: true,
      byte: next.serial.txSbuf,
      bit9: (next.SFR[SFR_MAP.SCON] & SCON_TB8) ? 1 : 0,
      remainingTicks: totalTicks,
      totalTicks,
      mode,
      baudRate: diag.baudRate ?? diag.theoreticalBaud,
      stalled: uartClockMode !== 'fast' && (mode === 1 || mode === 3) && !t1Running,
    };
  }

  // Advance TX shift register
  if (next.serial.tx.active) {
    const txMode = next.serial.tx.mode;
    const isStalled = uartClockMode !== 'fast' && (txMode === 1 || txMode === 3) && !t1Running;
    next.serial.tx.stalled = isStalled;
    if (!isStalled) {
      const advance = getProgressAdvance(txMode);
      next.serial.tx.remainingTicks -= advance;
      if (next.serial.tx.remainingTicks <= 0) {
        next.serial.tx.active = false;
        next.serial.tx.remainingTicks = 0;
        next.SFR[SFR_MAP.SCON] |= SCON_TI;
        events.push({
          direction: 'TX',
          byte: next.serial.tx.byte,
          bit9: next.serial.tx.bit9,
          mode: txMode,
          cycle: next.cycles,
          baudRate: diag.baudRate ?? diag.theoreticalBaud,
        });
      }
    }
  }

  // Start next RX frame from host queue if receiver enabled & idle & RI is clear
  const riSet = (next.SFR[SFR_MAP.SCON] & SCON_RI) !== 0;
  if (!next.serial.rx.active && next.serial.rxQueue.length > 0 && ren && !riSet) {
    const nextByteItem = next.serial.rxQueue.shift();
    const totalTicks = getFrameTicks(mode);
    next.serial.rx = {
      ...next.serial.rx,
      active: true,
      byte: nextByteItem.byte & 0xFF,
      bit9: nextByteItem.bit9 ?? 1,
      remainingTicks: totalTicks,
      totalTicks,
      mode,
    };
  }

  // Advance RX shift register
  if (next.serial.rx.active) {
    const rxMode = next.serial.rx.mode ?? mode;
    const isStalled = uartClockMode !== 'fast' && (rxMode === 1 || rxMode === 3) && !t1Running;
    if (!isStalled) {
      const advance = getProgressAdvance(rxMode);
      next.serial.rx.remainingTicks -= advance;
      if (next.serial.rx.remainingTicks <= 0) {
        next.serial.rx.active = false;
        next.serial.rx.remainingTicks = 0;

        const acceptFrame = !(sm2 && (rxMode === 2 || rxMode === 3) && next.serial.rx.bit9 === 0);
        if (acceptFrame) {
          if (next.SFR[SFR_MAP.SCON] & SCON_RI) {
            next.serial.rx.overrunCount = (next.serial.rx.overrunCount || 0) + 1;
          } else {
            next.serial.rx.sbuf = next.serial.rx.byte & 0xFF;
            next.SFR[SFR_MAP.SBUF] = next.serial.rx.sbuf;
            if (rxMode === 1 || rxMode === 2 || rxMode === 3) {
              if (next.serial.rx.bit9) next.SFR[SFR_MAP.SCON] |= SCON_RB8;
              else next.SFR[SFR_MAP.SCON] &= ~SCON_RB8;
            }
            next.SFR[SFR_MAP.SCON] |= SCON_RI;
            events.push({
              direction: 'RX',
              byte: next.serial.rx.sbuf,
              bit9: next.serial.rx.bit9,
              mode: rxMode,
              cycle: next.cycles,
              baudRate: diag.baudRate ?? diag.theoreticalBaud,
            });
          }
        }
      }
    }
  }

  return events;
};

const serviceInterrupts = (next, program) => {
  const ie = next.SFR[SFR_MAP.IE] || 0;
  if (!(ie & IE_EA)) return null;

  const tcon = next.SFR[SFR_MAP.TCON] || 0;
  const scon = next.SFR[SFR_MAP.SCON] || 0;
  const ip = next.SFR[SFR_MAP.IP] || 0;

  const pending = [];
  if ((ie & IE_EX0) && (tcon & TCON_IE0)) {
    pending.push({ name: 'INT0', vector: 0x0003, clearFlag: (tcon & TCON_IT0) ? TCON_IE0 : 0, sfr: SFR_MAP.TCON, priority: (ip & IE_EX0) ? 1 : 0 });
  }
  if ((ie & IE_ET0) && (tcon & TCON_TF0)) {
    pending.push({ name: 'T0', vector: 0x000B, clearFlag: TCON_TF0, sfr: SFR_MAP.TCON, priority: (ip & IE_ET0) ? 1 : 0 });
  }
  if ((ie & IE_EX1) && (tcon & TCON_IE1)) {
    pending.push({ name: 'INT1', vector: 0x0013, clearFlag: (tcon & TCON_IT1) ? TCON_IE1 : 0, sfr: SFR_MAP.TCON, priority: (ip & IE_EX1) ? 1 : 0 });
  }
  if ((ie & IE_ET1) && (tcon & TCON_TF1)) {
    pending.push({ name: 'T1', vector: 0x001B, clearFlag: TCON_TF1, sfr: SFR_MAP.TCON, priority: (ip & IE_ET1) ? 1 : 0 });
  }
  if ((ie & IE_ES) && (scon & (SCON_RI | SCON_TI))) {
    // Hardware NEVER auto-clears RI or TI; ISR must clear in software!
    pending.push({ name: 'SER', vector: 0x0023, clearFlag: 0, sfr: SFR_MAP.SCON, priority: (ip & IE_ES) ? 1 : 0 });
  }

  if (pending.length === 0) return null;

  const currentPriority = next.activeInterrupts.length > 0
    ? Math.max(...next.activeInterrupts)
    : -1;

  // Natural 8051 polling order preserves array order for equal priority
  pending.sort((a, b) => b.priority - a.priority);
  const selected = pending[0];
  if (selected.priority <= currentPriority) return null;

  if (!program.instructions[selected.vector] && !program.writtenMask?.[selected.vector]) {
    return `Interrupt ${selected.name} triggered (vector 0x${selected.vector.toString(16).toUpperCase().padStart(4, '0')}), but no ISR code exists at ORG 0x${selected.vector.toString(16).toUpperCase().padStart(4, '0')}.`;
  }

  pushStack(next, next.PC & 0xFF);
  pushStack(next, (next.PC >> 8) & 0xFF);
  next.PC = selected.vector;
  next.activeInterrupts.push(selected.priority);
  if (selected.clearFlag) {
    next.SFR[selected.sfr] &= ~selected.clearFlag;
  }
  return null;
};

export const stepCpu = (cpu, program, options = {}) => {
  let line = program?.instructions?.[cpu.PC];
  if (!line && program?.writtenMask?.[cpu.PC]) {
    line = decodeRomInstruction(program.rom, cpu.PC);
  }
  if (!line) {
    return { nextCpu: cpu, traceEntry: null, serialEvents: [], error: null, halted: true };
  }

  const next = cloneCpu(cpu);
  const symbols = { ...(program.equSymbols || {}), ...(program.labels || {}) };
  const bitSymbols = program.bitSymbols || {};

  const bankedRegisters = Array.from({ length: 8 }, (_, i) => next.RAM[(next.PSW & 0x18) + i] || 0);
  const traceEntry = {
    pc: cpu.PC,
    inst: `${line.mnemonic}${line.operands.length ? ' ' + line.operands.join(', ') : ''}`,
    A: cpu.A.toString(16).toUpperCase().padStart(2, '0'),
    R: bankedRegisters.map((r) => r.toString(16).toUpperCase().padStart(2, '0')),
    cycles: cpu.cycles,
  };
  next.lastInstruction = traceEntry.inst;

  const serialEventsMeta = { wroteSbuf: false };
  const nextPc = (cpu.PC + line.length) & 0xFFFF;
  const op1 = line.operands[0] || '';
  const op2 = line.operands[1] || '';
  const op3 = line.operands[2] || '';

  const getRegVal = (idx) => next.RAM[(next.PSW & 0x18) + idx] || 0;
  const setRegVal = (idx, val) => { next.RAM[(next.PSW & 0x18) + idx] = val & 0xFF; };

  const resolveDirectAddr = (op) => {
    const val = tryParseValue(op, symbols, cpu.PC);
    if (val === null || Number.isNaN(val)) {
      throw new Error(`Invalid direct address or symbol: "${op}"`);
    }
    return val & 0xFF;
  };

  const resolveCodeTarget = (op) => {
    if (!op) throw new Error(`Missing jump/call target for ${line.mnemonic}`);
    const trimmed = op.trim();
    if (trimmed === '$') return cpu.PC;
    if (program.labels[trimmed] !== undefined) return program.labels[trimmed];
    if (program.labels[trimmed.toUpperCase()] !== undefined) return program.labels[trimmed.toUpperCase()];
    const val = tryParseValue(trimmed, symbols, cpu.PC);
    if (val !== null && !Number.isNaN(val)) return val & 0xFFFF;
    throw new Error(`Label "${op}" not found`);
  };

  const resolveBit = (op) => {
    const upper = op.trim().replace(/^\//, '').toUpperCase();
    if (bitSymbols[op.trim()]) return { ...bitSymbols[op.trim()], negated: op.trim().startsWith('/') };
    if (bitSymbols[upper]) return { ...bitSymbols[upper], negated: op.trim().startsWith('/') };
    const resolved = resolveBitOperand(op, symbols);
    if (!resolved) throw new Error(`Invalid bit operand: "${op}"`);
    return resolved;
  };

  const readBit = (bitInfo, useLatch = false) => {
    let byteVal = bitInfo.isSfr ? (next.SFR[bitInfo.byteAddr] || 0) : (next.RAM[bitInfo.byteAddr] || 0);
    if (bitInfo.isSfr && bitInfo.byteAddr === SFR_MAP.P3 && !useLatch) {
      byteVal &= (next.externalPins?.P3 ?? 0xFF);
    }
    const bitVal = (byteVal & bitInfo.mask) !== 0 ? 1 : 0;
    return bitInfo.negated ? (bitVal ^ 1) : bitVal;
  };

  const writeBit = (bitInfo, val) => {
    const set = val ? 1 : 0;
    if (bitInfo.isSfr) {
      const updated = set ? ((next.SFR[bitInfo.byteAddr] || 0) | bitInfo.mask) : ((next.SFR[bitInfo.byteAddr] || 0) & ~bitInfo.mask);
      writeSfr(next, bitInfo.byteAddr, updated, serialEventsMeta);
    } else {
      next.RAM[bitInfo.byteAddr] = set ? ((next.RAM[bitInfo.byteAddr] || 0) | bitInfo.mask) : ((next.RAM[bitInfo.byteAddr] || 0) & ~bitInfo.mask);
    }
  };

  const readSrc = (op, useLatch = false) => {
    if (isAcc(op)) return next.A;
    if (isReg(op)) return getRegVal(regIdx(op));
    if (isIndReg(op)) return readIndirect(next, getRegVal(indRegIdx(op)));
    if (isImm(op)) {
      const val = tryParseValue(op, symbols, cpu.PC);
      if (val === null || Number.isNaN(val)) throw new Error(`Invalid immediate value: "${op}"`);
      return val & 0xFF;
    }
    return readDirect(next, resolveDirectAddr(op), useLatch);
  };

  const writeDst = (op, val) => {
    const v = val & 0xFF;
    if (isAcc(op)) syncAccAndParity(next, v);
    else if (isReg(op)) setRegVal(regIdx(op), v);
    else if (isIndReg(op)) writeIndirect(next, getRegVal(indRegIdx(op)), v);
    else writeDirect(next, resolveDirectAddr(op), v, serialEventsMeta);
  };

  try {
    next.PC = nextPc;

    switch (line.mnemonic) {
      case 'NOP':
        break;

      case 'MOV': {
        if (isDptr(op1)) {
          const val = tryParseValue(op2, symbols, cpu.PC);
          if (val === null || Number.isNaN(val)) throw new Error(`Invalid 16-bit literal: "${op2}"`);
          syncDptr(next, val);
        } else if (isCarry(op1)) {
          const b = resolveBit(op2);
          next.PSW = setFlag(next.PSW, FLAG_CY, readBit(b) === 1);
          next.SFR[SFR_MAP.PSW] = next.PSW;
        } else if (isCarry(op2)) {
          const b = resolveBit(op1);
          writeBit(b, (next.PSW & FLAG_CY) !== 0 ? 1 : 0);
        } else {
          writeDst(op1, readSrc(op2));
        }
        break;
      }

      case 'MOVC': {
        const base = /PC/i.test(op2) ? nextPc : next.DPTR;
        const addr = (base + next.A) & 0xFFFF;
        syncAccAndParity(next, program.rom[addr] || 0);
        break;
      }

      case 'MOVX': {
        if (isAcc(op1)) {
          const addr = isIndReg(op2) ? getRegVal(indRegIdx(op2)) : next.DPTR;
          syncAccAndParity(next, next.XRAM[addr] || 0);
        } else {
          const addr = isIndReg(op1) ? getRegVal(indRegIdx(op1)) : next.DPTR;
          next.XRAM[addr] = next.A;
        }
        break;
      }

      case 'PUSH': {
        pushStack(next, readDirect(next, resolveDirectAddr(op1)));
        break;
      }

      case 'POP': {
        const val = popStack(next);
        writeDirect(next, resolveDirectAddr(op1), val, serialEventsMeta);
        break;
      }

      case 'XCH': {
        const aVal = next.A;
        const srcVal = readSrc(op2);
        syncAccAndParity(next, srcVal);
        writeDst(op2, aVal);
        break;
      }

      case 'XCHD': {
        if (!isIndReg(op2)) throw new Error(`XCHD requires @R0 or @R1, got "${op2}"`);
        const addr = getRegVal(indRegIdx(op2));
        const memVal = readIndirect(next, addr);
        const aLow = next.A & 0x0F;
        const mLow = memVal & 0x0F;
        syncAccAndParity(next, (next.A & 0xF0) | mLow);
        writeIndirect(next, addr, (memVal & 0xF0) | aLow);
        break;
      }

      case 'ADD':
      case 'ADDC': {
        const acc = next.A;
        const val = readSrc(op2);
        const cin = (line.mnemonic === 'ADDC' && (next.PSW & FLAG_CY)) ? 1 : 0;
        const sum = acc + val + cin;
        next.PSW = setFlag(next.PSW, FLAG_CY, sum > 0xFF);
        next.PSW = setFlag(next.PSW, FLAG_AC, ((acc & 0x0F) + (val & 0x0F) + cin) > 0x0F);
        next.PSW = setFlag(next.PSW, FLAG_OV, ((~(acc ^ val) & (acc ^ sum)) & 0x80) !== 0);
        syncAccAndParity(next, sum);
        break;
      }

      case 'SUBB': {
        const acc = next.A;
        const val = readSrc(op2);
        const borrow = (next.PSW & FLAG_CY) ? 1 : 0;
        const diff = acc - val - borrow;
        next.PSW = setFlag(next.PSW, FLAG_CY, diff < 0);
        next.PSW = setFlag(next.PSW, FLAG_AC, ((acc & 0x0F) - (val & 0x0F) - borrow) < 0);
        next.PSW = setFlag(next.PSW, FLAG_OV, (((acc ^ val) & (acc ^ diff)) & 0x80) !== 0);
        syncAccAndParity(next, diff);
        break;
      }

      case 'INC': {
        if (isDptr(op1)) syncDptr(next, next.DPTR + 1);
        else writeDst(op1, (readSrc(op1, true) + 1) & 0xFF);
        break;
      }

      case 'DEC': {
        writeDst(op1, (readSrc(op1, true) - 1 + 256) & 0xFF);
        break;
      }

      case 'MUL': {
        const prod = next.A * next.B;
        next.B = (prod >> 8) & 0xFF;
        next.SFR[SFR_MAP.B] = next.B;
        next.PSW = setFlag(next.PSW, FLAG_CY, false);
        next.PSW = setFlag(next.PSW, FLAG_OV, prod > 0xFF);
        syncAccAndParity(next, prod);
        break;
      }

      case 'DIV': {
        next.PSW = setFlag(next.PSW, FLAG_CY, false);
        if (next.B === 0) {
          next.PSW = setFlag(next.PSW, FLAG_OV, true);
          next.SFR[SFR_MAP.PSW] = next.PSW;
        } else {
          const quot = Math.floor(next.A / next.B);
          const rem = next.A % next.B;
          next.B = rem;
          next.SFR[SFR_MAP.B] = rem;
          next.PSW = setFlag(next.PSW, FLAG_OV, false);
          syncAccAndParity(next, quot);
        }
        break;
      }

      case 'DA': {
        let a = next.A;
        let cy = (next.PSW & FLAG_CY) !== 0;
        const ac = (next.PSW & FLAG_AC) !== 0;
        if ((a & 0x0F) > 9 || ac) {
          const tmp = a + 6;
          if (tmp > 0xFF) cy = true;
          a = tmp & 0xFF;
        }
        if ((a >> 4) > 9 || cy) {
          const tmp = a + 0x60;
          if (tmp > 0xFF) cy = true;
          a = tmp & 0xFF;
        }
        next.PSW = setFlag(next.PSW, FLAG_CY, cy);
        syncAccAndParity(next, a);
        break;
      }

      case 'ANL':
      case 'ORL':
      case 'XRL': {
        if (isCarry(op1)) {
          const bVal = readBit(resolveBit(op2));
          const cVal = (next.PSW & FLAG_CY) ? 1 : 0;
          const res = line.mnemonic === 'ANL' ? (cVal & bVal) : (cVal | bVal);
          next.PSW = setFlag(next.PSW, FLAG_CY, res === 1);
          next.SFR[SFR_MAP.PSW] = next.PSW;
        } else {
          const lhs = readSrc(op1, true);
          const rhs = readSrc(op2);
          const res = line.mnemonic === 'ANL' ? (lhs & rhs) : line.mnemonic === 'ORL' ? (lhs | rhs) : (lhs ^ rhs);
          writeDst(op1, res);
        }
        break;
      }

      case 'CLR': {
        if (isAcc(op1)) {
          syncAccAndParity(next, 0);
        } else if (isCarry(op1)) {
          next.PSW = setFlag(next.PSW, FLAG_CY, false);
          next.SFR[SFR_MAP.PSW] = next.PSW;
        } else {
          writeBit(resolveBit(op1), 0);
        }
        break;
      }

      case 'SETB': {
        if (isCarry(op1)) {
          next.PSW = setFlag(next.PSW, FLAG_CY, true);
          next.SFR[SFR_MAP.PSW] = next.PSW;
        } else {
          writeBit(resolveBit(op1), 1);
        }
        break;
      }

      case 'CPL': {
        if (isAcc(op1)) {
          syncAccAndParity(next, (~next.A) & 0xFF);
        } else if (isCarry(op1)) {
          next.PSW ^= FLAG_CY;
          next.SFR[SFR_MAP.PSW] = next.PSW;
        } else {
          const b = resolveBit(op1);
          writeBit(b, readBit(b, true) ^ 1);
        }
        break;
      }

      case 'RL': {
        const msb = (next.A >> 7) & 1;
        syncAccAndParity(next, ((next.A << 1) | msb) & 0xFF);
        break;
      }

      case 'RLC': {
        const msb = (next.A >> 7) & 1;
        const cy = (next.PSW & FLAG_CY) ? 1 : 0;
        next.PSW = setFlag(next.PSW, FLAG_CY, msb === 1);
        syncAccAndParity(next, ((next.A << 1) | cy) & 0xFF);
        break;
      }

      case 'RR': {
        const lsb = next.A & 1;
        syncAccAndParity(next, ((next.A >> 1) | (lsb << 7)) & 0xFF);
        break;
      }

      case 'RRC': {
        const lsb = next.A & 1;
        const cy = (next.PSW & FLAG_CY) ? 1 : 0;
        next.PSW = setFlag(next.PSW, FLAG_CY, lsb === 1);
        syncAccAndParity(next, ((next.A >> 1) | (cy << 7)) & 0xFF);
        break;
      }

      case 'SWAP': {
        syncAccAndParity(next, ((next.A & 0x0F) << 4) | ((next.A & 0xF0) >> 4));
        break;
      }

      case 'SJMP':
      case 'LJMP':
      case 'AJMP': {
        next.PC = resolveCodeTarget(op1);
        break;
      }

      case 'JMP': {
        next.PC = /@A\s*\+\s*DPTR/i.test(op1)
          ? ((next.DPTR + next.A) & 0xFFFF)
          : resolveCodeTarget(op1);
        break;
      }

      case 'JZ': {
        if (next.A === 0) next.PC = resolveCodeTarget(op1);
        break;
      }

      case 'JNZ': {
        if (next.A !== 0) next.PC = resolveCodeTarget(op1);
        break;
      }

      case 'JC': {
        if ((next.PSW & FLAG_CY) !== 0) next.PC = resolveCodeTarget(op1);
        break;
      }

      case 'JNC': {
        if ((next.PSW & FLAG_CY) === 0) next.PC = resolveCodeTarget(op1);
        break;
      }

      case 'JB': {
        if (readBit(resolveBit(op1)) === 1) next.PC = resolveCodeTarget(op2);
        break;
      }

      case 'JNB': {
        if (readBit(resolveBit(op1)) === 0) next.PC = resolveCodeTarget(op2);
        break;
      }

      case 'JBC': {
        const b = resolveBit(op1);
        if (readBit(b) === 1) {
          writeBit(b, 0);
          next.PC = resolveCodeTarget(op2);
        }
        break;
      }

      case 'CJNE': {
        const v1 = readSrc(op1);
        const v2 = readSrc(op2);
        next.PSW = setFlag(next.PSW, FLAG_CY, v1 < v2);
        next.SFR[SFR_MAP.PSW] = next.PSW;
        if (v1 !== v2) next.PC = resolveCodeTarget(op3);
        break;
      }

      case 'DJNZ': {
        const v = (readSrc(op1, true) - 1 + 256) & 0xFF;
        writeDst(op1, v);
        if (v !== 0) next.PC = resolveCodeTarget(op2);
        break;
      }

      case 'ACALL':
      case 'LCALL': {
        const target = resolveCodeTarget(op1);
        pushStack(next, nextPc & 0xFF);
        pushStack(next, (nextPc >> 8) & 0xFF);
        next.PC = target;
        break;
      }

      case 'RET': {
        const high = popStack(next);
        const low = popStack(next);
        next.PC = ((high << 8) | low) & 0xFFFF;
        break;
      }

      case 'RETI': {
        const high = popStack(next);
        const low = popStack(next);
        next.PC = ((high << 8) | low) & 0xFFFF;
        if (next.activeInterrupts.length > 0) next.activeInterrupts.pop();
        break;
      }

      default:
        throw new Error(`Unsupported instruction: "${line.mnemonic}"`);
    }

    const cyclesUsed = line.cycles || 1;
    next.cycles += cyclesUsed;
    const { timer1Overflows } = applyTimerTicks(next, cyclesUsed);
    const serialEvents = stepSerialHardware(next, cyclesUsed, timer1Overflows, serialEventsMeta, options);
    const intError = serviceInterrupts(next, program);

    if (intError) {
      return { nextCpu: next, traceEntry, serialEvents, error: intError, halted: true };
    }

    return { nextCpu: next, traceEntry, serialEvents, error: null, halted: false };
  } catch (err) {
    return {
      nextCpu: cpu,
      traceEntry,
      serialEvents: [],
      error: err instanceof Error ? err.message : String(err),
      halted: true,
    };
  }
};

export const enqueueSerialRx = (cpu, items) => {
  if (!items || items.length === 0) return cpu;
  const next = cloneCpu(cpu);
  next.serial.rxQueue.push(...items);
  return next;
};

export const clearSerialRxQueue = (cpu) => {
  const next = cloneCpu(cpu);
  next.serial.rxQueue = [];
  return next;
};

// Force-latch the next RX queue byte directly into SBUF & set RI=1 (for instant/step testing)
export const latchNextRxImmediately = (cpu) => {
  if (!cpu.serial?.rxQueue?.length) return { nextCpu: cpu, event: null };
  const next = cloneCpu(cpu);
  const scon = next.SFR[SFR_MAP.SCON] || 0;
  const mode = ((scon >> 7) & 1) << 1 | ((scon >> 6) & 1);
  const item = next.serial.rxQueue.shift();
  next.serial.rx.active = false;
  next.serial.rx.remainingTicks = 0;
  next.serial.rx.sbuf = item.byte & 0xFF;
  next.SFR[SFR_MAP.SBUF] = next.serial.rx.sbuf;
  if (mode >= 1) {
    if (item.bit9) next.SFR[SFR_MAP.SCON] |= SCON_RB8;
    else next.SFR[SFR_MAP.SCON] &= ~SCON_RB8;
  }
  next.SFR[SFR_MAP.SCON] |= SCON_RI;
  return {
    nextCpu: next,
    event: {
      direction: 'RX',
      byte: next.serial.rx.sbuf,
      bit9: item.bit9 ?? 1,
      mode,
      cycle: next.cycles,
      baudRate: null,
    },
  };
};

export const toggleSconBit = (cpu, bitMask) => {
  const next = cloneCpu(cpu);
  next.SFR[SFR_MAP.SCON] ^= bitMask;
  return next;
};

export const toggleGpioPin = (cpu, addr, bit) => {
  const next = cloneCpu(cpu);
  const mask = 1 << bit;
  const prevPin = (next.SFR[addr] & mask) ? 1 : 0;
  next.SFR[addr] ^= mask;
  const nextPin = (next.SFR[addr] & mask) ? 1 : 0;

  // Model falling-edge / low-level INT0 (P3.2) and INT1 (P3.3)
  if (addr === SFR_MAP.P3 && bit === 2) {
    const it0 = (next.SFR[SFR_MAP.TCON] & TCON_IT0) !== 0;
    if ((it0 && prevPin === 1 && nextPin === 0) || (!it0 && nextPin === 0)) {
      next.SFR[SFR_MAP.TCON] |= TCON_IE0;
    } else if (!it0 && nextPin === 1) {
      next.SFR[SFR_MAP.TCON] &= ~TCON_IE0;
    }
  }
  if (addr === SFR_MAP.P3 && bit === 3) {
    const it1 = (next.SFR[SFR_MAP.TCON] & TCON_IT1) !== 0;
    if ((it1 && prevPin === 1 && nextPin === 0) || (!it1 && nextPin === 0)) {
      next.SFR[SFR_MAP.TCON] |= TCON_IE1;
    } else if (!it1 && nextPin === 1) {
      next.SFR[SFR_MAP.TCON] &= ~TCON_IE1;
    }
  }
  return next;
};

export const toggleExternalP3Switch = (cpu, bit) => {
  const next = cloneCpu(cpu);
  const mask = 1 << bit;
  const prevPin = ((next.externalPins?.P3 ?? 0xFF) & mask) ? 1 : 0;
  next.externalPins.P3 = (next.externalPins?.P3 ?? 0xFF) ^ mask;
  const nextPin = (next.externalPins.P3 & mask) ? 1 : 0;

  if (bit === 2) {
    const it0 = (next.SFR[SFR_MAP.TCON] & TCON_IT0) !== 0;
    if ((it0 && prevPin === 1 && nextPin === 0) || (!it0 && nextPin === 0)) {
      next.SFR[SFR_MAP.TCON] |= TCON_IE0;
    } else if (!it0 && nextPin === 1) {
      next.SFR[SFR_MAP.TCON] &= ~TCON_IE0;
    }
  }
  if (bit === 3) {
    const it1 = (next.SFR[SFR_MAP.TCON] & TCON_IT1) !== 0;
    if ((it1 && prevPin === 1 && nextPin === 0) || (!it1 && nextPin === 0)) {
      next.SFR[SFR_MAP.TCON] |= TCON_IE1;
    } else if (!it1 && nextPin === 1) {
      next.SFR[SFR_MAP.TCON] &= ~TCON_IE1;
    }
  }
  return next;
};

export const formatByteDisplay = (byte) => {
  const b = byte & 0xFF;
  const hex = `0x${b.toString(16).toUpperCase().padStart(2, '0')}`;
  const bin = b.toString(2).padStart(8, '0');
  const controlNames = {
    0x00: 'NUL',
    0x07: 'BEL',
    0x08: 'BS',
    0x09: 'TAB',
    0x0A: 'LF (\\n)',
    0x0D: 'CR (\\r)',
    0x1B: 'ESC',
    0x7F: 'DEL',
  };
  let ascii = '';
  let isPrintable = false;
  if (b >= 0x20 && b <= 0x7E) {
    ascii = String.fromCharCode(b);
    isPrintable = true;
  } else if (controlNames[b]) {
    ascii = controlNames[b];
  } else {
    ascii = `<${hex}>`;
  }
  return { byte: b, hex, bin, ascii, isPrintable };
};

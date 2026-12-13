import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  Play,
  Pause,
  StepForward,
  RotateCcw,
  Cpu,
  Code2,
  Terminal,
  Volume2,
  VolumeX,
  Zap,
  CircuitBoard,
  CheckCircle2,
  AlertCircle,
  Info,
  Sliders,
} from 'lucide-react';

/* ============================================================================
 * 1. 8051 HARDWARE CONSTANTS & SEVEN-SEGMENT ENCODING
 * ============================================================================ */

const HEX_TO_7SEG = [
  0x3f, // 0
  0x06, // 1
  0x5b, // 2
  0x4f, // 3
  0x66, // 4
  0x6d, // 5
  0x7d, // 6
  0x07, // 7
  0x7f, // 8
  0x6f, // 9
  0x77, // A
  0x7c, // b
  0x39, // C
  0x5e, // d
  0x79, // E
  0x71, // F
];

const SFR = {
  P0: 0x80,
  SP: 0x81,
  DPL: 0x82,
  DPH: 0x83,
  TCON: 0x88,
  TMOD: 0x89,
  TL0: 0x8a,
  TL1: 0x8b,
  TH0: 0x8c,
  TH1: 0x8d,
  P1: 0x90,
  SCON: 0x98,
  SBUF: 0x99,
  P2: 0xa0,
  IE: 0xa8,
  P3: 0xb0,
  PSW: 0xd0,
  ACC: 0xe0,
  B: 0xf0,
};

const SFR_NAME_MAP = {
  P0: SFR.P0,
  SP: SFR.SP,
  DPL: SFR.DPL,
  DPH: SFR.DPH,
  TCON: SFR.TCON,
  TMOD: SFR.TMOD,
  TL0: SFR.TL0,
  TL1: SFR.TL1,
  TH0: SFR.TH0,
  TH1: SFR.TH1,
  P1: SFR.P1,
  SCON: SFR.SCON,
  SBUF: SFR.SBUF,
  P2: SFR.P2,
  IE: SFR.IE,
  P3: SFR.P3,
  PSW: SFR.PSW,
  ACC: SFR.ACC,
  A: SFR.ACC,
  B: SFR.B,
};

const BIT_NAME_MAP = {
  CY: 0xd7,
  C: 0xd7,
  AC: 0xd6,
  F0: 0xd5,
  RS1: 0xd4,
  RS0: 0xd3,
  OV: 0xd2,
  P: 0xd0,
  TF1: 0x8f,
  TR1: 0x8e,
  TF0: 0x8d,
  TR0: 0x8c,
  TI: 0x99,
  RI: 0x98,
};

function toHex(val, digits = 2) {
  return ((val >>> 0) & ((1 << (digits * 4)) - 1))
    .toString(16)
    .toUpperCase()
    .padStart(digits, '0');
}

/* ============================================================================
 * 2. 8051 ASSEMBLER (Two-Pass Real Opcode Generator)
 * ============================================================================ */

function parseNumber(raw, symbols = {}) {
  if (!raw) return null;
  const s = raw.trim().toUpperCase();
  if (symbols[s] !== undefined) return symbols[s];
  if (SFR_NAME_MAP[s] !== undefined) return SFR_NAME_MAP[s];
  if (/^0X[0-9A-F]+$/.test(s)) return parseInt(s.slice(2), 16);
  if (/^[0-9][0-9A-F]*H$/.test(s)) return parseInt(s.slice(0, -1), 16);
  if (/^[01]+B$/.test(s)) return parseInt(s.slice(0, -1), 2);
  if (/^'.'$/.test(raw.trim())) return raw.trim().charCodeAt(1);
  if (/^\d+$/.test(s)) return parseInt(s, 10);
  return null;
}

function parseBitAddress(raw, symbols = {}) {
  const s = raw.trim().toUpperCase();
  if (BIT_NAME_MAP[s] !== undefined) return BIT_NAME_MAP[s];
  const m = s.match(/^(P[0-3]|ACC|A|B|PSW|TCON|SCON|IE)\.([0-7])$/);
  if (m) {
    const base = SFR_NAME_MAP[m[1]];
    return base + parseInt(m[2], 10);
  }
  return parseNumber(s, symbols);
}

function assemble8051(source) {
  const lines = source.split(/\r?\n/);
  const symbols = {};
  const parsedLines = [];
  const errors = [];

  // Pass 0: strip comments, collect EQU and labels, estimate instruction lengths
  let loc = 0x0000;
  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i];
    const clean = rawLine.split(';')[0].trim();
    if (!clean) continue;

    // EQU directive
    const equMatch = clean.match(/^([A-Za-z_][A-Za-z0-9_]*)\s+EQU\s+(.+)$/i);
    if (equMatch) {
      const val = parseNumber(equMatch[2], symbols);
      if (val === null) {
        errors.push(`Line ${i + 1}: Invalid EQU value "${equMatch[2]}"`);
      } else {
        symbols[equMatch[1].toUpperCase()] = val;
      }
      continue;
    }

    let rest = clean;
    const labelMatch = rest.match(/^([A-Za-z_][A-Za-z0-9_]*):(.*)$/);
    if (labelMatch) {
      symbols[labelMatch[1].toUpperCase()] = loc;
      rest = labelMatch[2].trim();
      if (!rest) continue;
    }

    const parts = rest.match(/^([A-Za-z]+)(?:\s+(.*))?$/);
    if (!parts) {
      errors.push(`Line ${i + 1}: Syntax error "${clean}"`);
      continue;
    }
    const mnem = parts[1].toUpperCase();
    const argStr = parts[2] ? parts[2].trim() : '';
    const args = argStr
      ? argStr.split(',').map((a) => a.trim())
      : [];

    if (mnem === 'ORG') {
      const addr = parseNumber(args[0], symbols);
      if (addr === null) {
        errors.push(`Line ${i + 1}: Invalid ORG address "${args[0]}"`);
      } else {
        loc = addr & 0xffff;
      }
      continue;
    }
    if (mnem === 'END') break;

    if (mnem === 'DB') {
      const len = args.reduce((acc, item) => {
        if (/^".*"$/.test(item)) return acc + item.length - 2;
        return acc + 1;
      }, 0);
      parsedLines.push({ line: i + 1, addr: loc, mnem, args, raw: clean });
      loc = (loc + len) & 0xffff;
      continue;
    }

    const size = estimateInstructionSize(mnem, args);
    if (size === 0) {
      errors.push(`Line ${i + 1}: Unsupported instruction "${clean}"`);
      continue;
    }
    parsedLines.push({ line: i + 1, addr: loc, mnem, args, raw: clean });
    loc = (loc + size) & 0xffff;
  }

  // Pass 2: emit actual machine code bytes
  const segments = [];
  const listing = [];

  for (const item of parsedLines) {
    const { line, addr, mnem, args, raw } = item;
    if (mnem === 'DB') {
      const bytes = [];
      for (const a of args) {
        if (/^".*"$/.test(a)) {
          const str = a.slice(1, -1);
          for (let c = 0; c < str.length; c++) bytes.push(str.charCodeAt(c) & 0xff);
        } else {
          const v = parseNumber(a, symbols);
          if (v === null) {
            errors.push(`Line ${line}: Invalid DB byte "${a}"`);
            bytes.push(0);
          } else {
            bytes.push(v & 0xff);
          }
        }
      }
      segments.push({ addr, bytes });
      listing.push({ line, addr, bytes, raw });
      continue;
    }

    const res = encodeInstruction(mnem, args, addr, symbols);
    if (res.error) {
      errors.push(`Line ${line}: ${res.error}`);
    } else {
      segments.push({ addr, bytes: res.bytes });
      listing.push({ line, addr, bytes: res.bytes, raw });
    }
  }

  return {
    ok: errors.length === 0,
    errors,
    segments,
    listing,
    startAddr: listing.length > 0 ? listing[0].addr : 0x0000,
    symbols,
  };
}

function isReg(s) {
  return /^R[0-7]$/i.test(s || '');
}
function isInd(s) {
  return /^@R[01]$/i.test(s || '');
}
function isImm(s) {
  return (s || '').startsWith('#');
}

function estimateInstructionSize(mnem, args) {
  const a0 = (args[0] || '').toUpperCase();
  const a1 = (args[1] || '').toUpperCase();
  switch (mnem) {
    case 'NOP':
    case 'RET':
    case 'RETI':
    case 'RL':
    case 'RR':
    case 'RLC':
    case 'RRC':
    case 'SWAP':
    case 'DA':
    case 'MUL':
    case 'DIV':
      return 1;
    case 'CLR':
    case 'CPL':
    case 'SETB':
      return a0 === 'A' || a0 === 'C' ? 1 : 2;
    case 'INC':
    case 'DEC':
      return a0 === 'A' || a0 === 'DPTR' || isReg(a0) || isInd(a0) ? 1 : 2;
    case 'PUSH':
    case 'POP':
      return 2;
    case 'MOV':
      if (a0 === 'DPTR' && isImm(a1)) return 3;
      if (a0 === 'A') {
        if (isReg(a1) || isInd(a1)) return 1;
        return 2;
      }
      if (isReg(a0) || isInd(a0)) {
        if (a1 === 'A') return 1;
        return 2;
      }
      if (a0 === 'C' || a1 === 'C') return 2;
      if (a1 === 'A' || isReg(a1) || isInd(a1)) return 2;
      return 3; // MOV direct, #imm or MOV direct, direct
    case 'MOVC':
    case 'MOVX':
      return 1;
    case 'XCH':
      return isReg(a1) || isInd(a1) ? 1 : 2;
    case 'ADD':
    case 'ADDC':
    case 'SUBB':
      return isReg(a1) || isInd(a1) ? 1 : 2;
    case 'ANL':
    case 'ORL':
    case 'XRL':
      if (a0 === 'A') return isReg(a1) || isInd(a1) ? 1 : 2;
      if (a1 === 'A') return 2;
      return 3;
    case 'SJMP':
    case 'JZ':
    case 'JNZ':
    case 'JC':
    case 'JNC':
    case 'AJMP':
    case 'ACALL':
      return 2;
    case 'LJMP':
    case 'LCALL':
      return 3;
    case 'DJNZ':
      return isReg(a0) ? 2 : 3;
    case 'CJNE':
    case 'JB':
    case 'JNB':
    case 'JBC':
      return 3;
    default:
      return 0;
  }
}

function relOffset(target, nextPc) {
  const diff = target - nextPc;
  if (diff < -128 || diff > 127) return null;
  return diff & 0xff;
}

function encodeInstruction(mnem, args, addr, symbols) {
  const a0 = (args[0] || '').toUpperCase();
  const a1 = (args[1] || '').toUpperCase();
  const a2 = (args[2] || '').toUpperCase();
  const imm = (s) => parseNumber(s.slice(1), symbols);
  const dir = (s) => parseNumber(s, symbols);
  const reg = (s) => parseInt(s[1], 10);
  const ind = (s) => parseInt(s[2], 10);

  if (mnem === 'NOP') return { bytes: [0x00] };
  if (mnem === 'RET') return { bytes: [0x22] };
  if (mnem === 'RETI') return { bytes: [0x32] };
  if (mnem === 'RL' && a0 === 'A') return { bytes: [0x23] };
  if (mnem === 'RR' && a0 === 'A') return { bytes: [0x03] };
  if (mnem === 'RLC' && a0 === 'A') return { bytes: [0x33] };
  if (mnem === 'RRC' && a0 === 'A') return { bytes: [0x13] };
  if (mnem === 'SWAP' && a0 === 'A') return { bytes: [0xc4] };
  if (mnem === 'DA' && a0 === 'A') return { bytes: [0xd4] };
  if (mnem === 'MUL' && a0 === 'AB') return { bytes: [0xa4] };
  if (mnem === 'DIV' && a0 === 'AB') return { bytes: [0x84] };

  if (mnem === 'CLR') {
    if (a0 === 'A') return { bytes: [0xe4] };
    if (a0 === 'C') return { bytes: [0xc3] };
    const b = parseBitAddress(a0, symbols);
    if (b === null) return { error: `Invalid bit "${args[0]}"` };
    return { bytes: [0xc2, b & 0xff] };
  }
  if (mnem === 'CPL') {
    if (a0 === 'A') return { bytes: [0xf4] };
    if (a0 === 'C') return { bytes: [0xb3] };
    const b = parseBitAddress(a0, symbols);
    if (b === null) return { error: `Invalid bit "${args[0]}"` };
    return { bytes: [0xb2, b & 0xff] };
  }
  if (mnem === 'SETB') {
    if (a0 === 'C') return { bytes: [0xd3] };
    const b = parseBitAddress(a0, symbols);
    if (b === null) return { error: `Invalid bit "${args[0]}"` };
    return { bytes: [0xd2, b & 0xff] };
  }

  if (mnem === 'INC') {
    if (a0 === 'A') return { bytes: [0x04] };
    if (a0 === 'DPTR') return { bytes: [0xa3] };
    if (isReg(a0)) return { bytes: [0x08 + reg(a0)] };
    if (isInd(a0)) return { bytes: [0x06 + ind(a0)] };
    const d = dir(a0);
    if (d === null) return { error: `Invalid direct "${args[0]}"` };
    return { bytes: [0x05, d & 0xff] };
  }
  if (mnem === 'DEC') {
    if (a0 === 'A') return { bytes: [0x14] };
    if (isReg(a0)) return { bytes: [0x18 + reg(a0)] };
    if (isInd(a0)) return { bytes: [0x16 + ind(a0)] };
    const d = dir(a0);
    if (d === null) return { error: `Invalid direct "${args[0]}"` };
    return { bytes: [0x15, d & 0xff] };
  }

  if (mnem === 'PUSH') {
    const d = dir(a0);
    if (d === null) return { error: `Invalid PUSH target "${args[0]}"` };
    return { bytes: [0xc0, d & 0xff] };
  }
  if (mnem === 'POP') {
    const d = dir(a0);
    if (d === null) return { error: `Invalid POP target "${args[0]}"` };
    return { bytes: [0xd0, d & 0xff] };
  }

  if (mnem === 'MOV') {
    if (a0 === 'DPTR' && isImm(a1)) {
      const v = imm(a1);
      if (v === null) return { error: `Invalid 16-bit immediate "${args[1]}"` };
      return { bytes: [0x90, (v >> 8) & 0xff, v & 0xff] };
    }
    if (a0 === 'A') {
      if (isReg(a1)) return { bytes: [0xe8 + reg(a1)] };
      if (isInd(a1)) return { bytes: [0xe6 + ind(a1)] };
      if (isImm(a1)) {
        const v = imm(a1);
        if (v === null) return { error: `Invalid immediate "${args[1]}"` };
        return { bytes: [0x74, v & 0xff] };
      }
      const d = dir(a1);
      if (d === null) return { error: `Invalid direct "${args[1]}"` };
      return { bytes: [0xe5, d & 0xff] };
    }
    if (isReg(a0)) {
      const r = reg(a0);
      if (a1 === 'A') return { bytes: [0xf8 + r] };
      if (isImm(a1)) {
        const v = imm(a1);
        if (v === null) return { error: `Invalid immediate "${args[1]}"` };
        return { bytes: [0x78 + r, v & 0xff] };
      }
      const d = dir(a1);
      if (d === null) return { error: `Invalid direct "${args[1]}"` };
      return { bytes: [0xa8 + r, d & 0xff] };
    }
    if (isInd(a0)) {
      const r = ind(a0);
      if (a1 === 'A') return { bytes: [0xf6 + r] };
      if (isImm(a1)) {
        const v = imm(a1);
        if (v === null) return { error: `Invalid immediate "${args[1]}"` };
        return { bytes: [0x76 + r, v & 0xff] };
      }
      const d = dir(a1);
      if (d === null) return { error: `Invalid direct "${args[1]}"` };
      return { bytes: [0xa6 + r, d & 0xff] };
    }
    if (a0 === 'C') {
      const b = parseBitAddress(a1, symbols);
      if (b === null) return { error: `Invalid bit "${args[1]}"` };
      return { bytes: [0xa2, b & 0xff] };
    }
    if (a1 === 'C') {
      const b = parseBitAddress(a0, symbols);
      if (b === null) return { error: `Invalid bit "${args[0]}"` };
      return { bytes: [0x92, b & 0xff] };
    }
    const d0 = dir(a0);
    if (d0 === null) return { error: `Invalid destination "${args[0]}"` };
    if (a1 === 'A') return { bytes: [0xf5, d0 & 0xff] };
    if (isReg(a1)) return { bytes: [0x88 + reg(a1), d0 & 0xff] };
    if (isInd(a1)) return { bytes: [0x86 + ind(a1), d0 & 0xff] };
    if (isImm(a1)) {
      const v = imm(a1);
      if (v === null) return { error: `Invalid immediate "${args[1]}"` };
      return { bytes: [0x75, d0 & 0xff, v & 0xff] };
    }
    const d1 = dir(a1);
    if (d1 === null) return { error: `Invalid source "${args[1]}"` };
    return { bytes: [0x85, d1 & 0xff, d0 & 0xff] };
  }

  if (mnem === 'MOVC') {
    if (a0 === 'A' && a1 === '@A+DPTR') return { bytes: [0x93] };
    if (a0 === 'A' && a1 === '@A+PC') return { bytes: [0x83] };
    return { error: `Invalid MOVC operands` };
  }
  if (mnem === 'MOVX') {
    if (a0 === 'A' && a1 === '@DPTR') return { bytes: [0xe0] };
    if (a0 === '@DPTR' && a1 === 'A') return { bytes: [0xf0] };
    if (a0 === 'A' && isInd(a1)) return { bytes: [0xe2 + ind(a1)] };
    if (isInd(a0) && a1 === 'A') return { bytes: [0xf2 + ind(a0)] };
    return { error: `Invalid MOVX operands` };
  }

  if (mnem === 'XCH' && a0 === 'A') {
    if (isReg(a1)) return { bytes: [0xc8 + reg(a1)] };
    if (isInd(a1)) return { bytes: [0xc6 + ind(a1)] };
    const d = dir(a1);
    if (d === null) return { error: `Invalid XCH operand "${args[1]}"` };
    return { bytes: [0xc5, d & 0xff] };
  }

  const aluBase = { ADD: 0x20, ADDC: 0x30, SUBB: 0x90 };
  if (aluBase[mnem] !== undefined && a0 === 'A') {
    const base = aluBase[mnem];
    if (isReg(a1)) return { bytes: [base + 0x08 + reg(a1)] };
    if (isInd(a1)) return { bytes: [base + 0x06 + ind(a1)] };
    if (isImm(a1)) {
      const v = imm(a1);
      if (v === null) return { error: `Invalid immediate "${args[1]}"` };
      return { bytes: [base + 0x04, v & 0xff] };
    }
    const d = dir(a1);
    if (d === null) return { error: `Invalid direct "${args[1]}"` };
    return { bytes: [base + 0x05, d & 0xff] };
  }

  const logicBase = { ANL: 0x50, ORL: 0x40, XRL: 0x60 };
  if (logicBase[mnem] !== undefined) {
    const base = logicBase[mnem];
    if (a0 === 'A') {
      if (isReg(a1)) return { bytes: [base + 0x08 + reg(a1)] };
      if (isInd(a1)) return { bytes: [base + 0x06 + ind(a1)] };
      if (isImm(a1)) {
        const v = imm(a1);
        if (v === null) return { error: `Invalid immediate "${args[1]}"` };
        return { bytes: [base + 0x04, v & 0xff] };
      }
      const d = dir(a1);
      if (d === null) return { error: `Invalid direct "${args[1]}"` };
      return { bytes: [base + 0x05, d & 0xff] };
    }
    const d0 = dir(a0);
    if (d0 === null) return { error: `Invalid direct "${args[0]}"` };
    if (a1 === 'A') return { bytes: [base + 0x02, d0 & 0xff] };
    if (isImm(a1)) {
      const v = imm(a1);
      if (v === null) return { error: `Invalid immediate "${args[1]}"` };
      return { bytes: [base + 0x03, d0 & 0xff, v & 0xff] };
    }
    return { error: `Invalid ${mnem} operands` };
  }

  const relBranch = { SJMP: 0x80, JZ: 0x60, JNZ: 0x70, JC: 0x40, JNC: 0x50 };
  if (relBranch[mnem] !== undefined) {
    const target = parseNumber(a0, symbols);
    if (target === null) return { error: `Unknown label "${args[0]}"` };
    const off = relOffset(target, addr + 2);
    if (off === null) return { error: `Branch target "${args[0]}" out of range` };
    return { bytes: [relBranch[mnem], off] };
  }

  if (mnem === 'LJMP' || mnem === 'LCALL') {
    const target = parseNumber(a0, symbols);
    if (target === null) return { error: `Unknown target "${args[0]}"` };
    return { bytes: [mnem === 'LJMP' ? 0x02 : 0x12, (target >> 8) & 0xff, target & 0xff] };
  }

  if (mnem === 'AJMP' || mnem === 'ACALL') {
    const target = parseNumber(a0, symbols);
    if (target === null) return { error: `Unknown target "${args[0]}"` };
    const high3 = (target >> 8) & 0x07;
    const op = (high3 << 5) | (mnem === 'AJMP' ? 0x01 : 0x11);
    return { bytes: [op, target & 0xff] };
  }

  if (mnem === 'DJNZ') {
    const target = parseNumber(a1, symbols);
    if (target === null) return { error: `Unknown label "${args[1]}"` };
    if (isReg(a0)) {
      const off = relOffset(target, addr + 2);
      if (off === null) return { error: `DJNZ target out of range` };
      return { bytes: [0xd8 + reg(a0), off] };
    }
    const d = dir(a0);
    if (d === null) return { error: `Invalid direct "${args[0]}"` };
    const off = relOffset(target, addr + 3);
    if (off === null) return { error: `DJNZ target out of range` };
    return { bytes: [0xd5, d & 0xff, off] };
  }

  if (mnem === 'JB' || mnem === 'JNB' || mnem === 'JBC') {
    const b = parseBitAddress(a0, symbols);
    const target = parseNumber(a1, symbols);
    if (b === null || target === null) return { error: `Invalid ${mnem} operands` };
    const off = relOffset(target, addr + 3);
    if (off === null) return { error: `${mnem} target out of range` };
    const op = mnem === 'JB' ? 0x20 : mnem === 'JNB' ? 0x30 : 0x10;
    return { bytes: [op, b & 0xff, off] };
  }

  if (mnem === 'CJNE') {
    const target = parseNumber(a2, symbols);
    if (target === null) return { error: `Unknown label "${args[2]}"` };
    const off = relOffset(target, addr + 3);
    if (off === null) return { error: `CJNE target out of range` };
    if (a0 === 'A' && isImm(a1)) {
      const v = imm(a1);
      if (v === null) return { error: `Invalid immediate "${args[1]}"` };
      return { bytes: [0xb4, v & 0xff, off] };
    }
    if (a0 === 'A') {
      const d = dir(a1);
      if (d === null) return { error: `Invalid direct "${args[1]}"` };
      return { bytes: [0xb5, d & 0xff, off] };
    }
    if (isReg(a0) && isImm(a1)) {
      const v = imm(a1);
      if (v === null) return { error: `Invalid immediate "${args[1]}"` };
      return { bytes: [0xb8 + reg(a0), v & 0xff, off] };
    }
    if (isInd(a0) && isImm(a1)) {
      const v = imm(a1);
      if (v === null) return { error: `Invalid immediate "${args[1]}"` };
      return { bytes: [0xb6 + ind(a0), v & 0xff, off] };
    }
    return { error: `Invalid CJNE operands` };
  }

  return { error: `Cannot encode "${mnem}"` };
}

/* ============================================================================
 * 3. 8051 CPU EXECUTION ENGINE (Pure State Machine)
 * ============================================================================ */

function createInitialCPUState() {
  const iram = new Uint8Array(128);
  const sfr = new Uint8Array(128);
  const code = new Uint8Array(65536);
  const xram = new Uint8Array(65536);

  sfr[SFR.SP - 0x80] = 0x07;
  sfr[SFR.P0 - 0x80] = 0x00;
  sfr[SFR.P1 - 0x80] = 0x00;
  sfr[SFR.P2 - 0x80] = 0x00;
  sfr[SFR.P3 - 0x80] = 0xff; // Pull-up high for active-low tactile switches

  return {
    pc: 0x0000,
    iram,
    sfr,
    code,
    xram,
    cycles: 0,
    serialTxLog: [],
    lastInstruction: 'RESET',
  };
}

function cloneCPUState(st) {
  return {
    ...st,
    iram: new Uint8Array(st.iram),
    sfr: new Uint8Array(st.sfr),
    code: st.code, // code/xram mutated cleanly when copied on write
    xram: st.xram,
    serialTxLog: [...st.serialTxLog],
  };
}

function updateParity(sfr) {
  let a = sfr[SFR.ACC - 0x80];
  let p = 0;
  for (let i = 0; i < 8; i++) p ^= (a >> i) & 1;
  sfr[SFR.PSW - 0x80] = (sfr[SFR.PSW - 0x80] & ~1) | p;
}

function readDirect(st, addr, switchByte = 0xff) {
  addr &= 0xff;
  if (addr < 0x80) return st.iram[addr];
  if (addr === SFR.P3) {
    return st.sfr[SFR.P3 - 0x80] & switchByte;
  }
  return st.sfr[addr - 0x80];
}

function writeDirect(st, addr, val) {
  addr &= 0xff;
  val &= 0xff;
  if (addr < 0x80) {
    st.iram[addr] = val;
  } else {
    st.sfr[addr - 0x80] = val;
    if (addr === SFR.ACC) updateParity(st.sfr);
    if (addr === SFR.SBUF) {
      const ch = val >= 32 && val <= 126 ? String.fromCharCode(val) : '.';
      st.serialTxLog.push({ hex: toHex(val, 2), char: ch, cycle: st.cycles });
      if (st.serialTxLog.length > 64) st.serialTxLog.shift();
      st.sfr[SFR.SCON - 0x80] |= 0x02; // Set TI flag
    }
  }
}

function readBit(st, bitAddr, switchByte = 0xff) {
  bitAddr &= 0xff;
  if (bitAddr < 0x80) {
    const byteAddr = 0x20 + (bitAddr >> 3);
    return (st.iram[byteAddr] >> (bitAddr & 7)) & 1;
  }
  const sfrAddr = bitAddr & 0xf8;
  const val = readDirect(st, sfrAddr, switchByte);
  return (val >> (bitAddr & 7)) & 1;
}

function writeBit(st, bitAddr, bitVal) {
  bitAddr &= 0xff;
  const mask = 1 << (bitAddr & 7);
  if (bitAddr < 0x80) {
    const byteAddr = 0x20 + (bitAddr >> 3);
    if (bitVal) st.iram[byteAddr] |= mask;
    else st.iram[byteAddr] &= ~mask;
  } else {
    const sfrAddr = bitAddr & 0xf8;
    let cur = st.sfr[sfrAddr - 0x80];
    cur = bitVal ? cur | mask : cur & ~mask;
    writeDirect(st, sfrAddr, cur);
  }
}

function regBankOffset(st) {
  return ((st.sfr[SFR.PSW - 0x80] >> 3) & 0x03) * 8;
}

function signed8(b) {
  return b > 127 ? b - 256 : b;
}

function step8051(prevState, switchByte = 0xff) {
  const st = cloneCPUState(prevState);
  const fetch = () => {
    const b = st.code[st.pc & 0xffff];
    st.pc = (st.pc + 1) & 0xffff;
    return b;
  };
  const op = fetch();
  const bank = regBankOffset(st);
  const getA = () => st.sfr[SFR.ACC - 0x80];
  const setA = (v) => writeDirect(st, SFR.ACC, v);
  const getC = () => (st.sfr[SFR.PSW - 0x80] >> 7) & 1;
  const setC = (v) => {
    st.sfr[SFR.PSW - 0x80] = v
      ? st.sfr[SFR.PSW - 0x80] | 0x80
      : st.sfr[SFR.PSW - 0x80] & ~0x80;
  };

  const addWithFlags = (a, b, cin = 0) => {
    const sum = a + b + cin;
    const ac = (a & 0x0f) + (b & 0x0f) + cin > 0x0f ? 1 : 0;
    const cy = sum > 0xff ? 1 : 0;
    const ov = (~(a ^ b) & (a ^ sum) & 0x80) !== 0 ? 1 : 0;
    let psw = st.sfr[SFR.PSW - 0x80] & ~0xc4;
    psw |= (cy << 7) | (ac << 6) | (ov << 2);
    st.sfr[SFR.PSW - 0x80] = psw;
    setA(sum & 0xff);
  };

  const subWithFlags = (a, b, cin = 0) => {
    const diff = a - b - cin;
    const ac = (a & 0x0f) - (b & 0x0f) - cin < 0 ? 1 : 0;
    const cy = diff < 0 ? 1 : 0;
    const ov = ((a ^ b) & (a ^ diff) & 0x80) !== 0 ? 1 : 0;
    let psw = st.sfr[SFR.PSW - 0x80] & ~0xc4;
    psw |= (cy << 7) | (ac << 6) | (ov << 2);
    st.sfr[SFR.PSW - 0x80] = psw;
    setA(diff & 0xff);
  };

  st.cycles += 1;

  if (op === 0x00) {
    st.lastInstruction = 'NOP';
  } else if ((op & 0x1f) === 0x01) {
    // AJMP
    const low = fetch();
    st.pc = (st.pc & 0xf800) | ((op & 0xe0) << 3) | low;
    st.lastInstruction = `AJMP ${toHex(st.pc, 4)}H`;
  } else if ((op & 0x1f) === 0x11) {
    // ACALL
    const low = fetch();
    const sp = (st.sfr[SFR.SP - 0x80] + 1) & 0x7f;
    st.iram[sp] = st.pc & 0xff;
    const sp2 = (sp + 1) & 0x7f;
    st.iram[sp2] = (st.pc >> 8) & 0xff;
    st.sfr[SFR.SP - 0x80] = sp2;
    st.pc = (st.pc & 0xf800) | ((op & 0xe0) << 3) | low;
    st.lastInstruction = `ACALL ${toHex(st.pc, 4)}H`;
  } else if (op === 0x02) {
    // LJMP
    const hi = fetch();
    const lo = fetch();
    st.pc = (hi << 8) | lo;
    st.lastInstruction = `LJMP ${toHex(st.pc, 4)}H`;
  } else if (op === 0x12) {
    // LCALL
    const hi = fetch();
    const lo = fetch();
    const sp = (st.sfr[SFR.SP - 0x80] + 1) & 0x7f;
    st.iram[sp] = st.pc & 0xff;
    const sp2 = (sp + 1) & 0x7f;
    st.iram[sp2] = (st.pc >> 8) & 0xff;
    st.sfr[SFR.SP - 0x80] = sp2;
    st.pc = (hi << 8) | lo;
    st.lastInstruction = `LCALL ${toHex(st.pc, 4)}H`;
  } else if (op === 0x22 || op === 0x32) {
    // RET / RETI
    const sp = st.sfr[SFR.SP - 0x80] & 0x7f;
    const hi = st.iram[sp];
    const lo = st.iram[(sp - 1) & 0x7f];
    st.sfr[SFR.SP - 0x80] = (sp - 2) & 0xff;
    st.pc = (hi << 8) | lo;
    st.lastInstruction = op === 0x22 ? 'RET' : 'RETI';
  } else if (op === 0x03) {
    const a = getA();
    setA(((a >> 1) | ((a & 1) << 7)) & 0xff);
    st.lastInstruction = 'RR A';
  } else if (op === 0x23) {
    const a = getA();
    setA(((a << 1) | (a >> 7)) & 0xff);
    st.lastInstruction = 'RL A';
  } else if (op === 0x13) {
    const a = getA();
    const c = getC();
    setC(a & 1);
    setA(((a >> 1) | (c << 7)) & 0xff);
    st.lastInstruction = 'RRC A';
  } else if (op === 0x33) {
    const a = getA();
    const c = getC();
    setC((a >> 7) & 1);
    setA(((a << 1) | c) & 0xff);
    st.lastInstruction = 'RLC A';
  } else if (op === 0xc4) {
    const a = getA();
    setA(((a << 4) | (a >> 4)) & 0xff);
    st.lastInstruction = 'SWAP A';
  } else if (op === 0xe4) {
    setA(0);
    st.lastInstruction = 'CLR A';
  } else if (op === 0xf4) {
    setA(~getA() & 0xff);
    st.lastInstruction = 'CPL A';
  } else if (op === 0xc3) {
    setC(0);
    st.lastInstruction = 'CLR C';
  } else if (op === 0xd3) {
    setC(1);
    st.lastInstruction = 'SETB C';
  } else if (op === 0xb3) {
    setC(getC() ^ 1);
    st.lastInstruction = 'CPL C';
  } else if (op === 0xc2) {
    const b = fetch();
    writeBit(st, b, 0);
    st.lastInstruction = `CLR ${toHex(b)}H`;
  } else if (op === 0xd2) {
    const b = fetch();
    writeBit(st, b, 1);
    st.lastInstruction = `SETB ${toHex(b)}H`;
  } else if (op === 0xb2) {
    const b = fetch();
    writeBit(st, b, readBit(st, b, switchByte) ^ 1);
    st.lastInstruction = `CPL ${toHex(b)}H`;
  } else if (op === 0x04) {
    setA((getA() + 1) & 0xff);
    st.lastInstruction = 'INC A';
  } else if (op === 0x14) {
    setA((getA() - 1) & 0xff);
    st.lastInstruction = 'DEC A';
  } else if (op === 0xa3) {
    const dptr = (((st.sfr[SFR.DPH - 0x80] << 8) | st.sfr[SFR.DPL - 0x80]) + 1) & 0xffff;
    st.sfr[SFR.DPH - 0x80] = (dptr >> 8) & 0xff;
    st.sfr[SFR.DPL - 0x80] = dptr & 0xff;
    st.lastInstruction = 'INC DPTR';
  } else if (op === 0x05) {
    const d = fetch();
    writeDirect(st, d, (readDirect(st, d, switchByte) + 1) & 0xff);
    st.lastInstruction = `INC ${toHex(d)}H`;
  } else if (op === 0x15) {
    const d = fetch();
    writeDirect(st, d, (readDirect(st, d, switchByte) - 1) & 0xff);
    st.lastInstruction = `DEC ${toHex(d)}H`;
  } else if (op >= 0x08 && op <= 0x0f) {
    const r = op - 0x08;
    st.iram[bank + r] = (st.iram[bank + r] + 1) & 0xff;
    st.lastInstruction = `INC R${r}`;
  } else if (op >= 0x18 && op <= 0x1f) {
    const r = op - 0x18;
    st.iram[bank + r] = (st.iram[bank + r] - 1) & 0xff;
    st.lastInstruction = `DEC R${r}`;
  } else if (op === 0x06 || op === 0x07) {
    const addr = st.iram[bank + (op - 0x06)] & 0x7f;
    st.iram[addr] = (st.iram[addr] + 1) & 0xff;
    st.lastInstruction = `INC @R${op - 0x06}`;
  } else if (op === 0x16 || op === 0x17) {
    const addr = st.iram[bank + (op - 0x16)] & 0x7f;
    st.iram[addr] = (st.iram[addr] - 1) & 0xff;
    st.lastInstruction = `DEC @R${op - 0x16}`;
  } else if (op === 0x74) {
    const v = fetch();
    setA(v);
    st.lastInstruction = `MOV A, #${toHex(v)}H`;
  } else if (op === 0xe5) {
    const d = fetch();
    setA(readDirect(st, d, switchByte));
    st.lastInstruction = `MOV A, ${toHex(d)}H`;
  } else if (op >= 0xe8 && op <= 0xef) {
    setA(st.iram[bank + (op - 0xe8)]);
    st.lastInstruction = `MOV A, R${op - 0xe8}`;
  } else if (op === 0xe6 || op === 0xe7) {
    setA(st.iram[st.iram[bank + (op - 0xe6)] & 0x7f]);
    st.lastInstruction = `MOV A, @R${op - 0xe6}`;
  } else if (op >= 0x78 && op <= 0x7f) {
    const v = fetch();
    st.iram[bank + (op - 0x78)] = v;
    st.lastInstruction = `MOV R${op - 0x78}, #${toHex(v)}H`;
  } else if (op >= 0xf8 && op <= 0xff) {
    st.iram[bank + (op - 0xf8)] = getA();
    st.lastInstruction = `MOV R${op - 0xf8}, A`;
  } else if (op >= 0xa8 && op <= 0xaf) {
    const d = fetch();
    st.iram[bank + (op - 0xa8)] = readDirect(st, d, switchByte);
    st.lastInstruction = `MOV R${op - 0xa8}, ${toHex(d)}H`;
  } else if (op === 0x75) {
    const d = fetch();
    const v = fetch();
    writeDirect(st, d, v);
    st.lastInstruction = `MOV ${toHex(d)}H, #${toHex(v)}H`;
  } else if (op === 0xf5) {
    const d = fetch();
    writeDirect(st, d, getA());
    st.lastInstruction = `MOV ${toHex(d)}H, A`;
  } else if (op >= 0x88 && op <= 0x8f) {
    const d = fetch();
    writeDirect(st, d, st.iram[bank + (op - 0x88)]);
    st.lastInstruction = `MOV ${toHex(d)}H, R${op - 0x88}`;
  } else if (op === 0x85) {
    const src = fetch();
    const dst = fetch();
    writeDirect(st, dst, readDirect(st, src, switchByte));
    st.lastInstruction = `MOV ${toHex(dst)}H, ${toHex(src)}H`;
  } else if (op === 0x90) {
    const hi = fetch();
    const lo = fetch();
    st.sfr[SFR.DPH - 0x80] = hi;
    st.sfr[SFR.DPL - 0x80] = lo;
    st.lastInstruction = `MOV DPTR, #${toHex((hi << 8) | lo, 4)}H`;
  } else if (op === 0x93) {
    const dptr = (st.sfr[SFR.DPH - 0x80] << 8) | st.sfr[SFR.DPL - 0x80];
    setA(st.code[(dptr + getA()) & 0xffff]);
    st.lastInstruction = 'MOVC A, @A+DPTR';
  } else if (op === 0xe0) {
    const dptr = (st.sfr[SFR.DPH - 0x80] << 8) | st.sfr[SFR.DPL - 0x80];
    setA(st.xram[dptr]);
    st.lastInstruction = 'MOVX A, @DPTR';
  } else if (op === 0xf0) {
    const dptr = (st.sfr[SFR.DPH - 0x80] << 8) | st.sfr[SFR.DPL - 0x80];
    st.xram = new Uint8Array(st.xram);
    st.xram[dptr] = getA();
    st.lastInstruction = 'MOVX @DPTR, A';
  } else if (op === 0x24) {
    const v = fetch();
    addWithFlags(getA(), v, 0);
    st.lastInstruction = `ADD A, #${toHex(v)}H`;
  } else if (op === 0x25) {
    const d = fetch();
    addWithFlags(getA(), readDirect(st, d, switchByte), 0);
    st.lastInstruction = `ADD A, ${toHex(d)}H`;
  } else if (op >= 0x28 && op <= 0x2f) {
    addWithFlags(getA(), st.iram[bank + (op - 0x28)], 0);
    st.lastInstruction = `ADD A, R${op - 0x28}`;
  } else if (op === 0x34) {
    const v = fetch();
    addWithFlags(getA(), v, getC());
    st.lastInstruction = `ADDC A, #${toHex(v)}H`;
  } else if (op >= 0x38 && op <= 0x3f) {
    addWithFlags(getA(), st.iram[bank + (op - 0x38)], getC());
    st.lastInstruction = `ADDC A, R${op - 0x38}`;
  } else if (op === 0x94) {
    const v = fetch();
    subWithFlags(getA(), v, getC());
    st.lastInstruction = `SUBB A, #${toHex(v)}H`;
  } else if (op >= 0x98 && op <= 0x9f) {
    subWithFlags(getA(), st.iram[bank + (op - 0x98)], getC());
    st.lastInstruction = `SUBB A, R${op - 0x98}`;
  } else if (op === 0xa4) {
    const prod = getA() * st.sfr[SFR.B - 0x80];
    setA(prod & 0xff);
    st.sfr[SFR.B - 0x80] = (prod >> 8) & 0xff;
    setC(0);
    st.lastInstruction = 'MUL AB';
  } else if (op === 0x84) {
    const b = st.sfr[SFR.B - 0x80];
    if (b === 0) {
      st.sfr[SFR.PSW - 0x80] |= 0x04;
    } else {
      const a = getA();
      setA(Math.floor(a / b));
      st.sfr[SFR.B - 0x80] = a % b;
      st.sfr[SFR.PSW - 0x80] &= ~0x04;
    }
    setC(0);
    st.lastInstruction = 'DIV AB';
  } else if (op === 0x54) {
    const v = fetch();
    setA(getA() & v);
    st.lastInstruction = `ANL A, #${toHex(v)}H`;
  } else if (op === 0x44) {
    const v = fetch();
    setA(getA() | v);
    st.lastInstruction = `ORL A, #${toHex(v)}H`;
  } else if (op === 0x64) {
    const v = fetch();
    setA(getA() ^ v);
    st.lastInstruction = `XRL A, #${toHex(v)}H`;
  } else if (op === 0x53) {
    const d = fetch();
    const v = fetch();
    writeDirect(st, d, readDirect(st, d, switchByte) & v);
    st.lastInstruction = `ANL ${toHex(d)}H, #${toHex(v)}H`;
  } else if (op === 0x43) {
    const d = fetch();
    const v = fetch();
    writeDirect(st, d, readDirect(st, d, switchByte) | v);
    st.lastInstruction = `ORL ${toHex(d)}H, #${toHex(v)}H`;
  } else if (op === 0x63) {
    const d = fetch();
    const v = fetch();
    writeDirect(st, d, readDirect(st, d, switchByte) ^ v);
    st.lastInstruction = `XRL ${toHex(d)}H, #${toHex(v)}H`;
  } else if (op === 0x80) {
    const rel = signed8(fetch());
    st.pc = (st.pc + rel) & 0xffff;
    st.lastInstruction = `SJMP ${toHex(st.pc, 4)}H`;
  } else if (op === 0x60) {
    const rel = signed8(fetch());
    if (getA() === 0) st.pc = (st.pc + rel) & 0xffff;
    st.lastInstruction = `JZ ${toHex(st.pc, 4)}H`;
  } else if (op === 0x70) {
    const rel = signed8(fetch());
    if (getA() !== 0) st.pc = (st.pc + rel) & 0xffff;
    st.lastInstruction = `JNZ ${toHex(st.pc, 4)}H`;
  } else if (op === 0x40) {
    const rel = signed8(fetch());
    if (getC() === 1) st.pc = (st.pc + rel) & 0xffff;
    st.lastInstruction = `JC ${toHex(st.pc, 4)}H`;
  } else if (op === 0x50) {
    const rel = signed8(fetch());
    if (getC() === 0) st.pc = (st.pc + rel) & 0xffff;
    st.lastInstruction = `JNC ${toHex(st.pc, 4)}H`;
  } else if (op >= 0xd8 && op <= 0xdf) {
    const r = op - 0xd8;
    const rel = signed8(fetch());
    st.iram[bank + r] = (st.iram[bank + r] - 1) & 0xff;
    if (st.iram[bank + r] !== 0) st.pc = (st.pc + rel) & 0xffff;
    st.lastInstruction = `DJNZ R${r}`;
  } else if (op === 0xd5) {
    const d = fetch();
    const rel = signed8(fetch());
    const nv = (readDirect(st, d, switchByte) - 1) & 0xff;
    writeDirect(st, d, nv);
    if (nv !== 0) st.pc = (st.pc + rel) & 0xffff;
    st.lastInstruction = `DJNZ ${toHex(d)}H`;
  } else if (op === 0x20 || op === 0x30) {
    const b = fetch();
    const rel = signed8(fetch());
    const val = readBit(st, b, switchByte);
    if ((op === 0x20 && val === 1) || (op === 0x30 && val === 0)) {
      st.pc = (st.pc + rel) & 0xffff;
    }
    st.lastInstruction = `${op === 0x20 ? 'JB' : 'JNB'} ${toHex(b)}H`;
  } else if (op === 0xb4) {
    const v = fetch();
    const rel = signed8(fetch());
    setC(getA() < v ? 1 : 0);
    if (getA() !== v) st.pc = (st.pc + rel) & 0xffff;
    st.lastInstruction = `CJNE A, #${toHex(v)}H`;
  } else if (op >= 0xb8 && op <= 0xbf) {
    const r = op - 0xb8;
    const v = fetch();
    const rel = signed8(fetch());
    const rv = st.iram[bank + r];
    setC(rv < v ? 1 : 0);
    if (rv !== v) st.pc = (st.pc + rel) & 0xffff;
    st.lastInstruction = `CJNE R${r}, #${toHex(v)}H`;
  } else if (op === 0xc0) {
    const d = fetch();
    const sp = (st.sfr[SFR.SP - 0x80] + 1) & 0x7f;
    st.iram[sp] = readDirect(st, d, switchByte);
    st.sfr[SFR.SP - 0x80] = sp;
    st.lastInstruction = `PUSH ${toHex(d)}H`;
  } else if (op === 0xd0) {
    const d = fetch();
    const sp = st.sfr[SFR.SP - 0x80] & 0x7f;
    writeDirect(st, d, st.iram[sp]);
    st.sfr[SFR.SP - 0x80] = (sp - 1) & 0xff;
    st.lastInstruction = `POP ${toHex(d)}H`;
  } else if (op === 0xd4) {
    // DA A
    let a = getA();
    let cy = getC();
    const ac = (st.sfr[SFR.PSW - 0x80] >> 6) & 1;
    if ((a & 0x0f) > 9 || ac) {
      a += 6;
      if (a > 0xff) cy = 1;
    }
    if ((a >> 4) > 9 || cy) {
      a += 0x60;
      if (a > 0xff) cy = 1;
    }
    setC(cy);
    setA(a & 0xff);
    st.lastInstruction = 'DA A';
  } else {
    st.lastInstruction = `DB ${toHex(op)}H`;
  }

  return st;
}

/* ============================================================================
 * 4. PRESET 8051 ASSEMBLY PROGRAMS (Tailored to Both Kits)
 * ============================================================================ */

const PRESET_PROGRAMS = {
  st8051: [
    {
      id: 'st-counter',
      name: 'Hex Up-Counter + RS232',
      code: `; ST8051-01 Trainer: Hex Counter on Display & RS232
        ORG 2000H
        MOV A, #00H
        MOV R0, #00H
LOOP:   MOV P1, A        ; Output count to Data Display
        MOV SBUF, A      ; Send byte via RS232
        INC A
        MOV R2, #04H
DLY:    DJNZ R2, DLY
        SJMP LOOP
        END`,
    },
    {
      id: 'st-add',
      name: '8-Bit Addition (25H + 1AH)',
      code: `; ST8051-01 Trainer: Add 25H + 1AH -> Store at 30H & P1
        ORG 2000H
        MOV A, #25H
        MOV R1, #1AH
        ADD A, R1        ; A = 3FH
        MOV 30H, A       ; Save result in IRAM 30H
        MOV P1, A        ; Show 3F on right 2 digits
DONE:   SJMP DONE
        END`,
    },
    {
      id: 'st-rotate',
      name: 'Bit Shift & 6264 XRAM Write',
      code: `; ST8051-01 Trainer: Shift Bit Pattern & Write 6264 RAM
        ORG 2000H
        MOV DPTR, #2100H
        MOV A, #01H
NEXT:   MOV P1, A
        MOVX @DPTR, A    ; Write to external 6264 SRAM
        INC DPTR
        RL A
        MOV R3, #03H
WAIT:   DJNZ R3, WAIT
        SJMP NEXT
        END`,
    },
  ],
  at89s51: [
    {
      id: 'at-chaser',
      name: '8-LED Knight Rider + 7-Seg',
      code: `; AT89S51 Dev Board: LED Chaser on P1 + 7-Seg on P0
        ORG 0000H
        MOV A, #01H
        MOV R1, #00H
        MOV DPTR, #SEGTBL
LOOP:   MOV P1, A        ; Drive LED1..LED8
        PUSH ACC
        MOV A, R1
        MOVC A, @A+DPTR  ; Lookup 7-segment code
        MOV P0, A        ; Drive SEG1/SEG2 segments
        MOV P2, #03H     ; Enable both 7-seg digits
        POP ACC
        RL A
        INC R1
        CJNE R1, #10, CONT
        MOV R1, #00H
CONT:   MOV R2, #04H
DLY:    DJNZ R2, DLY
        SJMP LOOP
SEGTBL: DB 3FH, 06H, 5BH, 4FH, 66H, 6DH, 7DH, 07H, 7FH, 6FH
        END`,
    },
    {
      id: 'at-motor-buzz',
      name: 'L293D Motor + Buzzer Sequence',
      code: `; AT89S51 Dev Board: L293D Motor CW/CCW & Buzzer (P2.3)
        ORG 0000H
MAIN:   MOV P1, #0FH     ; Lower 4 LEDs ON
        MOV P0, #39H     ; 'C' on 7-Segment (CW)
        MOV P2, #1BH     ; P2.4=1,P2.5=0 (Motor CW) + Buzzer ON
        MOV R2, #06H
D1:     DJNZ R2, D1
        MOV P1, #0F0H    ; Upper 4 LEDs ON
        MOV P0, #5EH     ; 'd' on 7-Segment (CCW)
        MOV P2, #23H     ; P2.4=0,P2.5=1 (Motor CCW) + Buzzer OFF
        MOV R2, #06H
D2:     DJNZ R2, D2
        SJMP MAIN
        END`,
    },
    {
      id: 'at-switches',
      name: '8 Switches (P3) -> 8 LEDs (P1)',
      code: `; AT89S51 Dev Board: Read SW1..SW8 (P3) -> Mirror to LED1..LED8
; Press any tactile switch SW1-SW8 on the board!
        ORG 0000H
READ:   MOV A, P3        ; Read 8 switches (active low)
        CPL A            ; Invert so pressed switch lights LED
        MOV P1, A        ; Output to 8 Output LEDs
        MOV P0, A        ; Mirror pattern to 7-seg
        MOV P2, #03H
        SJMP READ
        END`,
    },
  ],
};

/* ============================================================================
 * 5. SHARED REALISTIC SVG HARDWARE PRIMITIVES
 * ============================================================================ */

function SevenSegDigit({ x, y, w = 40, h = 62, mask = 0x00, dp = false, lit = true, bg = '#240808' }) {
  const on = '#ff2a2a';
  const off = '#3d1414';
  const seg = (bit) => (lit && (mask & (1 << bit)) ? on : off);
  const s = w / 40;
  return (
    <g transform={`translate(${x},${y}) scale(${s})`}>
      <rect x="0" y="0" width="40" height="62" rx="2" fill={bg} stroke="#1a0505" strokeWidth="1" />
      <g filter={lit && mask ? 'url(#redLedGlow)' : undefined}>
        {/* A - top */}
        <polygon points="8,5 30,5 27,10 11,10" fill={seg(0)} />
        {/* B - top right */}
        <polygon points="31,6 35,9 33,28 28,25" fill={seg(1)} />
        {/* C - bottom right */}
        <polygon points="28,34 32,31 30,51 25,47" fill={seg(2)} />
        {/* D - bottom */}
        <polygon points="7,53 25,53 22,48 10,48" fill={seg(3)} />
        {/* E - bottom left */}
        <polygon points="6,31 11,34 9,47 4,51" fill={seg(4)} />
        {/* F - top left */}
        <polygon points="8,9 13,12 11,25 6,28" fill={seg(5)} />
        {/* G - middle */}
        <polygon points="8,29 12,26 27,26 30,29 26,32 11,32" fill={seg(6)} />
        {/* DP */}
        <circle cx="35" cy="52" r="2.6" fill={lit && dp ? on : off} />
      </g>
    </g>
  );
}

function DipIC({
  x,
  y,
  w,
  h,
  pinsPerSide = 8,
  orientation = 'vertical',
  label,
  subLabel,
  designator,
  designatorPos = 'bottom',
  onInspect,
  info,
}) {
  const pinEls = [];
  if (orientation === 'vertical') {
    const step = (h - 12) / Math.max(1, pinsPerSide - 1);
    for (let i = 0; i < pinsPerSide; i++) {
      const py = y + 6 + i * step;
      pinEls.push(
        <g key={`p-${i}`}>
          <rect x={x - 5} y={py - 1.5} width="5" height="3" fill="#cfd6de" rx="0.5" />
          <rect x={x - 6} y={py - 1} width="2" height="2" fill="#8b95a2" />
          <rect x={x + w} y={py - 1.5} width="5" height="3" fill="#cfd6de" rx="0.5" />
          <rect x={x + w + 4} y={py - 1} width="2" height="2" fill="#8b95a2" />
        </g>
      );
    }
  } else {
    const step = (w - 12) / Math.max(1, pinsPerSide - 1);
    for (let i = 0; i < pinsPerSide; i++) {
      const px = x + 6 + i * step;
      pinEls.push(
        <g key={`p-${i}`}>
          <rect x={px - 1.5} y={y - 5} width="3" height="5" fill="#cfd6de" rx="0.5" />
          <rect x={px - 1.5} y={y + h} width="3" height="5" fill="#cfd6de" rx="0.5" />
        </g>
      );
    }
  }

  const cx = x + w / 2;
  const cy = y + h / 2;

  return (
    <g
      className="cursor-pointer group"
      onMouseEnter={() => onInspect && onInspect({ title: `${designator ? designator + ' — ' : ''}${label}`, detail: info })}
    >
      {/* Socket shadow */}
      <rect x={x - 2} y={y - 2} width={w + 4} height={h + 4} rx="3" fill="#0d1117" opacity="0.7" />
      {pinEls}
      {/* Epoxy IC Body */}
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx="2.5"
        fill="url(#icBodyGrad)"
        stroke="#3b424d"
        strokeWidth="1"
      />
      {/* Bevel Highlight */}
      <rect
        x={x + 2}
        y={y + 2}
        width={w - 4}
        height={h - 4}
        rx="1.5"
        fill="none"
        stroke="#4b5563"
        strokeWidth="0.6"
        opacity="0.5"
      />
      {/* Pin-1 Notch */}
      {orientation === 'vertical' ? (
        <path d={`M ${cx - 5} ${y} A 5 5 0 0 0 ${cx + 5} ${y}`} fill="#0f1419" stroke="#475569" strokeWidth="0.6" />
      ) : (
        <path d={`M ${x} ${cy - 5} A 5 5 0 0 1 ${x} ${cy + 5}`} fill="#0f1419" stroke="#475569" strokeWidth="0.6" />
      )}
      {/* IC Number Silkscreen / Laser Etch */}
      {orientation === 'vertical' ? (
        <g transform={`translate(${cx}, ${cy}) rotate(90)`}>
          <text
            x="0"
            y={subLabel ? -3 : 3}
            textAnchor="middle"
            fill="#e2e8f0"
            fontSize={w > 34 ? '10.5' : '8.2'}
            fontFamily="monospace"
            fontWeight="700"
            letterSpacing="0.4"
          >
            {label}
          </text>
          {subLabel && (
            <text
              x="0"
              y="8"
              textAnchor="middle"
              fill="#94a3b8"
              fontSize={w > 34 ? '8.5' : '6.8'}
              fontFamily="monospace"
              fontWeight="600"
            >
              {subLabel}
            </text>
          )}
        </g>
      ) : (
        <g>
          <text
            x={cx}
            y={subLabel ? cy - 2 : cy + 3}
            textAnchor="middle"
            fill="#e2e8f0"
            fontSize="10"
            fontFamily="monospace"
            fontWeight="700"
            letterSpacing="0.5"
          >
            {label}
          </text>
          {subLabel && (
            <text
              x={cx}
              y={cy + 9}
              textAnchor="middle"
              fill="#94a3b8"
              fontSize="7.5"
              fontFamily="monospace"
              fontWeight="600"
            >
              {subLabel}
            </text>
          )}
        </g>
      )}
      {/* PCB Designator */}
      {designator && (
        <text
          x={cx}
          y={designatorPos === 'top' ? y - 8 : y + h + 13}
          textAnchor="middle"
          fill="#e6f7ec"
          fontSize="9"
          fontFamily="monospace"
          fontWeight="700"
        >
          {designator}
        </text>
      )}
    </g>
  );
}

function PinHeader({ x, y, cols = 1, rows = 8, horizontal = false, label, onInspect, info }) {
  const pitch = 7.5;
  const w = (horizontal ? rows : cols) * pitch + 4;
  const h = (horizontal ? cols : rows) * pitch + 4;
  const pins = [];
  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      const px = x + 2 + (horizontal ? r : c) * pitch + pitch / 2;
      const py = y + 2 + (horizontal ? c : r) * pitch + pitch / 2;
      pins.push(
        <g key={`${c}-${r}`}>
          <rect x={px - 2.3} y={py - 2.3} width="4.6" height="4.6" fill="#181c22" stroke="#334155" strokeWidth="0.5" />
          <rect x={px - 1.1} y={py - 1.1} width="2.2" height="2.2" fill="#e2c060" />
        </g>
      );
    }
  }
  return (
    <g
      className="cursor-pointer"
      onMouseEnter={() => onInspect && onInspect({ title: label || 'Pin Header', detail: info || '2.54mm pitch male header' })}
    >
      <rect x={x} y={y} width={w} height={h} rx="1.5" fill="#11151b" stroke="#2c3542" strokeWidth="0.8" />
      {pins}
    </g>
  );
}

function AxialResistor({ x, y, vertical = true, bands = ['#991b1b', '#991b1b', '#b45309', '#eab308'] }) {
  if (vertical) {
    return (
      <g transform={`translate(${x},${y})`}>
        <line x1="4" y1="0" x2="4" y2="28" stroke="#cbd5e1" strokeWidth="1.6" />
        <rect x="1" y="5" width="6" height="18" rx="2.5" fill="#d4b483" stroke="#8c6d46" strokeWidth="0.6" />
        <rect x="1" y="8" width="6" height="2" fill={bands[0]} />
        <rect x="1" y="12" width="6" height="2" fill={bands[1]} />
        <rect x="1" y="16" width="6" height="2" fill={bands[2]} />
        <rect x="1" y="20" width="6" height="1.5" fill={bands[3]} />
      </g>
    );
  }
  return (
    <g transform={`translate(${x},${y})`}>
      <line x1="0" y1="4" x2="28" y2="4" stroke="#cbd5e1" strokeWidth="1.6" />
      <rect x="5" y="1" width="18" height="6" rx="2.5" fill="#d4b483" stroke="#8c6d46" strokeWidth="0.6" />
      <rect x="8" y="1" width="2" height="6" fill={bands[0]} />
      <rect x="12" y="1" width="2" height="6" fill={bands[1]} />
      <rect x="16" y="1" width="2" height="6" fill={bands[2]} />
      <rect x="20" y="1" width="1.5" height="6" fill={bands[3]} />
    </g>
  );
}

function TantalumCap({ x, y, label, color = '#eab308' }) {
  return (
    <g transform={`translate(${x},${y})`}>
      <ellipse cx="0" cy="0" rx="5.5" ry="4.5" fill={color} stroke="#92400e" strokeWidth="0.8" />
      <ellipse cx="-1.5" cy="-1.2" rx="2" ry="1.2" fill="#fef08a" opacity="0.7" />
      {label && (
        <text x="8" y="3" fill="#e6f7ec" fontSize="7.5" fontFamily="monospace" fontWeight="700">
          {label}
        </text>
      )}
    </g>
  );
}

function MountingScrew({ cx, cy }) {
  return (
    <g>
      <circle cx={cx} cy={cy} r="10.5" fill="#181c20" stroke="#475569" strokeWidth="1.2" />
      <circle cx={cx} cy={cy} r="7.5" fill="#262c34" />
      <line x1={cx - 4.5} y1={cy} x2={cx + 4.5} y2={cy} stroke="#0b0d10" strokeWidth="2" />
      <line x1={cx} y1={cy - 4.5} x2={cx} y2={cy + 4.5} stroke="#0b0d10" strokeWidth="2" />
    </g>
  );
}

/* ============================================================================
 * 6. KIT 1: ST8051-01 8051 MICROCONTROLLER TRAINER BOARD
 * ============================================================================ */

function ST8051Board({
  powered,
  onTogglePower,
  displayDigits,
  activeKey,
  onKeyPress,
  onInspect,
  rs232Active,
}) {
  const blueKeys = [
    [
      { id: 'FETCH', line1: 'FETCH', line2: '' },
      { id: 'STORE', line1: 'STORE', line2: '' },
    ],
    [
      { id: 'INCR', line1: 'INCR', line2: 'DCR' },
      { id: 'DECR', line1: 'DECR', line2: 'INCR' },
    ],
    [
      { id: 'EXAMINE', line1: 'EXAMINE', line2: '' },
      { id: 'EXNEXT', line1: 'EXAMINE', line2: 'NEXT' },
    ],
    [
      { id: 'DUMPPRE', line1: 'DUMP', line2: 'PRE' },
      { id: 'DUMPNEXT', line1: 'DUMP', line2: 'NEXT' },
    ],
    [
      { id: 'RUN', line1: 'RUN', line2: '' },
      { id: 'PULL', line1: 'PULL', line2: '' },
    ],
  ];

  const blackKeys = [
    [
      { id: 'SHIFT', line1: 'SHIFT', line2: '' },
      { id: 'CLEAR', line1: 'CLEAR', line2: 'DE' },
      { id: 'EXMR', line1: 'EXMR', line2: '' },
      { id: 'DISBR', line1: 'DISBR', line2: 'F' },
    ],
    [
      { id: 'C', line1: 'C', line2: '' },
      { id: 'D', line1: 'D', line2: '' },
      { id: 'E', line1: 'E', line2: '' },
      { id: 'F', line1: 'F', line2: '' },
    ],
    [
      { id: '8', line1: '8', line2: '' },
      { id: '9', line1: '9', line2: '' },
      { id: 'A', line1: 'A', line2: '' },
      { id: 'B', line1: 'B', line2: '' },
    ],
    [
      { id: '4', line1: '4', line2: '' },
      { id: '5', line1: '5', line2: '' },
      { id: '6', line1: '6', line2: '' },
      { id: '7', line1: '7', line2: '' },
    ],
    [
      { id: '0', line1: '0', line2: '' },
      { id: '1', line1: '1', line2: '' },
      { id: '2', line1: '2', line2: '' },
      { id: '3', line1: '3', line2: '' },
    ],
  ];

  return (
    <svg
      viewBox="0 0 920 620"
      className="w-full h-auto select-none drop-shadow-2xl"
      role="img"
      aria-label="ST8051-01 8051 Microcontroller Training Kit PCB"
    >
      <defs>
        <linearGradient id="pcbGreen1" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#129944" />
          <stop offset="50%" stopColor="#0f8339" />
          <stop offset="100%" stopColor="#0a662b" />
        </linearGradient>
        <linearGradient id="icBodyGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#2c313a" />
          <stop offset="50%" stopColor="#1b1f26" />
          <stop offset="100%" stopColor="#111419" />
        </linearGradient>
        <filter id="redLedGlow" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="2.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Main PCB Substrate */}
      <rect x="8" y="8" width="904" height="604" rx="14" fill="url(#pcbGreen1)" stroke="#074a1f" strokeWidth="3" />
      <rect x="14" y="14" width="892" height="592" rx="10" fill="none" stroke="#4ade80" strokeWidth="0.7" opacity="0.28" />

      {/* Realistic Copper Trace Bus Network */}
      <g stroke="#22c55e" strokeWidth="1.2" fill="none" opacity="0.32">
        <path d="M 110 85 H 450 V 190 H 520" />
        <path d="M 110 92 H 442 V 198 H 520" />
        <path d="M 110 99 H 434 V 206 H 520" />
        <path d="M 225 270 V 350 H 390 V 450" />
        <path d="M 233 270 V 342 H 398 V 450" />
        <path d="M 320 270 V 325 H 460 V 250 H 520" />
        <path d="M 415 270 V 318 H 472 V 258 H 520" />
        <path d="M 155 410 H 240 V 490 H 330" />
        <path d="M 155 422 H 232 V 502 H 330" />
        <path d="M 600 135 H 760 V 185 H 825" />
        <path d="M 600 144 H 752 V 193 H 825" />
        <path d="M 55 240 V 440 H 95" />
        <path d="M 62 240 V 430 H 95" />
        <path d="M 510 300 H 780 V 265" />
        <path d="M 510 308 H 788 V 265" />
      </g>

      {/* Corner Mounting Screws */}
      <MountingScrew cx={28} cy={28} />
      <MountingScrew cx={892} cy={28} />
      <MountingScrew cx={28} cy={592} />
      <MountingScrew cx={892} cy={592} />

      {/* Top Pin Headers */}
      <PinHeader
        x={195}
        y={32}
        cols={2}
        rows={14}
        horizontal
        label="Expansion Bus Header J1"
        info="28-pin dual-row address/data expansion bus header"
        onInspect={onInspect}
      />
      <PinHeader
        x={335}
        y={32}
        cols={2}
        rows={14}
        horizontal
        label="I/O Port Bus Header J2"
        info="28-pin dual-row 8051 I/O expansion header"
        onInspect={onInspect}
      />
      <text x="456" y="38" fill="#e6f7ec" fontSize="9.5" fontFamily="monospace" fontWeight="700">+5V</text>
      <text x="456" y="51" fill="#e6f7ec" fontSize="9.5" fontFamily="monospace" fontWeight="700">GND</text>
      <circle cx="484" cy="35" r="3" fill="#e2c060" stroke="#064e3b" />
      <circle cx="484" cy="48" r="3" fill="#e2c060" stroke="#064e3b" />

      {/* Top-right CONTRAST & BRIGHT white 4-pin connectors + C14 trimmer */}
      <g
        className="cursor-pointer"
        onMouseEnter={() => onInspect({ title: 'C14 / Contrast Trimmer', detail: 'Display supply decoupling capacitor & bias trim' })}
      >
        <circle cx="640" cy="40" r="9" fill="#cbd5e1" stroke="#334155" strokeWidth="1.2" />
        <circle cx="640" cy="40" r="4.5" fill="#f8fafc" />
        <line x1="637" y1="40" x2="643" y2="40" stroke="#475569" strokeWidth="1.5" />
        <text x="631" y="61" fill="#e6f7ec" fontSize="8.5" fontFamily="monospace" fontWeight="700">C14</text>
        <AxialResistor x={657} y={28} vertical />
      </g>

      <g
        className="cursor-pointer"
        onMouseEnter={() => onInspect({ title: 'CONTRAST Connector', detail: '4-pin JST header for external LCD contrast control' })}
      >
        <rect x="688" y="20" width="52" height="32" rx="3" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.2" />
        <rect x="694" y="25" width="40" height="16" fill="#e2e8f0" />
        {[0, 1, 2, 3].map((i) => (
          <rect key={i} x={698 + i * 10} y="29" width="3" height="8" fill="#94a3b8" />
        ))}
        <text x="714" y="64" textAnchor="middle" fill="#e6f7ec" fontSize="8.5" fontFamily="monospace" fontWeight="700">CONTRAST</text>
      </g>

      <g
        className="cursor-pointer"
        onMouseEnter={() => onInspect({ title: 'BRIGHT Connector', detail: '4-pin JST header for external display backlight brightness' })}
      >
        <rect x="762" y="20" width="52" height="32" rx="3" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.2" />
        <rect x="768" y="25" width="40" height="16" fill="#e2e8f0" />
        {[0, 1, 2, 3].map((i) => (
          <rect key={i} x={772 + i * 10} y="29" width="3" height="8" fill="#94a3b8" />
        ))}
        <text x="788" y="64" textAnchor="middle" fill="#e6f7ec" fontSize="8.5" fontFamily="monospace" fontWeight="700">BRIGHT</text>
      </g>

      {/* RS232 DB9 Female Connector (Top Right Edge) */}
      <g
        className="cursor-pointer"
        onMouseEnter={() => onInspect({ title: 'RS232 DB9 Port', detail: '9-pin serial UART interface connected via MC1489P line receiver' })}
      >
        <rect x="846" y="62" width="36" height="106" rx="5" fill="#e2e8f0" stroke="#475569" strokeWidth="1.5" />
        <circle cx="864" cy="75" r="7" fill="#334155" stroke="#94a3b8" strokeWidth="1.5" />
        <circle cx="864" cy="75" r="3" fill="#0f172a" />
        <circle cx="864" cy="155" r="7" fill="#334155" stroke="#94a3b8" strokeWidth="1.5" />
        <circle cx="864" cy="155" r="3" fill="#0f172a" />
        <rect x="853" y="88" width="22" height="54" rx="4" fill="#2563eb" stroke="#1e3a8a" strokeWidth="1.2" />
        {[0, 1, 2, 3, 4].map((i) => (
          <circle key={`a-${i}`} cx="860" cy={95 + i * 10} r="2.1" fill="#0f172a" stroke="#93c5fd" strokeWidth="0.6" />
        ))}
        {[0, 1, 2, 3].map((i) => (
          <circle key={`b-${i}`} cx="868" cy={100 + i * 10} r="2.1" fill="#0f172a" stroke="#93c5fd" strokeWidth="0.6" />
        ))}
        <text x="897" y="115" textAnchor="middle" fill="#e6f7ec" fontSize="10" fontFamily="monospace" fontWeight="700" transform="rotate(-90 897 115)">
          RS232
        </text>
        {/* RS232 Activity Indicator */}
        <circle cx="842" cy="175" r="3.5" fill={rs232Active && powered ? '#38bdf8' : '#1e293b'} />
      </g>

      {/* Power ON / OFF Switch & Jumpers below RS232 */}
      <g
        className="cursor-pointer"
        onClick={onTogglePower}
        onMouseEnter={() => onInspect({ title: 'Power Switch (ON / OFF)', detail: 'Click to toggle +5V board power' })}
      >
        <rect x="855" y="182" width="22" height="44" rx="3" fill="#111827" stroke="#475569" strokeWidth="1" />
        <rect
          x="858"
          y={powered ? 186 : 206}
          width="16"
          height="16"
          rx="2"
          fill={powered ? '#22c55e' : '#ef4444'}
          stroke="#f8fafc"
          strokeWidth="0.8"
        />
        <text x="883" y="196" fill="#e6f7ec" fontSize="8.5" fontFamily="monospace" fontWeight="700">ON</text>
        <text x="883" y="224" fill="#e6f7ec" fontSize="8.5" fontFamily="monospace" fontWeight="700">OFF</text>
        <PinHeader x={857} y={232} cols={2} rows={4} label="Serial Mode Jumpers" info="RS232 / Monitor boot selection jumpers" onInspect={onInspect} />
      </g>

      {/* Left Edge Headers & Power Connector */}
      <PinHeader x={32} y={262} cols={2} rows={9} label="Port P1 & P0 Header" info="18-pin dual-row breakout for 8051 Port 1 and Port 0" onInspect={onInspect} />
      <text x="60" y="305" fill="#e6f7ec" fontSize="8.5" fontFamily="monospace" fontWeight="700" transform="rotate(90 60 305)">P1&amp;0</text>
      <PinHeader x={32} y={365} cols={2} rows={20} label="System Expansion Header" info="40-pin dual-row system bus & I/O breakout header" onInspect={onInspect} />

      <g
        className="cursor-pointer"
        onMouseEnter={() => onInspect({ title: '+5V GND Power Input', detail: '4-pin polarized regulated +5V DC power input header' })}
      >
        <rect x="68" y="514" width="32" height="58" rx="3" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1.2" />
        <rect x="74" y="520" width="16" height="46" fill="#e2e8f0" />
        {[0, 1, 2, 3].map((i) => (
          <rect key={i} x="78" y={525 + i * 11} width="8" height="3" fill="#94a3b8" />
        ))}
        <text x="74" y="510" fill="#e6f7ec" fontSize="8.5" fontFamily="monospace" fontWeight="700">U14</text>
        <text x="108" y="582" fill="#e6f7ec" fontSize="8.5" fontFamily="monospace" fontWeight="700">+5V GND</text>
      </g>

      {/* ==================== ALL ICs ON ST8051-01 KIT ==================== */}

      {/* Far-left column: 74LS19A (x2) */}
      <DipIC
        x={44} y={48} w={26} h={64} pinsPerSide={7}
        label="74LS19A" designator="74LS04" designatorPos="bottom"
        info="Hex Schmitt-Trigger Inverter / Clock Conditioning IC"
        onInspect={onInspect}
      />
      <DipIC
        x={44} y={136} w={26} h={64} pinsPerSide={7}
        label="74LS19A" designator="U3" designatorPos="bottom"
        info="Hex Inverter / Reset & Key Debounce Buffer"
        onInspect={onInspect}
      />

      {/* Second column upper: 8085A6S / K6880A (U2) */}
      <DipIC
        x={114} y={76} w={42} h={108} pinsPerSide={12}
        label="8085A6S" subLabel="K6880A" designator="74LS04" designatorPos="top"
        info="Bus Interface / Peripheral Controller IC (Socket U2)"
        onInspect={onInspect}
      />
      <text x="135" y="198" textAnchor="middle" fill="#e6f7ec" fontSize="9" fontFamily="monospace" fontWeight="700">U2</text>

      {/* Three Large 40-pin DIPs: U2, U3, U4 */}
      <DipIC
        x={200} y={76} w={50} h={168} pinsPerSide={20}
        label="8085A6S" subLabel="K6880R" designator="U2" designatorPos="bottom"
        info="Primary 40-Pin Microcontroller / CPU Socket (Running 8051 Core)"
        onInspect={onInspect}
      />
      <text x="225" y="70" textAnchor="middle" fill="#e6f7ec" fontSize="8.5" fontFamily="monospace" fontWeight="700">U3</text>

      <DipIC
        x={290} y={76} w={50} h={168} pinsPerSide={20}
        label="8085A6S" subLabel="K6880R" designator="U3" designatorPos="bottom"
        info="40-Pin Programmable Peripheral Interface (8255 PPI / Port Expander)"
        onInspect={onInspect}
      />
      <text x="315" y="70" textAnchor="middle" fill="#e6f7ec" fontSize="8.5" fontFamily="monospace" fontWeight="700">U3</text>

      <DipIC
        x={380} y={76} w={50} h={168} pinsPerSide={20}
        label="8085A6S" subLabel="K6880A" designator="U4" designatorPos="bottom"
        info="40-Pin Keyboard/Display Controller (8279 / Port Multiplexer)"
        onInspect={onInspect}
      />
      <text x="405" y="70" textAnchor="middle" fill="#e6f7ec" fontSize="8.5" fontFamily="monospace" fontWeight="700">U3</text>

      {/* Upper-center-right ICs: 74LS76S, MC1489P, 74LS14S x2 */}
      <DipIC
        x={495} y={62} w={26} h={82} pinsPerSide={8}
        label="74LS76S"
        info="Dual J-K Flip-Flop for Single-Step & Interrupt Latch"
        onInspect={onInspect}
      />
      <DipIC
        x={562} y={82} w={118} h={42} pinsPerSide={10} orientation="horizontal"
        label="MC1489P" subLabel="CP QAB9418"
        info="Quad RS-232C Line Receiver IC (Interfaces DB9 RS232 to TTL UART)"
        onInspect={onInspect}
      />
      <DipIC
        x={746} y={82} w={24} h={66} pinsPerSide={7}
        label="74LS14S" designator="C13" designatorPos="top"
        info="Hex Schmitt-Trigger Inverter for RS232 Signal Shaping"
        onInspect={onInspect}
      />
      <DipIC
        x={792} y={82} w={24} h={66} pinsPerSide={7}
        label="74LS14S" designator="C13" designatorPos="top"
        info="Hex Schmitt-Trigger Inverter for Display/Keypad Buffering"
        onInspect={onInspect}
      />

      {/* Mid-left: 10K Resistor + 74LS138 */}
      <AxialResistor x={98} y={248} vertical />
      <text x="102" y="290" textAnchor="middle" fill="#e6f7ec" fontSize="8.5" fontFamily="monospace" fontWeight="700">10K</text>
      <DipIC
        x={128} y={248} w={26} h={78} pinsPerSide={8}
        label="74LS138" designator="C4" designatorPos="top"
        info="3-to-8 Line Address Decoder (Chip-Select Generator for ROM/RAM/I/O)"
        onInspect={onInspect}
      />
      <text x="158" y="340" fill="#e6f7ec" fontSize="8.5" fontFamily="monospace" fontWeight="700">C4</text>

      {/* Mid-center row: 74LS157 (U7), 74LS138 (U8), 74LS153 (U9), M03993 (U9), 74LS00 */}
      <DipIC
        x={192} y={302} w={26} h={80} pinsPerSide={8}
        label="74LS157" designator="U7" designatorPos="bottom"
        info="Quad 2-to-1 Line Data Selector / Multiplexer"
        onInspect={onInspect}
      />
      <DipIC
        x={244} y={302} w={26} h={80} pinsPerSide={8}
        label="74LS138" designator="U8" designatorPos="bottom"
        info="3-to-8 Decoder for 7-Segment Digit Scanning"
        onInspect={onInspect}
      />
      <DipIC
        x={296} y={302} w={26} h={80} pinsPerSide={8}
        label="74LS153" designator="U9" designatorPos="bottom"
        info="Dual 4-to-1 Multiplexer for Keypad Column Scanning"
        onInspect={onInspect}
      />
      <DipIC
        x={348} y={302} w={26} h={80} pinsPerSide={8}
        label="M03993" designator="U9" designatorPos="bottom"
        info="Latch / Buffer Logic IC for Display Bus"
        onInspect={onInspect}
      />
      <DipIC
        x={400} y={308} w={24} h={64} pinsPerSide={7}
        label="74LS00"
        info="Quad 2-Input NAND Gate Control Logic"
        onInspect={onInspect}
      />

      {/* Crystal Oscillator X1 Area */}
      <g
        className="cursor-pointer"
        onMouseEnter={() => onInspect({ title: 'X1 Crystal Oscillator (11.0592 MHz)', detail: 'Precision HC-49S quartz crystal + load capacitors C10/C13 for 8051 clock & RS232 baud rate' })}
      >
        <ellipse cx="478" cy="272" rx="6" ry="8" fill="#c25927" stroke="#7c2d12" />
        <ellipse cx="508" cy="272" rx="6" ry="8" fill="#c25927" stroke="#7c2d12" />
        <text x="478" y="294" textAnchor="middle" fill="#e6f7ec" fontSize="8.5" fontFamily="monospace" fontWeight="700">X1</text>
        <text x="506" y="294" textAnchor="middle" fill="#e6f7ec" fontSize="8.5" fontFamily="monospace" fontWeight="700">C13</text>
        <text x="478" y="306" textAnchor="middle" fill="#e6f7ec" fontSize="8.5" fontFamily="monospace" fontWeight="700">CRYSTAL</text>
        {/* Metallic HC-49S Crystal */}
        <rect x="434" y="394" width="38" height="16" rx="8" fill="#cbd5e1" stroke="#64748b" strokeWidth="1.2" />
        <rect x="440" y="398" width="26" height="8" rx="4" fill="#f1f5f9" />
        <text x="453" y="390" textAnchor="middle" fill="#e6f7ec" fontSize="8.5" fontFamily="monospace" fontWeight="700">X1</text>
        <text x="486" y="408" fill="#e6f7ec" fontSize="8.5" fontFamily="monospace" fontWeight="700">C10</text>
      </g>

      {/* Bottom-left: 27256K / K6886S + small U12 */}
      <DipIC
        x={114} y={376} w={46} h={184} pinsPerSide={16}
        label="27256K" subLabel="K6886S"
        info="32KB UV-Erasable Monitor EPROM (Stores Keypad Monitor Firmware)"
        onInspect={onInspect}
      />
      <DipIC
        x={216} y={472} w={24} h={74} pinsPerSide={8}
        label="74LS373" designator="U12" designatorPos="bottom"
        info="Octal D-Type Transparent Address Latch (ALE Demultiplexer)"
        onInspect={onInspect}
      />

      {/* Bottom-center silkscreen memory bank box: U12 (703 DOR), U13 (6264), U13 (7981 EPROM) */}
      <rect x="262" y="424" width="218" height="168" fill="none" stroke="#e6f7ec" strokeWidth="1" opacity="0.55" />
      <DipIC
        x={276} y={432} w={44} h={132} pinsPerSide={14}
        label="703" subLabel="DOR" designator="U12" designatorPos="bottom"
        info="28-Pin User Expansion Memory Socket"
        onInspect={onInspect}
      />
      <DipIC
        x={348} y={432} w={44} h={132} pinsPerSide={14}
        label="6264" designator="U13" designatorPos="bottom"
        info="6264 8KB CMOS Static RAM (User Code & Data Memory 2000H–3FFFH)"
        onInspect={onInspect}
      />
      <DipIC
        x={420} y={432} w={44} h={132} pinsPerSide={14}
        label="7981" subLabel="EPROM" designator="U13" designatorPos="bottom"
        info="28-Pin System EPROM / Firmware Memory IC"
        onInspect={onInspect}
      />

      {/* Decoupling Tantalum Capacitors scattered as on real PCB */}
      <TantalumCap x={58} y={38} />
      <TantalumCap x={165} y={65} />
      <TantalumCap x={272} y={214} label="C3" />
      <TantalumCap x={364} y={222} label="C3" />
      <TantalumCap x={436} y={62} />
      <TantalumCap x={538} y={60} label="C1" />
      <TantalumCap x={595} y={50} />
      <TantalumCap x={765} y={64} />
      <TantalumCap x={810} y={64} />
      <TantalumCap x={144} y={232} />
      <TantalumCap x={212} y={286} label="C2" />
      <TantalumCap x={264} y={286} label="C4" />
      <TantalumCap x={316} y={286} label="C3" />
      <TantalumCap x={368} y={286} label="C33" />
      <TantalumCap x={410} y={276} label="C13" />
      <TantalumCap x={402} y={396} label="C18" />
      <TantalumCap x={478} y={390} />
      <TantalumCap x={230} y={456} />

      {/* ==================== 6-DIGIT 7-SEGMENT DISPLAY ==================== */}
      <g
        onMouseEnter={() => onInspect({ title: '6-Digit 7-Segment LED Display', detail: 'Left 4 digits: 16-bit Hex Address / PC. Right 2 digits: 8-bit Hex Data / Port 1 Output' })}
      >
        <text x="690" y="158" textAnchor="middle" fill="#e6f7ec" fontSize="10" fontFamily="monospace" fontWeight="700" letterSpacing="1">
          DISPLAY
        </text>
        <rect x="492" y="164" width="346" height="84" rx="5" fill="#180505" stroke="#450a0a" strokeWidth="2" />
        {/* Address Digits (4) */}
        {[0, 1, 2, 3].map((idx) => (
          <SevenSegDigit
            key={`addr-${idx}`}
            x={502 + idx * 54}
            y={174}
            w={44}
            h={64}
            mask={displayDigits[idx]?.mask ?? 0}
            dp={displayDigits[idx]?.dp ?? false}
            lit={powered}
          />
        ))}
        {/* Small gap separating 4-digit address and 2-digit data */}
        {[4, 5].map((idx) => (
          <SevenSegDigit
            key={`data-${idx}`}
            x={728 + (idx - 4) * 52}
            y={174}
            w={44}
            h={64}
            mask={displayDigits[idx]?.mask ?? 0}
            dp={displayDigits[idx]?.dp ?? false}
            lit={powered}
          />
        ))}
      </g>

      {/* RP1 Current-Limiting Resistor Pack below Display */}
      <g
        className="cursor-pointer"
        onMouseEnter={() => onInspect({ title: 'RP1 Resistor Bank (8× 330Ω)', detail: 'Current-limiting resistors for the 7-segment display segments (a–g, dp)' })}
      >
        <text x="738" y="282" fill="#e6f7ec" fontSize="9" fontFamily="monospace" fontWeight="700">RP1</text>
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <AxialResistor key={i} x={762 + i * 8} y={260} vertical />
        ))}
      </g>

      {/* ==================== 30-KEY INTERACTIVE MATRIX KEYPAD ==================== */}
      <g>
        <rect x="518" y="302" width="348" height="278" rx="8" fill="#0d1117" stroke="#263140" strokeWidth="2" />

        {/* Columns 1 & 2: Blue Function Keys */}
        {blueKeys.map((row, rIdx) =>
          row.map((k, cIdx) => {
            const kx = 528 + cIdx * 56;
            const ky = 312 + rIdx * 52;
            const pressed = activeKey === k.id;
            return (
              <g
                key={k.id}
                className="cursor-pointer"
                onClick={() => onKeyPress(k.id)}
                onMouseEnter={() => onInspect({ title: `Function Key: ${k.line1} ${k.line2}`, detail: 'Click to operate trainer monitor manually' })}
              >
                <rect
                  x={kx}
                  y={ky + (pressed ? 2 : 0)}
                  width="50"
                  height={pressed ? 44 : 46}
                  rx="4"
                  fill={pressed ? '#1d4ed8' : '#2563eb'}
                  stroke="#60a5fa"
                  strokeWidth="1"
                />
                <rect x={kx + 3} y={ky + 3 + (pressed ? 2 : 0)} width="44" height="38" rx="3" fill={pressed ? '#1e40af' : '#1d4ed8'} opacity="0.65" />
                <text
                  x={kx + 25}
                  y={ky + (k.line2 ? 21 : 27) + (pressed ? 2 : 0)}
                  textAnchor="middle"
                  fill="#ffffff"
                  fontSize="9.5"
                  fontFamily="sans-serif"
                  fontWeight="700"
                >
                  {k.line1}
                </text>
                {k.line2 && (
                  <text
                    x={kx + 25}
                    y={ky + 34 + (pressed ? 2 : 0)}
                    textAnchor="middle"
                    fill="#dbeafe"
                    fontSize="9"
                    fontFamily="sans-serif"
                    fontWeight="700"
                  >
                    {k.line2}
                  </text>
                )}
              </g>
            );
          })
        )}

        {/* Columns 3–6: Black Control & Hex Keys (0–F) */}
        {blackKeys.map((row, rIdx) =>
          row.map((k, cIdx) => {
            const kx = 642 + cIdx * 54;
            const ky = 312 + rIdx * 52;
            const pressed = activeKey === k.id;
            return (
              <g
                key={k.id}
                className="cursor-pointer"
                onClick={() => onKeyPress(k.id)}
                onMouseEnter={() => onInspect({ title: `Key: ${k.line1} ${k.line2}`, detail: rIdx === 0 ? 'Monitor command key' : `Hex digit ${k.line1} for manual address/opcode entry` })}
              >
                <rect
                  x={kx}
                  y={ky + (pressed ? 2 : 0)}
                  width="48"
                  height={pressed ? 44 : 46}
                  rx="4"
                  fill={pressed ? '#334155' : '#1f242c'}
                  stroke="#475569"
                  strokeWidth="1"
                />
                <rect x={kx + 3} y={ky + 3 + (pressed ? 2 : 0)} width="42" height="38" rx="3" fill="#14181f" opacity="0.7" />
                <text
                  x={kx + 24}
                  y={ky + (k.line2 ? 21 : 29) + (pressed ? 2 : 0)}
                  textAnchor="middle"
                  fill="#f8fafc"
                  fontSize={rIdx === 0 ? '9.5' : '15'}
                  fontFamily="sans-serif"
                  fontWeight="700"
                >
                  {k.line1}
                </text>
                {k.line2 && (
                  <text
                    x={kx + 24}
                    y={ky + 34 + (pressed ? 2 : 0)}
                    textAnchor="middle"
                    fill="#cbd5e1"
                    fontSize="9"
                    fontFamily="sans-serif"
                    fontWeight="700"
                  >
                    {k.line2}
                  </text>
                )}
              </g>
            );
          })
        )}
      </g>

      {/* Bottom Right Board Model Silkscreen */}
      <text x="862" y="598" textAnchor="end" fill="#e6f7ec" fontSize="13.5" fontFamily="monospace" fontWeight="800" letterSpacing="0.8">
        ST8051-01 8051 MICROCONTROLLER KIT
      </text>
    </svg>
  );
}

/* ============================================================================
 * 7. KIT 2: AT89S51 DEVELOPMENT BOARD
 * ============================================================================ */

function AT89S51Board({
  powered,
  onTogglePower,
  onReset,
  p0,
  p1,
  p2,
  switches,
  onToggleSwitch,
  lcdBrightness,
  onChangeBrightness,
  onInspect,
  btActive,
}) {
  // Peripheral decoding from AT89S52 ports
  const buzzerOn = powered && ((p2 & 0x08) !== 0);
  const seg1On = powered && ((p2 & 0x01) !== 0 || p0 !== 0);
  const seg2On = powered && ((p2 & 0x02) !== 0 || p0 !== 0);
  const motorAIn1 = (p2 >> 4) & 1;
  const motorAIn2 = (p2 >> 5) & 1;
  const motorAState = !powered ? 'OFF' : motorAIn1 && !motorAIn2 ? 'CW' : !motorAIn1 && motorAIn2 ? 'CCW' : 'STOP';
  const motorBIn1 = (p2 >> 6) & 1;
  const motorBIn2 = (p2 >> 7) & 1;
  const motorBState = !powered ? 'OFF' : motorBIn1 && !motorBIn2 ? 'CW' : !motorBIn1 && motorBIn2 ? 'CCW' : 'STOP';

  return (
    <svg
      viewBox="0 0 920 620"
      className="w-full h-auto select-none drop-shadow-2xl"
      role="img"
      aria-label="AT89S51 Development Board PCB"
    >
      <defs>
        <linearGradient id="pcbTeal2" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#0f5c4e" />
          <stop offset="55%" stopColor="#0c4d42" />
          <stop offset="100%" stopColor="#083830" />
        </linearGradient>
        <linearGradient id="icBodyGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#2b3038" />
          <stop offset="50%" stopColor="#191d23" />
          <stop offset="100%" stopColor="#101317" />
        </linearGradient>
        <filter id="greenLedGlow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="4" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <filter id="redLedGlow" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="3" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Main Deep Teal PCB */}
      <rect x="8" y="8" width="904" height="604" rx="12" fill="url(#pcbTeal2)" stroke="#062923" strokeWidth="3" />
      <rect x="14" y="14" width="892" height="592" rx="8" fill="none" stroke="#2dd4bf" strokeWidth="0.6" opacity="0.22" />

      {/* Subtle Copper Traces */}
      <g stroke="#14b8a6" strokeWidth="1.2" fill="none" opacity="0.25">
        <path d="M 330 160 H 460 V 260 H 620" />
        <path d="M 330 170 H 450 V 270 H 620" />
        <path d="M 330 290 H 430 V 420 H 640" />
        <path d="M 270 360 V 470 H 550" />
        <path d="M 160 390 H 250 V 320" />
        <path d="M 500 50 H 500 V 180" />
      </g>

      {/* Corner Mounting Holes */}
      {[
        [26, 26],
        [894, 26],
        [26, 594],
        [894, 594],
      ].map(([cx, cy], i) => (
        <circle key={i} cx={cx} cy={cy} r="7" fill="#0f172a" stroke="#cbd5e1" strokeWidth="2.5" />
      ))}

      {/* ==================== POWER SECTION (TOP-LEFT) ==================== */}

      {/* DC Barrel Jack */}
      <g
        className="cursor-pointer"
        onMouseEnter={() => onInspect({ title: '12V DC Barrel Jack', detail: 'External 7–12V DC unregulated power input feeding the 7805 regulator' })}
      >
        <rect x="26" y="16" width="54" height="68" rx="4" fill="#181c22" stroke="#334155" strokeWidth="1.5" />
        <circle cx="53" cy="36" r="14" fill="#0b0e12" stroke="#475569" strokeWidth="1.5" />
        <circle cx="53" cy="36" r="4.5" fill="#94a3b8" />
        <text x="86" y="55" fill="#d1fae5" fontSize="8.5" fontFamily="monospace" fontWeight="700" transform="rotate(90 86 55)">12V DC</text>
      </g>

      {/* Green 2-Pin Battery Terminal Block */}
      <g
        className="cursor-pointer"
        onMouseEnter={() => onInspect({ title: 'Battery Connector (Terminal Block)', detail: '2-pin screw terminal for external battery supply (+V / GND)' })}
      >
        <rect x="114" y="20" width="56" height="44" rx="3" fill="#15803d" stroke="#166534" strokeWidth="1.5" />
        <circle cx="130" cy="40" r="9" fill="#94a3b8" stroke="#475569" strokeWidth="1.2" />
        <line x1="124" y1="40" x2="136" y2="40" stroke="#1e293b" strokeWidth="2" />
        <circle cx="154" cy="40" r="9" fill="#94a3b8" stroke="#475569" strokeWidth="1.2" />
        <line x1="148" y1="40" x2="160" y2="40" stroke="#1e293b" strokeWidth="2" />
        <text x="176" y="42" fill="#d1fae5" fontSize="8.5" fontFamily="monospace" fontWeight="700" transform="rotate(90 176 42)">GND</text>
      </g>

      {/* Power Push-Latching Switch (Clickable!) */}
      <g
        className="cursor-pointer"
        onClick={onTogglePower}
        onMouseEnter={() => onInspect({ title: 'Power Switch (ON/OFF)', detail: 'Click to toggle board +5V power ON or OFF' })}
      >
        <rect x="44" y="96" width="46" height="44" rx="4" fill="#64748b" stroke="#334155" strokeWidth="1.5" />
        <rect
          x="53"
          y="105"
          width="28"
          height="26"
          rx="3"
          fill={powered ? '#e2e8f0' : '#94a3b8'}
          stroke="#475569"
          strokeWidth="1.2"
        />
        <text x="67" y="152" textAnchor="middle" fill="#d1fae5" fontSize="9" fontFamily="monospace" fontWeight="700">
          {powered ? 'ON' : 'OFF'}
        </text>
      </g>

      {/* Power LED + R3 */}
      <g
        className="cursor-pointer"
        onMouseEnter={() => onInspect({ title: 'Power LED & R3', detail: '5mm LED indicating active +5V regulated rail from 7805' })}
      >
        <circle
          cx="126"
          cy="118"
          r="11"
          fill={powered ? '#22c55e' : '#1e293b'}
          stroke="#cbd5e1"
          strokeWidth="1.8"
          filter={powered ? 'url(#greenLedGlow)' : undefined}
        />
        <circle cx="122" cy="114" r="3.5" fill="#ffffff" opacity={powered ? 0.8 : 0.25} />
        <AxialResistor x={144} y={106} vertical />
        <text x="160" y="124" fill="#d1fae5" fontSize="8.5" fontFamily="monospace" fontWeight="700">R3</text>
      </g>

      {/* 7805 Voltage Regulator (TO-220) + Filter Capacitor */}
      <g
        className="cursor-pointer"
        onMouseEnter={() => onInspect({ title: '7805 REG Voltage Regulator', detail: 'LM7805 +5V 1A linear voltage regulator (TO-220) with electrolytic filter capacitor' })}
      >
        {/* Metallic Heatsink Tab */}
        <rect x="52" y="168" width="42" height="22" rx="2" fill="#cbd5e1" stroke="#64748b" strokeWidth="1.2" />
        <circle cx="73" cy="179" r="5" fill="#0f172a" stroke="#475569" strokeWidth="1" />
        {/* Black TO-220 Body */}
        <rect x="52" y="190" width="42" height="36" rx="2" fill="#181c22" stroke="#334155" strokeWidth="1" />
        <text x="73" y="206" textAnchor="middle" fill="#e2e8f0" fontSize="9.5" fontFamily="monospace" fontWeight="700">7805</text>
        <text x="73" y="218" textAnchor="middle" fill="#94a3b8" fontSize="7.5" fontFamily="monospace">L7805CV</text>
        {/* 3 Leads */}
        <rect x="60" y="226" width="3" height="14" fill="#cbd5e1" />
        <rect x="71.5" y="226" width="3" height="14" fill="#cbd5e1" />
        <rect x="83" y="226" width="3" height="14" fill="#cbd5e1" />
        <text x="73" y="254" textAnchor="middle" fill="#d1fae5" fontSize="9" fontFamily="monospace" fontWeight="700">7805 REG</text>

        {/* Electrolytic Filter Capacitor */}
        <circle cx="136" cy="222" r="19" fill="#1e1b4b" stroke="#6366f1" strokeWidth="1.5" />
        <circle cx="136" cy="222" r="13" fill="#cbd5e1" stroke="#475569" strokeWidth="1" />
        <line x1="127" y1="222" x2="145" y2="222" stroke="#64748b" strokeWidth="1.2" />
        <line x1="136" y1="213" x2="136" y2="231" stroke="#64748b" strokeWidth="1.2" />
      </g>

      {/* RESET Tactile Switch (Clickable!) */}
      <g
        className="cursor-pointer"
        onClick={onReset}
        onMouseEnter={() => onInspect({ title: 'RESET Switch', detail: 'Click to reset AT89S52 CPU (PC=0000H, clears ports & registers)' })}
      >
        <text x="148" y="160" textAnchor="middle" fill="#d1fae5" fontSize="9" fontFamily="monospace" fontWeight="700">RESET</text>
        <rect x="132" y="166" width="32" height="32" rx="4" fill="#cbd5e1" stroke="#475569" strokeWidth="1.2" />
        <circle cx="148" cy="182" r="10" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.2" />
        <circle cx="145" cy="179" r="3" fill="#fca5a5" opacity="0.6" />
      </g>

      {/* ==================== TOP EDGE HEADERS ==================== */}

      {/* ISP Programmer Pins */}
      <PinHeader
        x={206} y={24} cols={1} rows={6} horizontal
        label="ISP Programmer Pins"
        info="In-System Programming header (MOSI, MISO, SCK, RST, +5V, GND) for flashing AT89S51/AT89S52"
        onInspect={onInspect}
      />
      {['MOSI', 'MISO', 'SCK', 'RST', '+5V', 'GND'].map((lbl, i) => (
        <text key={lbl} x={212 + i * 7.5} y="46" fill="#d1fae5" fontSize="6.5" fontFamily="monospace" fontWeight="700" transform={`rotate(90 ${212 + i * 7.5} 46)`}>
          {lbl}
        </text>
      ))}

      {/* +5V & GND Header */}
      <PinHeader
        x={306} y={24} cols={2} rows={6} horizontal
        label="+5V & GND Power Header"
        info="2×6 power distribution pins for external sensors and modules"
        onInspect={onInspect}
      />
      <text x="360" y="34" fill="#d1fae5" fontSize="8.5" fontFamily="monospace" fontWeight="700">+5V</text>
      <text x="360" y="46" fill="#d1fae5" fontSize="8.5" fontFamily="monospace" fontWeight="700">GND</text>

      {/* LCD 8 & 4 Bit Header (16-pin) */}
      <PinHeader
        x={448} y={22} cols={1} rows={16} horizontal
        label="LCD 8 & 4 Bit Header (16-Pin)"
        info="Standard HD44780 16×2 Character LCD header (Vss, VDD, V0, RS, R/W, EN, DB0–DB7, LED+, LED-)"
        onInspect={onInspect}
      />
      {['Vss', 'VDD', 'V0', 'RS', 'R/W', 'EN', 'DB0', 'DB1', 'DB2', 'DB3', 'DB4', 'DB5', 'DB6', 'DB7', 'LED+', 'LED-'].map((lbl, i) => (
        <text key={lbl} x={454 + i * 7.5} y="42" fill="#d1fae5" fontSize="6" fontFamily="monospace" fontWeight="700" transform={`rotate(90 ${454 + i * 7.5} 42)`}>
          {lbl}
        </text>
      ))}

      {/* Board Title Silkscreen */}
      <text x="720" y="102" textAnchor="middle" fill="#e2f8f3" fontSize="18" fontFamily="sans-serif" fontWeight="800" letterSpacing="0.5">
        AT89S51
      </text>
      <text x="720" y="122" textAnchor="middle" fill="#ccfbf1" fontSize="14.5" fontFamily="sans-serif" fontWeight="700">
        Development
      </text>
      <text x="720" y="140" textAnchor="middle" fill="#ccfbf1" fontSize="14.5" fontFamily="sans-serif" fontWeight="700">
        Board
      </text>

      {/* ==================== MICROCONTROLLER CORE (AT89S52) ==================== */}

      {/* Port 1 & Port 3 Headers (Left of MCU) */}
      <PinHeader x={232} y={90} cols={2} rows={8} label="Port 1 Breakout (P1.0–P1.7)" info="8-bit bidirectional Port 1 header (also connects to 8 Output LEDs)" onInspect={onInspect} />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
        <text key={`p1-${i}`} x="228" y={98 + i * 7.5} textAnchor="end" fill="#d1fae5" fontSize="7" fontFamily="monospace" fontWeight="700">
          P1.{i}
        </text>
      ))}

      <PinHeader x={232} y={208} cols={2} rows={8} label="Port 3 Breakout (P3.0–P3.7)" info="8-bit Port 3 header (UART RXD/TXD, INT0/1, T0/1, RD/WR + 8 Switches)" onInspect={onInspect} />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
        <text key={`p3-${i}`} x="228" y={216 + i * 7.5} textAnchor="end" fill="#d1fae5" fontSize="7" fontFamily="monospace" fontWeight="700">
          P3.{i}
        </text>
      ))}

      {/* Serial Com. Pins (RXD, TXD, VCC, GND) */}
      <PinHeader x={194} y={208} cols={1} rows={4} label="Serial Com. Pins" info="TTL UART header (RXD, TXD, VCC, GND) for PC / USB-TTL adapter" onInspect={onInspect} />
      {['RXD', 'TXD', 'VCC', 'GND'].map((l, i) => (
        <text key={l} x="190" y={216 + i * 7.5} textAnchor="end" fill="#d1fae5" fontSize="6.5" fontFamily="monospace" fontWeight="700">
          {l}
        </text>
      ))}

      {/* Main 40-Pin Microcontroller IC: ATMEL AT89S52 24PI 0550A */}
      <DipIC
        x={276} y={76} w={64} h={246} pinsPerSide={20}
        label="ATMEL AT89S52" subLabel="24PI 0550A"
        info="40-Pin 8-Bit 8051-Compatible CMOS Microcontroller (8KB ISP Flash, 256B RAM, 32 I/O lines, 3 Timers, UART)"
        onInspect={onInspect}
      />

      {/* Port 0 & Port 2 Headers (Right of MCU) */}
      <PinHeader x={368} y={90} cols={2} rows={8} label="Port 0 Breakout (P0.0–P0.7)" info="Port 0 / AD0–AD7 header (drives 7-Segment data lines a–g, dp)" onInspect={onInspect} />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
        <text key={`p0-${i}`} x="390" y={98 + i * 7.5} fill="#d1fae5" fontSize="7" fontFamily="monospace" fontWeight="700">
          P0.{i}(AD{i})
        </text>
      ))}

      <PinHeader x={368} y={208} cols={2} rows={8} label="Port 2 Breakout (P2.0–P2.7)" info="Port 2 / A8–A15 header (drives 7-Seg select P2.0–P2.1, Buzzer P2.3, L293D P2.4–P2.7)" onInspect={onInspect} />
      {[7, 6, 5, 4, 3, 2, 1, 0].map((bit, i) => (
        <text key={`p2-${bit}`} x="390" y={216 + i * 7.5} fill="#d1fae5" fontSize="7" fontFamily="monospace" fontWeight="700">
          P2.{bit}(A{bit + 8})
        </text>
      ))}

      {/* Crystal Oscillator (11.0592 MHz) + C1, C2 */}
      <g
        className="cursor-pointer"
        onMouseEnter={() => onInspect({ title: '11.0592 MHz Crystal + C1, C2', detail: 'System clock resonator connected to XTAL1 (Pin 19) & XTAL2 (Pin 18) with 33pF ceramic caps' })}
      >
        <rect x="242" y="294" width="22" height="44" rx="8" fill="#cbd5e1" stroke="#64748b" strokeWidth="1.2" />
        <text x="253" y="319" textAnchor="middle" fill="#334155" fontSize="6.5" fontFamily="monospace" fontWeight="700" transform="rotate(-90 253 319)">11.0592</text>
        <ellipse cx="222" cy="306" rx="5" ry="7" fill="#d97706" stroke="#78350f" />
        <text x="206" y="310" fill="#d1fae5" fontSize="8" fontFamily="monospace" fontWeight="700">C1</text>
        <ellipse cx="222" cy="332" rx="5" ry="7" fill="#d97706" stroke="#78350f" />
        <text x="206" y="336" fill="#d1fae5" fontSize="8" fontFamily="monospace" fontWeight="700">C2</text>
      </g>

      {/* ==================== L293D MOTOR DRIVER SECTION (LOWER-LEFT) ==================== */}
      <g>
        <PinHeader x={58} y={310} cols={1} rows={2} horizontal label="MOTOR I/P (A)" info="Motor Channel A inputs (connected to P2.4 & P2.5)" onInspect={onInspect} />
        <text x="54" y="302" fill="#d1fae5" fontSize="8" fontFamily="monospace" fontWeight="700">MOTOR I/P</text>
        <PinHeader x={136} y={310} cols={1} rows={2} horizontal label="MOTOR O/P (A)" info={`Motor A Output — Current State: ${motorAState}`} onInspect={onInspect} />
        <text x="128" y="302" fill="#d1fae5" fontSize="8" fontFamily="monospace" fontWeight="700">MOTOR O/P</text>
        {/* Live Motor A indicator badge */}
        <rect x="174" y="304" width="38" height="16" rx="3" fill="#0f172a" stroke={motorAState === 'CW' ? '#22c55e' : motorAState === 'CCW' ? '#f59e0b' : '#334155'} />
        <text x="193" y="315" textAnchor="middle" fill={motorAState === 'CW' ? '#4ade80' : motorAState === 'CCW' ? '#fbbf24' : '#64748b'} fontSize="8" fontFamily="monospace" fontWeight="700">
          {motorAState}
        </text>

        <DipIC
          x={52} y={346} w={116} h={40} pinsPerSide={8} orientation="horizontal"
          label="L293D" subLabel="MOTOR DRIVER"
          info="Quadruple Half-H Driver IC (Drives 2 DC Motors Bidirectionally via P2.4–P2.7)"
          onInspect={onInspect}
        />

        <TantalumCap x={108} y={316} label="C6" color="#d97706" />
        <TantalumCap x={108} y={418} label="C5" color="#d97706" />

        <PinHeader x={58} y={412} cols={1} rows={2} horizontal label="MOTOR I/P (B)" info="Motor Channel B inputs (connected to P2.6 & P2.7)" onInspect={onInspect} />
        <text x="54" y="440" fill="#d1fae5" fontSize="8" fontFamily="monospace" fontWeight="700">MOTOR I/P</text>
        <PinHeader x={136} y={412} cols={1} rows={2} horizontal label="MOTOR O/P (B)" info={`Motor B Output — Current State: ${motorBState}`} onInspect={onInspect} />
        <text x="128" y="440" fill="#d1fae5" fontSize="8" fontFamily="monospace" fontWeight="700">MOTOR O/P</text>
        <rect x="174" y="408" width="38" height="16" rx="3" fill="#0f172a" stroke={motorBState === 'CW' ? '#22c55e' : motorBState === 'CCW' ? '#f59e0b' : '#334155'} />
        <text x="193" y="419" textAnchor="middle" fill={motorBState === 'CW' ? '#4ade80' : motorBState === 'CCW' ? '#fbbf24' : '#64748b'} fontSize="8" fontFamily="monospace" fontWeight="700">
          {motorBState}
        </text>
      </g>

      {/* ==================== BUZZER & BC547 TRANSISTOR (CENTER) ==================== */}
      <g
        className="cursor-pointer"
        onMouseEnter={() => onInspect({ title: 'Piezo Buzzer & BC547 Driver', detail: 'Active piezo buzzer driven by BC547 NPN transistor on Port P2.3 (SETB P2.3 to beep)' })}
      >
        <text x="454" y="190" textAnchor="middle" fill="#d1fae5" fontSize="8.5" fontFamily="monospace" fontWeight="700">BUZZER</text>
        {/* Buzzer body */}
        <circle cx="484" cy="230" r="32" fill="#181c22" stroke={buzzerOn ? '#f59e0b' : '#475569'} strokeWidth={buzzerOn ? 3 : 1.5} />
        <circle cx="484" cy="230" r="25" fill="#fef3c7" />
        <circle cx="484" cy="216" r="4.5" fill="none" stroke="#1e293b" strokeWidth="1" />
        <text x="484" y="219" textAnchor="middle" fill="#1e293b" fontSize="8" fontWeight="800">+</text>
        <text x="484" y="229" textAnchor="middle" fill="#1e293b" fontSize="6.5" fontFamily="sans-serif" fontWeight="700">HXD</text>
        <text x="484" y="237" textAnchor="middle" fill="#1e293b" fontSize="5.5" fontFamily="sans-serif" fontWeight="700">REMOVE</text>
        <text x="484" y="244" textAnchor="middle" fill="#1e293b" fontSize="5.2" fontFamily="sans-serif" fontWeight="700">SEAL AFTER</text>
        <text x="484" y="250" textAnchor="middle" fill="#1e293b" fontSize="5.2" fontFamily="sans-serif" fontWeight="700">WASHING</text>
        {buzzerOn && (
          <circle cx="484" cy="230" r="36" fill="none" stroke="#fbbf24" strokeWidth="2" strokeDasharray="4 4" />
        )}

        {/* BC547 NPN Transistor (TO-92) */}
        <path d="M 526 270 A 12 12 0 0 1 550 270 Z" fill="#181c22" stroke="#475569" strokeWidth="1" />
        <text x="556" y="266" fill="#d1fae5" fontSize="8.5" fontFamily="monospace" fontWeight="700">BC547</text>

        {/* R24, R25 Buzzer Resistors */}
        <AxialResistor x={486} y={292} vertical />
        <text x="478" y="314" textAnchor="end" fill="#d1fae5" fontSize="8" fontFamily="monospace" fontWeight="700">R24</text>
        <AxialResistor x={516} y={292} vertical />
        <text x="536" y="314" fill="#d1fae5" fontSize="8" fontFamily="monospace" fontWeight="700">R25</text>
      </g>

      {/* Secondary LCD Data Header & LCD Brightness Trimpot */}
      <PinHeader
        x={534} y={204} cols={1} rows={11} horizontal
        label="LCD Data Bus Header"
        info="Secondary LCD control/data breakout (RS, R/W, EN, DB0–DB7)"
        onInspect={onInspect}
      />
      {['RS', 'R/W', 'EN', 'DB0', 'DB1', 'DB2', 'DB3', 'DB4', 'DB5', 'DB6', 'DB7'].map((l, i) => (
        <text key={`lcd2-${l}`} x={540 + i * 7.5} y="224" fill="#d1fae5" fontSize="6" fontFamily="monospace" fontWeight="700" transform={`rotate(90 ${540 + i * 7.5} 224)`}>
          {l}
        </text>
      ))}

      {/* Interactive LCD Brightness Potentiometer */}
      <g
        className="cursor-pointer"
        onClick={() => onChangeBrightness((lcdBrightness + 25) % 125 || 25)}
        onMouseEnter={() => onInspect({ title: `LCD Brightness Trimpot (${lcdBrightness}%)`, detail: '10KΩ preset potentiometer for display contrast/brightness — click to adjust' })}
      >
        <rect x="752" y="198" width="42" height="42" rx="4" fill="#0284c7" stroke="#bae6fd" strokeWidth="1.5" />
        <g transform={`translate(773, 219) rotate(${(lcdBrightness / 100) * 240 - 120})`}>
          <circle cx="0" cy="0" r="14" fill="#e0f2fe" stroke="#0369a1" strokeWidth="1.2" />
          <rect x="-2.5" y="-10" width="5" height="20" rx="1" fill="#0369a1" />
          <rect x="-10" y="-2.5" width="20" height="5" rx="1" fill="#0369a1" />
        </g>
        <text x="773" y="254" textAnchor="middle" fill="#d1fae5" fontSize="8" fontFamily="monospace" fontWeight="700">
          BRIGHT {lcdBrightness}%
        </text>
      </g>

      {/* ==================== MULTIPLEX 2-DIGIT 7-SEGMENT DISPLAY ==================== */}
      <g
        onMouseEnter={() => onInspect({ title: 'Multiplex 7-Segment (SEG2 & SEG1)', detail: '2-digit common-cathode 7-segment display driven by Port 0 (segments) & Port 2.0/2.1 (digit select)' })}
      >
        <text x="646" y="274" textAnchor="middle" fill="#d1fae5" fontSize="9.5" fontFamily="monospace" fontWeight="700">SEG2</text>
        <text x="734" y="274" textAnchor="middle" fill="#d1fae5" fontSize="9.5" fontFamily="monospace" fontWeight="700">SEG1</text>

        <rect x="602" y="280" width="176" height="106" rx="4" fill="#9ca3af" stroke="#4b5563" strokeWidth="2" />
        <g opacity={0.35 + (lcdBrightness / 100) * 0.65}>
          <SevenSegDigit x={614} y={290} w={68} h={86} mask={p0} dp={(p0 & 0x80) !== 0} lit={seg2On} bg="#7c8591" />
          <SevenSegDigit x={700} y={290} w={68} h={86} mask={p0} dp={(p0 & 0x80) !== 0} lit={seg1On} bg="#7c8591" />
        </g>

        {/* Surrounding resistors R16, R17, R18, R19 */}
        <AxialResistor x={576} y={294} vertical />
        <text x="572" y="314" textAnchor="end" fill="#d1fae5" fontSize="8" fontFamily="monospace" fontWeight="700">R17</text>
        <AxialResistor x={562} y={356} vertical={false} />
        <text x="576" y="352" textAnchor="middle" fill="#d1fae5" fontSize="8" fontFamily="monospace" fontWeight="700">R16</text>
        <AxialResistor x={788} y={310} vertical={false} />
        <text x="802" y="306" textAnchor="middle" fill="#d1fae5" fontSize="8" fontFamily="monospace" fontWeight="700">R18</text>
        <AxialResistor x={788} y={362} vertical={false} />
        <text x="802" y="358" textAnchor="middle" fill="#d1fae5" fontSize="8" fontFamily="monospace" fontWeight="700">R19</text>

        {/* R8–R15 Segment Resistors */}
        {[8, 9, 10, 11, 12, 13, 14, 15].map((num, idx) => (
          <g key={`r-${num}`}>
            <text x={582 + idx * 14} y="432" textAnchor="middle" fill="#d1fae5" fontSize="7" fontFamily="monospace" fontWeight="700">R{num}</text>
            <AxialResistor x={578 + idx * 14} y={436} vertical />
          </g>
        ))}

        {/* Segment Breakout Header */}
        <PinHeader x={582} y={518} cols={1} rows={10} horizontal label="7-Segment Bus Header" info="Direct pin access for segments a–g, dp, SEG1, SEG2" onInspect={onInspect} />
      </g>

      {/* ==================== 8 OUTPUT LEDs (LED8 -> LED1, MAPPED TO PORT 1) ==================== */}
      <g>
        <rect x="256" y="378" width="286" height="58" rx="6" fill="#06312a" stroke="#14b8a6" strokeWidth="1" opacity="0.85" />
        {[7, 6, 5, 4, 3, 2, 1, 0].map((bit, idx) => {
          const isLit = powered && ((p1 >> bit) & 1) === 1;
          const cx = 278 + idx * 34;
          return (
            <g
              key={`led-${bit}`}
              className="cursor-pointer"
              onMouseEnter={() => onInspect({ title: `LED${bit + 1} (Port P1.${bit})`, detail: `Output LED mapped to P1.${bit} — Currently ${isLit ? 'HIGH (ON)' : 'LOW (OFF)'}` })}
            >
              <circle cx={cx} cy={402} r="12" fill="#1e293b" stroke="#64748b" strokeWidth="1.5" />
              <circle
                cx={cx}
                cy={402}
                r="9.5"
                fill={isLit ? '#ef4444' : '#3b1d1d'}
                filter={isLit ? 'url(#redLedGlow)' : undefined}
              />
              <circle cx={cx - 3} cy={399} r="2.8" fill="#ffffff" opacity={isLit ? 0.85 : 0.2} />
              <text x={cx} y={429} textAnchor="middle" fill="#d1fae5" fontSize="7.5" fontFamily="monospace" fontWeight="700">
                LED{bit + 1}
              </text>
            </g>
          );
        })}
        <PinHeader x={274} y={452} cols={1} rows={8} horizontal label="8-LED Port Header" info="Jumper header linking LED1–LED8 to Port 1 (P1.0–P1.7)" onInspect={onInspect} />
      </g>

      {/* ==================== 8 TACTILE SWITCHES (SW8 -> SW1, MAPPED TO PORT 3) ==================== */}
      <g>
        <rect x="52" y="510" width="492" height="72" rx="6" fill="#06312a" stroke="#14b8a6" strokeWidth="1" opacity="0.85" />
        {[7, 6, 5, 4, 3, 2, 1, 0].map((bit, idx) => {
          const pressed = ((switches >> bit) & 1) === 0; // active-low
          const sx = 68 + idx * 60;
          return (
            <g
              key={`sw-${bit}`}
              className="cursor-pointer"
              onClick={() => onToggleSwitch(bit)}
              onMouseEnter={() => onInspect({ title: `Switch SW${bit + 1} (Port P3.${bit})`, detail: `Active-low tactile input on P3.${bit} — Click to toggle (${pressed ? 'PRESSED / LOW' : 'RELEASED / HIGH'})` })}
            >
              <rect x={sx} y={520} width="38" height="38" rx="4" fill="#94a3b8" stroke="#334155" strokeWidth="1.2" />
              <circle cx={sx + 6} cy={526} r="2" fill="#1e293b" />
              <circle cx={sx + 32} cy={526} r="2" fill="#1e293b" />
              <circle cx={sx + 6} cy={552} r="2" fill="#1e293b" />
              <circle cx={sx + 32} cy={552} r="2" fill="#1e293b" />
              <rect
                x={sx + 8}
                y={528 + (pressed ? 2 : 0)}
                width="22"
                height="22"
                rx="3"
                fill={pressed ? '#991b1b' : '#dc2626'}
                stroke={pressed ? '#fca5a5' : '#7f1d1d'}
                strokeWidth="1.5"
              />
              {pressed && <circle cx={sx + 19} cy={541} r="3" fill="#fef08a" />}
              <text x={sx + 19} y={574} textAnchor="middle" fill="#d1fae5" fontSize="9" fontFamily="monospace" fontWeight="700">
                SW{bit + 1}
              </text>
            </g>
          );
        })}
      </g>

      {/* ==================== BLUETOOTH CONNECTOR (BOTTOM-RIGHT) ==================== */}
      <g
        className="cursor-pointer"
        onMouseEnter={() => onInspect({ title: 'Bluetooth Connector (HC-05 / HC-06)', detail: '6-pin UART Bluetooth module socket (STATE, TX, RX, GND, VCC, EN)' })}
      >
        <rect x="742" y="454" width="136" height="126" rx="5" fill="#06312a" stroke="#2dd4bf" strokeWidth="1" strokeDasharray="3 2" />
        <PinHeader x={762} y={474} cols={1} rows={6} label="Bluetooth Male Header" info="Bluetooth HC-05 breakout pins" onInspect={onInspect} />
        <PinHeader x={838} y={474} cols={1} rows={6} label="Bluetooth Female Socket" info="Plug-in socket for HC-05 / HC-06 Bluetooth module" onInspect={onInspect} />
        {['STATE', 'TX', 'RX', 'GND', 'VCC', 'EN'].map((l, i) => (
          <text key={`bt-${l}`} x="806" y={482 + i * 7.5} textAnchor="middle" fill="#d1fae5" fontSize="7.5" fontFamily="monospace" fontWeight="700">
            {l}
          </text>
        ))}
        <circle cx="860" cy="466" r="4" fill={powered && btActive ? '#38bdf8' : '#1e293b'} />
        <text x="810" y="568" textAnchor="middle" fill="#ccfbf1" fontSize="9" fontFamily="monospace" fontWeight="700">
          BLUETOOTH
        </text>
      </g>
    </svg>
  );
}

/* ============================================================================
 * 8. MAIN REACT APPLICATION (Exportable Workbench + Dual-Kit Controller)
 * ============================================================================ */

export default function App() {
  const [selectedKit, setSelectedKit] = useState('st8051'); // 'st8051' | 'at89s51'
  const [powered, setPowered] = useState(true);
  const [running, setRunning] = useState(false);
  const [speedHz, setSpeedHz] = useState(8);
  const [muted, setMuted] = useState(false);
  const [activeTab, setActiveTab] = useState('asm'); // 'asm' | 'regs' | 'io'

  // CPU State
  const [cpu, setCpu] = useState(() => createInitialCPUState());

  // ST8051-01 Monitor / Manual Keypad State
  const [monitorMode, setMonitorMode] = useState('ADDR'); // 'ADDR' | 'DATA' | 'RUN' | 'REG'
  const [monAddr, setMonAddr] = useState(0x2000);
  const [activeKey, setActiveKey] = useState(null);
  const [statusBanner, setStatusBanner] = useState('Ready — Enter hex bytes via keypad or assemble 8051 ASM.');

  // AT89S51 Board Peripherals
  const [switches, setSwitches] = useState(0xff); // 8 switches active-low (1 = released, 0 = pressed)
  const [lcdBrightness, setLcdBrightness] = useState(100);

  // ASM Editor State
  const [asmCode, setAsmCode] = useState(PRESET_PROGRAMS.st8051[0].code);
  const [asmResult, setAsmResult] = useState(null);

  // Hover Component Inspector
  const [inspected, setInspected] = useState({
    title: 'ST8051-01 8051 Microcontroller Kit',
    detail: 'Hover over any IC, header, display, or switch to inspect its part number and role.',
  });

  // Web Audio Buzzer Ref
  const audioCtxRef = useRef(null);
  const oscRef = useRef(null);

  // Assemble & Load helper
  const handleAssembleAndLoad = useCallback(
    (codeToCompile = asmCode, autoRun = false) => {
      const res = assemble8051(codeToCompile);
      setAsmResult(res);
      if (!res.ok) {
        setRunning(false);
        setStatusBanner(`Assembly failed with ${res.errors.length} error(s).`);
        return;
      }
      const next = createInitialCPUState();
      for (const seg of res.segments) {
        for (let i = 0; i < seg.bytes.length; i++) {
          next.code[(seg.addr + i) & 0xffff] = seg.bytes[i];
        }
      }
      next.pc = res.startAddr;
      setCpu(next);
      setMonAddr(res.startAddr);
      setMonitorMode(autoRun ? 'RUN' : 'ADDR');
      setRunning(autoRun);
      setStatusBanner(
        `Assembled ${res.listing.length} lines (${res.segments.reduce((a, s) => a + s.bytes.length, 0)} bytes) at ${toHex(res.startAddr, 4)}H.`
      );
    },
    [asmCode]
  );

  // Switch between Kit 1 & Kit 2
  const handleSelectKit = (kitId) => {
    setSelectedKit(kitId);
    setRunning(false);
    const defaultProg = PRESET_PROGRAMS[kitId][0];
    setAsmCode(defaultProg.code);
    const res = assemble8051(defaultProg.code);
    setAsmResult(res);
    const next = createInitialCPUState();
    if (res.ok) {
      for (const seg of res.segments) {
        for (let i = 0; i < seg.bytes.length; i++) {
          next.code[(seg.addr + i) & 0xffff] = seg.bytes[i];
        }
      }
      next.pc = res.startAddr;
      setMonAddr(res.startAddr);
    }
    setCpu(next);
    setSwitches(0xff);
    setMonitorMode('ADDR');
    setInspected({
      title: kitId === 'st8051' ? 'ST8051-01 8051 Microcontroller Kit' : 'AT89S51 Development Board',
      detail: 'Hover over any IC, header, display, or switch to inspect its part number and role.',
    });
    setStatusBanner(`Loaded ${defaultProg.name}. Click Run or Step to execute.`);
  };

  // Load initial program on mount
  useEffect(() => {
    handleAssembleAndLoad(PRESET_PROGRAMS.st8051[0].code, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // CPU Execution Loop
  useEffect(() => {
    if (!running || !powered) return undefined;
    const intervalMs = Math.max(25, Math.round(1000 / speedHz));
    const timer = setInterval(() => {
      setCpu((prev) => step8051(prev, switches));
    }, intervalMs);
    return () => clearInterval(timer);
  }, [running, powered, speedHz, switches]);

  // Piezo Buzzer Audio Synthesis (AT89S51 P2.3)
  const buzzerActive = selectedKit === 'at89s51' && powered && running && (cpu.sfr[SFR.P2 - 0x80] & 0x08) !== 0 && !muted;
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
        // Ignore audio errors when autoplay blocked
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

  // Manual Keypad Handler for ST8051-01 Trainer Kit
  const handleKeypadPress = (key) => {
    if (!powered) {
      setStatusBanner('Board power is OFF. Flip the ON/OFF switch near RS232 first.');
      return;
    }
    setActiveKey(key);
    setTimeout(() => setActiveKey(null), 140);

    if (/^[0-9A-F]$/.test(key)) {
      const nib = parseInt(key, 16);
      if (monitorMode === 'DATA') {
        setCpu((prev) => {
          const next = cloneCPUState(prev);
          next.code = new Uint8Array(prev.code);
          const cur = next.code[monAddr];
          next.code[monAddr] = ((cur << 4) | nib) & 0xff;
          return next;
        });
        setStatusBanner(`Entered nibble ${key} at ${toHex(monAddr, 4)}H (Press STORE or EXAMINE NEXT).`);
      } else {
        setRunning(false);
        setMonitorMode('ADDR');
        setMonAddr((prev) => ((prev << 4) | nib) & 0xffff);
      }
      return;
    }

    switch (key) {
      case 'EXAMINE':
      case 'EXMR':
        setRunning(false);
        setMonitorMode('DATA');
        setStatusBanner(`Examining memory ${toHex(monAddr, 4)}H = ${toHex(cpu.code[monAddr], 2)}H. Type hex to edit.`);
        break;
      case 'EXNEXT':
      case 'INCR':
      case 'DUMPNEXT':
        setRunning(false);
        setMonAddr((prev) => (prev + 1) & 0xffff);
        setMonitorMode('DATA');
        setStatusBanner(`Advanced to ${toHex((monAddr + 1) & 0xffff, 4)}H.`);
        break;
      case 'DECR':
      case 'DUMPPRE':
        setRunning(false);
        setMonAddr((prev) => (prev - 1) & 0xffff);
        setMonitorMode('DATA');
        setStatusBanner(`Moved back to ${toHex((monAddr - 1) & 0xffff, 4)}H.`);
        break;
      case 'STORE':
        setRunning(false);
        setMonitorMode('ADDR');
        setStatusBanner(`Stored ${toHex(cpu.code[monAddr], 2)}H at ${toHex(monAddr, 4)}H.`);
        break;
      case 'FETCH':
        setRunning(false);
        setMonitorMode('REG');
        setStatusBanner(`Fetched CPU Accumulator A = ${toHex(cpu.sfr[SFR.ACC - 0x80], 2)}H, PC = ${toHex(cpu.pc, 4)}H.`);
        break;
      case 'RUN':
        setCpu((prev) => ({ ...cloneCPUState(prev), pc: monAddr }));
        setMonitorMode('RUN');
        setRunning(true);
        setStatusBanner(`Executing program from ${toHex(monAddr, 4)}H...`);
        break;
      case 'PULL':
        setRunning(false);
        setCpu((prev) => step8051(prev, switches));
        setMonitorMode('RUN');
        setStatusBanner(`Single-stepped 1 instruction.`);
        break;
      case 'CLEAR':
        setRunning(false);
        setMonAddr(0x2000);
        setMonitorMode('ADDR');
        setCpu((prev) => ({ ...cloneCPUState(prev), pc: 0x2000 }));
        setStatusBanner('Cleared monitor & reset PC to 2000H.');
        break;
      case 'SHIFT':
      case 'DISBR':
        setMonitorMode('ADDR');
        setStatusBanner(`Monitor ready — Address ${toHex(monAddr, 4)}H.`);
        break;
      default:
        break;
    }
  };

  // Compute 6-digit 7-Segment Display for ST8051-01
  const stDisplayDigits = useMemo(() => {
    const addrVal = monitorMode === 'RUN' ? cpu.pc : monAddr;
    const dataVal =
      monitorMode === 'RUN'
        ? cpu.sfr[SFR.P1 - 0x80]
        : monitorMode === 'REG'
        ? cpu.sfr[SFR.ACC - 0x80]
        : cpu.code[monAddr & 0xffff];

    const aStr = toHex(addrVal, 4);
    const dStr = toHex(dataVal, 2);
    return [
      { mask: HEX_TO_7SEG[parseInt(aStr[0], 16)], dp: false },
      { mask: HEX_TO_7SEG[parseInt(aStr[1], 16)], dp: false },
      { mask: HEX_TO_7SEG[parseInt(aStr[2], 16)], dp: false },
      { mask: HEX_TO_7SEG[parseInt(aStr[3], 16)], dp: monitorMode === 'ADDR' },
      { mask: HEX_TO_7SEG[parseInt(dStr[0], 16)], dp: false },
      { mask: HEX_TO_7SEG[parseInt(dStr[1], 16)], dp: monitorMode === 'DATA' },
    ];
  }, [cpu, monAddr, monitorMode]);

  const handleReset = () => {
    setRunning(false);
    setCpu((prev) => {
      const fresh = createInitialCPUState();
      fresh.code = prev.code; // preserve loaded program
      fresh.pc = asmResult?.startAddr ?? (selectedKit === 'st8051' ? 0x2000 : 0x0000);
      return fresh;
    });
    setStatusBanner('CPU reset — program memory preserved.');
  };

  const handleStep = () => {
    if (!powered) return;
    setRunning(false);
    setMonitorMode('RUN');
    setCpu((prev) => step8051(prev, switches));
  };

  const handleToggleSwitch = (bit) => {
    setSwitches((prev) => prev ^ (1 << bit));
  };

  const p0 = cpu.sfr[SFR.P0 - 0x80];
  const p1 = cpu.sfr[SFR.P1 - 0x80];
  const p2 = cpu.sfr[SFR.P2 - 0x80];
  const p3 = cpu.sfr[SFR.P3 - 0x80] & switches;
  const acc = cpu.sfr[SFR.ACC - 0x80];
  const regB = cpu.sfr[SFR.B - 0x80];
  const psw = cpu.sfr[SFR.PSW - 0x80];
  const sp = cpu.sfr[SFR.SP - 0x80];
  const dptr = (cpu.sfr[SFR.DPH - 0x80] << 8) | cpu.sfr[SFR.DPL - 0x80];
  const bank = regBankOffset(cpu);

  return (
    <div className="min-h-screen bg-[#12161d] text-slate-100 font-sans flex flex-col">
      {/* Compact Instrument Top Bar */}
      <header className="border-b border-slate-800 bg-[#171c25] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 text-emerald-400 font-semibold tracking-tight">
            <CircuitBoard className="w-5 h-5" />
            <span className="text-sm sm:text-base text-slate-100">8051 Hardware Trainer</span>
          </div>

          {/* Board Version Switcher */}
          <div className="flex bg-[#0e1218] p-0.5 rounded-lg border border-slate-800">
            <button
              type="button"
              onClick={() => handleSelectKit('st8051')}
              className={`px-3 py-1 rounded-md text-xs font-medium transition ${
                selectedKit === 'st8051'
                  ? 'bg-emerald-600 text-white shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              ST8051-01 Trainer Kit
            </button>
            <button
              type="button"
              onClick={() => handleSelectKit('at89s51')}
              className={`px-3 py-1 rounded-md text-xs font-medium transition ${
                selectedKit === 'at89s51'
                  ? 'bg-teal-600 text-white shadow'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              AT89S51 Dev Board
            </button>
          </div>
        </div>

        {/* Execution Controls */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setPowered((p) => !p)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium border transition ${
              powered
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-slate-800 border-slate-700 text-slate-400'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            {powered ? '+5V ON' : 'OFF'}
          </button>

          <button
            type="button"
            disabled={!powered}
            onClick={() => {
              setMonitorMode('RUN');
              setRunning((r) => !r);
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold transition disabled:opacity-40 ${
              running
                ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
            }`}
          >
            {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {running ? 'Pause' : 'Run'}
          </button>

          <button
            type="button"
            disabled={!powered}
            onClick={handleStep}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 disabled:opacity-40"
          >
            <StepForward className="w-3.5 h-3.5" />
            Step
          </button>

          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>

          <div className="flex items-center gap-1.5 bg-[#0e1218] px-2.5 py-1 rounded-md border border-slate-800">
            <Sliders className="w-3.5 h-3.5 text-slate-400" />
            <select
              aria-label="Execution Speed"
              value={speedHz}
              onChange={(e) => setSpeedHz(Number(e.target.value))}
              className="bg-transparent text-xs text-slate-200 focus:outline-none"
            >
              <option value={2} className="bg-slate-900">2 Hz</option>
              <option value={8} className="bg-slate-900">8 Hz</option>
              <option value={20} className="bg-slate-900">20 Hz</option>
              <option value={40} className="bg-slate-900">40 Hz</option>
            </select>
          </div>

          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            title={muted ? 'Unmute piezo buzzer' : 'Mute piezo buzzer'}
            className="p-1.5 rounded-md bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300"
          >
            {muted ? <VolumeX className="w-4 h-4 text-slate-500" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
          </button>
        </div>
      </header>

      {/* Main Split Workbench */}
      <main className="flex-1 grid grid-cols-1 xl:grid-cols-12 gap-4 p-4 max-w-[1600px] w-full mx-auto">
        {/* Left: 2D Realistic Interactive PCB Stage */}
        <section className="xl:col-span-8 flex flex-col gap-3">
          <div className="bg-[#0d1117] border border-slate-800 rounded-xl p-3 sm:p-4 flex items-center justify-center">
            {selectedKit === 'st8051' ? (
              <ST8051Board
                powered={powered}
                onTogglePower={() => setPowered((p) => !p)}
                displayDigits={stDisplayDigits}
                activeKey={activeKey}
                onKeyPress={handleKeypadPress}
                onInspect={setInspected}
                rs232Active={cpu.serialTxLog.length > 0 && running}
              />
            ) : (
              <AT89S51Board
                powered={powered}
                onTogglePower={() => setPowered((p) => !p)}
                onReset={handleReset}
                p0={p0}
                p1={p1}
                p2={p2}
                switches={switches}
                onToggleSwitch={handleToggleSwitch}
                lcdBrightness={lcdBrightness}
                onChangeBrightness={setLcdBrightness}
                onInspect={setInspected}
                btActive={cpu.serialTxLog.length > 0 && running}
              />
            )}
          </div>

          {/* Live Component Inspector & Status Strip */}
          <div className="bg-[#171c25] border border-slate-800 rounded-xl px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div className="flex items-start gap-2.5">
              <Info className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-slate-100">{inspected.title}: </span>
                <span className="text-slate-400">{inspected.detail}</span>
              </div>
            </div>
            <div className="font-mono text-[11px] text-amber-300 shrink-0">
              PC:{toHex(cpu.pc, 4)}H | {cpu.lastInstruction} | Cyc:{cpu.cycles}
            </div>
          </div>
        </section>

        {/* Right: ASM Programmer, Register/Memory & I/O Telemetry */}
        <aside className="xl:col-span-4 bg-[#171c25] border border-slate-800 rounded-xl flex flex-col overflow-hidden">
          {/* Panel Tabs */}
          <div className="grid grid-cols-3 border-b border-slate-800 bg-[#12161e] text-xs font-medium">
            <button
              type="button"
              onClick={() => setActiveTab('asm')}
              className={`py-2.5 flex items-center justify-center gap-1.5 border-b-2 transition ${
                activeTab === 'asm'
                  ? 'border-emerald-400 text-emerald-300 bg-[#171c25]'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Code2 className="w-3.5 h-3.5" />
              ASM Code
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('regs')}
              className={`py-2.5 flex items-center justify-center gap-1.5 border-b-2 transition ${
                activeTab === 'regs'
                  ? 'border-emerald-400 text-emerald-300 bg-[#171c25]'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Cpu className="w-3.5 h-3.5" />
              Registers
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('io')}
              className={`py-2.5 flex items-center justify-center gap-1.5 border-b-2 transition ${
                activeTab === 'io'
                  ? 'border-emerald-400 text-emerald-300 bg-[#171c25]'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Terminal className="w-3.5 h-3.5" />
              Serial &amp; I/O
            </button>
          </div>

          {/* Tab 1: 8051 ASM Editor */}
          {activeTab === 'asm' && (
            <div className="p-3.5 flex flex-col gap-3 flex-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-slate-400">Sample programs</span>
                <div className="flex flex-wrap gap-1.5">
                  {PRESET_PROGRAMS[selectedKit].map((prog) => (
                    <button
                      key={prog.id}
                      type="button"
                      onClick={() => {
                        setAsmCode(prog.code);
                        handleAssembleAndLoad(prog.code, false);
                      }}
                      className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200 border border-slate-700"
                    >
                      {prog.name}
                    </button>
                  ))}
                </div>
              </div>

              <textarea
                value={asmCode}
                onChange={(e) => setAsmCode(e.target.value)}
                spellCheck={false}
                rows={13}
                className="w-full rounded-lg bg-[#0d1117] border border-slate-700 p-3 font-mono text-xs text-emerald-200 focus:outline-none focus:border-emerald-500 leading-relaxed resize-y"
              />

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => handleAssembleAndLoad(asmCode, false)}
                  className="flex-1 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-semibold text-slate-100"
                >
                  Assemble &amp; Load
                </button>
                <button
                  type="button"
                  onClick={() => handleAssembleAndLoad(asmCode, true)}
                  className="flex-1 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-xs font-semibold text-slate-950"
                >
                  Assemble &amp; Run
                </button>
              </div>

              {/* Status & Errors */}
              <div
                className={`rounded-lg px-3 py-2 text-xs flex items-start gap-2 border ${
                  asmResult && !asmResult.ok
                    ? 'bg-red-950/50 border-red-800 text-red-200'
                    : 'bg-[#0e131b] border-slate-800 text-slate-300'
                }`}
              >
                {asmResult && !asmResult.ok ? (
                  <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                )}
                <div className="space-y-1">
                  <div>{statusBanner}</div>
                  {asmResult?.errors?.map((err, i) => (
                    <div key={i} className="font-mono text-[11px] text-red-300">
                      {err}
                    </div>
                  ))}
                </div>
              </div>

              {/* Assembled Machine Code Listing */}
              {asmResult?.ok && (
                <div className="flex-1 min-h-[120px] max-h-[200px] overflow-y-auto rounded-lg bg-[#0d1117] border border-slate-800 p-2.5 font-mono text-[11px]">
                  {asmResult.listing.map((row) => {
                    const isCurrent = row.addr === cpu.pc;
                    return (
                      <div
                        key={`${row.line}-${row.addr}`}
                        className={`flex gap-2 px-1.5 py-0.5 rounded ${
                          isCurrent ? 'bg-emerald-500/20 text-emerald-200' : 'text-slate-400'
                        }`}
                      >
                        <span className="text-amber-400 w-11 shrink-0">{toHex(row.addr, 4)}</span>
                        <span className="text-sky-300 w-16 shrink-0">
                          {row.bytes.map((b) => toHex(b, 2)).join(' ')}
                        </span>
                        <span className="truncate text-slate-200">{row.raw}</span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* Tab 2: Live Registers & Memory */}
          {activeTab === 'regs' && (
            <div className="p-3.5 flex flex-col gap-3 text-xs overflow-y-auto">
              <div className="grid grid-cols-3 gap-2 font-mono">
                {[
                  ['A (ACC)', toHex(acc, 2)],
                  ['B', toHex(regB, 2)],
                  ['PC', toHex(cpu.pc, 4)],
                  ['DPTR', toHex(dptr, 4)],
                  ['SP', toHex(sp, 2)],
                  ['PSW', toHex(psw, 2)],
                ].map(([label, val]) => (
                  <div key={label} className="bg-[#0d1117] border border-slate-800 rounded-lg p-2">
                    <div className="text-[10px] text-slate-400">{label}</div>
                    <div className="text-sm font-bold text-emerald-300">{val}H</div>
                  </div>
                ))}
              </div>

              {/* Register Bank R0-R7 */}
              <div>
                <div className="text-[11px] text-slate-400 mb-1.5">Register Bank {(psw >> 3) & 3} (R0–R7)</div>
                <div className="grid grid-cols-4 gap-1.5 font-mono">
                  {[0, 1, 2, 3, 4, 5, 6, 7].map((r) => (
                    <div key={r} className="bg-[#0d1117] border border-slate-800 rounded px-2 py-1.5 flex justify-between">
                      <span className="text-slate-400">R{r}</span>
                      <span className="text-slate-100 font-semibold">{toHex(cpu.iram[bank + r], 2)}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Port Bit Readouts */}
              <div>
                <div className="text-[11px] text-slate-400 mb-1.5">I/O Ports (P0–P3)</div>
                <div className="space-y-1.5 font-mono">
                  {[
                    ['P0', p0],
                    ['P1', p1],
                    ['P2', p2],
                    ['P3', p3],
                  ].map(([name, val]) => (
                    <div key={name} className="bg-[#0d1117] border border-slate-800 rounded px-2.5 py-1.5 flex items-center justify-between">
                      <span className="text-sky-300 font-semibold">{name}</span>
                      <span className="text-slate-300">{val.toString(2).padStart(8, '0')}b</span>
                      <span className="text-emerald-300 font-bold">{toHex(val, 2)}H</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Code Memory Window around Monitor Address */}
              <div>
                <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1.5">
                  <span>Code / User Memory ({toHex(monAddr & 0xfff0, 4)}H)</span>
                  <span className="font-mono text-amber-300">Cursor: {toHex(monAddr, 4)}H</span>
                </div>
                <div className="grid grid-cols-8 gap-1 font-mono text-[11px] bg-[#0d1117] border border-slate-800 rounded-lg p-2">
                  {Array.from({ length: 32 }, (_, idx) => {
                    const a = ((monAddr & 0xfff0) + idx) & 0xffff;
                    const active = a === monAddr;
                    return (
                      <button
                        key={a}
                        type="button"
                        onClick={() => {
                          setMonAddr(a);
                          setMonitorMode('DATA');
                        }}
                        className={`py-1 rounded text-center ${
                          active
                            ? 'bg-emerald-500 text-slate-950 font-bold'
                            : 'bg-slate-900 text-slate-300 hover:bg-slate-800'
                        }`}
                      >
                        {toHex(cpu.code[a], 2)}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Tab 3: Serial Console & Peripheral Status */}
          {activeTab === 'io' && (
            <div className="p-3.5 flex flex-col gap-3 text-xs flex-1">
              <div className="bg-[#0d1117] border border-slate-800 rounded-lg p-3 space-y-2">
                <div className="font-semibold text-slate-200">
                  {selectedKit === 'st8051' ? 'RS232 Serial Output (MC1489P / SBUF)' : 'UART / Bluetooth Output (SBUF)'}
                </div>
                <div className="min-h-[110px] max-h-[180px] overflow-y-auto font-mono text-[11px] bg-[#080b10] rounded p-2 border border-slate-800">
                  {cpu.serialTxLog.length === 0 ? (
                    <span className="text-slate-500">No serial bytes transmitted yet (write to SBUF in ASM).</span>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {cpu.serialTxLog.map((entry, idx) => (
                        <span key={idx} className="px-1.5 py-0.5 rounded bg-sky-950 text-sky-300 border border-sky-800">
                          {entry.hex}H
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {selectedKit === 'at89s51' && (
                <div className="bg-[#0d1117] border border-slate-800 rounded-lg p-3 space-y-2">
                  <div className="font-semibold text-slate-200">On-Board Peripheral State</div>
                  <div className="grid grid-cols-2 gap-2 font-mono text-[11px]">
                    <div className="p-2 rounded bg-slate-900 border border-slate-800">
                      <div className="text-slate-400">Buzzer (P2.3)</div>
                      <div className={buzzerActive ? 'text-amber-300 font-bold' : 'text-slate-500'}>
                        {powered && (p2 & 0x08) ? 'ACTIVE' : 'OFF'}
                      </div>
                    </div>
                    <div className="p-2 rounded bg-slate-900 border border-slate-800">
                      <div className="text-slate-400">L293D Motor A</div>
                      <div className="text-emerald-300 font-bold">
                        {!powered ? 'OFF' : (p2 & 0x10) && !(p2 & 0x20) ? 'CW' : !(p2 & 0x10) && (p2 & 0x20) ? 'CCW' : 'STOP'}
                      </div>
                    </div>
                    <div className="p-2 rounded bg-slate-900 border border-slate-800">
                      <div className="text-slate-400">8 Output LEDs</div>
                      <div className="text-red-300 font-bold">{toHex(p1, 2)}H</div>
                    </div>
                    <div className="p-2 rounded bg-slate-900 border border-slate-800">
                      <div className="text-slate-400">8 Switches (P3)</div>
                      <div className="text-sky-300 font-bold">{toHex(switches, 2)}H</div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </aside>
      </main>
    </div>
  );
}
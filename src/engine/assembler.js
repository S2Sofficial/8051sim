import { SFR_MAP, BIT_MAP } from '../data/constants.js';
import { parseStatements, tryParseValue } from '../utils/helpers.js';

export const isAcc = (op) => /^A$/i.test(op || '');
export const isCarry = (op) => /^C$/i.test(op || '');
export const isDptr = (op) => /^DPTR$/i.test(op || '');
export const isReg = (op) => /^R[0-7]$/i.test(op || '');
export const regIdx = (op) => parseInt(op[1], 10);
export const isIndReg = (op) => /^@R[01]$/i.test(op || '');
export const indRegIdx = (op) => parseInt(op[2], 10);
export const isImm = (op) => typeof op === 'string' && op.trim().startsWith('#');

export const resolveBitOperand = (operand, symbols = {}) => {
  if (!operand) return null;
  let raw = operand.trim();
  let negated = false;
  if (raw.startsWith('/')) {
    negated = true;
    raw = raw.slice(1).trim();
  }

  if (raw.includes('.')) {
    const [baseRaw, bitRaw] = raw.split('.');
    const bitNum = parseInt(bitRaw, 10);
    if (Number.isNaN(bitNum) || bitNum < 0 || bitNum > 7) return null;
    const baseUpper = baseRaw.trim().toUpperCase();
    const baseAddr = baseUpper === 'A'
      ? SFR_MAP.ACC
      : tryParseValue(baseRaw, symbols);
    if (baseAddr === null || Number.isNaN(baseAddr)) return null;
    if (baseAddr >= 0x20 && baseAddr <= 0x2F) {
      return {
        byteAddr: baseAddr,
        bitNum,
        mask: 1 << bitNum,
        bitAddr: ((baseAddr - 0x20) << 3) | bitNum,
        isSfr: false,
        negated,
      };
    }
    if (baseAddr >= 0x80 && baseAddr <= 0xFF && (baseAddr % 8 === 0)) {
      return {
        byteAddr: baseAddr,
        bitNum,
        mask: 1 << bitNum,
        bitAddr: baseAddr | bitNum,
        isSfr: true,
        negated,
      };
    }
    return null;
  }

  const upper = raw.toUpperCase();
  if (BIT_MAP[upper] !== undefined) {
    const bitAddr = BIT_MAP[upper];
    return {
      byteAddr: bitAddr <= 0x7F ? (0x20 + (bitAddr >> 3)) : (bitAddr & 0xF8),
      bitNum: bitAddr & 0x07,
      mask: 1 << (bitAddr & 0x07),
      bitAddr,
      isSfr: bitAddr >= 0x80,
      negated,
    };
  }

  const parsedBit = tryParseValue(raw, symbols);
  if (parsedBit !== null && parsedBit >= 0 && parsedBit <= 0xFF) {
    const isSfr = parsedBit >= 0x80;
    return {
      byteAddr: isSfr ? (parsedBit & 0xF8) : (0x20 + (parsedBit >> 3)),
      bitNum: parsedBit & 0x07,
      mask: 1 << (parsedBit & 0x07),
      bitAddr: parsedBit,
      isSfr,
      negated,
    };
  }

  return null;
};

const parseDbItems = (operands, symbols, currentPc) => {
  const bytes = [];
  for (const op of operands) {
    const trimmed = op.trim();
    if ((trimmed.startsWith('"') && trimmed.endsWith('"')) || (trimmed.startsWith("'") && trimmed.endsWith("'") && trimmed.length > 3)) {
      const inner = trimmed.slice(1, -1);
      for (let i = 0; i < inner.length; i += 1) {
        if (inner[i] === '\\' && i + 1 < inner.length) {
          const esc = inner[i + 1];
          const map = { n: 0x0A, r: 0x0D, t: 0x09, '0': 0x00, '\\': 0x5C, "'": 0x27, '"': 0x22 };
          bytes.push(map[esc] !== undefined ? map[esc] : inner.charCodeAt(i + 1) & 0xFF);
          i += 1;
        } else {
          bytes.push(inner.charCodeAt(i) & 0xFF);
        }
      }
    } else {
      const val = tryParseValue(trimmed, symbols, currentPc);
      bytes.push((val ?? 0) & 0xFF);
    }
  }
  return bytes;
};

const getInstructionSpec = (mnemonic, operands) => {
  const op1 = operands[0] || '';
  const op2 = operands[1] || '';

  switch (mnemonic) {
    case 'NOP': return { length: 1, cycles: 1, opcode: 0x00 };
    case 'RET': return { length: 1, cycles: 2, opcode: 0x22 };
    case 'RETI': return { length: 1, cycles: 2, opcode: 0x32 };
    case 'RL': return { length: 1, cycles: 1, opcode: 0x23 };
    case 'RLC': return { length: 1, cycles: 1, opcode: 0x33 };
    case 'RR': return { length: 1, cycles: 1, opcode: 0x03 };
    case 'RRC': return { length: 1, cycles: 1, opcode: 0x13 };
    case 'SWAP': return { length: 1, cycles: 1, opcode: 0xC4 };
    case 'DA': return { length: 1, cycles: 1, opcode: 0xD4 };
    case 'MUL': return { length: 1, cycles: 4, opcode: 0xA4 };
    case 'DIV': return { length: 1, cycles: 4, opcode: 0x84 };
    case 'JMP': return /@A\s*\+\s*DPTR/i.test(op1)
      ? { length: 1, cycles: 2, opcode: 0x73 }
      : { length: 3, cycles: 2, opcode: 0x02 };

    case 'SJMP': return { length: 2, cycles: 2, opcode: 0x80 };
    case 'JZ': return { length: 2, cycles: 2, opcode: 0x60 };
    case 'JNZ': return { length: 2, cycles: 2, opcode: 0x70 };
    case 'JC': return { length: 2, cycles: 2, opcode: 0x40 };
    case 'JNC': return { length: 2, cycles: 2, opcode: 0x50 };
    case 'AJMP': return { length: 2, cycles: 2, opcode: 0x01 };
    case 'ACALL': return { length: 2, cycles: 2, opcode: 0x11 };
    case 'LJMP': return { length: 3, cycles: 2, opcode: 0x02 };
    case 'LCALL': return { length: 3, cycles: 2, opcode: 0x12 };

    case 'JB': return { length: 3, cycles: 2, opcode: 0x20 };
    case 'JNB': return { length: 3, cycles: 2, opcode: 0x30 };
    case 'JBC': return { length: 3, cycles: 2, opcode: 0x10 };
    case 'CJNE': {
      if (isAcc(op1) && isImm(op2)) return { length: 3, cycles: 2, opcode: 0xB4 };
      if (isAcc(op1)) return { length: 3, cycles: 2, opcode: 0xB5 };
      if (isReg(op1)) return { length: 3, cycles: 2, opcode: 0xB8 + regIdx(op1) };
      if (isIndReg(op1)) return { length: 3, cycles: 2, opcode: 0xB6 + indRegIdx(op1) };
      return { length: 3, cycles: 2, opcode: 0xB4 };
    }
    case 'DJNZ': {
      if (isReg(op1)) return { length: 2, cycles: 2, opcode: 0xD8 + regIdx(op1) };
      return { length: 3, cycles: 2, opcode: 0xD5 };
    }
    case 'PUSH': return { length: 2, cycles: 2, opcode: 0xC0 };
    case 'POP': return { length: 2, cycles: 2, opcode: 0xD0 };

    case 'INC': {
      if (isAcc(op1)) return { length: 1, cycles: 1, opcode: 0x04 };
      if (isReg(op1)) return { length: 1, cycles: 1, opcode: 0x08 + regIdx(op1) };
      if (isIndReg(op1)) return { length: 1, cycles: 1, opcode: 0x06 + indRegIdx(op1) };
      if (isDptr(op1)) return { length: 1, cycles: 2, opcode: 0xA3 };
      return { length: 2, cycles: 1, opcode: 0x05 };
    }
    case 'DEC': {
      if (isAcc(op1)) return { length: 1, cycles: 1, opcode: 0x14 };
      if (isReg(op1)) return { length: 1, cycles: 1, opcode: 0x18 + regIdx(op1) };
      if (isIndReg(op1)) return { length: 1, cycles: 1, opcode: 0x16 + indRegIdx(op1) };
      return { length: 2, cycles: 1, opcode: 0x15 };
    }
    case 'CLR': {
      if (isAcc(op1)) return { length: 1, cycles: 1, opcode: 0xE4 };
      if (isCarry(op1)) return { length: 1, cycles: 1, opcode: 0xC3 };
      return { length: 2, cycles: 1, opcode: 0xC2 };
    }
    case 'SETB': {
      if (isCarry(op1)) return { length: 1, cycles: 1, opcode: 0xD3 };
      return { length: 2, cycles: 1, opcode: 0xD2 };
    }
    case 'CPL': {
      if (isAcc(op1)) return { length: 1, cycles: 1, opcode: 0xF4 };
      if (isCarry(op1)) return { length: 1, cycles: 1, opcode: 0xB3 };
      return { length: 2, cycles: 1, opcode: 0xB2 };
    }

    case 'ADD':
    case 'ADDC':
    case 'SUBB': {
      const base = mnemonic === 'ADD' ? 0x20 : mnemonic === 'ADDC' ? 0x30 : 0x90;
      if (isImm(op2)) return { length: 2, cycles: 1, opcode: base + 0x04 };
      if (isReg(op2)) return { length: 1, cycles: 1, opcode: base + 0x08 + regIdx(op2) };
      if (isIndReg(op2)) return { length: 1, cycles: 1, opcode: base + 0x06 + indRegIdx(op2) };
      return { length: 2, cycles: 1, opcode: base + 0x05 };
    }

    case 'ANL':
    case 'ORL':
    case 'XRL': {
      const base = mnemonic === 'ANL' ? 0x50 : mnemonic === 'ORL' ? 0x40 : 0x60;
      if (isCarry(op1)) {
        if (mnemonic === 'ANL') return { length: 2, cycles: 2, opcode: op2.trim().startsWith('/') ? 0xB0 : 0x82 };
        if (mnemonic === 'ORL') return { length: 2, cycles: 2, opcode: op2.trim().startsWith('/') ? 0xA0 : 0x72 };
      }
      if (isAcc(op1)) {
        if (isImm(op2)) return { length: 2, cycles: 1, opcode: base + 0x04 };
        if (isReg(op2)) return { length: 1, cycles: 1, opcode: base + 0x08 + regIdx(op2) };
        if (isIndReg(op2)) return { length: 1, cycles: 1, opcode: base + 0x06 + indRegIdx(op2) };
        return { length: 2, cycles: 1, opcode: base + 0x05 };
      }
      if (isImm(op2)) return { length: 3, cycles: 2, opcode: base + 0x03 };
      return { length: 2, cycles: 1, opcode: base + 0x02 };
    }

    case 'XCH': {
      if (isReg(op2)) return { length: 1, cycles: 1, opcode: 0xC8 + regIdx(op2) };
      if (isIndReg(op2)) return { length: 1, cycles: 1, opcode: 0xC6 + indRegIdx(op2) };
      return { length: 2, cycles: 1, opcode: 0xC5 };
    }
    case 'XCHD': {
      return { length: 1, cycles: 1, opcode: 0xD6 + (isIndReg(op2) ? indRegIdx(op2) : 0) };
    }

    case 'MOVC': {
      return { length: 1, cycles: 2, opcode: /PC/i.test(op2) ? 0x83 : 0x93 };
    }
    case 'MOVX': {
      if (isAcc(op1)) {
        return { length: 1, cycles: 2, opcode: isIndReg(op2) ? 0xE2 + indRegIdx(op2) : 0xE0 };
      }
      return { length: 1, cycles: 2, opcode: isIndReg(op1) ? 0xF2 + indRegIdx(op1) : 0xF0 };
    }

    case 'MOV': {
      if (isDptr(op1)) return { length: 3, cycles: 2, opcode: 0x90 };
      if (isCarry(op1)) return { length: 2, cycles: 1, opcode: 0xA2 };
      if (isCarry(op2)) return { length: 2, cycles: 2, opcode: 0x92 };
      if (isAcc(op1)) {
        if (isImm(op2)) return { length: 2, cycles: 1, opcode: 0x74 };
        if (isReg(op2)) return { length: 1, cycles: 1, opcode: 0xE8 + regIdx(op2) };
        if (isIndReg(op2)) return { length: 1, cycles: 1, opcode: 0xE6 + indRegIdx(op2) };
        return { length: 2, cycles: 1, opcode: 0xE5 };
      }
      if (isReg(op1)) {
        if (isAcc(op2)) return { length: 1, cycles: 1, opcode: 0xF8 + regIdx(op1) };
        if (isImm(op2)) return { length: 2, cycles: 1, opcode: 0x78 + regIdx(op1) };
        return { length: 2, cycles: 2, opcode: 0xA8 + regIdx(op1) };
      }
      if (isIndReg(op1)) {
        if (isAcc(op2)) return { length: 1, cycles: 1, opcode: 0xF6 + indRegIdx(op1) };
        if (isImm(op2)) return { length: 2, cycles: 1, opcode: 0x76 + indRegIdx(op1) };
        return { length: 2, cycles: 2, opcode: 0xA6 + indRegIdx(op1) };
      }
      if (isAcc(op2)) return { length: 2, cycles: 1, opcode: 0xF5 };
      if (isReg(op2)) return { length: 2, cycles: 2, opcode: 0x88 + regIdx(op2) };
      if (isIndReg(op2)) return { length: 2, cycles: 2, opcode: 0x86 + indRegIdx(op2) };
      if (isImm(op2)) return { length: 3, cycles: 2, opcode: 0x75 };
      return { length: 3, cycles: 2, opcode: 0x85 };
    }

    default:
      return { length: 1, cycles: 1, opcode: 0x00, unknown: true };
  }
};

const encodeInstructionBytes = (stmt, symbols, codeLabels, errors) => {
  const { mnemonic, operands, spec, address, lineNumber } = stmt;
  const op1 = operands[0] || '';
  const op2 = operands[1] || '';
  const op3 = operands[2] || '';
  const nextPc = (address + spec.length) & 0xFFFF;
  const allSyms = { ...symbols, ...codeLabels };

  const resolveAddrOrLabel = (op) => {
    if (!op) return 0;
    const trimmed = op.trim();
    if (trimmed === '$') return address;
    if (codeLabels[trimmed] !== undefined) return codeLabels[trimmed];
    const upper = trimmed.toUpperCase();
    if (codeLabels[upper] !== undefined) return codeLabels[upper];
    const val = tryParseValue(trimmed, allSyms, address);
    if (val === null || Number.isNaN(val)) {
      errors.push({ lineNumber, message: `Unresolved symbol or label: "${op}"`, address });
      return address;
    }
    return val;
  };

  const relByte = (targetAddr) => {
    const diff = targetAddr - nextPc;
    if (diff < -128 || diff > 127) {
      errors.push({ lineNumber, message: `Relative jump out of range (${diff} bytes) for ${mnemonic}`, address });
    }
    return diff & 0xFF;
  };

  const resolveDirectByte = (op) => {
    const val = tryParseValue(op, allSyms, address);
    if (val === null || Number.isNaN(val)) {
      errors.push({ lineNumber, message: `Unresolved direct operand: "${op}"`, address });
      return 0;
    }
    return val & 0xFF;
  };

  const resolveImmByte = (op) => {
    const val = tryParseValue(op, allSyms, address);
    if (val === null || Number.isNaN(val)) {
      errors.push({ lineNumber, message: `Unresolved immediate operand: "${op}"`, address });
      return 0;
    }
    return val & 0xFF;
  };

  const resolveBitByte = (op) => {
    const resolved = resolveBitOperand(op, allSyms);
    if (!resolved) {
      errors.push({ lineNumber, message: `Invalid bit operand: "${op}"`, address });
      return 0;
    }
    return resolved.bitAddr & 0xFF;
  };

  const b0 = spec.opcode & 0xFF;
  if (spec.length === 1) return [b0];

  switch (mnemonic) {
    case 'JMP': {
      const target = resolveAddrOrLabel(op1);
      return [0x02, (target >> 8) & 0xFF, target & 0xFF];
    }

    case 'SJMP':
    case 'JZ':
    case 'JNZ':
    case 'JC':
    case 'JNC':
      return [b0, relByte(resolveAddrOrLabel(op1))];

    case 'AJMP':
    case 'ACALL': {
      const target = resolveAddrOrLabel(op1);
      const high3 = ((target >> 8) & 0x07) << 5;
      return [(b0 & 0x1F) | high3, target & 0xFF];
    }

    case 'LJMP':
    case 'LCALL': {
      const target = resolveAddrOrLabel(op1);
      return [b0, (target >> 8) & 0xFF, target & 0xFF];
    }

    case 'JB':
    case 'JNB':
    case 'JBC':
      return [b0, resolveBitByte(op1), relByte(resolveAddrOrLabel(op2))];

    case 'CJNE': {
      const mid = isImm(op2) ? resolveImmByte(op2) : resolveDirectByte(op2);
      return [b0, mid, relByte(resolveAddrOrLabel(op3))];
    }

    case 'DJNZ': {
      if (isReg(op1)) return [b0, relByte(resolveAddrOrLabel(op2))];
      return [b0, resolveDirectByte(op1), relByte(resolveAddrOrLabel(op2))];
    }

    case 'PUSH':
    case 'POP':
    case 'INC':
    case 'DEC':
      return [b0, resolveDirectByte(op1)];

    case 'CLR':
    case 'SETB':
    case 'CPL':
      return [b0, resolveBitByte(op1)];

    case 'ADD':
    case 'ADDC':
    case 'SUBB':
    case 'XCH':
      return [b0, isImm(op2) ? resolveImmByte(op2) : resolveDirectByte(op2)];

    case 'ANL':
    case 'ORL':
    case 'XRL': {
      if (isCarry(op1)) return [b0, resolveBitByte(op2)];
      if (isAcc(op1)) return [b0, isImm(op2) ? resolveImmByte(op2) : resolveDirectByte(op2)];
      if (isImm(op2)) return [b0, resolveDirectByte(op1), resolveImmByte(op2)];
      return [b0, resolveDirectByte(op1)];
    }

    case 'MOV': {
      if (isDptr(op1)) {
        const val = tryParseValue(op2, allSyms, address);
        if (val === null || Number.isNaN(val)) {
          errors.push({ lineNumber, message: `Unresolved 16-bit operand: "${op2}"`, address });
          return [b0, 0, 0];
        }
        return [b0, (val >> 8) & 0xFF, val & 0xFF];
      }
      if (isCarry(op1)) return [b0, resolveBitByte(op2)];
      if (isCarry(op2)) return [b0, resolveBitByte(op1)];
      if (isAcc(op1)) return [b0, isImm(op2) ? resolveImmByte(op2) : resolveDirectByte(op2)];
      if (isReg(op1) || isIndReg(op1)) {
        return [b0, isImm(op2) ? resolveImmByte(op2) : resolveDirectByte(op2)];
      }
      if (isAcc(op2) || isReg(op2) || isIndReg(op2)) return [b0, resolveDirectByte(op1)];
      if (isImm(op2)) return [b0, resolveDirectByte(op1), resolveImmByte(op2)];
      // MOV direct_dest, direct_src is encoded [0x85, src, dest] in MCS-51!
      return [b0, resolveDirectByte(op2), resolveDirectByte(op1)];
    }

    default:
      return [b0];
  }
};

const formatIntelHexRecords = (hexListing) => {
  const byteMap = new Map();
  hexListing.forEach((entry) => {
    entry.bytes.forEach((b, idx) => {
      byteMap.set((entry.address + idx) & 0xFFFF, b & 0xFF);
    });
  });
  const sortedAddrs = Array.from(byteMap.keys()).sort((a, b) => a - b);
  if (sortedAddrs.length === 0) return [':00000001FF'];

  const records = [];
  let chunkStart = sortedAddrs[0];
  let chunkBytes = [byteMap.get(chunkStart)];

  const flushChunk = () => {
    if (chunkBytes.length === 0) return;
    const len = chunkBytes.length;
    const hi = (chunkStart >> 8) & 0xFF;
    const lo = chunkStart & 0xFF;
    let sum = len + hi + lo + 0x00;
    let hexData = '';
    chunkBytes.forEach((b) => {
      sum += b;
      hexData += b.toString(16).toUpperCase().padStart(2, '0');
    });
    const checksum = ((~sum + 1) & 0xFF).toString(16).toUpperCase().padStart(2, '0');
    records.push(
      `:${len.toString(16).toUpperCase().padStart(2, '0')}${chunkStart.toString(16).toUpperCase().padStart(4, '0')}00${hexData}${checksum}`
    );
  };

  for (let i = 1; i < sortedAddrs.length; i += 1) {
    const addr = sortedAddrs[i];
    if (addr === chunkStart + chunkBytes.length && chunkBytes.length < 16) {
      chunkBytes.push(byteMap.get(addr));
    } else {
      flushChunk();
      chunkStart = addr;
      chunkBytes = [byteMap.get(addr)];
    }
  }
  flushChunk();
  records.push(':00000001FF');
  return records;
};

export const assemble8051 = (sourceCode) => {
  const lines = (sourceCode || '').split('\n');
  const equSymbols = {};
  const codeLabels = {};
  const bitSymbols = {};
  const statements = [];
  const errors = [];

  let pc = 0x0000;
  let ended = false;

  // Pass 1: Assign addresses & gather symbols/labels
  for (let lineIdx = 0; lineIdx < lines.length; lineIdx += 1) {
    if (ended) break;
    const lineNum = lineIdx + 1;
    const stmts = parseStatements(lines[lineIdx], lineNum);

    for (const stmt of stmts) {
      if (ended) break;

      if (stmt.mnemonic === 'EQU' || stmt.mnemonic === 'SET' || stmt.mnemonic === 'DATA') {
        const val = tryParseValue(stmt.operands[0], equSymbols, pc);
        if (val !== null) {
          equSymbols[stmt.label] = val;
          equSymbols[stmt.label.toUpperCase()] = val;
        } else {
          // Could be a bit alias like MYPIN EQU P1.0
          const bitRes = resolveBitOperand(stmt.operands[0], equSymbols);
          if (bitRes) {
            bitSymbols[stmt.label] = bitRes;
            bitSymbols[stmt.label.toUpperCase()] = bitRes;
            equSymbols[stmt.label] = bitRes.bitAddr;
            equSymbols[stmt.label.toUpperCase()] = bitRes.bitAddr;
          }
        }
        continue;
      }

      if (stmt.mnemonic === 'BIT') {
        const bitRes = resolveBitOperand(stmt.operands[0], equSymbols);
        if (bitRes) {
          bitSymbols[stmt.label] = bitRes;
          bitSymbols[stmt.label.toUpperCase()] = bitRes;
          equSymbols[stmt.label] = bitRes.bitAddr;
          equSymbols[stmt.label.toUpperCase()] = bitRes.bitAddr;
        }
        continue;
      }

      if (stmt.label) {
        codeLabels[stmt.label] = pc;
        codeLabels[stmt.label.toUpperCase()] = pc;
      }

      if (!stmt.mnemonic) continue;

      if (stmt.mnemonic === 'ORG') {
        const orgAddr = tryParseValue(stmt.operands[0], equSymbols, pc);
        if (orgAddr === null || Number.isNaN(orgAddr)) {
          errors.push({ lineNumber: lineNum, message: `Invalid ORG address: "${stmt.operands[0] || ''}"`, address: pc });
        } else {
          pc = orgAddr & 0xFFFF;
        }
        continue;
      }

      if (stmt.mnemonic === 'END') {
        ended = true;
        break;
      }

      if (stmt.mnemonic === 'DB') {
        const bytes = parseDbItems(stmt.operands, equSymbols, pc);
        statements.push({ ...stmt, lineIndex: lineIdx, address: pc, isData: true, bytes, spec: { length: bytes.length, cycles: 0 } });
        pc = (pc + bytes.length) & 0xFFFF;
        continue;
      }

      if (stmt.mnemonic === 'DW') {
        const bytes = [];
        stmt.operands.forEach((op) => {
          const val = (tryParseValue(op, equSymbols, pc) ?? 0) & 0xFFFF;
          bytes.push((val >> 8) & 0xFF, val & 0xFF);
        });
        statements.push({ ...stmt, lineIndex: lineIdx, address: pc, isData: true, bytes, spec: { length: bytes.length, cycles: 0 } });
        pc = (pc + bytes.length) & 0xFFFF;
        continue;
      }

      if (stmt.mnemonic === 'DS') {
        const count = Math.max(0, tryParseValue(stmt.operands[0], equSymbols, pc) ?? 0);
        const bytes = new Array(count).fill(0);
        statements.push({ ...stmt, lineIndex: lineIdx, address: pc, isData: true, bytes, spec: { length: count, cycles: 0 } });
        pc = (pc + count) & 0xFFFF;
        continue;
      }

      const spec = getInstructionSpec(stmt.mnemonic, stmt.operands);
      if (spec.unknown) {
        errors.push({ lineNumber: lineNum, message: `Unknown instruction: "${stmt.mnemonic}"`, address: pc });
      } else {
        const arityMap = {
          NOP: [0, 0], RET: [0, 0], RETI: [0, 0],
          RL: [1, 1], RLC: [1, 1], RR: [1, 1], RRC: [1, 1], SWAP: [1, 1], DA: [1, 1],
          MUL: [1, 2], DIV: [1, 2],
          INC: [1, 1], DEC: [1, 1], CLR: [1, 1], SETB: [1, 1], CPL: [1, 1],
          PUSH: [1, 1], POP: [1, 1],
          SJMP: [1, 1], LJMP: [1, 1], AJMP: [1, 1], JMP: [1, 1],
          JZ: [1, 1], JNZ: [1, 1], JC: [1, 1], JNC: [1, 1],
          LCALL: [1, 1], ACALL: [1, 1],
          MOV: [2, 2], MOVC: [2, 2], MOVX: [2, 2],
          ADD: [2, 2], ADDC: [2, 2], SUBB: [2, 2],
          ANL: [2, 2], ORL: [2, 2], XRL: [2, 2],
          XCH: [2, 2], XCHD: [2, 2],
          JB: [2, 2], JNB: [2, 2], JBC: [2, 2], DJNZ: [2, 2],
          CJNE: [3, 3],
        };
        const expected = arityMap[stmt.mnemonic];
        if (expected && (stmt.operands.length < expected[0] || stmt.operands.length > expected[1])) {
          errors.push({
            lineNumber: lineNum,
            message: `${stmt.mnemonic} expects ${expected[0] === expected[1] ? expected[0] : `${expected[0]}-${expected[1]}`} operand(s), got ${stmt.operands.length}`,
            address: pc,
          });
        }
      }
      statements.push({ ...stmt, lineIndex: lineIdx, address: pc, isData: false, spec });
      pc = (pc + spec.length) & 0xFFFF;
    }
  }

  // Pass 2: Encode ROM bytes & maps
  const rom = new Uint8Array(65536);
  const instructions = {};
  const addressToLine = {};
  const hexListing = [];

  statements.forEach((stmt) => {
    const bytes = stmt.isData
      ? stmt.bytes
      : encodeInstructionBytes(stmt, equSymbols, codeLabels, errors);

    bytes.forEach((b, i) => {
      rom[(stmt.address + i) & 0xFFFF] = b & 0xFF;
    });

    if (bytes.length > 0) {
      hexListing.push({
        address: stmt.address,
        bytes,
        lineNumber: stmt.lineNumber,
        source: stmt.original.trim(),
      });
    }

    if (!stmt.isData) {
      instructions[stmt.address] = {
        ...stmt,
        bytes,
        length: stmt.spec.length,
        cycles: stmt.spec.cycles,
      };
      addressToLine[stmt.address] = stmt.lineIndex;
    }
  });

  const firstInstr = statements.find((s) => !s.isData);
  const entryPc = instructions[0x0000] ? 0x0000 : (firstInstr ? firstInstr.address : 0x0000);
  const intelHex = formatIntelHexRecords(hexListing);

  return {
    rom,
    instructions,
    addressToLine,
    entryPc,
    labels: codeLabels,
    equSymbols,
    bitSymbols,
    hexListing,
    intelHex,
    errors,
  };
};

import { SFR_MAP, BIT_MAP } from '../data/constants.js';

const ESCAPE_MAP = {
  n: 0x0A,
  r: 0x0D,
  t: 0x09,
  '0': 0x00,
  '\\': 0x5C,
  "'": 0x27,
  '"': 0x22,
};

export const parseCharLiteral = (raw) => {
  if (!raw || raw.length < 3) return null;
  if (!(raw.startsWith("'") && raw.endsWith("'"))) return null;
  const inner = raw.slice(1, -1);
  if (inner.startsWith('\\') && inner.length === 2 && ESCAPE_MAP[inner[1]] !== undefined) {
    return ESCAPE_MAP[inner[1]];
  }
  if (inner.length === 1) {
    return inner.charCodeAt(0) & 0xFF;
  }
  return null;
};

const parseAtom = (token, symbols = {}, currentPc = 0) => {
  if (!token) return NaN;
  const raw = token.trim();
  if (!raw) return NaN;

  if (raw === '$') return currentPc;

  const charVal = parseCharLiteral(raw);
  if (charVal !== null) return charVal;

  if (symbols[raw] !== undefined) return symbols[raw];
  const upper = raw.toUpperCase();
  if (symbols[upper] !== undefined) return symbols[upper];
  if (SFR_MAP[upper] !== undefined) return SFR_MAP[upper];
  if (BIT_MAP[upper] !== undefined) return BIT_MAP[upper];

  if (/^0x[0-9a-f]+$/i.test(raw)) return parseInt(raw.slice(2), 16);
  if (/^0b[01]+$/i.test(raw)) return parseInt(raw.slice(2), 2);
  if (/^[0-9][0-9a-f]*h$/i.test(raw)) return parseInt(raw.slice(0, -1), 16);
  if (/^[01]+b$/i.test(raw)) return parseInt(raw.slice(0, -1), 2);
  if (/^[+-]?[0-9]+$/i.test(raw)) return parseInt(raw, 10);

  return NaN;
};

export const tryParseValue = (val, symbols = {}, currentPc = 0) => {
  if (val === undefined || val === null) return null;
  let raw = String(val).trim();
  if (!raw) return null;
  if (raw.startsWith('#')) raw = raw.slice(1).trim();

  const direct = parseAtom(raw, symbols, currentPc);
  if (!Number.isNaN(direct)) return direct;

  // Support simple +/- expressions like LABEL+1, $+4, 30H-1 (ignoring quoted strings)
  if (!raw.startsWith("'") && !raw.startsWith('"')) {
    const exprMatch = raw.match(/^(.+?)\s*([+-])\s*([^+-]+)$/);
    if (exprMatch) {
      const left = tryParseValue(exprMatch[1], symbols, currentPc);
      const right = tryParseValue(exprMatch[3], symbols, currentPc);
      if (left !== null && right !== null) {
        return exprMatch[2] === '+' ? left + right : left - right;
      }
    }
  }

  return null;
};

export const parseValue = (val, symbols = {}, currentPc = 0) => {
  const parsed = tryParseValue(val, symbols, currentPc);
  return parsed === null || Number.isNaN(parsed) ? 0 : parsed;
};

// Strip comments starting with ';' outside single/double quotes
export const stripComment = (line) => {
  let quote = null;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (quote) {
      if (ch === '\\' && i + 1 < line.length) {
        i += 1;
        continue;
      }
      if (ch === quote) quote = null;
    } else {
      if (ch === "'" || ch === '"') {
        quote = ch;
      } else if (ch === ';') {
        return line.slice(0, i).trim();
      }
    }
  }
  return line.trim();
};

// Split operands by comma outside single/double quotes
export const splitOperands = (operandStr) => {
  const result = [];
  let current = '';
  let quote = null;
  for (let i = 0; i < operandStr.length; i += 1) {
    const ch = operandStr[i];
    if (quote) {
      current += ch;
      if (ch === '\\' && i + 1 < operandStr.length) {
        i += 1;
        current += operandStr[i];
        continue;
      }
      if (ch === quote) quote = null;
    } else {
      if (ch === "'" || ch === '"') {
        quote = ch;
        current += ch;
      } else if (ch === ',') {
        const trimmed = current.trim();
        if (trimmed !== '') result.push(trimmed);
        current = '';
      } else {
        current += ch;
      }
    }
  }
  const tail = current.trim();
  if (tail !== '') result.push(tail);
  return result;
};

// Split multiple statements separated by ':' outside quotes
const splitColonStatements = (cleanLine) => {
  const parts = [];
  let current = '';
  let quote = null;
  for (let i = 0; i < cleanLine.length; i += 1) {
    const ch = cleanLine[i];
    if (quote) {
      current += ch;
      if (ch === '\\' && i + 1 < cleanLine.length) {
        i += 1;
        current += cleanLine[i];
        continue;
      }
      if (ch === quote) quote = null;
    } else {
      if (ch === "'" || ch === '"') {
        quote = ch;
        current += ch;
      } else if (ch === ':') {
        // Distinguish label "LABEL:" from statement separator ":"
        // If current is a single identifier with no spaces and we haven't emitted a label yet, keep ':' attached if followed by nothing or an instruction
        const trimmed = current.trim();
        if (/^[a-zA-Z_?.][a-zA-Z0-9_?.]*$/.test(trimmed) && parts.length === 0) {
          current += ':';
        } else {
          if (trimmed) parts.push(trimmed);
          current = '';
        }
      } else {
        current += ch;
      }
    }
  }
  const tail = current.trim();
  if (tail) parts.push(tail);
  return parts;
};

const parseSingleStatement = (stmt, lineNumber, original) => {
  const cleanLine = stmt.trim();
  if (!cleanLine) return null;

  const equMatch = cleanLine.match(/^([a-zA-Z_?.][a-zA-Z0-9_?.]*)\s+(EQU|SET|BIT|DATA)\s+(.+)$/i);
  if (equMatch) {
    return {
      label: equMatch[1],
      mnemonic: equMatch[2].toUpperCase(),
      operands: [equMatch[3].trim()],
      original,
      lineNumber,
    };
  }

  let label = null;
  let instructionPart = cleanLine;

  const labelMatch = cleanLine.match(/^([a-zA-Z_?.][a-zA-Z0-9_?.]*):/);
  if (labelMatch) {
    label = labelMatch[1];
    instructionPart = cleanLine.slice(labelMatch[0].length).trim();
  }

  if (!instructionPart) {
    return { label, mnemonic: null, operands: [], original, lineNumber };
  }

  const firstSpace = instructionPart.search(/\s/);
  const mnemonic = (firstSpace === -1 ? instructionPart : instructionPart.slice(0, firstSpace)).toUpperCase();
  const rest = firstSpace === -1 ? '' : instructionPart.slice(firstSpace).trim();
  const operands = rest ? splitOperands(rest) : [];
  return { label, mnemonic, operands, original, lineNumber };
};

export const parseStatements = (line, lineNumber) => {
  const cleanLine = stripComment(line);
  if (!cleanLine) return [];
  const rawStmts = splitColonStatements(cleanLine);
  const parsed = [];
  rawStmts.forEach((stmt) => {
    const item = parseSingleStatement(stmt, lineNumber, line);
    if (item) parsed.push(item);
  });
  return parsed;
};

export const parseLine = (line, lineNumber) => {
  const list = parseStatements(line, lineNumber);
  return list[0] || null;
};

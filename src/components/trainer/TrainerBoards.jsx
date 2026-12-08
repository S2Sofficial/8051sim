import React from 'react';

function SevenSegDigit({
  x,
  y,
  w = 40,
  mask = 0x00,
  dp = false,
  lit = true,
  bg = '#240808',
  glowId = 'stRedLedGlow',
}) {
  const on = '#ff2a2a';
  const off = '#3d1414';
  const seg = (bit) => (lit && (mask & (1 << bit)) ? on : off);
  const s = w / 40;
  return (
    <g transform={`translate(${x},${y}) scale(${s})`}>
      <rect x="0" y="0" width="40" height="62" rx="2" fill={bg} stroke="#1a0505" strokeWidth="1" />
      <g filter={lit && mask ? `url(#${glowId})` : undefined}>
        <polygon points="8,5 30,5 27,10 11,10" fill={seg(0)} />
        <polygon points="31,6 35,9 33,28 28,25" fill={seg(1)} />
        <polygon points="28,34 32,31 30,51 25,47" fill={seg(2)} />
        <polygon points="7,53 25,53 22,48 10,48" fill={seg(3)} />
        <polygon points="6,31 11,34 9,47 4,51" fill={seg(4)} />
        <polygon points="8,9 13,12 11,25 6,28" fill={seg(5)} />
        <polygon points="8,29 12,26 27,26 30,29 26,32 11,32" fill={seg(6)} />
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
  gradId = 'stIcBodyGrad',
}) {
  const pinEls = [];
  if (orientation === 'vertical') {
    const step = (h - 12) / Math.max(1, pinsPerSide - 1);
    for (let i = 0; i < pinsPerSide; i += 1) {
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
    for (let i = 0; i < pinsPerSide; i += 1) {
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
      onMouseEnter={() => onInspect && onInspect({ title: `${designator ? `${designator} — ` : ''}${label}`, detail: info })}
    >
      <rect x={x - 2} y={y - 2} width={w + 4} height={h + 4} rx="3" fill="#0d1117" opacity="0.7" />
      {pinEls}
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx="2.5"
        fill={`url(#${gradId})`}
        stroke="#3b424d"
        strokeWidth="1"
      />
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
      {orientation === 'vertical' ? (
        <path d={`M ${cx - 5} ${y} A 5 5 0 0 0 ${cx + 5} ${y}`} fill="#0f1419" stroke="#475569" strokeWidth="0.6" />
      ) : (
        <path d={`M ${x} ${cy - 5} A 5 5 0 0 1 ${x} ${cy + 5}`} fill="#0f1419" stroke="#475569" strokeWidth="0.6" />
      )}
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
  for (let c = 0; c < cols; c += 1) {
    for (let r = 0; r < rows; r += 1) {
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

export function ST8051Board({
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
      className="w-full h-auto max-h-full select-none drop-shadow-2xl"
      role="img"
      aria-label="ST8051-01 8051 Microcontroller Training Kit PCB"
    >
      <defs>
        <linearGradient id="pcbGreen1" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#129944" />
          <stop offset="50%" stopColor="#0f8339" />
          <stop offset="100%" stopColor="#0a662b" />
        </linearGradient>
        <linearGradient id="stIcBodyGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#2c313a" />
          <stop offset="50%" stopColor="#1b1f26" />
          <stop offset="100%" stopColor="#111419" />
        </linearGradient>
        <filter id="stRedLedGlow" x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="2.5" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <rect x="8" y="8" width="904" height="604" rx="14" fill="url(#pcbGreen1)" stroke="#074a1f" strokeWidth="3" />
      <rect x="14" y="14" width="892" height="592" rx="10" fill="none" stroke="#4ade80" strokeWidth="0.7" opacity="0.28" />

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

      <MountingScrew cx={28} cy={28} />
      <MountingScrew cx={892} cy={28} />
      <MountingScrew cx={28} cy={592} />
      <MountingScrew cx={892} cy={592} />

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
        <circle cx="842" cy="175" r="3.5" fill={rs232Active && powered ? '#38bdf8' : '#1e293b'} />
      </g>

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

      <DipIC
        x={44} y={48} w={26} h={64} pinsPerSide={7}
        label="74LS19A" designator="74LS04" designatorPos="bottom"
        info="Hex Schmitt-Trigger Inverter / Clock Conditioning IC"
        onInspect={onInspect} gradId="stIcBodyGrad"
      />
      <DipIC
        x={44} y={136} w={26} h={64} pinsPerSide={7}
        label="74LS19A" designator="U3" designatorPos="bottom"
        info="Hex Inverter / Reset & Key Debounce Buffer"
        onInspect={onInspect} gradId="stIcBodyGrad"
      />

      <DipIC
        x={114} y={76} w={42} h={108} pinsPerSide={12}
        label="8085A6S" subLabel="K6880A" designator="74LS04" designatorPos="top"
        info="Bus Interface / Peripheral Controller IC (Socket U2)"
        onInspect={onInspect} gradId="stIcBodyGrad"
      />
      <text x="135" y="198" textAnchor="middle" fill="#e6f7ec" fontSize="9" fontFamily="monospace" fontWeight="700">U2</text>

      <DipIC
        x={200} y={76} w={50} h={168} pinsPerSide={20}
        label="8085A6S" subLabel="K6880R" designator="U2" designatorPos="bottom"
        info="Primary 40-Pin Microcontroller / CPU Socket (Running 8051 Core)"
        onInspect={onInspect} gradId="stIcBodyGrad"
      />
      <text x="225" y="70" textAnchor="middle" fill="#e6f7ec" fontSize="8.5" fontFamily="monospace" fontWeight="700">U3</text>

      <DipIC
        x={290} y={76} w={50} h={168} pinsPerSide={20}
        label="8085A6S" subLabel="K6880R" designator="U3" designatorPos="bottom"
        info="40-Pin Programmable Peripheral Interface (8255 PPI / Port Expander)"
        onInspect={onInspect} gradId="stIcBodyGrad"
      />
      <text x="315" y="70" textAnchor="middle" fill="#e6f7ec" fontSize="8.5" fontFamily="monospace" fontWeight="700">U3</text>

      <DipIC
        x={380} y={76} w={50} h={168} pinsPerSide={20}
        label="8085A6S" subLabel="K6880A" designator="U4" designatorPos="bottom"
        info="40-Pin Keyboard/Display Controller (8279 / Port Multiplexer)"
        onInspect={onInspect} gradId="stIcBodyGrad"
      />
      <text x="405" y="70" textAnchor="middle" fill="#e6f7ec" fontSize="8.5" fontFamily="monospace" fontWeight="700">U3</text>

      <DipIC
        x={495} y={62} w={26} h={82} pinsPerSide={8}
        label="74LS76S"
        info="Dual J-K Flip-Flop for Single-Step & Interrupt Latch"
        onInspect={onInspect} gradId="stIcBodyGrad"
      />
      <DipIC
        x={562} y={82} w={118} h={42} pinsPerSide={10} orientation="horizontal"
        label="MC1489P" subLabel="CP QAB9418"
        info="Quad RS-232C Line Receiver IC (Interfaces DB9 RS232 to TTL UART)"
        onInspect={onInspect} gradId="stIcBodyGrad"
      />
      <DipIC
        x={746} y={82} w={24} h={66} pinsPerSide={7}
        label="74LS14S" designator="C13" designatorPos="top"
        info="Hex Schmitt-Trigger Inverter for RS232 Signal Shaping"
        onInspect={onInspect} gradId="stIcBodyGrad"
      />
      <DipIC
        x={792} y={82} w={24} h={66} pinsPerSide={7}
        label="74LS14S" designator="C13" designatorPos="top"
        info="Hex Schmitt-Trigger Inverter for Display/Keypad Buffering"
        onInspect={onInspect} gradId="stIcBodyGrad"
      />

      <AxialResistor x={98} y={248} vertical />
      <text x="102" y="290" textAnchor="middle" fill="#e6f7ec" fontSize="8.5" fontFamily="monospace" fontWeight="700">10K</text>
      <DipIC
        x={128} y={248} w={26} h={78} pinsPerSide={8}
        label="74LS138" designator="C4" designatorPos="top"
        info="3-to-8 Line Address Decoder (Chip-Select Generator for ROM/RAM/I/O)"
        onInspect={onInspect} gradId="stIcBodyGrad"
      />
      <text x="158" y="340" fill="#e6f7ec" fontSize="8.5" fontFamily="monospace" fontWeight="700">C4</text>

      <DipIC
        x={192} y={302} w={26} h={80} pinsPerSide={8}
        label="74LS157" designator="U7" designatorPos="bottom"
        info="Quad 2-to-1 Line Data Selector / Multiplexer"
        onInspect={onInspect} gradId="stIcBodyGrad"
      />
      <DipIC
        x={244} y={302} w={26} h={80} pinsPerSide={8}
        label="74LS138" designator="U8" designatorPos="bottom"
        info="3-to-8 Decoder for 7-Segment Digit Scanning"
        onInspect={onInspect} gradId="stIcBodyGrad"
      />
      <DipIC
        x={296} y={302} w={26} h={80} pinsPerSide={8}
        label="74LS153" designator="U9" designatorPos="bottom"
        info="Dual 4-to-1 Multiplexer for Keypad Column Scanning"
        onInspect={onInspect} gradId="stIcBodyGrad"
      />
      <DipIC
        x={348} y={302} w={26} h={80} pinsPerSide={8}
        label="M03993" designator="U9" designatorPos="bottom"
        info="Latch / Buffer Logic IC for Display Bus"
        onInspect={onInspect} gradId="stIcBodyGrad"
      />
      <DipIC
        x={400} y={308} w={24} h={64} pinsPerSide={7}
        label="74LS00"
        info="Quad 2-Input NAND Gate Control Logic"
        onInspect={onInspect} gradId="stIcBodyGrad"
      />

      <g
        className="cursor-pointer"
        onMouseEnter={() => onInspect({ title: 'X1 Crystal Oscillator (11.0592 MHz)', detail: 'Precision HC-49S quartz crystal + load capacitors C10/C13 for 8051 clock & RS232 baud rate' })}
      >
        <ellipse cx="478" cy="272" rx="6" ry="8" fill="#c25927" stroke="#7c2d12" />
        <ellipse cx="508" cy="272" rx="6" ry="8" fill="#c25927" stroke="#7c2d12" />
        <text x="478" y="294" textAnchor="middle" fill="#e6f7ec" fontSize="8.5" fontFamily="monospace" fontWeight="700">X1</text>
        <text x="506" y="294" textAnchor="middle" fill="#e6f7ec" fontSize="8.5" fontFamily="monospace" fontWeight="700">C13</text>
        <text x="478" y="306" textAnchor="middle" fill="#e6f7ec" fontSize="8.5" fontFamily="monospace" fontWeight="700">CRYSTAL</text>
        <rect x="434" y="394" width="38" height="16" rx="8" fill="#cbd5e1" stroke="#64748b" strokeWidth="1.2" />
        <rect x="440" y="398" width="26" height="8" rx="4" fill="#f1f5f9" />
        <text x="453" y="390" textAnchor="middle" fill="#e6f7ec" fontSize="8.5" fontFamily="monospace" fontWeight="700">X1</text>
        <text x="486" y="408" fill="#e6f7ec" fontSize="8.5" fontFamily="monospace" fontWeight="700">C10</text>
      </g>

      <DipIC
        x={114} y={376} w={46} h={184} pinsPerSide={16}
        label="27256K" subLabel="K6886S"
        info="32KB UV-Erasable Monitor EPROM (Stores Keypad Monitor Firmware)"
        onInspect={onInspect} gradId="stIcBodyGrad"
      />
      <DipIC
        x={216} y={472} w={24} h={74} pinsPerSide={8}
        label="74LS373" designator="U12" designatorPos="bottom"
        info="Octal D-Type Transparent Address Latch (ALE Demultiplexer)"
        onInspect={onInspect} gradId="stIcBodyGrad"
      />

      <rect x="262" y="424" width="218" height="168" fill="none" stroke="#e6f7ec" strokeWidth="1" opacity="0.55" />
      <DipIC
        x={276} y={432} w={44} h={132} pinsPerSide={14}
        label="703" subLabel="DOR" designator="U12" designatorPos="bottom"
        info="28-Pin User Expansion Memory Socket"
        onInspect={onInspect} gradId="stIcBodyGrad"
      />
      <DipIC
        x={348} y={432} w={44} h={132} pinsPerSide={14}
        label="6264" designator="U13" designatorPos="bottom"
        info="6264 8KB CMOS Static RAM (User Code & Data Memory 2000H–3FFFH)"
        onInspect={onInspect} gradId="stIcBodyGrad"
      />
      <DipIC
        x={420} y={432} w={44} h={132} pinsPerSide={14}
        label="7981" subLabel="EPROM" designator="U13" designatorPos="bottom"
        info="28-Pin System EPROM / Firmware Memory IC"
        onInspect={onInspect} gradId="stIcBodyGrad"
      />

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

      <g
        onMouseEnter={() => onInspect({ title: '6-Digit 7-Segment LED Display', detail: 'Left 4 digits: 16-bit Hex Address / PC. Right 2 digits: 8-bit Hex Data / Port 1 Output' })}
      >
        <text x="690" y="158" textAnchor="middle" fill="#e6f7ec" fontSize="10" fontFamily="monospace" fontWeight="700" letterSpacing="1">
          DISPLAY
        </text>
        <rect x="492" y="164" width="346" height="84" rx="5" fill="#180505" stroke="#450a0a" strokeWidth="2" />
        {[0, 1, 2, 3].map((idx) => (
          <SevenSegDigit
            key={`addr-${idx}`}
            x={502 + idx * 54}
            y={174}
            w={44}
            mask={displayDigits[idx]?.mask ?? 0}
            dp={displayDigits[idx]?.dp ?? false}
            lit={powered}
            glowId="stRedLedGlow"
          />
        ))}
        {[4, 5].map((idx) => (
          <SevenSegDigit
            key={`data-${idx}`}
            x={728 + (idx - 4) * 52}
            y={174}
            w={44}
            mask={displayDigits[idx]?.mask ?? 0}
            dp={displayDigits[idx]?.dp ?? false}
            lit={powered}
            glowId="stRedLedGlow"
          />
        ))}
      </g>

      <g
        className="cursor-pointer"
        onMouseEnter={() => onInspect({ title: 'RP1 Resistor Bank (8× 330Ω)', detail: 'Current-limiting resistors for the 7-segment display segments (a–g, dp)' })}
      >
        <text x="738" y="282" fill="#e6f7ec" fontSize="9" fontFamily="monospace" fontWeight="700">RP1</text>
        {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
          <AxialResistor key={i} x={762 + i * 8} y={260} vertical />
        ))}
      </g>

      <g>
        <rect x="518" y="302" width="348" height="278" rx="8" fill="#0d1117" stroke="#263140" strokeWidth="2" />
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

      <text x="862" y="598" textAnchor="end" fill="#e6f7ec" fontSize="13.5" fontFamily="monospace" fontWeight="800" letterSpacing="0.8">
        ST8051-01 8051 MICROCONTROLLER KIT
      </text>
    </svg>
  );
}

export function AT89S51Board({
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
      className="w-full h-auto max-h-full select-none drop-shadow-2xl"
      role="img"
      aria-label="AT89S51 Development Board PCB"
    >
      <defs>
        <linearGradient id="pcbTeal2" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#0f5c4e" />
          <stop offset="55%" stopColor="#0c4d42" />
          <stop offset="100%" stopColor="#083830" />
        </linearGradient>
        <linearGradient id="atIcBodyGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#2b3038" />
          <stop offset="50%" stopColor="#191d23" />
          <stop offset="100%" stopColor="#101317" />
        </linearGradient>
        <filter id="atGreenLedGlow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="4" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <filter id="atRedLedGlow" x="-40%" y="-40%" width="180%" height="180%">
          <feGaussianBlur stdDeviation="3" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <rect x="8" y="8" width="904" height="604" rx="12" fill="url(#pcbTeal2)" stroke="#062923" strokeWidth="3" />
      <rect x="14" y="14" width="892" height="592" rx="8" fill="none" stroke="#2dd4bf" strokeWidth="0.6" opacity="0.22" />

      <g stroke="#14b8a6" strokeWidth="1.2" fill="none" opacity="0.25">
        <path d="M 330 160 H 460 V 260 H 620" />
        <path d="M 330 170 H 450 V 270 H 620" />
        <path d="M 330 290 H 430 V 420 H 640" />
        <path d="M 270 360 V 470 H 550" />
        <path d="M 160 390 H 250 V 320" />
        <path d="M 500 50 H 500 V 180" />
      </g>

      {[[26, 26], [894, 26], [26, 594], [894, 594]].map(([cx, cy], i) => (
        <circle key={i} cx={cx} cy={cy} r="7" fill="#0f172a" stroke="#cbd5e1" strokeWidth="2.5" />
      ))}

      <g
        className="cursor-pointer"
        onMouseEnter={() => onInspect({ title: '12V DC Barrel Jack', detail: 'External 7–12V DC unregulated power input feeding the 7805 regulator' })}
      >
        <rect x="26" y="16" width="54" height="68" rx="4" fill="#181c22" stroke="#334155" strokeWidth="1.5" />
        <circle cx="53" cy="36" r="14" fill="#0b0e12" stroke="#475569" strokeWidth="1.5" />
        <circle cx="53" cy="36" r="4.5" fill="#94a3b8" />
        <text x="86" y="55" fill="#d1fae5" fontSize="8.5" fontFamily="monospace" fontWeight="700" transform="rotate(90 86 55)">12V DC</text>
      </g>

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
          filter={powered ? 'url(#atGreenLedGlow)' : undefined}
        />
        <circle cx="122" cy="114" r="3.5" fill="#ffffff" opacity={powered ? 0.8 : 0.25} />
        <AxialResistor x={144} y={106} vertical />
        <text x="160" y="124" fill="#d1fae5" fontSize="8.5" fontFamily="monospace" fontWeight="700">R3</text>
      </g>

      <g
        className="cursor-pointer"
        onMouseEnter={() => onInspect({ title: '7805 REG Voltage Regulator', detail: 'LM7805 +5V 1A linear voltage regulator (TO-220) with electrolytic filter capacitor' })}
      >
        <rect x="52" y="168" width="42" height="22" rx="2" fill="#cbd5e1" stroke="#64748b" strokeWidth="1.2" />
        <circle cx="73" cy="179" r="5" fill="#0f172a" stroke="#475569" strokeWidth="1" />
        <rect x="52" y="190" width="42" height="36" rx="2" fill="#181c22" stroke="#334155" strokeWidth="1" />
        <text x="73" y="206" textAnchor="middle" fill="#e2e8f0" fontSize="9.5" fontFamily="monospace" fontWeight="700">7805</text>
        <text x="73" y="218" textAnchor="middle" fill="#94a3b8" fontSize="7.5" fontFamily="monospace">L7805CV</text>
        <rect x="60" y="226" width="3" height="14" fill="#cbd5e1" />
        <rect x="71.5" y="226" width="3" height="14" fill="#cbd5e1" />
        <rect x="83" y="226" width="3" height="14" fill="#cbd5e1" />
        <text x="73" y="254" textAnchor="middle" fill="#d1fae5" fontSize="9" fontFamily="monospace" fontWeight="700">7805 REG</text>

        <circle cx="136" cy="222" r="19" fill="#1e1b4b" stroke="#6366f1" strokeWidth="1.5" />
        <circle cx="136" cy="222" r="13" fill="#cbd5e1" stroke="#475569" strokeWidth="1" />
        <line x1="127" y1="222" x2="145" y2="222" stroke="#64748b" strokeWidth="1.2" />
        <line x1="136" y1="213" x2="136" y2="231" stroke="#64748b" strokeWidth="1.2" />
      </g>

      <g
        className="cursor-pointer"
        onClick={onReset}
        onMouseEnter={() => onInspect({ title: 'RESET Switch', detail: 'Click to reset AT89S52 CPU (reloads assembled program & resets registers)' })}
      >
        <text x="148" y="160" textAnchor="middle" fill="#d1fae5" fontSize="9" fontFamily="monospace" fontWeight="700">RESET</text>
        <rect x="132" y="166" width="32" height="32" rx="4" fill="#cbd5e1" stroke="#475569" strokeWidth="1.2" />
        <circle cx="148" cy="182" r="10" fill="#dc2626" stroke="#7f1d1d" strokeWidth="1.2" />
        <circle cx="145" cy="179" r="3" fill="#fca5a5" opacity="0.6" />
      </g>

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

      <PinHeader
        x={306} y={24} cols={2} rows={6} horizontal
        label="+5V & GND Power Header"
        info="2×6 power distribution pins for external sensors and modules"
        onInspect={onInspect}
      />
      <text x="360" y="34" fill="#d1fae5" fontSize="8.5" fontFamily="monospace" fontWeight="700">+5V</text>
      <text x="360" y="46" fill="#d1fae5" fontSize="8.5" fontFamily="monospace" fontWeight="700">GND</text>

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

      <text x="720" y="102" textAnchor="middle" fill="#e2f8f3" fontSize="18" fontFamily="sans-serif" fontWeight="800" letterSpacing="0.5">
        AT89S51
      </text>
      <text x="720" y="122" textAnchor="middle" fill="#ccfbf1" fontSize="14.5" fontFamily="sans-serif" fontWeight="700">
        Development
      </text>
      <text x="720" y="140" textAnchor="middle" fill="#ccfbf1" fontSize="14.5" fontFamily="sans-serif" fontWeight="700">
        Board
      </text>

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

      <PinHeader x={194} y={208} cols={1} rows={4} label="Serial Com. Pins" info="TTL UART header (RXD, TXD, VCC, GND) for PC / USB-TTL adapter" onInspect={onInspect} />
      {['RXD', 'TXD', 'VCC', 'GND'].map((l, i) => (
        <text key={l} x="190" y={216 + i * 7.5} textAnchor="end" fill="#d1fae5" fontSize="6.5" fontFamily="monospace" fontWeight="700">
          {l}
        </text>
      ))}

      <DipIC
        x={276} y={76} w={64} h={246} pinsPerSide={20}
        label="ATMEL AT89S52" subLabel="24PI 0550A"
        info="40-Pin 8-Bit 8051-Compatible CMOS Microcontroller (8KB ISP Flash, 256B RAM, 32 I/O lines, 3 Timers, UART)"
        onInspect={onInspect} gradId="atIcBodyGrad"
      />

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

      <g>
        <PinHeader x={58} y={310} cols={1} rows={2} horizontal label="MOTOR I/P (A)" info="Motor Channel A inputs (connected to P2.4 & P2.5)" onInspect={onInspect} />
        <text x="54" y="302" fill="#d1fae5" fontSize="8" fontFamily="monospace" fontWeight="700">MOTOR I/P</text>
        <PinHeader x={136} y={310} cols={1} rows={2} horizontal label="MOTOR O/P (A)" info={`Motor A Output — Current State: ${motorAState}`} onInspect={onInspect} />
        <text x="128" y="302" fill="#d1fae5" fontSize="8" fontFamily="monospace" fontWeight="700">MOTOR O/P</text>
        <rect x="174" y="304" width="38" height="16" rx="3" fill="#0f172a" stroke={motorAState === 'CW' ? '#22c55e' : motorAState === 'CCW' ? '#f59e0b' : '#334155'} />
        <text x="193" y="315" textAnchor="middle" fill={motorAState === 'CW' ? '#4ade80' : motorAState === 'CCW' ? '#fbbf24' : '#64748b'} fontSize="8" fontFamily="monospace" fontWeight="700">
          {motorAState}
        </text>

        <DipIC
          x={52} y={346} w={116} h={40} pinsPerSide={8} orientation="horizontal"
          label="L293D" subLabel="MOTOR DRIVER"
          info="Quadruple Half-H Driver IC (Drives 2 DC Motors Bidirectionally via P2.4–P2.7)"
          onInspect={onInspect} gradId="atIcBodyGrad"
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

      <g
        className="cursor-pointer"
        onMouseEnter={() => onInspect({ title: 'Piezo Buzzer & BC547 Driver', detail: 'Active piezo buzzer driven by BC547 NPN transistor on Port P2.3 (SETB P2.3 to beep)' })}
      >
        <text x="454" y="190" textAnchor="middle" fill="#d1fae5" fontSize="8.5" fontFamily="monospace" fontWeight="700">BUZZER</text>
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

        <path d="M 526 270 A 12 12 0 0 1 550 270 Z" fill="#181c22" stroke="#475569" strokeWidth="1" />
        <text x="556" y="266" fill="#d1fae5" fontSize="8.5" fontFamily="monospace" fontWeight="700">BC547</text>

        <AxialResistor x={486} y={292} vertical />
        <text x="478" y="314" textAnchor="end" fill="#d1fae5" fontSize="8" fontFamily="monospace" fontWeight="700">R24</text>
        <AxialResistor x={516} y={292} vertical />
        <text x="536" y="314" fill="#d1fae5" fontSize="8" fontFamily="monospace" fontWeight="700">R25</text>
      </g>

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

      <g
        onMouseEnter={() => onInspect({ title: 'Multiplex 7-Segment (SEG2 & SEG1)', detail: '2-digit common-cathode 7-segment display driven by Port 0 (segments) & Port 2.0/2.1 (digit select)' })}
      >
        <text x="646" y="274" textAnchor="middle" fill="#d1fae5" fontSize="9.5" fontFamily="monospace" fontWeight="700">SEG2</text>
        <text x="734" y="274" textAnchor="middle" fill="#d1fae5" fontSize="9.5" fontFamily="monospace" fontWeight="700">SEG1</text>

        <rect x="602" y="280" width="176" height="106" rx="4" fill="#9ca3af" stroke="#4b5563" strokeWidth="2" />
        <g opacity={0.35 + (lcdBrightness / 100) * 0.65}>
          <SevenSegDigit x={614} y={290} w={68} mask={p0} dp={(p0 & 0x80) !== 0} lit={seg2On} bg="#7c8591" glowId="atRedLedGlow" />
          <SevenSegDigit x={700} y={290} w={68} mask={p0} dp={(p0 & 0x80) !== 0} lit={seg1On} bg="#7c8591" glowId="atRedLedGlow" />
        </g>

        <AxialResistor x={576} y={294} vertical />
        <text x="572" y="314" textAnchor="end" fill="#d1fae5" fontSize="8" fontFamily="monospace" fontWeight="700">R17</text>
        <AxialResistor x={562} y={356} vertical={false} />
        <text x="576" y="352" textAnchor="middle" fill="#d1fae5" fontSize="8" fontFamily="monospace" fontWeight="700">R16</text>
        <AxialResistor x={788} y={310} vertical={false} />
        <text x="802" y="306" textAnchor="middle" fill="#d1fae5" fontSize="8" fontFamily="monospace" fontWeight="700">R18</text>
        <AxialResistor x={788} y={362} vertical={false} />
        <text x="802" y="358" textAnchor="middle" fill="#d1fae5" fontSize="8" fontFamily="monospace" fontWeight="700">R19</text>

        {[8, 9, 10, 11, 12, 13, 14, 15].map((num, idx) => (
          <g key={`r-${num}`}>
            <text x={582 + idx * 14} y="432" textAnchor="middle" fill="#d1fae5" fontSize="7" fontFamily="monospace" fontWeight="700">R{num}</text>
            <AxialResistor x={578 + idx * 14} y={436} vertical />
          </g>
        ))}

        <PinHeader x={582} y={518} cols={1} rows={10} horizontal label="7-Segment Bus Header" info="Direct pin access for segments a–g, dp, SEG1, SEG2" onInspect={onInspect} />
      </g>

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
                filter={isLit ? 'url(#atRedLedGlow)' : undefined}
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

      <g>
        <rect x="52" y="510" width="492" height="72" rx="6" fill="#06312a" stroke="#14b8a6" strokeWidth="1" opacity="0.85" />
        {[7, 6, 5, 4, 3, 2, 1, 0].map((bit, idx) => {
          const pressed = ((switches >> bit) & 1) === 0;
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

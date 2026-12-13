import React, { useEffect, useRef, useState } from 'react';

const WIRES = [
  {
    id: 'w0',
    delay: 80,
    duration: 1450,
    d: 'M 51 194 L 70 194 C 94 194, 87 148, 87 84 A 21 21 0 0 1 129 84 C 129 128, 138 148, 160 152',
  },
  {
    id: 'w1',
    delay: 380,
    duration: 1450,
    d: 'M 241.5 170 C 248 186, 260 186, 260 172 A 19 19 0 0 1 298 172 C 298 186, 308 186, 316 170',
  },
  {
    id: 'w2',
    delay: 680,
    duration: 1550,
    d: 'M 400 186 C 412 200, 426 205, 444 205 A 19 19 0 0 0 463 186 C 463 118, 466 66, 496 66',
  },
  {
    id: 'w3',
    delay: 980,
    duration: 1550,
    d: 'M 585 164 C 591 188, 606 195, 622 195 A 19 19 0 0 0 641 176 C 641 124, 642 66, 658 66',
  },
  {
    id: 'w4',
    delay: 1280,
    duration: 1500,
    d: 'M 708 144 C 726 144, 733 134, 733 114 A 19 19 0 0 1 771 114 C 771 128, 782 128.5, 796 128.5',
  },
  {
    id: 'w5',
    delay: 1580,
    duration: 1550,
    d: 'M 860.8 177 C 888 177, 903 140, 903 65 A 15 15 0 0 1 933 65 C 933 108, 948 118, 970 118',
  },
  {
    id: 'w6',
    delay: 1920,
    duration: 1550,
    d: 'M 1118 138 C 1138 138, 1149 152, 1149 175 A 19 19 0 0 0 1168 194 L 1229 194',
  },
];

const GLYPH_GROUPS = [
  {
    id: 'glyph-8',
    delay: 240,
    paths: [
      { kind: 'path', d: 'M 182.6 125.8 A 38 38 0 1 1 217.4 125.8 A 42 42 0 1 1 182.6 125.8 Z' },
      { kind: 'circle', cx: 200, cy: 92, r: 15 },
      { kind: 'circle', cx: 200, cy: 164, r: 18 },
    ],
  },
  {
    id: 'glyph-0',
    delay: 540,
    paths: [
      { kind: 'rect', x: 316, y: 54, width: 92, height: 152, rx: 46 },
      { kind: 'rect', x: 340, y: 78, width: 44, height: 104, rx: 22 },
    ],
  },
  {
    id: 'glyph-5',
    delay: 840,
    paths: [
      {
        kind: 'path',
        d: 'M 496 66 A 12 12 0 0 1 508 54 L 570 54 A 12 12 0 0 1 570 78 L 520 78 L 520 103.92 A 52 52 0 1 1 486.87 175.98 A 12 12 0 0 1 508.62 165.83 A 28 28 0 1 0 534 126 L 508 126 A 12 12 0 0 1 496 114 Z',
      },
    ],
  },
  {
    id: 'glyph-1',
    delay: 1140,
    paths: [
      {
        kind: 'path',
        d: 'M 670 54 L 696 54 A 12 12 0 0 1 708 66 L 708 194 A 12 12 0 0 1 684 194 L 684 78 L 670 78 A 12 12 0 0 1 670 54 Z',
      },
    ],
  },
  {
    id: 'glyph-s',
    delay: 1440,
    paths: [
      {
        kind: 'path',
        d: 'M 857.95 114.77 A 10 10 0 0 1 839.83 123.22 A 12.5 12.5 0 1 0 828.5 141 A 32.5 32.5 0 1 1 799.05 187.23 A 10 10 0 0 1 817.17 178.78 A 12.5 12.5 0 1 0 828.5 161 A 32.5 32.5 0 1 1 857.95 114.77 Z',
      },
    ],
  },
  {
    id: 'glyph-i',
    delay: 1720,
    paths: [{ kind: 'rect', x: 908, y: 96, width: 20, height: 110, rx: 10 }],
  },
  {
    id: 'glyph-m',
    delay: 1860,
    paths: [
      {
        kind: 'path',
        d: 'M 970 196 L 970 106 A 10 10 0 0 1 989.40 102.60 A 42 42 0 0 1 1044 110.80 A 42 42 0 0 1 1118 138 L 1118 196 A 10 10 0 0 1 1098 196 L 1098 138 A 22 22 0 0 0 1054 138 L 1054 196 A 10 10 0 0 1 1034 196 L 1034 138 A 22 22 0 0 0 990 138 L 990 196 A 10 10 0 0 1 970 196 Z',
      },
    ],
  },
];

const PULLEYS = [
  { id: 'p1', cx: 108, cy: 84, r: 21, fill: '#38bdf8', hub: '#f97316', hubR: 6, spokeStart: 10, spokeEnd: 15, delay: 220 },
  { id: 'p2', cx: 279, cy: 172, r: 19, fill: '#8b5cf6', hub: '#facc15', hubR: 5.5, spokeStart: 9, spokeEnd: 14, delay: 520 },
  { id: 'p3', cx: 444, cy: 186, r: 19, fill: '#f97316', hub: '#38bdf8', hubR: 5.5, spokeStart: 9, spokeEnd: 14, delay: 820 },
  { id: 'p4', cx: 622, cy: 176, r: 19, fill: '#eab308', hub: '#8b5cf6', hubR: 5.5, spokeStart: 9, spokeEnd: 14, delay: 1120 },
  { id: 'p5', cx: 752, cy: 114, r: 19, fill: '#10b981', hub: '#ec4899', hubR: 5.5, spokeStart: 9, spokeEnd: 14, delay: 1420 },
  { id: 'p6', cx: 918, cy: 65, r: 15, fill: '#ec4899', hub: '#38bdf8', hubR: 4.5, spokeStart: 7, spokeEnd: 11, delay: 1700 },
  { id: 'p7', cx: 1168, cy: 175, r: 19, fill: '#06b6d4', hub: '#facc15', hubR: 5.5, spokeStart: 9, spokeEnd: 14, delay: 2040 },
];

export default function LineArt8051({ theme, isDarkMode }) {
  const containerRef = useRef(null);
  const [isDrawn, setIsDrawn] = useState(() =>
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  );
  const [drawCycle, setDrawCycle] = useState(0);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || isDrawn) return undefined;

    if (typeof IntersectionObserver === 'undefined') {
      const id = setTimeout(() => setIsDrawn(true), 60);
      return () => clearTimeout(id);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setIsDrawn(true);
            observer.disconnect();
            break;
          }
        }
      },
      { threshold: 0.18 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [isDrawn]);

  const handleReplay = () => {
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    setIsDrawn(false);
    setDrawCycle((c) => c + 1);
    requestAnimationFrame(() => {
      requestAnimationFrame(() => setIsDrawn(true));
    });
  };

  const spokeStroke = isDarkMode ? 'rgba(15, 23, 42, 0.36)' : 'rgba(255, 255, 255, 0.48)';

  const getStrokeAnimStyle = (delay, duration = 1800) => ({
    strokeDasharray: 1000,
    strokeDashoffset: isDrawn ? 0 : 1000,
    transitionProperty: 'stroke-dashoffset, opacity',
    transitionDuration: `${duration}ms, 450ms`,
    transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1), ease',
    transitionDelay: `${delay}ms`,
    opacity: isDrawn ? 1 : 0.14,
  });

  return (
    <div
      ref={containerRef}
      onClick={handleReplay}
      title="Click to replay 8051sim line animation"
      className="w-full select-none cursor-pointer"
    >
      <svg
        key={drawCycle}
        viewBox="0 0 1280 260"
        className="w-full h-auto max-h-[160px] sm:max-h-[220px] mx-auto overflow-visible"
        role="img"
        aria-label="8051sim geometric pulley line art"
      >
        {/* Continuous Wire Segments (theme wire color) */}
        <g
          className={theme.textMuted}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {WIRES.map((w) => (
            <path
              key={w.id}
              d={w.d}
              pathLength={1000}
              style={getStrokeAnimStyle(w.delay, w.duration)}
            />
          ))}
        </g>

        {/* Horizontal Bus Terminals */}
        <g className={theme.textMuted}>
          <circle
            cx={44}
            cy={194}
            r={7}
            fill="none"
            stroke="currentColor"
            strokeWidth="2.1"
            pathLength={1000}
            style={getStrokeAnimStyle(0, 900)}
          />
          <circle
            cx={44}
            cy={194}
            r={2.2}
            fill="currentColor"
            style={{
              opacity: isDrawn ? 1 : 0,
              transition: 'opacity 350ms ease 120ms',
            }}
          />
          <circle
            cx={1236}
            cy={194}
            r={7}
            fill="none"
            stroke="currentColor"
            strokeWidth="2.1"
            pathLength={1000}
            style={getStrokeAnimStyle(2150, 900)}
          />
          <circle
            cx={1236}
            cy={194}
            r={2.2}
            fill="currentColor"
            style={{
              opacity: isDrawn ? 1 : 0,
              transition: 'opacity 350ms ease 2250ms',
            }}
          />
        </g>

        {/* Unified Tubular Glyphs: 8 0 5 1 s i m */}
        <g
          className={theme.highlightText || theme.text}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {GLYPH_GROUPS.map((group) => (
            <g key={group.id}>
              {group.paths.map((shape, idx) => {
                const animStyle = getStrokeAnimStyle(group.delay + idx * 110, 1850);
                if (shape.kind === 'circle') {
                  return (
                    <circle
                      key={idx}
                      cx={shape.cx}
                      cy={shape.cy}
                      r={shape.r}
                      pathLength={1000}
                      style={animStyle}
                    />
                  );
                }
                if (shape.kind === 'rect') {
                  return (
                    <rect
                      key={idx}
                      x={shape.x}
                      y={shape.y}
                      width={shape.width}
                      height={shape.height}
                      rx={shape.rx}
                      pathLength={1000}
                      style={animStyle}
                    />
                  );
                }
                return (
                  <path
                    key={idx}
                    d={shape.d}
                    pathLength={1000}
                    style={animStyle}
                  />
                );
              })}
            </g>
          ))}
        </g>

        {/* Mechanical Pulleys (matching SVG design, popping smoothly in sequence) */}
        <g className={theme.highlightText || theme.text}>
          {PULLEYS.map((p) => (
            <g
              key={p.id}
              style={{
                transformBox: 'fill-box',
                transformOrigin: 'center',
                transform: isDrawn ? 'scale(1)' : 'scale(0.35)',
                opacity: isDrawn ? 1 : 0,
                transitionProperty: 'transform, opacity',
                transitionDuration: '520ms, 380ms',
                transitionTimingFunction: 'cubic-bezier(0.34, 1.45, 0.64, 1), cubic-bezier(0.22, 1, 0.36, 1)',
                transitionDelay: `${p.delay}ms`,
              }}
            >
              <circle
                cx={p.cx}
                cy={p.cy}
                r={p.r}
                fill={p.fill}
                stroke="currentColor"
                strokeWidth="2"
              />
              <line x1={p.cx} y1={p.cy - p.spokeEnd} x2={p.cx} y2={p.cy - p.spokeStart} stroke={spokeStroke} strokeWidth="1.5" strokeLinecap="round" />
              <line x1={p.cx} y1={p.cy + p.spokeStart} x2={p.cx} y2={p.cy + p.spokeEnd} stroke={spokeStroke} strokeWidth="1.5" strokeLinecap="round" />
              <line x1={p.cx - p.spokeEnd} y1={p.cy} x2={p.cx - p.spokeStart} y2={p.cy} stroke={spokeStroke} strokeWidth="1.5" strokeLinecap="round" />
              <line x1={p.cx + p.spokeStart} y1={p.cy} x2={p.cx + p.spokeEnd} y2={p.cy} stroke={spokeStroke} strokeWidth="1.5" strokeLinecap="round" />
              <circle cx={p.cx} cy={p.cy} r={p.hubR} fill={p.hub} />
            </g>
          ))}
        </g>
      </svg>
    </div>
  );
}

import React, { useEffect, useRef, useState } from 'react';

const NODES = [
  { id: 'hollow-left', cx: 52, cy: 176, r: 16, fill: 'surface', dot: null, delay: 180 },
  { id: 'blue-orange', cx: 134, cy: 82, r: 17, fill: '#3B9EE8', dot: '#FF5722', delay: 460 },
  { id: 'purple-yellow', cx: 348, cy: 174, r: 17, fill: '#8B5CF6', dot: '#FACC15', delay: 780 },
  { id: 'orange-blue', cx: 434, cy: 148, r: 17, fill: '#FF4D00', dot: '#3B9EE8', delay: 1020 },
  { id: 'green-pink', cx: 778, cy: 58, r: 17, fill: '#10A352', dot: '#EC4899', delay: 1460 },
  { id: 'yellow-purple', cx: 956, cy: 156, r: 15, fill: '#FACC15', dot: '#8B5CF6', delay: 1680 },
  { id: 'pink-green', cx: 1058, cy: 116, r: 17, fill: '#F46EB0', dot: '#10A352', delay: 1840 },
  { id: 'hollow-right', cx: 1054, cy: 176, r: 15, fill: 'surface', dot: null, delay: 1940 },
];

const STROKES = [
  {
    id: 'lead-arc',
    delay: 0,
    duration: 1450,
    // Gentle entry curve from left hollow ring into digit 8
    d: 'M 68 176 C 78 176, 86 168, 92 158',
  },
  {
    id: 'digit-8',
    delay: 120,
    duration: 2050,
    // Symmetrical figure-8 enclosing Blue+Orange eyelet in top loop
    d: 'M 134 116 C 90 116, 90 48, 134 48 C 178 48, 178 116, 134 116 C 82 116, 82 194, 134 194 C 186 194, 186 116, 134 116',
  },
  {
    id: 'link-8-0',
    delay: 320,
    duration: 1500,
    // Baseline wave linking 8 cleanly to 0
    d: 'M 174 166 C 186 194, 202 194, 216 162',
  },
  {
    id: 'digit-0-outer',
    delay: 420,
    duration: 1950,
    // Clean vertical stadium capsule for 0
    d: 'M 264 48 C 294 48, 314 70, 314 98 L 314 144 C 314 172, 294 194, 264 194 C 234 194, 214 172, 214 144 L 214 98 C 214 70, 234 48, 264 48 Z',
  },
  {
    id: 'digit-0-inner',
    delay: 540,
    duration: 1750,
    // Centered stadium cutout of 0
    d: 'M 264 80 C 278 80, 286 90, 286 102 L 286 140 C 286 152, 278 162, 264 162 C 250 162, 242 152, 242 140 L 242 102 C 242 90, 250 80, 264 80 Z',
  },
  {
    id: 'link-0-5',
    delay: 680,
    duration: 1700,
    // Smooth cradle curve under Purple node rising into top-left of 5
    d: 'M 308 172 C 322 198, 366 198, 376 164 C 382 144, 382 78, 398 52',
  },
  {
    id: 'digit-5',
    delay: 820,
    duration: 2050,
    // Crisp monoline 5 wrapping Orange+Blue eyelet in its bowl
    d: 'M 478 48 L 404 48 C 392 48, 388 54, 388 66 L 388 112 C 414 94, 466 96, 482 132 C 494 160, 472 194, 434 194 C 404 194, 386 178, 384 162',
  },
  {
    id: 'link-5-1',
    delay: 1020,
    duration: 1750,
    // Flowing rise from 5 into the angled nose of 1
    d: 'M 484 158 C 502 144, 520 92, 548 56',
  },
  {
    id: 'digit-1',
    delay: 1140,
    duration: 1850,
    // Sleek vertical capsule stem for 1 + foot link to s
    d: 'M 548 68 C 548 54, 558 48, 570 48 C 582 48, 592 54, 592 68 L 592 174 C 592 188, 582 194, 570 194 C 558 194, 548 188, 548 174 Z',
  },
  {
    id: 'link-1-s',
    delay: 1260,
    duration: 1550,
    // Smooth transition curve from base of 1 to s
    d: 'M 592 174 C 606 194, 624 194, 636 174',
  },
  {
    id: 'letter-s',
    delay: 1360,
    duration: 1950,
    // Clean geometric lowercase s
    d: 'M 716 110 C 708 92, 692 88, 676 88 C 652 88, 638 102, 638 118 C 638 144, 720 134, 720 166 C 720 184, 702 194, 676 194 C 656 194, 642 186, 636 174',
  },
  {
    id: 'letter-i-stem',
    delay: 1520,
    duration: 1750,
    // Clean lowercase capsule stem of i directly below Green+Pink i-dot
    d: 'M 758 112 C 758 98, 766 92, 778 92 C 790 92, 798 98, 798 112 L 798 174 C 798 188, 790 194, 778 194 C 766 194, 758 188, 758 174 Z',
  },
  {
    id: 'link-i-m',
    delay: 1620,
    duration: 1450,
    d: 'M 798 174 C 810 194, 824 194, 836 174',
  },
  {
    id: 'letter-m',
    delay: 1700,
    duration: 2150,
    // Twin rounded arches for m framing Yellow+Purple node smoothly inside second arch
    d: 'M 836 194 L 836 130 C 836 102, 854 88, 876 88 C 898 88, 916 102, 916 130 L 916 194 M 916 130 C 916 102, 934 88, 956 88 C 978 88, 996 102, 996 130 L 996 194',
  },
  {
    id: 'tail-m',
    delay: 1860,
    duration: 1750,
    // Playful ribbon finial looping cleanly outside Pink+Green node onto right hollow ring
    d: 'M 996 146 C 1016 102, 1058 84, 1080 108 C 1094 124, 1076 148, 1054 161',
  },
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

  return (
    <div
      ref={containerRef}
      onClick={handleReplay}
      title="Click to replay 8051sim line animation"
      className={`w-full select-none cursor-pointer ${theme.highlightText || theme.text}`}
    >
      <svg
        key={drawCycle}
        viewBox="0 0 1120 232"
        className={`w-full h-auto max-h-[160px] sm:max-h-[220px] mx-auto overflow-visible ${
          isDarkMode ? 'opacity-90' : 'opacity-90'
        }`}
        role="img"
        aria-label="Animated geometric monoline artwork spelling 8051sim"
      >
        <g
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {STROKES.map((s) => (
            <path
              key={s.id}
              d={s.d}
              pathLength={1000}
              style={{
                strokeDasharray: 1000,
                strokeDashoffset: isDrawn ? 0 : 1000,
                transitionProperty: 'stroke-dashoffset, opacity',
                transitionDuration: `${s.duration}ms, 450ms`,
                transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1), ease',
                transitionDelay: `${s.delay}ms`,
                opacity: isDrawn ? 1 : 0.12,
              }}
            />
          ))}
        </g>

        <g>
          {NODES.map((node) => {
            const fillColor = node.fill === 'surface' ? 'none' : node.fill;
            return (
              <g
                key={node.id}
                style={{
                  transformBox: 'fill-box',
                  transformOrigin: 'center',
                  transform: isDrawn ? 'scale(1)' : 'scale(0.15)',
                  opacity: isDrawn ? 1 : 0,
                  transitionProperty: 'transform, opacity',
                  transitionDuration: '680ms, 420ms',
                  transitionTimingFunction: 'cubic-bezier(0.34, 1.56, 0.64, 1), ease',
                  transitionDelay: `${node.delay}ms`,
                }}
              >
                <circle
                  cx={node.cx}
                  cy={node.cy}
                  r={node.r}
                  fill={fillColor}
                  stroke="currentColor"
                  strokeWidth="2.3"
                />
                {node.dot && (
                  <circle
                    cx={node.cx}
                    cy={node.cy}
                    r={5}
                    fill={node.dot}
                  />
                )}
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
}

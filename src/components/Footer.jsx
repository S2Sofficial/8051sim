import React, { useEffect, useState } from 'react';
import { ArrowUpRight, ShieldCheck, Scale, X, Eye } from 'lucide-react';
import LineArt8051 from './LineArt8051';

const VISITOR_NAMESPACE = '8051sim-s2sofficial';
const VISITOR_KEY = 'visits';
const SESSION_COUNTED_KEY = '8051sim_visit_counted_v1';
const CACHED_VISITORS_KEY = '8051sim_cached_visitors_v1';

let inFlightVisitorRequest = null;

function readCachedVisitors() {
  try {
    const raw = localStorage.getItem(CACHED_VISITORS_KEY);
    const parsed = Number.parseInt(raw ?? '', 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
}

function writeCachedVisitors(count) {
  try {
    if (Number.isFinite(count) && count > 0) {
      localStorage.setItem(CACHED_VISITORS_KEY, String(count));
    }
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

async function fetchVisitorCount() {
  if (inFlightVisitorRequest) return inFlightVisitorRequest;

  let alreadyCounted = false;
  try {
    alreadyCounted = sessionStorage.getItem(SESSION_COUNTED_KEY) === '1';
    if (!alreadyCounted) {
      sessionStorage.setItem(SESSION_COUNTED_KEY, '1');
    }
  } catch {
    alreadyCounted = false;
  }

  const endpoint = alreadyCounted
    ? `https://abacus.jasoncameron.dev/get/${VISITOR_NAMESPACE}/${VISITOR_KEY}`
    : `https://abacus.jasoncameron.dev/hit/${VISITOR_NAMESPACE}/${VISITOR_KEY}`;

  inFlightVisitorRequest = (async () => {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timeoutId = controller ? setTimeout(() => controller.abort(), 5000) : null;
    try {
      const response = await fetch(endpoint, {
        method: 'GET',
        signal: controller?.signal,
      });
      if (!response.ok) throw new Error('Counter request failed');
      const data = await response.json();
      const val = Number(data?.value);
      if (Number.isFinite(val) && val > 0) {
        writeCachedVisitors(val);
        return val;
      }
      throw new Error('Invalid counter payload');
    } catch {
      const cached = readCachedVisitors();
      if (cached !== null) {
        const next = alreadyCounted ? cached : cached + 1;
        writeCachedVisitors(next);
        return next;
      }
      writeCachedVisitors(1);
      return 1;
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
    }
  })();

  return inFlightVisitorRequest;
}

const LINKS = [
  {
    label: 's2sofficial/8051sim',
    tag: 'Repo',
    href: 'https://github.com/s2sofficial/8051sim',
  },
  {
    label: '@S2SmeX',
    tag: 'X',
    href: 'https://x.com/S2SmeX',
  },
  {
    label: 'github.com/s2sofficial',
    tag: 'GitHub',
    href: 'https://github.com/s2sofficial',
  },
];

export default function Footer({ theme, isDarkMode }) {
  const [activeDoc, setActiveDoc] = useState(null);
  const [visitorCount, setVisitorCount] = useState(() => readCachedVisitors());

  useEffect(() => {
    let mounted = true;
    fetchVisitorCount().then((count) => {
      if (mounted && Number.isFinite(count)) {
        setVisitorCount(count);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  const formattedVisitors =
    typeof visitorCount === 'number' ? visitorCount.toLocaleString() : '—';

  return (
    <footer className={`w-full border-t ${theme.border} ${theme.bg} ${theme.text} transition-colors`}>
      <div className="max-w-5xl mx-auto px-4 sm:px-8 lg:px-12 pt-8 sm:pt-12 pb-6 sm:pb-10">
        {/* Top Row: User-Oriented Pitch + Visitor Counter */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="max-w-xl space-y-1">
            <p className={`text-sm sm:text-base font-semibold tracking-tight ${theme.highlightText || theme.text}`}>
              Zero-setup 8051 assembly workbench — code, debug peripherals, and learn embedded systems in your browser.
            </p>
            <p className={`text-xs ${theme.textMuted}`}>
              Built for students, makers, and firmware engineers.
            </p>
          </div>

          <div
            className={`self-start inline-flex items-center gap-1.5 px-3 py-1 rounded-full border ${theme.border} ${theme.card} text-xs font-mono ${theme.textMuted} shrink-0`}
            title="Total simulator page visitors"
          >
            <Eye className={`w-3.5 h-3.5 ${theme.accent}`} />
            <span className={`font-bold ${theme.highlightText || theme.text}`}>{formattedVisitors}</span>
            <span>{visitorCount === 1 ? 'visitor' : 'visitors'}</span>
          </div>
        </div>

        {/* Unified Action & Community Links Row (No Duplicate URLs) */}
        <div className="mt-5 sm:mt-6 flex flex-wrap items-center gap-2">
          {LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              target="_blank"
              rel="noopener noreferrer"
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border ${theme.border} ${theme.card} ${theme.button} ${theme.text} text-xs font-medium transition-colors shadow-2xs`}
            >
              <span className={`text-[10px] font-mono uppercase ${theme.accent}`}>{item.tag}</span>
              <span>{item.label}</span>
              <ArrowUpRight className={`w-3.5 h-3.5 ${theme.textMuted}`} />
            </a>
          ))}

          <button
            type="button"
            onClick={() => setActiveDoc('privacy')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border ${theme.border} ${theme.card} ${theme.button} ${theme.text} text-xs font-medium transition-colors cursor-pointer shadow-2xs`}
          >
            <ShieldCheck className={`w-3.5 h-3.5 ${theme.textMuted}`} />
            <span>Privacy Policy</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveDoc('license')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border ${theme.border} ${theme.card} ${theme.button} ${theme.text} text-xs font-medium transition-colors cursor-pointer shadow-2xs`}
          >
            <Scale className={`w-3.5 h-3.5 ${theme.textMuted}`} />
            <span>MIT License</span>
          </button>
        </div>

        {/* Slim Legal & Open-Source Line */}
        <div className={`mt-5 pt-4 border-t ${theme.border} flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-[11px] ${theme.textMuted}`}>
          <span>Copyright © 2026 Swaroop Kumar Yadav · MIT License</span>
          <span>Open-source Intel MCS-51 simulator &amp; hardware trainer</span>
        </div>

        {/* Bottom Animated 8051sim Line Art */}
        <div className="mt-8 sm:mt-12 pt-2">
          <LineArt8051 theme={theme} isDarkMode={isDarkMode} />
        </div>
      </div>

      {/* Privacy Policy & MIT License Modal */}
      {activeDoc && (
        <div
          className={`fixed inset-0 z-50 flex items-center justify-center p-4 ${theme.modalOverlay}`}
          onClick={() => setActiveDoc(null)}
        >
          <div
            className={`${theme.card} border ${theme.border} w-full max-w-lg max-h-[85vh] flex flex-col rounded-2xl shadow-2xl overflow-hidden`}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="footer-doc-title"
          >
            <div className={`px-5 py-4 border-b ${theme.border} ${theme.header} flex items-center justify-between gap-3`}>
              <div className="flex items-center gap-2">
                {activeDoc === 'privacy' ? (
                  <ShieldCheck className={`w-4 h-4 ${theme.accent}`} />
                ) : (
                  <Scale className={`w-4 h-4 ${theme.accent}`} />
                )}
                <h2 id="footer-doc-title" className={`text-sm sm:text-base font-bold ${theme.highlightText || theme.text}`}>
                  {activeDoc === 'privacy' ? 'Privacy Policy — 8051.sim' : 'MIT License'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveDoc(null)}
                className={`p-1.5 rounded-lg border ${theme.border} ${theme.button} ${theme.textMuted} cursor-pointer`}
                aria-label="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className={`p-5 overflow-y-auto text-xs sm:text-sm leading-relaxed space-y-3 ${theme.text}`}>
              {activeDoc === 'privacy' ? (
                <>
                  <p className={theme.textMuted}>Effective Date: 2026</p>
                  <p>
                    <strong className={theme.highlightText || theme.text}>1. Local Simulation &amp; Code Drafts:</strong>{' '}
                    All 8051 assembly parsing, CPU simulation, UART serial monitoring, execution traces, and Intel HEX generation run directly in your browser. Your editor code, active view, theme preference, and guest run count on this device are stored only in browser <code className="font-mono">localStorage</code> / <code className="font-mono">sessionStorage</code> so your work persists across reloads.
                  </p>
                  <p>
                    <strong className={theme.highlightText || theme.text}>2. Authentication (Sign-Up &amp; Sign-In):</strong>{' '}
                    Authentication for unlimited runs and the Trainer Kit is handled securely by Clerk. When you create an account or sign in, Clerk processes your authentication credentials, session cookies, and profile avatar according to Clerk&apos;s Privacy Policy. 8051.sim does not store your password or copy your source code to external user databases.
                  </p>
                  <p>
                    <strong className={theme.highlightText || theme.text}>3. Aggregate Analytics &amp; Visitor Counter:</strong>{' '}
                    Clerk uses essential session tokens to preserve sign-in state. An aggregate page visit counter and optional anonymous telemetry may record view counts without inspecting your assembly source code.
                  </p>
                  <p>
                    <strong className={theme.highlightText || theme.text}>4. External Links &amp; Control:</strong>{' '}
                    Links to GitHub and X navigate to third-party services governed by their respective privacy policies. You may clear browser storage or sign out at any time from your profile menu.
                  </p>
                </>
              ) : (
                <pre className={`whitespace-pre-wrap font-mono text-[11px] sm:text-xs leading-relaxed ${theme.text}`}>
{`MIT License

Copyright (c) 2026 Swaroop Kumar Yadav

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.`}
                </pre>
              )}
            </div>
          </div>
        </div>
      )}
    </footer>
  );
}

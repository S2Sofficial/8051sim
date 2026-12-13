import React from 'react';
import { ShieldAlert, Lock, LogIn, UserPlus, CheckCircle2 } from 'lucide-react';
import { SignInButton, SignUpButton } from '@clerk/react';
import { GUEST_RUN_LIMIT } from '../utils/storage';

export default function GuestUpgradePrompt({
  isOpen,
  onClose,
  theme,
  isDarkMode,
  runsUsed,
  maxRuns = GUEST_RUN_LIMIT,
  hasClerk,
}) {
  if (!isOpen) return null;

  const clampedUsed = Math.min(runsUsed, maxRuns);
  const limitReached = runsUsed >= maxRuns;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 ${theme.modalOverlay}`}
      onClick={onClose}
    >
      <div
        className={`${theme.card} border ${theme.border} w-full max-w-md rounded-2xl shadow-2xl overflow-hidden`}
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="guest-run-limit-title"
      >
        <div className={`p-5 border-b ${theme.border} ${theme.header}`}>
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                isDarkMode ? 'bg-amber-400/15 text-amber-300' : 'bg-[#b58900]/10 text-[#9a6e00]'
              }`}
            >
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h2 id="guest-run-limit-title" className={`text-lg font-bold ${theme.highlightText || theme.text}`}>
                {limitReached ? 'Sign In Required to Keep Running' : 'Guest Run Allowance'}
              </h2>
              <p className={`text-sm ${theme.textMuted}`}>
                {limitReached
                  ? `You've used all ${clampedUsed}/${maxRuns} free guest runs on this device.`
                  : `Guests can run code up to ${maxRuns} times per device (${clampedUsed}/${maxRuns} used).`}
              </p>
            </div>
          </div>
        </div>

        <div className="p-5 space-y-4">
          <div className={`rounded-xl border ${theme.border} p-4 ${theme.header}`}>
            <div className="flex items-center gap-2 mb-2">
              <Lock className={`w-4 h-4 ${theme.accent}`} />
              <span className={`font-bold text-sm ${theme.text}`}>Signing in unlocks</span>
            </div>
            <ul className={`text-sm space-y-2 ${theme.textMuted}`}>
              <li className="flex items-start gap-2">
                <CheckCircle2 className={`w-4 h-4 shrink-0 mt-0.5 ${theme.accent}`} />
                <span>Unlimited 8051 simulation runs on this device</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className={`w-4 h-4 shrink-0 mt-0.5 ${theme.accent}`} />
                <span>Interactive Hardware Trainer Kits (ST8051-01 &amp; AT89S51)</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className={`w-4 h-4 shrink-0 mt-0.5 ${theme.accent}`} />
                <span>Your current assembly code stays saved across sign-in</span>
              </li>
            </ul>
          </div>

          {hasClerk ? (
            <div className="flex flex-col sm:flex-row gap-3">
              <SignInButton mode="modal">
                <button
                  type="button"
                  className={`flex-1 rounded-xl px-4 py-3 font-bold flex items-center justify-center gap-2 cursor-pointer ${
                    isDarkMode ? 'bg-amber-400 text-slate-900' : 'bg-[#b58900] text-white'
                  }`}
                >
                  <LogIn className="w-4 h-4" />
                  Sign In
                </button>
              </SignInButton>
              <SignUpButton mode="modal">
                <button
                  type="button"
                  className={`flex-1 rounded-xl px-4 py-3 font-bold border flex items-center justify-center gap-2 cursor-pointer ${theme.border} ${theme.button} ${theme.text}`}
                >
                  <UserPlus className="w-4 h-4" />
                  Create Account
                </button>
              </SignUpButton>
            </div>
          ) : (
            <div className={`rounded-xl border ${theme.border} p-4 text-sm ${theme.textMuted}`}>
              Clerk authentication is not configured yet. Add a valid{' '}
              <code className="font-mono">VITE_CLERK_PUBLISHABLE_KEY</code> to{' '}
              <code className="font-mono">.env.local</code> to enable sign-in.
            </div>
          )}

          <button
            type="button"
            onClick={onClose}
            className={`w-full rounded-xl px-4 py-2.5 text-sm font-bold border cursor-pointer ${theme.border} ${theme.button} ${theme.textMuted}`}
          >
            {limitReached ? 'Close (Inspect & Download Code)' : 'Continue as Guest'}
          </button>
        </div>
      </div>
    </div>
  );
}

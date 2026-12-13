/**
 * ProtectedFeature Component
 *
 * Client-side access / UX gate backed by Clerk sign-in state.
 * Note: This is strictly a client-side UX gate (not backend security);
 * all 8051 simulation, snippets, serial, trace, HEX, and download features remain public.
 */

import React from 'react';
import { Lock, AlertTriangle, ArrowLeft, LogIn } from 'lucide-react';
import { SignInButton } from '@clerk/react';
import { useSafeClerkAuth } from '../utils/clerkConfig';
import './ProtectedFeature.css';

export const ProtectedFeature = ({
  children,
  feature = 'Trainer Kit',
  showLock = true,
  fallback = null,
  theme = null,
  onBack = null,
}) => {
  const { isConfigured, isLoaded, isSignedIn, configIssue } = useSafeClerkAuth();

  if (isConfigured && isSignedIn) {
    return <>{children}</>;
  }

  if (fallback) {
    return fallback;
  }

  const cardClasses = theme
    ? `${theme.card} border ${theme.border} rounded-lg p-6 sm:p-8 flex flex-col items-center justify-center text-center shadow-sm min-h-[340px]`
    : 'protected-feature-fallback';

  const badgeClasses = theme
    ? `inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-bold uppercase tracking-wider border ${theme.border} ${theme.header} ${theme.textMuted} mb-4`
    : 'inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider mb-3';

  const secondaryBtnClasses = theme
    ? `px-3.5 py-2 rounded-md text-xs font-bold flex items-center gap-1.5 border ${theme.border} ${theme.header} ${theme.text} ${theme.button} transition-colors cursor-pointer`
    : 'px-3.5 py-2 rounded-md text-xs font-bold border cursor-pointer';

  const primaryBtnClasses = theme
    ? `px-4 py-2 rounded-md text-xs font-bold flex items-center gap-1.5 border ${theme.border} ${theme.select} transition-colors cursor-pointer`
    : 'protected-feature-btn';

  if (!isConfigured) {
    return (
      <div className={cardClasses} role="region" aria-label={`${feature} sign-in unavailable`}>
        <div className={badgeClasses}>
          <AlertTriangle className="w-3.5 h-3.5" />
          <span>Client-Side Access Gate</span>
        </div>

        {showLock && (
          <div className={theme ? `p-3 rounded-full ${theme.statusWarn} mb-3` : 'protected-feature-icon'}>
            <Lock className="w-6 h-6" />
          </div>
        )}

        <h3 className={`text-base sm:text-lg font-bold mb-2 ${theme ? theme.highlightText : ''}`}>
          Sign-In Not Configured for {feature}
        </h3>

        <p className={`text-xs sm:text-sm max-w-md mb-3 leading-relaxed ${theme ? theme.text : ''}`}>
          {configIssue}
        </p>

        <p className={`text-xs max-w-md mb-5 leading-relaxed ${theme ? theme.textMuted : ''}`}>
          Simulator (up to 10 free guest runs per device), Snippets, Serial Monitor, Execution Trace, HEX view, and file downloads remain open to guests without signing in.
        </p>

        {onBack && (
          <button type="button" onClick={onBack} className={secondaryBtnClasses}>
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Simulator
          </button>
        )}
      </div>
    );
  }

  if (!isLoaded) {
    return (
      <div className={cardClasses} role="status" aria-live="polite">
        <p className={`text-sm font-medium mb-4 ${theme ? theme.textMuted : ''}`}>
          Checking sign-in status for {feature}...
        </p>
        {onBack && (
          <button type="button" onClick={onBack} className={secondaryBtnClasses}>
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Simulator
          </button>
        )}
      </div>
    );
  }

  return (
    <div className={cardClasses} role="region" aria-label={`${feature} sign-in required`}>
      <div className={badgeClasses}>
        <Lock className="w-3.5 h-3.5" />
        <span>Client-Side Access Gate</span>
      </div>

      {showLock && (
        <div className={theme ? `p-3 rounded-full ${theme.header} border ${theme.border} ${theme.accent} mb-3` : 'protected-feature-icon'}>
          <Lock className="w-6 h-6" />
        </div>
      )}

      <h3 className={`text-base sm:text-lg font-bold mb-2 ${theme ? theme.highlightText : ''}`}>
        Sign in to open {feature}
      </h3>

      <p className={`text-xs sm:text-sm max-w-md mb-5 leading-relaxed ${theme ? theme.textMuted : ''}`}>
        Only the interactive {feature} (and runs beyond 10 per device) require Clerk sign-in. Your assembly code stays saved locally across sign-in and sign-out—nothing is synced to a cloud profile.
      </p>

      <div className="flex flex-wrap items-center justify-center gap-2.5">
        <SignInButton mode="modal">
          <button type="button" className={primaryBtnClasses}>
            <LogIn className="w-3.5 h-3.5" />
            Sign In to Open {feature}
          </button>
        </SignInButton>

        {onBack && (
          <button type="button" onClick={onBack} className={secondaryBtnClasses}>
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Simulator
          </button>
        )}
      </div>
    </div>
  );
};

export const AuthGuard = ({ children, fallback = null }) => {
  const { isConfigured, isLoaded, isSignedIn } = useSafeClerkAuth();

  if (isConfigured && !isLoaded) return null;
  if (!isConfigured || !isSignedIn) return fallback;

  return <>{children}</>;
};

export const PublicGuard = ({ children, fallback = null }) => {
  const { isConfigured, isLoaded, isSignedIn } = useSafeClerkAuth();

  if (isConfigured && !isLoaded) return null;
  if (isConfigured && isSignedIn) return fallback;

  return <>{children}</>;
};

export default ProtectedFeature;

import { createContext, useContext } from 'react';

const rawPublishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;

export const CLERK_PUBLISHABLE_KEY =
  typeof rawPublishableKey === 'string' ? rawPublishableKey.trim() : '';

export const isPlaceholderClerkKey =
  CLERK_PUBLISHABLE_KEY === 'your_publishable_key_here';

export const isClerkConfigured =
  Boolean(CLERK_PUBLISHABLE_KEY) &&
  !isPlaceholderClerkKey &&
  /^pk_(test|live)_/.test(CLERK_PUBLISHABLE_KEY);

export function getClerkConfigIssue() {
  if (!CLERK_PUBLISHABLE_KEY) {
    return 'VITE_CLERK_PUBLISHABLE_KEY is missing. Add a valid Clerk publishable key to .env.local to enable sign-in.';
  }
  if (isPlaceholderClerkKey) {
    return 'VITE_CLERK_PUBLISHABLE_KEY still uses the placeholder value from .env.example. Replace it in .env.local with a real Clerk publishable key.';
  }
  if (!/^pk_(test|live)_/.test(CLERK_PUBLISHABLE_KEY)) {
    return 'VITE_CLERK_PUBLISHABLE_KEY has an unrecognized format (expected a pk_test_... or pk_live_... publishable key).';
  }
  return null;
}

export const DEFAULT_CLERK_AUTH_STATE = {
  isConfigured: isClerkConfigured,
  isLoaded: !isClerkConfigured,
  isSignedIn: false,
  configIssue: getClerkConfigIssue(),
};

export const ClerkAuthContext = createContext(DEFAULT_CLERK_AUTH_STATE);

export function useSafeClerkAuth() {
  return useContext(ClerkAuthContext);
}

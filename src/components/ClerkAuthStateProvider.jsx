import { useMemo } from 'react';
import { useAuth } from '@clerk/react';
import { ClerkAuthContext } from '../utils/clerkConfig';

export function ClerkAuthStateProvider({ children }) {
  const { isLoaded, isSignedIn } = useAuth();

  const value = useMemo(
    () => ({
      isConfigured: true,
      isLoaded,
      isSignedIn: Boolean(isSignedIn),
      configIssue: null,
    }),
    [isLoaded, isSignedIn]
  );

  return (
    <ClerkAuthContext.Provider value={value}>
      {children}
    </ClerkAuthContext.Provider>
  );
}

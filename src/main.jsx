import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { ClerkProvider } from '@clerk/react'
import { ClerkAuthStateProvider } from './components/ClerkAuthStateProvider.jsx'
import { CLERK_PUBLISHABLE_KEY, isClerkConfigured } from './utils/clerkConfig.js'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    {isClerkConfigured ? (
      <ClerkProvider publishableKey={CLERK_PUBLISHABLE_KEY} afterSignOutUrl="/">
        <ClerkAuthStateProvider>
          <App />
        </ClerkAuthStateProvider>
      </ClerkProvider>
    ) : (
      <App />
    )}
  </StrictMode>,
)

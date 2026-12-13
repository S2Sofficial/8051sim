import React, { useEffect } from 'react';
import {
  Show,
  SignInButton,
  UserButton,
} from '@clerk/react';
import { Loader, LogIn } from 'lucide-react';
import './AuthUI.css';

import { getClerkConfigIssue, isClerkConfigured } from '../utils/clerkConfig';

const SignedInProfile = () => (
  <div className="auth-user-profile-compact">
    <UserButton
      afterSignOutUrl="/"
      appearance={{
        elements: {
          avatarBox: 'w-8 h-8 sm:w-9 sm:h-9',
          userButtonTrigger: 'rounded-full focus:outline-none',
        },
      }}
    />
  </div>
);

export const AuthUI = () => {
  useEffect(() => {
    const handleOutsideModalClick = (event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;

      const modalBackdrop = target.closest('.cl-modalBackdrop');
      const modalCard = target.closest('.cl-card');
      if (!modalBackdrop || modalCard) return;

      const closeButton = document.querySelector('.cl-modalCloseButton');
      if (closeButton instanceof HTMLElement) {
        closeButton.click();
      }
    };

    document.addEventListener('click', handleOutsideModalClick, true);
    return () => {
      document.removeEventListener('click', handleOutsideModalClick, true);
    };
  }, []);

  if (!isClerkConfigured) {
    const configIssue = getClerkConfigIssue();
    return (
      <div className="auth-signin-container" title={configIssue}>
        <button
          className="auth-sign-in-btn"
          type="button"
          disabled
          aria-label={configIssue}
        >
          <LogIn className="auth-icon" size={16} />
          Auth Off
        </button>
      </div>
    );
  }

  return (
    <div className="auth-signin-container">
      <Show when="loading">
        <div className="auth-loading" role="status" aria-label="Loading authentication">
          <Loader className="auth-icon auth-icon-spin" size={20} />
        </div>
      </Show>

      <Show when="signed-out">
        <SignInButton mode="modal">
          <button className="auth-sign-in-btn" type="button" aria-label="Log in">
            <LogIn className="auth-icon" size={16} />
            Login
          </button>
        </SignInButton>
      </Show>

      <Show when="signed-in">
        <SignedInProfile />
      </Show>
    </div>
  );
};

export default AuthUI;

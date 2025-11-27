// src/components/ContinueButton.tsx
import { MouseEvent } from 'react';

interface ContinueButtonProps {
  onClick: () => void;
  disabled: boolean;
  loading: boolean;
}

/**
 * Continue Writing Button Component
 * Triggers AI continuation when clicked
 */
export function ContinueButton({ onClick, disabled, loading }: ContinueButtonProps) {
  const handleClick = (e: MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    if (!disabled && !loading) {
      onClick();
    }
  };

  return (
    <button
      className={`continue-button ${loading ? 'loading' : ''} ${disabled ? 'disabled' : ''}`}
      onClick={handleClick}
      disabled={disabled || loading}
      aria-label="Continue writing with AI"
    >
      {loading ? (
        <>
          <span className="spinner" />
          <span>Generating...</span>
        </>
      ) : (
        <>
          <svg
            className="icon"
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M8 2L8 14M8 14L13 9M8 14L3 9"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span>Continue Writing</span>
        </>
      )}
    </button>
  );
}
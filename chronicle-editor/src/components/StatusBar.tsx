// src/components/StatusBar.tsx
interface StatusBarProps {
  error: string | null;
  onRetry?: () => void;
  onClearError?: () => void;
}

/**
 * Status Bar Component
 * Displays errors and loading states
 */
export function StatusBar({ error, onRetry, onClearError }: StatusBarProps) {
  if (!error) return null;

  return (
    <div className="status-bar error">
      <div className="status-content">
        <svg
          className="status-icon"
          width="20"
          height="20"
          viewBox="0 0 20 20"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <circle cx="10" cy="10" r="8" stroke="currentColor" strokeWidth="2" />
          <path d="M10 6V10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          <circle cx="10" cy="13" r="1" fill="currentColor" />
        </svg>
        <span className="status-message">{error}</span>
      </div>
      <div className="status-actions">
        {onRetry && (
          <button className="status-button retry" onClick={onRetry}>
            Retry
          </button>
        )}
        {onClearError && (
          <button className="status-button dismiss" onClick={onClearError}>
            Dismiss
          </button>
        )}
      </div>
    </div>
  );
}
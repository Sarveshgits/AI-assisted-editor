// src/components/App.tsx
import { useMachine } from '@xstate/react';
import { editorMachine } from '../state/editorMachine';
import { Editor } from './Editor';
import { ContinueButton } from './ContinueButton';
import { StatusBar } from './StatusBar';
import '../App.css';

/**
 * Main Application Component
 * Integrates XState machine with React components
 */
export function App() {
  const [state, send] = useMachine(editorMachine);

  // Determine UI state from machine state
  const isLoading = state.matches('requesting') || state.matches('inserting');
  const hasError = state.matches('error');
  const isEmpty = state.matches('empty') || state.matches('initializing');
  const isIdle = state.matches('idle');

  // Button should be enabled only when idle with content
  const buttonDisabled = !isIdle || isEmpty;

  // Handlers
  const handleEditorReady = (view: any) => {
    send({ type: 'EDITOR_READY', view });
  };

  const handleContentChange = (hasContent: boolean, text: string) => {
    send({ type: 'CONTENT_CHANGED', hasContent, text });
  };

  const handleContinueClick = () => {
    send({ type: 'CONTINUE_WRITING' });
  };

  const handleRetry = () => {
    send({ type: 'RETRY' });
  };

  const handleClearError = () => {
    send({ type: 'CLEAR_ERROR' });
  };

  return (
    <div className="app">
      <header className="app-header">
        <div className="header-content">
          <h1 className="app-title">
            <svg
              className="app-logo"
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M4 6h16M4 12h16M4 18h16"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
            Chronicle Editor
          </h1>
          <p className="app-subtitle">AI-Assisted Writing</p>
        </div>
      </header>

      <main className="app-main">
        <div className="editor-wrapper">
          <Editor
            onEditorReady={handleEditorReady}
            onContentChange={handleContentChange}
            className="main-editor"
          />

          <div className="editor-footer">
            <ContinueButton
              onClick={handleContinueClick}
              disabled={buttonDisabled}
              loading={isLoading}
            />

            {isEmpty && !hasError && (
              <p className="hint-text">Start typing to enable AI continuation</p>
            )}
          </div>
        </div>

        <StatusBar
          error={state.context.error}
          onRetry={hasError ? handleRetry : undefined}
          onClearError={handleClearError}
        />
      </main>

      {/* Debug panel - remove in production */}
      {import.meta.env.DEV && (
        <div className="debug-panel">
          <strong>State:</strong> {JSON.stringify(state.value)}
          <br />
          <strong>Has Content:</strong> {state.context.hasContent ? 'Yes' : 'No'}
          <br />
          <strong>Request Count:</strong> {state.context.requestCount}
        </div>
      )}
    </div>
  );
}
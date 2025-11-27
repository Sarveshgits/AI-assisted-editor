// src/state/types.ts
import { EditorView } from 'prosemirror-view';

/**
 * Context stored in the state machine
 * This represents the current state of the application
 */
export interface EditorMachineContext {
  editorView: EditorView | null;
  hasContent: boolean;
  currentText: string;
  aiResponse: string | null;
  error: string | null;
  requestCount: number;
}

/**
 * Events that can be sent to the state machine
 */
export type EditorMachineEvent =
  | { type: 'EDITOR_READY'; view: EditorView }
  | { type: 'CONTENT_CHANGED'; hasContent: boolean; text: string }
  | { type: 'CONTINUE_WRITING' }
  | { type: 'RETRY' }
  | { type: 'CLEAR_ERROR' }
  | { type: 'RESET' };

/**
 * State schema defining possible states
 */
export interface EditorMachineStateSchema {
  states: {
    initializing: {};
    idle: {};
    empty: {};
    requesting: {};
    inserting: {};
    error: {};
  };
}

/**
 * Type for the AI service response
 */
export interface AIResponse {
  text: string;
  model?: string;
  tokensUsed?: number;
}

/**
 * Type for AI service errors
 */
export interface AIError {
  message: string;
  code?: string;
  retryable: boolean;
}

/**
 * Configuration for the AI service
 */
export interface AIServiceConfig {
  apiKey?: string;
  model?: string;
  maxTokens?: number;
  temperature?: number;
}
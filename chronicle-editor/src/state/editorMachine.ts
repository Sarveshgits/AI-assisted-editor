// src/state/editorMachine.ts
import { createMachine, assign } from 'xstate';
import {
  EditorMachineContext,
  EditorMachineEvent,
  EditorMachineStateSchema,
  AIResponse,
} from './types';
import { continueWriting } from '../services/ai';
import { insertAIText, getEditorText } from '../editor/commands';

/**
 * XState machine for managing the AI-assisted editor
 * 
 * States:
 * - initializing: Waiting for editor to mount
 * - idle: Editor ready with content, can trigger AI
 * - empty: Editor has no content, button disabled
 * - requesting: AI request in progress
 * - inserting: Inserting AI response into editor
 * - error: Something went wrong, showing error
 */


export const editorMachine = createMachine<
  EditorMachineContext,
  EditorMachineEvent,
  EditorMachineStateSchema
>(
  {
    id: 'editor',
    initial: 'initializing',
    predictableActionArguments: true,
    context: {
      editorView: null,
      hasContent: false,
      currentText: '',
      aiResponse: null,
      error: null,
      requestCount: 0,
    },
    states: {
      initializing: {
        on: {
          EDITOR_READY: {
            target: 'empty',
            actions: 'setEditorView',
          },
        },
      },
      empty: {
        on: {
          CONTENT_CHANGED: [
            {
              target: 'idle',
              cond: 'hasContent',
              actions: 'updateContent',
            },
            {
              actions: 'updateContent',
            },
          ],
        },
      },
      idle: {
        on: {
          CONTENT_CHANGED: [
            {
              target: 'empty',
              cond: 'isEmpty',
              actions: 'updateContent',
            },
            {
              actions: 'updateContent',
            },
          ],
          CONTINUE_WRITING: {
            target: 'requesting',
            cond: 'canRequestAI',
          },
        },
      },
      requesting: {
        invoke: {
          id: 'continueWriting',
          src: 'continueWritingService',
          onDone: {
            target: 'inserting',
            actions: 'storeAIResponse',
          },
          onError: {
            target: 'error',
            actions: 'storeError',
          },
        },
      },
      inserting: {
        entry: 'insertAITextIntoEditor',
        always: {
          target: 'idle',
          actions: 'clearAIResponse',
        },
      },
      error: {
        on: {
          RETRY: {
            target: 'requesting',
            cond: 'canRetry',
          },
          CLEAR_ERROR: {
            target: 'idle',
            actions: 'clearError',
          },
          CONTENT_CHANGED: {
            target: 'idle',
            actions: ['clearError', 'updateContent'],
          },
        },
      },
    },
    on: {
      RESET: {
        target: 'empty',
        actions: 'resetContext',
      },
    },
  },
  {
    actions: {
      setEditorView: assign({
        editorView: (_, event) => {
          if (event.type === 'EDITOR_READY') {
            return event.view;
          }
          return null;
        },
      }),

      updateContent: assign({
        hasContent: (_, event) => {
          if (event.type === 'CONTENT_CHANGED') {
            return event.hasContent;
          }
          return false;
        },
        currentText: (context, event) => {
          if (event.type === 'CONTENT_CHANGED') {
            return event.text;
          }
          if (context.editorView) {
            return getEditorText(context.editorView.state);
          }
          return '';
        },
      }),

      storeAIResponse: assign({
  aiResponse: (_, event: any) => {
    // Log everything we got from the onDone event
    console.debug('[AI action] onDone event.data:', event.data);

    const resp = event.data;

    // If the service returned the full AIResponse object { text, model, tokensUsed }, handle it
    if (resp && typeof resp === 'object' && typeof resp.text === 'string') {
      console.debug('[AI action] storing resp.text:', resp.text.slice(0, 200));
      return resp.text;
    }

    // If the service returned a wrapped proxy object { ok: true, data: <googleResp> }
    if (resp && typeof resp === 'object' && resp.ok && resp.data) {
      // try common paths inside resp.data
      const maybe =
        resp.data?.text ||
        resp.data?.candidates?.[0]?.content?.parts?.[0]?.text ||
        resp.data?.candidates?.[0]?.text ||
        resp.data?.outputs?.[0]?.content?.parts?.[0]?.text ||
        resp.data?.outputs?.[0]?.text ||
        null;
      if (maybe) {
        console.debug('[AI action] extracted text from resp.data:', String(maybe).slice(0, 200));
        return String(maybe);
      }
    }

    // If the service returned a string (rare) — guard this (avoid model names)
    if (typeof resp === 'string') {
      console.warn('[AI action] service returned a string. Storing as-is (truncated):', resp.slice(0, 200));
      return resp;
    }

    // Fallback — nothing usable, store empty string and log the full payload
    console.warn('[AI action] could not find generated text in event.data — storing empty string. Payload:', resp);
    return '';
  },
  requestCount: (context) => context.requestCount + 1,
}),



      storeError: assign({
        error: (_, event: any) => {
          const error = event.data;
          if (error instanceof Error) {
            return error.message;
          }
          return 'An unexpected error occurred. Please try again.';
        },
      }),

      insertAITextIntoEditor: (context) => {
  try {
    if (!context.editorView) {
      console.warn('insertAITextIntoEditor: no editorView');
      return;
    }

    const aiRaw = context.aiResponse;
    // Ensure we have a string and not a model id
    const aiText = typeof aiRaw === 'string' ? aiRaw : String(aiRaw ?? '');

    // If the aiText looks like a model name (common bug), log and abort
    if (/^models?\/?gemini/i.test(aiText) || /^gemini/i.test(aiText)) {
      console.error('[AI insert] refusing to insert suspicious text that looks like a model id:', aiText);
      return;
    }

    if (!aiText || aiText.trim().length === 0) {
      console.warn('[AI insert] empty aiText, nothing to insert:', aiRaw);
      return;
    }

    console.debug('[AI insert] inserting text (first 300 chars):', aiText.slice(0, 300));

    const state = context.editorView.state;
    const docSize = state.doc ? state.doc.content.size : 0;
    const selTo = state.selection ? state.selection.to : docSize;
    const safePos = Math.min(Math.max(selTo, 0), docSize);

    // Use the safer command from commands.ts
    const command = insertAIText(aiText);
    const ok = command(state, context.editorView.dispatch);

    if (!ok) console.warn('[AI insert] insert command returned false');

    context.editorView.focus();
  } catch (err) {
    console.error('insertAITextIntoEditor error:', err);
  }
},




      clearAIResponse: assign({
        aiResponse: null,
      }),

      clearError: assign({
        error: null,
      }),

      resetContext: assign({
        hasContent: false,
        currentText: '',
        aiResponse: null,
        error: null,
        requestCount: 0,
      }),
    },

    guards: {
      hasContent: (_, event) => {
        if (event.type === 'CONTENT_CHANGED') {
          return event.hasContent;
        }
        return false;
      },

      isEmpty: (_, event) => {
        if (event.type === 'CONTENT_CHANGED') {
          return !event.hasContent;
        }
        return true;
      },

      canRequestAI: (context) => {
        return (
          context.editorView !== null &&
          context.hasContent &&
          context.currentText.trim().length > 0
        );
      },

      canRetry: (context) => {
        return context.requestCount < 3; // Max 3 retries
      },
    },

    services: {
  continueWritingService: async (context) => {
    if (!context.editorView) {
      throw new Error('Editor not initialized');
    }

    const text = context.currentText || getEditorText(context.editorView.state);

    if (!text || text.trim().length === 0) {
      throw new Error('No content to continue from');
    }

    try {
      // CALL AI SERVICE and LOG what it returns (very important)
      const response = await continueWriting(text);
      // debug the exact service return before machine actions run
      console.debug('[AI service] raw response returned from continueWriting():', response);
      return response;
    } catch (error) {
      console.error('AI service error (invoke):', error);
      throw error;
    }
  },
},

  }
);
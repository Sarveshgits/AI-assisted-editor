// src/components/Editor.tsx
import React, { useEffect, useRef } from 'react';
import { EditorView } from 'prosemirror-view';
import { createEditor, destroyEditor } from '../editor/setup';
import { getEditorText } from '../editor/commands';
import '../styles/editor.css';

interface EditorProps {
  onEditorReady: (view: EditorView) => void;
  onContentChange: (hasContent: boolean, text: string) => void;
  className?: string;
}

/**
 * Robust ProseMirror Editor wrapper:
 * - initializes editor exactly once
 * - avoids recreating view when parent re-renders
 * - keeps latest callbacks in refs (so parent can change handlers)
 */
export function Editor({ onEditorReady, onContentChange, className = '' }: EditorProps) {
  const editorRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);

  // Keep latest callbacks in a ref so we don't need to re-init editor when they change
  const handlersRef = useRef({
    onEditorReady,
    onContentChange,
  });

  // Update handlersRef whenever props change
  useEffect(() => {
    handlersRef.current.onEditorReady = onEditorReady;
    handlersRef.current.onContentChange = onContentChange;
  }, [onEditorReady, onContentChange]);

  useEffect(() => {
    if (!editorRef.current) return;

    // Prevent re-creating the editor if it already exists
    if (viewRef.current) {
      // Still call onEditorReady in case parent registered later
      handlersRef.current.onEditorReady?.(viewRef.current);
      return;
    }

    // Create editor instance with lightweight wrapper callbacks that forward to refs
    const view = createEditor({
      element: editorRef.current,
      onChange: (hasContent: boolean) => {
        // use the live handler from ref
        try {
          const text = getEditorText(view.state);
          handlersRef.current.onContentChange?.(hasContent, text);
        } catch (err) {
          // safe-guard: ignore errors in handler
          console.error('Error in onChange wrapper', err);
        }
      },
      onTransaction: (state) => {
        try {
          const text = getEditorText(state);
          const hasContent = text.trim().length > 0;
          handlersRef.current.onContentChange?.(hasContent, text);
        } catch (err) {
          console.error('Error in onTransaction wrapper', err);
        }
      },
    });

    viewRef.current = view;

    // Notify parent that editor is ready (use the live handler from ref)
    handlersRef.current.onEditorReady?.(view);

    // Focus the editor after mount (timeout helps with StrictMode double mount)
    setTimeout(() => {
      try {
        view.focus();
      } catch (e) {
        // ignore focus errors in some environments
      }
    }, 20);

    // Cleanup on unmount
    return () => {
      if (viewRef.current) {
        try {
          destroyEditor(viewRef.current);
        } catch (e) {
          console.warn('Error while destroying editor', e);
        } finally {
          viewRef.current = null;
        }
      }
    };
    // empty deps -> initialize once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className={`editor-container ${className}`}>
      {/* this div must remain empty; ProseMirror will mount into it */}
      <div ref={editorRef} className="editor-content" />
    </div>
  );
}

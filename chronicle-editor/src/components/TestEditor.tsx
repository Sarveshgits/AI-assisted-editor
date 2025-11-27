// src/components/TestEditor.tsx
import React, { useEffect, useRef } from "react";
import { EditorView } from "prosemirror-view";
import { createEditor, destroyEditor } from "../editor/setup";

export default function TestEditor() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    if (viewRef.current) return;

    const view = createEditor({
      element: containerRef.current,
      onChange: (hasContent) => {
        // debug: log content presence
        // eslint-disable-next-line no-console
        console.log("TestEditor onChange hasContent=", hasContent);
      },
      onTransaction: (state) => {
        // eslint-disable-next-line no-console
        console.log("transaction, doc length:", state.doc.content.size);
      },
    });

    viewRef.current = view;

    return () => {
      if (viewRef.current) {
        destroyEditor(viewRef.current);
        viewRef.current = null;
      }
    };
  }, []);

  return (
    <div style={{ padding: 12 }}>
      <div style={{ marginBottom: 8 }}>Test Editor (type here):</div>
      <div ref={containerRef} />
    </div>
  );
}

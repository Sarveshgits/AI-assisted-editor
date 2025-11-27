// src/editor/setup.ts
import { EditorState } from "prosemirror-state";
import { EditorView, DirectEditorProps } from "prosemirror-view";
import { schema as basicSchema } from "prosemirror-schema-basic";
import { exampleSetup } from "prosemirror-example-setup";

export type CreateEditorOpts = {
  element: HTMLElement;
  onChange?: (hasContent: boolean) => void;
  onTransaction?: (state: EditorState) => void;
};

export function createEditor(opts: CreateEditorOpts): EditorView {
  const { element, onChange, onTransaction } = opts;

  // guard: element must be empty container
  element.innerHTML = "";

  const state = EditorState.create({
    doc: basicSchema.topNodeType.createAndFill()!,
    schema: basicSchema,
    plugins: exampleSetup({ schema: basicSchema }),
  });

  const props: DirectEditorProps = {
    state,
    attributes: { class: "ProseMirror", spellcheck: "true", "data-prosemirror": "true" },
    dispatchTransaction(tr) {
      const view = (editorView as EditorView);
      const newState = view.state.apply(tr);
      view.updateState(newState);

      // notify transaction listener
      try {
        onTransaction?.(newState);
      } catch (e) {
        // swallow handler errors
        // eslint-disable-next-line no-console
        console.error("onTransaction handler error", e);
      }

      // compute hasContent and notify onChange
      try {
        const text = newState.doc.textContent || "";
        onChange?.(text.trim().length > 0);
      } catch (e) {
        console.error("onChange wrapper error", e);
      }
    },
    editable: () => true,
  };

  // create EditorView
  // `editorView` declared here so dispatchTransaction can reference it via closure
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let editorView: EditorView | any = new EditorView(element, props);

  // ensure focusable
  setTimeout(() => {
    try {
      editorView.focus();
    } catch (e) {
      // ignore
    }
  }, 20);

  return editorView as EditorView;
}

export function destroyEditor(view: EditorView) {
  try {
    view.destroy();
  } catch (e) {
    // ignore
    // eslint-disable-next-line no-console
    console.warn("destroyEditor error", e);
  }
}

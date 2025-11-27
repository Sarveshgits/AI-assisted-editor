// src/editor/commands.ts
import { EditorState, Transaction } from 'prosemirror-state';
import { Command } from 'prosemirror-commands';
import { Schema } from 'prosemirror-model';

/**
 * Safely get the plain text of the editor document
 */
export function getEditorText(state: EditorState): string {
  return state.doc ? state.doc.textContent : '';
}

/**
 * Create a ProseMirror command that inserts `text` at the current selection.
 * - If there is a selection, replace it.
 * - Otherwise insert at the selection.to (cursor) but clamped to doc bounds.
 * - Returns a Command compatible with ProseMirror (state, dispatch) => boolean
 */
export function insertAIText(text: string): Command {
  return function (state: EditorState, dispatch): boolean {
    // sanitize text
    const safeText = typeof text === 'string' ? text : String(text ?? '');

    // current selection bounds
    const { from, to } = state.selection;

    // compute safe insertion position: use `to` (end of selection) clamped to doc size
    const docSize = state.doc ? state.doc.content.size : 0;
    const desiredPos = Math.min(Math.max(to, 0), docSize);

    // Build a transaction: replace selection if it is non-empty, or insert text at desiredPos
    let tr: Transaction = state.tr;

    if (from !== to) {
      // replace the selection
      tr = tr.insertText(safeText, from, to);
    } else {
      // insert at cursor (desiredPos)
      // insertText inserts plain text, preserving marks
      tr = tr.insertText(safeText, desiredPos, desiredPos);
    }

    // ensure selection is placed after inserted text
    const newPos = Math.min(desiredPos + safeText.length, tr.doc.content.size);

    tr = tr.setSelection(state.selection.constructor.near(tr.doc.resolve(newPos)));
    tr = tr.scrollIntoView();

    if (dispatch) {
      dispatch(tr);
    }
    return true;
  };
}

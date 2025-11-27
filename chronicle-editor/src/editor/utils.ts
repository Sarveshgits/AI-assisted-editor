// src/editor/utils.ts
import { EditorState } from 'prosemirror-state';
import { EditorView } from 'prosemirror-view';
import { Node as ProseMirrorNode } from 'prosemirror-model';

/**
 * Get the current cursor position in the document
 */
export function getCursorPosition(state: EditorState): number {
  return state.selection.to;
}

/**
 * Get text content before the cursor (context for AI)
 */
export function getTextBeforeCursor(state: EditorState, maxLength = 1000): string {
  const { to } = state.selection;
  let text = '';
  let currentPos = 0;

  state.doc.descendants((node, pos) => {
    if (currentPos >= to) return false;

    if (node.isText && node.text) {
      const endPos = pos + node.nodeSize;
      if (endPos <= to) {
        text += node.text;
      } else {
        text += node.text.substring(0, to - pos);
      }
      currentPos = endPos;
    } else if (node.isBlock && text.length > 0) {
      text += '\n';
    }

    return true;
  });

  // Return last maxLength characters
  if (text.length > maxLength) {
    return text.substring(text.length - maxLength);
  }

  return text.trim();
}

/**
 * Count words in the editor
 */
export function getWordCount(state: EditorState): number {
  const text = state.doc.textContent;
  const words = text.trim().split(/\s+/);
  return words.filter((word) => word.length > 0).length;
}

/**
 * Count characters in the editor
 */
export function getCharacterCount(state: EditorState): number {
  return state.doc.textContent.length;
}

/**
 * Get the current line number where the cursor is
 */
export function getCurrentLine(state: EditorState): number {
  const { to } = state.selection;
  let line = 0;

  state.doc.descendants((node, pos) => {
    if (pos >= to) return false;
    if (node.isBlock) line++;
    return true;
  });

  return line;
}

/**
 * Serialize document to JSON
 */
export function serializeDocument(state: EditorState): any {
  return state.doc.toJSON();
}

/**
 * Check if the selection is empty (cursor vs range selection)
 */
export function isSelectionEmpty(state: EditorState): boolean {
  return state.selection.empty;
}

/**
 * Get selected text
 */
export function getSelectedText(state: EditorState): string {
  const { from, to } = state.selection;
  return state.doc.textBetween(from, to, '\n');
}

/**
 * Safely scroll to cursor position
 */
export function scrollToCursor(view: EditorView): void {
  const { to } = view.state.selection;
  const coords = view.coordsAtPos(to);
  
  if (coords) {
    const scrollParent = view.dom.parentElement;
    if (scrollParent) {
      const buffer = 100; // Extra space for visibility
      if (coords.bottom > scrollParent.clientHeight) {
        scrollParent.scrollTop = coords.bottom - scrollParent.clientHeight + buffer;
      }
    }
  }
}

/**
 * Calculate approximate reading time
 */
export function getReadingTime(state: EditorState): number {
  const wordCount = getWordCount(state);
  const wordsPerMinute = 200;
  return Math.ceil(wordCount / wordsPerMinute);
}

/**
 * Extract all headings from the document (useful for TOC)
 */
export function extractHeadings(state: EditorState): Array<{ level: number; text: string; pos: number }> {
  const headings: Array<{ level: number; text: string; pos: number }> = [];

  state.doc.descendants((node, pos) => {
    if (node.type.name === 'heading') {
      headings.push({
        level: node.attrs.level,
        text: node.textContent,
        pos,
      });
    }
  });

  return headings;
}

/**
 * Check if a position is valid in the current document
 */
export function isValidPosition(state: EditorState, pos: number): boolean {
  return pos >= 0 && pos <= state.doc.content.size;
}

/**
 * Get node at position
 */
export function getNodeAtPosition(state: EditorState, pos: number): ProseMirrorNode | null {
  try {
    const $pos = state.doc.resolve(pos);
    return $pos.parent;
  } catch {
    return null;
  }
}
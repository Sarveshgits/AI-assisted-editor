// src/editor/plugins.ts
import { Plugin, PluginKey } from 'prosemirror-state';
import { Decoration, DecorationSet } from 'prosemirror-view';
import { keymap } from 'prosemirror-keymap';
import { history, undo, redo } from 'prosemirror-history';
import { baseKeymap } from 'prosemirror-commands';

/**
 * Plugin to track editor changes and notify the state machine
 * This plugin emits events when the document changes
 */
export function changeTrackingPlugin(onChange: (hasContent: boolean) => void) {
  return new Plugin({
    key: new PluginKey('changeTracking'),
    state: {
      init(_, state) {
        const hasContent = state.doc.textContent.trim().length > 0;
        return hasContent;
      },
      apply(tr, value, oldState, newState) {
        if (!tr.docChanged) return value;

        const hasContent = newState.doc.textContent.trim().length > 0;
        if (hasContent !== value) {
          // Notify of content change
          setTimeout(() => onChange(hasContent), 0);
        }
        return hasContent;
      },
    },
  });
}

/**
 * Plugin to show a placeholder when the editor is empty
 */
export function placeholderPlugin(text: string) {
  return new Plugin({
    key: new PluginKey('placeholder'),
    props: {
      decorations(state) {
        const doc = state.doc;
        if (
          doc.childCount === 1 &&
          doc.firstChild?.isTextblock &&
          doc.firstChild.content.size === 0
        ) {
          const decoration = Decoration.widget(1, () => {
            const placeholder = document.createElement('span');
            placeholder.className = 'placeholder';
            placeholder.textContent = text;
            return placeholder;
          });
          return DecorationSet.create(doc, [decoration]);
        }
        return DecorationSet.empty;
      },
    },
  });
}

/**
 * Plugin to highlight AI-inserted content temporarily
 * Shows a subtle highlight that fades out after insertion
 */
export function aiInsertHighlightPlugin() {
  const pluginKey = new PluginKey('aiInsertHighlight');

  return new Plugin({
    key: pluginKey,
    state: {
      init() {
        return DecorationSet.empty;
      },
      apply(tr, set) {
        // Update decoration positions for document changes
        set = set.map(tr.mapping, tr.doc);

        // Check for AI insertion metadata
        const aiInsert = tr.getMeta(pluginKey);
        if (aiInsert) {
          const { from, to } = aiInsert;
          const decoration = Decoration.inline(from, to, {
            class: 'ai-inserted',
          });
          set = DecorationSet.create(tr.doc, [decoration]);

          // Remove highlight after 2 seconds
          setTimeout(() => {
            if (tr.state.view) {
              const removeTr = tr.state.view.state.tr;
              removeTr.setMeta(pluginKey, { clear: true });
              tr.state.view.dispatch(removeTr);
            }
          }, 2000);
        }

        // Clear decorations if requested
        if (tr.getMeta(pluginKey)?.clear) {
          set = DecorationSet.empty;
        }

        return set;
      },
    },
    props: {
      decorations(state) {
        return this.getState(state);
      },
    },
  });
}

/**
 * Keyboard shortcuts
 */
export function createKeymap() {
  return keymap({
    ...baseKeymap,
    'Mod-z': undo,
    'Mod-y': redo,
    'Mod-Shift-z': redo,
  });
}

/**
 * Create all editor plugins
 */
export function createPlugins(onChange: (hasContent: boolean) => void) {
  return [
    history(),
    changeTrackingPlugin(onChange),
    placeholderPlugin('Start writing...'),
    aiInsertHighlightPlugin(),
    createKeymap(),
  ];
}
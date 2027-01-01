import { Editor, Extension, InputRule, Node, PasteRule } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { afterEach, describe, expect, it } from 'vitest';
import { loadPresets } from './presetRuntime';
import { createMentionBridge } from './presets';

/**
 * The mention list and the field list close each other: each listens to the other's bridge. Those
 * listeners belong to one editor, so a destroyed or rebuilt editor leaves none behind. The Vue
 * suite's case.
 */

const editors: Editor[] = [];

afterEach(() => {
    editors.splice(0).forEach((editor) => editor.destroy());
});

/** A bridge whose live subscriptions are counted. */
function counted() {
    const bridge = createMentionBridge(() => undefined);
    let live = 0;
    const subscribe = bridge.subscribe.bind(bridge);
    bridge.subscribe = (listener) => {
        live += 1;
        const stop = subscribe(listener);
        return () => {
            live -= 1;
            stop();
        };
    };
    return { bridge, live: () => live };
}

describe('the list subscriptions of the presets', () => {
    it('are taken by an editor, and given back when it is destroyed or rebuilt', async () => {
        const mention = counted();
        const field = counted();
        const { extensions } = await loadPresets(
            {
                mentions: { items: () => async () => [] },
                mentionBridge: mention.bridge,
                tables: false,
                mergeFields: {
                    fields: () => [{ token: 'total', label: 'Total' }],
                    words: () => ({ name: '{label}', unknown: '{token}' }),
                    announce: () => undefined,
                    trigger: '{{',
                    bridge: field.bridge,
                },
            },
            { Extension, Node, InputRule, PasteRule },
        );
        // The library says an editor is created on the next task.
        const build = async () => {
            const editor = new Editor({ extensions: [StarterKit, ...extensions] });
            editors.push(editor);
            await new Promise((resolve) => setTimeout(resolve, 0));
            return editor;
        };
        expect(mention.live() + field.live()).toBe(0);

        const first = await build();
        expect([mention.live(), field.live()]).toEqual([1, 1]);
        first.destroy();
        expect([mention.live(), field.live()]).toEqual([0, 0]);

        // A rebuild over the same extensions listens once, never twice.
        await build();
        expect([mention.live(), field.live()]).toEqual([1, 1]);
    });

    // Fails if: each load makes a key of its own. Two loads run at once under StrictMode, and the
    // list then could not be closed when the editor ran with the one that came first.
    it('can be closed in an editor built from the first of two loads', async () => {
        const bridge = createMentionBridge(() => undefined, { answers: true });
        const people = async () => [{ id: 'ml', label: 'Mara Linden' }];
        const load = () =>
            loadPresets(
                {
                    mentions: { items: () => people },
                    mentionBridge: bridge,
                    tables: false,
                },
                { Extension, Node, InputRule, PasteRule },
            );
        const [first] = await Promise.all([load(), load()]);
        const editor = new Editor({ extensions: [StarterKit, ...first.extensions] });
        editors.push(editor);
        await new Promise((resolve) => setTimeout(resolve, 20));
        editor.commands.insertContent('@');
        await new Promise((resolve) => setTimeout(resolve, 20));
        expect(bridge.state().open).toBe(true);
        bridge.dismiss();
        await new Promise((resolve) => setTimeout(resolve, 20));
        expect(bridge.state().open).toBe(false);
    });
});

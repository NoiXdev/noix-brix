import { mount, type VueWrapper } from '@vue/test-utils';
import type { Editor } from '@tiptap/vue-3';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import RichEditor from './RichEditor.vue';
import type { RichEditorMentionItem, RichEditorMentions } from './presets';

/**
 * The mentions' `items`, read live: a query asks the function the parent gives now, and an answer
 * of one given before is never drawn.
 */

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

/** jsdom lays nothing out, so a `Range` has no rectangles; the library asks for them. */
beforeEach(() => {
    const range = Range.prototype as Partial<Range>;
    if (typeof range.getClientRects === 'function') return;
    range.getClientRects = () => [] as unknown as DOMRectList;
    range.getBoundingClientRect = () => new DOMRect();
    return () => {
        delete range.getClientRects;
        delete range.getBoundingClientRect;
    };
});

const settle = () => new Promise((resolve) => setTimeout(resolve, 15));

type Items = RichEditorMentions['items'];

async function mountEditor(first: Items) {
    const wrapper = mount(RichEditor, {
        props: { modelValue: '', mentions: { items: first } },
        attachTo: document.body,
    });
    mounted.push(wrapper);
    const editor = () => (wrapper.vm as unknown as { editor: Editor | undefined }).editor;
    for (let tries = 0; tries < 200 && editor() === undefined; tries += 1) await settle();
    return {
        /** Gives another function, as a parent's render does. */
        give: (items: Items) => wrapper.setProps({ mentions: { items } }),
        type: async (text: string) => {
            editor()!.chain().focus('end').insertContent(text).run();
            await settle();
        },
    };
}

const people = (...labels: string[]): RichEditorMentionItem[] =>
    labels.map((label) => ({ id: label.toLowerCase(), label }));
const rows = () =>
    [...document.body.querySelectorAll('[role="option"]')].map(
        (row) => row.querySelector('.truncate')?.textContent,
    );

/** An answer the test gives by hand. */
function deferred() {
    let resolve!: (value: readonly RichEditorMentionItem[]) => void;
    let reject!: (reason: unknown) => void;
    const promise = new Promise<readonly RichEditorMentionItem[]>((yes, no) => {
        resolve = yes;
        reject = no;
    });
    return { promise, resolve, reject };
}

describe('RichEditor mentions, items read live', () => {
    it('asks the function given now', async () => {
        const { type, give } = await mountEditor(async () => people('Mara'));
        await give(async () => people('Tilda'));
        await type('@');
        expect(rows()).toEqual(['Tilda']);
    });

    it('drops an answer of the older function and draws the new one’s', async () => {
        const older = deferred();
        const { type, give } = await mountEditor(() => older.promise);
        await type('@t');
        const newer = vi.fn<Items>(async () => people('Tilda'));
        await give(newer);
        expect(newer).not.toHaveBeenCalled();
        older.resolve(people('Mara'));
        await settle();
        expect(newer.mock.calls.map(([query]) => query)).toEqual(['t']);
        expect(rows()).toEqual(['Tilda']);
    });

    it('asks the new function when the older one rejects after the switch', async () => {
        const older = deferred();
        const { type, give } = await mountEditor(() => older.promise);
        await type('@t');
        await give(async () => people('Tilda'));
        older.reject(new Error('gone'));
        await settle();
        expect(rows()).toEqual(['Tilda']);
    });

    it('stops asking a function that changes each time it is asked', async () => {
        const asked = vi.fn();
        const { type, give } = await mountEditor(async () => people('Mara'));
        const next = (): Items => async () => {
            asked();
            await give(next());
            return people('Marek');
        };
        await give(next());
        await type('@m');
        await settle();
        expect(asked).toHaveBeenCalledTimes(3);
        expect(rows()).toEqual(['Marek']);
    });
});

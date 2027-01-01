import { act, cleanup, render } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import type { RichEditorExposed } from './index';
import { RichEditor } from './RichEditor';
import type { RichEditorMentionItem, RichEditorMentions } from './presets';

/**
 * The mentions' `items`, read live: a query asks the function the parent gives now, and an answer
 * of one given before is never drawn. The Vue suite's cases.
 */

installDomShims();
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

afterEach(() => {
    cleanup();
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

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 15)));

type Items = RichEditorMentions['items'];

async function mountEditor(first: Items) {
    const handle: { current: RichEditorExposed | null } = { current: null };
    const draw = (items: Items) => <RichEditor ref={handle} defaultValue="" mentions={{ items }} />;
    const view = render(draw(first));
    for (let tries = 0; tries < 200 && handle.current?.editor == null; tries += 1) await settle();
    return {
        /** Gives another function, as a parent's render does. */
        give: async (items: Items) => act(async () => view.rerender(draw(items))),
        type: async (text: string) => {
            act(() => void handle.current!.editor!.chain().focus('end').insertContent(text).run());
            await settle();
        },
        key: async (key: string) => {
            const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
            act(() => void handle.current!.editor!.view.dom.dispatchEvent(event));
            await settle();
        },
        close: async () => act(async () => handle.current!.closeSuggestions()),
        text: () => handle.current!.editor!.getText(),
        html: () => handle.current!.editor!.getHTML(),
    };
}

const people = (...labels: string[]): RichEditorMentionItem[] =>
    labels.map((label) => ({ id: label.toLowerCase(), label }));
const panel = () => document.querySelector('[data-slot="rich-editor-mention-list"]');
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
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const asked = vi.fn();
        const handle: { current: RichEditorExposed | null } = { current: null };
        function Host() {
            const [, setAsks] = useState(0);
            // Written anew on every render, and every ask renders the parent again.
            const items: Items = async () => {
                asked();
                setAsks((asks) => asks + 1);
                await new Promise((resolve) => setTimeout(resolve, 10));
                return people('Marek');
            };
            return <RichEditor ref={handle} defaultValue="" mentions={{ items }} />;
        }
        render(<Host />);
        for (let tries = 0; tries < 200 && handle.current?.editor == null; tries += 1) {
            await settle();
        }
        // Outside `act`, which would hold the parent's renders back until the last answer.
        const environment = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
        environment.IS_REACT_ACT_ENVIRONMENT = false;
        try {
            handle.current!.editor!.chain().focus('end').insertContent('@m').run();
            await new Promise((resolve) => setTimeout(resolve, 200));
        } finally {
            environment.IS_REACT_ACT_ENVIRONMENT = true;
        }
        expect(asked).toHaveBeenCalledTimes(3);
        expect(rows()).toEqual([]);
        expect(warn.mock.calls[0]?.[0]).toContain('mentions.items');
        warn.mockRestore();
    });

    it('closes an open list when the function changes, and keeps what was typed', async () => {
        const box = await mountEditor(async () => people('Mara'));
        await box.type('@m');
        expect(rows()).toEqual(['Mara']);
        await box.give(async () => people('Tilda'));
        await settle();
        expect(rows()).toEqual([]);
        await box.key('Enter');
        expect(box.text()).toContain('@m');
        expect(box.html()).not.toContain('data-type="mention"');
        // The next mention asks the new function.
        await box.type(' @');
        expect(rows()).toEqual(['Tilda']);
    });

    it('closes “No one found” of the older function too', async () => {
        const box = await mountEditor(async () => []);
        await box.type('@zz');
        expect(panel()).not.toBeNull();
        await box.give(async () => people('Tilda'));
        await settle();
        expect(panel()).toBeNull();
    });

    it('leaves the list open when the same function is given again', async () => {
        const items: Items = async () => people('Mara');
        const box = await mountEditor(items);
        await box.type('@m');
        await box.give(items);
        await settle();
        expect(rows()).toEqual(['Mara']);
    });

    it('keeps older rows from being chosen while the new function is asked', async () => {
        const slow = deferred();
        const items = vi.fn<Items>().mockResolvedValueOnce(people('Mara'));
        items.mockReturnValueOnce(slow.promise);
        const box = await mountEditor(items);
        await box.type('@m');
        await box.type('a');
        await box.give(async () => people('Tilda'));
        await box.key('Enter');
        expect(box.html()).not.toContain('data-type="mention"');
        slow.resolve(people('Mara'));
        await settle();
        expect(rows()).toEqual(['Tilda']);
    });

    it('drops the last answer of a function that is no longer given', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const answers = [deferred(), deferred(), deferred()];
        const box = await mountEditor(() => answers[0]!.promise);
        await box.type('@m');
        for (const [index, answer] of answers.entries()) {
            const next = answers[index + 1];
            await box.give(next === undefined ? async () => [] : () => next.promise);
            answer.resolve(people('Mara'));
            await settle();
        }
        expect(rows()).toEqual([]);
        expect(panel()).toBeNull();
        expect(warn).toHaveBeenCalledTimes(1);
        warn.mockRestore();
    });

    it('closes the list from outside, a query still waiting included', async () => {
        const slow = deferred();
        const items = vi.fn<Items>().mockResolvedValueOnce(people('Mara'));
        items.mockReturnValueOnce(slow.promise);
        const box = await mountEditor(items);
        await box.close();
        await box.type('@m');
        expect(rows()).toEqual(['Mara']);
        await box.close();
        expect(rows()).toEqual([]);
        expect(box.text()).toBe('@m');

        await box.type(' @t');
        await box.close();
        slow.resolve(people('Tilda'));
        await settle();
        expect(rows()).toEqual([]);
    });
});

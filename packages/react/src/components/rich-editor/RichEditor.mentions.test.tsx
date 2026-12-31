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
        expect(rows()).toEqual(['Marek']);
    });
});

import type { Editor } from '@tiptap/vue-3';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { RichEditorMentions } from './presets';
import type { RichEditorProps } from './props';
import RichEditor from './RichEditor.vue';

/**
 * What the mention list says while it has no row: that a query takes its time, and that one found
 * no one. Nothing can be chosen then, so the keys are the text's.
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

type Items = RichEditorMentions['items'];
const MARA = [{ id: 'ml', label: 'Mara Linden' }];

/** Answers handed out by hand, one per query asked. */
function pending() {
    const asked: { query: string; answer: (rows: typeof MARA) => void; fail: () => void }[] = [];
    const items: Items = (query) =>
        new Promise((resolve, reject) => {
            asked.push({ query, answer: resolve, fail: () => reject(new Error('offline')) });
        });
    return { asked, items };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 15));

async function at(props: Partial<RichEditorProps>) {
    const wrapper = mount(RichEditor, {
        props: { modelValue: '', ...props } as never,
        attachTo: document.body,
    });
    mounted.push(wrapper);
    const root = wrapper.element as HTMLElement;
    const area = () => root.querySelector<HTMLElement>('.ProseMirror')!;
    for (let tries = 0; tries < 200 && area() === null; tries += 1) await settle();
    await settle();
    const editor = () => (area() as HTMLElement & { editor: Editor }).editor;
    const run = async (edit: () => unknown) => {
        await edit();
        await flushPromises();
        await settle();
    };
    const said: string[] = [];
    const region = root.querySelector('[role="status"]')!;
    new MutationObserver(() => {
        if (region.textContent) said.push(region.textContent);
    }).observe(region, { childList: true, characterData: true, subtree: true });
    const box = {
        editor,
        run,
        wait: (ms: number) => run(() => new Promise((resolve) => setTimeout(resolve, ms))),
        type: (text: string) =>
            run(() => editor().view.dispatch(editor().state.tr.insertText(text))),
        key: async (name: string, init: KeyboardEventInit = {}) => {
            const event = new KeyboardEvent('keydown', {
                key: name,
                bubbles: true,
                cancelable: true,
                ...init,
            });
            await run(() => area().dispatchEvent(event));
            return event;
        },
        panel: () => document.querySelector<HTMLElement>('[data-slot="rich-editor-mention-list"]'),
        combobox: () =>
            ['aria-expanded', 'aria-controls', 'aria-activedescendant'].map((name) =>
                area().getAttribute(name),
            ),
        said,
    };
    return {
        ...box,
        escapes: () => wrapper.emitted('escape')?.length ?? 0,
        sends: () => wrapper.emitted('submit')?.length ?? 0,
        gone: () => run(() => wrapper.unmount()),
    };
}

const NO_POPUP = ['false', null, null];

describe('RichEditor, a mention query without a row', () => {
    it('says that it is loading only once the query takes long, and then draws the rows', async () => {
        const { asked, items } = pending();
        const box = await at({ mentions: { items } });
        await box.type('@ma');
        await box.wait(120);
        expect(box.panel()).toBeNull();
        await box.wait(200);
        const line = box.panel()?.firstElementChild;
        expect(box.panel()?.textContent?.trim()).toBe('Loading…');
        expect(line?.className).toBe('px-2 py-1.5 text-xs text-muted-foreground');
        expect(document.querySelector('[role="listbox"]')).toBeNull();
        expect(box.combobox()).toEqual(NO_POPUP);
        expect(box.said).toEqual(['Loading…']);

        const panel = box.panel();
        await box.run(() => asked[0]!.answer(MARA));
        expect(box.panel()).toBe(panel);
        expect(document.querySelectorAll('[role="option"]')).toHaveLength(1);
        expect(box.combobox()[0]).toBe('true');
        expect(box.said).toEqual(['Loading…', 'Suggestions: 1']);
    });

    it('never says so for a quick answer, a query left, or an editor gone', async () => {
        const { asked, items } = pending();
        const box = await at({ mentions: { items } });
        await box.type('@ma');
        await box.run(() => asked[0]!.answer(MARA));
        await box.wait(300);
        expect(box.said).toEqual(['Suggestions: 1']);
        await box.type(' @jo');
        await box.type(' ');
        await box.wait(300);
        expect(box.panel()).toBeNull();
        await box.type('@jo');
        await box.gone();
        await new Promise((resolve) => setTimeout(resolve, 300));
        expect(box.panel()).toBeNull();
        expect(box.said).toEqual(['Suggestions: 1']);
    });

    it('says once that no one was found, until a space', async () => {
        const box = await at({ mentions: { items: async () => [] } });
        await box.type('@zz');
        expect(box.panel()?.textContent?.trim()).toBe('No one found');
        expect(box.combobox()).toEqual(NO_POPUP);
        await box.type('z');
        expect(box.panel()?.textContent?.trim()).toBe('No one found');
        expect(box.said).toEqual(['No one found']);
        await box.type(' ');
        expect(box.panel()).toBeNull();
        expect(box.editor().getText().trim()).toBe('@zzz');
    });

    it('draws nothing for an empty answer to the bare trigger', async () => {
        const box = await at({ mentions: { items: async () => [] } });
        await box.type('@');
        expect(box.panel()).toBeNull();
        expect(box.said).toEqual([]);
    });

    it('shuts over a query that fails, and says nothing was found of none', async () => {
        const { asked, items } = pending();
        const box = await at({ mentions: { items } });
        await box.type('@ma');
        await box.wait(300);
        expect(box.panel()).not.toBeNull();
        await box.run(() => asked[0]!.fail());
        expect(box.panel()).toBeNull();
        await box.wait(300);
        expect(box.panel()).toBeNull();
        expect(box.said).toEqual(['Loading…']);
        // The next character asks again, and its empty answer is one.
        await box.type('r');
        await box.run(() => asked[1]!.answer([]));
        expect(box.panel()?.textContent?.trim()).toBe('No one found');
    });

    it('keeps older rows, busy, while a newer query runs long', async () => {
        const { asked, items } = pending();
        const box = await at({ mentions: { items } });
        await box.type('@m');
        await box.run(() => asked[0]!.answer(MARA));
        await box.type('a');
        await box.wait(300);
        expect(document.querySelector('[role="listbox"]')?.getAttribute('aria-busy')).toBe('true');
        expect(document.querySelectorAll('[role="option"]')).toHaveLength(1);
        await box.run(() => asked[1]!.answer([]));
        expect(box.panel()?.textContent?.trim()).toBe('No one found');
    });

    it('leaves Enter and the arrows to the text', async () => {
        const box = await at({ mentions: { items: async () => [] } });
        await box.type('@zz');
        expect((await box.key('ArrowDown')).defaultPrevented).toBe(false);
        await box.key('Enter');
        expect(box.editor().getHTML()).toBe('<p>@zz</p><p></p>');
        expect(box.panel()).toBeNull();
    });

    it('takes Escape, once, and then reports the next one', async () => {
        const box = await at({ mentions: { items: async () => [] } });
        await box.type('@zz');
        expect((await box.key('Escape')).defaultPrevented).toBe(true);
        expect(box.panel()).toBeNull();
        expect(box.escapes()).toBe(0);
        await box.key('Escape');
        expect(box.escapes()).toBe(1);
        expect(box.editor().getText()).toBe('@zz');
    });

    it('leaves the send keys to the caller, which rows keep', async () => {
        const { asked, items } = pending();
        const box = await at({ submitKey: 'enter', mentions: { items } });
        await box.type('@ma');
        await box.run(() => asked[0]!.answer(MARA));
        await box.key('Enter', { ctrlKey: true });
        expect(box.sends()).toBe(0);
        await box.type(' @zz');
        await box.run(() => asked.at(-1)!.answer([]));
        expect(box.panel()?.textContent?.trim()).toBe('No one found');
        await box.key('Enter', { ctrlKey: true });
        await box.key('Enter');
        expect(box.sends()).toBe(2);
    });

    it('keeps the focus in the text when the line is pressed', async () => {
        const box = await at({ mentions: { items: async () => [] } });
        await box.type('@zz');
        const press = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
        await box.run(() => box.panel()!.firstElementChild!.dispatchEvent(press));
        expect(press.defaultPrevented).toBe(true);
        expect(box.panel()).not.toBeNull();
    });

    it('shuts as Tab leaves the text', async () => {
        const box = await at({ mentions: { items: async () => [] } });
        await box.type('@zz');
        expect((await box.key('Tab')).defaultPrevented).toBe(false);
        expect(box.panel()).toBeNull();
    });

    it('never opens over the merge fields’ list from a query left waiting', async () => {
        const box = await at({
            mentions: { items: () => new Promise(() => {}) },
            mergeFields: { fields: [{ token: 'total', label: 'Total' }] },
        });
        for (const text of ['@ma', '{{to']) await box.type(text);
        await box.wait(300);
        expect(document.querySelector('[role="option"]')?.textContent).toContain('Total');
        expect(box.panel()?.textContent).not.toContain('Loading…');
    });

    it('leaves the merge fields’ list shut without a match', async () => {
        const box = await at({ mergeFields: { fields: [{ token: 'total', label: 'Total' }] } });
        await box.type('{{to');
        expect(document.querySelectorAll('[role="option"]')).toHaveLength(1);
        await box.type('zz');
        await box.wait(300);
        expect(box.panel()).toBeNull();
    });
});

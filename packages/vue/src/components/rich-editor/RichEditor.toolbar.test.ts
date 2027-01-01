import type { RichEditorFeature } from '@noix-dev/brix-core';
import { mount, type VueWrapper } from '@vue/test-utils';
import { beforeEach, afterEach, describe, expect, it } from 'vitest';
import { h } from 'vue';
import { RichEditor, type RichEditorExposed } from './index';

// The toolbar as one tab stop, and its tools' names (issue #357). The React package's suite holds the same cases.

const mounted: VueWrapper[] = [];
afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.replaceChildren();
});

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

globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
};

const GLYPH = () => h('svg');

type Options = { signOff?: boolean; every?: boolean; value?: string };
const EVERY: RichEditorFeature[] = [
    ...(['bold', 'italic', 'underline', 'strike', 'code', 'bulletList', 'orderedList'] as const),
    ...(['heading1', 'heading2', 'heading3', 'heading4', 'heading5', 'heading6'] as const),
    ...(['blockquote', 'codeBlock', 'link', 'clearFormatting'] as const),
];
const pause = () => new Promise((resolve) => setTimeout(resolve, 20));

/** The editor's props: two tools, both menus and two actions, or every tool and nothing else. */
const given = ({ signOff = false, every = false }: Options) =>
    every
        ? { features: EVERY }
        : {
              features: ['bold', 'link'] as RichEditorFeature[],
              preserve: ['codeBlock'] as RichEditorFeature[],
              tables: true,
              mergeFields: { fields: [{ token: 'bike', label: 'Bike' }], trigger: false as const },
              toolbarActions: [
                  { key: 'sign', label: 'Sign', icon: GLYPH, run() {}, isDisabled: () => signOff },
                  { key: 'more', label: 'More', icon: GLYPH, items: [] },
              ],
          };

const step = async (run: () => unknown) => {
    run();
    await pause();
};
const editor = () => (mounted[0]?.vm as unknown as RichEditorExposed | undefined)?.editor;

async function draw(options: Options = {}) {
    mounted.push(
        mount(RichEditor, {
            props: { modelValue: options.value ?? '<p>Hi</p>', ...given(options) },
            attachTo: document.body,
        }),
    );
    for (let i = 0; i < 40 && (!editor() || tools().some(waiting)); i += 1) await step(() => {});
}

const bar = () => document.querySelector('[role="toolbar"]')!;
const tools = () => [...bar().querySelectorAll('button')];
/** A menu whose module has not arrived, or the editor behind it. */
const waiting = (button: HTMLButtonElement) =>
    button.disabled && button.getAttribute('aria-label') !== 'Sign';
const names = (of: HTMLElement[]) => of.map((button) => button.getAttribute('aria-label'));
const active = () => document.activeElement?.getAttribute('aria-label');
const tip = () => document.querySelector('[role="tooltip"]');
const press = (key: string) =>
    step(() =>
        document.activeElement!.dispatchEvent(
            new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
        ),
    );

describe('RichEditor, its toolbar', () => {
    it('is one tab stop over its own tools, the menus and the actions', async () => {
        await draw();
        expect(names(tools())).toEqual(['Bold', 'Link', 'Table', 'Insert field', 'Sign', 'More']);
        expect(names(tools().filter((button) => button.tabIndex === 0))).toEqual(['Bold']);

        await step(() => tools()[0]!.focus());
        for (const name of ['Link', 'Table', 'Insert field', 'Sign', 'More', 'Bold']) {
            await press('ArrowRight');
            expect(active()).toBe(name);
        }
        await press('End');
        expect(active()).toBe('More');
        expect(names(tools().filter((button) => button.tabIndex === 0))).toEqual(['More']);
    });

    it('passes over an action that is disabled', async () => {
        await draw({ signOff: true });
        await step(() => tools()[3]!.focus());
        await press('ArrowRight');
        expect(active()).toBe('More');
    });

    it('shows a tool’s name and keys on focus, and says the name once', async () => {
        await draw();
        await step(() => tools()[0]!.focus());
        expect(document.querySelector('[data-slot="keycap"]')?.textContent).toBe('Ctrl+B');
        expect(tip()?.textContent).toContain('Bold');
        expect(tools()[0]!.getAttribute('aria-keyshortcuts')).toBe('Control+B');
        expect(tools()[0]!.hasAttribute('aria-describedby')).toBe(false);

        await press('ArrowRight');
        await press('ArrowRight');
        expect(tip()?.textContent).toContain('Table');
        expect(document.querySelector('[data-slot="keycap"]')).toBeNull();
    });

    it('names only shortcuts the running editor answers', async () => {
        await draw({ every: true });
        const view = editor()!.view;
        const told = tools().filter((button) => button.hasAttribute('aria-keyshortcuts'));
        expect(told).toHaveLength(15);
        for (const button of told) {
            const keys = button.getAttribute('aria-keyshortcuts')!.split('+');
            const key = keys.at(-1)!;
            await step(() =>
                editor()!
                    .chain()
                    .setContent('<p>Hi</p>')
                    .setTextSelection({ from: 1, to: 3 })
                    .run(),
            );
            const event = new KeyboardEvent('keydown', {
                key: key.toLowerCase(),
                keyCode: key.charCodeAt(0),
                ctrlKey: true,
                altKey: keys.includes('Alt'),
                shiftKey: keys.includes('Shift'),
            });
            await step(() => view.someProp('handleKeyDown', (handle) => handle(view, event)));
            expect(button.getAttribute('aria-pressed'), keys.join('+')).toBe('true');
        }
    });

    it('keeps the link button reachable where no link goes, and says why', async () => {
        await draw({ value: '<pre><code>Rim tape</code></pre>' });
        await step(() => editor()!.commands.setTextSelection({ from: 2, to: 6 }));
        await step(() => tools()[0]!.focus());
        await press('ArrowRight');
        expect(active()).toBe('Link');
        expect(tip()?.textContent).toContain('Links cannot be added here.');
    });
});

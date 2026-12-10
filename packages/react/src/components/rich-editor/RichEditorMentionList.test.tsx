import type { Editor } from '@tiptap/core';
import { act, cleanup, render } from '@testing-library/react';
import { StrictMode, useState } from 'react';
import { Dialog } from '../dialog';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { RichEditor } from './RichEditor';
import { RichEditorMentionList } from './RichEditorMentionList';
import { keepInViewport } from './presetRuntime';
import type { RichEditorMentionItem } from './presets';

/**
 * The mention preset, through the editor that draws it: the list is `RichEditorMentionList`, and
 * the typing, the keys and the atom are the editor's. The Vue suite's cases; the real libraries.
 */

installDomShims();
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

interface Handle {
    readonly editor: Editor | null;
}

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

afterEach(() => {
    vi.restoreAllMocks();
    cleanup();
    document.body.innerHTML = '';
});

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 15)));

const PEOPLE: readonly RichEditorMentionItem[] = [
    { id: 'jb', label: 'Jonas Brandt', secondary: 'Wheels' },
    { id: 'ml', label: 'Mara Linden', secondary: 'Wheels and brakes' },
    { id: 'mv', label: 'Marek Vogel' },
];

type Items = (
    query: string,
    context: { signal: AbortSignal },
) => Promise<readonly RichEditorMentionItem[]>;

async function mountEditor(items: Items, trigger?: string, strict = false) {
    const handle: { current: Handle | null } = { current: null };
    const editor = (
        <RichEditor
            ref={handle as never}
            defaultValue="<p></p>"
            mentions={{ items, ...(trigger ? { trigger } : {}) }}
        />
    );
    const view = render(strict ? <StrictMode>{editor}</StrictMode> : editor);
    for (let tries = 0; tries < 40 && handle.current?.editor == null; tries += 1) {
        await settle();
    }
    return { ...view, editor: handle.current!.editor! };
}

async function type(editor: Editor, text: string) {
    await act(async () => {
        editor.commands.focus('end');
        editor.commands.insertContent(text);
    });
    await settle();
}

async function key(editor: Editor, name: string) {
    await act(async () => {
        editor.view.dom.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true }));
    });
    await settle();
}

const list = () => document.body.querySelector<HTMLElement>('[role="listbox"]');
const options = () => [...document.body.querySelectorAll<HTMLElement>('[role="option"]')];

describe('RichEditorMentionList', () => {
    it('is the component the editor draws the list with', () => {
        expect(RichEditorMentionList).toBeTruthy();
    });

    it('opens under the caret on the trigger, named, with the first option active', async () => {
        const items = vi.fn<Items>(async () => PEOPLE.slice(0, 1));
        const { editor } = await mountEditor(items);
        await type(editor, '@jo');

        expect(items).toHaveBeenLastCalledWith(
            'jo',
            expect.objectContaining({ signal: expect.any(AbortSignal) }),
        );
        expect(list()?.getAttribute('aria-label')).toBe('Suggestions');
        expect(editor.view.dom.getAttribute('aria-controls')).toBe(list()?.id);
        expect(editor.view.dom.getAttribute('aria-expanded')).toBe('true');
        expect(editor.view.dom.getAttribute('aria-activedescendant')).toBe(options()[0]?.id);
        expect(options()[0]?.getAttribute('aria-selected')).toBe('true');
        expect(
            document.body.querySelector('[data-slot="rich-editor-mention-list"]')?.textContent,
        ).toContain('↑ ↓ to choose · Enter to insert');
        expect(editor.view.dom.querySelector('.decoration-dotted')?.textContent).toBe('@jo');
    });

    it('inserts the active option as one atom on Enter', async () => {
        const { editor } = await mountEditor(async () => PEOPLE.slice(0, 1));
        await type(editor, '@jo');
        await key(editor, 'Enter');

        const html = editor.getHTML();
        expect(html).toContain(
            '<span data-type="mention" data-id="jb" data-label="Jonas Brandt">@Jonas Brandt</span>',
        );
        expect(html).not.toContain('data-mention-suggestion-char');
        expect(list()).toBeNull();
        expect(editor.view.dom.getAttribute('aria-expanded')).toBe('false');
        expect(editor.view.dom.getAttribute('aria-activedescendant')).toBeNull();
    });

    it('moves with the arrows and clamps at both ends, and Tab inserts', async () => {
        const { editor } = await mountEditor(async () => PEOPLE);
        await type(editor, '@ma');
        await key(editor, 'ArrowUp');
        expect(editor.view.dom.getAttribute('aria-activedescendant')).toBe(options()[0]?.id);
        await key(editor, 'ArrowDown');
        await key(editor, 'ArrowDown');
        await key(editor, 'ArrowDown');
        expect(editor.view.dom.getAttribute('aria-activedescendant')).toBe(options()[2]?.id);
        await key(editor, 'Tab');
        expect(editor.getHTML()).toContain('data-id="mv"');
    });

    it('closes on Escape and leaves the query as typed text', async () => {
        const { editor } = await mountEditor(async () => PEOPLE);
        await type(editor, '@jo');
        await key(editor, 'Escape');
        expect(list()).toBeNull();
        expect(editor.getHTML()).toBe('<p>@jo</p>');
    });

    it('closes when the query has no items', async () => {
        const { editor } = await mountEditor(async (query) => (query === 'j' ? PEOPLE : []));
        await type(editor, '@j');
        expect(list()).not.toBeNull();
        await type(editor, 'zz');
        expect(list()).toBeNull();
    });

    it('aborts the older request when a newer query is typed', async () => {
        const signals: AbortSignal[] = [];
        const { editor } = await mountEditor(async (_query, { signal }) => {
            signals.push(signal);
            return PEOPLE;
        });
        await type(editor, '@j');
        await type(editor, 'o');
        expect(signals.length).toBeGreaterThanOrEqual(2);
        expect(signals.at(-2)?.aborted).toBe(true);
        expect(signals.at(-1)?.aborted).toBe(false);
    });

    it('inserts and highlights by pointer, and keeps the focus in the text', async () => {
        const { editor } = await mountEditor(async () => PEOPLE);
        await type(editor, '@m');
        const second = options()[1]!;
        await act(async () => {
            second.dispatchEvent(new PointerEvent('pointermove', { bubbles: true }));
        });
        await settle();
        expect(editor.view.dom.getAttribute('aria-activedescendant')).toBe(options()[1]?.id);
        const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
        options()[1]!.dispatchEvent(down);
        expect(down.defaultPrevented).toBe(true);
        await act(async () => options()[1]!.click());
        await settle();
        expect(editor.getHTML()).toContain('data-id="ml"');
    });

    it('announces the count once when the list opens and when the count changes', async () => {
        const { editor, container } = await mountEditor(async (query) =>
            query.length > 1 ? PEOPLE.slice(0, 1) : PEOPLE,
        );
        const region = container.querySelector('[role="status"]')!;
        await type(editor, '@m');
        expect(region.textContent).toBe('3 suggestions');
        await type(editor, 'a');
        expect(region.textContent).toBe('1 suggestions');
    });

    it('takes another trigger', async () => {
        const { editor } = await mountEditor(async () => PEOPLE, '#');
        await type(editor, '#jo');
        await key(editor, 'Enter');
        expect(editor.getHTML()).toContain('>#Jonas Brandt</span>');
    });

    it('draws the atom in the info tone', async () => {
        const { editor } = await mountEditor(async () => PEOPLE);
        expect(editor.view.dom.className).toContain('[&_[data-type=mention]]:bg-primary/10');
        expect(editor.view.dom.className).toContain('[&_[data-type=mention]]:text-primary-on-wash');
    });

    it('removes the atom whole with Backspace', async () => {
        const { editor } = await mountEditor(async () => PEOPLE);
        await type(editor, '@jo');
        await key(editor, 'Enter');
        await act(async () => {
            editor.commands.setTextSelection(2);
        });
        await key(editor, 'Backspace');
        expect(editor.getHTML()).not.toContain('mention');
        expect(editor.getText()).not.toContain('@');
    });

    it('works under StrictMode, with one editor and one list', async () => {
        const { editor } = await mountEditor(async () => PEOPLE, undefined, true);
        await type(editor, '@jo');
        expect(document.body.querySelectorAll('[role="listbox"]')).toHaveLength(1);
        await key(editor, 'Enter');
        expect(editor.getHTML()).toContain('data-id="jb"');
    });

    describe('its size and its place', () => {
        it('is 256px wide, placed without being hidden, and scrolls its rows', async () => {
            const { editor } = await mountEditor(async () => PEOPLE);
            await type(editor, '@m');
            const panel = document.body.querySelector<HTMLElement>(
                '[data-slot="rich-editor-mention-list"]',
            )!;
            // The plugin's own placing writes `width: max-content` and hides the panel until it
            // is measured; the list places itself and keeps its 256px.
            expect(panel.style.width).not.toBe('max-content');
            expect(panel.style.visibility).not.toBe('hidden');
            expect(panel.className.split(' ')).toEqual(expect.arrayContaining(['w-64', 'min-w-0']));
            expect(list()!.className.split(' ')).toEqual(
                expect.arrayContaining(['max-h-64', 'overflow-y-auto']),
            );
        });

        it('keeps the active row in view', async () => {
            const seen: string[] = [];
            const proto = Element.prototype as { scrollIntoView?: unknown };
            const before = proto.scrollIntoView;
            proto.scrollIntoView = function (this: Element) {
                seen.push(this.id);
            };
            try {
                const { editor } = await mountEditor(async () => PEOPLE);
                await type(editor, '@ma');
                await key(editor, 'ArrowDown');
                await key(editor, 'ArrowDown');
                expect(seen.at(-1)).toBe(options()[2]?.id);
            } finally {
                proto.scrollIntoView = before;
            }
        });
    });

    describe('a newer query', () => {
        type Answer = {
            promise: Promise<readonly RichEditorMentionItem[]>;
            resolve: (items: readonly RichEditorMentionItem[]) => void;
        };
        function answering() {
            const answers = new Map<string, Answer>();
            const items: Items = (query) => {
                let resolve!: Answer['resolve'];
                const promise = new Promise<readonly RichEditorMentionItem[]>((yes) => {
                    resolve = yes;
                });
                answers.set(query, { promise, resolve });
                return promise;
            };
            const answer = async (query: string, rows: readonly RichEditorMentionItem[]) => {
                await act(async () => answers.get(query)!.resolve(rows));
                await settle();
            };
            return { items, answer };
        }

        it('inserts nothing from the older answer while the newer one is awaited', async () => {
            const { items, answer } = answering();
            const { editor } = await mountEditor(items);
            await type(editor, '@j');
            await answer('j', PEOPLE);
            expect(options()).toHaveLength(3);
            await type(editor, 'o');
            // The rows are still the older query's, and the list says it is busy.
            expect(list()?.getAttribute('aria-busy')).toBe('true');
            await key(editor, 'Enter');
            act(() => options()[0]?.click());
            await settle();
            expect(editor.getHTML()).not.toContain('data-type="mention"');
            await answer('jo', PEOPLE.slice(0, 1));
            expect(list()?.hasAttribute('aria-busy')).toBe(false);
            await key(editor, 'Enter');
            expect(editor.getHTML()).toContain('data-id="jb"');
        });

        it('draws the newer answer when the older one arrives after it', async () => {
            const { items, answer } = answering();
            const { editor } = await mountEditor(items);
            await type(editor, '@m');
            await type(editor, 'v');
            await answer('mv', [PEOPLE[2]!]);
            await answer('m', PEOPLE);
            expect(options().map((row) => row.textContent?.trim())).toEqual(['MVMarek Vogel']);
        });

        it('draws the newer answer when the older one arrives first', async () => {
            const { items, answer } = answering();
            const { editor } = await mountEditor(items);
            await type(editor, '@m');
            await type(editor, 'v');
            await answer('m', PEOPLE);
            await answer('mv', [PEOPLE[2]!]);
            expect(options().map((row) => row.textContent?.trim())).toEqual(['MVMarek Vogel']);
        });
    });

    describe('inside a modal Dialog', () => {
        async function mountInDialog() {
            const asked: boolean[] = [];
            const handle: { current: Handle | null } = { current: null };
            function Host() {
                const [open, setOpen] = useState(true);
                return (
                    <Dialog
                        open={open}
                        onOpenChange={(next) => {
                            asked.push(next);
                            setOpen(next);
                        }}
                        title="Job 1042"
                    >
                        <RichEditor
                            ref={handle as never}
                            defaultValue="<p></p>"
                            mentions={{ items: async () => PEOPLE }}
                        />
                    </Dialog>
                );
            }
            render(<Host />);
            for (let tries = 0; tries < 40 && handle.current?.editor == null; tries += 1) {
                await settle();
            }
            return { asked, editor: handle.current!.editor! };
        }

        async function escapeOn(target: Element) {
            await act(async () => {
                target.dispatchEvent(
                    new KeyboardEvent('keydown', {
                        key: 'Escape',
                        bubbles: true,
                        cancelable: true,
                    }),
                );
            });
            await settle();
        }

        it('closes the list and keeps the dialog on one Escape, and closes it on the next', async () => {
            const { asked, editor } = await mountInDialog();
            await type(editor, '@jo');
            expect(list()).not.toBeNull();
            await escapeOn(editor.view.dom);
            expect(list()).toBeNull();
            expect(asked).toEqual([]);
            await escapeOn(editor.view.dom);
            expect(asked).toEqual([false]);
        });

        it('keeps the dialog while a held Escape repeats after the list has closed', async () => {
            const { asked, editor } = await mountInDialog();
            await type(editor, '@jo');
            await escapeOn(editor.view.dom);
            expect(list()).toBeNull();
            // The key auto-repeats while it is held.
            await act(async () => {
                editor.view.dom.dispatchEvent(
                    new KeyboardEvent('keydown', {
                        key: 'Escape',
                        repeat: true,
                        bubbles: true,
                        cancelable: true,
                    }),
                );
            });
            await settle();
            expect(asked).toEqual([]);
            // Let go, and the next press is the dialog's.
            await act(async () => {
                editor.view.dom.dispatchEvent(
                    new KeyboardEvent('keyup', { key: 'Escape', bubbles: true }),
                );
            });
            await escapeOn(editor.view.dom);
            expect(asked).toEqual([false]);
        });

        it('takes a press on a row, which inserts it and keeps the dialog', async () => {
            const { asked, editor } = await mountInDialog();
            await type(editor, '@m');
            const panel = document.body.querySelector<HTMLElement>(
                '[data-slot="rich-editor-mention-list"]',
            )!;
            // The modal dialog takes the pointer off the body; the list takes it back.
            expect(panel.classList.contains('pointer-events-auto')).toBe(true);
            const row = options()[1]!;
            await act(async () => {
                row.dispatchEvent(
                    new PointerEvent('pointerdown', { bubbles: true, cancelable: true }),
                );
                row.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }));
                row.click();
            });
            await settle();
            expect(editor.getHTML()).toContain('data-id="ml"');
            expect(asked).toEqual([]);
        });
    });
});

describe('where the list is placed', () => {
    it('is shifted back inside the viewport after the flip', async () => {
        const { editor } = await mountEditor(async () => PEOPLE);
        const mention = editor.extensionManager.extensions.find((made) => made.name === 'mention');
        const suggestion = (
            mention?.options as {
                suggestion: { flip?: boolean; floatingUi?: { middleware?: unknown[] } };
            }
        ).suggestion;
        expect(suggestion.flip).not.toBe(false);
        expect(suggestion.floatingUi?.middleware).toHaveLength(1);
    });

    it('clamps the panel to the viewport, 8px in from either edge', () => {
        const width = document.documentElement.clientWidth || 1024;
        Object.defineProperty(document.documentElement, 'clientWidth', {
            configurable: true,
            value: 1024,
        });
        try {
            const shift = keepInViewport();
            const at = (x: number) =>
                shift.fn({ x, y: 40, strategy: 'absolute', rects: { floating: { width: 256 } } });
            expect(at(900)).toEqual({ x: 1024 - 256 - 8, y: 40 });
            expect(at(-20)).toEqual({ x: 8, y: 40 });
            expect(at(300)).toEqual({ x: 300, y: 40 });
        } finally {
            Object.defineProperty(document.documentElement, 'clientWidth', {
                configurable: true,
                value: width,
            });
        }
    });
});

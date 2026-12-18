import type { Editor } from '@tiptap/core';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import type { RichEditorAction, RichEditorMenuAction } from './action';
import { RichEditor } from './RichEditor';

/**
 * A consumer's toolbar menu, through the editor that draws it. The Vue suite's cases; the module
 * is recorded as it is loaded, so a case can say whether an editor reached it at all.
 */

const { loaded } = vi.hoisted(() => ({ loaded: new Set<string>() }));
vi.mock('./RichEditorActionMenu', async (importOriginal) => {
    loaded.add('RichEditorActionMenu');
    return importOriginal();
});

installDomShims();
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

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

const glyph = <svg />;

function menuAction(overrides: Partial<RichEditorMenuAction> = {}): RichEditorMenuAction {
    return {
        key: 'snippets',
        label: 'Snippets',
        icon: glyph,
        items: [
            {
                key: 'hours',
                label: 'Opening hours paragraph',
                run: (editor) => editor.commands.insertContent('Open 9 to 6.'),
            },
            { key: 'warranty', label: 'Warranty note', hint: '12 months', run: () => undefined },
            {
                key: 'visit',
                label: 'Last visit summary',
                run: () => undefined,
                isDisabled: () => true,
            },
        ],
        ...overrides,
    };
}

type Props = Partial<Parameters<typeof RichEditor>[0]>;

async function mountEditor(props: Props = {}) {
    const handle: { current: { editor: Editor | null } | null } = { current: null };
    const draw = (more: Props) => (
        <RichEditor
            ref={handle as never}
            defaultValue="<p>Bench 3</p>"
            toolbarActions={[menuAction()]}
            {...props}
            {...more}
        />
    );
    const view = render(draw({}));
    for (let tries = 0; tries < 40 && handle.current?.editor == null; tries += 1) {
        await settle();
    }
    await settle();
    return {
        ...view,
        editor: handle.current!.editor!,
        redraw: (more: Props) => view.rerender(draw(more)),
    };
}

const trigger = () => document.body.querySelector<HTMLButtonElement>('[data-action="snippets"]');
const rows = () => [...document.body.querySelectorAll<HTMLElement>('[role="menuitem"]')];
const row = (label: string) => rows().find((item) => item.textContent?.startsWith(label));

async function openMenu() {
    fireEvent.pointerDown(trigger()!, { button: 0, ctrlKey: false, pointerType: 'mouse' });
    await settle();
}

describe('RichEditorActionMenu', () => {
    // First, because the module is recorded only the first time this file loads it.
    it('is not loaded by an editor without a menu action', async () => {
        const sign: RichEditorAction = { key: 'sign', label: 'Sign', icon: glyph, run: () => {} };
        const { redraw } = await mountEditor({ toolbarActions: [sign] });
        expect(loaded.has('RichEditorActionMenu')).toBe(false);
        redraw({ toolbarActions: [menuAction()] });
        await settle();
        await settle();
        expect(loaded.has('RichEditorActionMenu')).toBe(true);
    });

    it('is the component the toolbar draws a menu action with', async () => {
        expect((await import('./RichEditorActionMenu')).RichEditorActionMenu).toBeTruthy();
    });

    it('draws the action button’s look as a menu trigger, never pressed', async () => {
        await mountEditor();
        const button = trigger()!;
        expect(button.getAttribute('data-testid')).toBe('rich-editor-action');
        expect(button.getAttribute('aria-label')).toBe('Snippets');
        expect(button.getAttribute('aria-haspopup')).toBe('menu');
        expect(button.hasAttribute('aria-pressed')).toBe(false);
        expect(button.disabled).toBe(false);
    });

    it('is a disabled button of the same look until its module arrives', () => {
        render(<RichEditor defaultValue="<p></p>" toolbarActions={[menuAction()]} />);
        const button = trigger()!;
        expect(button.getAttribute('aria-haspopup')).toBe('menu');
        expect(button.getAttribute('aria-label')).toBe('Snippets');
        expect(button.disabled).toBe(true);
    });

    it('opens on the pointer down, not on a bare click', async () => {
        await mountEditor();
        await act(async () => {
            trigger()!.click();
        });
        await settle();
        expect(rows()).toHaveLength(0);
        await openMenu();
        expect(rows()).toHaveLength(3);
    });

    it('opens its rows, with a hint and a refused row', async () => {
        await mountEditor();
        await openMenu();
        expect(rows().map((item) => item.textContent?.trim())).toEqual([
            'Opening hours paragraph',
            'Warranty note12 months',
            'Last visit summary',
        ]);
        expect(row('Warranty note')?.lastElementChild?.textContent).toBe('12 months');
        expect(row('Last visit summary')?.hasAttribute('data-disabled')).toBe(true);
        expect(row('Opening hours paragraph')?.hasAttribute('data-disabled')).toBe(false);
    });

    it('calls the chosen row’s run with the editor and puts the focus back in the text', async () => {
        const run = vi.fn();
        const { editor } = await mountEditor({
            toolbarActions: [
                menuAction({ items: [{ key: 'hours', label: 'Opening hours paragraph', run }] }),
            ],
        });
        await openMenu();
        await act(async () => {
            row('Opening hours paragraph')!.click();
        });
        await settle();
        await settle();
        expect(run).toHaveBeenCalledTimes(1);
        expect(run).toHaveBeenCalledWith(editor);
        expect(rows()).toHaveLength(0);
        expect(document.activeElement).toBe(editor.view.dom);
    });

    it('leaves the focus where a row’s run moved it', async () => {
        const elsewhere = document.createElement('input');
        document.body.append(elsewhere);
        await mountEditor({
            toolbarActions: [
                menuAction({
                    items: [{ key: 'x', label: 'Elsewhere', run: () => elsewhere.focus() }],
                }),
            ],
        });
        await openMenu();
        await act(async () => {
            row('Elsewhere')!.click();
        });
        await settle();
        await settle();
        expect(document.activeElement).toBe(elsewhere);
    });

    it('is disabled while read-only and by the action’s isDisabled', async () => {
        await mountEditor({ readonly: true });
        expect(trigger()!.disabled).toBe(true);
        cleanup();

        await mountEditor({ toolbarActions: [menuAction({ isDisabled: () => true })] });
        expect(trigger()!.disabled).toBe(true);
    });

    it('leaves a button action as it was', async () => {
        const run = vi.fn();
        const button: RichEditorAction = { key: 'sign', label: 'Sign', icon: glyph, run };
        await mountEditor({ toolbarActions: [button, menuAction()] });
        const sign = document.body.querySelector<HTMLButtonElement>('[data-action="sign"]')!;
        expect(sign.hasAttribute('aria-haspopup')).toBe(false);
        await act(async () => {
            sign.click();
        });
        expect(run).toHaveBeenCalledTimes(1);
    });
});

import type { Editor } from '@tiptap/core';
import { act, cleanup, render } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import type { RichEditorAction } from './action';
import { RichEditor } from './RichEditor';

/**
 * The placeholder and the read-only state, the Vue suite's cases. The real library throughout. jsdom lays nothing out, so
 * the placeholder is read as the attributes and the rule that draws it, never as a painted line.
 */

installDomShims();
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Props = ComponentProps<typeof RichEditor>;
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

async function mountEditor(props: Props) {
    const handle: { current: Handle | null } = { current: null };
    const view = render(<RichEditor ref={handle as never} {...props} />);
    for (let tries = 0; tries < 40 && handle.current?.editor == null; tries += 1) {
        await settle();
    }
    await settle();
    return {
        ...view,
        editor: () => handle.current!.editor!,
        area: () => handle.current!.editor!.view.dom,
        rerender: async (next: Props) => {
            view.rerender(<RichEditor ref={handle as never} {...next} />);
            await settle();
        },
    };
}

const PLACEHOLDER_RULE = 'data-[empty]:before:content-[attr(data-placeholder)]';

describe('RichEditor placeholder', () => {
    it('sets nothing without one', async () => {
        const { area } = await mountEditor({ defaultValue: '' });
        expect(area().hasAttribute('data-placeholder')).toBe(false);
        expect(area().hasAttribute('data-empty')).toBe(false);
        expect(area().className).not.toContain(PLACEHOLDER_RULE);
    });

    it('names the placeholder and marks the empty document, with the rule that draws it', async () => {
        const { area } = await mountEditor({
            defaultValue: '',
            placeholder: 'Describe the repair',
        });
        expect(area().getAttribute('data-placeholder')).toBe('Describe the repair');
        expect(area().getAttribute('data-empty')).toBe('');
        expect(area().className).toContain(PLACEHOLDER_RULE);
        expect(area().className).toContain('data-[empty]:before:text-muted-foreground');
    });

    it('drops the empty mark while there is text, and takes it back when the text is gone', async () => {
        const { area, editor } = await mountEditor({
            defaultValue: '',
            placeholder: 'Describe the repair',
        });
        act(() => {
            editor().commands.insertContent('Spoke');
        });
        expect(area().hasAttribute('data-empty')).toBe(false);
        expect(area().getAttribute('data-placeholder')).toBe('Describe the repair');
        act(() => {
            editor().commands.clearContent();
        });
        expect(area().getAttribute('data-empty')).toBe('');
    });

    it('is not empty over a value with text', async () => {
        const { area } = await mountEditor({
            value: '<p>Rear wheel truing</p>',
            placeholder: 'Describe the repair',
        });
        expect(area().hasAttribute('data-empty')).toBe(false);
    });

    it('follows the prop live, and takes both attributes and the rule away with it', async () => {
        const { area, rerender } = await mountEditor({
            defaultValue: '',
            placeholder: 'Describe the repair',
        });
        await rerender({ defaultValue: '', placeholder: 'Add a note for the bench' });
        expect(area().getAttribute('data-placeholder')).toBe('Add a note for the bench');
        await rerender({ defaultValue: '' });
        expect(area().hasAttribute('data-placeholder')).toBe(false);
        expect(area().hasAttribute('data-empty')).toBe(false);
        expect(area().className).not.toContain(PLACEHOLDER_RULE);
        await rerender({ defaultValue: '', placeholder: 'Describe the repair' });
        expect(area().getAttribute('data-empty')).toBe('');
    });
});

describe('RichEditor readonly', () => {
    const action: RichEditorAction = {
        key: 'stamp',
        label: 'Stamp',
        icon: <svg />,
        run: (editor) => editor.commands.insertContent('stamp'),
    };

    it('is not editable, and disables every toolbar button', async () => {
        const { area, container } = await mountEditor({
            value: '<p>Rear wheel truing</p>',
            readonly: true,
            toolbarActions: [action],
        });
        expect(area().getAttribute('contenteditable')).toBe('false');
        const buttons = [
            ...container.querySelectorAll<HTMLButtonElement>(
                '[data-testid="rich-editor-toolbar"] button',
            ),
        ];
        expect(buttons.length).toBeGreaterThan(6);
        for (const button of buttons) {
            expect(button.disabled, button.getAttribute('data-testid') ?? '').toBe(true);
        }
        // The text stays where a reader can select and copy it.
        expect(area().textContent).toBe('Rear wheel truing');
    });

    it('reports nothing, whatever runs a command on it', async () => {
        const onValueChange = vi.fn();
        const { editor } = await mountEditor({
            value: '<p>Rear</p>',
            readonly: true,
            onValueChange,
        });
        act(() => {
            editor().commands.insertContent(' wheel');
        });
        expect(onValueChange).not.toHaveBeenCalled();
    });

    it('follows the prop live, both ways', async () => {
        const onValueChange = vi.fn();
        const { area, editor, rerender, container } = await mountEditor({
            defaultValue: '<p>Rear</p>',
            onValueChange,
        });
        const bold = () =>
            container.querySelector<HTMLButtonElement>('[data-testid="rich-editor-bold"]')!;
        expect(area().getAttribute('contenteditable')).toBe('true');
        await rerender({ defaultValue: '<p>Rear</p>', onValueChange, readonly: true });
        expect(area().getAttribute('contenteditable')).toBe('false');
        expect(bold().disabled).toBe(true);
        await rerender({ defaultValue: '<p>Rear</p>', onValueChange, readonly: false });
        expect(area().getAttribute('contenteditable')).toBe('true');
        expect(bold().disabled).toBe(false);
        act(() => {
            editor().commands.insertContent(' wheel');
        });
        expect(onValueChange).toHaveBeenCalledTimes(1);
    });

    it('disables the table menu while it is read-only', async () => {
        const { container, rerender } = await mountEditor({
            defaultValue: '<p>Rear</p>',
            tables: true,
        });
        const table = () =>
            container.querySelector<HTMLButtonElement>('[data-testid="rich-editor-table"]')!;
        expect(table().disabled).toBe(false);
        await rerender({ defaultValue: '<p>Rear</p>', tables: true, readonly: true });
        expect(table().disabled).toBe(true);
    });
});

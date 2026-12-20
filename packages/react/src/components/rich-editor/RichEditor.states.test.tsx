import type { Editor } from '@tiptap/core';
import { act, cleanup, render } from '@testing-library/react';
import { type ComponentProps, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { Dialog } from '../dialog';
import type { RichEditorAction } from './action';
import { RichEditor } from './RichEditor';
import type { RichEditorMentionItem } from './presets';

/**
 * The placeholder, the read-only state and the two keys the editor reports (Escape and
 * Ctrl/Cmd+Enter), the Vue suite's cases. The real library throughout. jsdom lays nothing out, so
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

function press(target: Element, init: KeyboardEventInit): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
    act(() => {
        target.dispatchEvent(event);
    });
    return event;
}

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

    it('keeps a key handler of its own across a live attribute change', async () => {
        const onSubmit = vi.fn();
        const { area, rerender } = await mountEditor({
            defaultValue: '',
            placeholder: 'Describe the repair',
            onSubmit,
        });
        await rerender({
            defaultValue: '',
            placeholder: 'Add a note',
            contentAttributes: { id: 'note' },
            onSubmit,
        });
        press(area(), { key: 'Enter', ctrlKey: true });
        expect(onSubmit).toHaveBeenCalledTimes(1);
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

    it('calls neither onEscape nor onSubmit while read-only', async () => {
        const onEscape = vi.fn();
        const onSubmit = vi.fn();
        const { area } = await mountEditor({
            value: '<p>Rear</p>',
            readonly: true,
            onEscape,
            onSubmit,
        });
        press(area(), { key: 'Enter', ctrlKey: true });
        press(area(), { key: 'Escape' });
        expect(onSubmit).not.toHaveBeenCalled();
        expect(onEscape).not.toHaveBeenCalled();
    });
});

describe('RichEditor submit', () => {
    it('calls onSubmit on Ctrl+Enter and on Cmd+Enter, and inserts nothing', async () => {
        const onSubmit = vi.fn();
        const onValueChange = vi.fn();
        const { area, editor } = await mountEditor({
            defaultValue: '<p>Rear wheel</p>',
            onSubmit,
            onValueChange,
        });
        act(() => {
            editor().commands.focus('end');
        });
        const ctrl = press(area(), { key: 'Enter', ctrlKey: true });
        const meta = press(area(), { key: 'Enter', metaKey: true });
        expect(onSubmit).toHaveBeenCalledTimes(2);
        expect(onSubmit).toHaveBeenCalledWith(ctrl);
        expect(ctrl.defaultPrevented).toBe(true);
        expect(meta.defaultPrevented).toBe(true);
        expect(editor().getHTML()).toBe('<p>Rear wheel</p>');
        expect(onValueChange).not.toHaveBeenCalled();
    });

    it('leaves a plain Enter to the editor', async () => {
        const onSubmit = vi.fn();
        const { area, editor } = await mountEditor({ defaultValue: '<p>Rear wheel</p>', onSubmit });
        act(() => {
            editor().commands.focus('end');
        });
        press(area(), { key: 'Enter' });
        expect(onSubmit).not.toHaveBeenCalled();
        expect(editor().getHTML()).toBe('<p>Rear wheel</p><p></p>');
    });

    it('does not call it while a composition is running', async () => {
        const onSubmit = vi.fn();
        const { area } = await mountEditor({ defaultValue: '<p>Rear wheel</p>', onSubmit });
        const event = press(area(), { key: 'Enter', ctrlKey: true, isComposing: true });
        expect(event.isComposing).toBe(true);
        expect(onSubmit).not.toHaveBeenCalled();
    });
});

describe('RichEditor submitKey', () => {
    it('sends on a plain Enter with enter, and inserts nothing', async () => {
        const onSubmit = vi.fn();
        const { area, editor } = await mountEditor({
            defaultValue: '<p>Rear wheel</p>',
            submitKey: 'enter',
            onSubmit,
        });
        act(() => {
            editor().commands.focus('end');
        });
        const event = press(area(), { key: 'Enter' });
        expect(onSubmit).toHaveBeenCalledTimes(1);
        expect(event.defaultPrevented).toBe(true);
        expect(editor().getHTML()).toBe('<p>Rear wheel</p>');
    });

    it('still sends on Ctrl+Enter and leaves Shift+Enter to the editor', async () => {
        const onSubmit = vi.fn();
        const { area, editor } = await mountEditor({
            defaultValue: '<p>Rear wheel</p>',
            submitKey: 'enter',
            onSubmit,
        });
        act(() => {
            editor().commands.focus('end');
        });
        press(area(), { key: 'Enter', ctrlKey: true });
        act(() => {
            press(area(), { key: 'Enter', shiftKey: true });
        });
        expect(onSubmit).toHaveBeenCalledTimes(1);
        expect(editor().getHTML()).toBe('<p>Rear wheel<br></p>');
    });

    it('does not send during a composition, by the flag or by key code 229', async () => {
        const onSubmit = vi.fn();
        const { area } = await mountEditor({
            defaultValue: '<p>Rear wheel</p>',
            submitKey: 'enter',
            onSubmit,
        });
        press(area(), { key: 'Enter', isComposing: true });
        press(area(), { key: 'Enter', keyCode: 229 });
        expect(onSubmit).not.toHaveBeenCalled();
    });

    it('lets the mention list take Enter while it is open', async () => {
        const onSubmit = vi.fn();
        const people: readonly RichEditorMentionItem[] = [{ id: 'jb', label: 'Jonas Brandt' }];
        const { area, editor } = await mountEditor({
            defaultValue: '<p></p>',
            submitKey: 'enter',
            onSubmit,
            mentions: { items: async () => people },
        });
        act(() => {
            editor().commands.focus('end');
            editor().commands.insertContent('@jo');
        });
        await settle();
        expect(document.body.querySelector('[role="listbox"]')).not.toBeNull();
        act(() => {
            press(area(), { key: 'Enter' });
        });
        await settle();
        expect(onSubmit).not.toHaveBeenCalled();
        expect(editor().getHTML()).toContain('data-type="mention"');
    });

    it('leaves Enter to a code block, which keeps a second line', async () => {
        const onSubmit = vi.fn();
        const { area, editor } = await mountEditor({
            defaultValue: '<pre><code>wheel</code></pre>',
            submitKey: 'enter',
            onSubmit,
        });
        act(() => {
            editor().commands.focus('end');
        });
        act(() => {
            press(area(), { key: 'Enter' });
        });
        expect(onSubmit).not.toHaveBeenCalled();
        expect(editor().getHTML()).toBe('<pre><code>wheel\n</code></pre><p></p>');
    });

    it('leaves a code block on a third Enter at its end, with submitKey enter', async () => {
        const onSubmit = vi.fn();
        const { area, editor } = await mountEditor({
            defaultValue: '<pre><code>wheel</code></pre>',
            submitKey: 'enter',
            onSubmit,
        });
        act(() => {
            editor().commands.focus('end');
        });
        for (let i = 0; i < 3; i += 1) {
            act(() => {
                press(area(), { key: 'Enter' });
            });
        }
        expect(onSubmit).not.toHaveBeenCalled();
        expect(editor().isActive('codeBlock')).toBe(false);
        expect(editor().getHTML()).toMatch(/^<pre><code>wheel<\/code><\/pre><p><\/p>/);
    });

    it('takes Shift+Enter in a code block as a second line, never leaving the block', async () => {
        const onSubmit = vi.fn();
        const { area, editor } = await mountEditor({
            defaultValue: '<pre><code>wheel</code></pre>',
            submitKey: 'enter',
            onSubmit,
        });
        act(() => {
            editor().commands.focus('end');
        });
        let shift: KeyboardEvent | undefined;
        act(() => {
            shift = press(area(), { key: 'Enter', shiftKey: true });
        });
        expect(shift?.defaultPrevented).toBe(true);
        expect(onSubmit).not.toHaveBeenCalled();
        expect(editor().isActive('codeBlock')).toBe(true);
        expect(editor().getHTML()).toMatch(/^<pre><code>wheel\n<\/code><\/pre>/);
    });

    it('leaves Shift+Enter in a code block to the editor without submitKey enter', async () => {
        const { area, editor } = await mountEditor({
            defaultValue: '<pre><code>wheel</code></pre>',
        });
        act(() => {
            editor().commands.focus('end');
        });
        act(() => {
            press(area(), { key: 'Enter', shiftKey: true });
        });
        // The library's hard break leaves the block, as it always has here.
        expect(editor().isActive('codeBlock')).toBe(false);
    });

    it('leaves Enter to a list, which adds an item, and sends once an empty item has left it', async () => {
        const onSubmit = vi.fn();
        const { area, editor } = await mountEditor({
            defaultValue: '<ul><li><p>Chain</p></li></ul>',
            submitKey: 'enter',
            onSubmit,
        });
        act(() => {
            editor().commands.focus('end');
        });
        act(() => {
            press(area(), { key: 'Enter' });
        });
        expect(onSubmit).not.toHaveBeenCalled();
        expect(editor().getHTML()).toBe('<ul><li><p>Chain</p></li><li><p></p></li></ul><p></p>');
        act(() => {
            press(area(), { key: 'Enter' });
        });
        expect(onSubmit).not.toHaveBeenCalled();
        expect(editor().getHTML()).toMatch(/^<ul><li><p>Chain<\/p><\/li><\/ul><p><\/p>/);
        act(() => {
            press(area(), { key: 'Enter' });
        });
        expect(onSubmit).toHaveBeenCalledTimes(1);
    });

    it('reads the key live', async () => {
        const onSubmit = vi.fn();
        const { area, rerender } = await mountEditor({
            defaultValue: '<p>Rear wheel</p>',
            onSubmit,
        });
        press(area(), { key: 'Enter' });
        expect(onSubmit).not.toHaveBeenCalled();
        await rerender({ defaultValue: '<p>Rear wheel</p>', onSubmit, submitKey: 'enter' });
        press(area(), { key: 'Enter' });
        expect(onSubmit).toHaveBeenCalledTimes(1);
    });
});

describe('RichEditor escape', () => {
    it('calls onEscape and does not cancel the key', async () => {
        const onEscape = vi.fn();
        const { area } = await mountEditor({ defaultValue: '<p>Rear wheel</p>', onEscape });
        const event = press(area(), { key: 'Escape' });
        expect(onEscape).toHaveBeenCalledTimes(1);
        expect(onEscape).toHaveBeenCalledWith(event);
        expect(event.defaultPrevented).toBe(false);
    });

    it('does not call it while the mention list is open, and does once it has closed', async () => {
        const onEscape = vi.fn();
        const people: readonly RichEditorMentionItem[] = [{ id: 'jb', label: 'Jonas Brandt' }];
        const { area, editor } = await mountEditor({
            defaultValue: '<p></p>',
            mentions: { items: async () => people },
            onEscape,
        });
        await act(async () => {
            editor().commands.focus('end');
            editor().commands.insertContent('@jo');
        });
        await settle();
        expect(document.body.querySelector('[role="listbox"]')).not.toBeNull();
        press(area(), { key: 'Escape' });
        await settle();
        expect(document.body.querySelector('[role="listbox"]')).toBeNull();
        expect(onEscape).not.toHaveBeenCalled();
        press(area(), { key: 'Escape' });
        expect(onEscape).toHaveBeenCalledTimes(1);
    });

    it('does not call it while its link dialog is open', async () => {
        const onEscape = vi.fn();
        const { area, editor, container } = await mountEditor({
            defaultValue: '<p>Rear wheel</p>',
            onEscape,
        });
        act(() => {
            editor().commands.selectAll();
        });
        act(() => {
            container.querySelector<HTMLButtonElement>('[data-testid="rich-editor-link"]')!.click();
        });
        await settle();
        expect(document.querySelector('[role="dialog"]')).not.toBeNull();
        press(area(), { key: 'Escape' });
        expect(onEscape).not.toHaveBeenCalled();
    });

    async function mountInDialog(persistent = false) {
        const order: string[] = [];
        const handle: { current: Handle | null } = { current: null };
        let isOpen = true;
        function Host() {
            const [open, setOpen] = useState(true);
            return (
                <Dialog
                    open={open}
                    persistent={persistent}
                    onOpenChange={(next) => {
                        order.push('dialog');
                        isOpen = next;
                        setOpen(next);
                    }}
                    title="Job 1042"
                >
                    <RichEditor
                        ref={handle as never}
                        defaultValue="<p>Rear wheel</p>"
                        onEscape={() => order.push('editor')}
                    />
                </Dialog>
            );
        }
        render(<Host />);
        for (let tries = 0; tries < 40 && handle.current?.editor == null; tries += 1) {
            await settle();
        }
        return { order, open: () => isOpen, area: handle.current!.editor!.view.dom };
    }

    /**
     * The React order differs from the Vue one, and this is where it is measured. The dialog hears
     * Escape first, from a capture-phase listener on the document, and cancels the key as it
     * closes; the editor reports only a key nobody cancelled, so `onEscape` is not called.
     */
    it('leaves Escape to a surrounding dialog, which hears it first, cancels it and closes', async () => {
        const { order, open, area } = await mountInDialog();
        const event = press(area, { key: 'Escape' });
        await settle();
        expect(event.defaultPrevented).toBe(true);
        expect(order).toEqual(['dialog']);
        expect(open()).toBe(false);
    });

    it('reports nothing inside a persistent dialog either, which cancels the key and stays', async () => {
        const { order, open, area } = await mountInDialog(true);
        const event = press(area, { key: 'Escape' });
        await settle();
        expect(event.defaultPrevented).toBe(true);
        expect(order).toEqual([]);
        expect(open()).toBe(true);
    });
});

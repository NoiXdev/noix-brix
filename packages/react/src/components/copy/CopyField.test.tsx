import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { groupText, selectElementText } from '@noix-dev/brix-core';
import { CopyField } from './CopyField';

installDomShims();

const VALUE = 'https://workshop.example.test/jobs/1042';
const KEY = 'wk_test_4f9a2c7e81b3d6a05e';

class Observer {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
}

/** The accessible name of `el`: `aria-labelledby`, else `aria-label`; hidden parts skipped. */
function nameOf(el: Element): string {
    const text = (node: Node): string => {
        if (node.nodeType === 3) return node.textContent ?? '';
        if (!(node instanceof Element) || node.getAttribute('aria-hidden') === 'true') return '';
        return [...node.childNodes].map(text).join('');
    };
    const ids = el.getAttribute('aria-labelledby');
    if (ids) {
        return ids
            .split(/\s+/)
            .map((id) => document.getElementById(id))
            .filter((node): node is HTMLElement => node !== null)
            .map((node) => [...node.childNodes].map(text).join(''))
            .join(' ')
            .trim();
    }
    return el.getAttribute('aria-label') ?? text(el).trim();
}

function stubClipboard() {
    const writeText = vi.fn(() => Promise.resolve());
    vi.stubGlobal('navigator', { clipboard: { writeText }, platform: 'Win32' });
    return writeText;
}
const refuse = (): void => void vi.stubGlobal('navigator', { platform: 'Win32' });

beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    vi.stubGlobal('ResizeObserver', Observer);
    vi.stubGlobal('IntersectionObserver', Observer);
});
afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.useRealTimers();
    document.body.innerHTML = '';
    window.getSelection()?.removeAllRanges();
});

const $ = <T extends Element = HTMLElement>(slot: string): T | null =>
    document.querySelector<T>(`[data-slot="${slot}"]`);
const copyButton = (): HTMLButtonElement => $<HTMLButtonElement>('copy-button')!;
const reveal = (): HTMLButtonElement => $<HTMLButtonElement>('copy-field-reveal')!;
const press = async (el: HTMLElement): Promise<void> => {
    await act(async () => {
        fireEvent.click(el);
        await vi.advanceTimersByTimeAsync(0);
    });
};

describe('CopyField', () => {
    it('shows the value read-only in monospace', () => {
        render(<CopyField value={VALUE} label="Copy job link" />);
        const value = $('copy-field-value')!;
        expect(value.tagName).toBe('CODE');
        expect(value.textContent).toBe(VALUE);
        for (const cls of ['font-mono', 'truncate', 'text-foreground', 'flex-1'])
            expect(value.classList.contains(cls)).toBe(true);
        expect($('copy-field-box')!.className).toContain('bg-muted/40');
        expect($('copy-field-box')!.className).toContain('border-border');
        expect(document.querySelector('input')).toBeNull();
        expect(nameOf(copyButton())).toBe('Copy job link');
        expect(copyButton().classList.contains('text-muted-foreground')).toBe(true);
        expect(copyButton().getAttribute('data-size')).toBe('icon-sm');
    });

    it('copies the value and calls onCopied', async () => {
        const writeText = stubClipboard();
        const onCopied = vi.fn();
        render(<CopyField value={VALUE} onCopied={onCopied} />);
        await press(copyButton());
        expect(writeText).toHaveBeenCalledWith(VALUE);
        expect(onCopied).toHaveBeenCalledWith(VALUE);
        expect($('copy-hint')).toBeNull();
    });

    it('selects its text and shows the shortcut hint when copying fails', async () => {
        refuse();
        const onCopyFailed = vi.fn();
        render(<CopyField value={VALUE} onCopyFailed={onCopyFailed} />);
        await press(copyButton());
        expect(window.getSelection()?.toString()).toBe(VALUE);
        const hint = $('copy-hint')!;
        expect(hint.textContent).toBe('Press Ctrl+C to copy.');
        expect(hint.querySelectorAll('kbd')).toHaveLength(2);
        expect(onCopyFailed).toHaveBeenCalledTimes(1);
    });

    it('takes the hint away on the next successful copy and when the value changes', async () => {
        refuse();
        const { rerender } = render(<CopyField value={VALUE} />);
        await press(copyButton());
        expect($('copy-hint')).not.toBeNull();
        stubClipboard();
        await press(copyButton());
        expect($('copy-hint')).toBeNull();
        refuse();
        await press(copyButton());
        expect($('copy-hint')).not.toBeNull();
        rerender(<CopyField value="https://workshop.example.test/jobs/1043" />);
        expect($('copy-hint')).toBeNull();
    });

    it('keeps a masked value out of the document until revealed', async () => {
        const onRevealedChange = vi.fn();
        render(<CopyField masked value={KEY} onRevealedChange={onRevealedChange} />);
        const value = $('copy-field-value')!;
        expect(document.body.textContent).not.toContain(KEY);
        // Nor in an attribute: the markup as a whole carries no trace of it.
        expect(document.body.innerHTML).not.toContain(KEY);
        expect(value.querySelector('[aria-hidden="true"]')!.textContent).toBe('•'.repeat(24));
        expect(value.textContent).toContain('Hidden value');
        expect(reveal().getAttribute('aria-pressed')).toBe('false');
        await press(reveal());
        expect(reveal().getAttribute('aria-pressed')).toBe('true');
        expect($('copy-field-value')!.textContent).toBe(KEY);
        expect(onRevealedChange).toHaveBeenCalledWith(true);
    });

    it('draws the same number of bullets whatever the length', () => {
        const { unmount } = render(<CopyField masked value="a" />);
        const a = $('copy-field-value')!.querySelector('[aria-hidden="true"]')!.textContent;
        unmount();
        render(<CopyField masked value={KEY + KEY} />);
        expect($('copy-field-value')!.querySelector('[aria-hidden="true"]')!.textContent).toBe(a);
    });

    it('copies a masked value without revealing it', async () => {
        const writeText = stubClipboard();
        render(<CopyField masked value={KEY} />);
        await press(copyButton());
        expect(writeText).toHaveBeenCalledWith(KEY);
        expect(document.body.textContent).not.toContain(KEY);
    });

    it('a masked field does not reveal itself when copying fails', async () => {
        refuse();
        render(<CopyField masked value={KEY} />);
        await press(copyButton());
        expect($('copy-hint')!.textContent).toBe('Show the value, then press Ctrl+C to copy.');
        expect(document.body.textContent).not.toContain(KEY);
        expect(window.getSelection()?.toString()).toBe('');
        expect(reveal().getAttribute('aria-pressed')).toBe('false');
        await press(reveal());
        expect($('copy-hint')!.textContent).toBe('Press Ctrl+C to copy.');
        expect(window.getSelection()?.toString()).toBe(KEY);
    });

    it('toggles the reveal with aria-pressed and a stable name', async () => {
        render(<CopyField masked value={KEY} />);
        expect(nameOf(reveal())).toBe('Show the value');
        const before = reveal().querySelector('svg')!.innerHTML;
        await press(reveal());
        expect(nameOf(reveal())).toBe('Show the value');
        expect(reveal().querySelector('svg')!.innerHTML).not.toBe(before);
        expect(reveal().getAttribute('data-size')).toBe('icon-sm');
        const buttons = [...document.querySelectorAll('[data-slot="copy-field-box"] button')];
        expect(buttons.map((b) => b.getAttribute('data-slot'))).toEqual([
            'copy-field-reveal',
            'copy-button',
        ]);
    });

    it('has no reveal toggle when it is not masked', () => {
        render(<CopyField value={VALUE} />);
        expect(reveal()).toBeNull();
    });

    it('lets the revealed state be driven', async () => {
        function Host() {
            const [open, setOpen] = useState(true);
            return <CopyField masked value={KEY} revealed={open} onRevealedChange={setOpen} />;
        }
        render(<Host />);
        expect($('copy-field-value')!.textContent).toBe(KEY);
        await press(reveal());
        expect(document.body.textContent).not.toContain(KEY);
    });

    it('starts revealed with defaultRevealed', () => {
        render(<CopyField masked defaultRevealed value={KEY} />);
        expect($('copy-field-value')!.textContent).toBe(KEY);
    });

    it('draws the shown-once strip joined to the field', () => {
        render(<CopyField once value={KEY} />);
        const root = $('copy-field')!;
        for (const cls of ['rounded-[10px]', 'border', 'border-warning/40'])
            expect(root.classList.contains(cls)).toBe(true);
        expect(root.classList.contains('overflow-hidden')).toBe(false);
        const strip = $('copy-field-warning')!;
        expect(strip.className).toContain('bg-warning/10');
        expect(strip.className).toContain('text-warning-on-wash');
        expect(strip.textContent).toBe(
            'Copy this value now. It is shown once and cannot be shown again.',
        );
        expect(strip.querySelector('b')!.textContent).toBe('Copy this value now.');
        expect(strip.querySelector('svg')).not.toBeNull();
        const box = $('copy-field-box')!;
        for (const cls of ['rounded-none', 'border-0', 'bg-transparent'])
            expect(box.classList.contains(cls)).toBe(true);
        expect(strip.nextElementSibling).toBe(box);
    });

    it('takes the warning slot', () => {
        render(<CopyField once value={KEY} warning="Keep this key safe" />);
        expect($('copy-field-warning')!.textContent).toBe('Keep this key safe');
    });

    it('has no strip unless once, and merges a class onto the root', () => {
        render(<CopyField value={VALUE} className="max-w-md" />);
        expect($('copy-field-warning')).toBeNull();
        expect($('copy-field')!.classList.contains('max-w-md')).toBe(true);
    });

    it('says the reveal-first instruction aloud, and the same words as the hint', async () => {
        refuse();
        render(<CopyField masked value={KEY} />);
        await press(copyButton());
        const spoken = $('copy-status')!.textContent!.replaceAll('\u200B', '');
        expect(spoken).toBe('Show the value, then press Ctrl+C to copy.');
        expect(spoken).toBe($('copy-hint')!.textContent);
        await press(reveal());
        refuse();
        await press(copyButton());
        const shown = $('copy-status')!.textContent!.replaceAll('\u200B', '');
        expect(shown).toBe('Press Ctrl+C to copy.');
        expect(shown).toBe($('copy-hint')!.textContent);
    });

    it('says the keys aloud for an unmasked value, as the hint does', async () => {
        refuse();
        render(<CopyField value={VALUE} />);
        await press(copyButton());
        expect($('copy-status')!.textContent!.replaceAll('\u200B', '')).toBe(
            $('copy-hint')!.textContent,
        );
    });

    it('goes back to the reveal hint when a revealed value is hidden again', async () => {
        refuse();
        render(<CopyField masked value={KEY} />);
        await press(copyButton());
        await press(reveal());
        expect($('copy-hint')!.textContent).toBe('Press Ctrl+C to copy.');
        await press(reveal());
        expect($('copy-hint')!.textContent).toBe('Show the value, then press Ctrl+C to copy.');
    });

    it('refuses an empty value', async () => {
        const writeText = stubClipboard();
        const onCopied = vi.fn();
        const onCopyFailed = vi.fn();
        render(<CopyField value="" onCopied={onCopied} onCopyFailed={onCopyFailed} />);
        await press(copyButton());
        expect(writeText).not.toHaveBeenCalled();
        expect(onCopied).not.toHaveBeenCalled();
        expect(onCopyFailed).toHaveBeenCalledTimes(1);
    });

    it("keeps its own data-slot against a consumer's", () => {
        render(<CopyField value={VALUE} {...({ 'data-slot': 'mine' } as object)} />);
        expect($('copy-field')).not.toBeNull();
    });
});

describe('CopyField display', () => {
    const PLAIN = '4F7A9C2E81B05D36';
    const GROUPED = groupText(PLAIN, 4);

    /** A `copy` event as a browser sends it, with a stub for its `clipboardData`. */
    function copyEvent() {
        const data = new Map<string, string>();
        const clipboardData = {
            setData: vi.fn((type: string, text: string) => void data.set(type, text)),
            getData: (type: string) => data.get(type) ?? '',
        };
        const event = new Event('copy', { bubbles: true, cancelable: true });
        Object.defineProperty(event, 'clipboardData', { value: clipboardData });
        return { event, clipboardData };
    }
    /** Selects the first `length` characters of the value's first text node that has any. */
    function selectPart(el: HTMLElement, length: number): void {
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        let text = walker.nextNode();
        while (text && !text.textContent) text = walker.nextNode();
        const range = document.createRange();
        range.setStart(text!, 0);
        range.setEnd(text!, length);
        window.getSelection()!.removeAllRanges();
        window.getSelection()!.addRange(range);
    }

    it('draws the display and copies and calls onCopied with the plain value', async () => {
        const writeText = stubClipboard();
        const onCopied = vi.fn();
        render(<CopyField value={PLAIN} display={GROUPED} onCopied={onCopied} />);
        expect($('copy-field-value')!.textContent).toBe('4F7A 9C2E 81B0 5D36');
        expect($('copy-field-value')!.hasAttribute('aria-label')).toBe(false);
        await press(copyButton());
        expect(writeText).toHaveBeenCalledWith(PLAIN);
        expect(onCopied).toHaveBeenCalledWith(PLAIN);
    });

    it('draws an empty display as given', () => {
        render(<CopyField value={PLAIN} display="" />);
        expect($('copy-field-value')!.textContent).toBe('');
    });

    it('draws bullets while masked and the display once revealed', async () => {
        render(<CopyField value={PLAIN} display={GROUPED} masked />);
        const value = $('copy-field-value')!;
        expect(value.querySelector('[aria-hidden="true"]')!.textContent).toBe('•'.repeat(24));
        expect(document.body.innerHTML).not.toContain(GROUPED);
        await press(reveal());
        expect($('copy-field-value')!.textContent).toBe(GROUPED);
    });

    it('selects the displayed text when the copy is refused', async () => {
        refuse();
        render(<CopyField value={PLAIN} display={GROUPED} />);
        await press(copyButton());
        expect(window.getSelection()?.toString()).toBe(GROUPED);
    });

    it('puts the plain value on the clipboard for a copy of the whole displayed text', () => {
        render(<CopyField value={PLAIN} display={GROUPED} />);
        const value = $('copy-field-value')!;
        selectElementText(value);
        const { event, clipboardData } = copyEvent();
        value.dispatchEvent(event);
        expect(clipboardData.setData).toHaveBeenCalledWith('text/plain', PLAIN);
        expect(event.defaultPrevented).toBe(true);
    });

    it('leaves a copy of part of the displayed text to the browser', () => {
        render(<CopyField value={PLAIN} display={GROUPED} />);
        const value = $('copy-field-value')!;
        selectPart(value, 9);
        const { event, clipboardData } = copyEvent();
        value.dispatchEvent(event);
        expect(clipboardData.setData).not.toHaveBeenCalled();
        expect(event.defaultPrevented).toBe(false);
    });

    it('leaves the copy event alone without a display, or with one equal to the value', () => {
        for (const display of [undefined, PLAIN]) {
            render(<CopyField value={PLAIN} display={display} />);
            const value = $('copy-field-value')!;
            selectElementText(value);
            const { event, clipboardData } = copyEvent();
            value.dispatchEvent(event);
            expect(clipboardData.setData).not.toHaveBeenCalled();
            expect(event.defaultPrevented).toBe(false);
            cleanup();
        }
    });

    /** A range from `offset` in the value's text to the start of the node after the value. */
    function selectPastTheEnd(el: HTMLElement, offset: number): void {
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        let text = walker.nextNode();
        while (text && !text.textContent) text = walker.nextNode();
        const range = document.createRange();
        range.setStart(text!, offset);
        range.setEnd(el.nextElementSibling!, 0);
        window.getSelection()!.removeAllRanges();
        window.getSelection()!.addRange(range);
    }

    // Fails if: a selection that holds all of the displayed text but ends just outside the value,
    // as a triple-click commonly leaves it, copies the separators instead of the plain value.
    it('puts the plain value on the clipboard when the selection ends just past the value', () => {
        render(<CopyField value={PLAIN} display={GROUPED} />);
        const value = $('copy-field-value')!;
        selectPastTheEnd(value, 0);
        expect(window.getSelection()!.toString()).toBe(GROUPED);
        const { event, clipboardData } = copyEvent();
        value.dispatchEvent(event);
        expect(clipboardData.setData).toHaveBeenCalledWith('text/plain', PLAIN);
        expect(event.defaultPrevented).toBe(true);
    });

    // Fails if: part of the displayed text, selected up to just past the value, is replaced.
    it('leaves a part that ends just past the value to the browser', () => {
        render(<CopyField value={PLAIN} display={GROUPED} />);
        const value = $('copy-field-value')!;
        selectPastTheEnd(value, 5);
        const { event, clipboardData } = copyEvent();
        value.dispatchEvent(event);
        expect(clipboardData.setData).not.toHaveBeenCalled();
        expect(event.defaultPrevented).toBe(false);
    });

    // Fails if: a selection that covers the value and other text beside it loses that text.
    it('leaves a selection of the value and a paragraph after it to the browser', () => {
        render(<CopyField value={PLAIN} display={GROUPED} />);
        const value = $('copy-field-value')!;
        const paragraph = document.createElement('p');
        paragraph.textContent = 'Keep this key safe.';
        document.body.appendChild(paragraph);
        const range = document.createRange();
        range.setStart(value, 0);
        range.setEnd(paragraph.firstChild!, paragraph.textContent.length);
        window.getSelection()!.removeAllRanges();
        window.getSelection()!.addRange(range);
        const { event, clipboardData } = copyEvent();
        value.dispatchEvent(event);
        expect(clipboardData.setData).not.toHaveBeenCalled();
        expect(event.defaultPrevented).toBe(false);
    });

    // Fails if: an empty display with nothing selected writes the value on a copy.
    it('leaves a collapsed selection in an empty display to the browser', () => {
        render(<CopyField value={PLAIN} display="" />);
        const value = $('copy-field-value')!;
        const range = document.createRange();
        range.setStart(value, 0);
        range.collapse(true);
        window.getSelection()!.removeAllRanges();
        window.getSelection()!.addRange(range);
        const { event, clipboardData } = copyEvent();
        value.dispatchEvent(event);
        expect(clipboardData.setData).not.toHaveBeenCalled();
        expect(event.defaultPrevented).toBe(false);
    });

    it('leaves the copy event alone while a masked display is hidden', () => {
        render(<CopyField value={PLAIN} display={GROUPED} masked />);
        const value = $('copy-field-value')!;
        selectElementText(value);
        const { event, clipboardData } = copyEvent();
        value.dispatchEvent(event);
        expect(clipboardData.setData).not.toHaveBeenCalled();
        expect(event.defaultPrevented).toBe(false);
    });
});

describe('CopyField wrap', () => {
    const BOX =
        'flex h-9 items-center gap-0.5 rounded-lg border border-border bg-muted/40 ps-2.5 pe-1';
    const VALUE_ONE_LINE = 'min-w-0 flex-1 truncate font-mono text-[12.5px] text-foreground';
    const BOX_WRAP =
        'flex min-h-9 items-start gap-0.5 rounded-lg border border-border bg-muted/40 py-0.75 ps-2.5 pe-1';
    const VALUE_WRAP =
        'min-w-0 flex-1 py-[calc((--spacing(7)-1lh)/2)] font-mono text-[12.5px] whitespace-normal [overflow-wrap:anywhere] text-foreground';
    const PLAIN = '4F7A9C2E81B05D36';
    const GROUPED = groupText(PLAIN, 4);
    const LONG = 'X'.repeat(600);

    function copyEvent() {
        const clipboardData = { setData: vi.fn() };
        const event = new Event('copy', { bubbles: true, cancelable: true });
        Object.defineProperty(event, 'clipboardData', { value: clipboardData });
        return { event, clipboardData };
    }
    function copyAfter(select: (value: HTMLElement) => void) {
        const value = $('copy-field-value')!;
        select(value);
        const { event, clipboardData } = copyEvent();
        value.dispatchEvent(event);
        return { event, clipboardData };
    }
    function selectRange(value: HTMLElement, start: number, end: number | 'past'): void {
        const walker = document.createTreeWalker(value, NodeFilter.SHOW_TEXT);
        let text = walker.nextNode();
        while (text && !text.textContent) text = walker.nextNode();
        const range = document.createRange();
        range.setStart(text!, start);
        if (end === 'past') range.setEnd(value.nextElementSibling!, 0);
        else range.setEnd(text!, end);
        window.getSelection()!.removeAllRanges();
        window.getSelection()!.addRange(range);
    }

    it('keeps the one-line box and value without wrap', () => {
        render(<CopyField value={VALUE} wrap={false} />);
        expect($('copy-field-box')!.className).toBe(BOX);
        expect($('copy-field-value')!.className).toBe(VALUE_ONE_LINE);
    });

    it('grows the box from 36px and lets the value wrap', () => {
        render(<CopyField value={LONG} wrap />);
        const box = $('copy-field-box')!;
        const value = $('copy-field-value')!;
        expect(box.className).toBe(BOX_WRAP);
        expect(box.className).not.toMatch(/(^| )(h-9|items-center)( |$)/);
        expect(value.className).toBe(VALUE_WRAP);
        expect(value.className).not.toContain('truncate');
        expect(value.textContent).toBe(LONG);
        // The button is still in the box, after the value: at the top end of an items-start row.
        expect(copyButton().parentElement).toBe(box);
        expect(value.compareDocumentPosition(copyButton())).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
        expect(copyButton().getAttribute('data-size')).toBe('icon-sm');
    });

    it('keeps a masked value on one line while hidden and wraps it once revealed', async () => {
        render(<CopyField value={LONG} wrap masked />);
        expect($('copy-field-box')!.className).toBe(BOX);
        expect($('copy-field-value')!.className).toBe(VALUE_ONE_LINE);
        expect(document.body.innerHTML).not.toContain(LONG);
        await press(reveal());
        expect($('copy-field-box')!.className).toBe(BOX_WRAP);
        expect($('copy-field-value')!.className).toBe(VALUE_WRAP);
        expect($('copy-field-value')!.textContent).toBe(LONG);
        await press(reveal());
        expect($('copy-field-box')!.className).toBe(BOX);
        expect($('copy-field-value')!.className).toBe(VALUE_ONE_LINE);
        expect(document.body.innerHTML).not.toContain(LONG);
        expect(copyButton().parentElement).toBe($('copy-field-box'));
    });

    it('keeps the shown-once strip joined to the grown box', () => {
        render(<CopyField value={LONG} wrap once />);
        const box = $('copy-field-box')!;
        expect($('copy-field-warning')!.nextElementSibling).toBe(box);
        for (const cls of ['rounded-none', 'border-0', 'bg-transparent', 'min-h-9', 'items-start'])
            expect(box.classList.contains(cls)).toBe(true);
        // Without its edge the box pads 4px, so the buttons sit where they sit today.
        expect(box.classList.contains('py-1')).toBe(true);
        expect(box.classList.contains('py-0.75')).toBe(false);
    });

    it('wraps a display like the value and still copies the value', async () => {
        const writeText = stubClipboard();
        const onCopied = vi.fn();
        render(<CopyField value={PLAIN} display={GROUPED} wrap onCopied={onCopied} />);
        expect($('copy-field-value')!.className).toBe(VALUE_WRAP);
        expect($('copy-field-value')!.textContent).toBe(GROUPED);
        await press(copyButton());
        expect(writeText).toHaveBeenCalledWith(PLAIN);
        expect(onCopied).toHaveBeenCalledWith(PLAIN);
    });

    it('puts the plain value on the clipboard for a copy by hand of the whole wrapped text', () => {
        render(<CopyField value={PLAIN} display={GROUPED} wrap />);
        for (const select of [
            (el: HTMLElement) => selectElementText(el),
            (el: HTMLElement) => selectRange(el, 0, 'past'),
        ]) {
            const { event, clipboardData } = copyAfter(select);
            expect(clipboardData.setData).toHaveBeenCalledWith('text/plain', PLAIN);
            expect(event.defaultPrevented).toBe(true);
        }
    });

    it('leaves a part of the wrapped text, and a hidden masked one, to the browser', () => {
        const { unmount } = render(<CopyField value={PLAIN} display={GROUPED} wrap />);
        for (const select of [
            (el: HTMLElement) => selectRange(el, 0, 9),
            (el: HTMLElement) => selectRange(el, 5, 'past'),
        ]) {
            const { event, clipboardData } = copyAfter(select);
            expect(clipboardData.setData).not.toHaveBeenCalled();
            expect(event.defaultPrevented).toBe(false);
        }
        unmount();
        render(<CopyField value={PLAIN} display={GROUPED} wrap masked />);
        const { event, clipboardData } = copyAfter((el) => selectElementText(el));
        expect(clipboardData.setData).not.toHaveBeenCalled();
        expect(event.defaultPrevented).toBe(false);
    });

    it('selects the whole wrapped text when the copy is refused', async () => {
        refuse();
        render(<CopyField value={PLAIN} display={GROUPED} wrap />);
        await press(copyButton());
        expect(window.getSelection()?.toString()).toBe(GROUPED);
    });
});

describe('CopyField wrap at the touch size', () => {
    const marked = () =>
        ['copy-field-box', 'copy-field-value'].map((slot) => $(slot)!.getAttribute('data-wrap'));

    it('marks the box and the value with data-wrap only while the value wraps', async () => {
        const { unmount } = render(<CopyField value={VALUE} wrap={false} />);
        expect(marked()).toEqual([null, null]);
        unmount();
        const second = render(<CopyField value={VALUE} wrap />);
        expect(marked()).toEqual(['', '']);
        second.unmount();
        const third = render(<CopyField value={VALUE} wrap once />);
        expect(marked()).toEqual(['', '']);
        expect($('copy-field-warning')!.nextElementSibling).toBe($('copy-field-box'));
        third.unmount();
        // A hidden masked value keeps one line, so it is not marked until it is revealed.
        render(<CopyField value={VALUE} wrap masked />);
        expect(marked()).toEqual([null, null]);
        await press(reveal());
        expect(marked()).toEqual(['', '']);
        await press(reveal());
        expect(marked()).toEqual([null, null]);
    });
});

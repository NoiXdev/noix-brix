import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import { groupText, selectElementText } from '@noix-dev/brix-core';
import CopyField from './CopyField.vue';

const mounted: VueWrapper[] = [];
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

function stubClipboard(write: (text: string) => Promise<void> = () => Promise.resolve()) {
    const writeText = vi.fn(write);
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
    vi.unstubAllGlobals();
    vi.useRealTimers();
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
    window.getSelection()?.removeAllRanges();
});

function mountField(
    props: Record<string, unknown> = {},
    slots: Record<string, () => unknown> = {},
) {
    const wrapper = mount(CopyField, {
        props: { value: VALUE, label: 'Copy job link', ...props },
        slots: slots as never,
        attachTo: document.body,
    });
    mounted.push(wrapper);
    return wrapper;
}

const $ = <T extends Element = HTMLElement>(slot: string): T | null =>
    document.querySelector<T>(`[data-slot="${slot}"]`);
const copyButton = (): HTMLButtonElement => $<HTMLButtonElement>('copy-button')!;
const reveal = (): HTMLButtonElement => $<HTMLButtonElement>('copy-field-reveal')!;
const settle = async (): Promise<void> => {
    await vi.advanceTimersByTimeAsync(0);
    await flushPromises();
};
const press = async (el: HTMLElement): Promise<void> => {
    el.click();
    await settle();
};

describe('CopyField', () => {
    it('shows the value read-only in monospace', () => {
        mountField();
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

    it('copies the value and emits copied', async () => {
        const writeText = stubClipboard();
        const wrapper = mountField();
        await press(copyButton());
        expect(writeText).toHaveBeenCalledWith(VALUE);
        expect(wrapper.emitted('copied')).toEqual([[VALUE]]);
        expect($('copy-hint')).toBeNull();
    });

    it('selects its text and shows the shortcut hint when copying fails', async () => {
        refuse();
        const wrapper = mountField();
        await press(copyButton());
        expect(window.getSelection()?.toString()).toBe(VALUE);
        const hint = $('copy-hint')!;
        expect(hint.textContent).toBe('Press Ctrl+C to copy.');
        expect(hint.querySelectorAll('kbd')).toHaveLength(2);
        expect(wrapper.emitted('copy-failed')).toHaveLength(1);
    });

    it('takes the hint away on the next successful copy and when the value changes', async () => {
        refuse();
        const wrapper = mountField();
        await press(copyButton());
        expect($('copy-hint')).not.toBeNull();
        stubClipboard();
        await press(copyButton());
        expect($('copy-hint')).toBeNull();
        refuse();
        await press(copyButton());
        expect($('copy-hint')).not.toBeNull();
        await wrapper.setProps({ value: 'https://workshop.example.test/jobs/1043' });
        expect($('copy-hint')).toBeNull();
    });

    it('keeps a masked value out of the document until revealed', async () => {
        const wrapper = mountField({ masked: true, value: KEY });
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
        expect(wrapper.emitted('update:revealed')).toEqual([[true]]);
    });

    it('draws the same number of bullets whatever the length', () => {
        mountField({ masked: true, value: 'a' });
        const a = $('copy-field-value')!.querySelector('[aria-hidden="true"]')!.textContent;
        document.body.innerHTML = '';
        mountField({ masked: true, value: KEY + KEY });
        expect($('copy-field-value')!.querySelector('[aria-hidden="true"]')!.textContent).toBe(a);
    });

    it('copies a masked value without revealing it', async () => {
        const writeText = stubClipboard();
        mountField({ masked: true, value: KEY });
        await press(copyButton());
        expect(writeText).toHaveBeenCalledWith(KEY);
        expect(document.body.textContent).not.toContain(KEY);
    });

    it('a masked field does not reveal itself when copying fails', async () => {
        refuse();
        mountField({ masked: true, value: KEY });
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
        mountField({ masked: true, value: KEY });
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
        mountField();
        expect(reveal()).toBeNull();
    });

    it('lets the revealed state be driven', async () => {
        const open = ref(true);
        const wrapper = mount(
            defineComponent({
                render: () =>
                    h(CopyField, {
                        value: KEY,
                        masked: true,
                        revealed: open.value,
                        'onUpdate:revealed': (next: boolean) => (open.value = next),
                    }),
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        expect($('copy-field-value')!.textContent).toBe(KEY);
        await press(reveal());
        expect(open.value).toBe(false);
        expect(document.body.textContent).not.toContain(KEY);
    });

    it('draws the shown-once strip joined to the field', () => {
        const wrapper = mountField({ once: true, value: KEY });
        const root = wrapper.get('[data-slot="copy-field"]');
        expect(root.classes()).toEqual(
            expect.arrayContaining(['rounded-[10px]', 'border', 'border-warning/40']),
        );
        expect(root.classes()).not.toContain('overflow-hidden');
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
        mountField({ once: true }, { warning: () => 'Keep this key safe' });
        expect($('copy-field-warning')!.textContent).toBe('Keep this key safe');
    });

    it('has no strip unless once, and merges a class onto the root', () => {
        const wrapper = mount(CopyField, { props: { value: VALUE }, attrs: { class: 'max-w-md' } });
        expect(wrapper.find('[data-slot="copy-field-warning"]').exists()).toBe(false);
        expect(wrapper.get('[data-slot="copy-field"]').classes()).toContain('max-w-md');
        wrapper.unmount();
    });

    it('says the reveal-first instruction aloud, and the same words as the hint', async () => {
        refuse();
        mountField({ masked: true, value: KEY });
        await press(copyButton());
        const spoken = $('copy-status')!.textContent!.replaceAll('\u200B', '');
        expect(spoken).toBe('Show the value, then press Ctrl+C to copy.');
        expect(spoken).toBe($('copy-hint')!.textContent);
        await press(reveal());
        stubClipboard();
        refuse();
        await press(copyButton());
        const shown = $('copy-status')!.textContent!.replaceAll('\u200B', '');
        expect(shown).toBe('Press Ctrl+C to copy.');
        expect(shown).toBe($('copy-hint')!.textContent);
    });

    it('says the keys aloud for an unmasked value, as the hint does', async () => {
        refuse();
        mountField();
        await press(copyButton());
        expect($('copy-status')!.textContent!.replaceAll('\u200B', '')).toBe(
            $('copy-hint')!.textContent,
        );
    });

    it('goes back to the reveal hint when a revealed value is hidden again', async () => {
        refuse();
        mountField({ masked: true, value: KEY });
        await press(copyButton());
        await press(reveal());
        expect($('copy-hint')!.textContent).toBe('Press Ctrl+C to copy.');
        await press(reveal());
        expect($('copy-hint')!.textContent).toBe('Show the value, then press Ctrl+C to copy.');
    });

    it('refuses an empty value', async () => {
        const writeText = stubClipboard();
        const wrapper = mountField({ value: '' });
        await press(copyButton());
        expect(writeText).not.toHaveBeenCalled();
        expect(wrapper.emitted('copied')).toBeUndefined();
        expect(wrapper.emitted('copy-failed')).toHaveLength(1);
    });

    it("keeps its own data-slot against a consumer's", () => {
        const wrapper = mount(CopyField, {
            props: { value: VALUE },
            attrs: { 'data-slot': 'mine' },
        });
        expect(wrapper.attributes('data-slot')).toBe('copy-field');
        wrapper.unmount();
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

    it('draws the display and copies and emits the plain value', async () => {
        const writeText = stubClipboard();
        const wrapper = mountField({ value: PLAIN, display: GROUPED });
        expect($('copy-field-value')!.textContent).toBe('4F7A 9C2E 81B0 5D36');
        expect($('copy-field-value')!.hasAttribute('aria-label')).toBe(false);
        await press(copyButton());
        expect(writeText).toHaveBeenCalledWith(PLAIN);
        expect(wrapper.emitted('copied')).toEqual([[PLAIN]]);
    });

    it('draws an empty display as given', () => {
        mountField({ value: PLAIN, display: '' });
        expect($('copy-field-value')!.textContent).toBe('');
    });

    it('draws bullets while masked and the display once revealed', async () => {
        mountField({ value: PLAIN, display: GROUPED, masked: true });
        const value = $('copy-field-value')!;
        expect(value.querySelector('[aria-hidden="true"]')!.textContent).toBe('•'.repeat(24));
        expect(document.body.innerHTML).not.toContain(GROUPED);
        await press(reveal());
        expect($('copy-field-value')!.textContent).toBe(GROUPED);
    });

    it('selects the displayed text when the copy is refused', async () => {
        refuse();
        mountField({ value: PLAIN, display: GROUPED });
        await press(copyButton());
        expect(window.getSelection()?.toString()).toBe(GROUPED);
    });

    it('puts the plain value on the clipboard for a copy of the whole displayed text', () => {
        mountField({ value: PLAIN, display: GROUPED });
        const value = $('copy-field-value')!;
        selectElementText(value);
        const { event, clipboardData } = copyEvent();
        value.dispatchEvent(event);
        expect(clipboardData.setData).toHaveBeenCalledWith('text/plain', PLAIN);
        expect(event.defaultPrevented).toBe(true);
    });

    it('leaves a copy of part of the displayed text to the browser', () => {
        mountField({ value: PLAIN, display: GROUPED });
        const value = $('copy-field-value')!;
        selectPart(value, 9);
        const { event, clipboardData } = copyEvent();
        value.dispatchEvent(event);
        expect(clipboardData.setData).not.toHaveBeenCalled();
        expect(event.defaultPrevented).toBe(false);
    });

    it('leaves the copy event alone without a display, or with one equal to the value', () => {
        for (const props of [{ value: PLAIN }, { value: PLAIN, display: PLAIN }]) {
            mountField(props);
            const value = $('copy-field-value')!;
            selectElementText(value);
            const { event, clipboardData } = copyEvent();
            value.dispatchEvent(event);
            expect(clipboardData.setData).not.toHaveBeenCalled();
            expect(event.defaultPrevented).toBe(false);
            mounted.splice(0).forEach((wrapper) => wrapper.unmount());
            document.body.innerHTML = '';
        }
    });

    /** A range from `offset` in the value's text to the start of the node after the value. */
    function selectPastTheEnd(el: HTMLElement, offset: number): void {
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        let text = walker.nextNode();
        while (text && !text.textContent) text = walker.nextNode();
        const range = document.createRange();
        range.setStart(text!, offset);
        const next = el.nextElementSibling!;
        range.setEnd(next, 0);
        window.getSelection()!.removeAllRanges();
        window.getSelection()!.addRange(range);
    }

    // Fails if: a selection that holds all of the displayed text but ends just outside the value,
    // as a triple-click commonly leaves it, copies the separators instead of the plain value.
    it('puts the plain value on the clipboard when the selection ends just past the value', () => {
        mountField({ value: PLAIN, display: GROUPED });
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
        mountField({ value: PLAIN, display: GROUPED });
        const value = $('copy-field-value')!;
        selectPastTheEnd(value, 5);
        const { event, clipboardData } = copyEvent();
        value.dispatchEvent(event);
        expect(clipboardData.setData).not.toHaveBeenCalled();
        expect(event.defaultPrevented).toBe(false);
    });

    // Fails if: a selection that covers the value and other text beside it loses that text.
    it('leaves a selection of the value and a paragraph after it to the browser', () => {
        mountField({ value: PLAIN, display: GROUPED });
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
        mountField({ value: PLAIN, display: '' });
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
        mountField({ value: PLAIN, display: GROUPED, masked: true });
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
        mountField({ wrap: false });
        expect($('copy-field-box')!.className).toBe(BOX);
        expect($('copy-field-value')!.className).toBe(VALUE_ONE_LINE);
    });

    it('grows the box from 36px and lets the value wrap', () => {
        mountField({ wrap: true, value: LONG });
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
        mountField({ wrap: true, masked: true, value: LONG });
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
        mountField({ wrap: true, once: true, value: LONG });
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
        const wrapper = mountField({ wrap: true, value: PLAIN, display: GROUPED });
        expect($('copy-field-value')!.className).toBe(VALUE_WRAP);
        expect($('copy-field-value')!.textContent).toBe(GROUPED);
        await press(copyButton());
        expect(writeText).toHaveBeenCalledWith(PLAIN);
        expect(wrapper.emitted('copied')).toEqual([[PLAIN]]);
    });

    it('puts the plain value on the clipboard for a copy by hand of the whole wrapped text', () => {
        mountField({ wrap: true, value: PLAIN, display: GROUPED });
        for (const select of [
            (el: HTMLElement) => selectElementText(el),
            (el: HTMLElement) => selectRange(el, 0, 'past'),
        ]) {
            const { event, clipboardData } = copyAfter(select);
            expect(clipboardData.setData).toHaveBeenCalledWith('text/plain', PLAIN);
            expect(event.defaultPrevented).toBe(true);
        }
    });

    it('leaves a part of the wrapped text, and a hidden masked one, to the browser', async () => {
        mountField({ wrap: true, value: PLAIN, display: GROUPED });
        for (const select of [
            (el: HTMLElement) => selectRange(el, 0, 9),
            (el: HTMLElement) => selectRange(el, 5, 'past'),
        ]) {
            const { event, clipboardData } = copyAfter(select);
            expect(clipboardData.setData).not.toHaveBeenCalled();
            expect(event.defaultPrevented).toBe(false);
        }
        mounted.splice(0).forEach((wrapper) => wrapper.unmount());
        mountField({ wrap: true, value: PLAIN, display: GROUPED, masked: true });
        const { event, clipboardData } = copyAfter((el) => selectElementText(el));
        expect(clipboardData.setData).not.toHaveBeenCalled();
        expect(event.defaultPrevented).toBe(false);
    });

    it('selects the whole wrapped text when the copy is refused', async () => {
        refuse();
        mountField({ wrap: true, value: PLAIN, display: GROUPED });
        await press(copyButton());
        expect(window.getSelection()?.toString()).toBe(GROUPED);
    });
});

describe('CopyField wrap at the touch size', () => {
    const marked = () =>
        ['copy-field-box', 'copy-field-value'].map((slot) => $(slot)!.getAttribute('data-wrap'));

    it('marks the box and the value with data-wrap only while the value wraps', async () => {
        mountField({ wrap: false });
        expect(marked()).toEqual([null, null]);
        mounted.splice(0).forEach((wrapper) => wrapper.unmount());
        mountField({ wrap: true });
        expect(marked()).toEqual(['', '']);
        mounted.splice(0).forEach((wrapper) => wrapper.unmount());
        mountField({ wrap: true, once: true });
        expect(marked()).toEqual(['', '']);
        expect($('copy-field-warning')!.nextElementSibling).toBe($('copy-field-box'));
        mounted.splice(0).forEach((wrapper) => wrapper.unmount());
        // A hidden masked value keeps one line, so it is not marked until it is revealed.
        mountField({ wrap: true, masked: true });
        expect(marked()).toEqual([null, null]);
        await press(reveal());
        expect(marked()).toEqual(['', '']);
        await press(reveal());
        expect(marked()).toEqual([null, null]);
    });
});

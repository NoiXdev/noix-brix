import { act, cleanup, fireEvent, render as mount } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FormField } from '../form-field';
import { TagInput } from './TagInput';

const LOWER = /^[a-z0-9-]+$/;
const validate = (tag: string) =>
    LOWER.test(tag) ? undefined : 'Tags take lowercase letters, digits and dashes.';

afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

const wait = (ms = 0) => act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)));

type Props = Partial<Parameters<typeof TagInput>[0]>;

function render(props: Props = {}) {
    const onValueChange = vi.fn();
    const onRefusalChange = vi.fn();
    function Host() {
        const [value, setValue] = useState<string[]>(props.value ?? []);
        return (
            <TagInput
                {...props}
                value={value}
                onValueChange={(next) => {
                    onValueChange(next);
                    setValue(next);
                }}
                onRefusalChange={onRefusalChange}
            />
        );
    }
    const result = mount(<Host />);
    const input = () =>
        result.container.querySelector<HTMLInputElement>('[data-slot="tag-input-input"]')!;
    const box = () => result.container.querySelector('[data-slot="tag-input-box"]')!;
    const removeButtons = () =>
        Array.from(
            result.container.querySelectorAll<HTMLButtonElement>(
                '[data-slot="tag-input-chips"] li button',
            ),
        );
    const chipItems = () =>
        Array.from(result.container.querySelectorAll('[data-slot="tag-input-chips"] li'));
    const live = () => result.container.querySelector('[role="status"]')!;
    return {
        ...result,
        onValueChange,
        onRefusalChange,
        input,
        box,
        removeButtons,
        chipItems,
        live,
    };
}

/** Types `text` and presses `key`, the way a person does: the text lands, then the key. */
function type(input: HTMLInputElement, text: string, key?: string) {
    fireEvent.change(input, { target: { value: text } });
    if (key) fireEvent.keyDown(input, { key });
}

function paste(input: HTMLInputElement, text: string) {
    fireEvent.paste(input, { clipboardData: { getData: () => text } });
}

describe('TagInput', () => {
    it('commits on Enter and on a comma, trimmed, and never the separator', () => {
        const { input, onValueChange } = render();
        type(input(), ' warranty ', ',');
        type(input(), 'e-bike', 'Enter');
        expect(onValueChange).toHaveBeenLastCalledWith(['warranty', 'e-bike']);
        expect(input().value).toBe('');
        type(input(), '   ', 'Enter');
        expect(onValueChange).toHaveBeenCalledTimes(2);
    });

    it('takes other separators, and splits text that arrives with one in it', () => {
        const { input, onValueChange } = render({ separators: [',', ';'] });
        type(input(), 'brakes', ';');
        expect(onValueChange).toHaveBeenLastCalledWith(['brakes']);
        type(input(), 'wheels,tyr');
        expect(onValueChange).toHaveBeenLastCalledWith(['brakes', 'wheels']);
        expect(input().value).toBe('tyr');
    });

    it('keeps refused text and clears the refusal on the next keystroke', () => {
        const { input, box, onValueChange, onRefusalChange } = render({ validate });
        type(input(), 'Rear Brake!', 'Enter');
        expect(input().value).toBe('Rear Brake!');
        expect(onRefusalChange).toHaveBeenLastCalledWith(
            'Tags take lowercase letters, digits and dashes.',
        );
        expect(onValueChange).not.toHaveBeenCalled();
        expect(box().getAttribute('aria-invalid')).toBe('true');
        expect(input().getAttribute('aria-invalid')).toBe('true');
        type(input(), 'Rear Brake!x');
        expect(onRefusalChange).toHaveBeenLastCalledWith(null);
        expect(box().getAttribute('aria-invalid')).toBeNull();
    });

    it('normalises before validating', () => {
        const { input, onValueChange, onRefusalChange } = render({
            validate,
            normalise: (tag) => tag.toLowerCase().replace(/\s+/g, '-'),
        });
        type(input(), 'Rear Brake', 'Enter');
        expect(onRefusalChange).not.toHaveBeenCalled();
        expect(onValueChange).toHaveBeenLastCalledWith(['rear-brake']);
    });

    it('marks a duplicate without refusing, ignoring case', () => {
        vi.useFakeTimers();
        const { input, container, chipItems, onValueChange, onRefusalChange } = render({
            value: ['warranty', 'e-bike'],
        });
        type(input(), 'Warranty', 'Enter');
        expect(onValueChange).not.toHaveBeenCalled();
        expect(onRefusalChange).not.toHaveBeenCalled();
        expect(input().value).toBe('Warranty');
        const status = container.querySelector('[data-slot="tag-input-status"]')!;
        expect(status.textContent).toBe('Warranty is already a tag.');
        expect(input().getAttribute('aria-describedby')).toContain(status.id);
        expect(chipItems()[0]!.firstElementChild!.className).toContain('motion-safe:ring-warning');
        act(() => vi.advanceTimersByTime(1200));
        expect(chipItems()[0]!.firstElementChild!.className).not.toContain(
            'motion-safe:ring-warning',
        );
        type(input(), 'Warrantyx');
        expect(container.querySelector('[data-slot="tag-input-status"]')).toBeNull();
    });

    it('compares exactly with caseSensitive', () => {
        const { input, onValueChange } = render({ value: ['warranty'], caseSensitive: true });
        type(input(), 'Warranty', 'Enter');
        expect(onValueChange).toHaveBeenLastCalledWith(['warranty', 'Warranty']);
    });

    it('splits a paste and keeps the first refused part', async () => {
        const { input, live, onValueChange, onRefusalChange } = render({
            value: ['warranty'],
            validate,
        });
        paste(input(), 'tubeless, wheel-true\nRush!');
        expect(onValueChange).toHaveBeenLastCalledWith(['warranty', 'tubeless', 'wheel-true']);
        expect(input().value).toBe('Rush!');
        expect(onRefusalChange).toHaveBeenLastCalledWith(
            'Tags take lowercase letters, digits and dashes.',
        );
        await wait();
        expect(live().textContent).toBe('2 tags added, 1 refused');
    });

    it('lets a paste with no separator land as text', () => {
        const { input, onValueChange } = render();
        paste(input(), 'tubeless');
        expect(onValueChange).not.toHaveBeenCalled();
    });

    it('does not commit on Tab or on blur', () => {
        const { input, onValueChange } = render();
        type(input(), 'warranty', 'Tab');
        fireEvent.blur(input());
        expect(onValueChange).not.toHaveBeenCalled();
        expect(input().value).toBe('warranty');
    });

    it('commits on blur with commitOnBlur', () => {
        const { input, onValueChange } = render({ commitOnBlur: true });
        type(input(), 'warranty');
        fireEvent.blur(input());
        expect(onValueChange).toHaveBeenLastCalledWith(['warranty']);
    });

    it('skips a locked tag on Backspace, and draws its lock and reason', () => {
        const { input, chipItems, onValueChange } = render({
            value: ['warranty', 'booked-online'],
            isLocked: (tag) => tag === 'booked-online',
            lockedReason: () => 'set by the booking form',
        });
        expect(chipItems()[1]!.querySelector('button')).toBeNull();
        expect(chipItems()[1]!.textContent).toContain('set by the booking form');
        fireEvent.keyDown(input(), { key: 'Backspace' });
        expect(onValueChange).toHaveBeenLastCalledWith(['booked-online']);
    });

    it('names each remove button after its tag, and removes from it', () => {
        const { removeButtons, onValueChange } = render({ value: ['warranty', 'e-bike'] });
        expect(removeButtons().map((b) => b.getAttribute('aria-label'))).toEqual([
            'Remove tag warranty',
            'Remove tag e-bike',
        ]);
        fireEvent.click(removeButtons()[0]!);
        expect(onValueChange).toHaveBeenLastCalledWith(['e-bike']);
        expect(document.activeElement?.getAttribute('aria-label')).toBe('Remove tag e-bike');
    });

    it('moves from the input to the last remove button and back', () => {
        const { input, removeButtons } = render({ value: ['warranty', 'e-bike'] });
        input().focus();
        fireEvent.keyDown(input(), { key: 'ArrowLeft' });
        expect(document.activeElement?.getAttribute('aria-label')).toBe('Remove tag e-bike');
        fireEvent.keyDown(removeButtons()[1]!, { key: 'ArrowRight' });
        expect(document.activeElement).toBe(input());
    });

    it('reads only at max, and keeps the chips removable', () => {
        const { input, removeButtons, onValueChange } = render({
            value: ['warranty', 'tubeless', 'rush'],
            max: 3,
        });
        expect(input().readOnly).toBe(true);
        expect(input().placeholder).toBe('3 of 3 tags');
        type(input(), 'more', 'Enter');
        expect(onValueChange).not.toHaveBeenCalled();
        fireEvent.click(removeButtons()[0]!);
        expect(onValueChange).toHaveBeenLastCalledWith(['tubeless', 'rush']);
    });

    it('announces an addition and a removal', async () => {
        const { input, live } = render();
        type(input(), 'warranty', 'Enter');
        await wait();
        expect(live().textContent).toBe('Tag warranty added');
        fireEvent.keyDown(input(), { key: 'Backspace' });
        await wait();
        expect(live().textContent).toBe('Tag warranty removed');
    });

    it('names the chip list with its label and count', () => {
        const { container } = render({ value: ['warranty', 'e-bike'] });
        const list = container.querySelector('[data-slot="tag-input-chips"]')!;
        expect(document.getElementById(list.getAttribute('aria-labelledby')!)?.textContent).toBe(
            'Tags: 2',
        );
    });

    it('keeps its own value without one given', () => {
        const onValueChange = vi.fn();
        const { container } = mount(
            <TagInput defaultValue={['warranty']} onValueChange={onValueChange} />,
        );
        const input = container.querySelector<HTMLInputElement>('[data-slot="tag-input-input"]')!;
        type(input, 'e-bike', 'Enter');
        expect(onValueChange).toHaveBeenLastCalledWith(['warranty', 'e-bike']);
        expect(container.querySelectorAll('[data-slot="tag-input-chips"] li')).toHaveLength(2);
    });

    it('is a combobox only with suggestions', () => {
        const plain = render();
        expect(plain.input().getAttribute('role')).toBeNull();
        expect(plain.input().getAttribute('aria-expanded')).toBeNull();
        cleanup();
        const offered = render({ suggestions: [{ value: 'wheel-true', label: 'wheel-true' }] });
        expect(offered.input().getAttribute('role')).toBe('combobox');
        expect(offered.input().getAttribute('aria-expanded')).toBe('false');
    });

    const suggestions = [
        { value: 'wheel-true', label: 'wheel-true' },
        { value: 'wheel-build', label: 'wheel-build' },
        { value: 'warranty', label: 'warranty' },
    ];
    const rows = (container: HTMLElement) =>
        Array.from(container.querySelectorAll('[data-slot="tag-input-suggestion"]'));

    it('highlights no suggestion until an arrow, so Enter commits the typed text', () => {
        const { input, container, onValueChange } = render({ suggestions });
        type(input(), 'wh');
        expect(input().getAttribute('aria-expanded')).toBe('true');
        expect(rows(container)).toHaveLength(2);
        expect(
            container.querySelector('[data-slot="tag-input-suggestion"][data-active]'),
        ).toBeNull();
        expect(container.querySelector('[data-slot="tag-input-panel"]')?.textContent).toContain(
            'Enter adds "wh" as typed; ↓ picks a suggestion.',
        );
        fireEvent.keyDown(input(), { key: 'Enter' });
        expect(onValueChange).toHaveBeenLastCalledWith(['wh']);
    });

    it("commits a chosen suggestion's value", () => {
        const { input, container, onValueChange } = render({ suggestions });
        type(input(), 'wh', 'ArrowDown');
        expect(input().getAttribute('aria-activedescendant')).toBe(
            container.querySelector('[data-slot="tag-input-suggestion"][data-active]')?.id,
        );
        fireEvent.keyDown(input(), { key: 'ArrowDown' });
        fireEvent.keyDown(input(), { key: 'Enter' });
        expect(onValueChange).toHaveBeenLastCalledWith(['wheel-build']);
        expect(input().value).toBe('');
        expect(input().getAttribute('aria-expanded')).toBe('false');
    });

    it('chooses a suggestion by pointer, and offers no tag that is already there', () => {
        const { input, container, onValueChange } = render({ suggestions, value: ['warranty'] });
        type(input(), 'w');
        expect(rows(container).map((row) => row.textContent)).toEqual([
            'wheel-true',
            'wheel-build',
        ]);
        fireEvent.click(rows(container)[0]!);
        expect(onValueChange).toHaveBeenLastCalledWith(['warranty', 'wheel-true']);
    });

    it('closes the panel on Escape and leaves a closed Escape alone', () => {
        const { input } = render({ suggestions });
        type(input(), 'wh');
        const open = new KeyboardEvent('keydown', {
            key: 'Escape',
            bubbles: true,
            cancelable: true,
        });
        act(() => {
            input().dispatchEvent(open);
        });
        expect(open.defaultPrevented).toBe(true);
        expect(input().getAttribute('aria-expanded')).toBe('false');
        const closed = new KeyboardEvent('keydown', {
            key: 'Escape',
            bubbles: true,
            cancelable: true,
        });
        act(() => {
            input().dispatchEvent(closed);
        });
        expect(closed.defaultPrevented).toBe(false);
    });

    it('calls onSearch with serverFilter and draws the loading line', () => {
        vi.useFakeTimers();
        const onSearch = vi.fn();
        const { input, container } = render({
            suggestions: [],
            serverFilter: true,
            loading: true,
            onSearch,
        });
        type(input(), 'wh');
        expect(container.querySelector('[data-slot="tag-input-panel"]')?.textContent).toContain(
            'Loading',
        );
        act(() => vi.advanceTimersByTime(250));
        expect(onSearch).toHaveBeenLastCalledWith('wh');
    });

    it('takes everything out of use when disabled, and draws static chips when read only', () => {
        const off = render({ value: ['warranty'], disabled: true });
        expect(off.input().disabled).toBe(true);
        expect(off.removeButtons()).toHaveLength(0);
        expect(off.box().className).toContain('opacity-50');
        cleanup();
        const still = render({ value: ['warranty'], readonly: true });
        expect(still.removeButtons()).toHaveLength(0);
        expect(still.input().readOnly).toBe(true);
        expect(still.box().className).toContain('border-dashed');
        type(still.input(), 'more', 'Enter');
        expect(still.onValueChange).not.toHaveBeenCalled();
    });

    it('binds a form field attrs', () => {
        const { container } = mount(
            <FormField label="Job tags" error="Something is wrong." required>
                {({ attrs }) => <TagInput {...attrs} value={[]} className="w-64" />}
            </FormField>,
        );
        const input = container.querySelector('[data-slot="tag-input-input"]')!;
        const label = container.querySelector('[data-slot="label"]')!;
        expect(input.getAttribute('aria-labelledby')).toBe(label.id);
        expect(input.id).toBeTruthy();
        expect(input.getAttribute('aria-invalid')).toBe('true');
        expect(input.getAttribute('aria-required')).toBe('true');
        expect(input.getAttribute('aria-describedby')).toBeTruthy();
        expect(
            container.querySelector('[data-slot="tag-input-box"]')?.getAttribute('aria-invalid'),
        ).toBe('true');
        expect(container.querySelector('[data-slot="tag-input"]')?.className).toContain('w-64');
    });

    it('draws no ring under reduced motion: the mark is behind motion-safe', () => {
        const { input, chipItems } = render({ value: ['warranty'] });
        type(input(), 'warranty', 'Enter');
        const ring = chipItems()[0]!
            .firstElementChild!.className.split(' ')
            .filter((c) => c.includes('ring'));
        expect(ring.length).toBeGreaterThan(0);
        expect(ring.every((c) => c.startsWith('motion-safe:'))).toBe(true);
    });

    it("runs a consumer's keydown first", () => {
        const seen: boolean[] = [];
        const { input } = render({ onKeyDown: (event) => seen.push(event.defaultPrevented) });
        type(input(), 'warranty', 'Enter');
        expect(seen).toEqual([false]);
    });
});

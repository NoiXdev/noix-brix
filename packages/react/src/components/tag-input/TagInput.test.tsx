import { act, cleanup, fireEvent, render as mount } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Dialog } from '../dialog';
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
        expect(live().textContent).toBe('Tags added: 2, refused: 1');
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
        expect(input().placeholder).toBe('Tags: 3 of 3');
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

    it('reports no search for the old term after a paste commits it inside the window', () => {
        vi.useFakeTimers();
        const onSearch = vi.fn();
        const { input, onValueChange } = render({ suggestions: [], serverFilter: true, onSearch });
        type(input(), 'wh');
        paste(input(), 'eel,brake-pads,');
        act(() => vi.advanceTimersByTime(250));
        expect(onValueChange).toHaveBeenLastCalledWith(['wheel', 'brake-pads']);
        expect(onSearch).not.toHaveBeenCalled();
    });

    it('reports no search for the old term after a paste leaves a refused part', () => {
        vi.useFakeTimers();
        const onSearch = vi.fn();
        const { input, onValueChange } = render({
            suggestions: [],
            serverFilter: true,
            validate,
            onSearch,
        });
        type(input(), 'wh');
        paste(input(), 'eel,Brake');
        act(() => vi.advanceTimersByTime(250));
        expect(onValueChange).toHaveBeenLastCalledWith(['wheel']);
        expect(input().value).toBe('Brake');
        expect(onSearch).not.toHaveBeenCalled();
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

    describe('after the review', () => {
        function press(el: Element, key: string, init: KeyboardEventInit = {}): KeyboardEvent {
            const event = new KeyboardEvent('keydown', {
                key,
                bubbles: true,
                cancelable: true,
                ...init,
            });
            act(() => {
                el.dispatchEvent(event);
            });
            return event;
        }

        it('splits and commits nothing while an input method composes', () => {
            const { input, onValueChange } = render({ separators: [',', '、'] });
            fireEvent.compositionStart(input());
            fireEvent.change(input(), { target: { value: 'brakes、wh' } });
            expect(onValueChange).not.toHaveBeenCalled();
            expect(input().value).toBe('brakes、wh');
            expect(press(input(), 'Enter', { isComposing: true }).defaultPrevented).toBe(false);
            expect(press(input(), ',', { isComposing: true }).defaultPrevented).toBe(false);
            expect(press(input(), 'Enter', { keyCode: 229 }).defaultPrevented).toBe(false);
            expect(onValueChange).not.toHaveBeenCalled();
            fireEvent.compositionEnd(input());
            expect(onValueChange).toHaveBeenCalledTimes(1);
            expect(onValueChange).toHaveBeenLastCalledWith(['brakes']);
            expect(input().value).toBe('wh');
        });

        it('ignores the Enter that Safari sends in the task of a compositionend', async () => {
            const { input, onValueChange } = render();
            fireEvent.compositionStart(input());
            fireEvent.change(input(), { target: { value: 'ブレーキ' } });
            fireEvent.compositionEnd(input());
            press(input(), 'Enter');
            expect(onValueChange).not.toHaveBeenCalled();
            await wait();
            press(input(), 'Enter');
            expect(onValueChange).toHaveBeenLastCalledWith(['ブレーキ']);
        });

        it('focuses the next removable tag after a removal, past a locked one', () => {
            const isLocked = (tag: string) => tag === 'booked-online';
            const first = render({ value: ['booked-online', 'warranty', 'e-bike'], isLocked });
            fireEvent.click(first.removeButtons()[0]!);
            expect(first.onValueChange).toHaveBeenLastCalledWith(['booked-online', 'e-bike']);
            expect(document.activeElement?.getAttribute('aria-label')).toBe('Remove tag e-bike');
            cleanup();
            const second = render({ value: ['booked-online', 'a', 'b', 'c'], isLocked });
            fireEvent.click(second.removeButtons()[0]!);
            expect(document.activeElement?.getAttribute('aria-label')).toBe('Remove tag b');
            cleanup();
            const last = render({ value: ['a', 'booked-online', 'b'], isLocked });
            fireEvent.click(last.removeButtons()[1]!);
            expect(document.activeElement?.getAttribute('aria-label')).toBe('Remove tag a');
        });

        it('announces one duplicate or refused tag that arrives by input as a key does', async () => {
            const { input, live, onValueChange, onRefusalChange } = render({
                value: ['warranty'],
                validate,
            });
            type(input(), 'warranty,');
            await wait();
            expect(onValueChange).not.toHaveBeenCalled();
            expect(input().value).toBe('warranty');
            expect(live().textContent).toBe('warranty is already a tag.');
            type(input(), 'Rush!,');
            await wait();
            expect(onRefusalChange).toHaveBeenLastCalledWith(
                'Tags take lowercase letters, digits and dashes.',
            );
            expect(live().textContent).not.toContain('refused');
        });

        it('leaves an empty Enter and a chord to the form, and takes Enter with text', () => {
            const { input, onValueChange } = render();
            expect(press(input(), 'Enter').defaultPrevented).toBe(false);
            type(input(), 'warranty');
            expect(press(input(), 'Enter', { metaKey: true }).defaultPrevented).toBe(false);
            expect(press(input(), 'Enter', { ctrlKey: true }).defaultPrevented).toBe(false);
            expect(onValueChange).not.toHaveBeenCalled();
            expect(press(input(), 'Enter').defaultPrevented).toBe(true);
            expect(onValueChange).toHaveBeenLastCalledWith(['warranty']);
            expect(press(input(), 'Enter', { repeat: true }).defaultPrevented).toBe(true);
            expect(onValueChange).toHaveBeenCalledTimes(1);
        });

        it('leaves Enter to the form when read only and at max alike', () => {
            const still = render({ value: ['warranty'], readonly: true });
            expect(press(still.input(), 'Enter').defaultPrevented).toBe(false);
            cleanup();
            const full = render({ value: ['warranty'], max: 1 });
            expect(press(full.input(), 'Enter').defaultPrevented).toBe(false);
        });

        it('takes no separator pressed with Ctrl or Meta, but takes one typed with AltGr', () => {
            const { input, onValueChange } = render();
            type(input(), 'warranty');
            expect(press(input(), ',', { metaKey: true }).defaultPrevented).toBe(false);
            expect(press(input(), ',', { ctrlKey: true }).defaultPrevented).toBe(false);
            expect(onValueChange).not.toHaveBeenCalled();
            press(input(), ',', { ctrlKey: true, altKey: true });
            expect(onValueChange).toHaveBeenLastCalledWith(['warranty']);
        });

        it('removes one tag per press of a held Backspace', () => {
            const { input, onValueChange } = render({ value: ['a', 'b', 'c'] });
            press(input(), 'Backspace');
            press(input(), 'Backspace', { repeat: true });
            press(input(), 'Backspace', { repeat: true });
            expect(onValueChange).toHaveBeenCalledTimes(1);
            expect(onValueChange).toHaveBeenLastCalledWith(['a', 'b']);
        });

        it('reads a 20 000-line paste quickly and adds at most 200 of it, saying so', async () => {
            const { input, live, onValueChange } = render({ value: ['part-0'] });
            const lines = Array.from({ length: 20_000 }, (_, i) => `part-${i}`).join('\n');
            const start = performance.now();
            paste(input(), lines);
            // Measured on an idle machine in well under a tenth of this bound.
            expect(performance.now() - start).toBeLessThan(2000);
            expect(onValueChange.mock.calls.at(-1)![0]).toHaveLength(201);
            await wait();
            expect(live().textContent).toBe(
                'Tags added: 200, refused: 1. 19799 more not read: one paste adds at most 200.',
            );
        });

        it('keeps the duplicate mark on the tag it points at when the value changes', () => {
            function Moving() {
                const [value, setValue] = useState(['warranty', 'e-bike']);
                return (
                    <>
                        <button type="button" onClick={() => setValue(['e-bike'])}>
                            drop
                        </button>
                        <TagInput value={value} onValueChange={setValue} />
                    </>
                );
            }
            const { container, getByText } = mount(<Moving />);
            const field = container.querySelector<HTMLInputElement>(
                '[data-slot="tag-input-input"]',
            )!;
            type(field, 'warranty', 'Enter');
            fireEvent.click(getByText('drop'));
            const chip = container.querySelector(
                '[data-slot="tag-input-chips"] li',
            )!.firstElementChild!;
            expect(chip.className).not.toContain('motion-safe:ring-warning');
        });

        it('leaves focus alone when a controlled parent refuses a removal', () => {
            function Refusing() {
                const [count, setCount] = useState(0);
                return (
                    <>
                        <button type="button" onClick={() => setCount(count + 1)}>
                            {`render ${count}`}
                        </button>
                        <TagInput value={['warranty', 'e-bike']} onValueChange={() => undefined} />
                    </>
                );
            }
            const { getByText } = mount(<Refusing />);
            fireEvent.click(document.querySelector('[aria-label="Remove tag warranty"]')!);
            const other = getByText('render 0');
            other.focus();
            fireEvent.click(other);
            expect(document.activeElement).toBe(getByText('render 1'));
        });

        it('cancels the debounced search when the panel closes', () => {
            vi.useFakeTimers();
            const onSearch = vi.fn();
            const { input } = render({ suggestions: [], serverFilter: true, onSearch });
            type(input(), 'wh', 'Enter');
            act(() => vi.advanceTimersByTime(300));
            expect(onSearch).not.toHaveBeenCalled();
        });

        it('takes no readOnly, because the field spells it readonly', () => {
            // @ts-expect-error The DOM spelling would be overwritten by the field's own.
            const { input } = render({ readOnly: true, value: ['warranty'] });
            expect(input().readOnly).toBe(false);
        });

        it('closes the panel and keeps a Dialog open on one Escape, and closes it on the next', async () => {
            const asked: boolean[] = [];
            function InDialog() {
                const [open, setOpen] = useState(true);
                const [value, setValue] = useState<string[]>([]);
                return (
                    <Dialog
                        open={open}
                        onOpenChange={(next) => {
                            asked.push(next);
                            setOpen(next);
                        }}
                        title="Job"
                    >
                        <TagInput
                            value={value}
                            onValueChange={setValue}
                            suggestions={suggestions}
                        />
                    </Dialog>
                );
            }
            mount(<InDialog />);
            await wait(20);
            const field = document.querySelector<HTMLInputElement>(
                '[data-slot="tag-input-input"]',
            )!;
            fireEvent.change(field, { target: { value: 'wh' } });
            await wait(20);
            expect(field.getAttribute('aria-expanded')).toBe('true');
            press(field, 'Escape');
            await wait(20);
            expect(field.getAttribute('aria-expanded')).toBe('false');
            expect(asked).toEqual([]);
            press(field, 'Escape');
            await wait(20);
            expect(asked).toEqual([false]);
        });

        it('closes the panel when ArrowLeft leaves the input for a chip', () => {
            const { input, removeButtons } = render({ value: ['warranty'], suggestions });
            press(input(), 'ArrowDown');
            expect(input().getAttribute('aria-expanded')).toBe('true');
            press(input(), 'ArrowLeft');
            expect(document.activeElement).toBe(removeButtons()[0]);
            expect(input().getAttribute('aria-expanded')).toBe('false');
        });

        it('closes the panel from a chip on one Escape inside a Dialog, and the dialog next', async () => {
            const asked: boolean[] = [];
            function InDialog() {
                const [open, setOpen] = useState(true);
                const [value, setValue] = useState<string[]>(['warranty']);
                return (
                    <Dialog
                        open={open}
                        onOpenChange={(next) => {
                            asked.push(next);
                            setOpen(next);
                        }}
                        title="Job"
                    >
                        <TagInput
                            value={value}
                            onValueChange={setValue}
                            suggestions={suggestions}
                        />
                    </Dialog>
                );
            }
            mount(<InDialog />);
            await wait(20);
            const field = document.querySelector<HTMLInputElement>(
                '[data-slot="tag-input-input"]',
            )!;
            press(field, 'ArrowDown');
            await wait(20);
            expect(field.getAttribute('aria-expanded')).toBe('true');
            const chip = document.querySelector<HTMLButtonElement>(
                '[data-slot="tag-input-chips"] li button',
            )!;
            act(() => chip.focus());
            press(chip, 'Escape');
            await wait(20);
            expect(field.getAttribute('aria-expanded')).toBe('false');
            expect(asked).toEqual([]);
            press(chip, 'Escape');
            await wait(20);
            expect(asked).toEqual([false]);
        });

        it('cancels the repeats of the Enter that adds the last allowed tag, so it never submits', () => {
            let submitted = 0;
            function InForm() {
                const [value, setValue] = useState<string[]>(['warranty']);
                return (
                    <form
                        onSubmit={(event) => event.preventDefault()}
                        // The browser's implicit submission: an Enter nobody cancelled submits.
                        onKeyDown={(event) => {
                            if (event.key === 'Enter' && !event.defaultPrevented) submitted++;
                        }}
                    >
                        <TagInput value={value} onValueChange={setValue} max={2} />
                    </form>
                );
            }
            const { container } = mount(<InForm />);
            const field = container.querySelector<HTMLInputElement>(
                '[data-slot="tag-input-input"]',
            )!;
            fireEvent.change(field, { target: { value: 'brakes' } });
            expect(press(field, 'Enter').defaultPrevented).toBe(true);
            expect(container.querySelectorAll('[data-slot="tag-input-chips"] li')).toHaveLength(2);
            expect(press(field, 'Enter', { repeat: true }).defaultPrevented).toBe(true);
            expect(press(field, 'Enter', { repeat: true }).defaultPrevented).toBe(true);
            expect(submitted).toBe(0);
        });
    });
    describe('commitOnTab', () => {
        const benchRule = (tag: string) =>
            tag === 'wheel-true' ? 'That job is not on this bench.' : undefined;

        function press(el: Element, key: string, init: KeyboardEventInit = {}): KeyboardEvent {
            const event = new KeyboardEvent('keydown', {
                key,
                bubbles: true,
                cancelable: true,
                ...init,
            });
            act(() => {
                el.dispatchEvent(event);
            });
            return event;
        }

        const panel = (container: HTMLElement) =>
            container.querySelector('[data-slot="tag-input-panel"]');

        it('is off by default: Tab closes the panel and commits nothing', () => {
            const { input, container, onValueChange } = render({ suggestions });
            type(input(), 'wh', 'ArrowDown');
            expect(panel(container)).not.toBeNull();
            expect(press(input(), 'Tab').defaultPrevented).toBe(false);
            expect(onValueChange).not.toHaveBeenCalled();
            expect(panel(container)).toBeNull();
            expect(input().value).toBe('wh');
        });

        it('chooses the highlighted suggestion, as Enter does, and keeps focus', () => {
            const { input, container, onValueChange } = render({ suggestions, commitOnTab: true });
            type(input(), 'wh', 'ArrowDown');
            fireEvent.keyDown(input(), { key: 'ArrowDown' });
            expect(press(input(), 'Tab').defaultPrevented).toBe(true);
            expect(onValueChange).toHaveBeenCalledTimes(1);
            expect(onValueChange).toHaveBeenLastCalledWith(['wheel-build']);
            expect(input().value).toBe('');
            expect(panel(container)).toBeNull();
        });

        it('commits the typed text, as Enter does, with no suggestion highlighted', async () => {
            const { input, container, live, onValueChange } = render({
                suggestions,
                commitOnTab: true,
                validate,
                normalise: (tag) => tag.toLowerCase(),
            });
            type(input(), ' Wh ');
            expect(panel(container)).not.toBeNull();
            expect(press(input(), 'Tab').defaultPrevented).toBe(true);
            expect(onValueChange).toHaveBeenCalledTimes(1);
            expect(onValueChange).toHaveBeenLastCalledWith(['wh']);
            expect(input().value).toBe('');
            expect(panel(container)).toBeNull();
            await wait();
            expect(live().textContent).toBe('Tag wh added');
        });

        it('lets Tab move on when nothing was added, and still says why', () => {
            vi.useFakeTimers();
            const { input, container, chipItems, onValueChange, onRefusalChange } = render({
                value: ['warranty'],
                commitOnTab: true,
                validate,
            });
            expect(press(input(), 'Tab').defaultPrevented).toBe(false);
            type(input(), 'Rush!');
            expect(press(input(), 'Tab').defaultPrevented).toBe(false);
            expect(onRefusalChange).toHaveBeenCalledTimes(1);
            expect(onRefusalChange).toHaveBeenLastCalledWith(
                'Tags take lowercase letters, digits and dashes.',
            );
            expect(input().value).toBe('Rush!');
            type(input(), 'warranty');
            expect(press(input(), 'Tab').defaultPrevented).toBe(false);
            expect(container.querySelector('[data-slot="tag-input-status"]')?.textContent).toBe(
                'warranty is already a tag.',
            );
            expect(chipItems()[0]!.firstElementChild!.className).toContain(
                'motion-safe:ring-warning',
            );
            expect(input().value).toBe('warranty');
            expect(onValueChange).not.toHaveBeenCalled();
        });

        it('lets Tab move on when the field is read only, disabled or full', () => {
            for (const props of [{ readonly: true }, { disabled: true }, { max: 1 }]) {
                const { input, onValueChange } = render({
                    value: ['warranty'],
                    commitOnTab: true,
                    ...props,
                });
                type(input(), 'brakes');
                expect(press(input(), 'Tab').defaultPrevented).toBe(false);
                expect(onValueChange).not.toHaveBeenCalled();
                cleanup();
            }
        });

        it('cancels only the Tab that added: the field full after it lets the next one go', () => {
            const { input, onValueChange } = render({ commitOnTab: true, max: 1 });
            type(input(), 'brakes');
            expect(press(input(), 'Tab').defaultPrevented).toBe(true);
            expect(onValueChange).toHaveBeenLastCalledWith(['brakes']);
            expect(press(input(), 'Tab').defaultPrevented).toBe(false);
        });

        it('takes no repeat, no modified Tab and no Tab while an input method composes', async () => {
            const { input, onValueChange } = render({ commitOnTab: true });
            type(input(), 'brakes');
            for (const init of [
                { repeat: true },
                { shiftKey: true },
                { ctrlKey: true },
                { metaKey: true },
                { altKey: true },
                { isComposing: true },
                { keyCode: 229 },
            ]) {
                expect(press(input(), 'Tab', init).defaultPrevented).toBe(false);
            }
            expect(onValueChange).not.toHaveBeenCalled();
            expect(input().value).toBe('brakes');
            fireEvent.compositionStart(input());
            expect(press(input(), 'Tab').defaultPrevented).toBe(false);
            fireEvent.compositionEnd(input());
            expect(press(input(), 'Tab').defaultPrevented).toBe(false);
            expect(onValueChange).not.toHaveBeenCalled();
            await wait();
            expect(press(input(), 'Tab').defaultPrevented).toBe(true);
            expect(onValueChange).toHaveBeenLastCalledWith(['brakes']);
        });

        it('keeps focus with commitOnBlur when the Tab added, and judges once when it did not', async () => {
            const { input, onValueChange, onRefusalChange } = render({
                suggestions,
                commitOnTab: true,
                commitOnBlur: true,
                validate: benchRule,
            });
            type(input(), 'brakes');
            expect(press(input(), 'Tab').defaultPrevented).toBe(true);
            expect(onValueChange).toHaveBeenLastCalledWith(['brakes']);

            // A refused row: the blur that follows in the same keystroke commits nothing more.
            type(input(), 'wh', 'ArrowDown');
            expect(press(input(), 'Tab').defaultPrevented).toBe(false);
            fireEvent.blur(input());
            expect(onRefusalChange).toHaveBeenCalledTimes(1);
            expect(onRefusalChange).toHaveBeenLastCalledWith('That job is not on this bench.');
            expect(onValueChange).toHaveBeenCalledTimes(1);
            expect(input().value).toBe('wh');

            // A later blur, in a keystroke of its own, follows its own rule again.
            await wait();
            fireEvent.blur(input());
            expect(onValueChange).toHaveBeenLastCalledWith(['brakes', 'wh']);
        });

        it('refuses once in a keystroke whose Tab and blur both judge the text', async () => {
            const { input, live, onRefusalChange } = render({
                commitOnTab: true,
                commitOnBlur: true,
                validate,
            });
            type(input(), 'Rush!');
            const watched: string[] = [];
            const observer = new MutationObserver(() => {
                if (live().textContent) watched.push(live().textContent!);
            });
            observer.observe(live(), { childList: true, characterData: true, subtree: true });
            expect(press(input(), 'Tab').defaultPrevented).toBe(false);
            fireEvent.blur(input());
            expect(onRefusalChange).toHaveBeenCalledTimes(1);
            type(input(), 'warranty', 'Enter');
            await wait();
            type(input(), 'warranty');
            press(input(), 'Tab');
            fireEvent.blur(input());
            await wait();
            await wait();
            observer.disconnect();
            expect(watched.filter((said) => said === 'warranty is already a tag.')).toHaveLength(1);
        });

        it("runs a consumer's keydown first", () => {
            const seen: boolean[] = [];
            const { input } = render({
                commitOnTab: true,
                onKeyDown: (event) => seen.push(event.defaultPrevented),
            });
            type(input(), 'brakes');
            const tab = press(input(), 'Tab');
            expect(seen).toEqual([false]);
            expect(tab.defaultPrevented).toBe(true);
        });
    });
});

describe('TagInput types', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it("takes no autoComplete or role, which it writes over a consumer's", () => {
        const written: Partial<Parameters<typeof TagInput>[0]>[] = [
            // @ts-expect-error — the input writes its own `autoComplete`
            { autoComplete: 'on' },
            // @ts-expect-error — the input writes its own `role`
            { role: 'textbox' },
        ];
        expect(written).toHaveLength(2);
    });
});

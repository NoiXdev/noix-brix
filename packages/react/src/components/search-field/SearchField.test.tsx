import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FormField } from '../form-field';
import { SearchField } from './SearchField';

afterEach(cleanup);

const slot = (container: HTMLElement, name: string): HTMLElement | null =>
    container.querySelector(`[data-slot="${name}"]`);

/** A field under a parent that owns the text, with every search it asks for recorded. */
function Harness(props: { start?: string; debounce?: number; disabled?: boolean }) {
    const [text, setText] = useState(props.start ?? '');
    return (
        <>
            <SearchField
                value={text}
                onValueChange={setText}
                onSearch={(query) => searches.push(query)}
                label="Search parts"
                debounce={props.debounce}
                disabled={props.disabled}
            />
            <output data-testid="text">{text}</output>
        </>
    );
}

let searches: string[] = [];
const input = (container: HTMLElement) => container.querySelector('input') as HTMLInputElement;
const text = (container: HTMLElement) =>
    container.querySelector('[data-testid="text"]')!.textContent;

describe('SearchField', () => {
    beforeEach(() => {
        searches = [];
        vi.useFakeTimers();
    });
    afterEach(() => vi.useRealTimers());

    it('draws a search input in the field box, named by its label', () => {
        const { container } = render(
            <SearchField label="Search parts" placeholder="Search parts" />,
        );
        const box = slot(container, 'search-field')!;
        expect(box).toBe(container.firstElementChild);
        const field = input(container);
        expect(field.type).toBe('search');
        expect(field.getAttribute('data-slot')).toBe('search-field-input');
        expect(field.getAttribute('aria-label')).toBe('Search parts');
        expect(field.placeholder).toBe('Search parts');
        for (const cls of [
            'border-muted-foreground',
            'dark:bg-input/30',
            'focus-within:ring-2',
            'focus-within:ring-ring',
            'focus-within:ring-offset-2',
            'focus-within:ring-offset-background',
            'aria-invalid:border-destructive',
            'h-8',
            'ps-[9px]',
            'pe-1',
            'text-[13px]',
        ])
            expect(box.classList.contains(cls), cls).toBe(true);
        const icon = slot(container, 'search-field-icon')!;
        expect(icon.getAttribute('aria-hidden')).toBe('true');
        expect(icon.querySelector('svg')).not.toBeNull();
    });

    it('emits after the debounce', () => {
        const { container } = render(<Harness />);
        fireEvent.change(input(container), { target: { value: 'chain' } });
        expect(text(container)).toBe('chain');
        act(() => void vi.advanceTimersByTime(249));
        expect(searches).toEqual([]);
        act(() => void vi.advanceTimersByTime(1));
        expect(searches).toEqual(['chain']);
    });

    it('waits for the last key, and takes its own debounce', () => {
        const { container } = render(<Harness debounce={400} />);
        fireEvent.change(input(container), { target: { value: 'ch' } });
        act(() => void vi.advanceTimersByTime(300));
        fireEvent.change(input(container), { target: { value: 'chain' } });
        act(() => void vi.advanceTimersByTime(399));
        expect(searches).toEqual([]);
        act(() => void vi.advanceTimersByTime(1));
        expect(searches).toEqual(['chain']);
    });

    it('emits at once on Enter', () => {
        const { container } = render(<Harness />);
        fireEvent.change(input(container), { target: { value: 'chain 11' } });
        fireEvent.keyDown(input(container), { key: 'Enter' });
        expect(searches).toEqual(['chain 11']);
        act(() => void vi.advanceTimersByTime(500));
        expect(searches).toEqual(['chain 11']);
    });

    it('clears on the first Escape and leaves the second', () => {
        const parent = vi.fn();
        const { container } = render(
            <div onKeyDown={parent}>
                <Harness />
            </div>,
        );
        fireEvent.change(input(container), { target: { value: 'chain' } });
        const first = fireEvent.keyDown(input(container), { key: 'Escape' });
        expect(first).toBe(false); // the default was prevented
        expect(parent).not.toHaveBeenCalled();
        expect(text(container)).toBe('');
        expect(searches).toEqual(['']);
        act(() => void vi.advanceTimersByTime(500));
        expect(searches).toEqual(['']);

        const second = fireEvent.keyDown(input(container), { key: 'Escape' });
        expect(second).toBe(true);
        expect(parent).toHaveBeenCalledTimes(1);
        expect(searches).toEqual(['']);
    });

    it('does nothing while an input method composes', () => {
        const { container } = render(<Harness start="chain" />);
        fireEvent.keyDown(input(container), { key: 'Enter', isComposing: true });
        fireEvent.keyDown(input(container), { key: 'Escape', keyCode: 229 });
        expect(searches).toEqual([]);
        expect(text(container)).toBe('chain');
    });

    it('waits for the composition to end before it searches', () => {
        const { container } = render(<Harness />);
        const field = input(container);
        fireEvent.compositionStart(field);
        fireEvent.change(field, { target: { value: 'ké' } });
        act(() => void vi.advanceTimersByTime(500));
        expect(searches).toEqual([]);
        fireEvent.compositionEnd(field);
        act(() => void vi.advanceTimersByTime(250));
        expect(searches).toEqual(['ké']);
    });

    it('ignores a held key', () => {
        const { container } = render(<Harness start="chain" />);
        fireEvent.keyDown(input(container), { key: 'Escape', repeat: true });
        fireEvent.keyDown(input(container), { key: 'Enter', repeat: true });
        expect(searches).toEqual([]);
        expect(text(container)).toBe('chain');
    });

    it('draws the clear button only with a value', () => {
        const { container } = render(<Harness />);
        expect(slot(container, 'search-field-clear')).toBeNull();
        fireEvent.change(input(container), { target: { value: 'b' } });
        expect(slot(container, 'search-field-clear')).not.toBeNull();
    });

    it('names the clear button, and clears, searches and focuses on a press', () => {
        const { container } = render(<Harness start="chain" />);
        const clear = slot(container, 'search-field-clear')!;
        expect(clear.getAttribute('aria-label')).toBe('Clear search');
        expect(clear.getAttribute('type')).toBe('button');
        fireEvent.click(clear);
        expect(text(container)).toBe('');
        expect(searches).toEqual(['']);
        expect(document.activeElement).toBe(input(container));
        expect(slot(container, 'search-field-clear')).toBeNull();
    });

    it('keeps its own text without a value', () => {
        const changes: string[] = [];
        const { container } = render(
            <SearchField
                label="Search parts"
                defaultValue="tu"
                onValueChange={(next) => changes.push(next)}
                onSearch={(query) => searches.push(query)}
            />,
        );
        expect(input(container).value).toBe('tu');
        fireEvent.change(input(container), { target: { value: 'tube' } });
        expect(changes).toEqual(['tube']);
        expect(input(container).value).toBe('tube');
        fireEvent.keyDown(input(container), { key: 'Escape' });
        expect(input(container).value).toBe('');
        expect(searches).toEqual(['']);
    });

    it("takes FormField's attrs", () => {
        const { container } = render(
            <FormField label="Find a customer" error="Type a name.">
                {({ attrs }) => <SearchField {...attrs} />}
            </FormField>,
        );
        const field = input(container);
        const box = slot(container, 'search-field')!;
        expect(field.id).toBeTruthy();
        expect(container.querySelector('label')!.getAttribute('for')).toBe(field.id);
        expect(field.getAttribute('aria-describedby')).toContain('-error');
        expect(field.getAttribute('aria-invalid')).toBe('true');
        expect(box.getAttribute('aria-invalid')).toBe('true');
        expect(box.getAttribute('id')).toBeNull();
    });

    /** A field whose props the case changes, with every search it asks for recorded. */
    function Live(props: Partial<Parameters<typeof SearchField>[0]> & { refuse?: boolean }) {
        const { refuse, ...rest } = props;
        const [text, setText] = useState(String(props.value ?? ''));
        return (
            <SearchField
                label="Search parts"
                onSearch={(query) => searches.push(query)}
                {...rest}
                value={refuse ? String(props.value ?? '') : text}
                onValueChange={setText}
            />
        );
    }

    it('drops a pending search when the text is changed from outside', () => {
        const { container, rerender } = render(<Live value="" refuse />);
        fireEvent.change(input(container), { target: { value: 'brake' } });
        rerender(<Live value="" refuse />);
        act(() => void vi.advanceTimersByTime(500));
        expect(searches).toEqual([]);
    });

    /** A field under a parent that answers its typing with `answer(typed, held)`. */
    function Answered({ answer }: { answer: (typed: string, held: string) => string }) {
        const [text, setText] = useState('');
        return (
            <>
                <SearchField
                    label="Search parts"
                    value={text}
                    onValueChange={(next) => setText((held) => answer(next, held))}
                    onSearch={(query) => searches.push(query)}
                />
                <output data-testid="text">{text}</output>
                <button type="button" data-testid="reset" onClick={() => setText('')} />
            </>
        );
    }

    it('searches the text a parent echoes', () => {
        const { container } = render(<Answered answer={(typed) => typed} />);
        fireEvent.change(input(container), { target: { value: 'brake' } });
        act(() => void vi.advanceTimersByTime(250));
        expect(searches).toEqual(['brake']);
    });

    it('searches the text a parent rewrites it to, once', () => {
        const { container } = render(<Answered answer={(typed) => typed.toUpperCase()} />);
        fireEvent.change(input(container), { target: { value: 'brake' } });
        expect(text(container)).toBe('BRAKE');
        act(() => void vi.advanceTimersByTime(250));
        expect(searches).toEqual(['BRAKE']);
        act(() => void vi.advanceTimersByTime(1000));
        expect(searches).toEqual(['BRAKE']);
    });

    it('does not search when a parent refuses the change', () => {
        const { container } = render(<Answered answer={(_typed, held) => held} />);
        fireEvent.change(input(container), { target: { value: 'brake' } });
        expect(input(container).value).toBe('');
        act(() => void vi.advanceTimersByTime(1000));
        expect(searches).toEqual([]);
    });

    it('does not search a refusal when something renders the field afterwards', () => {
        const { container, rerender } = render(<Answered answer={(_typed, held) => held} />);
        fireEvent.change(input(container), { target: { value: 'brake' } });
        rerender(<Answered answer={(_typed, held) => held} />);
        act(() => void vi.advanceTimersByTime(1000));
        expect(searches).toEqual([]);
    });

    it('drops the search a rewrite waits with when the parent resets it', () => {
        const { container } = render(<Answered answer={(typed) => typed.toUpperCase()} />);
        fireEvent.change(input(container), { target: { value: 'brake' } });
        act(() => void vi.advanceTimersByTime(100));
        fireEvent.click(container.querySelector('[data-testid="reset"]')!);
        act(() => void vi.advanceTimersByTime(1000));
        expect(searches).toEqual([]);
    });

    it('drops a pending search when the field is disabled', () => {
        const { container, rerender } = render(<Live />);
        fireEvent.change(input(container), { target: { value: 'brake' } });
        rerender(<Live disabled />);
        act(() => void vi.advanceTimersByTime(500));
        expect(searches).toEqual([]);
    });

    it('drops a pending search when the field turns read-only', () => {
        const { container, rerender } = render(<Live />);
        fireEvent.change(input(container), { target: { value: 'brake' } });
        rerender(<Live readOnly />);
        act(() => void vi.advanceTimersByTime(500));
        expect(searches).toEqual([]);
    });

    it('drops a pending search when it is unmounted', () => {
        const { container, unmount } = render(<Live />);
        fireEvent.change(input(container), { target: { value: 'brake' } });
        unmount();
        act(() => void vi.advanceTimersByTime(500));
        expect(searches).toEqual([]);
    });

    it('keeps a pending search while the text is its own', () => {
        const { container, rerender } = render(<Live />);
        fireEvent.change(input(container), { target: { value: 'brake' } });
        rerender(<Live placeholder="Search parts" />);
        act(() => void vi.advanceTimersByTime(250));
        expect(searches).toEqual(['brake']);
    });

    it('cannot be cleared while read-only, and still searches on Enter', () => {
        const { container } = render(<Live value="brake" readOnly />);
        const field = input(container);
        expect(field.readOnly).toBe(true);
        expect(slot(container, 'search-field-clear')).toBeNull();
        expect(fireEvent.keyDown(field, { key: 'Escape' })).toBe(true);
        expect(field.value).toBe('brake');
        fireEvent.keyDown(field, { key: 'Enter' });
        expect(searches).toEqual(['brake']);
    });

    it('searches once, later, with no debounce', () => {
        const { container } = render(<Live debounce={0} />);
        fireEvent.change(input(container), { target: { value: 'b' } });
        fireEvent.change(input(container), { target: { value: 'br' } });
        expect(searches).toEqual([]);
        act(() => void vi.advanceTimersByTime(0));
        expect(searches).toEqual(['br']);
    });

    it('fades and stops while disabled', () => {
        const { container } = render(<Harness start="chain" disabled />);
        const box = slot(container, 'search-field')!;
        expect(box.classList.contains('opacity-50')).toBe(true);
        expect(box.getAttribute('data-disabled')).toBe('');
        expect(input(container).disabled).toBe(true);
        expect(slot(container, 'search-field-clear')).toBeNull();
    });

    it('puts className and style on the box and every other prop on the input', () => {
        const { container } = render(
            <SearchField className="w-64" style={{ margin: 1 }} name="q" data-testid="parts" />,
        );
        const box = slot(container, 'search-field')!;
        expect(box.classList.contains('w-64')).toBe(true);
        expect(box.style.margin).toBe('1px');
        const field = input(container);
        expect(field.name).toBe('q');
        expect(field.getAttribute('data-testid')).toBe('parts');
        expect(field.classList.contains('w-64')).toBe(false);
    });

    it("runs the consumer's key handler first", () => {
        const order: string[] = [];
        const { container } = render(
            <SearchField
                defaultValue="chain"
                onKeyDown={(event) => order.push(`consumer ${String(event.defaultPrevented)}`)}
                onSearch={(query) => order.push(`search ${query}`)}
            />,
        );
        fireEvent.keyDown(input(container), { key: 'Enter' });
        expect(order).toEqual(['consumer false', 'search chain']);
    });

    it("takes an Escape that clears before every handler, a consumer's included", () => {
        const order: string[] = [];
        const { container } = render(
            <SearchField
                defaultValue="chain"
                onKeyDown={(event) => order.push(`consumer ${String(event.defaultPrevented)}`)}
                onSearch={(query) => order.push(`search '${query}'`)}
            />,
        );
        fireEvent.keyDown(input(container), { key: 'Escape' });
        expect(order).toEqual(["search ''", 'consumer true']);
    });

    it('draws a glyph of the caller in place of the magnifier', () => {
        const { container } = render(<SearchField icon={<svg data-testid="own" />} />);
        const icon = slot(container, 'search-field-icon')!;
        expect(icon.querySelector('[data-testid="own"]')).not.toBeNull();
        expect(icon.querySelectorAll('svg')).toHaveLength(1);
    });
});

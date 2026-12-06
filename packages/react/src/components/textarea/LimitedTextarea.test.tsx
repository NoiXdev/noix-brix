import { useState } from 'react';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LimitedTextarea } from './LimitedTextarea';

afterEach(cleanup);

const area = (container: HTMLElement): HTMLTextAreaElement =>
    container.querySelector('textarea') as HTMLTextAreaElement;
const counterOf = (container: HTMLElement): HTMLElement =>
    container.querySelector('[data-testid="text-limit-counter"]') as HTMLElement;
const classesOf = (container: HTMLElement): string[] => Array.from(area(container).classList);

describe('LimitedTextarea', () => {
    it('forwards props to the textarea', () => {
        const { container } = render(
            <LimitedTextarea
                value=""
                limit={10}
                data-testid="job-notes"
                id="notes"
                rows={4}
                className="extra"
            />,
        );
        const textarea = area(container);
        expect(textarea.getAttribute('data-testid')).toBe('job-notes');
        expect(textarea.id).toBe('notes');
        expect(textarea.getAttribute('rows')).toBe('4');
        expect(classesOf(container)).toContain('extra');
        expect(container.firstElementChild?.tagName).toBe('DIV');
        expect(container.firstElementChild?.hasAttribute('data-testid')).toBe(false);
        expect(container.firstElementChild?.hasAttribute('id')).toBe(false);
    });

    it('reports a typed value like Textarea, and keeps it when uncontrolled', () => {
        const onValueChange = vi.fn();
        const { container } = render(<LimitedTextarea limit={20} onValueChange={onValueChange} />);
        fireEvent.change(area(container), { target: { value: 'True the wheel' } });
        expect(onValueChange).toHaveBeenCalledWith('True the wheel');
        expect(area(container).value).toBe('True the wheel');
        expect(counterOf(container).textContent).toContain('14 / 20');
    });

    it('still runs a consumer onChange as well', () => {
        const onChange = vi.fn();
        const { container } = render(<LimitedTextarea limit={20} onChange={onChange} />);
        fireEvent.change(area(container), { target: { value: 'x' } });
        expect(onChange).toHaveBeenCalledTimes(1);
    });

    it('shows the parent value and counts it when the parent refuses a change', () => {
        const onValueChange = vi.fn();
        const { container } = render(
            <LimitedTextarea value="abc" limit={5} onValueChange={onValueChange} />,
        );
        fireEvent.change(area(container), { target: { value: 'abcdefgh' } });
        expect(onValueChange).toHaveBeenCalledWith('abcdefgh');
        expect(area(container).value).toBe('abc');
        expect(counterOf(container).getAttribute('data-state')).toBe('ok');
        expect(counterOf(container).textContent).toContain('3 / 5');
        expect(area(container).hasAttribute('aria-invalid')).toBe(false);
    });

    it('follows an accepted change, counter included, without moving the caret', () => {
        function Parent() {
            const [value, setValue] = useState('Chain worn');
            return <LimitedTextarea value={value} onValueChange={setValue} limit={11} />;
        }
        const { container } = render(<Parent />);
        const textarea = area(container);
        textarea.focus();
        Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(
            textarea,
            'Chain Xworn',
        );
        textarea.setSelectionRange(7, 7);
        textarea.dispatchEvent(new Event('input', { bubbles: true }));
        expect(textarea.value).toBe('Chain Xworn');
        expect(textarea.selectionStart).toBe(7);
        expect(counterOf(container).getAttribute('data-state')).toBe('reached');
    });

    it('a long value stays whole', () => {
        const long = 'x'.repeat(30);
        const { container } = render(<LimitedTextarea value={long} limit={10} />);
        expect(area(container).hasAttribute('maxlength')).toBe(false);
        expect(area(container).value).toBe(long);
        expect(counterOf(container).getAttribute('data-state')).toBe('over');
    });

    it('washes the field in the warning role at the limit', () => {
        const { container } = render(<LimitedTextarea value="abcde" limit={5} />);
        expect(classesOf(container)).toContain('bg-warning/10');
        expect(counterOf(container).getAttribute('data-state')).toBe('reached');
    });

    it('takes the destructive border but keeps the wash over the limit', () => {
        const { container } = render(<LimitedTextarea value="abcdef" limit={5} />);
        const classes = classesOf(container);
        expect(classes).toContain('bg-warning/10');
        expect(classes).toContain('border-destructive');
        expect(classes).not.toContain('border-warning');
    });

    it('lets the host class win over a state class', () => {
        const { container } = render(
            <LimitedTextarea value="abcde" limit={5} className="bg-card" />,
        );
        const classes = classesOf(container);
        expect(classes).toContain('bg-card');
        expect(classes).not.toContain('bg-warning/10');
    });

    it('stays plain below the limit and without a limit', () => {
        const below = render(<LimitedTextarea value="abc" limit={5} />);
        expect(classesOf(below.container)).not.toContain('bg-warning/10');
        cleanup();

        const none = render(<LimitedTextarea value={'x'.repeat(50)} limit={null} />);
        expect(classesOf(none.container)).not.toContain('bg-warning/10');
        expect(none.container.querySelector('[data-testid="text-limit-counter"]')).toBeNull();
    });

    it('counts code points, not UTF-16 units', () => {
        const { container } = render(<LimitedTextarea value="😀😀" limit={2} />);
        expect(counterOf(container).getAttribute('data-state')).toBe('reached');
    });

    it('does not count surrounding whitespace, which the server trims', () => {
        const value = `  ${'a'.repeat(10)}\n`;
        const { container } = render(<LimitedTextarea value={value} limit={10} />);
        expect(counterOf(container).getAttribute('data-state')).toBe('reached');
        expect(container.textContent).toContain('10 / 10');
        expect(area(container).value).toBe(value);
    });

    it('lets the wrapper shrink, so that one long word cannot widen its grid parent', () => {
        const { container } = render(<LimitedTextarea value="" limit={10} />);
        expect(Array.from(container.firstElementChild!.classList)).toContain('min-w-0');
    });

    it('keeps aria-invalid when the host sets it', () => {
        const { container } = render(
            <LimitedTextarea value={'x'.repeat(20)} limit={5} aria-invalid="true" />,
        );
        expect(area(container).getAttribute('aria-invalid')).toBe('true');
        expect(classesOf(container)).toContain('aria-invalid:border-destructive');
    });

    it('passes counter texts through', () => {
        const { container } = render(
            <LimitedTextarea value="abcdef" limit={5} overText={(n) => `${n} too many`} />,
        );
        expect(container.querySelector('[data-testid="text-limit-message"]')?.textContent).toBe(
            '1 too many',
        );
    });

    it('says a word at the limit with no labels filled', () => {
        const { container } = render(<LimitedTextarea value="abcde" limit={5} />);
        expect(container.querySelector('[data-testid="text-limit-message"]')?.textContent).toBe(
            'Limit reached.',
        );
    });

    describe('the counter describes the field', () => {
        it('points aria-describedby at the counter, so the limit is read on focus', () => {
            const { container } = render(<LimitedTextarea value="abc" limit={5} />);
            const id = counterOf(container).id;
            expect(id).toBeTruthy();
            expect(area(container).getAttribute('aria-describedby')).toBe(id);
        });

        it('keeps the description a host already gave, and adds the counter after it', () => {
            const { container } = render(
                <LimitedTextarea value="abc" limit={5} aria-describedby="notes-hint" />,
            );
            expect(area(container).getAttribute('aria-describedby')).toBe(
                `notes-hint ${counterOf(container).id}`,
            );
        });

        it('adds nothing without a limit, where there is no counter', () => {
            const { container } = render(
                <LimitedTextarea value="abc" limit={null} aria-describedby="notes-hint" />,
            );
            expect(area(container).getAttribute('aria-describedby')).toBe('notes-hint');
            cleanup();
            const bare = render(<LimitedTextarea value="abc" limit={null} />);
            expect(area(bare.container).hasAttribute('aria-describedby')).toBe(false);
        });
    });

    describe('aria-invalid', () => {
        it('is set over the limit, where the value cannot be saved', () => {
            const { container } = render(<LimitedTextarea value="abcdef" limit={5} />);
            expect(area(container).getAttribute('aria-invalid')).toBe('true');
        });

        it('is not set at the limit, below it or without one', () => {
            for (const [value, limit] of [
                ['abcde', 5],
                ['abc', 5],
                ['x'.repeat(50), null],
            ] as const) {
                const { container } = render(<LimitedTextarea value={value} limit={limit} />);
                expect(area(container).hasAttribute('aria-invalid')).toBe(false);
                cleanup();
            }
        });

        it('lets the host win, an explicit false included', () => {
            const no = render(<LimitedTextarea value="abcdef" limit={5} aria-invalid="false" />);
            expect(area(no.container).getAttribute('aria-invalid')).toBe('false');
            cleanup();
            const yes = render(<LimitedTextarea value="abc" limit={5} aria-invalid="true" />);
            expect(area(yes.container).getAttribute('aria-invalid')).toBe('true');
        });
    });

    describe('the resting dark fill', () => {
        it('is left to a field with no limit state', () => {
            const { container } = render(<LimitedTextarea value="abc" limit={5} />);
            expect(area(container).hasAttribute('data-limit-state')).toBe(false);
            expect(classesOf(container)).toContain('dark:not-data-[limit-state]:bg-input/30');
        });

        it('is withheld in a limit state, which shows the wash instead', () => {
            for (const [value, state] of [
                ['abcde', 'reached'],
                ['abcdef', 'over'],
            ] as const) {
                const { container } = render(<LimitedTextarea value={value} limit={5} />);
                expect(area(container).getAttribute('data-limit-state')).toBe(state);
                expect(classesOf(container)).toContain('bg-warning/10');
                cleanup();
            }
        });
    });
});

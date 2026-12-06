import { useState } from 'react';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Textarea } from './Textarea';

afterEach(cleanup);

const field = (container: HTMLElement): HTMLTextAreaElement =>
    container.querySelector('textarea') as HTMLTextAreaElement;

const classesOf = (container: HTMLElement): string[] => Array.from(field(container).classList);

describe('Textarea', () => {
    it('reports a typed value, and keeps it when uncontrolled', () => {
        const onValueChange = vi.fn();
        const { container } = render(
            <Textarea defaultValue="Replace the pads" onValueChange={onValueChange} />,
        );
        expect(field(container).value).toBe('Replace the pads');
        fireEvent.change(field(container), { target: { value: 'Replace the rear brake pads' } });
        expect(onValueChange).toHaveBeenCalledWith('Replace the rear brake pads');
        expect(field(container).value).toBe('Replace the rear brake pads');
    });

    it('shows the parent value, and follows it when the parent accepts a change', () => {
        function Parent() {
            const [value, setValue] = useState('');
            return <Textarea value={value} onValueChange={setValue} />;
        }
        const { container } = render(<Parent />);
        fireEvent.change(field(container), { target: { value: 'Replace the rear brake pads' } });
        expect(field(container).value).toBe('Replace the rear brake pads');
    });

    it('keeps showing the parent value when the parent refuses the change', () => {
        const onValueChange = vi.fn();
        const { container } = render(<Textarea value="Chain worn" onValueChange={onValueChange} />);
        fireEvent.change(field(container), { target: { value: 'Chain worn, replace' } });
        expect(onValueChange).toHaveBeenCalledWith('Chain worn, replace');
        expect(field(container).value).toBe('Chain worn');
    });

    it('does not move the caret when the parent accepts a change', () => {
        function Parent() {
            const [value, setValue] = useState('Chain worn');
            return <Textarea value={value} onValueChange={setValue} />;
        }
        const { container } = render(<Parent />);
        const area = field(container);
        area.focus();
        // What typing does: the browser writes the text and places the caret, then fires `input`.
        Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(
            area,
            'Chain Xworn',
        );
        area.setSelectionRange(7, 7);
        area.dispatchEvent(new Event('input', { bubbles: true }));
        expect(area.value).toBe('Chain Xworn');
        expect(area.selectionStart).toBe(7);
    });

    it('still runs a consumer onChange as well', () => {
        const onChange = vi.fn();
        const onValueChange = vi.fn();
        const { container } = render(
            <Textarea onChange={onChange} onValueChange={onValueChange} />,
        );
        fireEvent.change(field(container), { target: { value: 'x' } });
        expect(onChange).toHaveBeenCalledTimes(1);
        expect(onValueChange).toHaveBeenCalledWith('x');
    });

    it('passes native attributes through and carries its slot', () => {
        const { container } = render(<Textarea rows={4} placeholder="What is wrong?" />);
        expect(field(container).getAttribute('rows')).toBe('4');
        expect(field(container).getAttribute('placeholder')).toBe('What is wrong?');
        expect(field(container).getAttribute('data-slot')).toBe('textarea');
    });

    it('names the same roles as Input for its resting edge, focus ring and invalid state', () => {
        const { container } = render(<Textarea />);
        expect(classesOf(container)).toEqual(
            expect.arrayContaining([
                'border-muted-foreground',
                'focus-visible:border-ring',
                'focus-visible:ring-ring',
                'focus-visible:ring-offset-2',
                'focus-visible:ring-offset-background',
                'aria-invalid:border-destructive',
            ]),
        );
    });

    it("keeps an empty textarea's placeholder at the muted ink, never the muted wash", () => {
        const { container } = render(<Textarea />);
        const classes = classesOf(container);
        expect(classes).toContain('placeholder:text-muted-foreground');
        expect(classes).not.toContain('placeholder:text-muted');
    });

    it('carries the resting dark fill of Input, withheld once it has a limit state', () => {
        const { container } = render(<Textarea />);
        expect(classesOf(container)).toContain('dark:not-data-[limit-state]:bg-input/30');
    });

    it('lets a consumer className win through tailwind-merge', () => {
        const { container } = render(<Textarea className="min-h-32 px-4" />);
        const classes = classesOf(container);
        expect(classes).toContain('min-h-32');
        expect(classes).not.toContain('min-h-16');
        expect(classes).toContain('px-4');
        expect(classes).not.toContain('px-2.5');
    });
});

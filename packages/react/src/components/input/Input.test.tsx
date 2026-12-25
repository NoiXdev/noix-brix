import { createRef, useState } from 'react';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Input } from './Input';

afterEach(cleanup);

const field = (container: HTMLElement): HTMLInputElement =>
    container.querySelector('input') as HTMLInputElement;

const classesOf = (container: HTMLElement): string[] => Array.from(field(container).classList);

describe('Input', () => {
    it('reports a typed value, and keeps it when uncontrolled', () => {
        const onValueChange = vi.fn();
        const { container } = render(<Input defaultValue="Wheel" onValueChange={onValueChange} />);
        expect(field(container).value).toBe('Wheel');
        fireEvent.change(field(container), { target: { value: 'Wheel truing' } });
        expect(onValueChange).toHaveBeenCalledWith('Wheel truing');
        expect(field(container).value).toBe('Wheel truing');
    });

    it('shows the parent value, and follows it when the parent accepts a change', () => {
        function Parent() {
            const [value, setValue] = useState('');
            return <Input value={value} onValueChange={setValue} />;
        }
        const { container } = render(<Parent />);
        fireEvent.change(field(container), { target: { value: 'Wheel truing' } });
        expect(field(container).value).toBe('Wheel truing');
    });

    it('keeps showing the parent value when the parent refuses the change', () => {
        const onValueChange = vi.fn();
        const { container } = render(<Input value="Gravel" onValueChange={onValueChange} />);
        fireEvent.change(field(container), { target: { value: 'Gravel 700c' } });
        expect(onValueChange).toHaveBeenCalledWith('Gravel 700c');
        expect(field(container).value).toBe('Gravel');
    });

    it('does not move the caret when the parent accepts a change', () => {
        function Parent() {
            const [value, setValue] = useState('Gravel 54');
            return <Input value={value} onValueChange={setValue} />;
        }
        const { container } = render(<Parent />);
        const input = field(container);
        input.focus();
        // What typing does: the browser writes the text and places the caret, then fires `input`.
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(
            input,
            'GraXvel 54',
        );
        input.setSelectionRange(4, 4);
        input.dispatchEvent(new Event('input', { bubbles: true }));
        expect(input.value).toBe('GraXvel 54');
        expect(input.selectionStart).toBe(4);
    });

    it('lets value win when it comes with a defaultValue', () => {
        const { container } = render(<Input value="Gravel" defaultValue="Road" />);
        expect(field(container).value).toBe('Gravel');
    });

    it('takes a numeric value and reports it as text', () => {
        const onValueChange = vi.fn();
        const { container } = render(<Input value={42} onValueChange={onValueChange} />);
        expect(field(container).value).toBe('42');
        fireEvent.change(field(container), { target: { value: '43' } });
        expect(onValueChange).toHaveBeenCalledWith('43');
    });

    it('hands a ref to the input element', () => {
        const ref = createRef<HTMLInputElement>();
        const { container } = render(<Input ref={ref} />);
        expect(ref.current).toBe(field(container));
    });

    it('still runs a consumer onChange as well', () => {
        const onChange = vi.fn();
        const onValueChange = vi.fn();
        const { container } = render(<Input onChange={onChange} onValueChange={onValueChange} />);
        fireEvent.change(field(container), { target: { value: 'x' } });
        expect(onChange).toHaveBeenCalledTimes(1);
        expect(onValueChange).toHaveBeenCalledWith('x');
    });

    it('passes native attributes through and carries its slot', () => {
        const { container } = render(<Input type="email" placeholder="Email" />);
        expect(field(container).getAttribute('type')).toBe('email');
        expect(field(container).getAttribute('placeholder')).toBe('Email');
        expect(field(container).getAttribute('data-slot')).toBe('input');
    });

    it('draws a resting edge that can be seen, and an invalid edge that is not halved in dark', () => {
        // --input measured 1.26-1.82:1 against the page; a dark invalid edge at half alpha
        // measured 2.65-2.98:1. Both are under what an edge needs, so neither comes back.
        const { container } = render(<Input />);
        const classes = classesOf(container);
        expect(classes).toContain('border-muted-foreground');
        expect(classes).not.toContain('border-input');
        expect(classes).toContain('aria-invalid:border-destructive');
        expect(classes).not.toContain('dark:aria-invalid:border-destructive/50');
    });

    it('focuses with a full-strength ring on a background gap', () => {
        const { container } = render(<Input />);
        const classes = classesOf(container);
        expect(classes).toContain('focus-visible:ring-ring');
        expect(classes).toContain('focus-visible:ring-2');
        expect(classes).toContain('focus-visible:ring-offset-2');
        expect(classes).toContain('focus-visible:ring-offset-background');
        expect(classes.filter((c) => c.startsWith('focus-visible:ring-ring/'))).toEqual([]);
        expect(classes).not.toContain('focus-visible:ring-3');
    });

    it('lets a consumer className win through tailwind-merge', () => {
        const { container } = render(<Input className="h-14 text-center" />);
        const classes = classesOf(container);
        expect(classes).toContain('h-14');
        expect(classes).not.toContain('h-8');
        expect(classes).toContain('text-center');
    });

    describe('size', () => {
        const compact = [
            'h-8',
            'px-2.5',
            'rounded-lg',
            'bg-transparent',
            'text-base',
            'md:text-sm',
        ];

        it('keeps the compact geometry when no size is given', () => {
            const { container } = render(<Input />);
            const classes = classesOf(container);
            for (const compactClass of compact) {
                expect(classes).toContain(compactClass);
            }
            expect(classes).not.toContain('h-12');
            expect(classes).not.toContain('rounded-xl');
        });

        it('renders the same markup for size="default" as for no size', () => {
            const plain = render(<Input />).container.innerHTML;
            cleanup();
            expect(render(<Input size="default" />).container.innerHTML).toBe(plain);
        });

        it('renders the taller entry-surface geometry for size="lg"', () => {
            const { container } = render(<Input size="lg" />);
            expect(classesOf(container)).toEqual(
                expect.arrayContaining([
                    'h-12',
                    'px-4',
                    'text-[15px]',
                    'rounded-xl',
                    'bg-background',
                    'shadow-[0_1px_2px_color-mix(in_srgb,var(--brand)_4%,transparent)]',
                ]),
            );
        });

        it('lets the lg geometry replace the compact one instead of fighting it', () => {
            const { container } = render(<Input size="lg" />);
            const classes = classesOf(container);
            for (const compactClass of compact) {
                expect(classes).not.toContain(compactClass);
            }
        });

        it('keeps 15px text from the md breakpoint up', () => {
            const { container } = render(<Input size="lg" />);
            expect(classesOf(container)).toContain('md:text-[15px]');
        });

        it('keeps the focus, invalid and disabled treatment at size="lg"', () => {
            const { container } = render(<Input size="lg" />);
            expect(classesOf(container)).toEqual(
                expect.arrayContaining([
                    'focus-visible:border-ring',
                    'focus-visible:ring-ring',
                    'focus-visible:ring-2',
                    'focus-visible:ring-offset-2',
                    'focus-visible:ring-offset-background',
                    'aria-invalid:border-destructive',
                    'aria-invalid:ring-3',
                    'disabled:opacity-50',
                ]),
            );
        });

        it('still lets a caller class win over the lg geometry', () => {
            const { container } = render(<Input size="lg" className="h-14 text-center" />);
            const classes = classesOf(container);
            expect(classes).toContain('h-14');
            expect(classes).not.toContain('h-12');
            expect(classes).toContain('text-center');
        });

        it('draws the compact sm geometry, the select trigger sm string', () => {
            const { container } = render(<Input size="sm" />);
            const classes = classesOf(container);
            expect(classes).toEqual(
                expect.arrayContaining([
                    'h-7',
                    'rounded-[min(var(--radius-md),10px)]',
                    'py-0.5',
                    'px-2.5',
                ]),
            );
            expect(classes).not.toContain('h-8');
            expect(classes).not.toContain('rounded-lg');
            expect(classes).not.toContain('py-1');
            expect(field(container).getAttribute('data-size')).toBe('sm');
        });

        it('keeps the 16px phone text and every state at size="sm"', () => {
            const { container } = render(<Input size="sm" />);
            expect(classesOf(container)).toEqual(
                expect.arrayContaining([
                    'text-base',
                    'md:text-sm',
                    'border-muted-foreground',
                    'focus-visible:ring-2',
                    'focus-visible:ring-offset-2',
                    'focus-visible:ring-offset-background',
                    'aria-invalid:border-destructive',
                    'aria-invalid:ring-3',
                    'disabled:opacity-50',
                ]),
            );
        });

        it('writes data-size only for a size other than the default', () => {
            expect(field(render(<Input />).container).getAttribute('data-size')).toBeNull();
            cleanup();
            expect(field(render(<Input size="lg" />).container).getAttribute('data-size')).toBe(
                'lg',
            );
        });

        it('consumes size instead of handing it to the native <input size> attribute', () => {
            const { container } = render(<Input size="lg" />);
            expect(field(container).getAttribute('size')).toBeNull();
        });
    });
});

import { useState } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { Switch } from './Switch';

installDomShims();
afterEach(cleanup);

const control = (container: HTMLElement): HTMLElement =>
    container.querySelector('[role="switch"]') as HTMLElement;

describe('Switch', () => {
    it('reports the flipped value when clicked and shows what it is given', () => {
        const onValueChange = vi.fn();
        const { container } = render(<Switch value={false} onValueChange={onValueChange} />);
        fireEvent.click(control(container));
        expect(onValueChange).toHaveBeenCalledWith(true);
        // The parent refused: the switch still shows what it was given.
        expect(control(container).getAttribute('aria-checked')).toBe('false');
    });

    it('follows the parent when it accepts the change', () => {
        function Parent() {
            const [on, setOn] = useState(false);
            return <Switch value={on} onValueChange={setOn} />;
        }
        const { container } = render(<Parent />);
        fireEvent.click(control(container));
        expect(control(container).getAttribute('aria-checked')).toBe('true');
        fireEvent.click(control(container));
        expect(control(container).getAttribute('aria-checked')).toBe('false');
    });

    it('keeps its own state when uncontrolled', () => {
        const { container } = render(<Switch defaultValue />);
        expect(control(container).getAttribute('aria-checked')).toBe('true');
        fireEvent.click(control(container));
        expect(control(container).getAttribute('aria-checked')).toBe('false');
    });

    it('reports its state through aria-checked and data-state', () => {
        const on = render(<Switch value />);
        expect(control(on.container).getAttribute('aria-checked')).toBe('true');
        expect(control(on.container).getAttribute('data-state')).toBe('checked');
        cleanup();
        const off = render(<Switch value={false} />);
        expect(control(off.container).getAttribute('aria-checked')).toBe('false');
        expect(control(off.container).getAttribute('data-state')).toBe('unchecked');
    });

    it('does not report when disabled and marks itself disabled', () => {
        const onValueChange = vi.fn();
        const { container } = render(
            <Switch value={false} disabled onValueChange={onValueChange} />,
        );
        const el = control(container);
        fireEvent.click(el);
        expect(onValueChange).not.toHaveBeenCalled();
        expect((el as HTMLButtonElement).disabled).toBe(true);
        expect(el.hasAttribute('data-disabled')).toBe(true);
    });

    it('puts id and test id on the button', () => {
        const { container } = render(
            <Switch value={false} id="reminder" data-testid="field-reminder" />,
        );
        const el = control(container);
        expect(el.getAttribute('id')).toBe('reminder');
        expect(el.getAttribute('data-testid')).toBe('field-reminder');
    });

    it('toggles when its wrapping label is clicked', () => {
        function Parent() {
            const [on, setOn] = useState(false);
            return (
                <label>
                    Remind the customer
                    <Switch value={on} onValueChange={setOn} />
                </label>
            );
        }
        const { container } = render(<Parent />);
        fireEvent.click(container.querySelector('label') as HTMLLabelElement);
        expect(control(container).getAttribute('aria-checked')).toBe('true');
    });

    it('is smaller in the sm size', () => {
        const normal = control(render(<Switch value={false} />).container);
        cleanup();
        const small = control(render(<Switch value={false} size="sm" />).container);
        expect(normal.classList.contains('w-9')).toBe(true);
        expect(small.classList.contains('w-7')).toBe(true);
        expect(small.classList.contains('w-9')).toBe(false);
    });

    it('sizes the thumb with the track', () => {
        const normal = control(render(<Switch value />).container).firstElementChild!;
        expect(normal.classList.contains('data-[state=checked]:translate-x-4.5')).toBe(true);
        cleanup();
        const small = control(render(<Switch value size="sm" />).container).firstElementChild!;
        expect(small.classList.contains('data-[state=checked]:translate-x-3.5')).toBe(true);
        expect(small.getAttribute('data-state')).toBe('checked');
    });

    it('names a role once rather than a rung per mode', () => {
        const { container } = render(<Switch value />);
        const html = container.innerHTML;
        expect(html).toContain('data-[state=checked]:bg-primary');
        expect(html).toContain('ring-ring');
        expect(html).not.toMatch(/dark:(bg|ring|border)-/);
        expect(html).not.toMatch(/dark:data-\[state=checked\]/);
    });

    // Matched as class tokens: a substring match accepts `focus-visible:ring-ring/50`, and a
    // halved ring (1.79-3.92 against the page) is the defect this rules out.
    it('keeps its focus ring apart from its own fill, at full strength', () => {
        const classes = Array.from(control(render(<Switch value />).container).classList);
        expect(classes).toContain('focus-visible:ring-ring');
        expect(classes).toContain('focus-visible:ring-2');
        expect(classes).toContain('focus-visible:ring-offset-2');
        expect(classes).toContain('focus-visible:ring-offset-background');
        expect(classes.filter((c) => c.includes('ring-ring/'))).toEqual([]);
    });

    it('fades to the shared disabled opacity', () => {
        const classes = Array.from(
            control(render(<Switch value={false} disabled />).container).classList,
        );
        expect(classes).toContain('disabled:opacity-50');
        expect(classes.filter((c) => c.startsWith('disabled:opacity-'))).toEqual([
            'disabled:opacity-50',
        ]);
    });

    it('draws its track and its thumb from roles, not from fixed colours', () => {
        const { container } = render(<Switch value={false} />);
        expect(Array.from(control(container).classList)).toContain('bg-muted-foreground');
        expect(container.innerHTML).toContain('bg-background');
        expect(container.innerHTML).not.toMatch(/bg-(white|gray-\d+)/);
    });

    it('lets a caller class win and lands data attributes on the button', () => {
        const { container } = render(<Switch value={false} className="h-6 w-12" data-x="1" />);
        const el = control(container);
        expect(el.classList.contains('h-6')).toBe(true);
        expect(el.classList.contains('h-5')).toBe(false);
        expect(el.classList.contains('w-12')).toBe(true);
        expect(el.getAttribute('data-x')).toBe('1');
    });

    it('renders inside a form with a hidden native input that carries its name and state', () => {
        const on = render(
            <form>
                <Switch value name="notify" />
            </form>,
        );
        const checked = on.container.querySelector('input[type="checkbox"]') as HTMLInputElement;
        expect(checked).not.toBeNull();
        expect(checked.name).toBe('notify');
        expect(checked.checked).toBe(true);
        cleanup();
        const off = render(
            <form>
                <Switch value={false} name="notify" />
            </form>,
        );
        const unchecked = off.container.querySelector('input[type="checkbox"]') as HTMLInputElement;
        expect(unchecked.name).toBe('notify');
        expect(unchecked.checked).toBe(false);
    });

    it('moves the hidden input with the switch', () => {
        const { container } = render(
            <form>
                <Switch defaultValue={false} name="notify" />
            </form>,
        );
        fireEvent.click(control(container));
        expect(
            (container.querySelector('input[type="checkbox"]') as HTMLInputElement).checked,
        ).toBe(true);
    });

    // `aria-required` is the consumer's to set, and the library also writes it from `required`:
    // one passed as `undefined` is dropped rather than allowed to erase the library's.
    it('keeps the required flag the library writes when a consumer passes aria-required as undefined', () => {
        // `required` is not a button attribute, so the props type leaves it out; the library
        // still reads it from the props it is handed.
        const props = { required: true, 'aria-required': undefined };
        const { container } = render(<Switch {...(props as object)} />);
        expect(control(container).getAttribute('aria-required')).toBe('true');
    });

    // An optional prop is written `prop={cond ? value : undefined}`, and a key whose value is
    // `undefined` still overrides in a spread: every name the switch strips must survive one.
    it('keeps its state attributes when a consumer passes them as undefined', () => {
        const props = {
            role: undefined,
            type: undefined,
            'aria-checked': undefined,
            'data-state': undefined,
            'data-disabled': undefined,
        };
        const { container } = render(<Switch value disabled {...(props as object)} />);
        const el = control(container);
        expect(el.getAttribute('role')).toBe('switch');
        expect(el.getAttribute('type')).toBe('button');
        expect(el.getAttribute('aria-checked')).toBe('true');
        expect(el.getAttribute('data-state')).toBe('checked');
        expect(el.getAttribute('data-disabled')).toBe('');
    });

    it('cannot have its state attributes overwritten by a consumer', () => {
        const props = {
            'aria-checked': 'false',
            'data-state': 'unchecked',
            'data-disabled': '',
            role: 'checkbox',
            type: 'submit',
        };
        const { container } = render(<Switch value {...(props as object)} />);
        const el = control(container);
        expect(el.getAttribute('aria-checked')).toBe('true');
        expect(el.getAttribute('data-state')).toBe('checked');
        expect(el.getAttribute('role')).toBe('switch');
        expect(el.getAttribute('type')).toBe('button');
        expect(el.hasAttribute('data-disabled')).toBe(false);
    });

    it('runs a consumer onClick first and its own report after', () => {
        const order: string[] = [];
        const { container } = render(
            <Switch
                value={false}
                onClick={() => order.push('click')}
                onValueChange={() => order.push('change')}
            />,
        );
        fireEvent.click(control(container));
        expect(order).toEqual(['click', 'change']);
    });

    // Radix reads `defaultPrevented` after the consumer's handler, so a consumer can veto
    // the press: the library's contract, which CLAUDE.md records for the families on it.
    it('does not toggle when the consumer onClick prevents the default', () => {
        const onValueChange = vi.fn();
        const { container } = render(
            <Switch
                defaultValue={false}
                onClick={(e) => e.preventDefault()}
                onValueChange={onValueChange}
            />,
        );
        fireEvent.click(control(container));
        expect(onValueChange).not.toHaveBeenCalled();
        expect(control(container).getAttribute('aria-checked')).toBe('false');
    });

    it('takes an aria-label', () => {
        render(<Switch aria-label="Notify the customer" />);
        expect(screen.getByRole('switch', { name: 'Notify the customer' })).toBeTruthy();
    });
});

import { useState } from 'react';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { Checkbox } from './Checkbox';

installDomShims();
afterEach(cleanup);

const box = (container: HTMLElement): HTMLElement =>
    container.querySelector('[role="checkbox"]') as HTMLElement;

describe('Checkbox', () => {
    it('reports a press as a boolean and reflects the checked value', () => {
        const onValueChange = vi.fn();
        const { container } = render(<Checkbox value={false} onValueChange={onValueChange} />);
        fireEvent.click(box(container));
        expect(onValueChange).toHaveBeenCalledWith(true);
        // The parent refused: the box still shows what it was given.
        expect(box(container).getAttribute('aria-checked')).toBe('false');
    });

    it('follows the parent when it accepts the change', () => {
        function Parent() {
            const [on, setOn] = useState(false);
            return <Checkbox value={on} onValueChange={setOn} />;
        }
        const { container } = render(<Parent />);
        fireEvent.click(box(container));
        expect(box(container).getAttribute('aria-checked')).toBe('true');
        fireEvent.click(box(container));
        expect(box(container).getAttribute('aria-checked')).toBe('false');
    });

    it('keeps its own state when uncontrolled', () => {
        const { container } = render(<Checkbox defaultValue />);
        expect(box(container).getAttribute('aria-checked')).toBe('true');
        fireEvent.click(box(container));
        expect(box(container).getAttribute('aria-checked')).toBe('false');
    });

    it('renders a checked value with the check glyph', () => {
        const { container } = render(<Checkbox value />);
        const el = box(container);
        expect(el.getAttribute('aria-checked')).toBe('true');
        expect(el.getAttribute('data-state')).toBe('checked');
        expect(el.querySelector('svg path')).not.toBeNull();
        expect(el.querySelector('svg')!.getAttribute('stroke-width')).toBe('3');
    });

    it('draws no glyph while unchecked', () => {
        const { container } = render(<Checkbox value={false} />);
        expect(box(container).getAttribute('data-state')).toBe('unchecked');
        expect(box(container).querySelector('svg')).toBeNull();
    });

    it('renders an indeterminate value as mixed and still reports a plain true', () => {
        const onValueChange = vi.fn();
        const { container } = render(
            <Checkbox value="indeterminate" onValueChange={onValueChange} />,
        );
        const el = box(container);
        expect(el.getAttribute('aria-checked')).toBe('mixed');
        expect(el.getAttribute('data-state')).toBe('indeterminate');
        expect(el.querySelector('svg path')).not.toBeNull();
        expect(el.querySelector('svg')!.getAttribute('stroke-width')).toBe('3');

        fireEvent.click(el);
        expect(onValueChange).toHaveBeenCalledTimes(1);
        expect(onValueChange).toHaveBeenCalledWith(true);
    });

    it('does not report when disabled', () => {
        const onValueChange = vi.fn();
        const { container } = render(
            <Checkbox value={false} disabled onValueChange={onValueChange} />,
        );
        fireEvent.click(box(container));
        expect(onValueChange).not.toHaveBeenCalled();
    });

    it('names a role once rather than a rung per mode', () => {
        const { container } = render(<Checkbox value />);
        const html = container.innerHTML;
        expect(html).toContain('bg-primary');
        expect(html).not.toMatch(/dark:(bg|ring|border)-/);
        expect(html).not.toMatch(/dark:data-\[state=checked\]/);
    });

    it('draws its tick and its edge from roles, not from fixed colours', () => {
        const { container } = render(<Checkbox value />);
        const html = container.innerHTML;
        expect(html).toContain('text-primary-foreground');
        expect(html).toContain('border-muted-foreground');
        expect(html).not.toMatch(/(text|border|bg)-(white|gray-\d+)/);
    });

    // Matched as class tokens: a substring match accepts `focus-visible:ring-ring/50`, and a
    // halved ring (1.79-3.92 against the page) is the defect this rules out.
    it('keeps its focus ring apart from its own fill, at full strength', () => {
        const { container } = render(<Checkbox value />);
        const classes = Array.from(box(container).classList);
        expect(classes).toContain('focus-visible:ring-ring');
        expect(classes).toContain('focus-visible:ring-2');
        expect(classes).toContain('focus-visible:ring-offset-2');
        expect(classes).toContain('focus-visible:ring-offset-background');
        expect(classes.filter((c) => c.includes('ring-ring/'))).toEqual([]);
    });

    it('lets a caller replace the check glyph through the check prop', () => {
        const { container } = render(<Checkbox value check={<i data-testid="own-check" />} />);
        expect(container.querySelector('[data-testid="own-check"]')).not.toBeNull();
        expect(container.querySelector('path')).toBeNull();
    });

    it('lets a caller replace the indeterminate glyph through the indeterminate prop', () => {
        const { container } = render(
            <Checkbox value="indeterminate" indeterminate={<i data-testid="own-dash" />} />,
        );
        expect(container.querySelector('[data-testid="own-dash"]')).not.toBeNull();
        expect(container.querySelector('path')).toBeNull();
    });

    it('puts id and a caller class on the box, and the caller class wins', () => {
        const { container } = render(<Checkbox value={false} id="notify" className="size-6 h-6" />);
        const el = box(container);
        expect(el.getAttribute('id')).toBe('notify');
        expect(el.classList.contains('size-6')).toBe(true);
        expect(el.classList.contains('h-5')).toBe(false);
        expect(el.classList.contains('h-6')).toBe(true);
    });

    it('lands a data attribute on the box', () => {
        const { container } = render(<Checkbox value={false} data-testid="mine" />);
        expect(box(container).getAttribute('data-testid')).toBe('mine');
    });

    it('renders inside a form with a hidden native input', () => {
        const { container } = render(
            <form>
                <Checkbox value name="notify" />
            </form>,
        );
        expect(container.querySelector('input[type="checkbox"]')).not.toBeNull();
    });

    it('cannot have its state attributes overwritten by a consumer', () => {
        const props = { 'aria-checked': 'false', 'data-state': 'unchecked', role: 'switch' };
        const { container } = render(<Checkbox value {...(props as object)} />);
        const el = box(container);
        expect(el.getAttribute('aria-checked')).toBe('true');
        expect(el.getAttribute('data-state')).toBe('checked');
        expect(el.getAttribute('role')).toBe('checkbox');
    });

    it('cannot have its disabled marker forged or erased by a consumer', () => {
        const forged = { 'data-disabled': '' };
        const enabled = render(<Checkbox value {...(forged as object)} />);
        expect(box(enabled.container).hasAttribute('data-disabled')).toBe(false);
        cleanup();
        const erased = { 'data-disabled': undefined };
        const disabled = render(<Checkbox value disabled {...(erased as object)} />);
        expect(box(disabled.container).getAttribute('data-disabled')).toBe('');
    });

    // `aria-required` is the consumer's to set, and the library also writes it from `required`:
    // one passed as `undefined` is dropped rather than allowed to erase the library's.
    it('keeps the required flag the library writes when a consumer passes aria-required as undefined', () => {
        // `required` is not a button attribute, so the props type leaves it out; the library
        // still reads it from the props it is handed.
        const props = { required: true, 'aria-required': undefined };
        const { container } = render(<Checkbox {...(props as object)} />);
        expect(box(container).getAttribute('aria-required')).toBe('true');
    });

    // An optional prop is written `prop={cond ? value : undefined}`, and a key whose value is
    // `undefined` still overrides in a spread: every name the box strips must survive one.
    it('keeps its state attributes when a consumer passes them as undefined', () => {
        const props = {
            role: undefined,
            type: undefined,
            'aria-checked': undefined,
            'data-state': undefined,
            'data-disabled': undefined,
        };
        const { container } = render(<Checkbox value disabled {...(props as object)} />);
        const el = box(container);
        expect(el.getAttribute('role')).toBe('checkbox');
        expect(el.getAttribute('type')).toBe('button');
        expect(el.getAttribute('aria-checked')).toBe('true');
        expect(el.getAttribute('data-state')).toBe('checked');
        expect(el.getAttribute('data-disabled')).toBe('');
    });

    it('runs a consumer onClick first and its own report after', () => {
        const order: string[] = [];
        const { container } = render(
            <Checkbox
                value={false}
                onClick={() => order.push('click')}
                onValueChange={() => order.push('change')}
            />,
        );
        fireEvent.click(box(container));
        expect(order).toEqual(['click', 'change']);
    });

    // Radix reads `defaultPrevented` after the consumer's handler, so a consumer can veto
    // the press: the library's contract, which CLAUDE.md records for the families on it.
    it('does not toggle when the consumer onClick prevents the default', () => {
        const onValueChange = vi.fn();
        const { container } = render(
            <Checkbox
                defaultValue={false}
                onClick={(e) => e.preventDefault()}
                onValueChange={onValueChange}
            />,
        );
        fireEvent.click(box(container));
        expect(onValueChange).not.toHaveBeenCalled();
        expect(box(container).getAttribute('aria-checked')).toBe('false');
    });

    it('draws the tick and the dash paths the Vue family draws', () => {
        const checked = render(<Checkbox value />);
        expect(checked.container.querySelector('path')!.getAttribute('d')).toBe('m5 12 5 5 9-10');
        cleanup();
        const mixed = render(<Checkbox value="indeterminate" />);
        expect(mixed.container.querySelector('path')!.getAttribute('d')).toBe('M6 12h12');
    });

    it('stays indeterminate when the parent ignores the press, and reports true', () => {
        const onValueChange = vi.fn();
        const { container } = render(
            <Checkbox value="indeterminate" onValueChange={onValueChange} />,
        );
        fireEvent.click(box(container));
        expect(onValueChange).toHaveBeenCalledWith(true);
        expect(box(container).getAttribute('aria-checked')).toBe('mixed');
    });
});

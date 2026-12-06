import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SwitchStandIn } from './SwitchStandIn';

afterEach(cleanup);

describe('the switch stand-in', () => {
    it('is a switch that reports its state and asks for the opposite on a press', () => {
        const onCheckedChange = vi.fn();
        const { getByRole, rerender } = render(
            <SwitchStandIn checked={false} onCheckedChange={onCheckedChange} id="a" />,
        );
        const control = getByRole('switch');
        expect(control.getAttribute('aria-checked')).toBe('false');
        expect(control.getAttribute('data-state')).toBe('unchecked');
        fireEvent.click(control);
        expect(onCheckedChange).toHaveBeenLastCalledWith(true);

        rerender(<SwitchStandIn checked onCheckedChange={onCheckedChange} id="a" />);
        expect(control.getAttribute('data-state')).toBe('checked');
        fireEvent.click(control);
        expect(onCheckedChange).toHaveBeenLastCalledWith(false);
    });

    it('carries the recipe: the focus ring with its gap, and the shared disabled fade', () => {
        const { getByRole } = render(<SwitchStandIn checked onCheckedChange={() => {}} />);
        const classes = Array.from(getByRole('switch').classList);
        for (const utility of [
            'focus-visible:ring-2',
            'focus-visible:ring-offset-2',
            'disabled:opacity-50',
        ]) {
            expect(classes).toContain(utility);
        }
    });

    it('draws the small size as the Vue family does', () => {
        const { getByRole } = render(
            <SwitchStandIn checked onCheckedChange={() => {}} size="sm" />,
        );
        const control = getByRole('switch');
        expect(control.classList).toContain('h-4');
        expect(control.classList).toContain('w-7');
        expect(control.firstElementChild?.classList).toContain(
            'data-[state=checked]:translate-x-3.5',
        );
    });
});

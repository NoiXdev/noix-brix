import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CheckboxStandIn } from './CheckboxStandIn';

afterEach(cleanup);

describe('the checkbox stand-in', () => {
    it('is a checkbox that reports its state and asks for the opposite on a press', () => {
        const onCheckedChange = vi.fn();
        const { getByRole, rerender } = render(
            <CheckboxStandIn checked={false} onCheckedChange={onCheckedChange} aria-label="a" />,
        );
        const box = getByRole('checkbox');
        expect(box.getAttribute('aria-checked')).toBe('false');
        expect(box.getAttribute('data-state')).toBe('unchecked');
        expect(box.firstElementChild).toBeNull();
        fireEvent.click(box);
        expect(onCheckedChange).toHaveBeenLastCalledWith(true);

        rerender(<CheckboxStandIn checked onCheckedChange={onCheckedChange} aria-label="a" />);
        expect(box.getAttribute('aria-checked')).toBe('true');
        expect(box.getAttribute('data-state')).toBe('checked');
        fireEvent.click(box);
        expect(onCheckedChange).toHaveBeenLastCalledWith(false);
    });

    it('reports indeterminate as mixed, and a press on it asks for true', () => {
        const onCheckedChange = vi.fn();
        const { getByRole } = render(
            <CheckboxStandIn checked="indeterminate" onCheckedChange={onCheckedChange} />,
        );
        const box = getByRole('checkbox');
        expect(box.getAttribute('aria-checked')).toBe('mixed');
        expect(box.getAttribute('data-state')).toBe('indeterminate');
        expect(box.querySelector('path')!.getAttribute('d')).toBe('M6 12h12');
        fireEvent.click(box);
        expect(onCheckedChange).toHaveBeenLastCalledWith(true);
    });

    it('draws the tick as the Vue family does: the package glyph inside the indicator', () => {
        const { getByRole } = render(<CheckboxStandIn checked onCheckedChange={() => {}} />);
        const indicator = getByRole('checkbox').firstElementChild!;
        expect(indicator.tagName).toBe('SPAN');
        expect(indicator.className).toBe('text-primary-foreground');
        const tick = indicator.querySelector('svg')!;
        expect(tick.querySelector('path')!.getAttribute('d')).toBe('m5 12 5 5 9-10');
        expect(tick.getAttribute('stroke-width')).toBe('3');
        expect(tick.classList).toContain('h-3.5');
        expect(tick.classList).toContain('w-3.5');
    });

    it('carries the recipe: the focus ring with its gap, and the shared disabled fade', () => {
        const { getByRole } = render(
            <CheckboxStandIn checked={false} onCheckedChange={() => {}} disabled />,
        );
        const box = getByRole('checkbox') as HTMLButtonElement;
        expect(box.disabled).toBe(true);
        for (const utility of [
            'border-muted-foreground',
            'focus-visible:ring-2',
            'focus-visible:ring-offset-2',
            'focus-visible:ring-offset-background',
            'disabled:opacity-50',
        ]) {
            expect(box.classList).toContain(utility);
        }
    });
});

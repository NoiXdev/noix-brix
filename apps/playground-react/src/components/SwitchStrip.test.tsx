import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SwitchStrip } from './SwitchStrip';

afterEach(cleanup);

const options = [
    { id: 'sm', label: 'Small' },
    { id: 'lg', label: 'Large' },
];

describe('the switch strip', () => {
    it('picks one of n as a radiogroup, with `<name>-<id>` test ids', () => {
        const onValueChange = vi.fn();
        render(
            <SwitchStrip name="size" options={options} value="sm" onValueChange={onValueChange} />,
        );
        expect(screen.getByRole('radiogroup', { name: 'size' })).not.toBeNull();
        expect(screen.getByTestId('size-sm').getAttribute('aria-checked')).toBe('true');
        fireEvent.click(screen.getByTestId('size-lg'));
        expect(onValueChange).toHaveBeenCalledWith('lg');
    });

    it('draws a plain group of buttons for an action strip, with no pressed state', () => {
        const onPick = vi.fn();
        render(
            <SwitchStrip
                name="open"
                label="Open at a size"
                options={options}
                action
                onPick={onPick}
            />,
        );
        const group = screen.getByRole('group', { name: 'Open at a size' });
        expect(screen.queryByRole('radiogroup')).toBeNull();
        const buttons = [...group.querySelectorAll('button')];
        expect(buttons.map((b) => [b.dataset.testid, b.textContent])).toEqual([
            ['open-sm', 'Small'],
            ['open-lg', 'Large'],
        ]);
        expect(buttons.some((b) => b.hasAttribute('aria-pressed'))).toBe(false);
        fireEvent.click(buttons[1]!);
        expect(onPick).toHaveBeenCalledWith('lg');
    });
});

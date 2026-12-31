import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { SelectionCount } from './SelectionCount';

installDomShims();
afterEach(cleanup);

it('draws the count and Clear under the slots it is given, and keeps the button as it shrinks', () => {
    const clear = vi.fn();
    const part = (compact?: boolean) => (
        <SelectionCount
            slot="parts"
            words="Selected: 3"
            clearLabel="Clear selection"
            onClear={clear}
            compact={compact}
        />
    );
    const { container, rerender } = render(part(false));
    expect(container.querySelector('[data-slot="parts-count"]')!.textContent).toBe('Selected: 3');
    const button = screen.getByRole('button', { name: 'Clear selection' });
    button.focus();
    rerender(part(true));
    expect(document.activeElement).toBe(button);
    expect(button.textContent).toBe('');
    expect(screen.getByRole('button', { name: 'Clear selection' })).toBe(button);
    fireEvent.click(button);
    expect(clear).toHaveBeenCalledOnce();
});

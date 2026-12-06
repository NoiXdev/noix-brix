import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { PinFieldView } from './PinFieldView';

afterEach(cleanup);

describe('the PIN field page', () => {
    it('renders its sections and records a completed code', () => {
        const { container } = render(<PinFieldView />);

        const text = container.textContent ?? '';
        expect(text).toContain('Interactive and read-only, side by side');
        expect(text).toContain('Disabled');
        expect(text).toContain('A PIN in a form');
        expect(text).toContain('Last completed code: none yet');
        expect(container.querySelectorAll('[data-pin-box]').length).toBe(6 * 3 + 6);

        // The first field holds "48"; four more digits complete it.
        const group = container.querySelector<HTMLElement>('[role="group"]')!;
        const firstBox = group.querySelectorAll('input')[2]!;
        fireEvent.paste(firstBox, { clipboardData: { getData: () => '1357' } });
        expect(container.textContent).toContain('Last completed code: 481357');
    });
});

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { installDomShims } from '../../../../packages/react/src/test/dom';
import { SwitchView } from './SwitchView';

installDomShims();
afterEach(cleanup);

describe('the switch page', () => {
    it('renders its sections and toggles a switch through its wrapping label', () => {
        const { container } = render(<SwitchView />);
        const text = container.textContent ?? '';
        expect(text).toContain('Off and on, in both sizes');
        expect(text).toContain('Focus, disabled, and disabled and on');
        expect(text).toContain('A switch inside its label, among fields');

        const first = container.querySelector<HTMLElement>('label [role="switch"]')!;
        expect(first.getAttribute('aria-checked')).toBe('false');
        fireEvent.click(first);
        expect(first.getAttribute('aria-checked')).toBe('true');
    });

    it('hands the form field id to the switch', () => {
        const { container } = render(<SwitchView />);
        const label = Array.from(container.querySelectorAll('label')).find(
            (l) => l.textContent === 'Express service',
        )!;
        const target = document.getElementById(label.htmlFor)!;
        expect(target.getAttribute('role')).toBe('switch');
    });

    it('draws the switch rows and toggles one from its description', () => {
        const { container } = render(<SwitchView />);
        const notify = screen.getByRole('switch', { name: 'Text the customer' });
        expect(notify.getAttribute('aria-checked')).toBe('true');
        fireEvent.click(screen.getByText('Sent once, when the job is marked done.'));
        expect(notify.getAttribute('aria-checked')).toBe('false');
        expect(
            (screen.getByRole('switch', { name: 'Offer a loan bike' }) as HTMLButtonElement)
                .disabled,
        ).toBe(true);
        expect(screen.getByRole('switch', { name: 'Take online bookings' })).toBeTruthy();
        expect(container.textContent).toContain('Without a visible label');
    });

    it('draws the settings rows, one disabled with a reason', () => {
        render(<SwitchView />);
        const text = screen.getByRole('switch', { name: 'Text the customer when the job is done' });
        expect(text.closest('[data-slot="switch-field"]')!.getAttribute('data-side')).toBe('end');
        const safety = screen.getByRole('switch', {
            name: 'Add the safety check to every job',
            description: 'Always on for warranty jobs. Change it in the warranty settings.',
        }) as HTMLButtonElement;
        expect(safety.getAttribute('aria-disabled')).toBe('true');
        expect(safety.disabled).toBe(false);
        fireEvent.click(safety);
        expect(safety.getAttribute('aria-checked')).toBe('true');
        const bookings = screen.getByRole('switch', { name: 'Take online bookings' });
        expect(bookings.closest('[data-slot="switch-field"]')!.querySelector('label')).toBeNull();
    });
});

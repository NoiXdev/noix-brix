import { cleanup, fireEvent, render } from '@testing-library/react';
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
});

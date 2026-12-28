import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { installDomShims } from '../../../../packages/react/src/test/dom';
import { CheckboxView } from './CheckboxView';

installDomShims();
afterEach(cleanup);

describe('the checkbox page', () => {
    it('renders its sections and answers a half-ticked group with a plain tick', () => {
        const { container } = render(<CheckboxView />);
        const text = container.textContent ?? '';
        expect(text).toContain('Unchecked, checked and half-ticked');
        expect(text).toContain('A group and its parent');
        expect(text).toContain('Focus, disabled, and disabled and checked');
        expect(text).toContain('A box inside its label, among fields');
        expect(text).toContain('A box with its label and a line under it');

        const group = container.querySelectorAll<HTMLElement>('label [role="checkbox"]')[0]!;
        expect(group.getAttribute('aria-checked')).toBe('mixed');
        fireEvent.click(group);
        expect(group.getAttribute('aria-checked')).toBe('true');
        fireEvent.click(group);
        expect(group.getAttribute('aria-checked')).toBe('false');
    });
});

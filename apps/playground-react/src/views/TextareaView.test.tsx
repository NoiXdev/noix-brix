import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { TextareaView } from './TextareaView';

afterEach(cleanup);

describe('the textarea page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        const { container } = render(<TextareaView />);

        const text = container.textContent ?? '';
        expect(text).toContain('The plain field');
        expect(text).toContain('Limited, in each of its three states');
        expect(text).toContain('Type past the limit');
        expect(text).toContain('Wording overridden');
        expect(text).toContain('With a label, a hint and its neighbours');
        expect(text).toContain('In a card');
    });

    it('draws the real fields, wires every label, and counts what is typed', () => {
        const { container } = render(<TextareaView />);

        expect(container.querySelectorAll('textarea[data-slot="textarea"]').length).toBeGreaterThan(
            8,
        );
        for (const label of container.querySelectorAll<HTMLLabelElement>('label')) {
            expect(document.getElementById(label.htmlFor)).not.toBeNull();
        }
        const typed = container.querySelector<HTMLTextAreaElement>('[aria-label="Type here"]')!;
        fireEvent.change(typed, { target: { value: 'x'.repeat(90) } });
        const counter = document.getElementById(typed.getAttribute('aria-describedby')!)!;
        expect(counter.getAttribute('data-state')).toBe('over');
        expect(typed.getAttribute('aria-invalid')).toBe('true');
    });
});

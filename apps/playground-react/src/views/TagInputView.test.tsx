import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { TagInputView } from './TagInputView';

afterEach(cleanup);

describe('the tag input page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        const { container } = render(<TagInputView />);

        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const text = container.textContent ?? '';
        for (const title of [
            'Job tags',
            'Suggestions',
            'Tab adds a tag',
            'Paste and the limit',
            'Disabled and read only',
            'Required, with the refusal as the error',
        ])
            expect(text).toContain(title);
        const inputs = Array.from(
            container.querySelectorAll<HTMLInputElement>('input[type="text"]'),
        );
        expect(inputs.map((input) => input.placeholder)).toContain('Tags: 3 of 3');
    });

    it('adds a tag on Tab in the field that commits on Tab, and keeps the Tab', () => {
        const { container } = render(<TagInputView />);

        const input = container.querySelector<HTMLInputElement>('#tag-input-tab')!;
        fireEvent.change(input, { target: { value: 'brake-bleed' } });
        const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
        act(() => {
            input.dispatchEvent(tab);
        });
        expect(tab.defaultPrevented).toBe(true);
        expect(input.value).toBe('');
        expect(input.closest('[data-slot="tag-input"]')?.textContent).toContain('brake-bleed');
    });

    it('hands a refusal to the form field and takes it away on the next keystroke', () => {
        const { container } = render(<TagInputView />);

        const input = Array.from(
            container.querySelectorAll<HTMLInputElement>('input[type="text"]'),
        ).at(-1)!;
        fireEvent.change(input, { target: { value: 'Rear Brake!' } });
        fireEvent.keyDown(input, { key: 'Enter' });
        expect(container.textContent).toContain('Tags take lowercase letters, digits and dashes.');
        fireEvent.change(input, { target: { value: 'Rear Brake!x' } });
        expect(container.textContent).not.toContain(
            'Tags take lowercase letters, digits and dashes.',
        );
    });
});

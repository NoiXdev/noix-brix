import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { RecordAvatarView } from './RecordAvatarView';

afterEach(cleanup);

const avatars = (container: HTMLElement): HTMLElement[] =>
    Array.from(container.querySelectorAll<HTMLElement>('[data-slot="record-avatar"]'));

describe('the record avatar page', () => {
    it('renders its sections', () => {
        const { container } = render(<RecordAvatarView />);

        const text = container.textContent ?? '';
        expect(text).toContain('Initials, and a picture');
        expect(text).toContain('No picture, an empty one, and a size of your own');
        expect(text).toContain('At the head of an edit form');
    });

    it('draws eight avatars, one of them with a picture', () => {
        const { container } = render(<RecordAvatarView />);

        expect(avatars(container)).toHaveLength(8);
        expect(container.querySelectorAll('[data-slot="record-avatar"] img')).toHaveLength(1);
    });

    it('draws its field with the ported form field and input, and the initials follow it', () => {
        const { container } = render(<RecordAvatarView />);

        const input = container.querySelector<HTMLInputElement>('input[data-slot="input"]')!;
        expect(input.value).toBe('Noelia Hermann');
        expect(container.querySelector('label')!.htmlFor).toBe(input.id);
        const head = avatars(container)[7]!;
        expect(head.textContent).toBe('NH');
        fireEvent.change(input, { target: { value: 'berta' } });
        expect(head.textContent).toBe('B');
        fireEvent.change(input, { target: { value: '  ' } });
        expect(head.textContent).toBe('?');
    });
});

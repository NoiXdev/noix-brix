import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { BuildStampView } from './BuildStampView';

afterEach(cleanup);

describe('the build stamp page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        const { container } = render(<BuildStampView />);

        const text = container.textContent ?? '';
        expect(text).toContain('A build with a commit');
        expect(text).toContain('A build without a commit');
        expect(text).toContain('With status items');
        expect(text).toContain('No build');
        expect(text).toContain('At the foot of a navigation, beside a form');
    });

    it('draws six stamps: four with a commit, one without, and one saying DEV', () => {
        const { container } = render(<BuildStampView />);

        const stamps = Array.from(container.querySelectorAll('[data-slot="build-stamp"]'));
        expect(stamps).toHaveLength(6);
        expect(stamps.filter((s) => s.querySelector('.font-mono'))).toHaveLength(4);
        expect(stamps.filter((s) => s.textContent === 'DEV')).toHaveLength(1);
        expect(stamps.filter((s) => s.textContent === '1.4.0')).toHaveLength(1);
    });

    it('draws its field with the ported form field and input, and the field is editable', () => {
        const { container } = render(<BuildStampView />);

        const input = container.querySelector<HTMLInputElement>('input[data-slot="input"]')!;
        expect(input.value).toBe('T-1042');
        expect(container.querySelector('label')!.htmlFor).toBe(input.id);
        fireEvent.change(input, { target: { value: 'T-2000' } });
        expect(input.value).toBe('T-2000');
    });

    it('hands two status dots to each stamp of the status section', () => {
        const { container } = render(<BuildStampView />);

        const groups = container.querySelectorAll('[data-slot="build-stamp-status"]');
        expect(groups).toHaveLength(2);
        for (const group of groups)
            expect(group.querySelectorAll('[data-slot="status-dot"]')).toHaveLength(2);
    });
});

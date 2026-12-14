import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CopyView } from './CopyView';

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

describe('the copy page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        const { container } = render(<CopyView />);

        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const text = container.textContent ?? '';
        for (const title of ['The button', 'Field', 'Snippet', 'When the clipboard refuses'])
            expect(text).toContain(title);
        expect(text).toContain('Under a label');
        expect(container.querySelectorAll('[data-slot="copy-field"]').length).toBeGreaterThan(3);
        expect(container.querySelectorAll('[data-slot="code-snippet"]').length).toBeGreaterThan(2);
    });

    it('draws a key in groups of four', () => {
        const { container } = render(<CopyView />);
        const values = [...container.querySelectorAll('[data-slot="copy-field-value"]')].map(
            (el) => el.textContent,
        );
        expect(values).toContain('4F7A 9C2E 81B0 5D36');
    });

    it('puts the clipboard back when the switch goes off and when the page goes away', async () => {
        const writeText = vi.fn().mockResolvedValue(undefined);
        vi.stubGlobal('navigator', { clipboard: { writeText }, platform: 'Win32' });
        const { getByRole, unmount } = render(<CopyView />);
        const toggle = getByRole('button', { name: /Refuse copying/ });

        await act(async () => void fireEvent.click(toggle));
        expect(toggle.getAttribute('aria-pressed')).toBe('true');
        await expect(navigator.clipboard.writeText('x')).rejects.toThrow('refused');
        await act(async () => void fireEvent.click(toggle));
        expect(navigator.clipboard.writeText).toBe(writeText);

        await act(async () => void fireEvent.click(toggle));
        expect(navigator.clipboard.writeText).not.toBe(writeText);
        unmount();
        expect(navigator.clipboard.writeText).toBe(writeText);
    });
});

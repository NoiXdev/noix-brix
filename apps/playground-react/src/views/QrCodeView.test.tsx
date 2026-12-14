import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { QrCodeView } from './QrCodeView';

afterEach(cleanup);

/** Lets the generator's import settle, which takes more than a microtask under the runner. */
async function settle(): Promise<void> {
    for (let i = 0; i < 20; i++) {
        await act(async () => {
            await new Promise((resolve) => setTimeout(resolve, 0));
        });
    }
}

describe('the QR code page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const { container } = render(<QrCodeView />);
        const text = container.textContent ?? '';
        for (const title of ['Sizes', 'On the plate', 'On a themed ground', 'In a setup dialog'])
            expect(text).toContain(title);
    });

    it('draws the three sizes and the four states under both placeholders', async () => {
        const { container } = render(<QrCodeView />);
        await settle();
        const codes = [...container.querySelectorAll<HTMLElement>('[data-slot="qr-code"]')];
        const widths = codes.map((code) => code.style.width);
        for (const size of ['128px', '160px', '200px']) expect(widths).toContain(size);
        for (const placeholder of ['plate', 'themed']) {
            const states = codes
                .filter((code) => code.dataset.placeholder === placeholder)
                .map((code) => code.dataset.state);
            for (const state of ['drawn', 'loading', 'too-long', 'failed'])
                expect(states, placeholder).toContain(state);
        }
    });
});

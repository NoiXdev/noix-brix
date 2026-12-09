import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { CopyHint } from './CopyHint';

afterEach(cleanup);

describe('CopyHint', () => {
    it('draws the keys as caps inside the sentence', () => {
        const { container } = render(
            <CopyHint template="Press {keys} to copy." keys={['Ctrl', 'C']} />,
        );
        const hint = container.querySelector('[data-slot="copy-hint"]')!;
        expect(hint.classList.contains('text-muted-foreground')).toBe(true);
        expect([...hint.querySelectorAll('kbd')].map((key) => key.textContent)).toEqual([
            'Ctrl',
            'C',
        ]);
        expect(hint.textContent).toBe('Press Ctrl+C to copy.');
    });

    it('draws a sentence without the placeholder as written', () => {
        const { container } = render(<CopyHint template="Copy it by hand." keys={['Ctrl', 'C']} />);
        expect(container.querySelector('kbd')).toBeNull();
        expect(container.textContent).toBe('Copy it by hand.');
    });
});

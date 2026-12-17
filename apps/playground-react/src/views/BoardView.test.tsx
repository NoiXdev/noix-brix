import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { BoardView } from './BoardView';

afterEach(cleanup);

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 5)));

async function press(target: Element, key: string): Promise<void> {
    await act(async () => {
        target.dispatchEvent(
            new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
        );
    });
    await settle();
}

describe('the board page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        const { container } = render(<BoardView />);

        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const text = container.textContent ?? '';
        for (const title of [
            'The workshop board',
            'Cards with their label only',
            'Moving by keyboard or by pointer',
            'Beside a setting',
        ])
            expect(text).toContain(title);
        expect(container.querySelectorAll('[data-slot="board"]')).toHaveLength(3);
        expect(container.querySelector('[data-slot="board-over-limit"]')!.textContent).toBe(
            '1 over the limit of 4',
        );
        expect(
            container.querySelector('[data-slot="board-collapsed"]')!.getAttribute('aria-label'),
        ).toBe('Collected, Cards: 1, collapsed');
    });

    it('refuses a move into Waiting for parts and takes one into Ready', async () => {
        const { container } = render(<BoardView />);
        const card = (id: string) =>
            container.querySelector<HTMLElement>(`[data-slot="board-card"][data-card="${id}"]`)!;

        act(() => card('1045').focus());
        for (const key of [' ', 'ArrowRight', ' ']) await press(document.activeElement!, key);
        expect(container.querySelector('[data-slot="board-refusal"]')!.textContent).toBe(
            '#1045 cannot go here: it has no parts on order.',
        );
        for (const key of [' ', 'ArrowRight', 'ArrowRight', ' '])
            await press(document.activeElement!, key);
        const ready = container.querySelector('[data-slot="board-column"][data-column="ready"]')!;
        expect(
            [...ready.querySelectorAll<HTMLElement>('[data-slot="board-card"]')].map(
                (el) => el.dataset.card,
            ),
        ).toContain('1045');
    });
});

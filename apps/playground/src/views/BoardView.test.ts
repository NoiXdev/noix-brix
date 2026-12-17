import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import BoardView from './BoardView.vue';

enableAutoUnmount(afterEach);

const wait = (ms = 5) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function press(target: Element, key: string): Promise<void> {
    target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    await flushPromises();
    await wait();
    await flushPromises();
}

describe('the board page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(BoardView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('board');
        const text = page.text();
        for (const title of [
            'The workshop board',
            'Cards with their label only',
            'Moving by keyboard or by pointer',
            'Beside a setting',
        ])
            expect(text).toContain(title);
        expect(page.findAll('[data-slot="board"]')).toHaveLength(3);
        expect(page.find('[data-slot="board-over-limit"]').text()).toBe('1 over the limit of 4');
        expect(page.find('[data-slot="board-collapsed"]').attributes('aria-label')).toBe(
            'Collected, Cards: 1, collapsed',
        );
    });

    it('refuses a move into Waiting for parts and takes one into Ready', async () => {
        const page = mount(BoardView, { attachTo: document.body });
        await flushPromises();
        await wait();
        const card = (id: string) =>
            page.get(`[data-slot="board-card"][data-card="${id}"]`).element as HTMLElement;

        card('1045').focus();
        for (const key of [' ', 'ArrowRight', ' ']) await press(document.activeElement!, key);
        expect(page.find('[data-slot="board-refusal"]').text()).toBe(
            '#1045 cannot go here: it has no parts on order.',
        );
        for (const key of [' ', 'ArrowRight', 'ArrowRight', ' '])
            await press(document.activeElement!, key);
        const ready = page.get('[data-slot="board-column"][data-column="ready"]');
        expect(
            ready.findAll('[data-slot="board-card"]').map((el) => el.attributes('data-card')),
        ).toContain('1045');
    });
});

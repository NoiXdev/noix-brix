import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import CommentsView from './CommentsView.vue';

enableAutoUnmount(afterEach);

const page = async () => {
    const wrapper = mount(CommentsView, { attachTo: document.body });
    await flushPromises();
    return wrapper;
};

describe('the comments page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const view = await page();

        expect(view.findComponent(FamilyPage).props('family')).toBe('comments');

        const text = view.text();

        expect(text).toContain('Both densities, on the same comment');
        expect(text).toContain('A thread, with answers, an unread comment and marked levels');
        expect(text).toContain('Three empty states, which are three different facts');
        expect(text).toContain('No silent escalation');
        expect(text).toContain('The warning comes from the flag, never from the name');
        expect(text).toContain('Five levels, past what the switch was drawn for');
        expect(text).toContain("The composer, which is the family's one form control");
        expect(text).toContain('A message with attachments');
    });

    it('draws an attachments row only under the thread comment that carries a photo', async () => {
        await page();
        const thread = [...document.querySelectorAll('[data-slot="comment-message"]')].find(
            (message) => message.textContent?.includes('rear chain is stretched'),
        )!;
        const rows = thread.querySelectorAll('[data-slot="comment-attachments"]');

        expect(rows).toHaveLength(1);
        expect(rows[0]!.querySelector('img')?.alt).toBe('A photo of the worn chain');
        expect(thread.textContent).toContain('Order a cassette too.');
    });

    it('draws two file previews in a message’s attachments row', async () => {
        await page();
        const row = document.querySelector('[data-slot="comment-attachments"]')!;

        expect([...row.querySelectorAll('img')].map((image) => image.alt)).toEqual([
            'A photo of the worn chain',
            'The parts quote',
        ]);
    });

    // Fails if: an open state is declared again. Every state of this family is drawn at rest, and
    // the thread's status line is one node that stays put — so a driven filter adds no element and
    // the walk refuses it with "left closed: 1 declared state the walk did not drive". Measured on
    // the page before this was withdrawn. A standing refusal on the instrument's panel hides the
    // real one on the day a state genuinely fails to open.
    it('declares no open states, because every state is on the page at rest', async () => {
        expect((await page()).findComponent(FamilyPage).props('openStates')).toBeUndefined();
    });

    // Fails if: the page stops drawing five levels. `SegmentedChoice`'s docblock stops at four,
    // the level model is unbounded, and Review Focus 6 is that the answer has to be LOOKED at —
    // which needs the row actually on the page.
    it('draws a five-level switch, past what the control was drawn for', async () => {
        const view = await page();
        const groups = view.findAll('[data-testid="comment-levels"]');

        expect(groups.length).toBeGreaterThan(0);
        expect(Math.max(...groups.map((group) => group.findAll('[role="radio"]').length))).toBe(5);
    });

    // Fails if: the composer stops being wired to the page's own submit, or the guard stops
    // holding. A double press must log one submit, which is the defect this family does not
    // inherit, shown on the page rather than only in a unit test.
    //
    // The line the page writes carries a COUNT, and that is what makes the second half of this
    // case an assertion rather than a decoration: the rest of the line — level and length — is
    // identical on a second submit, so comparing the line to itself would pass with the latch
    // removed. With the count in it, a second submit that gets through reads `submit 2`.
    it('sends a refused text again, unchanged', async () => {
        const view = await page();
        const line = view.get('[data-testid="comments-refused"]');
        const send = line.element.previousElementSibling!.querySelector<HTMLElement>(
            '[data-testid="comment-send"]',
        )!;
        let now = 1000;
        const clock = vi.spyOn(performance, 'now').mockImplementation(() => now);
        for (const tries of [1, 2]) {
            now += 600;
            send.click();
            send.click();
            await flushPromises();
            expect(line.text()).toBe(`Not sent. Tries: ${tries}`);
        }
        clock.mockRestore();
    });

    it('logs one submit for a double press on the form section’s composer', async () => {
        const view = await page();
        const log = view.get('[data-testid="comments-log"]');

        expect(log.text()).toBe('nothing yet');

        // The composer the log stands under.
        const send = log.element.previousElementSibling!.querySelector<HTMLElement>(
            '[data-testid="comment-send"]',
        )!;

        send.click();
        await flushPromises();

        expect(log.text()).toContain('submit 1 · level');
        const once = log.text();

        send.click();
        await flushPromises();

        expect(log.text()).toBe(once);
        expect(log.text()).not.toContain('submit 2');
    });

    // Fails if: the page stops showing all three empty states, which are the three different
    // facts the family exists to tell apart.
    it('shows the loading, empty and filtered-empty states together', async () => {
        const states = (await page())
            .findAll('[data-slot="comment-thread-empty"]')
            .map((one) => one.attributes('data-state'));

        expect(states).toContain('loading');
        expect(states).toContain('empty');
        expect(states).toContain('filtered');
    });

    it('says nothing about comments beside events alone', async () => {
        const alone = (await page())
            .findAll('[data-slot="comment-thread"]')
            .filter((thread) => !thread.find('[data-slot="comment-message"]').exists())
            .filter((thread) => thread.find('[data-slot="comment-thread-event"]').exists());

        expect(alone).toHaveLength(1);
        expect(alone[0]!.get('[role="status"]').text()).toBe('');
    });

    it('marks a note in the warning tone of the theme', async () => {
        const view = await page();
        const badge = view
            .findAll('[data-testid="comment-level"]')
            .find(
                (one) =>
                    one.text() === 'Workshop only' && one.attributes('data-tone') === 'warning',
            );
        expect(badge).toBeDefined();
    });

    it('jumps to the named answer and rings its item', async () => {
        const view = await page();
        const item = view.get('#jump-answer');
        expect(item.get('[role="article"]').attributes('aria-label')).toBe('Answer by Mara Linden');
        expect(item.classes()).not.toContain('ring-2');

        const button = view.findAll('button').find((one) => one.text() === 'Go to the answer')!;
        await button.trigger('click');

        expect(item.classes()).toContain('ring-2');
    });

    it('draws events between the comments and the attachment boxes', async () => {
        const view = await page();
        expect(view.findAll('[data-slot="comment-thread-event"]').length).toBeGreaterThanOrEqual(4);
        const links = view.findAll('[data-slot="comment-attachment"] a');
        expect(links.map((link) => link.attributes('aria-label'))).toEqual([
            'rear-hub-crack.jpg, 1.2 MB',
            'quote-freehub.pdf, 84 kB',
        ]);
    });
});

import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import RichEditorView from './RichEditorView.vue';

enableAutoUnmount(afterEach);

// jsdom lays nothing out, so a `Range` has no rectangles at all; the editor asks a range for them
// when it scrolls the caret into view after a focused command.
if (typeof Range.prototype.getClientRects !== 'function') {
    Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
    Range.prototype.getBoundingClientRect = () => new DOMRect();
}

/** The editors are built in `onMounted`, and their content moved in on the next tick. */
const page = async () => {
    const wrapper = mount(RichEditorView, { attachTo: document.body });
    await flushPromises();
    await new Promise((resolve) => setTimeout(resolve, 15));
    return wrapper;
};

const areas = () => [...document.querySelectorAll<HTMLElement>('[contenteditable="true"]')];
const boxes = () => [...document.querySelectorAll<HTMLElement>('[data-slot="rich-editor"]')];

describe('the rich editor page', () => {
    it('renders its sections in order, and the family it takes its facts from', async () => {
        const view = await page();
        expect(view.findComponent(FamilyPage).props('family')).toBe('rich-editor');

        const text = view.text();
        const at = [
            'Everything the content styles draw',
            'A short note',
            'An allowlist',
            'Remove formatting',
            "The workshop's own buttons",
            'Empty',
            'Asking for a link',
            'Beside the fields it ships with',
            'Invalid',
            'Usage',
        ].map((title) => text.indexOf(title));
        expect(at.every((index) => index >= 0)).toBe(true);
        expect([...at].sort((a, b) => a - b)).toEqual(at);
        expect(boxes()).toHaveLength(9);
        expect(areas()).toHaveLength(9);
    });

    it('drops what the allowlist leaves out, and draws the workshop’s buttons last', async () => {
        await page();
        const allowlisted = areas()[2]!;

        expect(allowlisted.querySelector('u')).toBeNull();
        expect(allowlisted.querySelector('h1')).toBeNull();
        expect(allowlisted.textContent).toContain('Swap the chain');
        const link = allowlisted.querySelector('a')!;
        expect(link.getAttribute('href')).toBe('https://workshop.test/wear');
        expect(link.getAttribute('target')).toBe('_blank');
        expect(link.getAttribute('rel')).toBe('noreferrer noopener');
        expect(link.hasAttribute('class')).toBe(false);
        const buttons = [...boxes()[4]!.querySelectorAll('[data-testid="rich-editor-action"]')];
        expect(buttons.map((button) => button.getAttribute('data-action'))).toEqual([
            'customer-name',
            'part-number',
        ]);
    });

    it('inserts the placeholder token through the handle', async () => {
        await page();

        boxes()[4]!.querySelector<HTMLButtonElement>('[data-action="customer-name"]')!.click();
        await flushPromises();

        expect(areas()[4]!.textContent).toContain('{customer_name}');
    });

    it('marks the empty work-done field invalid', async () => {
        const view = await page();

        expect(boxes()[8]!.getAttribute('aria-invalid')).toBe('true');
        expect(areas()[8]!.getAttribute('aria-invalid')).toBe('true');
        expect(view.text()).toContain('Write what was done on the bike.');
    });
});

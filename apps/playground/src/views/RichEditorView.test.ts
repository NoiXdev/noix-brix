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

const areas = () => [...document.querySelectorAll<HTMLElement>('[contenteditable="true"]')];
const boxes = () => [...document.querySelectorAll<HTMLElement>('[data-slot="rich-editor"]')];
/** Every built editable area, read-only ones included. */
const built = () => [
    ...document.querySelectorAll<HTMLElement>(
        '[data-testid="rich-editor-content"] > [contenteditable]',
    ),
];
/** The editable area of the editor in box `index`. */
const area = (index: number) =>
    boxes()[index]!.querySelector<HTMLElement>(
        '[data-testid="rich-editor-content"] > [contenteditable]',
    )!;

/** The editors are built in `onMounted`, and their content moved in on the next tick. */
const page = async () => {
    const wrapper = mount(RichEditorView, { attachTo: document.body });
    await flushPromises();
    // The preset demos build once their libraries have arrived through `import()`.
    for (let tries = 0; tries < 100 && built().length < 18; tries += 1) {
        await new Promise((resolve) => setTimeout(resolve, 15));
    }
    await new Promise((resolve) => setTimeout(resolve, 15));
    return wrapper;
};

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
            'Mentions',
            'A table',
            'Pictures by upload',
            'Merge fields',
            'Merge fields, read-only',
            "A chip row of the caller's own",
            "A toolbar menu of the workshop's own",
            'A document as JSON',
            'Empty',
            'Asking for a link',
            'Beside the fields it ships with',
            'Invalid',
            'Invalid, with merge fields',
            'Usage',
        ].map((title) => text.indexOf(title));
        expect(at.every((index) => index >= 0)).toBe(true);
        expect([...at].sort((a, b) => a - b)).toEqual(at);
        expect(boxes()).toHaveLength(18);
        expect(built()).toHaveLength(18);
        // The read-only notice is the one area that is not editable.
        expect(built().filter((el) => el.getAttribute('contenteditable') === 'true')).toHaveLength(
            17,
        );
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

        expect(boxes()[16]!.getAttribute('aria-invalid')).toBe('true');
        expect(area(16).getAttribute('aria-invalid')).toBe('true');
        expect(view.text()).toContain('Write what was done on the bike.');
    });

    it('draws the three presets: a mention atom, a table with its menu, an upload region', async () => {
        await page();
        expect(areas()[5]!.querySelector('[data-type="mention"][data-id="ml"]')).not.toBeNull();
        expect(areas()[6]!.querySelectorAll('th')).toHaveLength(3);
        expect(boxes()[6]!.querySelector('[data-testid="rich-editor-table"]')).not.toBeNull();
        expect(boxes()[7]!.querySelector('[role="status"]')).not.toBeNull();
    });

    it('draws the merge field chips in each notice, the unknown one included', async () => {
        await page();
        for (const index of [8, 9, 11]) {
            const chips = area(index).querySelectorAll('[data-type="merge-field"]');
            expect(chips).toHaveLength(6);
            expect(area(index).querySelector('[data-unknown]')?.textContent).toContain(
                'frame_size',
            );
        }
        expect(area(9).getAttribute('contenteditable')).toBe('false');
        expect(boxes()[8]!.querySelector('[data-testid="rich-editor-fields"]')).not.toBeNull();
        expect(boxes()[17]!.getAttribute('aria-invalid')).toBe('true');
        expect(boxes()[17]!.querySelector('[data-testid="rich-editor-fields"]')).not.toBeNull();
    });

    it('inserts a field from the caller’s own chip row', async () => {
        await page();
        const row = boxes()[10]!.parentElement!.querySelectorAll<HTMLButtonElement>('button');
        const bike = [...row].find((button) => button.textContent?.trim() === 'Bike')!;
        bike.click();
        await flushPromises();
        expect(
            area(10).querySelector('[data-type="merge-field"][data-token="bike"]'),
        ).not.toBeNull();
    });

    it('draws the workshop’s toolbar: the signature toggle, the Snippets menu, Field and Table', async () => {
        await page();
        const box = boxes()[11]!;
        expect(box.querySelector('[data-action="signature"]')?.hasAttribute('aria-pressed')).toBe(
            true,
        );
        expect(box.querySelector('[data-action="snippets"]')?.getAttribute('aria-haspopup')).toBe(
            'menu',
        );
        expect(box.querySelector('[data-testid="rich-editor-fields"]')).not.toBeNull();
        expect(box.querySelector('[data-testid="rich-editor-table"]')).not.toBeNull();
    });

    it('declares its open states by name', async () => {
        const view = await page();
        const names = (
            view.findComponent(FamilyPage).props('openStates') as { name: string }[]
        ).map((state) => state.name);
        expect(names).toEqual([
            'the link dialog open',
            'the table menu open',
            'the Field menu open, Total highlighted',
            'the field list open on {{to',
            'the Snippets menu open',
        ]);
    });

    it('opens the field list and the Snippets menu through their states, and closes them', async () => {
        const view = await page();
        const states = view.findComponent(FamilyPage).props('openStates') as {
            name: string;
            open: () => Promise<void>;
            close: () => Promise<void>;
        }[];
        const state = (name: string) => states.find((each) => each.name === name)!;

        await state('the field list open on {{to').open();
        const list = () => document.querySelector('[data-slot="rich-editor-mention-list"]');
        expect(list()?.textContent).toContain('Total');
        await state('the field list open on {{to').close();
        await flushPromises();
        expect(list()).toBeNull();

        await state('the Snippets menu open').open();
        const rows = [...document.querySelectorAll('[role="menuitem"]')];
        expect(rows.map((row) => row.textContent?.trim())).toEqual([
            'Opening hours paragraph',
            'Warranty note12 months',
            'Last visit summary',
        ]);
        await state('the Snippets menu open').close();
        expect(document.querySelector('[role="menuitem"]')).toBeNull();
    });
});

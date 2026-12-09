import { provideUiLabels } from '../../labels';
import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';
// The package barrel, not `./Pagination.vue`: the slot cases below have to mount what a
// consumer mounts, so the whole suite does.
import { Pagination } from '../../index';
import type { PageSize, PerPageChoice } from '@noix-dev/brix-core';

const base = { currentPage: 2, lastPage: 4, total: 83, perPage: 25 };
const paged = { currentPage: 2, lastPage: 13, total: 312, perPage: 25 };

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

const dialog = () => document.querySelector('[data-testid="page-show-all-dialog"]');
const confirmButton = () =>
    document.querySelector<HTMLButtonElement>('[data-testid="confirm-dialog-confirm"]');
const cancelButton = () =>
    document.querySelector<HTMLButtonElement>('[data-testid="confirm-dialog-cancel"]');

// Attached to the document on purpose: reka portals the open menu and the dialog to <body>,
// and focus only moves between elements that are in the document.
function mountPager(props: Record<string, unknown> = {}, slots: Record<string, unknown> = {}) {
    const wrapper = mount(Pagination, {
        props: { ...base, ...props },
        slots: slots as Record<string, () => unknown>,
        attachTo: document.body,
    });
    mounted.push(wrapper);
    return wrapper;
}

async function mountSwitch(props: Record<string, unknown> = {}) {
    const wrapper = mountPager({ ...paged, pageSizeSwitch: true, ...props });
    await flushPromises();
    return wrapper;
}

const trigger = (wrapper: VueWrapper) => wrapper.get('[data-testid="page-size-select"]');
const option = (value: string | number) =>
    document.body.querySelector<HTMLElement>(`[data-testid="page-size-option-${value}"]`);
const rangeOf = (wrapper: VueWrapper) => wrapper.get('[data-testid="page-range"]').text();
const prevOf = (wrapper: VueWrapper) => wrapper.get<HTMLButtonElement>('[data-testid="page-prev"]');
const nextOf = (wrapper: VueWrapper) => wrapper.get<HTMLButtonElement>('[data-testid="page-next"]');

async function openSwitch(wrapper: VueWrapper) {
    await trigger(wrapper).trigger('click');
    await flushPromises();
}

/** An explicit choice: open the switch, click the entry. */
async function choose(wrapper: VueWrapper, value: string | number) {
    await openSwitch(wrapper);
    option(value)!.click();
    await flushPromises();
}

/** A key pressed on the element that holds focus, the way a keyboard delivers it. */
async function press(target: Element | null, key: string): Promise<void> {
    target?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    await flushPromises();
}

describe('Pagination', () => {
    it('shows the page position', () => {
        const wrapper = mountPager();
        expect(wrapper.text()).toContain('Page 2 / 4');
    });

    it('emits the next and the previous page', async () => {
        const wrapper = mountPager();
        await nextOf(wrapper).trigger('click');
        expect(wrapper.emitted('update:page')![0]).toEqual([3]);
        await prevOf(wrapper).trigger('click');
        expect(wrapper.emitted('update:page')![1]).toEqual([1]);
    });

    it('disables previous on the first page and next on the last', () => {
        const first = mountPager({ currentPage: 1 });
        expect(prevOf(first).attributes('disabled')).toBeDefined();
        expect(nextOf(first).attributes('disabled')).toBeUndefined();
        const last = mountPager({ currentPage: 4 });
        expect(nextOf(last).attributes('disabled')).toBeDefined();
        expect(prevOf(last).attributes('disabled')).toBeUndefined();
    });

    it('names the two arrow buttons, which show a glyph and no words', () => {
        const wrapper = mountPager();
        expect(prevOf(wrapper).attributes('aria-label')).toBe('Previous page');
        expect(nextOf(wrapper).attributes('aria-label')).toBe('Next page');
    });

    it('renders a caller-supplied page label and passes it the clamped last page', () => {
        const pageLabel = vi.fn((current: number, last: number) => `Sheet ${current} of ${last}`);
        const wrapper = mountPager({ currentPage: 1, lastPage: 0, pageLabel });
        expect(wrapper.text()).toContain('Sheet 1 of 1');
        expect(pageLabel).toHaveBeenCalledWith(1, 1);
    });

    // The three edges of a pager. Each is a different way for it to say something false, and
    // each is asserted on what the reader sees AND on what a click would do.
    describe('at its edges', () => {
        // Nothing to page through: the reader must not be offered a page 0, a "0 / 0", or an
        // arrow that goes somewhere. A parent that has not heard from the server yet passes
        // `lastPage: 0`, which is also this case.
        it('shows an empty result as page 1 of 1 with both arrows disabled', () => {
            for (const currentPage of [1, 5]) {
                const wrapper = mountPager({ currentPage, lastPage: 0, total: 0 });
                expect(rangeOf(wrapper)).toBe('0 entries');
                expect(wrapper.text()).toContain('Page 1 / 1');
                expect(prevOf(wrapper).attributes('disabled')).toBeDefined();
                expect(nextOf(wrapper).attributes('disabled')).toBeDefined();
            }
        });

        // One page, whatever it holds: a range that ends at the total and no way to leave.
        it('shows exactly one page with its whole range and both arrows disabled', () => {
            const wrapper = mountPager({ currentPage: 1, lastPage: 1, total: 10, perPage: 25 });
            expect(rangeOf(wrapper)).toBe('1–10 of 10');
            expect(wrapper.text()).toContain('Page 1 / 1');
            expect(prevOf(wrapper).attributes('disabled')).toBeDefined();
            expect(nextOf(wrapper).attributes('disabled')).toBeDefined();
        });

        // The one that renders an empty table with a pager pointing nowhere. A filter narrowed
        // the result from many pages to two while the parent still held page 7. Unclamped, the
        // pager reads "Page 7 / 2", a range of "151–40 of 40", and its previous arrow goes to
        // page 6, which does not exist either.
        it('clamps a current page that a narrowed result left past the last one', async () => {
            const wrapper = mountPager({ currentPage: 7, lastPage: 2, total: 40, perPage: 25 });
            expect(wrapper.text()).toContain('Page 2 / 2');
            expect(rangeOf(wrapper)).toBe('26–40 of 40');
            expect(nextOf(wrapper).attributes('disabled')).toBeDefined();
            expect(prevOf(wrapper).attributes('disabled')).toBeUndefined();

            // The arrow steps from the page it shows: back to page 1, never to 6.
            await prevOf(wrapper).trigger('click');
            expect(wrapper.emitted('update:page')).toEqual([[1]]);
        });

        // A parent that has not heard from the server yet passes a placeholder `lastPage` of 1
        // beside a page restored from the address. Mounting with that must not overwrite it.
        it('does not emit on mount, even when it clamps', async () => {
            const wrapper = mountPager({ currentPage: 7, lastPage: 2, total: 40 });
            await flushPromises();
            expect(wrapper.emitted('update:page')).toBeUndefined();
            expect(wrapper.emitted('update:perPage')).toBeUndefined();
        });

        // A result that narrows while the pager is on screen: the pager asks the parent for the
        // page it now shows, once. A parent that clamps its own page makes the two equal, so
        // nothing loops.
        it('follows the parent when the result narrows, and asks for the page it shows once', async () => {
            const wrapper = mountPager({ currentPage: 7, lastPage: 13, total: 312 });
            expect(rangeOf(wrapper)).toBe('151–175 of 312');
            expect(wrapper.emitted('update:page')).toBeUndefined();
            await wrapper.setProps({ lastPage: 2, total: 40 });
            expect(wrapper.text()).toContain('Page 2 / 2');
            expect(rangeOf(wrapper)).toBe('26–40 of 40');
            expect(nextOf(wrapper).attributes('disabled')).toBeDefined();
            expect(wrapper.emitted('update:page')).toEqual([[2]]);
            await flushPromises();
            expect(wrapper.emitted('update:page')).toHaveLength(1);
        });

        it('stops asking once the parent has applied the page', async () => {
            const wrapper = mountPager({ currentPage: 7, lastPage: 13, total: 312 });
            await wrapper.setProps({ lastPage: 2, total: 40 });
            await wrapper.setProps({ currentPage: 2 });
            await wrapper.setProps({ total: 39 });
            expect(wrapper.emitted('update:page')).toEqual([[2]]);
        });

        // A store that writes `total` a tick before `lastPage`. For that tick the inputs
        // contradict each other (312 entries at 25 a page cannot be 1 page), and a pager that
        // acted on them would overwrite the page restored from the address with 1.
        it('stays silent while the inputs contradict each other, then decides on coherent ones', async () => {
            const link = mountPager({ currentPage: 7, lastPage: 1, total: 0, perPage: 25 });
            await link.setProps({ total: 312 });
            expect(link.emitted('update:page')).toBeUndefined();
            await link.setProps({ lastPage: 13 });
            expect(link.emitted('update:page')).toBeUndefined();

            // The same for a result that narrows: `total` lands first, `lastPage` after.
            const narrowing = mountPager({ currentPage: 7, lastPage: 13, total: 312 });
            await narrowing.setProps({ total: 40 });
            expect(narrowing.emitted('update:page')).toBeUndefined();
            await narrowing.setProps({ lastPage: 2 });
            expect(narrowing.emitted('update:page')).toEqual([[2]]);
        });

        // Show all is one request of up to 500 rows: `perPage` is the cap, and a parent that
        // passes the cap with its own `lastPage` is coherent, so the clamp still works there.
        it('still asks in show-all mode when the parent passes the cap as the page size', async () => {
            const wrapper = mountPager({
                currentPage: 5,
                lastPage: 3,
                total: 1234,
                perPage: 500,
                showAll: true,
            });
            await wrapper.setProps({ total: 1233 });
            expect(wrapper.emitted('update:page')).toEqual([[3]]);
        });

        // A page size of 0 divides to Infinity, which matches no `lastPage`: silent, on purpose.
        it('stays silent for a page size of zero rather than computing a page count from it', async () => {
            const wrapper = mountPager({ currentPage: 7, lastPage: 2, total: 40, perPage: 0 });
            await wrapper.setProps({ total: 41 });
            expect(wrapper.emitted('update:page')).toBeUndefined();
        });

        // `total: 0` is also what a parent passes before anything has loaded, so it cannot be
        // told from an empty result. The pager shows page 1 and leaves the held page alone.
        it('does not emit for an empty total, which may only mean nothing has loaded', async () => {
            const wrapper = mountPager({ currentPage: 7, lastPage: 13, total: 312 });
            await wrapper.setProps({ lastPage: 0, total: 0 });
            expect(wrapper.text()).toContain('Page 1 / 1');
            expect(wrapper.emitted('update:page')).toBeUndefined();
        });

        it('reads a page below 1 as the first page', () => {
            const wrapper = mountPager({ currentPage: 0 });
            expect(wrapper.text()).toContain('Page 1 / 4');
            expect(rangeOf(wrapper)).toBe('1–25 of 83');
            expect(prevOf(wrapper).attributes('disabled')).toBeDefined();
        });
    });

    describe('range', () => {
        it('shows the visible range of the page', () => {
            expect(rangeOf(mountPager(paged))).toBe('26–50 of 312');
        });

        it('clips the range on the last page', () => {
            expect(rangeOf(mountPager({ ...paged, currentPage: 13 }))).toBe('301–312 of 312');
        });
    });

    describe('page size switch', () => {
        it('is absent by default', () => {
            const wrapper = mountPager(paged);
            expect(wrapper.find('[data-testid="page-size-select"]').exists()).toBe(false);
            expect(document.querySelector('[data-testid="page-show-all-dialog"]')).toBeNull();
        });

        it('shows the current size on a named menu button', async () => {
            const wrapper = await mountSwitch();
            const button = trigger(wrapper);
            expect(button.attributes('aria-label')).toBe('Entries per page: 25 per page');
            expect(button.attributes('aria-haspopup')).toBe('menu');
            expect(button.text()).toBe('25 per page');
        });

        it('lists all sizes plus show all, with the current one checked', async () => {
            const wrapper = await mountSwitch();
            await openSwitch(wrapper);
            const entries = [...document.body.querySelectorAll('[role="menuitemradio"]')];
            expect(entries.map((o) => o.textContent?.trim())).toEqual([
                '10 per page',
                '15 per page',
                '20 per page',
                '25 per page',
                '30 per page',
                '40 per page',
                '50 per page',
                'Show all (max. 500)',
            ]);
            expect(entries.filter((o) => o.getAttribute('aria-checked') === 'true')).toEqual([
                option(25),
            ]);
        });

        it('draws the tick on the checked entry only', async () => {
            const wrapper = await mountSwitch();
            await openSwitch(wrapper);
            expect(option(25)!.querySelector('svg')).not.toBeNull();
            expect(option(10)!.querySelector('svg')).toBeNull();
            expect(option('all')!.querySelector('svg')).toBeNull();
        });

        it('sets "show all" apart with a separator that is not an option', async () => {
            const wrapper = await mountSwitch();
            await openSwitch(wrapper);
            const separator = document.body.querySelector('[role="separator"]');
            expect(separator).not.toBeNull();
            expect(separator!.nextElementSibling).toBe(option('all'));
            expect(document.body.querySelectorAll('[role^="menuitem"]')).toHaveLength(8);
        });

        // The menu is a short list of short numbers, which is why the panel's 256px floor
        // was made a default: a consumer-facing family has to be able to say "narrower".
        it('draws the panel above its trigger, and narrower than the menu default', async () => {
            const wrapper = await mountSwitch();
            await openSwitch(wrapper);
            const panel = document.body.querySelector('[data-slot="menu-content"]');
            expect(panel?.getAttribute('data-side')).toBe('top');
            expect(panel?.getAttribute('data-align')).toBe('start');
            expect(panel?.classList.contains('min-w-40')).toBe(true);
            expect(panel?.classList.contains('min-w-64')).toBe(false);
        });

        // `:modal="false"` is this package's only one, and until this case nothing asserted it:
        // the suite's other pointer-events assertion is about the dialog hand-off, which reka
        // restores whether the menu was modal or not, so removing the prop left every case green.
        // A modal menu locks the body — reka writes `overflow: hidden` and
        // `pointer-events: none` on it — and marks every element outside the panel
        // `aria-hidden="true"`. None of that happens here, and that is the divergence: the page
        // behind the panel stays live and announced, and Tab is not held inside the menu.
        it('opens a non-modal menu, so the page behind it stays live and announced', async () => {
            const outside = document.createElement('button');
            outside.setAttribute('data-testid', 'outside-the-menu');
            document.body.appendChild(outside);

            const wrapper = await mountSwitch();
            await openSwitch(wrapper);
            expect(document.body.querySelector('[data-slot="menu-content"]')).not.toBeNull();

            expect(document.body.style.pointerEvents).not.toBe('none');
            expect(document.body.style.overflow).not.toBe('hidden');
            expect(outside.getAttribute('aria-hidden')).toBeNull();
            expect(outside.getAttribute('data-aria-hidden')).toBeNull();
            outside.remove();
        });

        // Fails if: a size outside the list is named as another size, or a row is ticked for it.
        it('names an unknown per-page as itself, with no size ticked', async () => {
            const wrapper = await mountSwitch({ perPage: 35 });
            expect(trigger(wrapper).text()).toBe('35 per page');
            await openSwitch(wrapper);
            expect([
                ...document.body.querySelectorAll('[role="menuitemradio"][aria-checked="true"]'),
            ]).toEqual([]);
        });

        // Fails if: a per-page that is no size at all (0, negative, NaN, a fraction) is printed as
        // it is, where it has always read as the default size with that size ticked.
        it.each([0, -10, Number.NaN, 12.5])(
            'reads a per-page of %s as the default size',
            async (n) => {
                const wrapper = await mountSwitch({ perPage: n });
                expect(trigger(wrapper).text()).toBe('25 per page');
                await openSwitch(wrapper);
                expect(
                    [
                        ...document.body.querySelectorAll(
                            '[role="menuitemradio"][aria-checked="true"]',
                        ),
                    ].map((el) => el.textContent?.trim()),
                ).toEqual(['25 per page']);
            },
        );

        // Fails if: from a size outside the list, the default size can no longer be picked.
        it('reports the default size picked from an unknown per-page', async () => {
            const wrapper = await mountSwitch({ perPage: 35 });
            await choose(wrapper, 25);
            expect(wrapper.emitted('update:perPage')).toEqual([[25]]);
        });

        it('emits the chosen size and never a page change', async () => {
            const wrapper = await mountSwitch();
            await choose(wrapper, 40);
            expect(wrapper.emitted('update:perPage')).toEqual([[40]]);
            expect(wrapper.emitted('update:page')).toBeUndefined();
        });

        it('emits nothing for the size already in use', async () => {
            const wrapper = await mountSwitch();
            await choose(wrapper, 25);
            expect(wrapper.emitted('update:perPage')).toBeUndefined();
        });

        it('does not commit on arrow keys, only on an explicit choice', async () => {
            const wrapper = await mountSwitch();
            const button = trigger(wrapper);
            (button.element as HTMLElement).focus();
            await press(button.element, 'ArrowDown');
            await press(document.activeElement, 'ArrowDown');
            await press(document.activeElement, 'ArrowDown');
            await press(document.activeElement, 'ArrowUp');
            expect(wrapper.emitted('update:perPage')).toBeUndefined();
            expect(dialog()).toBeNull();
        });

        // Driven from the keyboard end to end: the arrow opens the menu with focus on a row,
        // Enter chooses it, the menu closes and focus goes back to the button that opened it.
        it('is chosen from the keyboard, and focus returns to the button', async () => {
            const wrapper = await mountSwitch();
            const button = trigger(wrapper);
            (button.element as HTMLElement).focus();
            await press(button.element, 'ArrowDown');
            expect(document.activeElement?.getAttribute('role')).toBe('menuitemradio');
            await press(document.activeElement, 'ArrowDown');
            await press(document.activeElement, 'Enter');
            expect(wrapper.emitted('update:perPage')).toHaveLength(1);
            await new Promise((resolve) => setTimeout(resolve, 10));
            await flushPromises();
            expect(document.activeElement).toBe(button.element);
        });

        it('follows the perPage prop, not its own pick (a failed reload keeps the old size)', async () => {
            const wrapper = await mountSwitch();
            await choose(wrapper, 40);
            expect(wrapper.emitted('update:perPage')).toEqual([[40]]);
            // The parent did not apply it: perPage stays 25.
            expect(trigger(wrapper).text()).toBe('25 per page');
            await openSwitch(wrapper);
            expect(option(25)!.getAttribute('aria-checked')).toBe('true');
            expect(option(40)!.getAttribute('aria-checked')).toBe('false');
        });

        it('shows a new size once the parent applies it', async () => {
            const wrapper = await mountSwitch();
            await wrapper.setProps({ perPage: 40 });
            expect(trigger(wrapper).text()).toBe('40 per page');
        });
    });

    describe('show all', () => {
        it('asks first, and emits nothing yet', async () => {
            const wrapper = await mountSwitch();
            await choose(wrapper, 'all');
            expect(dialog()).not.toBeNull();
            expect(document.body.textContent).toContain('Show all entries?');
            expect(document.body.textContent).toContain(
                'Up to 500 entries are loaded at once. This can take a little longer.',
            );
            expect(cancelButton()?.textContent?.trim()).toBe('Cancel');
            expect(confirmButton()?.textContent?.trim()).toBe('Load all');
            expect(wrapper.emitted('update:perPage')).toBeUndefined();
        });

        // Two bare `.click()` calls in one tick reach the prompt's own confirm, which reports once
        // (ConfirmDialog holds a second press for its 500 ms window).
        it('emits "all" once for a double press on the confirmation', async () => {
            const wrapper = await mountSwitch();
            await choose(wrapper, 'all');

            confirmButton()!.click();
            confirmButton()!.click();
            await flushPromises();

            expect(wrapper.emitted('update:perPage')).toEqual([['all']]);
        });

        // The menu hands off to the dialog, and the **dialog** is modal: while it is open reka
        // leaves `pointer-events: none` on the body on purpose, and a hand-off that does not
        // release it leaves the page dead. This says nothing about the menu — reka restores the
        // body when the dialog closes whether the menu was modal or not, which is why the pager's
        // own `:modal="false"` is pinned by the case above and not by this one.
        it('leaves the page clickable once the prompt closes', async () => {
            const wrapper = await mountSwitch();
            await choose(wrapper, 'all');
            expect(dialog()).not.toBeNull();
            // While a modal dialog is open reka sets `none` on the body on purpose.
            cancelButton()!.click();
            await flushPromises();
            expect(document.body.style.pointerEvents).not.toBe('none');
        });

        it('emits "all" once confirmed', async () => {
            const wrapper = await mountSwitch();
            await choose(wrapper, 'all');
            confirmButton()!.click();
            await flushPromises();
            expect(wrapper.emitted('update:perPage')).toEqual([['all']]);
            expect(wrapper.emitted('update:page')).toBeUndefined();
            expect(dialog()).toBeNull();
        });

        it('emits nothing when cancelled and keeps the previous size shown', async () => {
            const wrapper = await mountSwitch();
            await choose(wrapper, 'all');
            cancelButton()!.click();
            await flushPromises();
            expect(wrapper.emitted('update:perPage')).toBeUndefined();
            expect(trigger(wrapper).text()).toBe('25 per page');
            expect(dialog()).toBeNull();
        });

        it('counts Escape as a cancel', async () => {
            const wrapper = await mountSwitch();
            await choose(wrapper, 'all');
            await press(document.activeElement, 'Escape');
            expect(wrapper.emitted('update:perPage')).toBeUndefined();
            expect(dialog()).toBeNull();
        });

        // The prompt is opened by a row of the size menu, chosen here from the keyboard, which
        // has left the document with its menu by the time the prompt closes. The focus goes back to the size button, which is
        // where the menu returns it on every other choice, and not to `body`.
        it.each(['Escape', 'Cancel'])(
            'returns the focus to the size button after %s',
            async (how) => {
                const wrapper = await mountSwitch();
                const button = trigger(wrapper).element as HTMLElement;
                button.focus();
                await press(button, 'ArrowDown');
                while (document.activeElement !== option('all')) {
                    await press(document.activeElement, 'ArrowDown');
                }
                await press(document.activeElement, 'Enter');
                expect(dialog()).not.toBeNull();

                if (how === 'Escape') {
                    await press(document.activeElement, 'Escape');
                } else {
                    cancelButton()!.click();
                }
                await new Promise((resolve) => setTimeout(resolve, 10));
                await flushPromises();
                expect(dialog()).toBeNull();
                expect(document.activeElement).toBe(button);
            },
        );

        // Enter must not load five hundred rows. The confirm dialog starts on Cancel; this
        // pins that the pager has not undone it.
        it('opens with the focus on Cancel', async () => {
            const wrapper = await mountSwitch();
            await choose(wrapper, 'all');
            expect(document.activeElement).toBe(cancelButton());
        });

        it('displays the active state while the list shows all', async () => {
            const wrapper = await mountSwitch({ showAll: true, perPage: 500, total: 300 });
            expect(trigger(wrapper).text()).toBe('All (max. 500)');
            await openSwitch(wrapper);
            expect(option('all')!.getAttribute('aria-checked')).toBe('true');
        });

        it('hints at the limit only when more than 500 entries exist', async () => {
            const over = await mountSwitch({ showAll: true, perPage: 500, total: 1234 });
            expect(over.get('[data-testid="page-limit-hint"]').text()).toBe(
                'At most 500 entries are shown at once – continue with ›.',
            );
            const under = await mountSwitch({ showAll: true, perPage: 500, total: 300 });
            expect(under.find('[data-testid="page-limit-hint"]').exists()).toBe(false);
            const off = await mountSwitch({ total: 1234 });
            expect(off.find('[data-testid="page-limit-hint"]').exists()).toBe(false);
        });
    });

    describe('copy and glyphs', () => {
        it('takes its copy from the provided labels', async () => {
            const Host = defineComponent({
                setup() {
                    provideUiLabels({
                        pagerRange: 'rows {from} to {to} of {total}',
                        pagerPerPage: '{size} rows',
                        pagerShowAll: 'Everything',
                        pagerPage: 'Sheet {current} of {last}',
                        pagerPrevious: 'Back',
                        pagerNext: 'Forward',
                    });

                    return () => h(Pagination, { ...paged, pageSizeSwitch: true });
                },
            });
            const wrapper = mount(Host, { attachTo: document.body });
            mounted.push(wrapper);
            await flushPromises();
            expect(wrapper.get('[data-testid="page-range"]').text()).toBe('rows 26 to 50 of 312');
            expect(wrapper.text()).toContain('Sheet 2 of 13');
            expect(wrapper.get('[data-testid="page-prev"]').attributes('aria-label')).toBe('Back');
            expect(wrapper.get('[data-testid="page-next"]').attributes('aria-label')).toBe(
                'Forward',
            );
            await wrapper.get('[data-testid="page-size-select"]').trigger('click');
            await flushPromises();
            const texts = [...document.body.querySelectorAll('[role="menuitemradio"]')].map((o) =>
                o.textContent?.trim(),
            );
            expect(texts).toContain('25 rows');
            expect(texts).toContain('Everything');
        });

        it("draws a consumer's own glyphs through Pagination itself", async () => {
            const wrapper = mountPager(paged, {
                'previous-icon': () => h('b', { 'data-testid': 'my-prev' }, '<'),
                'next-icon': () => h('b', { 'data-testid': 'my-next' }, '>'),
            });
            expect(prevOf(wrapper).find('[data-testid="my-prev"]').exists()).toBe(true);
            expect(nextOf(wrapper).find('[data-testid="my-next"]').exists()).toBe(true);
            expect(prevOf(wrapper).text()).toBe('<');
            expect(prevOf(wrapper).attributes('aria-label')).toBe('Previous page');
        });

        it("draws a consumer's own glyph on the size button through Pagination itself", async () => {
            const wrapper = mountPager(
                { ...paged, pageSizeSwitch: true },
                { 'trigger-icon': () => h('b', { 'data-testid': 'mine' }, 'v') },
            );
            await flushPromises();
            const button = trigger(wrapper);
            expect(button.find('[data-testid="mine"]').exists()).toBe(true);
            expect(button.find('svg').exists()).toBe(false);
        });

        it('hides its default glyphs from assistive technology', async () => {
            const wrapper = await mountSwitch();
            const svg = trigger(wrapper).find('svg');
            expect(svg.exists()).toBe(true);
            expect(svg.attributes('aria-hidden')).toBe('true');
        });
    });

    describe('your own sizes and wording', () => {
        const optionTestids = (): string[] =>
            [
                ...document.body.querySelectorAll<HTMLElement>(
                    '[data-testid^="page-size-option-"]',
                ),
            ].map((row) => row.dataset.testid ?? '');
        const checked = (): Element[] => [
            ...document.body.querySelectorAll('[role="menuitemradio"][aria-checked="true"]'),
        ];

        // Fails if: the list stops being the caller's, in the caller's order.
        it('offers the sizes it is given, in order', async () => {
            const wrapper = await mountSwitch({ pageSizes: [10, 25, 50, 100], perPage: 25 });
            await openSwitch(wrapper);
            expect(optionTestids()).toEqual([
                'page-size-option-10',
                'page-size-option-25',
                'page-size-option-50',
                'page-size-option-100',
                'page-size-option-all',
            ]);
        });

        // Fails if: a size outside the list is shown as another size, or ticks a row.
        it('shows the real size when it is not offered', async () => {
            const wrapper = await mountSwitch({ pageSizes: [10, 25, 50], perPage: 100 });
            expect(trigger(wrapper).text()).toBe('100 per page');
            expect(trigger(wrapper).attributes('aria-label')).toContain('100 per page');
            await openSwitch(wrapper);
            expect(checked()).toEqual([]);
        });

        // Fails if: an offered size is coerced to one of the default sizes.
        it('emits an offered size as given', async () => {
            const wrapper = await mountSwitch({ pageSizes: [10, 25, 50, 100], perPage: 25 });
            await choose(wrapper, 100);
            expect(wrapper.emitted('update:perPage')).toEqual([[100]]);
        });

        // Fails if: a size that is not a positive integer, or a repeat, becomes a row.
        it('drops sizes that are not positive integers and repeats', async () => {
            const wrapper = await mountSwitch({ pageSizes: [0, 25, 25, 2.5, -1], perPage: 25 });
            await openSwitch(wrapper);
            expect(optionTestids()).toEqual(['page-size-option-25', 'page-size-option-all']);
        });

        // Fails if: an empty list draws a separator with nothing above it.
        it('draws only show-all for an empty list', async () => {
            const wrapper = await mountSwitch({ pageSizes: [], perPage: 25 });
            await openSwitch(wrapper);
            expect(optionTestids()).toEqual(['page-size-option-all']);
            expect(document.body.querySelector('[role="separator"]')).toBeNull();
        });

        // Fails if: rangeLabel is not handed the shown range.
        it('says the range with rangeLabel', () => {
            const wrapper = mountPager({
                ...paged,
                rangeLabel: (from: number, to: number, total: number) =>
                    total === 0 ? 'No jobs' : `${from}–${to} of ${total} jobs`,
            });
            expect(rangeOf(wrapper)).toBe('26–50 of 312 jobs');
        });

        // Fails if: an empty list keeps the contract's own wording beside a rangeLabel.
        it('asks rangeLabel for the empty list too', () => {
            const rangeLabel = vi.fn((_from: number, _to: number, total: number) =>
                total === 0 ? 'No jobs' : 'some jobs',
            );
            const wrapper = mountPager({
                currentPage: 1,
                lastPage: 0,
                total: 0,
                perPage: 25,
                rangeLabel,
            });
            expect(rangeLabel).toHaveBeenLastCalledWith(0, 0, 0);
            expect(rangeOf(wrapper)).toBe('No jobs');
        });

        // Fails to compile if: the size event's argument stops following the sizes.
        it('types the size event by the sizes it is given', () => {
            type SizeEvent<S extends number> = Parameters<
                NonNullable<Parameters<typeof Pagination<S>>[0]['onUpdate:perPage']>
            >[0];
            expectTypeOf<SizeEvent<PageSize>>().toEqualTypeOf<PerPageChoice>();
            expectTypeOf<SizeEvent<10 | 25 | 100>>().toEqualTypeOf<10 | 25 | 100 | 'all'>();
            expect(h(Pagination, { ...paged, pageSizes: [10, 25, 100] })).toBeTruthy();
        });
    });
});

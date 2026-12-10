import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import Pagination from './Pagination.vue';

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

const long = { currentPage: 7, lastPage: 12, total: 287, perPage: 25 };

function mountPager(props: Record<string, unknown> = {}) {
    const wrapper = mount(Pagination, {
        props: { ...long, ...props } as never,
        attachTo: document.body,
    });
    mounted.push(wrapper);
    return wrapper;
}

const nav = () => document.querySelector<HTMLElement>('nav')!;
const page = (n: number) =>
    Array.from(nav().querySelectorAll<HTMLButtonElement>('button')).find(
        (b) => b.getAttribute('aria-label') === `Page ${n}`,
    );
const places = () =>
    Array.from(nav().querySelectorAll('[data-slot="pagination-pages"] > *')).map((el) =>
        el.tagName === 'BUTTON' ? el.textContent!.trim() : '…',
    );

describe('Pagination without page buttons', () => {
    it('draws what it drew without the new prop', () => {
        const wrapper = mountPager();
        const html = wrapper.html().replace(/\s*<!--[^]*?-->/g, '');
        expect(html).toMatchInlineSnapshot(`
          "<div data-slot="pagination" class="text-muted-foreground flex flex-col gap-1.5 pt-1 text-xs">
            <div class="flex items-center gap-2.5"><span data-testid="page-range">151–175 of 287</span><span class="ml-auto">Page 7 / 12</span><button data-slot="button" data-variant="outline" data-size="xs" class="focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive border bg-clip-padding font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0 border-border bg-background hover:bg-muted hover:text-foreground dark:bg-input/30 dark:border-input dark:hover:bg-input/50 aria-expanded:bg-muted aria-expanded:text-foreground h-6 gap-1 rounded-[min(var(--radius-md),10px)] px-2 text-xs in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&amp;_svg:not([class*=size-])]:size-3 text-foreground" type="button" data-testid="page-prev" aria-label="Previous page"><span aria-hidden="true">‹</span></button><button data-slot="button" data-variant="outline" data-size="xs" class="focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive border bg-clip-padding font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0 border-border bg-background hover:bg-muted hover:text-foreground dark:bg-input/30 dark:border-input dark:hover:bg-input/50 aria-expanded:bg-muted aria-expanded:text-foreground h-6 gap-1 rounded-[min(var(--radius-md),10px)] px-2 text-xs in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&amp;_svg:not([class*=size-])]:size-3 text-foreground" type="button" data-testid="page-next" aria-label="Next page"><span aria-hidden="true">›</span></button>
            </div>
          </div>"
        `);
        expect(document.querySelector('nav')).toBeNull();
    });
});

describe('Pagination page buttons', () => {
    it('draws seven places in a nav named Pages, the current one marked', () => {
        mountPager({ pageButtons: true });
        expect(nav().getAttribute('aria-label')).toBe('Pages');
        expect(places()).toEqual(['1', '…', '6', '7', '8', '…', '12']);
        const current = page(7)!;
        expect(current.getAttribute('aria-current')).toBe('page');
        expect(current.className).toContain('inset-ring-primary');
        expect(current.className).toContain('font-bold');
        expect(current.hasAttribute('disabled')).toBe(false);
        expect(page(8)!.hasAttribute('aria-current')).toBe(false);
        expect(page(8)!.className).not.toContain('font-bold');
        for (const gap of nav().querySelectorAll('[data-slot="pagination-pages"] > span')) {
            expect(gap.getAttribute('aria-hidden')).toBe('true');
        }
        // The arrows stay, inside the nav, around the row.
        const buttons = nav().querySelectorAll('button');
        expect(buttons[0]!.getAttribute('data-testid')).toBe('page-prev');
        expect(buttons[buttons.length - 1]!.getAttribute('data-testid')).toBe('page-next');
    });

    it('keeps the page text as the folded form', () => {
        mountPager({ pageButtons: true });
        const folded = nav().querySelector<HTMLElement>('[data-slot="pagination-fold"]')!;
        expect(folded.textContent).toBe('Page 7 / 12');
        expect(folded.className).toContain('@min-[30rem]:hidden');
        expect(nav().querySelector('[data-slot="pagination-pages"]')!.className).toContain(
            '@min-[30rem]:flex',
        );
        expect(document.querySelector('[data-slot="pagination"]')!.className).toContain(
            '@container',
        );
    });

    it('asks for a pressed page once, and for the current page never', async () => {
        const wrapper = mountPager({ pageButtons: true });
        page(8)!.click();
        expect(wrapper.emitted('update:page')).toEqual([[8]]);
        page(7)!.click();
        expect(wrapper.emitted('update:page')).toEqual([[8]]);
        await flushPromises();
    });

    it('keeps the focus on the pressed number once the row re-renders', async () => {
        const wrapper = mountPager({ pageButtons: true, currentPage: 4 });
        page(5)!.focus();
        page(5)!.click();
        await wrapper.setProps({ currentPage: 5 } as never);
        await flushPromises();
        expect(places()).toEqual(['1', '…', '4', '5', '6', '…', '12']);
        expect(document.activeElement).toBe(page(5));
    });

    it('puts the focus back on the pressed number when the row lost it', async () => {
        const wrapper = mountPager({ pageButtons: true, currentPage: 4 });
        page(5)!.focus();
        page(5)!.click();
        (document.activeElement as HTMLElement).blur();
        await wrapper.setProps({ currentPage: 5 } as never);
        await flushPromises();
        expect(document.activeElement).toBe(page(5));
    });

    // Fails if: a press the parent declined stays armed, so a later page change (from an arrow
    // that then turns disabled) pulls the focus onto the number nearest that old press.
    it('forgets a press the parent declined', async () => {
        const wrapper = mountPager({ pageButtons: true, currentPage: 7 });
        page(8)!.focus();
        page(8)!.click();
        await new Promise((r) => setTimeout(r, 0));
        (document.activeElement as HTMLElement).blur();
        await wrapper.setProps({ currentPage: 1 } as never);
        await flushPromises();
        expect(document.activeElement).toBe(document.body);
    });

    // Fails if: the folded page text keeps the muted ink of the strip; the page draws it in the
    // body ink, between the arrows.
    it('draws the folded page text in the body ink', () => {
        mountPager({ pageButtons: true });
        const folded = nav().querySelector<HTMLElement>('[data-slot="pagination-fold"]')!;
        expect(folded.className).toContain('text-foreground');
    });

    it('draws one page alone, and every page of a short list', () => {
        mountPager({ pageButtons: true, currentPage: 1, lastPage: 1, total: 20 });
        expect(places()).toEqual(['1']);
        mounted.splice(0).forEach((w) => w.unmount());
        mountPager({ pageButtons: true, currentPage: 3, lastPage: 5, total: 120 });
        expect(places()).toEqual(['1', '2', '3', '4', '5']);
    });
});

// The pager in three more shapes, each generated at the stream's base (006bf3cc) and held since:
// an empty list, the size switch over the show-all cap, and one page with the caller's wording.
// Comments are stripped because the template now holds one more `<!--v-if-->` node between the
// two arrows (the page buttons' branch, not taken); it is not an element and draws nothing.
describe('Pagination without page buttons, in its other shapes', () => {
    const pinOf = (props: Record<string, unknown>) =>
        mountPager(props)
            .html()
            .replace(/\s*<!--[^]*?-->/g, '')
            .replace(/reka-[\w-]+/g, 'ID');

    it('draws an empty list as it did', () => {
        expect(pinOf({ currentPage: 1, lastPage: 0, total: 0 })).toMatchInlineSnapshot(`
          "<div data-slot="pagination" class="text-muted-foreground flex flex-col gap-1.5 pt-1 text-xs">
            <div class="flex items-center gap-2.5"><span data-testid="page-range">0 entries</span><span class="ml-auto">Page 1 / 1</span><button data-slot="button" data-variant="outline" data-size="xs" class="focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive border bg-clip-padding font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0 border-border bg-background hover:bg-muted hover:text-foreground dark:bg-input/30 dark:border-input dark:hover:bg-input/50 aria-expanded:bg-muted aria-expanded:text-foreground h-6 gap-1 rounded-[min(var(--radius-md),10px)] px-2 text-xs in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&amp;_svg:not([class*=size-])]:size-3 text-foreground" type="button" data-testid="page-prev" aria-label="Previous page" disabled=""><span aria-hidden="true">‹</span></button><button data-slot="button" data-variant="outline" data-size="xs" class="focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive border bg-clip-padding font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0 border-border bg-background hover:bg-muted hover:text-foreground dark:bg-input/30 dark:border-input dark:hover:bg-input/50 aria-expanded:bg-muted aria-expanded:text-foreground h-6 gap-1 rounded-[min(var(--radius-md),10px)] px-2 text-xs in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&amp;_svg:not([class*=size-])]:size-3 text-foreground" type="button" data-testid="page-next" aria-label="Next page" disabled=""><span aria-hidden="true">›</span></button>
            </div>
          </div>"
        `);
    });

    it('draws the size switch over the show-all cap as it did', () => {
        expect(
            pinOf({
                currentPage: 1,
                lastPage: 1,
                total: 900,
                perPage: 500,
                pageSizeSwitch: true,
                showAll: true,
            }),
        ).toMatchInlineSnapshot(`
          "<div data-slot="pagination" class="text-muted-foreground flex flex-col gap-1.5 pt-1 text-xs">
            <p data-testid="page-limit-hint" class="border-border bg-muted/40 rounded-md border px-2 py-1">At most 500 entries are shown at once – continue with ›.</p>
            <div class="flex items-center gap-2.5"><span data-testid="page-range">1–500 of 900</span><button data-slot="button" data-variant="outline" data-size="xs" class="focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive border bg-clip-padding font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0 border-border bg-background hover:bg-muted hover:text-foreground dark:bg-input/30 dark:border-input dark:hover:bg-input/50 aria-expanded:bg-muted aria-expanded:text-foreground h-6 gap-1 rounded-[min(var(--radius-md),10px)] px-2 text-xs in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&amp;_svg:not([class*=size-])]:size-3 text-foreground" id="ID" type="button" aria-haspopup="menu" aria-expanded="false" data-state="closed" data-testid="page-size-select" aria-label="Entries per page: All (max. 500)" data-value="all">All (max. 500) <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-3">
                  <path d="m6 9 6 6 6-6"></path>
                </svg></button><span class="ml-auto">Page 1 / 1</span><button data-slot="button" data-variant="outline" data-size="xs" class="focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive border bg-clip-padding font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0 border-border bg-background hover:bg-muted hover:text-foreground dark:bg-input/30 dark:border-input dark:hover:bg-input/50 aria-expanded:bg-muted aria-expanded:text-foreground h-6 gap-1 rounded-[min(var(--radius-md),10px)] px-2 text-xs in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&amp;_svg:not([class*=size-])]:size-3 text-foreground" type="button" data-testid="page-prev" aria-label="Previous page" disabled=""><span aria-hidden="true">‹</span></button><button data-slot="button" data-variant="outline" data-size="xs" class="focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive border bg-clip-padding font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0 border-border bg-background hover:bg-muted hover:text-foreground dark:bg-input/30 dark:border-input dark:hover:bg-input/50 aria-expanded:bg-muted aria-expanded:text-foreground h-6 gap-1 rounded-[min(var(--radius-md),10px)] px-2 text-xs in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&amp;_svg:not([class*=size-])]:size-3 text-foreground" type="button" data-testid="page-next" aria-label="Next page" disabled=""><span aria-hidden="true">›</span></button>
            </div>
          </div>"
        `);
    });

    it("draws one page with the caller's wording as it did", () => {
        expect(
            pinOf({
                currentPage: 1,
                lastPage: 1,
                total: 4,
                perPage: 25,
                pageLabel: (c: number, l: number) => `Sheet ${c} of ${l}`,
                rangeLabel: (f: number, t: number, n: number) => `Parts ${f} to ${t} of ${n}`,
            }),
        ).toMatchInlineSnapshot(`
          "<div data-slot="pagination" class="text-muted-foreground flex flex-col gap-1.5 pt-1 text-xs">
            <div class="flex items-center gap-2.5"><span data-testid="page-range">Parts 1 to 4 of 4</span><span class="ml-auto">Sheet 1 of 1</span><button data-slot="button" data-variant="outline" data-size="xs" class="focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive border bg-clip-padding font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0 border-border bg-background hover:bg-muted hover:text-foreground dark:bg-input/30 dark:border-input dark:hover:bg-input/50 aria-expanded:bg-muted aria-expanded:text-foreground h-6 gap-1 rounded-[min(var(--radius-md),10px)] px-2 text-xs in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&amp;_svg:not([class*=size-])]:size-3 text-foreground" type="button" data-testid="page-prev" aria-label="Previous page" disabled=""><span aria-hidden="true">‹</span></button><button data-slot="button" data-variant="outline" data-size="xs" class="focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive border bg-clip-padding font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0 border-border bg-background hover:bg-muted hover:text-foreground dark:bg-input/30 dark:border-input dark:hover:bg-input/50 aria-expanded:bg-muted aria-expanded:text-foreground h-6 gap-1 rounded-[min(var(--radius-md),10px)] px-2 text-xs in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&amp;_svg:not([class*=size-])]:size-3 text-foreground" type="button" data-testid="page-next" aria-label="Next page" disabled=""><span aria-hidden="true">›</span></button>
            </div>
          </div>"
        `);
    });
});

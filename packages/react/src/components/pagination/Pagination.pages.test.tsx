import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { Pagination } from './Pagination';
import type { PaginationProps } from './Pagination';

installDomShims();

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
});

const long = { currentPage: 7, lastPage: 12, total: 287, perPage: 25 };
type Props = Partial<PaginationProps<number>>;

function pagerFor(props: Props) {
    return <Pagination {...long} {...props} />;
}
function mountPager(props: Props = {}) {
    const view = render(pagerFor(props));
    return { ...view, update: (next: Props) => view.rerender(pagerFor(next)) };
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
        const view = mountPager();
        expect(view.container.innerHTML).toMatchInlineSnapshot(
            `"<div data-slot="pagination" class="text-muted-foreground flex flex-col gap-1.5 pt-1 text-xs"><div class="flex items-center gap-2.5"><span data-testid="page-range">151–175 of 287</span><span class="ml-auto">Page 7 / 12</span><button type="button" data-testid="page-prev" aria-label="Previous page" data-slot="button" data-variant="outline" data-size="xs" class="focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive border bg-clip-padding font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0 border-border bg-background hover:bg-muted hover:text-foreground dark:bg-input/30 dark:border-input dark:hover:bg-input/50 aria-expanded:bg-muted aria-expanded:text-foreground h-6 gap-1 rounded-[min(var(--radius-md),10px)] px-2 text-xs in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&amp;_svg:not([class*=size-])]:size-3 text-foreground"><span aria-hidden="true">‹</span></button><button type="button" data-testid="page-next" aria-label="Next page" data-slot="button" data-variant="outline" data-size="xs" class="focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive border bg-clip-padding font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0 border-border bg-background hover:bg-muted hover:text-foreground dark:bg-input/30 dark:border-input dark:hover:bg-input/50 aria-expanded:bg-muted aria-expanded:text-foreground h-6 gap-1 rounded-[min(var(--radius-md),10px)] px-2 text-xs in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&amp;_svg:not([class*=size-])]:size-3 text-foreground"><span aria-hidden="true">›</span></button></div></div>"`,
        );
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

    it('asks for a pressed page once, and for the current page never', () => {
        const onPageChange = vi.fn();
        mountPager({ pageButtons: true, onPageChange });
        act(() => page(8)!.click());
        expect(onPageChange.mock.calls).toEqual([[8]]);
        act(() => page(7)!.click());
        expect(onPageChange.mock.calls).toEqual([[8]]);
    });

    it('keeps the focus on the pressed number once the row re-renders', () => {
        const view = mountPager({ pageButtons: true, currentPage: 4 });
        act(() => page(5)!.focus());
        act(() => page(5)!.click());
        view.update({ pageButtons: true, currentPage: 5 });
        expect(places()).toEqual(['1', '…', '4', '5', '6', '…', '12']);
        expect(document.activeElement).toBe(page(5));
    });

    it('puts the focus back on the pressed number when the row lost it', () => {
        const view = mountPager({ pageButtons: true, currentPage: 4 });
        act(() => page(5)!.focus());
        act(() => page(5)!.click());
        act(() => (document.activeElement as HTMLElement).blur());
        view.update({ pageButtons: true, currentPage: 5 });
        expect(document.activeElement).toBe(page(5));
    });

    // Fails if: a press the parent declined stays armed, so a later page change (from an arrow
    // that then turns disabled) pulls the focus onto the number nearest that old press.
    it('forgets a press the parent declined', async () => {
        const view = mountPager({ pageButtons: true, currentPage: 7 });
        act(() => page(8)!.focus());
        act(() => page(8)!.click());
        await act(() => new Promise((r) => setTimeout(r, 0)));
        act(() => (document.activeElement as HTMLElement).blur());
        view.update({ pageButtons: true, currentPage: 1 });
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
        const view = mountPager({ pageButtons: true, currentPage: 1, lastPage: 1, total: 20 });
        expect(places()).toEqual(['1']);
        view.update({ pageButtons: true, currentPage: 3, lastPage: 5, total: 120 });
        expect(places()).toEqual(['1', '2', '3', '4', '5']);
    });
});

// The pager in three more shapes, each generated at the stream's base (006bf3cc) and held since:
// an empty list, the size switch over the show-all cap, and one page with the caller's wording.
describe('Pagination without page buttons, in its other shapes', () => {
    const pinOf = (props: Props) =>
        mountPager(props).container.innerHTML.replace(
            /«[^»]*»|:r[0-9a-z]+:|_r_[0-9a-z]+_|radix-[\w:-]+/g,
            'ID',
        );

    it('draws an empty list as it did', () => {
        expect(pinOf({ currentPage: 1, lastPage: 0, total: 0 })).toMatchInlineSnapshot(
            `"<div data-slot="pagination" class="text-muted-foreground flex flex-col gap-1.5 pt-1 text-xs"><div class="flex items-center gap-2.5"><span data-testid="page-range">0 entries</span><span class="ml-auto">Page 1 / 1</span><button type="button" data-testid="page-prev" aria-label="Previous page" disabled="" data-slot="button" data-variant="outline" data-size="xs" class="focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive border bg-clip-padding font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0 border-border bg-background hover:bg-muted hover:text-foreground dark:bg-input/30 dark:border-input dark:hover:bg-input/50 aria-expanded:bg-muted aria-expanded:text-foreground h-6 gap-1 rounded-[min(var(--radius-md),10px)] px-2 text-xs in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&amp;_svg:not([class*=size-])]:size-3 text-foreground"><span aria-hidden="true">‹</span></button><button type="button" data-testid="page-next" aria-label="Next page" disabled="" data-slot="button" data-variant="outline" data-size="xs" class="focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive border bg-clip-padding font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0 border-border bg-background hover:bg-muted hover:text-foreground dark:bg-input/30 dark:border-input dark:hover:bg-input/50 aria-expanded:bg-muted aria-expanded:text-foreground h-6 gap-1 rounded-[min(var(--radius-md),10px)] px-2 text-xs in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&amp;_svg:not([class*=size-])]:size-3 text-foreground"><span aria-hidden="true">›</span></button></div></div>"`,
        );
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
        ).toMatchInlineSnapshot(
            `"<div data-slot="pagination" class="text-muted-foreground flex flex-col gap-1.5 pt-1 text-xs"><p data-testid="page-limit-hint" class="border-border bg-muted/40 rounded-md border px-2 py-1">At most 500 entries are shown at once – continue with ›.</p><div class="flex items-center gap-2.5"><span data-testid="page-range">1–500 of 900</span><button data-testid="page-size-select" aria-label="Entries per page: All (max. 500)" data-value="all" type="button" id="ID" aria-haspopup="menu" aria-expanded="false" data-state="closed" data-slot="button" data-variant="outline" data-size="xs" class="focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive border bg-clip-padding font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0 border-border bg-background hover:bg-muted hover:text-foreground dark:bg-input/30 dark:border-input dark:hover:bg-input/50 aria-expanded:bg-muted aria-expanded:text-foreground h-6 gap-1 rounded-[min(var(--radius-md),10px)] px-2 text-xs in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&amp;_svg:not([class*=size-])]:size-3 text-foreground">All (max. 500)<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-3"><path d="m6 9 6 6 6-6"></path></svg></button><span class="ml-auto">Page 1 / 1</span><button type="button" data-testid="page-prev" aria-label="Previous page" disabled="" data-slot="button" data-variant="outline" data-size="xs" class="focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive border bg-clip-padding font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0 border-border bg-background hover:bg-muted hover:text-foreground dark:bg-input/30 dark:border-input dark:hover:bg-input/50 aria-expanded:bg-muted aria-expanded:text-foreground h-6 gap-1 rounded-[min(var(--radius-md),10px)] px-2 text-xs in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&amp;_svg:not([class*=size-])]:size-3 text-foreground"><span aria-hidden="true">‹</span></button><button type="button" data-testid="page-next" aria-label="Next page" disabled="" data-slot="button" data-variant="outline" data-size="xs" class="focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive border bg-clip-padding font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0 border-border bg-background hover:bg-muted hover:text-foreground dark:bg-input/30 dark:border-input dark:hover:bg-input/50 aria-expanded:bg-muted aria-expanded:text-foreground h-6 gap-1 rounded-[min(var(--radius-md),10px)] px-2 text-xs in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&amp;_svg:not([class*=size-])]:size-3 text-foreground"><span aria-hidden="true">›</span></button></div></div>"`,
        );
    });

    it("draws one page with the caller's wording as it did", () => {
        expect(
            pinOf({
                currentPage: 1,
                lastPage: 1,
                total: 4,
                perPage: 25,
                pageLabel: (c, l) => `Sheet ${c} of ${l}`,
                rangeLabel: (f, t, n) => `Parts ${f} to ${t} of ${n}`,
            }),
        ).toMatchInlineSnapshot(
            `"<div data-slot="pagination" class="text-muted-foreground flex flex-col gap-1.5 pt-1 text-xs"><div class="flex items-center gap-2.5"><span data-testid="page-range">Parts 1 to 4 of 4</span><span class="ml-auto">Sheet 1 of 1</span><button type="button" data-testid="page-prev" aria-label="Previous page" disabled="" data-slot="button" data-variant="outline" data-size="xs" class="focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive border bg-clip-padding font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0 border-border bg-background hover:bg-muted hover:text-foreground dark:bg-input/30 dark:border-input dark:hover:bg-input/50 aria-expanded:bg-muted aria-expanded:text-foreground h-6 gap-1 rounded-[min(var(--radius-md),10px)] px-2 text-xs in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&amp;_svg:not([class*=size-])]:size-3 text-foreground"><span aria-hidden="true">‹</span></button><button type="button" data-testid="page-next" aria-label="Next page" disabled="" data-slot="button" data-variant="outline" data-size="xs" class="focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive border bg-clip-padding font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0 border-border bg-background hover:bg-muted hover:text-foreground dark:bg-input/30 dark:border-input dark:hover:bg-input/50 aria-expanded:bg-muted aria-expanded:text-foreground h-6 gap-1 rounded-[min(var(--radius-md),10px)] px-2 text-xs in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&amp;_svg:not([class*=size-])]:size-3 text-foreground"><span aria-hidden="true">›</span></button></div></div>"`,
        );
    });
});

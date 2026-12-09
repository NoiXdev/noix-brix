import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { StrictMode, type ReactElement } from 'react';
import { afterEach, describe, expect, expectTypeOf, it, vi } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { installDomShims } from '../../test/dom';
// The package barrel, not `./Pagination`: the node props below have to be mounted the way a
// consumer mounts them, so the whole suite does.
import { Pagination } from '../../index';
import type { PaginationProps } from './Pagination';
import type { PerPageChoice } from '@noix-dev/brix-core';
import * as family from './index';

installDomShims();

const base = { currentPage: 2, lastPage: 4, total: 83, perPage: 25 };
const paged = { currentPage: 2, lastPage: 13, total: 312, perPage: 25 };

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
    document.body.removeAttribute('style');
});

/** The engines mount on a layout effect and move the focus on an effect and a timer. */
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

const byTestId = (id: string): HTMLElement | null =>
    document.body.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const dialog = () => byTestId('page-show-all-dialog');
const confirmButton = () => byTestId('confirm-dialog-confirm') as HTMLButtonElement | null;
const cancelButton = () => byTestId('confirm-dialog-cancel') as HTMLButtonElement | null;
const trigger = () => byTestId('page-size-select') as HTMLButtonElement;
const option = (value: string | number) => byTestId(`page-size-option-${value}`);
const range = () => byTestId('page-range')!.textContent;
const prev = () => byTestId('page-prev') as HTMLButtonElement;
const next = () => byTestId('page-next') as HTMLButtonElement;

type Props = Partial<PaginationProps<number>>;

/**
 * Mounts a pager whose two callbacks are spies, and returns a `setProps` that re-renders it
 * with the props merged, the way the Vue suite's `setProps` does.
 */
function mountPager(props: Props = {}, wrap: (node: ReactElement) => ReactElement = (n) => n) {
    const onPageChange = vi.fn();
    const onPerPageChange = vi.fn();
    let current: PaginationProps<number> = {
        ...base,
        onPageChange,
        onPerPageChange,
        ...props,
    } as PaginationProps<number>;
    const result = render(wrap(<Pagination {...current} />));
    const setProps = async (nextProps: Props) => {
        current = { ...current, ...nextProps };
        result.rerender(wrap(<Pagination {...current} />));
        await settle();
    };
    return { ...result, onPageChange, onPerPageChange, setProps };
}

async function mountSwitch(props: Props = {}) {
    const mounted = mountPager({ ...paged, pageSizeSwitch: true, ...props });
    await settle();
    return mounted;
}

/** The menu engine opens on a primary-button press, where the Vue family opens on the click. */
async function openSwitch(): Promise<void> {
    fireEvent.pointerDown(trigger(), { button: 0, ctrlKey: false, pointerType: 'mouse' });
    await settle();
}

/** An explicit choice: open the switch, click the entry. */
async function choose(value: string | number): Promise<void> {
    await openSwitch();
    fireEvent.click(option(value)!);
    await settle();
}

/** A key pressed on the element that holds focus, the way a keyboard delivers it. */
async function press(target: Element | null, key: string): Promise<void> {
    if (target) fireEvent.keyDown(target, { key });
    await settle();
}

describe('Pagination', () => {
    it('exports exactly what the Vue family exports', () => {
        expect(Object.keys(family).sort()).toEqual(['Pagination']);
    });

    it('shows the page position', () => {
        const { container } = mountPager();
        expect(container.textContent).toContain('Page 2 / 4');
    });

    it('emits the next and the previous page', () => {
        const { onPageChange } = mountPager();
        fireEvent.click(next());
        expect(onPageChange.mock.calls[0]).toEqual([3]);
        fireEvent.click(prev());
        expect(onPageChange.mock.calls[1]).toEqual([1]);
    });

    it('disables previous on the first page and next on the last', () => {
        const first = mountPager({ currentPage: 1 });
        expect(prev().disabled).toBe(true);
        expect(next().disabled).toBe(false);
        first.unmount();
        mountPager({ currentPage: 4 });
        expect(next().disabled).toBe(true);
        expect(prev().disabled).toBe(false);
    });

    it('names the two arrow buttons, which show a glyph and no words', () => {
        mountPager();
        expect(prev().getAttribute('aria-label')).toBe('Previous page');
        expect(next().getAttribute('aria-label')).toBe('Next page');
    });

    it('renders a caller-supplied page label and passes it the clamped last page', () => {
        const pageLabel = vi.fn((current: number, last: number) => `Sheet ${current} of ${last}`);
        const { container } = mountPager({ currentPage: 1, lastPage: 0, pageLabel });
        expect(container.textContent).toContain('Sheet 1 of 1');
        expect(pageLabel).toHaveBeenCalledWith(1, 1);
    });

    describe('at its edges', () => {
        it('shows an empty result as page 1 of 1 with both arrows disabled', () => {
            for (const currentPage of [1, 5]) {
                const { container, unmount } = mountPager({ currentPage, lastPage: 0, total: 0 });
                expect(range()).toBe('0 entries');
                expect(container.textContent).toContain('Page 1 / 1');
                expect(prev().disabled).toBe(true);
                expect(next().disabled).toBe(true);
                unmount();
            }
        });

        it('shows exactly one page with its whole range and both arrows disabled', () => {
            const { container } = mountPager({
                currentPage: 1,
                lastPage: 1,
                total: 10,
                perPage: 25,
            });
            expect(range()).toBe('1–10 of 10');
            expect(container.textContent).toContain('Page 1 / 1');
            expect(prev().disabled).toBe(true);
            expect(next().disabled).toBe(true);
        });

        it('clamps a current page that a narrowed result left past the last one', () => {
            const { container, onPageChange } = mountPager({
                currentPage: 7,
                lastPage: 2,
                total: 40,
                perPage: 25,
            });
            expect(container.textContent).toContain('Page 2 / 2');
            expect(range()).toBe('26–40 of 40');
            expect(next().disabled).toBe(true);
            expect(prev().disabled).toBe(false);

            // The arrow steps from the page it shows: back to page 1, never to 6.
            fireEvent.click(prev());
            expect(onPageChange.mock.calls).toEqual([[1]]);
        });

        it('does not emit on mount, even when it clamps', async () => {
            const { onPageChange, onPerPageChange } = mountPager({
                currentPage: 7,
                lastPage: 2,
                total: 40,
            });
            await settle();
            expect(onPageChange).not.toHaveBeenCalled();
            expect(onPerPageChange).not.toHaveBeenCalled();
        });

        it('follows the parent when the result narrows, and asks for the page it shows once', async () => {
            const { container, onPageChange, setProps } = mountPager({
                currentPage: 7,
                lastPage: 13,
                total: 312,
            });
            expect(range()).toBe('151–175 of 312');
            expect(onPageChange).not.toHaveBeenCalled();
            await setProps({ lastPage: 2, total: 40 });
            expect(container.textContent).toContain('Page 2 / 2');
            expect(range()).toBe('26–40 of 40');
            expect(next().disabled).toBe(true);
            expect(onPageChange.mock.calls).toEqual([[2]]);
            await settle();
            expect(onPageChange).toHaveBeenCalledTimes(1);
        });

        it('stops asking once the parent has applied the page', async () => {
            const { onPageChange, setProps } = mountPager({
                currentPage: 7,
                lastPage: 13,
                total: 312,
            });
            await setProps({ lastPage: 2, total: 40 });
            await setProps({ currentPage: 2 });
            await setProps({ total: 39 });
            expect(onPageChange.mock.calls).toEqual([[2]]);
        });

        it('stays silent while the inputs contradict each other, then decides on coherent ones', async () => {
            const link = mountPager({ currentPage: 7, lastPage: 1, total: 0, perPage: 25 });
            await link.setProps({ total: 312 });
            expect(link.onPageChange).not.toHaveBeenCalled();
            await link.setProps({ lastPage: 13 });
            expect(link.onPageChange).not.toHaveBeenCalled();
            link.unmount();

            // The same for a result that narrows: `total` lands first, `lastPage` after.
            const narrowing = mountPager({ currentPage: 7, lastPage: 13, total: 312 });
            await narrowing.setProps({ total: 40 });
            expect(narrowing.onPageChange).not.toHaveBeenCalled();
            await narrowing.setProps({ lastPage: 2 });
            expect(narrowing.onPageChange.mock.calls).toEqual([[2]]);
        });

        it('still asks in show-all mode when the parent passes the cap as the page size', async () => {
            const { onPageChange, setProps } = mountPager({
                currentPage: 5,
                lastPage: 3,
                total: 1234,
                perPage: 500,
                showAll: true,
            });
            await setProps({ total: 1233 });
            expect(onPageChange.mock.calls).toEqual([[3]]);
        });

        it('stays silent for a page size of zero rather than computing a page count from it', async () => {
            const { onPageChange, setProps } = mountPager({
                currentPage: 7,
                lastPage: 2,
                total: 40,
                perPage: 0,
            });
            await setProps({ total: 41 });
            expect(onPageChange).not.toHaveBeenCalled();
        });

        it('does not emit for an empty total, which may only mean nothing has loaded', async () => {
            const { container, onPageChange, setProps } = mountPager({
                currentPage: 7,
                lastPage: 13,
                total: 312,
            });
            await setProps({ lastPage: 0, total: 0 });
            expect(container.textContent).toContain('Page 1 / 1');
            expect(onPageChange).not.toHaveBeenCalled();
        });

        it('reads a page below 1 as the first page', () => {
            const { container } = mountPager({ currentPage: 0 });
            expect(container.textContent).toContain('Page 1 / 4');
            expect(range()).toBe('1–25 of 83');
            expect(prev().disabled).toBe(true);
        });
    });

    // REVIEW FOCUS 5: a page number that is out of range. Every figure below was read off the
    // Vue family itself, mounted with the same props in its own test environment, and this
    // pager has to say and emit the same: the same arrows disabled, the same value emitted,
    // nothing thrown, and no `NaN` in the readout.
    describe('out of range, as the Vue family answers it', () => {
        it('reads a negative page as the first, steps from there, and asks once it changes under it', async () => {
            const { container, onPageChange, setProps } = mountPager({ currentPage: -3 });
            expect(container.textContent).toContain('Page 1 / 4');
            expect(range()).toBe('1–25 of 83');
            expect(prev().disabled).toBe(true);
            expect(onPageChange).not.toHaveBeenCalled();

            fireEvent.click(next());
            expect(onPageChange.mock.calls).toEqual([[2]]);

            // A change of inputs that leaves the held page apart from the shown one asks for it.
            await setProps({ currentPage: 0 });
            expect(onPageChange.mock.calls).toEqual([[2], [1]]);
        });

        it('keeps a page that is not a whole number as it is, and steps by one from it', async () => {
            const { container, onPageChange, setProps } = mountPager({ currentPage: 2.5 });
            expect(container.textContent).toContain('Page 2.5 / 4');
            expect(range()).toBe('38.5–62.5 of 83');
            expect(prev().disabled).toBe(false);
            expect(next().disabled).toBe(false);

            fireEvent.click(next());
            fireEvent.click(prev());
            expect(onPageChange.mock.calls).toEqual([[3.5], [1.5]]);

            // Inside the range it is shown as held, so nothing is asked for.
            await setProps({ currentPage: 3.5 });
            expect(onPageChange.mock.calls).toEqual([[3.5], [1.5]]);

            // Past the last it is clamped to the last, and asked for once.
            await setProps({ currentPage: 4.5 });
            expect(onPageChange.mock.calls).toEqual([[3.5], [1.5], [4]]);
            expect(container.textContent).toContain('Page 4 / 4');
            expect(range()).toBe('76–83 of 83');
        });

        it('waits for a page size that changes until the last page agrees with it', async () => {
            const { container, onPageChange, setProps } = mountPager({
                currentPage: 4,
                lastPage: 4,
                total: 83,
                perPage: 25,
            });

            // The size lands first: 83 at 50 is not four pages, so nothing is decided yet, and
            // what is drawn is exactly what the Vue family draws for that tick.
            await setProps({ perPage: 50 });
            expect(onPageChange).not.toHaveBeenCalled();
            expect(container.textContent).toContain('151–83 of 83');
            expect(container.textContent).toContain('Page 4 / 4');

            await setProps({ lastPage: 2 });
            expect(onPageChange.mock.calls).toEqual([[2]]);
            expect(range()).toBe('51–83 of 83');
            expect(container.textContent).toContain('Page 2 / 2');

            // Both at once, as one render: one question.
            await setProps({ perPage: 100, lastPage: 1 });
            expect(onPageChange.mock.calls).toEqual([[2], [1]]);
            expect(range()).toBe('1–83 of 83');
            expect(container.textContent).toContain('Page 1 / 1');
        });

        it('never draws NaN, a page size of zero included', () => {
            for (const props of [
                { currentPage: 2, lastPage: 2, total: 40, perPage: 0 },
                { currentPage: 0, lastPage: 0, total: 0, perPage: 0 },
                { currentPage: -1, lastPage: -5, total: 0, perPage: 25 },
                { currentPage: 99, lastPage: 4, total: 83, perPage: 25 },
            ]) {
                const { container, unmount } = mountPager(props);
                expect(container.textContent, JSON.stringify(props)).not.toContain('NaN');
                unmount();
            }
            const { container } = mountPager({
                currentPage: 2,
                lastPage: 2,
                total: 40,
                perPage: 0,
            });
            expect(range()).toBe('1–0 of 40');
            expect(container.textContent).toContain('Page 2 / 2');
        });

        it('does not emit on mount under StrictMode, and asks once when the result narrows', async () => {
            const wrap = (node: ReactElement) => <StrictMode>{node}</StrictMode>;
            const { onPageChange, setProps } = mountPager(
                { currentPage: 7, lastPage: 2, total: 40 },
                wrap,
            );
            await settle();
            expect(onPageChange).not.toHaveBeenCalled();

            await setProps({ currentPage: 7, lastPage: 13, total: 312 });
            expect(onPageChange).not.toHaveBeenCalled();
            await setProps({ lastPage: 2, total: 40 });
            expect(onPageChange.mock.calls).toEqual([[2]]);
        });

        it('does not ask again when only a callback changes', async () => {
            const { onPageChange, setProps } = mountPager({
                currentPage: 7,
                lastPage: 13,
                total: 312,
            });
            await setProps({ lastPage: 2, total: 40 });
            expect(onPageChange.mock.calls).toEqual([[2]]);
            const another = vi.fn();
            await setProps({ onPageChange: another, pageLabel: () => 'x' });
            expect(another).not.toHaveBeenCalled();
            expect(onPageChange).toHaveBeenCalledTimes(1);
        });
    });

    describe('range', () => {
        it('shows the visible range of the page', () => {
            mountPager(paged);
            expect(range()).toBe('26–50 of 312');
        });

        it('clips the range on the last page', () => {
            mountPager({ ...paged, currentPage: 13 });
            expect(range()).toBe('301–312 of 312');
        });
    });

    describe('page size switch', () => {
        it('is absent by default', () => {
            mountPager(paged);
            expect(byTestId('page-size-select')).toBeNull();
            expect(dialog()).toBeNull();
        });

        it('shows the current size on a named menu button', async () => {
            await mountSwitch();
            expect(trigger().getAttribute('aria-label')).toBe('Entries per page: 25 per page');
            expect(trigger().getAttribute('aria-haspopup')).toBe('menu');
            expect(trigger().textContent).toBe('25 per page');
        });

        it('lists all sizes plus show all, with the current one checked', async () => {
            await mountSwitch();
            await openSwitch();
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
            await mountSwitch();
            await openSwitch();
            expect(option(25)!.querySelector('svg')).not.toBeNull();
            expect(option(10)!.querySelector('svg')).toBeNull();
            expect(option('all')!.querySelector('svg')).toBeNull();
        });

        it('sets "show all" apart with a separator that is not an option', async () => {
            await mountSwitch();
            await openSwitch();
            const separator = document.body.querySelector('[role="separator"]');
            expect(separator).not.toBeNull();
            expect(separator!.nextElementSibling).toBe(option('all'));
            expect(document.body.querySelectorAll('[role^="menuitem"]')).toHaveLength(8);
        });

        // Where this package differs from the Vue family: the menu engine opens on the pointer
        // going down, not on the click that follows, so a click on its own opens nothing.
        it('opens nothing on a bare click on the size button, and opens on the press', async () => {
            await mountSwitch();
            fireEvent.click(trigger());
            await settle();
            expect(document.body.querySelector('[data-slot="menu-content"]')).toBeNull();
            expect(trigger().getAttribute('aria-expanded')).toBe('false');
            await openSwitch();
            expect(document.body.querySelector('[data-slot="menu-content"]')).not.toBeNull();
        });

        it('draws the panel above its trigger, and narrower than the menu default', async () => {
            await mountSwitch();
            await openSwitch();
            const panel = document.body.querySelector('[data-slot="menu-content"]');
            expect(panel?.getAttribute('data-side')).toBe('top');
            expect(panel?.getAttribute('data-align')).toBe('start');
            expect(panel?.classList.contains('min-w-40')).toBe(true);
            expect(panel?.classList.contains('min-w-64')).toBe(false);
        });

        it('opens a non-modal menu, so the page behind it stays live and announced', async () => {
            const outside = document.createElement('button');
            outside.setAttribute('data-testid', 'outside-the-menu');
            document.body.appendChild(outside);

            await mountSwitch();
            await openSwitch();
            expect(document.body.querySelector('[data-slot="menu-content"]')).not.toBeNull();

            expect(document.body.style.pointerEvents).not.toBe('none');
            expect(document.body.style.overflow).not.toBe('hidden');
            expect(outside.getAttribute('aria-hidden')).toBeNull();
            expect(outside.getAttribute('data-aria-hidden')).toBeNull();
            outside.remove();
        });

        // Fails if: a size outside the list is named as another size, or a row is ticked for it.
        it('names an unknown per-page as itself, with no size ticked', async () => {
            await mountSwitch({ perPage: 35 });
            expect(trigger().textContent).toBe('35 per page');
            await openSwitch();
            expect([
                ...document.body.querySelectorAll('[role="menuitemradio"][aria-checked="true"]'),
            ]).toEqual([]);
        });

        // Fails if: a per-page that is no size at all (0, negative, NaN, a fraction) is printed as
        // it is, where it has always read as the default size with that size ticked.
        it.each([0, -10, Number.NaN, 12.5])(
            'reads a per-page of %s as the default size',
            async (n) => {
                await mountSwitch({ perPage: n });
                expect(trigger().textContent).toBe('25 per page');
                await openSwitch();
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
            const { onPerPageChange } = await mountSwitch({ perPage: 35 });
            await choose(25);
            expect(onPerPageChange.mock.calls).toEqual([[25]]);
        });

        it('emits the chosen size and never a page change', async () => {
            const { onPerPageChange, onPageChange } = await mountSwitch();
            await choose(40);
            expect(onPerPageChange.mock.calls).toEqual([[40]]);
            expect(onPageChange).not.toHaveBeenCalled();
        });

        it('emits nothing for the size already in use', async () => {
            const { onPerPageChange } = await mountSwitch();
            await choose(25);
            expect(onPerPageChange).not.toHaveBeenCalled();
        });

        it('does not commit on arrow keys, only on an explicit choice', async () => {
            const { onPerPageChange } = await mountSwitch();
            act(() => trigger().focus());
            await press(trigger(), 'ArrowDown');
            await press(document.activeElement, 'ArrowDown');
            await press(document.activeElement, 'ArrowDown');
            await press(document.activeElement, 'ArrowUp');
            expect(onPerPageChange).not.toHaveBeenCalled();
            expect(dialog()).toBeNull();
        });

        it('is chosen from the keyboard, and focus returns to the button', async () => {
            const { onPerPageChange } = await mountSwitch();
            act(() => trigger().focus());
            await press(trigger(), 'ArrowDown');
            expect(document.activeElement?.getAttribute('role')).toBe('menuitemradio');
            await press(document.activeElement, 'ArrowDown');
            await press(document.activeElement, 'Enter');
            expect(onPerPageChange).toHaveBeenCalledTimes(1);
            await settle();
            expect(document.activeElement).toBe(trigger());
        });

        it('follows the perPage prop, not its own pick (a failed reload keeps the old size)', async () => {
            const { onPerPageChange } = await mountSwitch();
            await choose(40);
            expect(onPerPageChange.mock.calls).toEqual([[40]]);
            // The parent did not apply it: perPage stays 25.
            expect(trigger().textContent).toBe('25 per page');
            await openSwitch();
            expect(option(25)!.getAttribute('aria-checked')).toBe('true');
            expect(option(40)!.getAttribute('aria-checked')).toBe('false');
        });

        it('shows a new size once the parent applies it', async () => {
            const { setProps } = await mountSwitch();
            await setProps({ perPage: 40 });
            expect(trigger().textContent).toBe('40 per page');
        });
    });

    describe('show all', () => {
        it('asks first, and emits nothing yet', async () => {
            const { onPerPageChange } = await mountSwitch();
            await choose('all');
            expect(dialog()).not.toBeNull();
            expect(document.body.textContent).toContain('Show all entries?');
            expect(document.body.textContent).toContain(
                'Up to 500 entries are loaded at once. This can take a little longer.',
            );
            expect(cancelButton()?.textContent?.trim()).toBe('Cancel');
            expect(confirmButton()?.textContent?.trim()).toBe('Load all');
            expect(onPerPageChange).not.toHaveBeenCalled();
        });

        it('leaves the page clickable once the prompt closes', async () => {
            await mountSwitch();
            await choose('all');
            expect(dialog()).not.toBeNull();
            fireEvent.click(cancelButton()!);
            await settle();
            expect(document.body.style.pointerEvents).not.toBe('none');
        });

        it('emits "all" once confirmed', async () => {
            const { onPerPageChange, onPageChange } = await mountSwitch();
            await choose('all');
            fireEvent.click(confirmButton()!);
            await settle();
            expect(onPerPageChange.mock.calls).toEqual([['all']]);
            expect(onPageChange).not.toHaveBeenCalled();
            expect(dialog()).toBeNull();
        });

        it('emits nothing when cancelled and keeps the previous size shown', async () => {
            const { onPerPageChange } = await mountSwitch();
            await choose('all');
            fireEvent.click(cancelButton()!);
            await settle();
            expect(onPerPageChange).not.toHaveBeenCalled();
            expect(trigger().textContent).toBe('25 per page');
            expect(dialog()).toBeNull();
        });

        it('counts Escape as a cancel', async () => {
            const { onPerPageChange } = await mountSwitch();
            await choose('all');
            await press(document.activeElement, 'Escape');
            expect(onPerPageChange).not.toHaveBeenCalled();
            expect(dialog()).toBeNull();
        });

        // The prompt is opened by a row of the size menu, chosen here from the keyboard, which
        // has left the document with its menu by the time the prompt closes. The focus goes back
        // to the size button, which is where the menu returns it on every other choice, and not
        // to `body`.
        it.each(['Escape', 'Cancel'])(
            'returns the focus to the size button after %s',
            async (how) => {
                await mountSwitch();
                const button = trigger();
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
                    fireEvent.click(cancelButton()!);
                    await settle();
                }
                expect(dialog()).toBeNull();
                expect(document.activeElement).toBe(button);
            },
        );

        it('opens with the focus on Cancel', async () => {
            await mountSwitch();
            await choose('all');
            expect(document.activeElement).toBe(cancelButton());
        });

        it('displays the active state while the list shows all', async () => {
            await mountSwitch({ showAll: true, perPage: 500, total: 300 });
            expect(trigger().textContent).toBe('All (max. 500)');
            await openSwitch();
            expect(option('all')!.getAttribute('aria-checked')).toBe('true');
        });

        it('hints at the limit only when more than 500 entries exist', async () => {
            const over = await mountSwitch({ showAll: true, perPage: 500, total: 1234 });
            expect(byTestId('page-limit-hint')?.textContent).toBe(
                'At most 500 entries are shown at once – continue with ›.',
            );
            over.unmount();
            const under = await mountSwitch({ showAll: true, perPage: 500, total: 300 });
            expect(byTestId('page-limit-hint')).toBeNull();
            under.unmount();
            await mountSwitch({ total: 1234 });
            expect(byTestId('page-limit-hint')).toBeNull();
        });

        // REVIEW FOCUS 1: a confirm answered twice. The pager closes the prompt itself on the
        // first confirmation and reports "all" at once; it does not wait for the consumer, so a
        // handler that is still pending changes nothing. The second press of a double press
        // meets no button: the prompt unmounts on close (the dialog animates only its entry).
        // testing-library's `fireEvent` wraps each event in `act`, which applies the close before
        // the next press; the case after this one drives two bare `.click()` calls in one tick,
        // where the button is still there and the confirm dialog holds the second press itself.
        it('reports "all" once for a double press, while the consumer is still pending', async () => {
            const onPerPageChange = vi.fn(() => new Promise<void>(() => {}));
            await mountSwitch({ onPerPageChange });
            await choose('all');
            const button = confirmButton()!;
            fireEvent.click(button);
            fireEvent.click(button);
            await settle();
            expect(onPerPageChange.mock.calls).toEqual([['all']]);
            expect(confirmButton()).toBeNull();
            expect(dialog()).toBeNull();
        });

        it('reports "all" once for two bare presses in one tick', async () => {
            const onPerPageChange = vi.fn(() => new Promise<void>(() => {}));
            await mountSwitch({ onPerPageChange });
            await choose('all');
            const button = confirmButton()!;
            button.click();
            button.click();
            await settle();
            expect(onPerPageChange.mock.calls).toEqual([['all']]);
        });

        // This shows only that jsdom turns no keydown on a button into a click and that the pager
        // adds no key handler of its own; what a browser's held Enter does is not driven here.
        it('reports nothing for repeated Enter keydowns alone, which jsdom turns into no click', async () => {
            const { onPerPageChange } = await mountSwitch();
            await choose('all');
            const button = confirmButton()!;
            for (let i = 0; i < 5; i += 1) {
                fireEvent.keyDown(button, { key: 'Enter', repeat: i > 0 });
            }
            await settle();
            expect(onPerPageChange).not.toHaveBeenCalled();
            expect(dialog()).not.toBeNull();
        });
    });

    describe('copy and glyphs', () => {
        it('takes its copy from the provided labels', async () => {
            const { container } = render(
                <UiLabelsProvider
                    labels={{
                        pagerRange: 'rows {from} to {to} of {total}',
                        pagerPerPage: '{size} rows',
                        pagerShowAll: 'Everything',
                        pagerPage: 'Sheet {current} of {last}',
                        pagerPrevious: 'Back',
                        pagerNext: 'Forward',
                    }}
                >
                    <Pagination {...paged} pageSizeSwitch />
                </UiLabelsProvider>,
            );
            await settle();
            expect(range()).toBe('rows 26 to 50 of 312');
            expect(container.textContent).toContain('Sheet 2 of 13');
            expect(prev().getAttribute('aria-label')).toBe('Back');
            expect(next().getAttribute('aria-label')).toBe('Forward');
            await openSwitch();
            const texts = [...document.body.querySelectorAll('[role="menuitemradio"]')].map((o) =>
                o.textContent?.trim(),
            );
            expect(texts).toContain('25 rows');
            expect(texts).toContain('Everything');
        });

        it("draws a consumer's own glyphs through Pagination itself", () => {
            mountPager({
                ...paged,
                previousIcon: <b data-testid="my-prev">{'<'}</b>,
                nextIcon: <b data-testid="my-next">{'>'}</b>,
            });
            expect(prev().querySelector('[data-testid="my-prev"]')).not.toBeNull();
            expect(next().querySelector('[data-testid="my-next"]')).not.toBeNull();
            expect(prev().textContent).toBe('<');
            expect(prev().getAttribute('aria-label')).toBe('Previous page');
        });

        it("draws a consumer's own glyph on the size button through Pagination itself", async () => {
            mountPager({
                ...paged,
                pageSizeSwitch: true,
                triggerIcon: <b data-testid="mine">v</b>,
            });
            await settle();
            expect(trigger().querySelector('[data-testid="mine"]')).not.toBeNull();
            expect(trigger().querySelector('svg')).toBeNull();
        });

        it('falls back to its own glyphs for an empty node', async () => {
            mountPager({
                ...paged,
                pageSizeSwitch: true,
                previousIcon: null,
                nextIcon: '',
                triggerIcon: false,
            });
            await settle();
            expect(prev().textContent).toBe('‹');
            expect(next().textContent).toBe('›');
            expect(trigger().querySelector('svg')).not.toBeNull();
        });

        it('hides its default glyphs from assistive technology', async () => {
            await mountSwitch();
            const svg = trigger().querySelector('svg');
            expect(svg).not.toBeNull();
            expect(svg!.getAttribute('aria-hidden')).toBe('true');
            expect(prev().querySelector('span')?.getAttribute('aria-hidden')).toBe('true');
            expect(next().querySelector('span')?.getAttribute('aria-hidden')).toBe('true');
        });
    });

    describe('attributes', () => {
        it('lands a consumer className and data attribute on the root, merged', () => {
            const { container } = mountPager({
                className: 'pt-3',
                ...({ 'data-testid': 'pager', 'data-kind': 'list' } as Props),
            });
            const root = container.firstElementChild as HTMLElement;
            expect(root.getAttribute('data-slot')).toBe('pagination');
            expect(root.getAttribute('data-testid')).toBe('pager');
            expect(root.getAttribute('data-kind')).toBe('list');
            const tokens = root.className.split(/\s+/);
            expect(tokens).toContain('pt-3');
            expect(tokens).not.toContain('pt-1');
            expect(tokens).toContain('text-muted-foreground');
        });

        it('keeps its data-slot against a consumer value and an undefined one', () => {
            const first = mountPager({ ...({ 'data-slot': 'mine' } as Props) });
            expect(first.container.firstElementChild?.getAttribute('data-slot')).toBe('pagination');
            first.unmount();
            const second = mountPager({
                ...({ 'data-slot': undefined } as Props),
                className: undefined,
            });
            const root = second.container.firstElementChild as HTMLElement;
            expect(root.getAttribute('data-slot')).toBe('pagination');
            expect(root.className.split(/\s+/)).toContain('pt-1');
        });

        it('draws the arrows and the size button as outline buttons in the foreground ink', async () => {
            await mountSwitch();
            for (const button of [prev(), next(), trigger()]) {
                expect(button.getAttribute('data-variant')).toBe('outline');
                expect(button.getAttribute('data-size')).toBe('xs');
                expect(button.getAttribute('type')).toBe('button');
                expect(button.className.split(/\s+/)).toContain('text-foreground');
            }
            expect(trigger().getAttribute('data-value')).toBe('25');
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
            await mountSwitch({ pageSizes: [10, 25, 50, 100], perPage: 25 });
            await openSwitch();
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
            await mountSwitch({ pageSizes: [10, 25, 50], perPage: 100 });
            expect(trigger().textContent).toBe('100 per page');
            expect(trigger().getAttribute('aria-label')).toContain('100 per page');
            await openSwitch();
            expect(checked()).toEqual([]);
        });

        // Fails if: an offered size is coerced to one of the default sizes.
        it('emits an offered size as given', async () => {
            const { onPerPageChange } = await mountSwitch({
                pageSizes: [10, 25, 50, 100],
                perPage: 25,
            });
            await choose(100);
            expect(onPerPageChange.mock.calls).toEqual([[100]]);
        });

        // Fails if: a size that is not a positive integer, or a repeat, becomes a row.
        it('drops sizes that are not positive integers and repeats', async () => {
            await mountSwitch({ pageSizes: [0, 25, 25, 2.5, -1], perPage: 25 });
            await openSwitch();
            expect(optionTestids()).toEqual(['page-size-option-25', 'page-size-option-all']);
        });

        // Fails if: an empty list draws a separator with nothing above it.
        it('draws only show-all for an empty list', async () => {
            await mountSwitch({ pageSizes: [], perPage: 25 });
            await openSwitch();
            expect(optionTestids()).toEqual(['page-size-option-all']);
            expect(document.body.querySelector('[role="separator"]')).toBeNull();
        });

        // Fails if: rangeLabel is not handed the shown range.
        it('says the range with rangeLabel', () => {
            render(
                <Pagination
                    {...paged}
                    rangeLabel={(from, to, total) =>
                        total === 0 ? 'No jobs' : `${from}–${to} of ${total} jobs`
                    }
                />,
            );
            expect(range()).toBe('26–50 of 312 jobs');
        });

        // Fails if: an empty list keeps the contract's own wording beside a rangeLabel.
        it('asks rangeLabel for the empty list too', () => {
            const rangeLabel = vi.fn((_from: number, _to: number, total: number) =>
                total === 0 ? 'No jobs' : 'some jobs',
            );
            render(
                <Pagination
                    currentPage={1}
                    lastPage={0}
                    total={0}
                    perPage={25}
                    rangeLabel={rangeLabel}
                />,
            );
            expect(rangeLabel).toHaveBeenLastCalledWith(0, 0, 0);
            expect(range()).toBe('No jobs');
        });

        // Fails to compile if: the size handler's argument stops following the sizes.
        it('types the size handler by the sizes it is given', () => {
            expectTypeOf<NonNullable<PaginationProps['onPerPageChange']>>()
                .parameter(0)
                .toEqualTypeOf<PerPageChoice>();
            const own = (
                <Pagination
                    {...paged}
                    pageSizes={[10, 25, 100] as const}
                    onPerPageChange={(choice) => {
                        expectTypeOf(choice).toEqualTypeOf<10 | 25 | 100 | 'all'>();
                    }}
                />
            );
            expect(own).toBeTruthy();
        });
    });
});

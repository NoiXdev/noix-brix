import {
    PAGINATION_LABELS,
    asPageSize,
    formatLabel,
    PAGE_SIZE_OPTIONS,
    pageButtons as pagePlaces,
    type PageSize,
    SHOW_ALL_LIMIT,
} from '@noix-dev/brix-core';
import {
    Fragment,
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
    type ComponentPropsWithRef,
    type ReactNode,
} from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { nodeOr } from '../../lib/slotContent';
import { Button } from '../button';
import { ConfirmDialog } from '../confirm-dialog';
import { ChevronDownIcon } from '../icon';
import {
    MenuContent,
    MenuRadioGroup,
    MenuRadioItem,
    MenuRoot,
    MenuSeparator,
    MenuTrigger,
} from '../menu';

export type PaginationProps<S extends number = PageSize> = Omit<
    ComponentPropsWithRef<'div'>,
    'children'
> & {
    /** The page the list holds, counted from 1; a page past the last one is shown as the last. */
    currentPage: number;
    /** The number of the last page; `0` before anything has loaded reads as page 1 of 1. */
    lastPage: number;
    /** How many entries the whole list has, across every page. */
    total: number;
    /** How many entries one page holds. */
    perPage: number;
    /** Replaces the position text; receives the shown page and the clamped last page. */
    pageLabel?: (current: number, last: number) => string;
    /** Shows the page-size switch; list views opt in. */
    pageSizeSwitch?: boolean;
    /** True while the list shows all entries (up to the cap): the switch reads "All". */
    showAll?: boolean;
    /**
     * The page a reader asked for; or, when there are entries, the inputs agree and the held
     * page is out of range, the nearest page there is (never on mount).
     */
    onPageChange?: (page: number) => void;
    /**
     * The page size a reader chose. The list resets to page 1 itself; the pager never also calls
     * `onPageChange`.
     */
    onPerPageChange?: (choice: S | 'all') => void;
    /**
     * The sizes the switch offers, in order; positive integers only, each once. Defaults to
     * `PAGE_SIZE_OPTIONS`.
     */
    pageSizes?: readonly S[];
    /**
     * Replaces the range text: receives the first and the last entry shown and the total, and
     * `(0, 0, 0)` for an empty list.
     */
    rangeLabel?: (from: number, to: number, total: number) => string;
    /** The glyph on the size button. Defaults to the package's own chevron. */
    triggerIcon?: ReactNode;
    /** The glyph on the previous-page arrow. Defaults to the character ‹. */
    previousIcon?: ReactNode;
    /** The glyph on the next-page arrow. Defaults to the character ›. */
    nextIcon?: ReactNode;
    /** Replaces the page text with a row of numbered page buttons, folded on a narrow pager. */
    pageButtons?: boolean;
};

// PAGE BUTTONS. The container width below which the row folds to the page text is
// `PAGE_ROW_MIN`, 30rem: written into the two class strings, because Tailwind compiles only a
// class it can read whole. The current page's edge is the chosen edge of a choice card: a 1px
// `--primary` border (restated for dark, where the outline variant's `dark:border-input` would
// win) and a 1px inset ring, 2px in all, with no shift of layout.
const PAGE_ROW = 'hidden items-center gap-1 @min-[30rem]:flex';
const PAGE_FOLD = 'text-foreground px-1 @min-[30rem]:hidden';
const PAGE_BUTTON = 'text-foreground min-w-6 px-1.5 tabular-nums';
const PAGE_CURRENT = 'border-primary dark:border-primary inset-ring-1 inset-ring-primary font-bold';
const PAGE_GAP = 'text-muted-foreground inline-grid min-w-4 place-items-center';

type Inputs = readonly [number, number, number, number];

/**
 * The strip under a list: which entries are on screen, an optional switch for how many there
 * are per page, and the two arrows. It only reports what a reader asked for (`onPageChange`,
 * `onPerPageChange`, the Vue family's `update:page` and `update:perPage`); fetching, and
 * holding the page, are the parent's. Neither the page nor the size is a model here, because
 * neither is one in the Vue family: `currentPage` and `perPage` are plain props, so there is no
 * `defaultPage` and the pager keeps no state of its own but the open prompt.
 *
 * AT ITS EDGES it says nothing false, and each of these is asserted rather than assumed:
 *   - **no entries** reads as page 1 of 1 with "0 entries" and both arrows disabled (a parent
 *     that has not heard from the server yet passes `lastPage: 0`, which is the same case);
 *   - **exactly one page** keeps its whole range and has nowhere to go;
 *   - **a page past the last one** (a filter narrowed the result while the parent still held
 *     page 7 of what is now 2) is shown as the last page, with that page's range, and the
 *     arrows step from the page it shows. When the inputs change while the pager is on screen
 *     and the result is not empty, it also asks the parent for that page, once
 *     (`onPageChange`). It never asks on mount, because a parent that has not heard from the
 *     server yet passes a placeholder `lastPage` beside a page restored from the address; and
 *     never for `total: 0`, which cannot be told from "not loaded yet".
 *     **It announces the clamp only when the inputs agree with each other**
 *     (`lastPage === ceil(total / perPage)`). A parent that writes `total` a render before
 *     `lastPage` passes through a contradictory state, and acting on it would overwrite a
 *     restored page; the check is what makes that harmless, so it is not redundant. A parent
 *     whose `lastPage` legitimately differs from the arithmetic never hears the clamp. A parent
 *     that clamps its own page makes the shown page equal the held one, so nothing loops.
 *   - **a page below 1** is shown as the first; **a page that is not a whole number** is shown
 *     and stepped from as it is (2.5 steps to 3.5 and 1.5), as the Vue family does; **a page
 *     size of 0** draws "1–0 of n" and never asks, because it divides to Infinity.
 *
 * "When the inputs change" is the Vue family's watcher on the four numbers, restated as an
 * effect that compares them with the last ones it saw (`Object.is`, as the watcher compares).
 * The first run only records them, so mounting asks for nothing, and StrictMode's second run
 * sees the same four and asks for nothing either. A callback or a label that changes alone is
 * not an input, so it asks for nothing.
 *
 * THE SIZE SWITCH is a dropdown of radio rows, composed from the `../menu` family. It opens
 * above its button, aligned to its start, and is `min-w-40` rather than the menu's 256px
 * default: a short list of short numbers. "Show all" sits below a separator and does not take
 * effect on its own: it asks first through `ConfirmDialog` (the load is five hundred rows), and
 * the switch keeps showing the previous size until the answer is yes. What the switch shows is
 * always what the list is really using (`perPage`, `showAll`), never the last thing picked, so
 * a reload that failed does not leave the pager claiming a size the list does not have.
 *
 * KEYBOARD. The button opens the menu with ArrowDown, Enter or Space; arrows move between rows
 * and stop at the ends (the menu is a listbox shape, not a wrapping radio group); **only
 * Enter, Space or a click chooses**, so walking the rows commits nothing; Escape closes it and
 * focus returns to the button. `Pagination.test.tsx` drives those rather than assuming them.
 * THE BUTTON OPENS ON THE POINTER GOING DOWN, not on the click after it: that is how the menu
 * engine opens a menu (ADR 0023), where the Vue family's button opens on the click.
 *
 * THE MENU IS NOT MODAL (`modal={false}`), as the Vue family's is not: the page behind the
 * panel stays live, announced and tabbable, and Tab leaves the menu rather than cycling inside
 * it. The Vue docblock records that nothing depends on it; it is kept so the two agree.
 *
 * A CONFIRMATION ANSWERED TWICE. The confirming button closes the prompt and calls
 * `onPerPageChange('all')` at once; the pager does not wait for the consumer's handler. The
 * prompt unmounts on close (the dialog animates only its entry), so a second press of a double
 * press, or a click a held Enter turns into, meets no button and reports nothing.
 *
 * COLOUR. Nothing here names a ramp rung. The arrows and the size button are `Button`'s
 * `outline` variant, so their focus ring, disabled fade and hover are the recipe's own. The
 * menu is `--popover` (see `menu/menuClasses.ts`).
 *
 * COPY comes from the label contract: `pagerRange`, `pagerEmpty`, `pagerPerPage`,
 * `pagerPerPageName`, `pagerShowAll*`, `pagerPage`, `pagerPrevious` and `pagerNext`.
 * `pageLabel` replaces the position text with a function when a sentence needs more than a
 * template.
 *
 * GLYPHS are node props (ADR 0013's slots): `triggerIcon` on the size button, `previousIcon`
 * and `nextIcon` on the arrows. An empty one (`null`, `false`, an empty string) falls back to
 * the default. The arrows default to the characters ‹ and ›, which are text, not an SVG, and
 * are hidden from assistive technology: the buttons are named by `aria-label`.
 *
 * YOUR OWN SIZES. `pageSizes` replaces the offered list: positive integers only, each once, in the
 * order given, with "Show all" below its separator as always (an empty list offers only that). On
 * every path the button shows the real `perPage` even when it is not in the list, and then no
 * row is ticked; a pick is reported as the size given. The component is generic over the sizes, so
 * `onPerPageChange` takes the caller's own type. Without `pageSizes` the list is
 * `PAGE_SIZE_OPTIONS` and every type is as before.
 *
 * `rangeLabel` replaces the range text in every state: it is called with the shown range and the
 * total, and with `(0, 0, 0)` for an empty list.
 *
 * PAGE BUTTONS (`pageButtons`). The page text between the arrows becomes a row of numbered
 * page buttons, the pager's own `xs` outline buttons, in seven places at most (`pageButtons` in
 * core: the first, the last, the current page and one on each side, an ellipsis for two or more
 * pages left out, the five first or last near an end). The arrows and the row are a `nav` named
 * by `pagerPages`; each button is named by `pagerPageButton`. The current page carries
 * `aria-current="page"`, stays focusable, and is drawn with the chosen edge (`--primary`, a 1px
 * border and a 1px inset ring) at weight 700; a press on it asks for nothing, a press on another
 * page asks for it (`onPageChange`) once. The ellipses are `aria-hidden`. After a press the focus
 * stays on the pressed number once the row re-renders, and is put back there if it fell to the
 * document; a press the parent does not answer by the next task is forgotten, so a later change
 * of page never pulls the focus to it. The pager's root is then a size container: below
 * `PAGE_ROW_MIN` (30rem) the row folds to the page text, the same words as without the prop but
 * between the arrows, inside the `nav`, and in `--foreground` rather than the strip's muted ink.
 * The 30rem is read off the whole pager (the range, the size switch and the row), and a size
 * container has no width of its own, so a pager with the prop needs a parent that gives it one:
 * as a flex item beside other content it shrinks to nothing and stays folded.
 *
 * Test ids are fixed (`page-range`, `page-prev`, `page-next`, `page-size-select`,
 * `page-size-option-{size|all}`, `page-limit-hint`, `page-show-all-dialog`), because the family
 * is one fixed shape; `data-testid`, `className` and any other attribute given to `Pagination`
 * itself reach its root, which is always `data-slot="pagination"`.
 */
export function Pagination<S extends number = PageSize>({
    currentPage,
    lastPage,
    total,
    perPage,
    pageLabel,
    pageSizeSwitch = false,
    showAll = false,
    onPageChange,
    onPerPageChange,
    pageSizes,
    rangeLabel,
    triggerIcon,
    previousIcon,
    nextIcon,
    pageButtons = false,
    className,
    ...rest
}: PaginationProps<S>) {
    const labels = useFamilyLabels(PAGINATION_LABELS);
    // The number last pressed and the row it was pressed in, kept until the row re-renders.
    const pressed = useRef<{ page: number; row: Element | null } | null>(null);

    /** There is always a last page, even for an empty result: "page 1 of 1", never "0 / 0". */
    const last = Math.max(1, lastPage);
    /** The page shown: never below the first, never past the last, whatever the parent holds. */
    const current = Math.min(Math.max(1, currentPage), last);

    /**
     * Whether the four inputs describe one result: `lastPage` is what `total` and `perPage`
     * work out to. A page size of 0 divides to Infinity and agrees with nothing, on purpose.
     */
    const agree = lastPage === Math.ceil(total / perPage);

    // Ask the parent for the page this pager shows when a change of inputs left them apart.
    // Not on mount, and not for an empty total (see the docblock).
    const seen = useRef<Inputs | null>(null);
    useEffect(() => {
        const inputs: Inputs = [currentPage, lastPage, total, perPage];
        const before = seen.current;
        seen.current = inputs;
        if (before === null || inputs.every((value, i) => Object.is(value, before[i]))) {
            return;
        }
        if (total > 0 && agree && current !== currentPage) {
            onPageChange?.(current);
        }
    }, [currentPage, lastPage, total, perPage, agree, current, onPageChange]);

    const isFirst = current <= 1;
    const isLast = current >= last;

    const pageText =
        pageLabel !== undefined
            ? pageLabel(current, last)
            : formatLabel(labels.pagerPage, { current, last });

    const from = (current - 1) * perPage + 1;
    const to = Math.min(current * perPage, total);
    let rangeText: string;
    if (total === 0) {
        rangeText = rangeLabel !== undefined ? rangeLabel(0, 0, 0) : labels.pagerEmpty;
    } else {
        rangeText =
            rangeLabel !== undefined
                ? rangeLabel(from, to, total)
                : formatLabel(labels.pagerRange, { from, to, total });
    }

    const showLimitHint = showAll && total > SHOW_ALL_LIMIT;

    /**
     * The sizes on offer: the caller's, as positive integers each once in the order given, or the
     * package's list.
     */
    const offered: readonly number[] =
        pageSizes === undefined
            ? PAGE_SIZE_OPTIONS
            : pageSizes.filter(
                  (size, index) =>
                      Number.isInteger(size) && size > 0 && pageSizes.indexOf(size) === index,
              );

    /**
     * The size the switch names: the real `perPage`, offered or not. A size outside the list ticks
     * no row, so every listed size, the default one included, can be picked from it. A `perPage`
     * that is no size at all (0, negative, `NaN`, a fraction: a list whose meta has not arrived)
     * reads as the default size, as every such value always has.
     */
    const shownSize = Number.isInteger(perPage) && perPage > 0 ? perPage : asPageSize(perPage);

    /** Always what the list is really using (the props), never the last thing picked. */
    const selected = showAll ? 'all' : String(shownSize);

    const selectedLabel = showAll
        ? labels.pagerShowAllActive
        : formatLabel(labels.pagerPerPage, { size: shownSize });

    const [confirmOpen, setConfirmOpen] = useState(false);

    /** Runs on an explicit pick only (click, or Enter/Space on a row), never on arrow keys. */
    function pick(value: string): void {
        if (value === selected) {
            return;
        }
        if (value === 'all') {
            // The choice only counts once confirmed; until then the previous size stays shown.
            setConfirmOpen(true);

            return;
        }
        // An offered size is reported as given; the package's own list keeps its coercion.
        onPerPageChange?.(
            pageSizes !== undefined ? (Number(value) as S) : (asPageSize(Number(value)) as S),
        );
    }

    const places = pageButtons ? pagePlaces(current, last) : [];

    function goTo(page: number, button: HTMLElement): void {
        if (page === current) {
            return;
        }
        const press = { page, row: button.parentElement };
        pressed.current = press;
        onPageChange?.(page);
        // A parent that answers changes the page before the next task; one that declines leaves
        // the press here, where a later change of page would act on it.
        setTimeout(() => {
            if (pressed.current === press) {
                pressed.current = null;
            }
        }, 0);
    }

    // The focus stays on the pressed number: the row is keyed by page, so the button is kept, and
    // if the focus fell to the document meanwhile it is put back on that number, or the nearest.
    useLayoutEffect(() => {
        const press = pressed.current;
        pressed.current = null;
        const active = document.activeElement;
        if (press === null || (active !== null && active !== document.body)) {
            return;
        }
        const want = press.page;
        const buttons = Array.from(press.row?.querySelectorAll<HTMLElement>('[data-page]') ?? []);
        const nearest = buttons.reduce<HTMLElement | undefined>((best, el) => {
            const d = Math.abs(Number(el.dataset.page) - want);
            return best === undefined || d < Math.abs(Number(best.dataset.page) - want) ? el : best;
        }, undefined);
        nearest?.focus();
    }, [current]);

    function confirmShowAll(): void {
        setConfirmOpen(false);
        onPerPageChange?.('all');
    }

    const previousButton = (
        <Button
            type="button"
            variant="outline"
            size="xs"
            data-testid="page-prev"
            aria-label={labels.pagerPrevious}
            disabled={isFirst}
            className="text-foreground"
            onClick={() => onPageChange?.(current - 1)}
        >
            {nodeOr(previousIcon, <span aria-hidden="true">‹</span>)}
        </Button>
    );
    const nextButton = (
        <Button
            type="button"
            variant="outline"
            size="xs"
            data-testid="page-next"
            aria-label={labels.pagerNext}
            disabled={isLast}
            className="text-foreground"
            onClick={() => onPageChange?.(current + 1)}
        >
            {nodeOr(nextIcon, <span aria-hidden="true">›</span>)}
        </Button>
    );

    return (
        <div
            {...rest}
            data-slot="pagination"
            className={cn(
                'text-muted-foreground flex flex-col gap-1.5 pt-1 text-xs',
                pageButtons && '@container',
                className,
            )}
        >
            {showLimitHint && (
                <p
                    data-testid="page-limit-hint"
                    className="border-border bg-muted/40 rounded-md border px-2 py-1"
                >
                    {labels.pagerShowAllHint}
                </p>
            )}
            <div className="flex items-center gap-2.5">
                <span data-testid="page-range">{rangeText}</span>
                {pageSizeSwitch && (
                    <MenuRoot modal={false}>
                        <MenuTrigger asChild>
                            <Button
                                type="button"
                                variant="outline"
                                size="xs"
                                data-testid="page-size-select"
                                aria-label={`${labels.pagerPerPageName}: ${selectedLabel}`}
                                data-value={selected}
                                className="text-foreground"
                            >
                                {selectedLabel}
                                {nodeOr(triggerIcon, <ChevronDownIcon className="size-3" />)}
                            </Button>
                        </MenuTrigger>
                        <MenuContent align="start" side="top" className="min-w-40">
                            {/* The group's value only draws the tick from the props; choosing is
                                each row's `onSelect`, so a pick is reported and never applied here. */}
                            <MenuRadioGroup value={selected}>
                                {offered.map((size) => (
                                    <MenuRadioItem
                                        key={size}
                                        value={String(size)}
                                        data-testid={`page-size-option-${size}`}
                                        onSelect={() => pick(String(size))}
                                    >
                                        {formatLabel(labels.pagerPerPage, { size })}
                                    </MenuRadioItem>
                                ))}
                                {offered.length > 0 ? <MenuSeparator /> : null}
                                <MenuRadioItem
                                    value="all"
                                    data-testid="page-size-option-all"
                                    onSelect={() => pick('all')}
                                >
                                    {labels.pagerShowAll}
                                </MenuRadioItem>
                            </MenuRadioGroup>
                        </MenuContent>
                    </MenuRoot>
                )}
                {pageButtons ? (
                    <nav aria-label={labels.pagerPages} className="ml-auto flex items-center gap-1">
                        {previousButton}
                        <span data-slot="pagination-fold" className={PAGE_FOLD}>
                            {pageText}
                        </span>
                        <span data-slot="pagination-pages" className={PAGE_ROW}>
                            {places.map((place) =>
                                place.kind === 'page' ? (
                                    <Button
                                        key={place.page}
                                        type="button"
                                        variant="outline"
                                        size="xs"
                                        data-page={place.page}
                                        aria-label={formatLabel(labels.pagerPageButton, {
                                            page: place.page,
                                        })}
                                        aria-current={place.page === current ? 'page' : undefined}
                                        className={cn(
                                            PAGE_BUTTON,
                                            place.page === current && PAGE_CURRENT,
                                        )}
                                        onClick={(event) => goTo(place.page, event.currentTarget)}
                                    >
                                        {place.page}
                                    </Button>
                                ) : (
                                    <span key={place.key} aria-hidden="true" className={PAGE_GAP}>
                                        …
                                    </span>
                                ),
                            )}
                        </span>
                        {nextButton}
                    </nav>
                ) : (
                    <Fragment>
                        <span className="ml-auto">{pageText}</span>
                        {previousButton}
                        {nextButton}
                    </Fragment>
                )}
            </div>
            {pageSizeSwitch && (
                <ConfirmDialog
                    open={confirmOpen}
                    onOpenChange={setConfirmOpen}
                    data-testid="page-show-all-dialog"
                    title={labels.pagerShowAllTitle}
                    description={labels.pagerShowAllText}
                    confirmLabel={labels.pagerShowAllConfirm}
                    cancelLabel={labels.pagerShowAllCancel}
                    onConfirm={confirmShowAll}
                />
            )}
        </div>
    );
}

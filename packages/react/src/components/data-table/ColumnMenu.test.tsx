import { DEFAULT_UI_LABELS, formatLabel, type DataTableColumn } from '@noix-dev/brix-core';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { useState } from 'react';
import type { ComponentProps, ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { installDomShims } from '../../test/dom';
import { ColumnMenu } from './ColumnMenu';

installDomShims();

const columns: DataTableColumn[] = [
    { key: 'surname', label: 'Surname' },
    { key: 'forename', label: 'Forename' },
    { key: 'lastservice', label: 'Last service', defaultVisible: false },
    { key: 'actions', label: 'Actions', alwaysVisible: true },
];

afterEach(() => {
    cleanup();
    document.body.replaceChildren();
});

type MenuProps = ComponentProps<typeof ColumnMenu>;

// The panel is portalled to <body>, so everything inside it is queried through the document.
function mountMenu(visibleKeys: string[], props: Partial<MenuProps> = {}) {
    const onVisibleKeysChange = vi.fn<(keys: string[]) => void>();
    const onReset = vi.fn<() => void>();
    const view = render(
        <ColumnMenu
            columns={columns}
            visibleKeys={visibleKeys}
            onVisibleKeysChange={onVisibleKeysChange}
            onReset={onReset}
            {...props}
        />,
    );
    return { ...view, onVisibleKeysChange, onReset };
}

const byId = <T extends HTMLElement = HTMLElement>(id: string) =>
    document.querySelector<T>(`[data-testid="${id}"]`);
const trigger = () => byId<HTMLButtonElement>('column-menu-trigger')!;
const search = () => byId<HTMLInputElement>('column-menu-search');
const option = (key: string) => byId<HTMLElement>(`column-menu-option-${key}`)!;
const optionKeys = () =>
    [...document.querySelectorAll('[data-testid^="column-menu-option-"]')].map((el) =>
        el.getAttribute('data-testid')!.replace('column-menu-option-', ''),
    );
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

async function click(el: Element) {
    fireEvent.click(el);
    await settle();
}
// A menu trigger opens on the pointer down in the Radix engine; a popover trigger on the click.
async function open() {
    await click(trigger());
}
async function press(target: Element, key: string) {
    const kept = fireEvent.keyDown(target, { key });
    await settle();
    return kept;
}
async function setQuery(value: string) {
    fireEvent.change(search()!, { target: { value } });
    await settle();
}

describe('ColumnMenu', () => {
    it('renders a trigger named by the contract and keeps the panel closed until it is clicked', async () => {
        mountMenu(['surname', 'forename']);
        expect(trigger().textContent).toContain(DEFAULT_UI_LABELS.tableColumns);
        expect(search()).toBeNull();

        await open();
        expect(search()).not.toBeNull();
        expect(trigger().getAttribute('aria-expanded')).toBe('true');
    });

    it('takes the trigger text and every other word from the contract in force', async () => {
        render(
            <UiLabelsProvider
                labels={{
                    tableColumns: 'Fields',
                    tableColumnsShowAll: 'Everything',
                    tableColumnOff: 'hidden',
                    tableColumnHiddenByDefault: 'Starts hidden',
                    reset: 'Back to default',
                    search: 'Find a field…',
                    searchIn: 'Find in {label}',
                    noMatches: 'No field matches',
                }}
            >
                <ColumnMenu columns={columns} visibleKeys={['surname']} />
            </UiLabelsProvider>,
        );
        expect(trigger().textContent).toContain('Fields');
        await open();

        expect(byId('column-menu-show-all')!.textContent).toContain('Everything');
        expect(byId('column-menu-reset')!.textContent).toContain('Back to default');
        expect(search()!.getAttribute('placeholder')).toBe('Find a field…');
        expect(search()!.getAttribute('aria-label')).toBe('Find in Fields');
        expect(byId('column-menu-tag-off-lastservice')!.textContent).toBe('hidden');
        expect(byId('column-menu-tag-off-lastservice')!.getAttribute('title')).toBe(
            'Starts hidden',
        );
        await setQuery('zzz');
        expect(byId('column-menu-empty')!.textContent).toContain('No field matches');
    });

    it('lists every column except the always-visible ones', async () => {
        mountMenu(['surname', 'forename', 'actions']);
        await open();
        expect(optionKeys()).toEqual(['surname', 'forename', 'lastservice']);
        expect(byId('column-menu-option-actions')).toBeNull();
        expect(byId('column-menu-panel')!.textContent).not.toContain('Actions');
    });

    it('reflects the visible state of each column in its checkbox', async () => {
        mountMenu(['surname']);
        await open();
        const checked = (key: string) => option(key).getAttribute('aria-checked');
        expect(checked('surname')).toBe('true');
        expect(checked('forename')).toBe('false');
        expect(checked('lastservice')).toBe('false');
    });

    it('tags hidden-by-default columns, and only those', async () => {
        mountMenu(['surname', 'forename']);
        await open();
        const tags = [...document.querySelectorAll('[data-testid^="column-menu-tag-off-"]')];
        expect(tags).toHaveLength(1);
        expect(tags[0]!.getAttribute('data-testid')).toBe('column-menu-tag-off-lastservice');
        expect(tags[0]!.textContent).toBe(DEFAULT_UI_LABELS.tableColumnOff);
        expect(tags[0]!.getAttribute('title')).toBe(DEFAULT_UI_LABELS.tableColumnHiddenByDefault);
    });

    it('reports the keys without the column when a visible column is unchecked', async () => {
        const { onVisibleKeysChange } = mountMenu(['surname', 'forename']);
        await open();
        await click(option('forename'));
        expect(onVisibleKeysChange.mock.calls).toEqual([[['surname']]]);
    });

    it('reports the column added, in column order, when a hidden column is checked', async () => {
        const { onVisibleKeysChange } = mountMenu(['forename']);
        await open();
        await click(option('surname'));
        expect(onVisibleKeysChange.mock.calls).toEqual([[['surname', 'forename']]]);
    });

    it('does not let the last remaining visible column be unchecked, and says why', async () => {
        const { onVisibleKeysChange } = mountMenu(['surname']);
        await open();
        const last = option('surname');
        expect(last.hasAttribute('disabled')).toBe(true);
        expect(last.closest('label')!.getAttribute('title')).toBe(
            DEFAULT_UI_LABELS.tableColumnsKeepOne,
        );
        // The reason is on the page for a reader who never hovers, not only in a tooltip.
        const describedBy = last.getAttribute('aria-describedby')!;
        expect(document.getElementById(describedBy)!.textContent).toBe(
            DEFAULT_UI_LABELS.tableColumnsKeepOne,
        );
        await click(last);
        expect(onVisibleKeysChange).not.toHaveBeenCalled();

        // Other columns stay toggleable, and say nothing about being locked.
        expect(option('forename').hasAttribute('disabled')).toBe(false);
        expect(option('forename').closest('label')!.getAttribute('title')).toBeNull();
        expect(option('forename').getAttribute('aria-describedby')).toBeNull();
    });

    it('does not count an always-visible column as the remaining visible column', async () => {
        const { onVisibleKeysChange } = mountMenu(['surname', 'actions']);
        await open();
        expect(option('surname').hasAttribute('disabled')).toBe(true);
        await click(option('surname'));
        expect(onVisibleKeysChange).not.toHaveBeenCalled();
    });

    it('keeps always-visible keys that were passed in when toggling', async () => {
        const { onVisibleKeysChange } = mountMenu(['surname', 'forename', 'actions']);
        await open();
        await click(option('forename'));
        expect(onVisibleKeysChange.mock.calls).toEqual([[['surname', 'actions']]]);
    });

    it('reports every listed column when the show-all button is clicked', async () => {
        const { onVisibleKeysChange } = mountMenu(['surname']);
        await open();
        await click(byId('column-menu-show-all')!);
        expect(onVisibleKeysChange.mock.calls).toEqual([[['surname', 'forename', 'lastservice']]]);
    });

    it('calls onReset, with nothing, when the reset button is clicked', async () => {
        const { onReset, onVisibleKeysChange } = mountMenu(['surname']);
        await open();
        const reset = byId('column-menu-reset')!;
        expect(reset.textContent).toContain(DEFAULT_UI_LABELS.reset);
        await click(reset);
        expect(onReset.mock.calls).toEqual([[]]);
        expect(onVisibleKeysChange).not.toHaveBeenCalled();
    });

    it('filters the listed columns by label as the user types', async () => {
        mountMenu(['surname', 'forename']);
        await open();
        await setQuery('name');
        expect(optionKeys()).toEqual(['surname', 'forename']);

        await setQuery('SERVICE');
        expect(optionKeys()).toEqual(['lastservice']);
    });

    it('names the search field after the panel, through the contract', async () => {
        mountMenu(['surname']);
        await open();
        expect(search()!.getAttribute('aria-label')).toBe(
            formatLabel(DEFAULT_UI_LABELS.searchIn, { label: DEFAULT_UI_LABELS.tableColumns }),
        );
        expect(search()!.getAttribute('placeholder')).toBe(DEFAULT_UI_LABELS.search);
    });

    it('shows an empty state when no column matches the search', async () => {
        mountMenu(['surname', 'forename']);
        await open();
        await setQuery('zzz');
        expect(optionKeys()).toEqual([]);
        expect(byId('column-menu-empty')!.textContent).toContain(DEFAULT_UI_LABELS.noMatches);
    });

    it('still shows all columns on show-all while a search is active', async () => {
        const { onVisibleKeysChange } = mountMenu(['surname']);
        await open();
        await setQuery('fore');
        await click(byId('column-menu-show-all')!);
        expect(onVisibleKeysChange.mock.calls).toEqual([[['surname', 'forename', 'lastservice']]]);
    });

    it('puts focus in the search field when it opens', async () => {
        mountMenu(['surname', 'forename']);
        await open();
        expect(document.activeElement).toBe(search());
    });

    it('shows that focus on the field, on the wrapper that draws the edge', async () => {
        mountMenu(['surname', 'forename']);
        await open();
        // The field itself is `outline-none` and the panel opens with focus in it, so without
        // this ring an open column menu shows no focus anywhere on screen. Matched as class
        // tokens: `toContain` over the markup would take `focus-within:ring-ring/50` for a hit,
        // and a halved ring is the defect the recipe forbids.
        const classes = [...search()!.parentElement!.classList];
        expect(classes).toContain('focus-within:ring-ring');
        expect(classes).toContain('focus-within:ring-2');
        // Inset, not the recipe's gap: the panel scrolls and would clip an outset ring.
        expect(classes).toContain('focus-within:ring-inset');
    });

    it('closes on Escape, hands focus back to the trigger and clears the search term', async () => {
        mountMenu(['surname', 'forename']);
        await open();
        await setQuery('fore');
        await press(search()!, 'Escape');
        expect(search()).toBeNull();
        expect(document.activeElement).toBe(trigger());

        await open();
        expect(search()!.value).toBe('');
        expect(optionKeys()).toEqual(['surname', 'forename', 'lastservice']);
    });

    it('closes when the user presses outside it', async () => {
        mountMenu(['surname', 'forename']);
        await open();
        expect(search()).not.toBeNull();

        fireEvent.pointerDown(document.body, { pointerType: 'mouse', button: 0 });
        fireEvent.click(document.body);
        await settle();
        expect(search()).toBeNull();
    });

    it('closes on Tab, so focus is never stranded in the portal, and clears the term', async () => {
        mountMenu(['surname', 'forename']);
        await open();
        await setQuery('fore');
        await press(byId('column-menu-panel')!, 'Tab');
        expect(search()).toBeNull();

        await open();
        expect(search()!.value).toBe('');
    });

    it('does not cancel Tab itself', async () => {
        mountMenu(['surname', 'forename']);
        await open();
        expect(await press(search()!, 'Tab')).toBe(true);
    });

    // Tab closes the panel in both directions, so the arrows are the only keys left that reach
    // the checkboxes, show-all and reset. Without them this control is pointer-only, and the
    // column menu is the only path to column visibility.
    describe('arrow keys, which pay for the Tab-close', () => {
        it('moves focus from the search field to the first checkbox on ArrowDown, where Space toggles it', async () => {
            const { onVisibleKeysChange } = mountMenu(['surname', 'forename']);
            await open();
            expect(document.activeElement).toBe(search());

            await press(byId('column-menu-panel')!, 'ArrowDown');
            expect(document.activeElement).toBe(option('surname'));

            // jsdom gives a <button> none of a browser's own activation behaviour, so the Space
            // a user presses is driven in its two halves: the keydown has to reach the control
            // unprevented, because a handler that swallowed it would stop the browser ever
            // raising the click, and then the click it would have raised.
            const kept = fireEvent.keyDown(document.activeElement!, { key: ' ' });
            expect(kept).toBe(true);
            await click(document.activeElement!);
            expect(onVisibleKeysChange.mock.calls).toEqual([[['forename']]]);
        });

        it('wraps from the first focusable to the last on ArrowUp', async () => {
            mountMenu(['surname', 'forename']);
            await open();
            // The search field is the panel's first focusable and the reset button its last.
            expect(document.activeElement).toBe(search());

            await press(byId('column-menu-panel')!, 'ArrowUp');
            expect(document.activeElement).toBe(byId('column-menu-reset'));
        });

        // The state this control exists for, and the one where the arrows nearly died: with one
        // column left visible its checkbox is `disabled`, and `.focus()` on a disabled button
        // does nothing at all. A query that kept it in the list stalled on the element BEFORE
        // that row going down and the element AFTER it going up.
        it('steps over a locked checkbox, which cannot take focus', async () => {
            mountMenu(['surname']);
            await open();
            expect(option('surname').hasAttribute('disabled')).toBe(true);
            expect(document.activeElement).toBe(search());

            const panel = byId('column-menu-panel')!;
            await press(panel, 'ArrowDown');
            expect(document.activeElement).toBe(option('forename'));
            await press(panel, 'ArrowDown');
            expect(document.activeElement).toBe(option('lastservice'));
            await press(panel, 'ArrowDown');
            expect(document.activeElement).toBe(byId('column-menu-show-all'));
            await press(panel, 'ArrowDown');
            expect(document.activeElement).toBe(byId('column-menu-reset'));

            // And upwards, where the locked row sits between the first entry and the field.
            await press(panel, 'ArrowUp');
            expect(document.activeElement).toBe(byId('column-menu-show-all'));
            await press(panel, 'ArrowUp');
            expect(document.activeElement).toBe(option('lastservice'));
            await press(panel, 'ArrowUp');
            expect(document.activeElement).toBe(option('forename'));
            await press(panel, 'ArrowUp');
            expect(document.activeElement).toBe(search());
        });

        it.each(['ArrowDown', 'ArrowUp'])('stops %s from scrolling the panel', async (key) => {
            mountMenu(['surname', 'forename']);
            await open();
            expect(await press(search()!, key)).toBe(false);
        });
    });

    describe('glyph props', () => {
        it.each([
            ['columnsIcon', 'columns-glyph'],
            ['chevronIcon', 'chevron-glyph'],
        ])('replaces the trigger glyph through %s', (name, id) => {
            mountMenu(['surname'], { [name]: <i data-testid={id} /> });
            expect(trigger().querySelector(`[data-testid="${id}"]`)).not.toBeNull();
            expect(trigger().querySelectorAll('svg')).toHaveLength(1);
        });

        it('draws its own glyphs when none is given, one per job', () => {
            mountMenu(['surname']);
            expect(trigger().querySelectorAll('svg')).toHaveLength(2);
        });

        it.each([undefined, null, false, '', '  '] as ReactNode[])(
            'draws the package glyphs for a glyph prop that draws nothing (%j)',
            async (nothing) => {
                mountMenu(['surname'], {
                    columnsIcon: nothing,
                    chevronIcon: nothing,
                    searchIcon: nothing,
                });
                expect(trigger().querySelectorAll('svg')).toHaveLength(2);
                await open();
                expect(search()!.parentElement!.querySelectorAll('svg')).toHaveLength(1);
            },
        );

        it('replaces the search glyph through searchIcon', async () => {
            mountMenu(['surname'], { searchIcon: <i data-testid="search-glyph" /> });
            await open();
            expect(
                byId('column-menu-panel')!.querySelector('[data-testid="search-glyph"]'),
            ).not.toBeNull();
            // The field's own row, apart from the checkboxes' ticks further down the panel.
            expect(search()!.parentElement!.querySelectorAll('svg')).toHaveLength(0);
        });
    });

    describe('what a parent that re-renders must not undo (the menu is a stable element)', () => {
        // The menu handed to `DataTable`'s `toolbar` is rebuilt with new inputs on every render of
        // the table. It keeps its open panel, its text and its focus only if those inputs are props
        // of one module-level component and the state lives inside it.
        it('keeps the panel open, the typed text and the focus when columns and visibleKeys change', async () => {
            const view = render(
                <ColumnMenu columns={columns} visibleKeys={['surname', 'forename']} />,
            );
            await open();
            await setQuery('fore');
            expect(optionKeys()).toEqual(['forename']);
            const field = search()!;
            expect(document.activeElement).toBe(field);

            const next: DataTableColumn[] = [...columns, { key: 'bay', label: 'Forecourt bay' }];
            view.rerender(<ColumnMenu columns={next} visibleKeys={['surname', 'bay']} />);
            await settle();

            // The same element, not a remounted one.
            expect(search()).toBe(field);
            expect(search()!.value).toBe('fore');
            expect(document.activeElement).toBe(field);
            expect(trigger().getAttribute('aria-expanded')).toBe('true');
            // And it follows the new inputs.
            expect(optionKeys()).toEqual(['forename', 'bay']);
            expect(option('bay').getAttribute('aria-checked')).toBe('true');
            expect(option('forename').getAttribute('aria-checked')).toBe('false');
        });

        it('survives a parent that owns the keys and re-renders on every report', async () => {
            function Parent() {
                const [keys, setKeys] = useState(['surname', 'forename']);
                return (
                    <ColumnMenu
                        columns={columns}
                        visibleKeys={keys}
                        onVisibleKeysChange={setKeys}
                    />
                );
            }
            render(<Parent />);
            await open();
            await setQuery('name');
            await click(option('forename'));
            expect(option('forename').getAttribute('aria-checked')).toBe('false');
            expect(search()!.value).toBe('name');
            expect(trigger().getAttribute('aria-expanded')).toBe('true');
            // One column left: the last is locked now.
            expect(option('surname').hasAttribute('disabled')).toBe(true);
        });
    });

    describe('attributes', () => {
        it('lands a data attribute and a className on the panel, as the Vue fallthrough does', async () => {
            mountMenu(['surname'], {
                'data-region': 'toolbar',
                className: 'w-96',
            } as Partial<MenuProps>);
            await open();
            const panel = document.querySelector('[data-slot="popover-panel"]')!;
            expect(panel.getAttribute('data-region')).toBe('toolbar');
            expect(panel.classList.contains('w-96')).toBe(true);
            expect(trigger().hasAttribute('data-region')).toBe(false);
        });

        it('lets a prop given as undefined erase nothing', async () => {
            mountMenu(['surname'], {
                className: undefined,
                side: undefined,
                columnsIcon: undefined,
            });
            await open();
            const panel = document.querySelector('[data-slot="popover-panel"]')!;
            expect(panel.getAttribute('data-side')).toBe('bottom');
            expect(panel.classList.contains('bg-popover')).toBe(true);
        });
    });

    it('keeps the always-visible key it was given when a column is switched off (beside a hand-built table)', async () => {
        const { onVisibleKeysChange } = mountMenu(['actions', 'surname', 'forename']);
        await open();
        expect(byId('column-menu-option-actions')).toBeNull();
        await click(option('surname'));
        expect(onVisibleKeysChange.mock.calls).toEqual([[['forename', 'actions']]]);
    });
});

describe('ColumnMenu keepOrder', () => {
    const ordered: DataTableColumn[] = [
        { key: 'customer', label: 'Customer' },
        { key: 'bike', label: 'Bike' },
        { key: 'due', label: 'Due' },
    ];

    // Fails if: the given order is lost, or a column turned on does not go to the end.
    it('keeps the given order when asked', async () => {
        const { onVisibleKeysChange } = mountMenu(['due', 'customer'], {
            columns: ordered,
            keepOrder: true,
        });
        await open();
        await click(option('bike'));
        await click(option('due'));
        expect(onVisibleKeysChange.mock.calls).toEqual([
            [['due', 'customer', 'bike']],
            [['customer']],
        ]);
    });

    // Fails if: show-all reorders the given keys.
    it('appends what show-all adds, in definition order', async () => {
        const { onVisibleKeysChange } = mountMenu(['due'], { columns: ordered, keepOrder: true });
        await open();
        await click(byId('column-menu-show-all')!);
        expect(onVisibleKeysChange.mock.calls).toEqual([[['due', 'customer', 'bike']]]);
    });

    // Fails if: the default stops emitting the definition order.
    it('still emits definition order by default', async () => {
        const { onVisibleKeysChange } = mountMenu(['due', 'customer'], { columns: ordered });
        await open();
        await click(option('bike'));
        expect(onVisibleKeysChange.mock.calls).toEqual([[['customer', 'bike', 'due']]]);
    });
});

describe('ColumnMenu search without accents', () => {
    // A parts table of the demo workshop, one column written with an accent and one without.
    const partColumns: DataTableColumn[] = [
        { key: 'supplier', label: 'Stock at Müller' },
        { key: 'size', label: 'Tyre size' },
        { key: 'cafe', label: 'Cafe racer fit' },
    ];

    it('finds an accented label by its plain spelling, and a plain one by an accented spelling', async () => {
        mountMenu(['supplier', 'size', 'cafe'], { columns: partColumns });
        await open();
        await setQuery('muller');
        expect(optionKeys()).toEqual(['supplier']);
        await setQuery('café');
        expect(optionKeys()).toEqual(['cafe']);
    });
});

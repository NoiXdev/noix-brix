import { DEFAULT_UI_LABELS, formatLabel, type DataTableColumn } from '@noix-dev/brix-core';
import { provideUiLabels } from '../../labels';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';
import ColumnMenu from './ColumnMenu.vue';

const columns: DataTableColumn[] = [
    { key: 'surname', label: 'Surname' },
    { key: 'forename', label: 'Forename' },
    { key: 'lastservice', label: 'Last service', defaultVisible: false },
    { key: 'actions', label: 'Actions', alwaysVisible: true },
];

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

// The panel is portalled to <body>, so everything inside it is queried through the document.
// The menu is attached to the document so focus assertions see a real tree.
function mountMenu(
    visibleKeys: string[],
    cols: DataTableColumn[] = columns,
    slots: Record<string, string> = {},
) {
    const wrapper = mount(ColumnMenu, {
        props: { columns: cols, visibleKeys },
        slots,
        attachTo: document.body,
    });
    mounted.push(wrapper);
    return wrapper;
}

type Menu = ReturnType<typeof mountMenu>;

const byId = <T extends HTMLElement = HTMLElement>(id: string) =>
    document.querySelector<T>(`[data-testid="${id}"]`);
const trigger = () => byId<HTMLButtonElement>('column-menu-trigger')!;
const search = () => byId<HTMLInputElement>('column-menu-search');
const option = (key: string) => byId<HTMLElement>(`column-menu-option-${key}`)!;
const optionKeys = () =>
    [...document.querySelectorAll('[data-testid^="column-menu-option-"]')].map((el) =>
        el.getAttribute('data-testid')!.replace('column-menu-option-', ''),
    );

async function click(el: Element) {
    (el as HTMLElement).click();
    await flushPromises();
}
async function open() {
    await click(trigger());
}
function press(target: Element, key: string) {
    target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    return flushPromises();
}
async function setQuery(value: string) {
    search()!.value = value;
    search()!.dispatchEvent(new Event('input', { bubbles: true }));
    await flushPromises();
}
const emitted = (wrapper: Menu) => wrapper.emitted<[string[]]>('update:visibleKeys');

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
        const Host = defineComponent({
            setup() {
                provideUiLabels({
                    tableColumns: 'Fields',
                    tableColumnsShowAll: 'Everything',
                    tableColumnOff: 'hidden',
                    tableColumnHiddenByDefault: 'Starts hidden',
                    reset: 'Back to default',
                    search: 'Find a field…',
                    searchIn: 'Find in {label}',
                    noMatches: 'No field matches',
                });
                return () =>
                    h(ColumnMenu, {
                        columns,
                        visibleKeys: ['surname'],
                    });
            },
        });
        const wrapper = mount(Host, { attachTo: document.body });
        mounted.push(wrapper);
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

    it('emits update:visibleKeys without the column when a visible column is unchecked', async () => {
        const wrapper = mountMenu(['surname', 'forename']);
        await open();
        await click(option('forename'));
        expect(emitted(wrapper)).toEqual([[['surname']]]);
    });

    it('emits update:visibleKeys with the column added (in column order) when a hidden column is checked', async () => {
        const wrapper = mountMenu(['forename']);
        await open();
        await click(option('surname'));
        expect(emitted(wrapper)).toEqual([[['surname', 'forename']]]);
    });

    it('does not let the last remaining visible column be unchecked, and says why', async () => {
        const wrapper = mountMenu(['surname']);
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
        expect(emitted(wrapper)).toBeUndefined();

        // Other columns stay toggleable, and say nothing about being locked.
        expect(option('forename').hasAttribute('disabled')).toBe(false);
        expect(option('forename').closest('label')!.getAttribute('title')).toBeNull();
        expect(option('forename').getAttribute('aria-describedby')).toBeNull();
    });

    it('does not count an always-visible column as the remaining visible column', async () => {
        const wrapper = mountMenu(['surname', 'actions']);
        await open();
        expect(option('surname').hasAttribute('disabled')).toBe(true);
        await click(option('surname'));
        expect(emitted(wrapper)).toBeUndefined();
    });

    it('keeps always-visible keys that were passed in when toggling', async () => {
        const wrapper = mountMenu(['surname', 'forename', 'actions']);
        await open();
        await click(option('forename'));
        expect(emitted(wrapper)).toEqual([[['surname', 'actions']]]);
    });

    it('emits every listed column when the show-all button is clicked', async () => {
        const wrapper = mountMenu(['surname']);
        await open();
        await click(byId('column-menu-show-all')!);
        expect(emitted(wrapper)).toEqual([[['surname', 'forename', 'lastservice']]]);
    });

    it('emits reset when the reset button is clicked', async () => {
        const wrapper = mountMenu(['surname']);
        await open();
        const reset = byId('column-menu-reset')!;
        expect(reset.textContent).toContain(DEFAULT_UI_LABELS.reset);
        await click(reset);
        expect(wrapper.emitted('reset')).toHaveLength(1);
        expect(emitted(wrapper)).toBeUndefined();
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
        const wrapper = mountMenu(['surname']);
        await open();
        await setQuery('fore');
        await click(byId('column-menu-show-all')!);
        expect(emitted(wrapper)).toEqual([[['surname', 'forename', 'lastservice']]]);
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
        // tokens: `toContain` over `html()` would take `focus-within:ring-ring/50` for a hit,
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
        search()!.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
        );
        await flushPromises();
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

        document.body.dispatchEvent(
            new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse' }),
        );
        await flushPromises();
        expect(search()).toBeNull();
    });

    it('closes on Tab, so focus is never stranded in the portal', async () => {
        mountMenu(['surname', 'forename']);
        await open();
        byId('column-menu-panel')!.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }),
        );
        await flushPromises();
        expect(search()).toBeNull();
    });

    // Tab closes the panel in both directions, so the arrows are the only keys left that reach
    // the checkboxes, show-all and reset. Without them this control is pointer-only, and the
    // column menu is the only path to column visibility.
    describe('arrow keys, which pay for the Tab-close', () => {
        it('moves focus from the search field to the first checkbox on ArrowDown, where Space toggles it', async () => {
            const wrapper = mountMenu(['surname', 'forename']);
            await open();
            expect(document.activeElement).toBe(search());

            await press(byId('column-menu-panel')!, 'ArrowDown');
            expect(document.activeElement).toBe(option('surname'));

            // jsdom gives a <button> none of a browser's own activation behaviour, so the Space
            // a user presses is driven in its two halves: the keydown has to reach the control
            // unprevented, because a handler that swallowed it would stop the browser ever
            // raising the click, and then the click it would have raised.
            const space = new KeyboardEvent('keydown', {
                key: ' ',
                bubbles: true,
                cancelable: true,
            });
            document.activeElement!.dispatchEvent(space);
            expect(space.defaultPrevented).toBe(false);
            await click(document.activeElement!);
            expect(emitted(wrapper)).toEqual([[['forename']]]);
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
        // that row going down and the element AFTER it going up — everything still reachable
        // the other way round, which is why a wrap case cannot see this.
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

        it.each([
            ['ArrowDown', 'down'],
            ['ArrowUp', 'up'],
        ])('stops %s from scrolling the panel', async (key) => {
            mountMenu(['surname', 'forename']);
            await open();
            const event = new KeyboardEvent('keydown', {
                key,
                bubbles: true,
                cancelable: true,
            });
            search()!.dispatchEvent(event);
            expect(event.defaultPrevented).toBe(true);
        });
    });

    describe('glyph slots', () => {
        it.each([
            ['columns-icon', 'columns-glyph'],
            ['chevron-icon', 'chevron-glyph'],
        ])('replaces the trigger glyph through the %s slot', (name, id) => {
            mountMenu(['surname'], columns, { [name]: `<i data-testid="${id}" />` });
            expect(trigger().querySelector(`[data-testid="${id}"]`)).not.toBeNull();
        });

        it('draws its own glyphs when no slot is given, one per job', () => {
            mountMenu(['surname']);
            expect(trigger().querySelectorAll('svg')).toHaveLength(2);
        });

        it('replaces the search glyph through the search-icon slot', async () => {
            mountMenu(['surname'], columns, { 'search-icon': '<i data-testid="search-glyph" />' });
            await open();
            expect(
                byId('column-menu-panel')!.querySelector('[data-testid="search-glyph"]'),
            ).not.toBeNull();
            // The field's own row, apart from the checkboxes' ticks further down the panel.
            expect(search()!.parentElement!.querySelectorAll('svg')).toHaveLength(0);
        });
    });

    describe('keepOrder', () => {
        const ordered: DataTableColumn[] = [
            { key: 'customer', label: 'Customer' },
            { key: 'bike', label: 'Bike' },
            { key: 'due', label: 'Due' },
        ];
        function mountOrdered(visibleKeys: string[], keepOrder: boolean) {
            const wrapper = mount(ColumnMenu, {
                props: { columns: ordered, visibleKeys, keepOrder },
                attachTo: document.body,
            });
            mounted.push(wrapper);
            return wrapper;
        }

        // Fails if: the given order is lost, or a column turned on does not go to the end.
        it('keeps the given order when asked', async () => {
            const wrapper = mountOrdered(['due', 'customer'], true);
            await open();
            await click(option('bike'));
            await click(option('due'));
            expect(emitted(wrapper)).toEqual([[['due', 'customer', 'bike']], [['customer']]]);
        });

        // Fails if: show-all reorders the given keys.
        it('appends what show-all adds, in definition order', async () => {
            const wrapper = mountOrdered(['due'], true);
            await open();
            await click(byId('column-menu-show-all')!);
            expect(emitted(wrapper)).toEqual([[['due', 'customer', 'bike']]]);
        });

        // Fails if: the default stops emitting the definition order.
        it('still emits definition order by default', async () => {
            const wrapper = mountOrdered(['due', 'customer'], false);
            await open();
            await click(option('bike'));
            expect(emitted(wrapper)).toEqual([[['customer', 'bike', 'due']]]);
        });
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
        mountMenu(['supplier', 'size', 'cafe'], partColumns);
        await open();
        await setQuery('muller');
        expect(optionKeys()).toEqual(['supplier']);
        await setQuery('café');
        expect(optionKeys()).toEqual(['cafe']);
    });
});

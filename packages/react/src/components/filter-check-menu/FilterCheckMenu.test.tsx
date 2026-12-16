import { useState } from 'react';
import type { ComponentProps, ReactElement } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_UI_LABELS } from '@noix-dev/brix-core';
import { UiLabelsProvider } from '../../labels';
import { UiLanguageProvider } from '../../language';
import { installDomShims } from '../../test/dom';
import * as barrel from '../../index';
import { Dialog } from '../../index';
import { FilterCheckMenu } from './FilterCheckMenu';
import type { FilterCheckOption } from './filterCheckOption';

installDomShims();

// Three entries stay visible, the rest sits behind the reveal. The group holds three
// children, so the tail hides 1 + 1 + 3 = 5 entries.
const COLLAPSE_AFTER = 3;
const CANCELLATIONS = ['cancelled', 'cancelled-by-customer', 'cancelled-by-workshop'];

// The repair jobs on the bench of the demo workshop, by where they have got to.
const options: FilterCheckOption[] = [
    { key: 'intake', label: 'Taken in', values: ['intake'], count: 41 },
    { key: 'in-workshop', label: 'On the bench', values: ['in-workshop'], count: 55 },
    {
        key: 'waiting-for-part',
        label: 'Waiting for a part',
        values: ['waiting-for-part'],
        count: 31,
    },
    { key: 'ready', label: 'Ready for collection', values: ['ready'], count: 88 },
    { key: 'collected', label: 'Collected', values: ['collected'] },
    {
        key: 'cancellations',
        label: 'Cancelled',
        values: CANCELLATIONS,
        count: 52,
        children: [
            { key: 'cancelled', label: 'Cancelled', values: ['cancelled'], count: 39 },
            {
                key: 'cancelled-by-customer',
                label: 'Cancelled by the customer',
                values: ['cancelled-by-customer'],
                count: 12,
            },
            {
                key: 'cancelled-by-workshop',
                label: 'Cancelled by the workshop',
                values: ['cancelled-by-workshop'],
                count: 1,
            },
        ],
    },
];

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    document.body.removeAttribute('style');
    vi.restoreAllMocks();
});

type MenuProps = ComponentProps<typeof FilterCheckMenu>;

/**
 * The menu with a `value` the parent holds still, as the Vue suite mounts it without a
 * `v-model`: a press reports, and the menu keeps showing what it was given until `setValue`.
 * Every report is collected; `last()` is the newest.
 */
function mountMenu(overrides: Partial<MenuProps> = {}) {
    const emitted: string[][] = [];
    const base: MenuProps = {
        label: 'Job status',
        options,
        value: [],
        collapseAfter: COLLAPSE_AFTER,
        onValueChange: (next) => emitted.push(next),
        ...overrides,
    };
    const view = render(<FilterCheckMenu {...base} />);
    return {
        ...view,
        emitted,
        last: () => emitted.at(-1),
        setValue: (value: string[]) => view.rerender(<FilterCheckMenu {...base} value={value} />),
    };
}

const byId = <T extends HTMLElement = HTMLElement>(id: string) =>
    document.querySelector<T>(`[data-testid="${id}"]`);
const trigger = () => byId<HTMLButtonElement>('filter-check-trigger')!;
const panelEl = () => byId('filter-check-panel');
const shell = () => document.querySelector<HTMLElement>('[data-slot="popover-panel"]');
const isOpen = () => panelEl() !== null;
const reveal = () => byId<HTMLButtonElement>('filter-check-reveal')!;
const entry = (key: string) => byId<HTMLElement>(`filter-check-option-${key}`)!;
const hasEntry = (key: string) => byId(`filter-check-option-${key}`) !== null;
const groupToggle = (key: string) => byId<HTMLButtonElement>(`filter-check-group-toggle-${key}`)!;
const search = () => byId<HTMLInputElement>('filter-check-search')!;
const clear = () => byId<HTMLButtonElement>('filter-check-clear')!;
const hasClear = () => byId('filter-check-clear') !== null;
const renderedKeys = () =>
    [...document.querySelectorAll('[data-testid^="filter-check-option-"]')].map((el) =>
        el.getAttribute('data-testid')!.replace('filter-check-option-', ''),
    );
const text = (el: Element | null) => el?.textContent?.replace(/\s+/g, ' ').trim();
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));
const focused = () => document.activeElement;

async function click(el: Element) {
    fireEvent.click(el);
    await settle();
}
async function openMenu() {
    await click(trigger());
}
async function setQuery(value: string) {
    fireEvent.change(search(), { target: { value } });
    await settle();
}
/** A key press; returns false when something called `preventDefault()` on it. */
async function press(target: Element, key: string, init: KeyboardEventInit = {}) {
    const kept = fireEvent.keyDown(target, { key, ...init });
    await settle();
    return kept;
}

describe('FilterCheckMenu', () => {
    describe('trigger', () => {
        it('shows the label plus the number of selected top-level entries', () => {
            mountMenu({ value: ['intake', 'in-workshop', 'waiting-for-part'] });
            expect(text(trigger())).toContain('Job status');
            expect(byId('filter-check-count')?.textContent).toBe('3');
        });

        it('counts a group as one entry once it is fully selected', () => {
            mountMenu({ value: ['intake', ...CANCELLATIONS] });
            expect(byId('filter-check-count')?.textContent).toBe('2');
        });

        it('does not count a group that is only partly selected', () => {
            mountMenu({ value: ['intake', 'cancelled'] });
            expect(byId('filter-check-count')?.textContent).toBe('1');
        });

        it('does not count selected values that have no entry in options', () => {
            mountMenu({ value: ['intake', 'legacy-state'] });
            expect(byId('filter-check-count')?.textContent).toBe('1');
        });

        it('shows the trigger label instead of the label when one is given, and keeps the label as the panel heading', async () => {
            mountMenu({ label: 'Status', triggerLabel: 'Only: Taken in' });
            expect(text(trigger())).toBe('Only: Taken in');

            await openMenu();

            expect(text(panelEl())).toContain('Status');
            expect(text(panelEl())).not.toContain('Only: Taken in');
        });

        it('shows the label on the trigger and as the heading when no trigger label is given', async () => {
            mountMenu({ label: 'Status' });
            expect(text(trigger())).toBe('Status');

            await openMenu();

            expect(text(panelEl())).toContain('Status');
        });

        it('shows no count when nothing is selected', () => {
            mountMenu({ value: [] });
            expect(text(trigger())).toBe('Job status');
            expect(byId('filter-check-count')).toBeNull();
        });

        it('names the panel after the trigger, which is what the shell does', async () => {
            mountMenu({ label: 'Status', triggerLabel: 'Only: Taken in' });
            await openMenu();

            const dialog = document.querySelector('[role="dialog"]')!;
            expect(dialog.getAttribute('aria-labelledby')).toBe(trigger().id);
            expect(trigger().id).not.toBe('');
        });

        it('puts the consumer attributes on the trigger and its class beside the trigger classes', () => {
            mountMenu({
                id: 'status-filter',
                className: 'ml-4',
                'data-extra': 'x',
            } as Partial<MenuProps>);
            expect(trigger().id).toBe('status-filter');
            expect(trigger().getAttribute('data-extra')).toBe('x');
            expect(trigger().classList.contains('ml-4')).toBe(true);
            expect(trigger().type).toBe('button');
        });

        it('washes the trigger while anything is selected, an unknown value included', () => {
            mountMenu({ value: [] });
            expect(trigger().classList.contains('bg-primary/10')).toBe(false);
            cleanup();
            mountMenu({ value: ['legacy-state'] });
            expect(trigger().classList.contains('bg-primary/10')).toBe(true);
            expect(trigger().classList.contains('text-primary-on-wash')).toBe(true);
            expect(byId('filter-check-count')).toBeNull();
        });

        it('draws the outline button at its small size', () => {
            mountMenu();
            for (const token of [
                'border',
                'border-border',
                'h-7',
                'px-2.5',
                'focus-visible:ring-2',
            ]) {
                expect(trigger().classList.contains(token)).toBe(true);
            }
        });
    });

    describe("trigger attributes that collide with the family's own", () => {
        it("lets a consumer's data-testid replace the family's", () => {
            mountMenu({ 'data-testid': 'mine' } as Partial<MenuProps>);
            expect(document.querySelector('[data-testid="mine"]')?.tagName).toBe('BUTTON');
            expect(byId('filter-check-trigger')).toBeNull();
        });

        it('keeps the family data-testid when the consumer gives none', () => {
            mountMenu({});
            expect(byId('filter-check-trigger')).not.toBeNull();
        });

        it('keeps type=button whatever the consumer passes', () => {
            mountMenu({ type: 'submit' } as Partial<MenuProps>);
            expect(trigger().type).toBe('button');
        });

        it("runs a consumer's click listener and still opens the menu", async () => {
            let clicks = 0;
            mountMenu({ onClick: () => clicks++ });
            await click(trigger());
            expect(clicks).toBe(1);
            expect(isOpen()).toBe(true);
        });

        // Inherited from the shell's trigger (ADR 0023): the library runs a consumer's handler
        // first and honours its veto. The family does no work of its own on that press.
        it("honours a consumer's preventDefault on the click, which keeps the menu shut", async () => {
            mountMenu({ onClick: (event) => event.preventDefault() });
            await click(trigger());
            expect(isOpen()).toBe(false);
        });

        it('passes style and a disabled attribute through to the trigger', async () => {
            mountMenu({ style: { marginLeft: '3px' }, disabled: true });
            expect(trigger().style.marginLeft).toBe('3px');
            expect(trigger().disabled).toBe(true);
            await click(trigger());
            expect(isOpen()).toBe(false);
        });

        it("lets a consumer className win over the trigger's own in the same group", () => {
            mountMenu({ className: 'h-11 px-6' });
            expect(trigger().classList.contains('h-11')).toBe(true);
            expect(trigger().classList.contains('h-7')).toBe(false);
            expect(trigger().classList.contains('px-6')).toBe(true);
            expect(trigger().classList.contains('px-2.5')).toBe(false);
        });

        it('lands a data attribute and a data-slot on the trigger, where the Vue fallthrough lands them', async () => {
            mountMenu({ 'data-row-filter': 'stage', 'data-slot': 'mine' } as Partial<MenuProps>);
            expect(trigger().getAttribute('data-row-filter')).toBe('stage');
            expect(trigger().getAttribute('data-slot')).toBe('mine');
            await openMenu();
            // The panel's slot is the shell's, and no consumer prop reaches it.
            expect(shell()).not.toBeNull();
            expect(shell()!.contains(panelEl())).toBe(true);
        });

        it('keeps what it writes on the trigger when a consumer passes it as undefined', () => {
            mountMenu({
                'data-testid': undefined,
                type: undefined,
                id: undefined,
                className: undefined,
                style: undefined,
            } as Partial<MenuProps>);
            expect(trigger()).not.toBeNull();
            expect(trigger().getAttribute('type')).toBe('button');
            expect(trigger().id).not.toBe('');
            expect(trigger().classList.contains('h-7')).toBe(true);
        });

        it('keeps a consumer aria-expanded, aria-controls and data-state off the trigger', async () => {
            mountMenu({
                'aria-expanded': true,
                'aria-controls': 'mine',
                'data-state': 'open',
            } as Partial<MenuProps>);
            expect(trigger().getAttribute('aria-expanded')).toBe('false');
            expect(trigger().hasAttribute('aria-controls')).toBe(false);
            expect(trigger().getAttribute('data-state')).toBe('closed');
            await openMenu();
            expect(trigger().getAttribute('aria-expanded')).toBe('true');
            expect(trigger().getAttribute('aria-controls')).toBe(shell()?.id);
            expect(trigger().getAttribute('data-state')).toBe('open');
        });

        it('hands the trigger to a ref', () => {
            const ref = { current: null as HTMLButtonElement | null };
            mountMenu({ ref });
            expect(ref.current).toBe(trigger());
        });
    });

    describe('collapsed tail', () => {
        it('does not render entries from collapseAfter on until the reveal is clicked', async () => {
            mountMenu();
            await openMenu();
            expect(renderedKeys()).toEqual(['intake', 'in-workshop', 'waiting-for-part']);

            await click(reveal());
            expect(renderedKeys()).toEqual([
                'intake',
                'in-workshop',
                'waiting-for-part',
                'ready',
                'collected',
                'cancellations',
            ]);
        });

        it('shows how many entries are hidden on the reveal, counting a group by its children', async () => {
            mountMenu();
            await openMenu();
            expect(text(reveal())).toBe(`${DEFAULT_UI_LABELS.revealMore} (5)`);
        });

        it('uses the given reveal and hide labels', async () => {
            mountMenu({ revealLabel: 'Show more jobs', hideLabel: 'Hide those jobs' });
            await openMenu();
            expect(text(reveal())).toBe('Show more jobs (5)');
            await click(reveal());
            expect(text(reveal())).toBe('Hide those jobs');
        });

        it('hides the tail again through the hide label', async () => {
            mountMenu();
            await openMenu();
            await click(reveal());
            expect(text(reveal())).toBe(DEFAULT_UI_LABELS.hideMore);
            expect(hasEntry('ready')).toBe(true);
            expect(reveal().getAttribute('aria-expanded')).toBe('true');

            await click(reveal());
            expect(hasEntry('ready')).toBe(false);
            expect(text(reveal())).toBe(`${DEFAULT_UI_LABELS.revealMore} (5)`);
            expect(reveal().getAttribute('aria-expanded')).toBe('false');
        });

        it('keeps the tail open once opened, for the component lifetime', async () => {
            mountMenu();
            await openMenu();
            await click(reveal());

            await click(trigger());
            expect(isOpen()).toBe(false);

            await openMenu();
            expect(hasEntry('ready')).toBe(true);
            expect(text(reveal())).toBe(DEFAULT_UI_LABELS.hideMore);
        });

        // A selected entry the user cannot see is a filter they cannot explain. The trigger
        // counts it, so the menu has to show it rather than hide it behind the reveal.
        it('opens the tail on its own when something behind it is selected', async () => {
            mountMenu({ value: ['ready'] });
            await openMenu();

            expect(hasEntry('ready')).toBe(true);
            expect(text(reveal())).toBe(DEFAULT_UI_LABELS.hideMore);
        });

        it('opens the tail for a partly selected group behind it', async () => {
            mountMenu({ value: ['cancelled'] });
            await openMenu();
            expect(hasEntry('cancellations')).toBe(true);
        });

        it('keeps the tail closed when only head entries are selected', async () => {
            mountMenu({ value: ['intake'] });
            await openMenu();
            expect(hasEntry('ready')).toBe(false);
        });

        // Opening the tail is a starting state, not a rule: unchecking the last tail entry
        // must not snap it shut under the cursor.
        it('does not close the tail again when its last selected entry is unchecked', async () => {
            const menu = mountMenu({ value: ['ready'] });
            await openMenu();
            await click(entry('ready'));
            menu.setValue([]);
            await settle();

            expect(hasEntry('ready')).toBe(true);
        });

        it('renders every entry and no reveal when collapseAfter is omitted', async () => {
            mountMenu({ collapseAfter: undefined });
            await openMenu();
            expect(renderedKeys()).toHaveLength(options.length);
            expect(byId('filter-check-reveal')).toBeNull();
        });

        it('renders no reveal when collapseAfter leaves nothing behind it', async () => {
            mountMenu({ collapseAfter: options.length });
            await openMenu();
            expect(renderedKeys()).toHaveLength(options.length);
            expect(byId('filter-check-reveal')).toBeNull();
        });

        // A collapseAfter of 0 puts every entry behind the reveal: a person who writes 0 means
        // "collapse all", and the menu shows the reveal and nothing else rather than an empty
        // list with no way in.
        it('puts every entry behind the reveal when collapseAfter is 0', async () => {
            mountMenu({ collapseAfter: 0 });
            await openMenu();
            expect(renderedKeys()).toEqual([]);
            expect(text(reveal())).toBe(`${DEFAULT_UI_LABELS.revealMore} (8)`);

            await click(reveal());
            expect(renderedKeys()).toEqual(options.map((o) => o.key));
        });

        it('treats a collapseAfter below 0 like 0', async () => {
            mountMenu({ collapseAfter: -2 });
            await openMenu();
            expect(renderedKeys()).toEqual([]);
            expect(text(reveal())).toBe(`${DEFAULT_UI_LABELS.revealMore} (8)`);
        });

        // More than there are entries: the whole list is the head, so there is nothing to
        // reveal and nothing to divide.
        it('shows everything, with no reveal and no divider, when collapseAfter exceeds the entries', async () => {
            mountMenu({ collapseAfter: options.length + 40, collapseLabel: 'from here on' });
            await openMenu();
            expect(renderedKeys()).toEqual(options.map((o) => o.key));
            expect(byId('filter-check-reveal')).toBeNull();
            expect(byId('filter-check-divider')).toBeNull();
        });

        // An empty `children` array is a leaf, not a group with nothing in it: it takes a place
        // in the count and gets no toggle.
        it('counts a leaf with an empty children list as one hidden entry, and gives it no toggle', async () => {
            const flat: FilterCheckOption[] = [
                { key: 'a', label: 'Alpha', values: ['a'] },
                { key: 'b', label: 'Beta', values: ['b'], children: [] },
            ];
            mountMenu({ options: flat, collapseAfter: 1 });
            await openMenu();
            expect(text(reveal())).toBe(`${DEFAULT_UI_LABELS.revealMore} (1)`);

            await click(reveal());
            expect(hasEntry('b')).toBe(true);
            expect(groupToggle('b')).toBeNull();
        });

        it('captions the divider above the tail with collapseLabel', async () => {
            mountMenu({ collapseLabel: 'Finished jobs from here' });
            await openMenu();
            expect(text(byId('filter-check-divider'))).toBe('Finished jobs from here');
            expect(byId('filter-check-divider')!.getAttribute('role')).toBe('separator');
        });

        it('draws no divider when there is no tail to caption', async () => {
            mountMenu({ collapseAfter: options.length, collapseLabel: 'Finished jobs from here' });
            await openMenu();
            expect(byId('filter-check-divider')).toBeNull();
        });
    });

    describe('groups', () => {
        // A tail holding a selected entry opens by itself; clicking the reveal then would
        // shut it. Ask for the tail, however it got there.
        async function openTail(overrides: Partial<MenuProps> = {}) {
            const menu = mountMenu(overrides);
            await openMenu();
            if (!hasEntry('cancellations')) {
                await click(reveal());
            }
            return menu;
        }

        it('shows the children of a group only after the group is expanded', async () => {
            await openTail();
            expect(hasEntry('cancelled')).toBe(false);
            expect(text(groupToggle('cancellations'))).toContain(`3 ${DEFAULT_UI_LABELS.variants}`);
            expect(groupToggle('cancellations').getAttribute('aria-expanded')).toBe('false');

            await click(groupToggle('cancellations'));
            expect(groupToggle('cancellations').getAttribute('aria-expanded')).toBe('true');
            expect(renderedKeys().slice(-4)).toEqual([
                'cancellations',
                'cancelled',
                'cancelled-by-customer',
                'cancelled-by-workshop',
            ]);

            await click(groupToggle('cancellations'));
            expect(hasEntry('cancelled')).toBe(false);
        });

        it('names the group toggle by the group and its child count', async () => {
            await openTail({ childrenLabel: 'reasons' });
            expect(groupToggle('cancellations').getAttribute('aria-label')).toBe(
                'Cancelled: 3 reasons',
            );
        });

        it('checks a group when all of its children are selected', async () => {
            await openTail({ value: [...CANCELLATIONS] });
            const group = entry('cancellations');
            expect(group.getAttribute('aria-checked')).toBe('true');
            expect(group.getAttribute('data-state')).toBe('checked');
        });

        it('marks a group indeterminate when only some of its children are selected', async () => {
            await openTail({ value: ['cancelled-by-customer'] });
            const group = entry('cancellations');
            expect(group.getAttribute('aria-checked')).toBe('mixed');
            expect(group.getAttribute('data-state')).toBe('indeterminate');
        });

        it('leaves a group unchecked when none of its children are selected', async () => {
            await openTail({ value: ['intake'] });
            const group = entry('cancellations');
            expect(group.getAttribute('aria-checked')).toBe('false');
            expect(group.getAttribute('data-state')).toBe('unchecked');
        });

        it('selects all children when an unchecked group is clicked', async () => {
            const menu = await openTail({ value: ['intake'] });
            await click(entry('cancellations'));
            expect(menu.last()).toEqual(['intake', ...CANCELLATIONS]);
        });

        it('deselects all children when an indeterminate group is clicked', async () => {
            const menu = await openTail({ value: ['intake', 'cancelled'] });
            await click(entry('cancellations'));
            expect(menu.last()).toEqual(['intake']);
        });

        it('deselects all children when a checked group is clicked', async () => {
            const menu = await openTail({ value: ['intake', ...CANCELLATIONS] });
            await click(entry('cancellations'));
            expect(menu.last()).toEqual(['intake']);
        });

        it('toggles a single child without touching its siblings', async () => {
            const menu = await openTail({ value: ['cancelled'] });
            await click(groupToggle('cancellations'));
            expect(entry('cancelled').getAttribute('aria-checked')).toBe('true');
            expect(entry('cancelled-by-workshop').getAttribute('aria-checked')).toBe('false');

            await click(entry('cancelled-by-workshop'));
            expect(menu.last()).toEqual(['cancelled', 'cancelled-by-workshop']);
        });

        it('keeps a group expanded across closing and reopening the menu', async () => {
            await openTail();
            await click(groupToggle('cancellations'));
            await click(trigger());
            await openMenu();
            expect(hasEntry('cancelled-by-customer')).toBe(true);
            expect(groupToggle('cancellations').getAttribute('aria-expanded')).toBe('true');
        });
    });

    describe('selection', () => {
        it("emits the leaf's values added to the selection, order-stable", async () => {
            const menu = mountMenu({ value: ['waiting-for-part', 'in-workshop'] });
            await openMenu();
            await click(entry('intake'));
            expect(menu.last()).toEqual(['waiting-for-part', 'in-workshop', 'intake']);
        });

        it("removes only that leaf's values when a selected leaf is clicked", async () => {
            const menu = mountMenu({ value: ['intake', 'in-workshop', 'waiting-for-part'] });
            await openMenu();
            await click(entry('in-workshop'));
            expect(menu.last()).toEqual(['intake', 'waiting-for-part']);
        });

        it('emits an empty selection when the last entry is deselected', async () => {
            const menu = mountMenu({ value: ['intake'] });
            await openMenu();
            await click(entry('intake'));
            expect(menu.last()).toEqual([]);
        });

        it('emits an empty selection when the last checked group is deselected', async () => {
            // The group is checked, so the tail it sits in is already open.
            const menu = mountMenu({ value: [...CANCELLATIONS] });
            await openMenu();
            await click(entry('cancellations'));
            expect(menu.last()).toEqual([]);
        });

        it('preserves values that have no entry in options when a visible entry is clicked', async () => {
            const menu = mountMenu({ value: ['intake', 'legacy-state'] });
            await openMenu();

            await click(entry('in-workshop'));
            expect(menu.last()).toEqual(['intake', 'legacy-state', 'in-workshop']);

            await click(entry('intake'));
            expect(menu.last()).toEqual(['legacy-state']);
        });

        // A selected tail entry opens the tail, but a selected group CHILD still has no row
        // of its own until the group is expanded, so there are always values the menu is
        // carrying without rendering, and clicking elsewhere must not drop them.
        it('preserves a selected value whose entry is not rendered', async () => {
            const menu = mountMenu({ value: ['cancelled'] });
            await openMenu();
            expect(hasEntry('cancellations')).toBe(true);
            expect(hasEntry('cancelled')).toBe(false);

            await click(entry('intake'));
            expect(menu.last()).toEqual(['cancelled', 'intake']);
        });

        it('keeps an unrendered value when a visible entry is deselected', async () => {
            const menu = mountMenu({ value: ['intake', 'cancelled'] });
            await openMenu();
            expect(hasEntry('cancelled')).toBe(false);

            await click(entry('intake'));
            expect(menu.last()).toEqual(['cancelled']);
        });

        it('does not emit before the user changes something', async () => {
            const menu = mountMenu({ value: ['intake'] });
            await openMenu();
            await click(trigger());
            expect(menu.emitted).toEqual([]);
        });

        it('does not add a value twice when two entries share it', async () => {
            const shared: FilterCheckOption[] = [
                { key: 'a', label: 'Alpha', values: ['x', 'x'] },
                { key: 'b', label: 'Beta', values: ['x'] },
            ];
            const menu = mountMenu({ options: shared, collapseAfter: undefined });
            await openMenu();
            await click(entry('a'));
            expect(menu.last()).toEqual(['x']);
        });

        it('keeps its own selection when no value is given, and reports each change', async () => {
            const onValueChange = vi.fn();
            render(
                <FilterCheckMenu
                    label="Job status"
                    options={options}
                    defaultValue={['intake']}
                    onValueChange={onValueChange}
                />,
            );
            expect(byId('filter-check-count')?.textContent).toBe('1');
            await openMenu();
            await click(entry('in-workshop'));
            expect(onValueChange).toHaveBeenLastCalledWith(['intake', 'in-workshop']);
            expect(entry('in-workshop').getAttribute('aria-checked')).toBe('true');
            expect(byId('filter-check-count')?.textContent).toBe('2');
        });

        it('shows nothing selected once a parent that owned the value hands it back as undefined', () => {
            const { rerender } = render(
                <FilterCheckMenu label="Job status" options={options} value={['intake']} />,
            );
            expect(byId('filter-check-count')?.textContent).toBe('1');
            rerender(<FilterCheckMenu label="Job status" options={options} value={undefined} />);
            expect(byId('filter-check-count')).toBeNull();
            expect(trigger().classList.contains('bg-primary/10')).toBe(false);
        });

        it('follows a parent that holds the value through its reports', async () => {
            function Held() {
                const [value, setValue] = useState<string[]>([]);
                return (
                    <FilterCheckMenu
                        label="Job status"
                        options={options}
                        value={value}
                        onValueChange={setValue}
                    />
                );
            }
            render(<Held />);
            await openMenu();
            await click(entry('intake'));
            await click(entry('in-workshop'));
            expect(entry('intake').getAttribute('aria-checked')).toBe('true');
            expect(entry('in-workshop').getAttribute('aria-checked')).toBe('true');
            await click(entry('intake'));
            expect(entry('intake').getAttribute('aria-checked')).toBe('false');
            expect(byId('filter-check-count')?.textContent).toBe('1');
        });
    });

    describe('events from the open panel', () => {
        // The panel is portalled to the end of `body`, outside the wrapper, and the popover
        // shell stops React's dispatch at its portal (ADR 0024), so a press inside it does not
        // reach the wrapper's React handler, as in the Vue family, where the teleported panel's
        // native events never reach the wrapper either.
        it('keeps a press on a checkbox in the panel from a React ancestor that listens', async () => {
            const onRowClick = vi.fn();
            const emitted: string[][] = [];
            render(
                <div data-testid="row" onClick={onRowClick}>
                    <FilterCheckMenu
                        label="Job status"
                        options={options}
                        value={[]}
                        collapseAfter={COLLAPSE_AFTER}
                        onValueChange={(next) => emitted.push(next)}
                    />
                </div>,
            );
            await openMenu();
            // The trigger is not portalled: its own press reaches the wrapper.
            expect(onRowClick).toHaveBeenCalledTimes(1);
            expect(byId('row')!.contains(panelEl())).toBe(false);
            await click(entry('intake'));
            expect(emitted).toEqual([['intake']]);
            expect(onRowClick).toHaveBeenCalledTimes(1);
        });
    });

    describe('a value the menu cannot hold', () => {
        it('logs no duplicate key for a child sharing a key with a top-level entry or another child', async () => {
            const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
            const shared: FilterCheckOption[] = [
                { key: 'x', label: 'Top', values: ['top'] },
                {
                    key: 'g',
                    label: 'First group',
                    values: ['a', 'b'],
                    children: [
                        { key: 'x', label: 'First child', values: ['a'] },
                        { key: 'y', label: 'Second child', values: ['b'] },
                    ],
                },
                {
                    key: 'h',
                    label: 'Second group',
                    values: ['c', 'd'],
                    children: [
                        { key: 'x', label: 'Third child', values: ['c'] },
                        { key: 'z', label: 'Fourth child', values: ['d'] },
                    ],
                },
            ];
            mountMenu({ options: shared, collapseAfter: 10 });
            await openMenu();
            await click(groupToggle('g'));
            await click(groupToggle('h'));
            expect(renderedKeys()).toEqual(['x', 'g', 'x', 'y', 'h', 'x', 'z']);
            expect(logged).not.toHaveBeenCalled();
        });

        // Probed on the Vue family: a duplicate counts once, a press removes every copy of the
        // pressed entry's values and keeps every copy of anything else, unknown ones included.
        it('counts a duplicated value once and removes every copy of it on a press', async () => {
            const menu = mountMenu({ value: ['intake', 'intake', 'legacy-state', 'legacy-state'] });
            expect(byId('filter-check-count')?.textContent).toBe('1');
            await openMenu();
            expect(entry('intake').getAttribute('aria-checked')).toBe('true');
            expect(hasClear()).toBe(true);

            await click(entry('intake'));
            expect(menu.last()).toEqual(['legacy-state', 'legacy-state']);
        });

        it('keeps the duplicates it does not touch when another entry is added', async () => {
            const menu = mountMenu({ value: ['intake', 'intake', 'legacy-state', 'legacy-state'] });
            await openMenu();
            await click(entry('in-workshop'));
            expect(menu.last()).toEqual([
                'intake',
                'intake',
                'legacy-state',
                'legacy-state',
                'in-workshop',
            ]);
        });

        it('reads a group whose one child is held twice as partly selected, and clears it whole', async () => {
            const menu = mountMenu({ value: ['cancelled', 'cancelled'] });
            await openMenu();
            expect(entry('cancellations').getAttribute('aria-checked')).toBe('mixed');
            expect(byId('filter-check-count')).toBeNull();
            await click(entry('cancellations'));
            expect(menu.last()).toEqual([]);
        });

        it('counts a group held with a repeated child once', async () => {
            const menu = mountMenu({
                value: ['cancelled', 'cancelled-by-customer', 'cancelled-by-workshop', 'cancelled'],
            });
            expect(byId('filter-check-count')?.textContent).toBe('1');
            await openMenu();
            expect(entry('cancellations').getAttribute('aria-checked')).toBe('true');
            await click(entry('cancellations'));
            expect(menu.last()).toEqual([]);
        });

        it('shows a selection of unknown values only by the reset and the wash, and adds beside it', async () => {
            const menu = mountMenu({ value: ['legacy-state'] });
            expect(byId('filter-check-count')).toBeNull();
            await openMenu();
            expect(
                renderedKeys().every((key) => entry(key).getAttribute('aria-checked') === 'false'),
            ).toBe(true);
            await click(entry('in-workshop'));
            expect(menu.last()).toEqual(['legacy-state', 'in-workshop']);
        });

        it('never reports undefined, NaN or a nested list', async () => {
            const menu = mountMenu({ value: ['legacy-state', 'intake'] });
            await openMenu();
            await click(entry('intake'));
            await click(entry('in-workshop'));
            await click(clear());
            for (const report of menu.emitted) {
                expect(Array.isArray(report)).toBe(true);
                for (const value of report) expect(typeof value).toBe('string');
            }
            expect(document.body.textContent).not.toMatch(/undefined|NaN/);
        });
    });

    describe('menu', () => {
        it('opens on trigger click and closes on the next one', async () => {
            mountMenu();
            expect(isOpen()).toBe(false);
            expect(trigger().getAttribute('aria-expanded')).toBe('false');

            await openMenu();
            expect(isOpen()).toBe(true);
            expect(trigger().getAttribute('aria-expanded')).toBe('true');

            await click(trigger());
            expect(isOpen()).toBe(false);
        });

        it("shows each entry's count when it has one, and none when it has not", async () => {
            mountMenu();
            await openMenu();
            const row = byId('filter-check-row-intake');
            expect(text(row)).toContain('Taken in');
            expect(text(row)).toContain('41');

            await click(reveal());
            expect(text(byId('filter-check-row-collected'))).toBe('Collected');
        });

        // A raw interpolation read `1234` beside a chart in the same slice reading `1.234`.
        // The locale is explicit because the runtime's own is the environment's and would make
        // the assertion a statement about whoever runs it.
        it('groups a four-digit count in the locale it is given', async () => {
            mountMenu({
                locale: 'de-DE',
                collapseAfter: undefined,
                options: [{ key: 'intake', label: 'Taken in', values: ['intake'], count: 1234 }],
            });
            await openMenu();
            expect(text(byId('filter-check-row-intake'))).toContain('1.234');
            expect(text(byId('filter-check-row-intake'))).not.toContain('1234');
        });

        it('groups a count in the runtime’s own locale when the tag is malformed', async () => {
            const runtime = new Intl.NumberFormat().format(1234);
            const intake = [{ key: 'intake', label: 'Taken in', values: ['intake'], count: 1234 }];
            for (const locale of ['en_US', '']) {
                const view = mountMenu({ locale, collapseAfter: undefined, options: intake });
                await openMenu();
                expect(text(byId('filter-check-row-intake'))).toContain(runtime);
                view.unmount();
            }
            render(
                <UiLanguageProvider language="en_US">
                    <FilterCheckMenu label="Job status" options={intake} value={[]} />
                </UiLanguageProvider>,
            );
            await openMenu();
            expect(text(byId('filter-check-row-intake'))).toContain(runtime);
        });

        // The other three sites, with the fixtures as they are. A locale whose digits are not
        // Latin reddens each of these the moment its site stops going through the formatter.
        it('renders the hidden count and a group’s child count in the locale’s own digits', async () => {
            mountMenu({ locale: 'ar-EG' });
            await openMenu();

            // The reveal's hidden count: two leaves plus the group's three children.
            expect(text(reveal())).toBe(`${DEFAULT_UI_LABELS.revealMore} (٥)`);
            expect(text(reveal())).not.toContain('5');

            await click(reveal());
            const toggle = groupToggle('cancellations');
            // On the button, and in the accessible name beside it.
            expect(text(toggle)).toBe(`٣ ${DEFAULT_UI_LABELS.variants}`);
            expect(toggle.getAttribute('aria-label')).toBe(
                `Cancelled: ٣ ${DEFAULT_UI_LABELS.variants}`,
            );
        });

        // `data-row` is surface, not decoration: the playground's contrast drive keys its tail
        // and child assertions on it rather than on the classes that draw those rows.
        const rowKind = (key: string) => byId(`filter-check-row-${key}`)!.getAttribute('data-row');

        it('says which rows are the tail and which are a group’s children', async () => {
            mountMenu();
            await openMenu();
            expect(rowKind('intake')).toBeNull();

            await click(reveal());
            expect(rowKind('ready')).toBe('tail');

            // A child of a group that sits behind the reveal is both, and each selector has to
            // keep counting it — which is why this is a token list and not one value.
            await click(groupToggle('cancellations'));
            expect(rowKind('cancelled')).toBe('child tail');
        });

        it('says child alone for a group that is not behind the reveal', async () => {
            mountMenu({ collapseAfter: options.length });
            await openMenu();
            expect(hasEntry('cancellations')).toBe(true);

            await click(groupToggle('cancellations'));
            expect(rowKind('cancellations')).toBeNull();
            expect(rowKind('cancelled')).toBe('child');
        });

        it('draws the tail muted and a child indented, with the classes the Vue rows carry', async () => {
            mountMenu();
            await openMenu();
            await click(reveal());
            await click(groupToggle('cancellations'));
            const tail = byId('filter-check-row-ready')!;
            const child = byId('filter-check-row-cancelled')!;
            expect(tail.classList.contains('text-muted-foreground')).toBe(true);
            expect(tail.classList.contains('border-l-2')).toBe(false);
            for (const token of [
                'border-border',
                'ml-4.5',
                'rounded-l-none',
                'border-l-2',
                'pl-2',
            ]) {
                expect(child.classList.contains(token)).toBe(true);
            }
            // `pl-2` replaces the row's `px-2` on the start side only.
            expect(child.classList.contains('px-2')).toBe(true);
        });

        it('closes when the user presses outside it', async () => {
            const menu = mountMenu();
            await openMenu();
            expect(isOpen()).toBe(true);

            fireEvent.pointerDown(document.body, { pointerType: 'mouse', button: 0 });
            fireEvent.click(document.body);
            await settle();
            expect(isOpen()).toBe(false);
            expect(menu.emitted).toEqual([]);
        });

        it('stays open when the press lands inside the panel', async () => {
            mountMenu();
            await openMenu();
            fireEvent.pointerDown(entry('intake'), { pointerType: 'mouse', button: 0 });
            await settle();
            expect(isOpen()).toBe(true);
        });

        it('lets the consumer replace the three glyphs, and only those', async () => {
            mountMenu({
                value: [],
                chevronIcon: <b data-testid="mine-chevron">v</b>,
                expandIcon: <b data-testid="mine-expand">+</b>,
                collapseIcon: <b data-testid="mine-collapse">-</b>,
            });
            expect(trigger().querySelector('[data-testid="mine-chevron"]')).not.toBeNull();
            expect(trigger().querySelector('svg')).toBeNull();

            await openMenu();
            // Closed group and closed tail both draw the expand glyph.
            expect(reveal().querySelector('[data-testid="mine-expand"]')).not.toBeNull();
            await click(reveal());
            expect(reveal().querySelector('[data-testid="mine-collapse"]')).not.toBeNull();
            expect(
                groupToggle('cancellations').querySelector('[data-testid="mine-expand"]'),
            ).not.toBeNull();
            await click(groupToggle('cancellations'));
            expect(
                groupToggle('cancellations').querySelector('[data-testid="mine-collapse"]'),
            ).not.toBeNull();
            expect(panelEl()!.querySelector('button svg')).toBeNull();
        });

        it('draws its own glyphs when no node is given, or one that draws nothing', async () => {
            mountMenu({ chevronIcon: null, expandIcon: '', collapseIcon: false });
            expect(trigger().querySelector('svg')).not.toBeNull();
            await openMenu();
            expect(reveal().querySelector('svg')).not.toBeNull();
            await click(reveal());
            expect(reveal().querySelector('svg')).not.toBeNull();
        });

        it('is not reachable through the barrel under an icon name', () => {
            expect(Object.keys(barrel).filter((name) => name.endsWith('Icon'))).toEqual([]);
            expect(barrel.FilterCheckMenu).toBe(FilterCheckMenu);
        });

        it('keeps the arrow-key module out of the barrel', () => {
            expect(Object.keys(barrel)).not.toContain('movePanelFocus');
            expect(Object.keys(barrel)).not.toContain('panelFocusables');
        });
    });

    describe('keyboard and focus', () => {
        it('moves focus onto the first entry when the menu opens', async () => {
            mountMenu();
            await openMenu();
            expect(focused()).toBe(entry('intake'));
        });

        it('moves focus between entries with the arrow keys and wraps at both ends', async () => {
            mountMenu();
            await openMenu();

            await press(panelEl()!, 'ArrowDown');
            expect(focused()).toBe(entry('in-workshop'));

            await press(panelEl()!, 'ArrowUp');
            await press(panelEl()!, 'ArrowUp');
            // Up from the first entry wraps to the last focusable one: the reveal.
            expect(focused()).toBe(reveal());

            await press(panelEl()!, 'ArrowDown');
            expect(focused()).toBe(entry('intake'));
        });

        // Probed on the Vue family with the tail open and a group expanded: every entry, the
        // group's toggle and the reveal, top to bottom, and round again.
        it('walks every control in DOM order, a group toggle and the reveal included', async () => {
            mountMenu({ value: ['intake'] });
            await openMenu();
            await click(reveal());
            entry('intake').focus();
            const walked: (string | null)[] = [];
            for (let i = 0; i < 9; i++) {
                await press(focused()!, 'ArrowDown');
                walked.push(focused()!.getAttribute('data-testid'));
            }
            expect(walked).toEqual([
                'filter-check-option-in-workshop',
                'filter-check-option-waiting-for-part',
                'filter-check-option-ready',
                'filter-check-option-collected',
                'filter-check-option-cancellations',
                'filter-check-group-toggle-cancellations',
                'filter-check-reveal',
                'filter-check-clear',
                'filter-check-option-intake',
            ]);
        });

        it('stops the arrow keys from scrolling the panel', async () => {
            mountMenu();
            await openMenu();
            expect(await press(entry('intake'), 'ArrowDown')).toBe(false);
            expect(await press(focused()!, 'ArrowUp')).toBe(false);
        });

        it('leaves every other key to the control, Home, End and the side arrows included', async () => {
            mountMenu();
            await openMenu();
            for (const key of ['Home', 'End', 'ArrowLeft', 'ArrowRight']) {
                expect(await press(entry('intake'), key)).toBe(true);
                expect(focused()).toBe(entry('intake'));
            }
        });

        it('closes on Escape without emitting a selection', async () => {
            const menu = mountMenu();
            await openMenu();
            await press(entry('intake'), 'Escape');
            expect(isOpen()).toBe(false);
            expect(menu.emitted).toEqual([]);
        });

        it('returns focus to the trigger on Escape', async () => {
            mountMenu();
            await openMenu();
            await press(entry('intake'), 'Escape');
            expect(focused()).toBe(trigger());
        });

        it('closes on Tab and leaves focus on the trigger, not stranded in a removed panel', async () => {
            mountMenu();
            await openMenu();
            // The family closes and does not cancel the key, as the Vue family does (probed).
            expect(await press(entry('intake'), 'Tab')).toBe(true);
            expect(isOpen()).toBe(false);
            expect(focused()).toBe(trigger());
        });

        it('closes on Shift+Tab as well, and leaves focus on the trigger', async () => {
            const menu = mountMenu();
            await openMenu();
            await press(entry('intake'), 'Tab', { shiftKey: true });
            expect(isOpen()).toBe(false);
            expect(focused()).toBe(trigger());
            expect(menu.emitted).toEqual([]);
        });

        it('closes on Tab from the last control and from the search field alike', async () => {
            mountMenu({ searchable: true });
            await openMenu();
            await press(search(), 'Tab');
            expect(isOpen()).toBe(false);
            expect(focused()).toBe(trigger());

            await openMenu();
            reveal().focus();
            await press(reveal(), 'Tab');
            expect(isOpen()).toBe(false);
            expect(focused()).toBe(trigger());
        });

        it('forgets the query when Tab closes the menu', async () => {
            mountMenu({ searchable: true });
            await openMenu();
            await setQuery('collected');
            await press(search(), 'Tab');
            await openMenu();
            expect(search().value).toBe('');
        });

        it('opens onto the search field instead of the first entry when searchable', async () => {
            mountMenu({ searchable: true });
            await openMenu();
            expect(focused()).toBe(search());
        });

        it('opens onto the first entry, never onto the reset button', async () => {
            mountMenu({ value: ['intake'] });
            await openMenu();
            expect(hasClear()).toBe(true);
            expect(focused()).toBe(entry('intake'));
        });

        // A menu with nothing to check still has the reveal, and focus has to land inside the
        // panel: on <body> the panel's own keydown handlers never fire and the open menu goes
        // dead to the keyboard.
        it('falls back to whatever is focusable when there is no entry to focus', async () => {
            mountMenu({ collapseAfter: 0 });
            await openMenu();

            expect(document.querySelectorAll('[data-testid^="filter-check-option-"]')).toHaveLength(
                0,
            );
            expect(focused()).toBe(reveal());
        });

        it('steps from the search field down into the first entry', async () => {
            mountMenu({ searchable: true });
            await openMenu();
            await press(panelEl()!, 'ArrowDown');
            expect(focused()).toBe(entry('intake'));
        });

        it('adds no tab stop beyond the controls it draws', async () => {
            mountMenu({ searchable: true, value: ['intake'] });
            await openMenu();
            const stops = [...panelEl()!.querySelectorAll<HTMLElement>('button, input')].filter(
                (el) => el.tabIndex >= 0,
            );
            // reset, search, three visible entries and the reveal: the controls, no more.
            expect(stops).toHaveLength(6);
            expect(panelEl()!.tabIndex).toBe(-1);
        });
    });

    describe('search', () => {
        it('renders no search field unless asked for one', async () => {
            mountMenu();
            await openMenu();
            expect(search()).toBeNull();
        });

        it('narrows the entries to those whose label matches, ignoring case', async () => {
            mountMenu({ searchable: true });
            await openMenu();
            await setQuery('WAITING');
            expect(renderedKeys()).toEqual(['waiting-for-part']);
        });

        it('reaches entries that sit behind the reveal', async () => {
            mountMenu({ searchable: true });
            await openMenu();
            expect(hasEntry('collected')).toBe(false);

            await setQuery('collected');
            expect(renderedKeys()).toEqual(['collected']);
        });

        it('ignores whitespace around the query', async () => {
            mountMenu({ searchable: true });
            await openMenu();
            await setQuery('   collected  ');
            expect(renderedKeys()).toEqual(['collected']);
        });

        it('drops the reveal and the divider while a query is active', async () => {
            mountMenu({ searchable: true, collapseLabel: 'from here' });
            await openMenu();
            expect(byId('filter-check-reveal')).not.toBeNull();

            await setQuery('e');
            expect(byId('filter-check-reveal')).toBeNull();
            expect(byId('filter-check-divider')).toBeNull();
        });

        it('surfaces a group whose child matches, with that child shown', async () => {
            mountMenu({ searchable: true });
            await openMenu();
            await setQuery('customer');
            expect(renderedKeys()).toEqual(['cancellations', 'cancelled-by-customer']);
        });

        it('shows every child when the group and all its children match', async () => {
            mountMenu({ searchable: true });
            await openMenu();
            await setQuery('Cancelled');
            // Every child matches 'Cancelled' too, so the group shows them rather than
            // claiming a hit the user cannot see.
            expect(renderedKeys()).toEqual([
                'cancellations',
                'cancelled',
                'cancelled-by-customer',
                'cancelled-by-workshop',
            ]);
        });

        it('says so when nothing matches', async () => {
            mountMenu({ searchable: true });
            await openMenu();
            await setQuery('zzz');
            expect(renderedKeys()).toEqual([]);
            expect(text(byId('filter-check-empty'))).toBe(DEFAULT_UI_LABELS.nothingFound);
        });

        it('says nothing about an empty result while no query is typed', async () => {
            mountMenu({ searchable: true, options: [], collapseAfter: undefined });
            await openMenu();
            expect(byId('filter-check-empty')).toBeNull();
        });

        it('takes a query of spaces alone for no query', async () => {
            mountMenu({ searchable: true });
            await openMenu();
            await setQuery('   ');
            expect(renderedKeys()).toEqual(['intake', 'in-workshop', 'waiting-for-part']);
            expect(byId('filter-check-empty')).toBeNull();
            expect(byId('filter-check-reveal')).not.toBeNull();
        });

        it('still toggles the right value from a filtered list', async () => {
            const menu = mountMenu({ searchable: true, value: ['intake'] });
            await openMenu();
            await setQuery('collected');
            await click(entry('collected'));
            expect(menu.last()).toEqual(['intake', 'collected']);
        });

        it('restores the collapsed structure when the query is cleared', async () => {
            mountMenu({ searchable: true });
            await openMenu();
            await setQuery('collected');
            await setQuery('');
            expect(renderedKeys()).toEqual(['intake', 'in-workshop', 'waiting-for-part']);
            expect(byId('filter-check-reveal')).not.toBeNull();
        });

        it('forgets the query when the menu is closed and reopened', async () => {
            mountMenu({ searchable: true });
            await openMenu();
            await setQuery('collected');
            await click(trigger());

            await openMenu();
            expect(search().value).toBe('');
            expect(renderedKeys()).toEqual(['intake', 'in-workshop', 'waiting-for-part']);
        });

        it('forgets the query when Escape closes the menu', async () => {
            mountMenu({ searchable: true });
            await openMenu();
            await setQuery('collected');
            await press(search(), 'Escape');

            await openMenu();
            expect(search().value).toBe('');
        });

        it('forgets the query when a press outside closes the menu', async () => {
            mountMenu({ searchable: true });
            await openMenu();
            await setQuery('collected');
            fireEvent.pointerDown(document.body, { pointerType: 'mouse', button: 0 });
            fireEvent.click(document.body);
            await settle();
            expect(isOpen()).toBe(false);

            await openMenu();
            expect(search().value).toBe('');
        });

        it('keeps focus in the search field while typing', async () => {
            mountMenu({ searchable: true });
            await openMenu();
            await setQuery('collected');
            expect(focused()).toBe(search());
        });

        // The group's checkbox stands for all of its values, matching or not. That is the
        // same contract as a collapsed group outside search, but here the user cannot
        // expand to look, so it gets a test of its own rather than being assumed.
        it('lets a group matched on its own label select children that do not match', async () => {
            const grouped: FilterCheckOption[] = [
                {
                    key: 'grp',
                    label: 'Sundries',
                    values: ['c1', 'c2'],
                    children: [
                        { key: 'c1', label: 'Chain lube', values: ['c1'] },
                        { key: 'c2', label: 'Mudguard', values: ['c2'] },
                    ],
                },
            ];
            const menu = mountMenu({
                options: grouped,
                searchable: true,
                collapseAfter: undefined,
            });
            await openMenu();
            await setQuery('sundries');

            expect(renderedKeys()).toEqual(['grp']);
            expect(groupToggle('grp')).toBeNull();
            await click(entry('grp'));
            expect(menu.last()).toEqual(['c1', 'c2']);
        });

        it('names the search field after the list it filters, from the contract', async () => {
            mountMenu({ searchable: true, label: 'Job status' });
            await openMenu();
            expect(search().getAttribute('aria-label')).toBe('Search Job status');
            expect(search().placeholder).toBe(DEFAULT_UI_LABELS.search);
            expect(search().type).toBe('search');
        });

        it('keeps the trigger count on the whole selection, not the visible entries', async () => {
            mountMenu({ searchable: true, value: ['intake', 'in-workshop'] });
            await openMenu();
            await setQuery('collected');
            expect(byId('filter-check-count')?.textContent).toBe('2');
        });
    });

    describe('nothing to choose', () => {
        it('opens a menu with no options onto nothing, says nothing, and closes on Escape', async () => {
            const menu = mountMenu({ options: [], collapseAfter: undefined });
            await openMenu();
            expect(isOpen()).toBe(true);
            expect(renderedKeys()).toEqual([]);
            expect(byId('filter-check-empty')).toBeNull();
            expect(byId('filter-check-reveal')).toBeNull();
            expect(byId('filter-check-divider')).toBeNull();
            // Probed on the Vue family: nothing in the panel takes focus.
            expect(panelEl()!.contains(focused())).toBe(false);

            expect(await press(panelEl()!, 'ArrowDown')).toBe(false);
            expect(await press(panelEl()!, 'ArrowUp')).toBe(false);
            expect(isOpen()).toBe(true);

            await press(document.body, 'Escape');
            expect(isOpen()).toBe(false);
            expect(focused()).toBe(trigger());
            expect(menu.emitted).toEqual([]);
        });

        it('draws no reveal and no divider for no options whatever collapseAfter says', async () => {
            mountMenu({ options: [], collapseAfter: 0, collapseLabel: 'from here' });
            await openMenu();
            expect(byId('filter-check-reveal')).toBeNull();
            expect(byId('filter-check-divider')).toBeNull();
            expect(byId('filter-check-count')).toBeNull();
        });

        it('keeps the reset for values it has no entry for when there are no options', async () => {
            const menu = mountMenu({ options: [], value: ['legacy-state'] });
            await openMenu();
            // With no field and no entry, the fallback is whatever is focusable: the reset.
            expect(focused()).toBe(clear());
            await click(clear());
            expect(menu.last()).toEqual([]);
        });

        it('opens a searchable menu with no options onto its field, and answers a query with the empty line', async () => {
            const menu = mountMenu({ options: [], searchable: true });
            await openMenu();
            expect(focused()).toBe(search());
            expect(byId('filter-check-empty')).toBeNull();
            await setQuery('chain');
            expect(text(byId('filter-check-empty'))).toBe(DEFAULT_UI_LABELS.nothingFound);
            expect(await press(search(), 'ArrowDown')).toBe(false);
            expect(focused()).toBe(search());
            expect(menu.emitted).toEqual([]);
        });

        it('keeps the reset and drops the reveal when a query leaves no entry, and the arrows wrap over what is left', async () => {
            const menu = mountMenu({ searchable: true, value: ['intake'] });
            await openMenu();
            await setQuery('no such stage');
            expect(renderedKeys()).toEqual([]);
            expect(text(byId('filter-check-empty'))).toBe(DEFAULT_UI_LABELS.nothingFound);
            expect(hasClear()).toBe(true);
            expect(byId('filter-check-reveal')).toBeNull();

            const walked: (string | null)[] = [];
            for (let i = 0; i < 3; i++) {
                await press(panelEl()!, 'ArrowDown');
                walked.push(focused()!.getAttribute('data-testid'));
            }
            expect(walked).toEqual([
                'filter-check-clear',
                'filter-check-search',
                'filter-check-clear',
            ]);
            expect(menu.emitted).toEqual([]);
        });

        // A group whose list of values is empty is a leaf that stands for nothing. Probed on
        // the Vue family: it reads unchecked, and a press reports the selection unchanged.
        it('reads an entry that stands for no value as unchecked and reports the selection unchanged', async () => {
            const hollow: FilterCheckOption[] = [
                { key: 'e', label: 'Empty group', values: [], children: [] },
                { key: 'f', label: 'Empty leaf', values: [] },
            ];
            const menu = mountMenu({ options: hollow, collapseAfter: undefined });
            await openMenu();
            expect(entry('e').getAttribute('aria-checked')).toBe('false');
            expect(entry('f').getAttribute('aria-checked')).toBe('false');
            expect(groupToggle('e')).toBeNull();
            expect(byId('filter-check-count')).toBeNull();
            await click(entry('e'));
            expect(menu.last()).toEqual([]);

            cleanup();
            const held = mountMenu({ options: hollow, collapseAfter: undefined, value: ['x'] });
            await openMenu();
            await click(entry('f'));
            expect(held.last()).toEqual(['x']);
        });
    });

    describe('reset', () => {
        it('offers no reset while nothing is selected', async () => {
            mountMenu({ value: [] });
            await openMenu();
            expect(hasClear()).toBe(false);
        });

        it('empties the selection, including values with no entry', async () => {
            const menu = mountMenu({ value: ['intake', 'cancelled', 'legacy-state'] });
            await openMenu();
            await click(clear());
            expect(menu.last()).toEqual([]);
        });

        it('offers a reset for a selection the menu holds only as unknown values', async () => {
            const menu = mountMenu({ value: ['legacy-state'] });
            await openMenu();
            expect(hasClear()).toBe(true);
            await click(clear());
            expect(menu.last()).toEqual([]);
        });

        it('leaves the menu open so the user can pick again', async () => {
            mountMenu({ value: ['intake'] });
            await openMenu();
            await click(clear());
            expect(isOpen()).toBe(true);
        });

        it('says "Reset" from the contract, or the caller\'s own word', async () => {
            mountMenu({ value: ['intake'] });
            await openMenu();
            expect(text(clear())).toBe(DEFAULT_UI_LABELS.reset);

            cleanup();
            document.body.innerHTML = '';

            mountMenu({ value: ['intake'], resetLabel: 'Clear all' });
            await openMenu();
            expect(text(clear())).toBe('Clear all');
        });

        // Resetting unmounts the button that was just activated, the only focusable element
        // the keyboard user was standing on. Focus would fall to <body>, outside the panel's
        // keydown handlers, and the open menu could then be neither navigated nor closed.
        it('moves focus back into the panel instead of dropping it on the document', async () => {
            const menu = mountMenu({ value: ['intake'] });
            await openMenu();
            clear().focus();

            await click(clear());
            menu.setValue([]);
            await settle();

            expect(hasClear()).toBe(false);
            expect(focused()).toBe(entry('intake'));
        });

        it('moves focus into the panel when the parent takes the empty selection in the same press', async () => {
            function Held() {
                const [value, setValue] = useState<string[]>(['intake']);
                return (
                    <FilterCheckMenu
                        label="Job status"
                        options={options}
                        value={value}
                        onValueChange={setValue}
                    />
                );
            }
            render(<Held />);
            await openMenu();
            clear().focus();
            await click(clear());
            expect(hasClear()).toBe(false);
            expect(focused()).toBe(entry('intake'));
        });

        it('leaves Escape working after a reset', async () => {
            const menu = mountMenu({ value: ['intake'] });
            await openMenu();
            clear().focus();
            await click(clear());
            menu.setValue([]);
            await settle();

            await press(focused()!, 'Escape');
            expect(isOpen()).toBe(false);
        });

        it('puts focus on the search field after a reset when there is one', async () => {
            const menu = mountMenu({ value: ['intake'], searchable: true });
            await openMenu();
            clear().focus();

            await click(clear());
            menu.setValue([]);
            await settle();

            expect(focused()).toBe(search());
        });
    });

    describe('the label contract', () => {
        const german = (element: ReactElement) =>
            render(
                <UiLabelsProvider
                    labels={{
                        revealMore: 'Weitere anzeigen',
                        hideMore: 'Weitere ausblenden',
                        variants: 'Varianten',
                        search: 'Suchen…',
                        searchIn: '{label} durchsuchen',
                        nothingFound: 'Nichts gefunden.',
                        reset: 'Zurücksetzen',
                    }}
                >
                    {element}
                </UiLabelsProvider>,
            );

        async function openGerman(props: Partial<MenuProps> = {}) {
            german(
                <FilterCheckMenu
                    label="Status"
                    options={options}
                    value={['intake']}
                    collapseAfter={3}
                    searchable
                    {...props}
                />,
            );
            await openMenu();
        }

        it('words the reveal, the hide caption and the group noun from the contract', async () => {
            await openGerman();
            expect(text(reveal())).toBe('Weitere anzeigen (5)');
            await click(reveal());
            expect(text(reveal())).toBe('Weitere ausblenden');
            expect(text(groupToggle('cancellations'))).toContain('3 Varianten');
            expect(groupToggle('cancellations').getAttribute('aria-label')).toBe(
                'Cancelled: 3 Varianten',
            );
        });

        it('words the search field, the empty line and the reset from the contract', async () => {
            await openGerman();
            expect(search().placeholder).toBe('Suchen…');
            expect(search().getAttribute('aria-label')).toBe('Status durchsuchen');
            expect(text(clear())).toBe('Zurücksetzen');
            await setQuery('zzz');
            expect(text(byId('filter-check-empty'))).toBe('Nichts gefunden.');
        });

        it('lets a prop beat the contract for one call site, and only that prop', async () => {
            await openGerman({ revealLabel: 'More jobs', emptyLabel: 'No such job' });
            expect(text(reveal())).toBe('More jobs (5)');
            expect(text(clear())).toBe('Zurücksetzen');
            await setQuery('zzz');
            expect(text(byId('filter-check-empty'))).toBe('No such job');
        });

        it('keeps the contract’s word for a prop given as undefined', async () => {
            await openGerman({ revealLabel: undefined, resetLabel: undefined });
            expect(text(reveal())).toBe('Weitere anzeigen (5)');
            expect(text(clear())).toBe('Zurücksetzen');
        });

        it("does not take the trigger text from the contract: it is the caller's own label", () => {
            mountMenu({ label: 'Job status' });
            expect(text(trigger())).toBe('Job status');
        });
    });

    describe('inside an open dialog', () => {
        function InDialog({ onOpenChange }: { onOpenChange: (open: boolean) => void }) {
            const [value, setValue] = useState<string[]>([]);
            return (
                <Dialog open onOpenChange={onOpenChange} title="Filter the jobs">
                    <FilterCheckMenu
                        label="Job status"
                        options={options}
                        value={value}
                        onValueChange={setValue}
                        collapseAfter={COLLAPSE_AFTER}
                    />
                </Dialog>
            );
        }

        const dialogContent = () =>
            [...document.querySelectorAll<HTMLElement>('[role="dialog"]')].find(
                (el) => el !== shell(),
            )!;

        it('draws the panel on the popover layer, after the dialog in the document', async () => {
            render(<InDialog onOpenChange={() => {}} />);
            await openMenu();
            expect(shell()!.classList.contains('z-50')).toBe(true);
            expect(dialogContent().classList.contains('z-50')).toBe(true);
            // Same layer: the later in the document is the one on top.
            expect(
                dialogContent().compareDocumentPosition(shell()!) &
                    Node.DOCUMENT_POSITION_FOLLOWING,
            ).toBeTruthy();
            expect(dialogContent().contains(shell())).toBe(false);
        });

        it('is not dismissed by a press inside the panel, and takes the pick', async () => {
            const onOpenChange = vi.fn();
            render(<InDialog onOpenChange={onOpenChange} />);
            await openMenu();
            expect(focused()).toBe(entry('intake'));

            fireEvent.pointerDown(panelEl()!, { pointerType: 'mouse', button: 0 });
            fireEvent.click(panelEl()!);
            await settle();
            fireEvent.pointerDown(entry('intake'), { pointerType: 'mouse', button: 0 });
            fireEvent.click(entry('intake'));
            await settle();
            expect(onOpenChange).not.toHaveBeenCalled();
            expect(isOpen()).toBe(true);
            expect(entry('intake').getAttribute('aria-checked')).toBe('true');
            expect(byId('filter-check-count')?.textContent).toBe('1');
        });

        it('closes the panel on the first Escape and the dialog on the next', async () => {
            const onOpenChange = vi.fn();
            render(<InDialog onOpenChange={onOpenChange} />);
            await openMenu();

            await press(entry('intake'), 'Escape');
            expect(isOpen()).toBe(false);
            expect(onOpenChange).not.toHaveBeenCalled();
            expect(focused()).toBe(trigger());

            await press(trigger(), 'Escape');
            expect(onOpenChange).toHaveBeenCalledWith(false);
        });

        it('closes the panel on Tab and leaves focus on the trigger, inside the dialog', async () => {
            const onOpenChange = vi.fn();
            render(<InDialog onOpenChange={onOpenChange} />);
            await openMenu();

            await press(entry('intake'), 'Tab');
            expect(isOpen()).toBe(false);
            expect(focused()).toBe(trigger());
            expect(dialogContent().contains(focused())).toBe(true);
            expect(onOpenChange).not.toHaveBeenCalled();

            await openMenu();
            await press(entry('intake'), 'Tab', { shiftKey: true });
            expect(isOpen()).toBe(false);
            expect(focused()).toBe(trigger());
            expect(dialogContent().contains(focused())).toBe(true);
            expect(onOpenChange).not.toHaveBeenCalled();
        });

        it('lets a press on the dialog outside the panel close the panel only', async () => {
            const onOpenChange = vi.fn();
            render(<InDialog onOpenChange={onOpenChange} />);
            await openMenu();
            const heading = dialogContent().querySelector<HTMLElement>('h2')!;
            fireEvent.pointerDown(heading, { pointerType: 'mouse', button: 0 });
            fireEvent.click(heading);
            await settle();
            expect(isOpen()).toBe(false);
            expect(onOpenChange).not.toHaveBeenCalled();
        });
    });
});

describe('FilterCheckMenu search without accents', () => {
    // The parts suppliers of the demo workshop, one written with an umlaut and one without.
    const suppliers: FilterCheckOption[] = [
        { key: 'mueller', label: 'Müller Spokes', values: ['mueller'] },
        { key: 'ostrander', label: 'Ostrander Chains', values: ['ostrander'] },
        { key: 'brugger', label: 'Brugger Tyres', values: ['brugger'] },
    ];

    it('finds an accented label by its plain spelling, and a plain one by an accented spelling', async () => {
        mountMenu({ options: suppliers, searchable: true, collapseAfter: undefined });
        await openMenu();
        await setQuery('muller');
        expect(renderedKeys()).toEqual(['mueller']);
        await setQuery('Brügger');
        expect(renderedKeys()).toEqual(['brugger']);
    });
});

describe('FilterCheckMenu types', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it("takes no type, which it writes over a consumer's", () => {
        const written: Partial<Parameters<typeof FilterCheckMenu>[0]>[] = [
            // @ts-expect-error — the trigger writes its own `type`, `button`
            { type: 'submit' },
        ];
        expect(written).toHaveLength(1);
    });
});

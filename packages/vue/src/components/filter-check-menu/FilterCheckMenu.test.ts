import { DEFAULT_UI_LABELS } from '@noix-dev/brix-core';
import { provideUiLabels } from '../../labels';
import { provideUiLanguage } from '../../language';
import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';
import * as barrel from '../../index';
import FilterCheckMenu from './FilterCheckMenu.vue';
import type { FilterCheckOption } from './filterCheckOption';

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

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

interface MountOptions {
    label?: string;
    triggerLabel?: string;
    modelValue?: string[];
    collapseAfter?: number | undefined;
    collapseLabel?: string;
    revealLabel?: string;
    hideLabel?: string;
    childrenLabel?: string;
    searchPlaceholder?: string;
    emptyLabel?: string;
    resetLabel?: string;
    options?: FilterCheckOption[];
    searchable?: boolean;
    locale?: string;
}

// The panel is portalled to <body>, so every query below goes through the document. The
// menu is attached to it so focus assertions see a real tree.
function mountMenu(overrides: MountOptions = {}, slots: Record<string, string> = {}) {
    const wrapper = mount(FilterCheckMenu, {
        props: {
            label: 'Job status',
            options,
            modelValue: [],
            collapseAfter: COLLAPSE_AFTER,
            ...overrides,
        },
        slots,
        attachTo: document.body,
    });
    mounted.push(wrapper);
    return wrapper;
}

type Menu = ReturnType<typeof mountMenu>;

const byId = <T extends HTMLElement = HTMLElement>(id: string) =>
    document.querySelector<T>(`[data-testid="${id}"]`);
const trigger = () => byId<HTMLButtonElement>('filter-check-trigger')!;
const panelEl = () => byId('filter-check-panel');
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
const emitted = (wrapper: Menu) => wrapper.emitted<[string[]]>('update:modelValue')!.at(-1)![0];
const text = (el: Element | null) => el?.textContent?.replace(/\s+/g, ' ').trim();

async function click(el: Element) {
    (el as HTMLElement).click();
    await flushPromises();
}
async function openMenu() {
    await click(trigger());
    await flushPromises();
}
async function setQuery(value: string) {
    search().value = value;
    search().dispatchEvent(new Event('input', { bubbles: true }));
    await flushPromises();
}
function press(target: Element, key: string) {
    target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    return flushPromises();
}

describe('FilterCheckMenu', () => {
    describe('trigger', () => {
        it('keeps a consumer aria-expanded, aria-controls and data-state off the trigger', async () => {
            mountMenu({
                'aria-expanded': 'true',
                'aria-controls': 'mine',
                'data-state': 'open',
            } as never);
            // The shell owns these three names, whatever a consumer forwards onto the trigger.
            expect(trigger().getAttribute('aria-expanded')).toBe('false');
            expect(trigger().hasAttribute('aria-controls')).toBe(false);
            expect(trigger().getAttribute('data-state')).toBe('closed');
            await openMenu();
            expect(trigger().getAttribute('aria-expanded')).toBe('true');
            expect(trigger().getAttribute('aria-controls')).toBe(
                document.querySelector('[data-slot="popover-panel"]')?.id,
            );
            expect(trigger().getAttribute('data-state')).toBe('open');
        });

        it('shows the label plus the number of selected top-level entries', () => {
            mountMenu({ modelValue: ['intake', 'in-workshop', 'waiting-for-part'] });
            expect(text(trigger())).toContain('Job status');
            expect(byId('filter-check-count')?.textContent).toBe('3');
        });

        it('counts a group as one entry once it is fully selected', () => {
            mountMenu({ modelValue: ['intake', ...CANCELLATIONS] });
            expect(byId('filter-check-count')?.textContent).toBe('2');
        });

        it('does not count a group that is only partly selected', () => {
            mountMenu({ modelValue: ['intake', 'cancelled'] });
            expect(byId('filter-check-count')?.textContent).toBe('1');
        });

        it('does not count selected values that have no entry in options', () => {
            mountMenu({ modelValue: ['intake', 'legacy-state'] });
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
            mountMenu({ modelValue: [] });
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
            const wrapper = mount(FilterCheckMenu, {
                props: { label: 'Status', options, modelValue: [] },
                attrs: { id: 'status-filter', class: 'ml-4', 'data-extra': 'x' },
                attachTo: document.body,
            });
            mounted.push(wrapper);
            expect(trigger().id).toBe('status-filter');
            expect(trigger().getAttribute('data-extra')).toBe('x');
            expect(trigger().classList.contains('ml-4')).toBe(true);
            expect(trigger().type).toBe('button');
        });
    });

    describe("trigger attributes that collide with the family's own", () => {
        function mountWith(attrs: Record<string, unknown>) {
            const wrapper = mount(FilterCheckMenu, {
                props: { label: 'Status', options, modelValue: [] },
                attrs,
                attachTo: document.body,
            });
            mounted.push(wrapper);
            return wrapper;
        }

        it("lets a consumer's data-testid replace the family's", () => {
            mountWith({ 'data-testid': 'mine' });
            expect(document.querySelector('[data-testid="mine"]')?.tagName).toBe('BUTTON');
            expect(byId('filter-check-trigger')).toBeNull();
        });

        it('keeps the family data-testid when the consumer gives none', () => {
            mountWith({});
            expect(byId('filter-check-trigger')).not.toBeNull();
        });

        it('keeps type=button whatever the consumer passes', () => {
            mountWith({ type: 'submit' });
            expect(trigger().type).toBe('button');
        });

        it("runs a consumer's click listener and still opens the menu", async () => {
            let clicks = 0;
            mountWith({ onClick: () => clicks++ });
            await click(trigger());
            expect(clicks).toBe(1);
            expect(isOpen()).toBe(true);
        });

        it('passes style and a disabled attribute through to the trigger', () => {
            mountWith({ style: 'margin-left: 3px', disabled: true });
            expect(trigger().style.marginLeft).toBe('3px');
            expect(trigger().disabled).toBe(true);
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

            await click(reveal());
            expect(hasEntry('ready')).toBe(false);
            expect(text(reveal())).toBe(`${DEFAULT_UI_LABELS.revealMore} (5)`);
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
            mountMenu({ modelValue: ['ready'] });
            await openMenu();

            expect(hasEntry('ready')).toBe(true);
            expect(text(reveal())).toBe(DEFAULT_UI_LABELS.hideMore);
        });

        it('opens the tail for a partly selected group behind it', async () => {
            mountMenu({ modelValue: ['cancelled'] });
            await openMenu();
            expect(hasEntry('cancellations')).toBe(true);
        });

        it('keeps the tail closed when only head entries are selected', async () => {
            mountMenu({ modelValue: ['intake'] });
            await openMenu();
            expect(hasEntry('ready')).toBe(false);
        });

        // Opening the tail is a starting state, not a rule: unchecking the last tail entry
        // must not snap it shut under the cursor.
        it('does not close the tail again when its last selected entry is unchecked', async () => {
            const wrapper = mountMenu({ modelValue: ['ready'] });
            await openMenu();
            await click(entry('ready'));
            await wrapper.setProps({ modelValue: [] });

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
        async function openTail(overrides: MountOptions = {}) {
            const wrapper = mountMenu(overrides);
            await openMenu();
            if (!hasEntry('cancellations')) {
                await click(reveal());
            }
            return wrapper;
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
            await openTail({ modelValue: [...CANCELLATIONS] });
            const group = entry('cancellations');
            expect(group.getAttribute('aria-checked')).toBe('true');
            expect(group.getAttribute('data-state')).toBe('checked');
        });

        it('marks a group indeterminate when only some of its children are selected', async () => {
            await openTail({ modelValue: ['cancelled-by-customer'] });
            const group = entry('cancellations');
            expect(group.getAttribute('aria-checked')).toBe('mixed');
            expect(group.getAttribute('data-state')).toBe('indeterminate');
        });

        it('leaves a group unchecked when none of its children are selected', async () => {
            await openTail({ modelValue: ['intake'] });
            const group = entry('cancellations');
            expect(group.getAttribute('aria-checked')).toBe('false');
            expect(group.getAttribute('data-state')).toBe('unchecked');
        });

        it('selects all children when an unchecked group is clicked', async () => {
            const wrapper = await openTail({ modelValue: ['intake'] });
            await click(entry('cancellations'));
            expect(emitted(wrapper)).toEqual(['intake', ...CANCELLATIONS]);
        });

        it('deselects all children when an indeterminate group is clicked', async () => {
            const wrapper = await openTail({ modelValue: ['intake', 'cancelled'] });
            await click(entry('cancellations'));
            expect(emitted(wrapper)).toEqual(['intake']);
        });

        it('deselects all children when a checked group is clicked', async () => {
            const wrapper = await openTail({ modelValue: ['intake', ...CANCELLATIONS] });
            await click(entry('cancellations'));
            expect(emitted(wrapper)).toEqual(['intake']);
        });

        it('toggles a single child without touching its siblings', async () => {
            const wrapper = await openTail({ modelValue: ['cancelled'] });
            await click(groupToggle('cancellations'));
            expect(entry('cancelled').getAttribute('aria-checked')).toBe('true');
            expect(entry('cancelled-by-workshop').getAttribute('aria-checked')).toBe('false');

            await click(entry('cancelled-by-workshop'));
            expect(emitted(wrapper)).toEqual(['cancelled', 'cancelled-by-workshop']);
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
            const wrapper = mountMenu({ modelValue: ['waiting-for-part', 'in-workshop'] });
            await openMenu();
            await click(entry('intake'));
            expect(emitted(wrapper)).toEqual(['waiting-for-part', 'in-workshop', 'intake']);
        });

        it("removes only that leaf's values when a selected leaf is clicked", async () => {
            const wrapper = mountMenu({
                modelValue: ['intake', 'in-workshop', 'waiting-for-part'],
            });
            await openMenu();
            await click(entry('in-workshop'));
            expect(emitted(wrapper)).toEqual(['intake', 'waiting-for-part']);
        });

        it('emits an empty selection when the last entry is deselected', async () => {
            const wrapper = mountMenu({ modelValue: ['intake'] });
            await openMenu();
            await click(entry('intake'));
            expect(emitted(wrapper)).toEqual([]);
        });

        it('emits an empty selection when the last checked group is deselected', async () => {
            // The group is checked, so the tail it sits in is already open.
            const wrapper = mountMenu({ modelValue: [...CANCELLATIONS] });
            await openMenu();
            await click(entry('cancellations'));
            expect(emitted(wrapper)).toEqual([]);
        });

        it('preserves values that have no entry in options when a visible entry is clicked', async () => {
            const wrapper = mountMenu({ modelValue: ['intake', 'legacy-state'] });
            await openMenu();

            await click(entry('in-workshop'));
            expect(emitted(wrapper)).toEqual(['intake', 'legacy-state', 'in-workshop']);

            await click(entry('intake'));
            expect(emitted(wrapper)).toEqual(['legacy-state']);
        });

        // A selected tail entry opens the tail, but a selected group CHILD still has no row
        // of its own until the group is expanded, so there are always values the menu is
        // carrying without rendering, and clicking elsewhere must not drop them.
        it('preserves a selected value whose entry is not rendered', async () => {
            const wrapper = mountMenu({ modelValue: ['cancelled'] });
            await openMenu();
            expect(hasEntry('cancellations')).toBe(true);
            expect(hasEntry('cancelled')).toBe(false);

            await click(entry('intake'));
            expect(emitted(wrapper)).toEqual(['cancelled', 'intake']);
        });

        it('keeps an unrendered value when a visible entry is deselected', async () => {
            const wrapper = mountMenu({ modelValue: ['intake', 'cancelled'] });
            await openMenu();
            expect(hasEntry('cancelled')).toBe(false);

            await click(entry('intake'));
            expect(emitted(wrapper)).toEqual(['cancelled']);
        });

        it('does not emit before the user changes something', async () => {
            const wrapper = mountMenu({ modelValue: ['intake'] });
            await openMenu();
            await click(trigger());
            expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        });

        it('does not add a value twice when two entries share it', async () => {
            const shared: FilterCheckOption[] = [
                { key: 'a', label: 'Alpha', values: ['x', 'x'] },
                { key: 'b', label: 'Beta', values: ['x'] },
            ];
            const wrapper = mountMenu({ options: shared, collapseAfter: undefined });
            await openMenu();
            await click(entry('a'));
            expect(emitted(wrapper)).toEqual(['x']);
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
                const wrapper = mountMenu({ locale, collapseAfter: undefined, options: intake });
                await openMenu();
                expect(text(byId('filter-check-row-intake'))).toContain(runtime);
                wrapper.unmount();
                mounted.splice(mounted.indexOf(wrapper), 1);
            }
            const Host = defineComponent({
                setup() {
                    provideUiLanguage('en_US');
                    return () =>
                        h(FilterCheckMenu, {
                            label: 'Job status',
                            options: intake,
                            modelValue: [],
                        });
                },
            });
            mounted.push(mount(Host, { attachTo: document.body }) as unknown as VueWrapper);
            await openMenu();
            expect(text(byId('filter-check-row-intake'))).toContain(runtime);
        });

        // The other three sites, with the fixtures as they are. A thousand-entry fixture would
        // be absurd and a grouping assertion on a one-digit count cannot fail — but a locale
        // whose digits are not Latin can: `ar-EG` renders 5 as ٥ and 3 as ٣, so each of these
        // reddens the moment its site stops going through the formatter.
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

        it('closes when the user presses outside it', async () => {
            const wrapper = mountMenu();
            await openMenu();
            expect(isOpen()).toBe(true);

            document.body.dispatchEvent(
                new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse' }),
            );
            await flushPromises();
            expect(isOpen()).toBe(false);
            expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        });

        it('stays open when the press lands inside the panel', async () => {
            mountMenu();
            await openMenu();
            entry('intake').dispatchEvent(
                new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse' }),
            );
            await flushPromises();
            expect(isOpen()).toBe(true);
        });

        it('lets the consumer replace the three glyphs, and only those', async () => {
            mountMenu(
                { modelValue: [] },
                {
                    'chevron-icon': '<b data-testid="mine-chevron">v</b>',
                    'expand-icon': '<b data-testid="mine-expand">+</b>',
                    'collapse-icon': '<b data-testid="mine-collapse">-</b>',
                },
            );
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

        it('draws its own glyphs when no slot is given', async () => {
            mountMenu();
            expect(trigger().querySelector('svg')).not.toBeNull();
            await openMenu();
            expect(reveal().querySelector('svg')).not.toBeNull();
        });

        it('is not reachable through the barrel under an icon name', () => {
            expect(Object.keys(barrel).filter((name) => name.endsWith('Icon'))).toEqual([]);
            expect(barrel.FilterCheckMenu).toBe(FilterCheckMenu);
        });
    });

    describe('keyboard and focus', () => {
        it('moves focus onto the first entry when the menu opens', async () => {
            mountMenu();
            await openMenu();
            expect(document.activeElement).toBe(entry('intake'));
        });

        it('moves focus between entries with the arrow keys and wraps at both ends', async () => {
            mountMenu();
            await openMenu();

            await press(panelEl()!, 'ArrowDown');
            expect(document.activeElement).toBe(entry('in-workshop'));

            await press(panelEl()!, 'ArrowUp');
            await press(panelEl()!, 'ArrowUp');
            // Up from the first entry wraps to the last focusable one: the reveal.
            expect(document.activeElement).toBe(reveal());

            await press(panelEl()!, 'ArrowDown');
            expect(document.activeElement).toBe(entry('intake'));
        });

        it('stops the arrow keys from scrolling the panel', async () => {
            mountMenu();
            await openMenu();
            const event = new KeyboardEvent('keydown', {
                key: 'ArrowDown',
                bubbles: true,
                cancelable: true,
            });
            entry('intake').dispatchEvent(event);
            expect(event.defaultPrevented).toBe(true);
        });

        it('closes on Escape without emitting a selection', async () => {
            const wrapper = mountMenu();
            await openMenu();
            await press(entry('intake'), 'Escape');
            expect(isOpen()).toBe(false);
            expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        });

        it('returns focus to the trigger on Escape', async () => {
            mountMenu();
            await openMenu();
            await press(entry('intake'), 'Escape');
            expect(document.activeElement).toBe(trigger());
        });

        it('closes on Tab and leaves focus on the trigger, not stranded in a removed panel', async () => {
            mountMenu();
            await openMenu();
            await press(entry('intake'), 'Tab');
            expect(isOpen()).toBe(false);
            expect(document.activeElement).toBe(trigger());
        });

        it('opens onto the search field instead of the first entry when searchable', async () => {
            mountMenu({ searchable: true });
            await openMenu();
            expect(document.activeElement).toBe(search());
        });

        it('opens onto the first entry, never onto the reset button', async () => {
            mountMenu({ modelValue: ['intake'] });
            await openMenu();
            expect(hasClear()).toBe(true);
            expect(document.activeElement).toBe(entry('intake'));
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
            expect(document.activeElement).toBe(reveal());
        });

        // With a selection, no search field and no entry, the first focusable control is the
        // reset button, and that is where the first focus lands.
        it('opens onto the reset button when the panel holds no field and no entry', async () => {
            mountMenu({ collapseAfter: 0, modelValue: ['legacy-state'] });
            await openMenu();
            expect(document.querySelectorAll('[data-testid^="filter-check-option-"]')).toHaveLength(
                0,
            );
            expect(hasClear()).toBe(true);
            expect(document.activeElement).toBe(clear());
        });

        it('steps from the search field down into the first entry', async () => {
            mountMenu({ searchable: true });
            await openMenu();
            await press(panelEl()!, 'ArrowDown');
            expect(document.activeElement).toBe(entry('intake'));
        });

        it('adds no tab stop beyond the controls it draws', async () => {
            mountMenu({ searchable: true, modelValue: ['intake'] });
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

        it('still toggles the right value from a filtered list', async () => {
            const wrapper = mountMenu({ searchable: true, modelValue: ['intake'] });
            await openMenu();
            await setQuery('collected');
            await click(entry('collected'));
            expect(emitted(wrapper)).toEqual(['intake', 'collected']);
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

        it('keeps focus in the search field while typing', async () => {
            mountMenu({ searchable: true });
            await openMenu();
            await setQuery('collected');
            expect(document.activeElement).toBe(search());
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
            const wrapper = mountMenu({
                options: grouped,
                searchable: true,
                collapseAfter: undefined,
            });
            await openMenu();
            await setQuery('sundries');

            expect(renderedKeys()).toEqual(['grp']);
            expect(groupToggle('grp')).toBeNull();
            await click(entry('grp'));
            expect(emitted(wrapper)).toEqual(['c1', 'c2']);
        });

        it('names the search field after the list it filters, from the contract', async () => {
            mountMenu({ searchable: true, label: 'Job status' });
            await openMenu();
            expect(search().getAttribute('aria-label')).toBe('Search Job status');
            expect(search().placeholder).toBe(DEFAULT_UI_LABELS.search);
        });

        it('keeps the trigger count on the whole selection, not the visible entries', async () => {
            mountMenu({ searchable: true, modelValue: ['intake', 'in-workshop'] });
            await openMenu();
            await setQuery('collected');
            expect(byId('filter-check-count')?.textContent).toBe('2');
        });
    });

    describe('reset', () => {
        it('offers no reset while nothing is selected', async () => {
            mountMenu({ modelValue: [] });
            await openMenu();
            expect(hasClear()).toBe(false);
        });

        it('empties the selection, including values with no entry', async () => {
            const wrapper = mountMenu({ modelValue: ['intake', 'cancelled', 'legacy-state'] });
            await openMenu();
            await click(clear());
            expect(emitted(wrapper)).toEqual([]);
        });

        it('offers a reset for a selection the menu holds only as unknown values', async () => {
            const wrapper = mountMenu({ modelValue: ['legacy-state'] });
            await openMenu();
            expect(hasClear()).toBe(true);
            await click(clear());
            expect(emitted(wrapper)).toEqual([]);
        });

        it('leaves the menu open so the user can pick again', async () => {
            mountMenu({ modelValue: ['intake'] });
            await openMenu();
            await click(clear());
            expect(isOpen()).toBe(true);
        });

        it('says "Reset" from the contract, or the caller\'s own word', async () => {
            mountMenu({ modelValue: ['intake'] });
            await openMenu();
            expect(text(clear())).toBe(DEFAULT_UI_LABELS.reset);

            mounted.splice(0).forEach((wrapper) => wrapper.unmount());
            document.body.innerHTML = '';

            mountMenu({ modelValue: ['intake'], resetLabel: 'Clear all' });
            await openMenu();
            expect(text(clear())).toBe('Clear all');
        });

        // Resetting unmounts the button that was just activated, the only focusable element
        // the keyboard user was standing on. Focus would fall to <body>, outside the panel's
        // keydown handlers, and the open menu could then be neither navigated nor closed.
        it('moves focus back into the panel instead of dropping it on the document', async () => {
            const wrapper = mountMenu({ modelValue: ['intake'] });
            await openMenu();
            clear().focus();

            await click(clear());
            await wrapper.setProps({ modelValue: [] });
            await flushPromises();

            expect(hasClear()).toBe(false);
            expect(document.activeElement).toBe(entry('intake'));
        });

        it('leaves Escape working after a reset', async () => {
            const wrapper = mountMenu({ modelValue: ['intake'] });
            await openMenu();
            clear().focus();
            await click(clear());
            await wrapper.setProps({ modelValue: [] });
            await flushPromises();

            await press(document.activeElement!, 'Escape');
            expect(isOpen()).toBe(false);
        });

        it('puts focus on the search field after a reset when there is one', async () => {
            const wrapper = mountMenu({ modelValue: ['intake'], searchable: true });
            await openMenu();
            clear().focus();

            await click(clear());
            await wrapper.setProps({ modelValue: [] });
            await flushPromises();

            expect(document.activeElement).toBe(search());
        });
    });

    describe('the label contract', () => {
        const germanHost = (props: Record<string, unknown>) =>
            defineComponent({
                setup() {
                    provideUiLabels({
                        revealMore: 'Weitere anzeigen',
                        hideMore: 'Weitere ausblenden',
                        variants: 'Varianten',
                        search: 'Suchen…',
                        searchIn: '{label} durchsuchen',
                        nothingFound: 'Nichts gefunden.',
                        reset: 'Zurücksetzen',
                    });
                    return () => h(FilterCheckMenu, props as never);
                },
            });

        async function openGerman(props: Record<string, unknown>) {
            const wrapper = mount(germanHost(props), { attachTo: document.body });
            mounted.push(wrapper);
            await openMenu();
            return wrapper;
        }

        const base = {
            label: 'Status',
            options,
            modelValue: ['intake'],
            collapseAfter: 3,
            searchable: true,
        };

        it('words the reveal, the hide caption and the group noun from the contract', async () => {
            await openGerman(base);
            expect(text(reveal())).toBe('Weitere anzeigen (5)');
            await click(reveal());
            expect(text(reveal())).toBe('Weitere ausblenden');
            expect(text(groupToggle('cancellations'))).toContain('3 Varianten');
            expect(groupToggle('cancellations').getAttribute('aria-label')).toBe(
                'Cancelled: 3 Varianten',
            );
        });

        it('words the search field, the empty line and the reset from the contract', async () => {
            await openGerman(base);
            expect(search().placeholder).toBe('Suchen…');
            expect(search().getAttribute('aria-label')).toBe('Status durchsuchen');
            expect(text(clear())).toBe('Zurücksetzen');
            await setQuery('zzz');
            expect(text(byId('filter-check-empty'))).toBe('Nichts gefunden.');
        });

        it('lets a prop beat the contract for one call site, and only that prop', async () => {
            await openGerman({ ...base, revealLabel: 'More jobs', emptyLabel: 'No such job' });
            expect(text(reveal())).toBe('More jobs (5)');
            expect(text(clear())).toBe('Zurücksetzen');
            await setQuery('zzz');
            expect(text(byId('filter-check-empty'))).toBe('No such job');
        });

        it("does not take the trigger text from the contract: it is the caller's own label", () => {
            mountMenu({ label: 'Job status' });
            expect(text(trigger())).toBe('Job status');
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
        const props: Partial<InstanceType<typeof FilterCheckMenu>['$props']> = {
            // @ts-expect-error — the trigger writes its own `type`, `button`
            type: 'submit',
        };
        expect(props).toBeTruthy();
    });
});

describe('FilterCheckMenu link keys', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it('takes no link keys, which do nothing on the button its attributes land on', () => {
        const written: Partial<InstanceType<typeof FilterCheckMenu>['$props']>[] = [
            // @ts-expect-error — the attributes land on a button in every branch, never on a link
            { href: '/parts' },
            // @ts-expect-error — the attributes land on a button in every branch, never on a link
            { target: '_blank' },
        ];
        expect(written).toHaveLength(2);
    });
});

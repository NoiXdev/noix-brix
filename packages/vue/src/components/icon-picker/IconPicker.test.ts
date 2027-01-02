import { GROUP_ORDER, ICONS, remapIconGroups } from '@noix-dev/brix-core';
import { provideUiLabels } from '../../labels';
import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import * as barrel from '../../index';
import IconPicker from './IconPicker.vue';

// Vue's development build tracks reads of `useAttrs()`, which hides the stale-id defect the rebind test
// below guards: the production build hands back the raw, untracked attrs object, so this suite does too.
vi.mock('vue', async (importOriginal) => {
    const actual = await importOriginal<typeof import('vue')>();
    return { ...actual, useAttrs: () => actual.getCurrentInstance()!.attrs };
});

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

/** Mounted to the document (the panel is portalled to <body>), with v-model wired back. */
function mountPicker(props: Record<string, unknown> = {}, attrs: Record<string, unknown> = {}) {
    const held: { wrapper?: VueWrapper; emitted: string[] } = { emitted: [] };
    const wrapper: VueWrapper = mount(IconPicker, {
        props: {
            modelValue: '',
            ...props,
            'onUpdate:modelValue': (value: string) => {
                held.emitted.push(value);
                held.wrapper?.setProps({ modelValue: value });
            },
        },
        attrs,
        attachTo: document.body,
    });
    held.wrapper = wrapper;
    mounted.push(wrapper);
    return Object.assign(wrapper, { emittedValues: held.emitted });
}

const trigger = () => document.querySelector<HTMLButtonElement>('button[aria-expanded]')!;
const panel = () => document.querySelector<HTMLElement>('[data-slot="popover-panel"]');
const search = () => document.querySelector<HTMLInputElement>('[data-slot="popover-panel"] input')!;
const listbox = () => document.querySelector<HTMLElement>('[role="listbox"]')!;
const options = () => [...listbox().querySelectorAll<HTMLElement>('[role="option"]')];
const symbols = () => options().map((o) => o.textContent?.trim());
const option = (symbol: string) => options().find((o) => o.textContent?.trim() === symbol)!;
const groups = () => [...listbox().querySelectorAll<HTMLElement>('[role="group"]')];
const headingOf = (group: HTMLElement) =>
    document.getElementById(group.getAttribute('aria-labelledby')!)?.textContent?.trim();
const noneButton = () =>
    [...document.querySelectorAll<HTMLButtonElement>('[data-slot="popover-panel"] button')].at(-1)!;
const activeOption = () =>
    document.getElementById(search().getAttribute('aria-activedescendant') ?? '');

async function open() {
    trigger().click();
    await flushPromises();
}

/**
 * Vue ignores an event stamped before its listener was attached, and an element rendered a
 * moment ago can be younger than that stamp. Waiting first keeps the test about the component.
 */
async function settle() {
    await new Promise((resolve) => setTimeout(resolve, 5));
}

async function key(el: Element, name: string) {
    await settle();
    el.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
    await flushPromises();
}

async function type(value: string) {
    await settle();
    search().value = value;
    search().dispatchEvent(new Event('input', { bubbles: true }));
    await flushPromises();
}

const inCatalogue = (group: string) => ICONS.filter((entry) => entry.group === group);

describe('IconPicker', () => {
    describe('the field', () => {
        it('keeps a consumer aria-expanded, aria-controls and data-state off the trigger', async () => {
            mountPicker(
                {},
                { 'aria-expanded': 'true', 'aria-controls': 'mine', 'data-state': 'open' },
            );
            // The shell owns these three names, whatever a consumer forwards onto the trigger.
            expect(trigger().getAttribute('aria-expanded')).toBe('false');
            expect(trigger().hasAttribute('aria-controls')).toBe(false);
            expect(trigger().getAttribute('data-state')).toBe('closed');
            await open();
            expect(trigger().getAttribute('aria-expanded')).toBe('true');
            expect(trigger().getAttribute('aria-controls')).toBe(panel()?.id);
            expect(trigger().getAttribute('data-state')).toBe('open');
        });

        it('shows the chosen symbol', () => {
            const wrapper = mountPicker({ modelValue: '🏀' });
            expect(wrapper.get('[data-slot="input"]').text()).toContain('🏀');
            expect(wrapper.text()).not.toContain('No symbol');
        });

        it('says no symbol when empty', () => {
            const wrapper = mountPicker({ modelValue: '' });
            expect(wrapper.get('[data-slot="input"]').text()).toBe('No symbol');
        });

        it('describes the trigger by what it shows, with the hint and the error', () => {
            const wrapper = mountPicker({ modelValue: '🏀', hint: 'Pick one', error: 'Bad' });
            const ids = trigger().getAttribute('aria-describedby')!.split(' ');
            const described = ids.map((id) => document.getElementById(id)?.textContent?.trim());
            expect(described).toEqual(['🏀', 'Pick one', 'Bad']);
            expect(trigger().getAttribute('aria-invalid')).toBe('true');
            expect(wrapper.find('[role="alert"]').text()).toBe('Bad');
        });

        it('points its label at the trigger, with an id of its own or one it was given', () => {
            const own = mountPicker({ label: 'Category symbol' });
            expect(trigger().id).not.toBe('');
            expect(own.get('label').attributes('for')).toBe(trigger().id);

            document.body.innerHTML = '';
            const given = mountPicker({ label: 'Category symbol' }, { id: 'cat' });
            expect(trigger().id).toBe('cat');
            expect(given.get('label').attributes('for')).toBe('cat');
        });

        // Reddened by turning `fieldId` back into a `computed`, which caches the id seen at mount.
        it('keeps its label and trigger together when the id is rebound after mount', async () => {
            const id = ref('cat-a');
            const Parent = defineComponent({
                setup: () => () =>
                    h(IconPicker, { modelValue: '', label: 'Category symbol', id: id.value }),
            });
            const wrapper = mount(Parent, { attachTo: document.body });
            mounted.push(wrapper as never);
            expect(trigger().id).toBe('cat-a');

            id.value = 'cat-b';
            await flushPromises();

            expect(trigger().id).toBe('cat-b');
            expect(wrapper.get('label').attributes('for')).toBe('cat-b');
        });
    });

    describe('what the page reaches it by', () => {
        it('is exported from the root barrel, because it carries no optional peer', () => {
            expect(barrel.IconPicker).toBe(IconPicker);
        });

        it('carries the form-field, label and input slots the page density settings address', () => {
            const wrapper = mountPicker({ label: 'Symbol' });
            expect(wrapper.attributes('data-slot')).toBe('form-field');
            expect(wrapper.get('label').attributes('data-slot')).toBe('label');
            expect(wrapper.get('[data-slot="input"]').find('button').exists()).toBe(true);
        });
    });

    describe('the trigger and the panel', () => {
        it('lets every glyph be replaced through its slot, leaving no drawn one behind', async () => {
            const wrapper = mount(IconPicker, {
                props: { modelValue: '' },
                attachTo: document.body,
                slots: {
                    'chevron-icon': '<b data-testid="chevron">v</b>',
                    'search-icon': '<b data-testid="search">s</b>',
                    'clear-icon': '<b data-testid="clear">x</b>',
                },
            });
            mounted.push(wrapper);
            expect(trigger().querySelector('[data-testid="chevron"]')).not.toBeNull();
            expect(trigger().querySelector('svg')).toBeNull();
            await open();
            expect(panel()!.querySelector('[data-testid="search"]')).not.toBeNull();
            expect(panel()!.querySelector('[data-testid="clear"]')).not.toBeNull();
            expect(panel()!.querySelector('svg')).toBeNull();
        });

        it('draws its own glyphs where no slot is given', async () => {
            mountPicker({ modelValue: '' });
            expect(trigger().querySelector('svg')).not.toBeNull();
            await open();
            expect(search().parentElement!.querySelector('svg')).not.toBeNull();
            expect(noneButton().querySelector('svg')).not.toBeNull();
        });

        it('announces a required field on the trigger, which is a button and has no native required', () => {
            mountPicker({ label: 'Symbol', required: true });
            expect(trigger().getAttribute('aria-required')).toBe('true');
            document.body.innerHTML = '';
            mountPicker({ label: 'Symbol' });
            expect(trigger().hasAttribute('aria-required')).toBe(false);
        });

        it('draws the search field with the resting field edge, not the faint input edge', async () => {
            mountPicker();
            await open();
            const box = search().parentElement!;
            expect(box.classList.contains('border-muted-foreground')).toBe(true);
            expect(box.classList.contains('border-input')).toBe(false);
        });

        it('draws the active cell ring ungated, as the colour picker does', async () => {
            mountPicker();
            await open();
            const classes = options()[0]!.className;
            expect(classes).toContain('data-active:ring-foreground');
            expect(classes).not.toContain('focus-visible');
        });

        it('names the trigger for the action, and that name is the panel’s name', async () => {
            mountPicker();
            expect(trigger().getAttribute('aria-label')).toBe('Choose a symbol');
            await open();
            expect(panel()?.getAttribute('role')).toBe('dialog');
            expect(panel()?.getAttribute('aria-labelledby')).toBe(trigger().id);
        });

        it('does not let an aria-label passed as an attribute replace the composed name', () => {
            mountPicker({ label: 'Symbol' }, { 'aria-label': 'Mine' });
            expect(trigger().getAttribute('aria-label')).toBe('Choose a symbol, Symbol');
        });

        it('names the trigger, and so the panel, after its field as well as the action', async () => {
            mountPicker({ label: 'Category symbol' });
            mountPicker({ label: 'Group symbol' });
            const [first, second] = [
                ...document.querySelectorAll<HTMLButtonElement>('button[aria-expanded]'),
            ];
            expect(first!.getAttribute('aria-label')).toBe('Choose a symbol, Category symbol');
            expect(second!.getAttribute('aria-label')).toBe('Choose a symbol, Group symbol');
            expect(first!.getAttribute('aria-label')).not.toBe(second!.getAttribute('aria-label'));

            first!.click();
            await flushPromises();
            expect(panel()?.getAttribute('aria-labelledby')).toBe(first!.id);
        });

        it('stays shut when disabled, whatever drives the trigger', async () => {
            mountPicker({ disabled: true });
            expect(trigger().disabled).toBe(true);
            trigger().disabled = false;
            await open();
            expect(panel()).toBeNull();
        });

        it('moves focus to the search field when it opens', async () => {
            mountPicker();
            await open();
            expect(document.activeElement).toBe(search());
        });

        it('keeps the contract’s wording for a member `labels` names as undefined', async () => {
            mountPicker({
                modelValue: '🏀',
                labels: {
                    iconPickerChoose: undefined,
                    iconPickerNone: undefined,
                    iconPickerSearch: undefined,
                    iconPickerCurrent: undefined,
                    iconPickerGroupSport: undefined,
                },
            });
            expect(trigger().getAttribute('aria-label')).toBe('Choose a symbol');
            await open();
            expect(noneButton().textContent?.trim()).toBe('No symbol');
            expect(search().getAttribute('aria-label')).toBe('Search symbols');
            expect(headingOf(groups()[0]!)).toBe('Currently chosen');
            expect(headingOf(groups()[1]!)).toBe('Sport');
        });

        it('lets `labels` replace the wording member by member', async () => {
            mountPicker({ labels: { iconPickerNone: 'Nothing', iconPickerGroupFood: 'Snacks' } });
            await open();
            expect(trigger().getAttribute('aria-label')).toBe('Choose a symbol');
            expect(noneButton().textContent?.trim()).toBe('Nothing');
            expect(groups().map(headingOf)).toContain('Snacks');
            expect(groups().map(headingOf)).toContain('Sport');
        });

        it('takes its wording from a provider above it', async () => {
            const host = defineComponent({
                setup() {
                    provideUiLabels({
                        iconPickerChoose: 'Symbol wählen',
                        iconPickerGroupFood: 'Essen',
                    });
                    return () => h(IconPicker, { modelValue: '' });
                },
            });
            mounted.push(mount(host, { attachTo: document.body }));
            expect(trigger().getAttribute('aria-label')).toBe('Symbol wählen');
            await open();
            expect(groups().map(headingOf)).toContain('Essen');
        });
    });

    describe("a set of the consumer's own", () => {
        const mine = [
            { symbol: 'A', group: 'letters', keys: ['alpha'] },
            { symbol: '7', group: 'digits', keys: ['seven'] },
            { symbol: 'B', group: 'letters', keys: ['beta'] },
            { symbol: '🏀', group: 'sport', keys: ['basketball'] },
        ];

        it('replaces the catalogue', async () => {
            mountPicker({ icons: mine });
            await open();
            expect(symbols()).toEqual(['A', 'B', '7', '🏀']);
            await type('football');
            expect(symbols()).toEqual([]);
        });

        it('heads a group the contract knows by its word and any other by its identifier', async () => {
            mountPicker({ icons: mine });
            await open();
            expect(groups().map(headingOf)).toEqual(['letters', 'digits', 'Sport']);
        });

        it('honours the order it is given, and keeps a group the order leaves out', async () => {
            mountPicker({ icons: mine, groupOrder: ['sport', 'digits'] });
            await open();
            expect(groups().map(headingOf)).toEqual(['Sport', 'digits', 'letters']);
            expect(symbols()).toEqual(['🏀', '7', 'A', 'B']);
        });

        it('searches its own keys and its own group names', async () => {
            mountPicker({ icons: mine });
            await open();
            await type('beta');
            expect(symbols()).toEqual(['B']);
            await type('digits');
            expect(symbols()).toEqual(['7']);
        });

        it('leaves the built-in catalogue and order untouched when it is not given', async () => {
            mountPicker();
            await open();
            expect(symbols()).toEqual(ICONS.map((entry) => entry.symbol.trim()));
            expect(groups().map(headingOf)).toHaveLength(GROUP_ORDER.length);
        });

        it('gives a group named with a space a heading the group is still named by', async () => {
            mountPicker({ icons: [{ symbol: 'A', group: 'two words', keys: [] }] });
            await open();
            expect(groups().map(headingOf)).toEqual(['two words']);
            // `aria-labelledby` is a list of ids: every token has to name an element.
            const tokens = groups()[0]!.getAttribute('aria-labelledby')!.split(/\s+/);
            expect(tokens).toHaveLength(1);
            expect(document.getElementById(tokens[0]!)).not.toBeNull();
        });

        it('keeps a consumer group named current apart from the synthetic group', async () => {
            const logged = vi.spyOn(console, 'warn').mockImplementation(() => {});
            try {
                mountPicker({
                    modelValue: 'Z',
                    icons: [
                        { symbol: 'A', group: 'held', keys: [] },
                        { symbol: 'B', group: 'current', keys: [] },
                    ],
                });
                await open();
                expect(groups().map(headingOf)).toEqual(['Currently chosen', 'held', 'current']);
                const ids = groups().map((g) => g.getAttribute('aria-labelledby'));
                expect(new Set(ids).size).toBe(3);
                expect(logged).not.toHaveBeenCalled();
            } finally {
                logged.mockRestore();
            }
        });
    });

    describe("group ids and headings of the consumer's own", () => {
        it("keeps today's output without the new props", async () => {
            mountPicker();
            await open();
            expect(groups().map(headingOf)).toEqual([
                'Sport',
                'Events',
                'Places',
                'Office',
                'People',
                'Awards',
                'Culture',
                'Food',
                'Nature',
                'Symbols',
            ]);
            expect(symbols()).toEqual(ICONS.map((entry) => entry.symbol.trim()));
        });

        it('heads a group by groupNames', async () => {
            mountPicker({
                icons: [
                    { symbol: 'A', group: 'letters', keys: [] },
                    { symbol: '🏀', group: 'sport', keys: [] },
                ],
                groupNames: { letters: 'Letters', sport: 'Games' },
            });
            await open();
            expect(groups().map(headingOf)).toEqual(['Letters', 'Games']);
        });

        it('searches the groupNames heading', async () => {
            mountPicker({ groupNames: { food: 'Snacks on the bench' } });
            await open();
            await type('snacks');
            expect(symbols()).toEqual(inCatalogue('food').map((e) => e.symbol));
        });

        it('takes a remapped set', async () => {
            mountPicker({
                ...remapIconGroups({ places: 'locations', office: 'paperwork' }),
                groupNames: { locations: 'Locations', paperwork: 'Paperwork' },
            });
            await open();
            expect(groups().map(headingOf)).toEqual([
                'Sport',
                'Events',
                'Locations',
                'Paperwork',
                'People',
                'Awards',
                'Culture',
                'Food',
                'Nature',
                'Symbols',
            ]);
            await type('paperwork');
            expect(symbols()).toEqual(inCatalogue('office').map((e) => e.symbol));
        });

        it('does not fold digraphs by default', async () => {
            mountPicker({ searchNames: { '🚴': ['fahrräder'] } });
            await open();
            await type('fahrraeder');
            expect(symbols()).toEqual([]);
            await type('fahrrader');
            expect(symbols()).toEqual(['🚴']);
        });

        it('folds digraphs when foldDigraphs is set', async () => {
            mountPicker({ searchNames: { '🚴': ['fahrräder'] }, foldDigraphs: true });
            await open();
            await type('fahrraeder');
            expect(symbols()).toEqual(['🚴']);
            await type('fahrräder');
            expect(symbols()).toEqual(['🚴']);
        });
    });

    describe('the groups', () => {
        it('lists the symbols under their headings, in the catalogue order', async () => {
            mountPicker();
            await open();
            expect(groups().map(headingOf)).toEqual([
                'Sport',
                'Events',
                'Places',
                'Office',
                'People',
                'Awards',
                'Culture',
                'Food',
                'Nature',
                'Symbols',
            ]);
            expect(groups().length).toBe(GROUP_ORDER.length);
            groups().forEach((group, index) => {
                const members = [...group.querySelectorAll('[role="option"]')].map((o) =>
                    o.textContent?.trim(),
                );
                expect(members).toEqual(inCatalogue(GROUP_ORDER[index]!).map((e) => e.symbol));
            });
        });

        it('puts the chosen symbol in a group of its own at the top, and nowhere else', async () => {
            mountPicker({ modelValue: '🏀' });
            await open();
            expect(headingOf(groups()[0]!)).toBe('Currently chosen');
            expect(
                [...groups()[0]!.querySelectorAll('[role="option"]')].map((o) => o.textContent),
            ).toEqual(['🏀']);
            expect(symbols().filter((s) => s === '🏀')).toHaveLength(1);
            expect(option('🏀').getAttribute('aria-selected')).toBe('true');
            expect(
                options().filter((o) => o.getAttribute('aria-selected') === 'true'),
            ).toHaveLength(1);
        });

        it('shows a symbol the catalogue does not hold as chosen, and can clear it', async () => {
            const wrapper = mountPicker({ modelValue: '🦄' });
            expect(wrapper.get('[data-slot="input"]').text()).toContain('🦄');
            await open();
            expect(headingOf(groups()[0]!)).toBe('Currently chosen');
            expect(option('🦄').getAttribute('aria-selected')).toBe('true');
            expect(options()).toHaveLength(ICONS.length + 1);

            noneButton().click();
            await flushPromises();
            expect(wrapper.emittedValues).toEqual(['']);
            expect(panel()).toBeNull();
        });

        it('clears a stored value that is only blank, though the field shows it as empty', async () => {
            const wrapper = mountPicker({ modelValue: ' ' });
            expect(wrapper.get('[data-slot="input"]').text()).toBe('No symbol');
            await open();
            noneButton().click();
            await flushPromises();
            expect(wrapper.emittedValues).toEqual(['']);
        });

        it('keeps a press on a symbol off the focus, so the search field holds it', async () => {
            mountPicker();
            await open();
            await settle();
            const press = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
            option('⚽').dispatchEvent(press);
            expect(press.defaultPrevented).toBe(true);
        });

        it('marks nothing selected when nothing is chosen', async () => {
            mountPicker({ modelValue: '' });
            await open();
            expect(
                options().filter((o) => o.getAttribute('aria-selected') === 'true'),
            ).toHaveLength(0);
            expect(options()).toHaveLength(ICONS.length);
        });

        it('spaces the groups on the group, not on a heading that is always first', async () => {
            mountPicker();
            await open();
            expect(groups()[0]!.classList.contains('first:mt-0')).toBe(true);
            expect(groups()[1]!.classList.contains('mt-3')).toBe(true);
            const heading = document.getElementById(groups()[1]!.getAttribute('aria-labelledby')!)!;
            expect(heading.className).not.toMatch(/first:mt|\bmt-3\b/);
        });

        it('gives a chosen cell the ink of its own ground', async () => {
            mountPicker({ modelValue: '⚽' });
            await open();
            const cell = option('⚽');
            expect(cell.classList.contains('aria-selected:bg-primary')).toBe(true);
            expect(cell.classList.contains('aria-selected:text-primary-foreground')).toBe(true);
        });

        it('lays each group out six to a row', async () => {
            mountPicker();
            await open();
            const grid = groups()[0]!.querySelector('[role="presentation"]:not(p)')!;
            expect(grid.classList.contains('grid-cols-[repeat(6,2.75rem)]')).toBe(true);
            expect(option('⚽').classList.contains('size-11')).toBe(true);
        });
    });

    describe('the search', () => {
        it('filters as it is typed, and keeps focus in the field', async () => {
            mountPicker();
            await open();
            await type('soccer');
            expect(symbols()).toContain('⚽');
            expect(options().length).toBeLessThan(ICONS.length);
            expect(groups().every((g) => g.querySelector('[role="option"]'))).toBe(true);
            expect(document.activeElement).toBe(search());
        });

        it('matches the group names the labels carry, in whatever language they are set', async () => {
            mountPicker({ labels: { iconPickerGroupNature: 'Landschaft' } });
            await open();
            await type('landschaft');
            expect(symbols()).toEqual(inCatalogue('nature').map((e) => e.symbol));
        });

        it('finds a symbol by a term the consumer supplies, and still by its English key', async () => {
            mountPicker({ searchNames: { '⚽': ['Fußball'] } });
            await open();
            await type('fussball');
            expect(symbols()).toEqual(['⚽']);
            await type('basketball');
            expect(symbols()).toContain('🏀');
            await type('soccer');
            expect(symbols()).toContain('⚽');
        });

        it('finds nothing for a foreign term when no names are supplied', async () => {
            mountPicker();
            await open();
            await type('fussball');
            expect(options()).toHaveLength(0);
        });

        it('says so when nothing matches, and picks nothing on Enter', async () => {
            const wrapper = mountPicker();
            await open();
            await type('zzzz');
            expect(options()).toHaveLength(0);
            expect(panel()?.textContent).toContain('No matches');
            await key(search(), 'Enter');
            expect(wrapper.emittedValues).toEqual([]);
        });

        it('starts every opening with an empty query', async () => {
            mountPicker();
            await open();
            await type('soccer');
            await key(search(), 'Escape');
            await flushPromises();
            expect(panel()).toBeNull();
            await open();
            expect(search().value).toBe('');
            expect(options()).toHaveLength(ICONS.length);
        });
    });

    describe('the keyboard', () => {
        it('announces the active symbol instead of focusing it', async () => {
            mountPicker();
            await open();
            expect(search().getAttribute('aria-activedescendant')).toBe(options()[0]!.id);
            expect(activeOption()).toBe(options()[0]);

            await key(search(), 'ArrowRight');
            expect(activeOption()).toBe(options()[1]);
            expect(document.activeElement).toBe(search());
            await key(search(), 'ArrowLeft');
            expect(activeOption()).toBe(options()[0]);
        });

        it('leaves Left and Right to the caret while it has somewhere to go', async () => {
            mountPicker();
            await open();
            await type('soccer');
            await settle();
            const move = (name: string, init: KeyboardEventInit = {}) => {
                const event = new KeyboardEvent('keydown', {
                    key: name,
                    bubbles: true,
                    cancelable: true,
                    ...init,
                });
                search().dispatchEvent(event);
                return event.defaultPrevented;
            };
            const before = search().getAttribute('aria-activedescendant');

            // The caret is mid-text: both keys belong to the field.
            search().setSelectionRange(3, 3);
            expect(move('ArrowLeft')).toBe(false);
            expect(move('ArrowRight')).toBe(false);
            // Left at the end, Right at the start: the caret can still move, so the field keeps them.
            search().setSelectionRange(6, 6);
            expect(move('ArrowLeft')).toBe(false);
            search().setSelectionRange(0, 0);
            expect(move('ArrowRight')).toBe(false);
            // A selection is not a caret at an end, whatever its bounds.
            search().setSelectionRange(0, 6);
            expect(move('ArrowRight')).toBe(false);
            // A chord is the field's, even at an end.
            search().setSelectionRange(6, 6);
            expect(move('ArrowRight', { shiftKey: true })).toBe(false);
            await flushPromises();
            expect(search().getAttribute('aria-activedescendant')).toBe(before);
        });

        it('still walks the grid from the end the caret has reached, and Up and Down from anywhere', async () => {
            mountPicker();
            await open();
            await type('ball');
            await settle();
            const press = (name: string) => {
                const event = new KeyboardEvent('keydown', {
                    key: name,
                    bubbles: true,
                    cancelable: true,
                });
                search().dispatchEvent(event);
                return event.defaultPrevented;
            };
            expect(options().length).toBeGreaterThan(8);
            search().setSelectionRange(4, 4);
            expect(press('ArrowRight')).toBe(true);
            await flushPromises();
            expect(activeOption()).toBe(options()[1]);
            search().setSelectionRange(0, 0);
            expect(press('ArrowLeft')).toBe(true);
            await flushPromises();
            expect(activeOption()).toBe(options()[0]);
            search().setSelectionRange(2, 2);
            expect(press('ArrowDown')).toBe(true);
            await flushPromises();
            expect(activeOption()).toBe(options()[6]);
        });

        it('moves a row with the vertical arrows, six symbols down inside a group', async () => {
            mountPicker();
            await open();
            await key(search(), 'ArrowDown');
            expect(activeOption()).toBe(options()[6]);
            await key(search(), 'ArrowUp');
            expect(activeOption()).toBe(options()[0]);
        });

        it('stops at both ends of the list', async () => {
            mountPicker();
            await open();
            await key(search(), 'ArrowLeft');
            expect(activeOption()).toBe(options()[0]);
            for (let i = 0; i < ICONS.length / 6 + 2; i += 1) {
                await key(search(), 'ArrowDown');
            }
            for (let i = 0; i < 6; i += 1) {
                await key(search(), 'ArrowRight');
            }
            expect(activeOption()).toBe(options().at(-1));
        });

        it('starts on the chosen symbol, and marks the active one for the eye', async () => {
            mountPicker({ modelValue: '🏀' });
            await open();
            expect(activeOption()).toBe(option('🏀'));
            expect(option('🏀').hasAttribute('data-active')).toBe(true);
            expect(options().filter((o) => o.hasAttribute('data-active'))).toHaveLength(1);
        });

        it('picks the active symbol on Enter and closes', async () => {
            const wrapper = mountPicker();
            await open();
            await key(search(), 'ArrowRight');
            await key(search(), 'Enter');
            expect(wrapper.emittedValues).toEqual([ICONS[1]!.symbol]);
            expect(panel()).toBeNull();
        });

        it('lands on the first match after typing, and Enter picks it', async () => {
            const wrapper = mountPicker();
            await open();
            await key(search(), 'ArrowRight');
            await type('soccer');
            expect(activeOption()).toBe(options()[0]);
            await key(search(), 'Enter');
            expect(wrapper.emittedValues).toEqual(['⚽']);
        });

        it('holds exactly two tab stops: the field and the empty entry', async () => {
            mountPicker({ modelValue: '🏀' });
            await open();
            const stops = [
                ...document.querySelectorAll<HTMLElement>(
                    '[data-slot="popover-panel"] :is(a[href], button, input, select, textarea, [tabindex])',
                ),
            ].filter((el) => el.getAttribute('tabindex') !== '-1' && !el.hasAttribute('disabled'));
            expect(stops).toEqual([search(), noneButton()]);
        });
    });

    describe('choosing', () => {
        it('picks a symbol on a click, and closes', async () => {
            const wrapper = mountPicker();
            await open();
            option('🎾').click();
            await flushPromises();
            expect(wrapper.emittedValues).toEqual(['🎾']);
            expect(panel()).toBeNull();
        });

        it('emits nothing for the symbol it already has', async () => {
            const wrapper = mountPicker({ modelValue: '🏀' });
            await open();
            option('🏀').click();
            await flushPromises();
            expect(wrapper.emittedValues).toEqual([]);
            expect(panel()).toBeNull();
        });

        it('says no symbol, and clears the value', async () => {
            const wrapper = mountPicker({ modelValue: '🏀' });
            await open();
            expect(noneButton().getAttribute('aria-pressed')).toBe('false');
            noneButton().click();
            await flushPromises();
            expect(wrapper.emittedValues).toEqual(['']);
            expect(panel()).toBeNull();
            expect(wrapper.get('[data-slot="input"]').text()).toBe('No symbol');
        });

        it('emits nothing for no symbol when none is held, and marks the entry pressed', async () => {
            const wrapper = mountPicker({ modelValue: '' });
            await open();
            expect(noneButton().getAttribute('aria-pressed')).toBe('true');
            noneButton().click();
            await flushPromises();
            expect(wrapper.emittedValues).toEqual([]);
        });
    });
});

describe('IconPicker types', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it("takes no type, which it writes over a consumer's", () => {
        const props: Partial<InstanceType<typeof IconPicker>['$props']> = {
            // @ts-expect-error — the trigger writes its own `type`, `button`
            type: 'submit',
        };
        expect(props).toBeTruthy();
    });
});

describe('IconPicker link keys', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it('takes no link keys, which do nothing on the button its attributes land on', () => {
        const written: Partial<InstanceType<typeof IconPicker>['$props']>[] = [
            // @ts-expect-error — the attributes land on a button in every branch, never on a link
            { href: '/parts' },
            // @ts-expect-error — the attributes land on a button in every branch, never on a link
            { target: '_blank' },
        ];
        expect(written).toHaveLength(2);
    });
});

describe('IconPicker spoken names', () => {
    const mine = [
        { symbol: '🔧', group: 'bench', keys: ['spanner'], name: 'Wheel truing' },
        { symbol: '🚲', group: 'bench', keys: ['cycle'] },
    ];

    it('names a named option by its name and keeps the symbol as its text', async () => {
        mountPicker({ icons: mine });
        await open();
        const named = option('🔧');
        expect(named.getAttribute('aria-label')).toBe('Wheel truing');
        expect(named.textContent?.trim()).toBe('🔧');
    });

    it('leaves an unnamed option named by its text', async () => {
        mountPicker({ icons: mine });
        await open();
        expect(option('🚲').hasAttribute('aria-label')).toBe(false);
    });

    it('names the chosen symbol on the trigger with its name, the symbol hidden', () => {
        mountPicker({ icons: mine, modelValue: '🔧' });
        const ids = trigger().getAttribute('aria-describedby')!.split(' ');
        const value = document.getElementById(ids[0]!)!;
        expect(value.querySelector('[aria-hidden="true"]')?.textContent).toBe('🔧');
        expect(value.querySelector('.sr-only')?.textContent).toBe('Wheel truing');
    });

    it('shows an unnamed chosen symbol as before', () => {
        mountPicker({ icons: mine, modelValue: '🚲' });
        const ids = trigger().getAttribute('aria-describedby')!.split(' ');
        const value = document.getElementById(ids[0]!)!;
        expect(value.textContent?.trim()).toBe('🚲');
        expect(value.querySelector('.sr-only')).toBeNull();
    });

    it('finds a symbol by its name', async () => {
        mountPicker({ icons: mine });
        await open();
        await type('truing');
        expect(symbols()).toEqual(['🔧']);
    });
});

/**
 * Issue 187: the picker inside a container of the application's own that closes on a `document`
 * keydown and skips a cancelled key. Opening moves the focus into the search field, and the first
 * Escape there closes the panel alone, typed text or none (`PopoverPanel`'s claim, issue 178).
 */
describe('IconPicker over a container that closes on a document Escape', () => {
    let containerClosed = 0;
    const container = (event: KeyboardEvent) => {
        if (event.key === 'Escape' && !event.defaultPrevented) containerClosed += 1;
    };
    afterEach(() => {
        document.removeEventListener('keydown', container);
        window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape' }));
    });

    it.each([
        ['an empty search', ''],
        ['a typed search', 'bike'],
    ])('closes only the panel from %s, with the focus back on the trigger', async (_, text) => {
        containerClosed = 0;
        document.addEventListener('keydown', container);
        mountPicker();
        await open();
        await new Promise((resolve) => setTimeout(resolve, 20));
        expect(document.activeElement).toBe(search());
        if (text) {
            search().value = text;
            search().dispatchEvent(new Event('input', { bubbles: true }));
            await flushPromises();
        }

        const event = new KeyboardEvent('keydown', {
            key: 'Escape',
            bubbles: true,
            cancelable: true,
        });
        search().dispatchEvent(event);
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 20));

        expect(event.defaultPrevented).toBe(true);
        expect(containerClosed).toBe(0);
        expect(panel()).toBeNull();
        expect(document.activeElement).toBe(trigger());
    });
});

describe('IconPicker with allowCustom', () => {
    const useOption = () => options().find((o) => o.getAttribute('aria-label')?.startsWith('Use '));

    it('offers a typed emoji the set does not hold, first, and picks it on Enter', async () => {
        const wrapper = mountPicker({ allowCustom: true });
        await open();
        await type('🦄');
        expect(symbols()).toEqual(['🦄']);
        expect(option('🦄').getAttribute('aria-label')).toBe('Use 🦄');
        expect(groups()[0]!.querySelector('p')?.textContent?.trim()).toBe('Use 🦄');
        expect(activeOption()).toBe(option('🦄'));
        expect(panel()?.textContent).not.toContain('No matches');
        await key(search(), 'Enter');
        expect(wrapper.emittedValues).toEqual(['🦄']);
        expect(panel()).toBeNull();
    });

    it('picks it on a click, and the trigger then shows it as its text', async () => {
        const wrapper = mountPicker({ allowCustom: true });
        await open();
        await type(' 🧑‍🔧 ');
        option('🧑‍🔧').click();
        await flushPromises();
        expect(wrapper.emittedValues).toEqual(['🧑‍🔧']);
        const value = document.getElementById(
            trigger().getAttribute('aria-describedby')!.split(' ')[0]!,
        )!;
        expect(value.textContent?.trim()).toBe('🧑‍🔧');
        expect(value.querySelector('.sr-only')).toBeNull();
        await open();
        expect(headingOf(groups()[0]!)).toBe('Currently chosen');
        expect(symbols()[0]).toBe('🧑‍🔧');
    });

    it.each([
        ['a flag', '🇳🇱'],
        ['a keycap', '1️⃣'],
        ['a skin tone', '👍🏽'],
    ])('offers %s', async (_, symbol) => {
        mountPicker({ allowCustom: true });
        await open();
        await type(symbol);
        expect(symbols()).toEqual([symbol]);
    });

    it.each([
        ['a letter', 'q'],
        ['a digit', '7'],
        ['two emoji', '🦄🦄'],
    ])('offers nothing for %s', async (_, text) => {
        mountPicker({ allowCustom: true });
        await open();
        await type(text);
        expect(useOption()).toBeUndefined();
    });

    it('offers nothing without allowCustom', async () => {
        const wrapper = mountPicker();
        await open();
        await type('🦄');
        expect(options()).toHaveLength(0);
        expect(panel()?.textContent).toContain('No matches');
        await key(search(), 'Enter');
        expect(wrapper.emittedValues).toEqual([]);
    });

    it('shows an emoji the catalogue holds once, in its group, in its spelling', async () => {
        const wrapper = mountPicker({ allowCustom: true });
        await open();
        // Typed without the variation selector the catalogue spells it with.
        await type('🏋');
        expect(symbols()).toEqual(['🏋️']);
        expect(useOption()).toBeUndefined();
        expect(headingOf(groups()[0]!)).toBe('Sport');
        await key(search(), 'Enter');
        expect(wrapper.emittedValues).toEqual(['🏋️']);
    });

    it('takes its wording from the labels', async () => {
        mountPicker({ allowCustom: true, labels: { iconPickerUse: '{symbol} verwenden' } });
        await open();
        await type('🦄');
        expect(option('🦄').getAttribute('aria-label')).toBe('🦄 verwenden');
    });

    it('names the offered group by nothing, so its words are said once', async () => {
        mountPicker({ allowCustom: true });
        await open();
        await type('🦄');
        const group = groups()[0]!;
        expect(group.hasAttribute('aria-labelledby')).toBe(false);
        expect(group.textContent).toContain('Use 🦄');
        expect(option('🦄').getAttribute('aria-label')).toBe('Use 🦄');
    });

    it('offers nothing where the runtime has no Intl.Segmenter', async () => {
        const held = Intl.Segmenter;
        (Intl as { Segmenter?: unknown }).Segmenter = undefined;
        try {
            mountPicker({ allowCustom: true });
            await open();
            await type('🦄');
            expect(options()).toHaveLength(0);
            expect(groups()).toHaveLength(0);
        } finally {
            (Intl as { Segmenter?: unknown }).Segmenter = held;
        }
    });

    it('chooses a symbol of its own, shows it on reopening, and No symbol clears it', async () => {
        const wrapper = mountPicker({ allowCustom: true });
        await open();
        await type('🦄');
        await key(search(), 'Enter');
        await open();
        expect(headingOf(groups()[0]!)).toBe('Currently chosen');
        expect(option('🦄').getAttribute('aria-selected')).toBe('true');
        noneButton().click();
        await flushPromises();
        expect(wrapper.emittedValues).toEqual(['🦄', '']);
    });

    it('marks the stored symbol chosen when it is typed, and Enter emits nothing', async () => {
        const wrapper = mountPicker({ allowCustom: true, modelValue: '🦄' });
        await open();
        await type('🦄');
        expect(option('🦄').getAttribute('aria-selected')).toBe('true');
        await key(search(), 'Enter');
        expect(wrapper.emittedValues).toEqual([]);
    });

    it('marks a stored text form chosen under its emoji form', async () => {
        mountPicker({ allowCustom: true, modelValue: '\u2764', icons: [] });
        await open();
        await type('\u2764');
        expect(symbols()).toEqual(['\u2764\uFE0F']);
        expect(option('\u2764\uFE0F').getAttribute('aria-selected')).toBe('true');
    });

    it("shows a consumer set's own cell for an emoji it holds", async () => {
        const wrapper = mountPicker({
            allowCustom: true,
            icons: [{ symbol: '🚲', group: 'bench', keys: ['cycle'] }],
            groupNames: { bench: 'Bench' },
        });
        await open();
        await type('🚲');
        expect(symbols()).toEqual(['🚲']);
        expect(headingOf(groups()[0]!)).toBe('Bench');
        await key(search(), 'Enter');
        expect(wrapper.emittedValues).toEqual(['🚲']);
    });
});

describe('IconPicker, the required marker', () => {
    // Fails if: a field that draws its own label marks it differently from a `FormField` beside it.
    it("draws the FormField's own required marker", () => {
        const MARKER = '[data-slot="form-field-required"]';
        const own = mount(IconPicker, {
            props: { modelValue: '', label: 'Symbol', required: true },
        });
        const field = mount(barrel.FormField, {
            props: { label: 'Symbol', required: true },
            slots: { default: '<input />' },
        });
        expect(own.get(`label ${MARKER}`).element.outerHTML).toBe(
            field.get(MARKER).element.outerHTML,
        );
        own.unmount();
        field.unmount();
    });
});

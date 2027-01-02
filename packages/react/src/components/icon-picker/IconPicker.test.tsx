import { useState } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GROUP_ORDER, ICONS, remapIconGroups } from '@noix-dev/brix-core';
import { UiLabelsProvider } from '../../labels';
import { installDomShims } from '../../test/dom';
import * as barrel from '../../index';
import { Dialog, IconPicker } from '../../index';
import type { ComponentProps } from 'react';

installDomShims();

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    document.body.removeAttribute('style');
    vi.restoreAllMocks();
});

type PickerProps = ComponentProps<typeof IconPicker>;

/**
 * The picker with its model wired back, the way a parent holds it, and every value it reports
 * collected. `held` is false for the case that leaves the prop where it was.
 */
function Held({
    emitted,
    held = true,
    value: first = '',
    ...props
}: PickerProps & { emitted: unknown[]; held?: boolean }) {
    const [value, setValue] = useState(first);
    return (
        <IconPicker
            {...props}
            value={value}
            onValueChange={(next) => {
                emitted.push(next);
                if (held) setValue(next);
            }}
        />
    );
}

function mountPicker(props: PickerProps & { held?: boolean } = {}) {
    const emitted: unknown[] = [];
    const view = render(<Held emitted={emitted} {...props} />);
    return { ...view, emitted };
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
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

async function open() {
    fireEvent.click(trigger());
    await settle();
}

/** A key press; returns false when something called `preventDefault()` on it. */
const key = (el: Element, name: string, init: KeyboardEventInit = {}) =>
    fireEvent.keyDown(el, { key: name, ...init });

function type(value: string) {
    fireEvent.change(search(), { target: { value } });
}

const inCatalogue = (group: string) => ICONS.filter((entry) => entry.group === group);

describe('IconPicker', () => {
    describe('the field', () => {
        it('shows the chosen symbol', () => {
            const { container } = mountPicker({ value: '🏀' });
            expect(container.querySelector('[data-slot="input"]')!.textContent).toContain('🏀');
            expect(container.textContent).not.toContain('No symbol');
        });

        it('says no symbol when empty', () => {
            const { container } = mountPicker({ value: '' });
            expect(container.querySelector('[data-slot="input"]')!.textContent).toBe('No symbol');
        });

        it('describes the trigger by what it shows, with the hint and the error', () => {
            const { container } = mountPicker({ value: '🏀', hint: 'Pick one', error: 'Bad' });
            const ids = trigger().getAttribute('aria-describedby')!.split(' ');
            const described = ids.map((id) => document.getElementById(id)?.textContent?.trim());
            expect(described).toEqual(['🏀', 'Pick one', 'Bad']);
            expect(trigger().getAttribute('aria-invalid')).toBe('true');
            expect(container.querySelector('[role="alert"]')?.textContent).toBe('Bad');
        });

        it("keeps a consumer's aria-describedby in front of its own ids", () => {
            mountPicker({ value: '🏀', 'aria-describedby': 'mine' });
            const ids = trigger().getAttribute('aria-describedby')!.split(' ');
            expect(ids[0]).toBe('mine');
            expect(document.getElementById(ids[1]!)?.textContent?.trim()).toBe('🏀');
        });

        it('points its label at the trigger, with an id of its own or one it was given', () => {
            const { container } = mountPicker({ label: 'Category symbol' });
            expect(trigger().id).not.toBe('');
            expect(container.querySelector('label')!.getAttribute('for')).toBe(trigger().id);

            cleanup();
            const given = mountPicker({ label: 'Category symbol', id: 'cat' });
            expect(trigger().id).toBe('cat');
            expect(given.container.querySelector('label')!.getAttribute('for')).toBe('cat');
        });

        it('keeps its label and trigger together when the id is rebound after mount', () => {
            const { container, rerender } = render(
                <IconPicker value="" label="Category symbol" id="cat-a" />,
            );
            expect(trigger().id).toBe('cat-a');
            rerender(<IconPicker value="" label="Category symbol" id="cat-b" />);
            expect(trigger().id).toBe('cat-b');
            expect(container.querySelector('label')!.getAttribute('for')).toBe('cat-b');
        });

        it('marks a required field with a star the reader skips', () => {
            const { container } = mountPicker({ label: 'Symbol', required: true });
            const star = container.querySelector('label span')!;
            expect(star.textContent).toBe('*');
            expect(star.getAttribute('aria-hidden')).toBe('true');
        });

        // Fails if: a field that draws its own label marks it differently from a `FormField` beside it.
        it("draws the FormField's own required marker", () => {
            const { container } = mountPicker({ label: 'Symbol', required: true });
            const own = container.querySelector('label [data-slot="form-field-required"]')!;
            const field = render(
                <barrel.FormField label="Symbol" required>
                    {() => <input />}
                </barrel.FormField>,
            );
            const theirs = field.container.querySelector('[data-slot="form-field-required"]')!;
            expect(own.outerHTML).toBe(theirs.outerHTML);
        });
    });

    describe('what the page reaches it by', () => {
        it('is exported from the root barrel, because it carries no optional peer', () => {
            expect(barrel.IconPicker).toBe(IconPicker);
        });

        it('carries the form-field, label and input slots the page density settings address', () => {
            const { container } = mountPicker({ label: 'Symbol' });
            expect(container.firstElementChild?.getAttribute('data-slot')).toBe('form-field');
            expect(container.querySelector('label')?.getAttribute('data-slot')).toBe('label');
            expect(container.querySelector('[data-slot="input"] button')).not.toBeNull();
        });

        it('puts className and style on the outer element and every other attribute on the trigger', () => {
            const { container } = mountPicker({
                className: 'w-64',
                style: { opacity: 0.9 },
                name: 'badge',
                'data-testid': 'field',
                'aria-label': 'ignored',
            } as PickerProps);
            const outer = container.firstElementChild as HTMLElement;
            expect(outer.className).toContain('w-64');
            expect(outer.style.opacity).toBe('0.9');
            expect(trigger().getAttribute('name')).toBe('badge');
            expect(trigger().getAttribute('data-testid')).toBe('field');
            expect(trigger().className).not.toContain('w-64');
            expect(outer.getAttribute('data-testid')).toBeNull();
        });

        it("lets a consumer's className win over the outer element's own gap", () => {
            const { container } = mountPicker({ className: 'gap-4' });
            const outer = container.firstElementChild as HTMLElement;
            expect(outer.className).toContain('gap-4');
            expect(outer.className).not.toContain('gap-1.5');
        });

        it('does not let a consumer data-slot replace the ones it draws', () => {
            const { container } = mountPicker({
                // @ts-expect-error a data attribute is not in the prop type
                'data-slot': 'mine',
            });
            expect(container.firstElementChild?.getAttribute('data-slot')).toBe('form-field');
            expect(container.querySelector('[data-slot="input"]')).not.toBeNull();
            // Like any fallthrough attribute it lands on the trigger, which draws no slot of its own.
            expect(trigger().getAttribute('data-slot')).toBe('mine');
        });

        it('keeps what it writes on the trigger when a consumer passes it as undefined', () => {
            mountPicker({
                type: undefined,
                'aria-label': undefined,
                'aria-describedby': undefined,
                'aria-required': undefined,
                id: undefined,
            } as PickerProps);
            expect(trigger().getAttribute('type')).toBe('button');
            expect(trigger().getAttribute('aria-label')).toBe('Choose a symbol');
            expect(trigger().id).not.toBe('');
            expect(
                document.getElementById(trigger().getAttribute('aria-describedby')!),
            ).not.toBeNull();
        });

        it('does not let a consumer aria-label, type or aria-required replace what it writes', () => {
            mountPicker({
                label: 'Symbol',
                required: true,
                'aria-label': 'Mine',
                type: 'submit',
                'aria-required': false,
            } as PickerProps);
            expect(trigger().getAttribute('aria-label')).toBe('Choose a symbol, Symbol');
            expect(trigger().getAttribute('type')).toBe('button');
            expect(trigger().getAttribute('aria-required')).toBe('true');
        });

        it('keeps a consumer aria-expanded, aria-controls and data-state off the trigger', async () => {
            mountPicker({
                'aria-expanded': true,
                'aria-controls': 'mine',
                'data-state': 'open',
            } as PickerProps);
            expect(trigger().getAttribute('aria-expanded')).toBe('false');
            expect(trigger().hasAttribute('aria-controls')).toBe(false);
            expect(trigger().getAttribute('data-state')).toBe('closed');
            await open();
            expect(trigger().getAttribute('aria-expanded')).toBe('true');
            expect(trigger().getAttribute('aria-controls')).toBe(panel()?.id);
            expect(trigger().getAttribute('data-state')).toBe('open');
        });

        it('runs a consumer onClick on the trigger beside its own opening', async () => {
            const onClick = vi.fn();
            mountPicker({ onClick });
            await open();
            expect(onClick).toHaveBeenCalledTimes(1);
            expect(panel()).not.toBeNull();
        });

        it('hands the trigger to a ref', () => {
            const ref = { current: null as HTMLButtonElement | null };
            mountPicker({ ref });
            expect(ref.current).toBe(trigger());
        });
    });

    describe('the trigger and the panel', () => {
        it('lets every glyph be replaced through its prop, leaving no drawn one behind', async () => {
            const { container } = render(
                <IconPicker
                    value=""
                    chevronIcon={<b data-testid="chevron">v</b>}
                    searchIcon={<b data-testid="search">s</b>}
                    clearIcon={<b data-testid="clear">x</b>}
                />,
            );
            expect(container.querySelector('[data-testid="chevron"]')).not.toBeNull();
            expect(trigger().querySelector('svg')).toBeNull();
            await open();
            expect(panel()!.querySelector('[data-testid="search"]')).not.toBeNull();
            expect(panel()!.querySelector('[data-testid="clear"]')).not.toBeNull();
            expect(panel()!.querySelector('svg')).toBeNull();
        });

        it('draws its own glyphs where a glyph prop draws nothing', async () => {
            mountPicker({
                chevronIcon: null,
                searchIcon: false,
                clearIcon: '  ',
            } as Partial<PickerProps>);
            expect(trigger().querySelector('svg')).not.toBeNull();
            await open();
            expect(search().parentElement!.querySelector('svg')).not.toBeNull();
            expect(noneButton().querySelector('svg')).not.toBeNull();
        });

        it('announces a required field on the trigger, which is a button and has no native required', () => {
            mountPicker({ label: 'Symbol', required: true });
            expect(trigger().getAttribute('aria-required')).toBe('true');
            cleanup();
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

        it('draws the search field and the empty entry with the inset ring of a control in a panel', async () => {
            mountPicker();
            await open();
            const box = search().parentElement!;
            expect(box.classList.contains('focus-within:ring-2')).toBe(true);
            expect(box.classList.contains('focus-within:ring-inset')).toBe(true);
            expect(box.classList.contains('focus-within:ring-ring')).toBe(true);
            expect(noneButton().classList.contains('focus-visible:ring-2')).toBe(true);
            expect(noneButton().classList.contains('focus-visible:ring-inset')).toBe(true);
            expect(noneButton().classList.contains('focus-visible:ring-ring')).toBe(true);
        });

        it('draws the active cell ring ungated, as the colour picker does', async () => {
            mountPicker();
            await open();
            const classes = options()[0]!.className;
            expect(classes).toContain('data-active:ring-foreground');
            expect(classes).toContain('data-active:ring-inset');
            expect(classes).not.toContain('focus-visible');
        });

        it('draws the field box faded when disabled, and the panel on the popover layer', async () => {
            const { container } = mountPicker({ disabled: true });
            const box = container.querySelector<HTMLElement>('[data-slot="input"]')!;
            expect(box.className).toContain('opacity-50');
            expect(box.className).toContain('cursor-not-allowed');
            cleanup();
            mountPicker();
            await open();
            expect(panel()!.classList.contains('z-50')).toBe(true);
            expect(panel()!.firstElementChild!.className).toContain('w-[296px]');
        });

        it('names the trigger for the action, and that name is the panel’s name', async () => {
            mountPicker();
            expect(trigger().getAttribute('aria-label')).toBe('Choose a symbol');
            await open();
            expect(panel()?.getAttribute('role')).toBe('dialog');
            expect(panel()?.getAttribute('aria-labelledby')).toBe(trigger().id);
        });

        it('names the trigger, and so the panel, after its field as well as the action', async () => {
            mountPicker({ label: 'Category symbol' });
            mountPicker({ label: 'Group symbol' });
            const [first, second] = [
                ...document.querySelectorAll<HTMLButtonElement>('button[aria-expanded]'),
            ];
            expect(first!.getAttribute('aria-label')).toBe('Choose a symbol, Category symbol');
            expect(second!.getAttribute('aria-label')).toBe('Choose a symbol, Group symbol');
            expect(first!.id).not.toBe(second!.id);

            fireEvent.click(first!);
            await settle();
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
                value: '🏀',
                labels: {
                    iconPickerChoose: undefined,
                    iconPickerNone: undefined,
                    iconPickerSearch: undefined,
                    iconPickerCurrent: undefined,
                    iconPickerGroupSport: undefined,
                    noMatches: undefined,
                },
            });
            expect(trigger().getAttribute('aria-label')).toBe('Choose a symbol');
            await open();
            expect(noneButton().textContent?.trim()).toBe('No symbol');
            expect(search().getAttribute('aria-label')).toBe('Search symbols');
            expect(headingOf(groups()[0]!)).toBe('Currently chosen');
            expect(headingOf(groups()[1]!)).toBe('Sport');
            type('zzzz');
            expect(panel()!.textContent).toContain('No matches');
        });

        it('lets `labels` replace the wording member by member', async () => {
            mountPicker({
                labels: {
                    iconPickerNone: 'Nothing',
                    iconPickerGroupFood: 'Snacks',
                    noMatches: 'Nada',
                },
            });
            await open();
            expect(trigger().getAttribute('aria-label')).toBe('Choose a symbol');
            expect(noneButton().textContent?.trim()).toBe('Nothing');
            expect(groups().map(headingOf)).toContain('Snacks');
            expect(groups().map(headingOf)).toContain('Sport');
            type('zzzz');
            expect(panel()!.textContent).toContain('Nada');
        });

        it('takes its wording from a provider above it', async () => {
            render(
                <UiLabelsProvider
                    labels={{ iconPickerChoose: 'Symbol wählen', iconPickerGroupFood: 'Essen' }}
                >
                    <IconPicker value="" />
                </UiLabelsProvider>,
            );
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
            type('football');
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
            type('beta');
            expect(symbols()).toEqual(['B']);
            type('digits');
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

        it('keeps consumer groups named held and current apart from the synthetic group', async () => {
            const logged = vi.spyOn(console, 'error').mockImplementation(() => {});
            try {
                mountPicker({
                    value: 'Z',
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
            type('snacks');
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
            type('paperwork');
            expect(symbols()).toEqual(inCatalogue('office').map((e) => e.symbol));
        });

        it('does not fold digraphs by default', async () => {
            mountPicker({ searchNames: { '🚴': ['fahrräder'] } });
            await open();
            type('fahrraeder');
            expect(symbols()).toEqual([]);
            type('fahrrader');
            expect(symbols()).toEqual(['🚴']);
        });

        it('folds digraphs when foldDigraphs is set', async () => {
            mountPicker({ searchNames: { '🚴': ['fahrräder'] }, foldDigraphs: true });
            await open();
            type('fahrraeder');
            expect(symbols()).toEqual(['🚴']);
            type('fahrräder');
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
            mountPicker({ value: '🏀' });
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

        it('names every group by a heading that is text, and presentational', async () => {
            mountPicker({ value: '🏀' });
            await open();
            for (const group of groups()) {
                const heading = document.getElementById(group.getAttribute('aria-labelledby')!);
                expect(heading?.getAttribute('role')).toBe('presentation');
                expect(heading?.textContent?.trim()).not.toBe('');
            }
        });

        it('clears a stored value that is only blank, though the field shows it as empty', async () => {
            const { container, emitted } = mountPicker({ value: ' ' });
            expect(container.querySelector('[data-slot="input"]')!.textContent).toBe('No symbol');
            await open();
            noneButton().click();
            await settle();
            expect(emitted).toEqual(['']);
        });

        it('keeps a press on a symbol off the focus, so the search field holds it', async () => {
            mountPicker();
            await open();
            const notCancelled = fireEvent.mouseDown(option('⚽'));
            expect(notCancelled).toBe(false);
        });

        it('marks nothing selected when nothing is chosen', async () => {
            mountPicker({ value: '' });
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
            mountPicker({ value: '⚽' });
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

    // Review Focus 1: a value the parent sets that the symbol set does not hold.
    describe('a value the field cannot hold', () => {
        it('shows a symbol the catalogue does not hold as chosen, and can clear it', async () => {
            const { container, emitted } = mountPicker({ value: '🦄' });
            expect(container.querySelector('[data-slot="input"]')!.textContent).toContain('🦄');
            await open();
            expect(headingOf(groups()[0]!)).toBe('Currently chosen');
            expect(option('🦄').getAttribute('aria-selected')).toBe('true');
            expect(options()).toHaveLength(ICONS.length + 1);
            expect(emitted).toEqual([]);

            noneButton().click();
            await settle();
            expect(emitted).toEqual(['']);
            expect(panel()).toBeNull();
            expect(container.querySelector('[data-slot="input"]')!.textContent).toBe('No symbol');
        });

        it('shows a value that is not in a set of its own, in the group on top, and reports nothing', async () => {
            const { emitted } = mountPicker({
                value: 'Z',
                icons: [{ symbol: 'A', group: 'letters', keys: [] }],
            });
            await open();
            expect(groups().map(headingOf)).toEqual(['Currently chosen', 'letters']);
            expect(symbols()).toEqual(['Z', 'A']);
            expect(option('Z').getAttribute('aria-selected')).toBe('true');
            expect(option('A').getAttribute('aria-selected')).toBe('false');
            expect(emitted).toEqual([]);
        });

        it('picking the foreign symbol it already holds reports nothing, and closes', async () => {
            const { emitted } = mountPicker({ value: '🦄' });
            await open();
            option('🦄').click();
            await settle();
            expect(emitted).toEqual([]);
            expect(panel()).toBeNull();
        });

        it('shows a word, or a string with spaces in it, as stored and never as a symbol of the set', async () => {
            const { container } = mountPicker({ value: 'not a symbol' });
            expect(container.querySelector('[data-slot="input"]')!.textContent).toContain(
                'not a symbol',
            );
            await open();
            expect(option('not a symbol').getAttribute('aria-selected')).toBe('true');
            expect(headingOf(groups()[0]!)).toBe('Currently chosen');
        });

        it('takes the held group out while a query is typed, and marks the symbol where it is found', async () => {
            mountPicker({ value: '⚽' });
            await open();
            expect(headingOf(groups()[0]!)).toBe('Currently chosen');
            type('soccer');
            expect(groups().map(headingOf)).not.toContain('Currently chosen');
            expect(option('⚽').getAttribute('aria-selected')).toBe('true');
        });

        it('hides the group of a foreign symbol while a query is typed, and says nothing matches when none does', async () => {
            mountPicker({ value: '🦄' });
            await open();
            type('zzzz');
            expect(groups()).toHaveLength(0);
            expect(options()).toHaveLength(0);
            expect(panel()!.textContent).toContain('No matches');
        });

        it('follows the parent when it sets another symbol while the panel is open', async () => {
            const { rerender } = render(<IconPicker value="🏀" />);
            await open();
            expect(headingOf(groups()[0]!)).toBe('Currently chosen');
            expect(option('🏀').getAttribute('aria-selected')).toBe('true');
            rerender(<IconPicker value="🦄" />);
            expect(option('🦄').getAttribute('aria-selected')).toBe('true');
            expect(option('🏀').getAttribute('aria-selected')).toBe('false');
        });

        it('never draws undefined, null or NaN for a value the parent sets to something odd', () => {
            for (const odd of [undefined, null, '', ' ']) {
                const { container, unmount } = render(
                    <IconPicker value={odd as unknown as string} />,
                );
                const text = container.textContent ?? '';
                expect(text).not.toMatch(/undefined|null|NaN/);
                expect(text).toContain('No symbol');
                unmount();
            }
        });

        it('treats a value that goes back to undefined as no symbol once the parent has owned it', () => {
            const { container, rerender } = render(<IconPicker value="🏀" />);
            expect(container.textContent).toContain('🏀');
            rerender(<IconPicker value={undefined} />);
            expect(container.querySelector('[data-slot="input"]')!.textContent).toBe('No symbol');
        });

        it('keeps its own symbol when no value is ever given, and starts from defaultValue', async () => {
            const onValueChange = vi.fn();
            const { container } = render(
                <IconPicker defaultValue="🏀" onValueChange={onValueChange} />,
            );
            expect(container.querySelector('[data-slot="input"]')!.textContent).toContain('🏀');
            await open();
            option('🎾').click();
            await settle();
            expect(onValueChange).toHaveBeenCalledWith('🎾');
            expect(container.querySelector('[data-slot="input"]')!.textContent).toContain('🎾');
        });
    });

    // Review Focus 4: a list that is empty, or a search that finds nothing.
    describe('nothing to choose', () => {
        it('says so when nothing matches, and picks nothing on Enter', async () => {
            const { emitted } = mountPicker();
            await open();
            type('zzzz');
            expect(options()).toHaveLength(0);
            expect(panel()?.textContent).toContain('No matches');
            expect(search().hasAttribute('aria-activedescendant')).toBe(false);
            // `false`: the press was cancelled, so no form behind the field is submitted.
            expect(key(search(), 'Enter')).toBe(false);
            await settle();
            expect(emitted).toEqual([]);
            expect(panel()).not.toBeNull();
        });

        it('keeps the empty entry working over a search that found nothing', async () => {
            const { emitted } = mountPicker({ value: '🏀' });
            await open();
            type('zzzz');
            noneButton().click();
            await settle();
            expect(emitted).toEqual(['']);
            expect(panel()).toBeNull();
        });

        it('walks nowhere on the arrows when nothing matches, and reports no error', async () => {
            const { emitted } = mountPicker();
            await open();
            type('zzzz');
            // React reports an error thrown in a handler on `window`, never to the caller of
            // `dispatchEvent`, so that is where a throw would be seen.
            const errors: unknown[] = [];
            const onError = (event: ErrorEvent) => {
                errors.push(event.error);
                event.preventDefault();
            };
            window.addEventListener('error', onError);
            try {
                for (const name of ['ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft']) {
                    key(search(), name);
                }
            } finally {
                window.removeEventListener('error', onError);
            }
            expect(errors).toEqual([]);
            await settle();
            expect(search().hasAttribute('aria-activedescendant')).toBe(false);
            expect(emitted).toEqual([]);
        });

        it('is back to the whole list when the query is cleared again, with the first symbol active', async () => {
            mountPicker();
            await open();
            type('zzzz');
            type('');
            expect(options()).toHaveLength(ICONS.length);
            expect(activeOption()).toBe(options()[0]);
            expect(panel()!.textContent).not.toContain('No matches');
        });

        it('treats a query of spaces as no query', async () => {
            mountPicker({ value: '🏀' });
            await open();
            type('   ');
            expect(options()).toHaveLength(ICONS.length);
            expect(headingOf(groups()[0]!)).toBe('Currently chosen');
        });

        it('says no matches for an empty symbol set, and emits nothing', async () => {
            const { emitted } = mountPicker({ icons: [] });
            await open();
            expect(options()).toHaveLength(0);
            expect(groups()).toHaveLength(0);
            expect(panel()?.textContent).toContain('No matches');
            expect(search().hasAttribute('aria-activedescendant')).toBe(false);
            for (const name of ['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight']) {
                expect(key(search(), name)).toBe(false);
            }
            // Enter has nothing to pick, and says nothing.
            expect(key(search(), 'Enter')).toBe(false);
            await settle();
            expect(emitted).toEqual([]);
            expect(panel()).not.toBeNull();
        });

        it('still shows a held symbol over an empty symbol set, and the empty entry clears it', async () => {
            const { emitted } = mountPicker({ icons: [], value: '🦄' });
            await open();
            expect(symbols()).toEqual(['🦄']);
            expect(panel()!.textContent).not.toContain('No matches');
            noneButton().click();
            await settle();
            expect(emitted).toEqual(['']);
        });

        it('draws no heading for a group of the order that holds no symbol', async () => {
            mountPicker({
                icons: [{ symbol: 'A', group: 'letters', keys: [] }],
                groupOrder: ['ghost', 'letters', 'phantom'],
            });
            await open();
            expect(groups().map(headingOf)).toEqual(['letters']);
        });

        it('draws no heading for a group the held symbol has emptied', async () => {
            mountPicker({
                icons: [{ symbol: 'A', group: 'letters', keys: [] }],
                value: 'A',
            });
            await open();
            expect(groups().map(headingOf)).toEqual(['Currently chosen']);
            expect(symbols()).toEqual(['A']);
        });

        it('draws no heading for a group whose symbols the query leaves none of', async () => {
            mountPicker();
            await open();
            type('soccer');
            const headings = groups().map(headingOf);
            expect(headings).toContain('Sport');
            expect(headings.length).toBeLessThan(GROUP_ORDER.length);
            expect(groups().every((g) => g.querySelector('[role="option"]'))).toBe(true);
        });
    });

    describe('the search', () => {
        it('filters as it is typed, and keeps focus in the field', async () => {
            mountPicker();
            await open();
            type('soccer');
            expect(symbols()).toContain('⚽');
            expect(options().length).toBeLessThan(ICONS.length);
            expect(groups().every((g) => g.querySelector('[role="option"]'))).toBe(true);
            expect(document.activeElement).toBe(search());
        });

        it('matches the group names the labels carry, in whatever language they are set', async () => {
            mountPicker({ labels: { iconPickerGroupNature: 'Landschaft' } });
            await open();
            type('landschaft');
            expect(symbols()).toEqual(inCatalogue('nature').map((e) => e.symbol));
        });

        it('finds a symbol by a term the consumer supplies, and still by its English key', async () => {
            mountPicker({ searchNames: { '⚽': ['Fußball'] } });
            await open();
            type('fussball');
            expect(symbols()).toEqual(['⚽']);
            type('basketball');
            expect(symbols()).toContain('🏀');
            type('soccer');
            expect(symbols()).toContain('⚽');
        });

        it('finds nothing for a foreign term when no names are supplied', async () => {
            mountPicker();
            await open();
            type('fussball');
            expect(options()).toHaveLength(0);
        });

        it('starts every opening with an empty query', async () => {
            mountPicker();
            await open();
            type('soccer');
            key(search(), 'Escape');
            await settle();
            expect(panel()).toBeNull();
            await open();
            expect(search().value).toBe('');
            expect(options()).toHaveLength(ICONS.length);
        });

        it('turns off what a search field would otherwise offer', async () => {
            mountPicker();
            await open();
            expect(search().getAttribute('role')).toBe('combobox');
            expect(search().getAttribute('autocomplete')).toBe('off');
            expect(search().getAttribute('spellcheck')).toBe('false');
            expect(search().getAttribute('aria-autocomplete')).toBe('list');
            expect(search().getAttribute('aria-controls')).toBe(listbox().id);
            expect(search().getAttribute('aria-label')).toBe('Search symbols');
            expect(search().getAttribute('placeholder')).toBe('Search symbols');
        });
    });

    describe('the keyboard', () => {
        it('announces the active symbol instead of focusing it', async () => {
            mountPicker();
            await open();
            expect(search().getAttribute('aria-activedescendant')).toBe(options()[0]!.id);
            expect(activeOption()).toBe(options()[0]);

            key(search(), 'ArrowRight');
            expect(activeOption()).toBe(options()[1]);
            expect(document.activeElement).toBe(search());
            key(search(), 'ArrowLeft');
            expect(activeOption()).toBe(options()[0]);
        });

        it('leaves Left and Right to the caret while it has somewhere to go', async () => {
            mountPicker();
            await open();
            type('soccer');
            const before = search().getAttribute('aria-activedescendant');

            // The caret is mid-text: both keys belong to the field.
            search().setSelectionRange(3, 3);
            expect(key(search(), 'ArrowLeft')).toBe(true);
            expect(key(search(), 'ArrowRight')).toBe(true);
            // Left at the end, Right at the start: the caret can still move, so the field keeps them.
            search().setSelectionRange(6, 6);
            expect(key(search(), 'ArrowLeft')).toBe(true);
            search().setSelectionRange(0, 0);
            expect(key(search(), 'ArrowRight')).toBe(true);
            // A selection is not a caret at an end, whatever its bounds.
            search().setSelectionRange(0, 6);
            expect(key(search(), 'ArrowRight')).toBe(true);
            // A chord is the field's, even at an end.
            search().setSelectionRange(6, 6);
            expect(key(search(), 'ArrowRight', { shiftKey: true })).toBe(true);
            expect(key(search(), 'ArrowRight', { ctrlKey: true })).toBe(true);
            expect(key(search(), 'ArrowRight', { altKey: true })).toBe(true);
            expect(key(search(), 'ArrowRight', { metaKey: true })).toBe(true);
            await settle();
            expect(search().getAttribute('aria-activedescendant')).toBe(before);
        });

        it('still walks the grid from the end the caret has reached, and Up and Down from anywhere', async () => {
            mountPicker();
            await open();
            type('ball');
            expect(options().length).toBeGreaterThan(8);
            search().setSelectionRange(4, 4);
            expect(key(search(), 'ArrowRight')).toBe(false);
            expect(activeOption()).toBe(options()[1]);
            search().setSelectionRange(0, 0);
            expect(key(search(), 'ArrowLeft')).toBe(false);
            expect(activeOption()).toBe(options()[0]);
            search().setSelectionRange(2, 2);
            expect(key(search(), 'ArrowDown')).toBe(false);
            expect(activeOption()).toBe(options()[6]);
        });

        it('moves a row with the vertical arrows, six symbols down inside a group', async () => {
            mountPicker();
            await open();
            key(search(), 'ArrowDown');
            expect(activeOption()).toBe(options()[6]);
            key(search(), 'ArrowUp');
            expect(activeOption()).toBe(options()[0]);
        });

        it('stops at both ends of the list', async () => {
            mountPicker();
            await open();
            key(search(), 'ArrowLeft');
            expect(activeOption()).toBe(options()[0]);
            key(search(), 'ArrowUp');
            expect(activeOption()).toBe(options()[0]);
            for (let i = 0; i < ICONS.length / 6 + 2; i += 1) key(search(), 'ArrowDown');
            for (let i = 0; i < 6; i += 1) key(search(), 'ArrowRight');
            expect(activeOption()).toBe(options().at(-1));
        });

        it('scrolls the active symbol into view as the arrows move it', async () => {
            const scroll = vi.spyOn(Element.prototype, 'scrollIntoView');
            mountPicker();
            await open();
            scroll.mockClear();
            key(search(), 'ArrowRight');
            await settle();
            expect(scroll).toHaveBeenCalledWith({ block: 'nearest' });
            expect(scroll.mock.contexts.at(-1)).toBe(options()[1]);
        });

        it('counts every arrow press, also two that land in one render', async () => {
            mountPicker();
            await open();
            act(() => {
                search().dispatchEvent(
                    new KeyboardEvent('keydown', {
                        key: 'ArrowRight',
                        bubbles: true,
                        cancelable: true,
                    }),
                );
                search().dispatchEvent(
                    new KeyboardEvent('keydown', {
                        key: 'ArrowRight',
                        bubbles: true,
                        cancelable: true,
                    }),
                );
            });
            expect(activeOption()).toBe(options()[2]);
        });

        it('scrolls at an end of the list without leaving a scroll owed to the next render', async () => {
            const scroll = vi.spyOn(Element.prototype, 'scrollIntoView');
            mountPicker();
            await open();
            scroll.mockClear();
            // Clamped: the active symbol does not move, and is scrolled into view all the same,
            // as the Vue family's move does.
            key(search(), 'ArrowLeft');
            await settle();
            expect(scroll.mock.contexts.at(-1)).toBe(options()[0]);
            scroll.mockClear();
            // Typing scrolls nothing, so a clamped move must not have left a scroll pending.
            type('b');
            await settle();
            expect(scroll).not.toHaveBeenCalled();
        });

        it('starts on the chosen symbol, and marks the active one for the eye', async () => {
            mountPicker({ value: '🏀' });
            await open();
            expect(activeOption()).toBe(option('🏀'));
            expect(option('🏀').hasAttribute('data-active')).toBe(true);
            expect(options().filter((o) => o.hasAttribute('data-active'))).toHaveLength(1);
        });

        it('starts the active symbol over from the first on every opening', async () => {
            mountPicker();
            await open();
            key(search(), 'ArrowDown');
            key(search(), 'Escape');
            await settle();
            await open();
            expect(activeOption()).toBe(options()[0]);
        });

        it('cancels the keys it handles and leaves the others alone', async () => {
            mountPicker();
            await open();
            expect(key(search(), 'ArrowDown')).toBe(false);
            expect(key(search(), 'ArrowUp')).toBe(false);
            expect(key(search(), 'Home')).toBe(true);
            expect(key(search(), 'End')).toBe(true);
            expect(key(search(), 'a')).toBe(true);
        });

        it('picks the active symbol on Enter and closes', async () => {
            const { emitted } = mountPicker();
            await open();
            key(search(), 'ArrowRight');
            key(search(), 'Enter');
            await settle();
            expect(emitted).toEqual([ICONS[1]!.symbol]);
            expect(panel()).toBeNull();
            expect(document.activeElement).toBe(trigger());
        });

        it('lands on the first match after typing, and Enter picks it', async () => {
            const { emitted } = mountPicker();
            await open();
            key(search(), 'ArrowRight');
            type('soccer');
            expect(activeOption()).toBe(options()[0]);
            key(search(), 'Enter');
            await settle();
            expect(emitted).toEqual(['⚽']);
        });

        it('holds exactly two tab stops: the field and the empty entry', async () => {
            mountPicker({ value: '🏀' });
            await open();
            const stops = [
                ...panel()!.querySelectorAll<HTMLElement>('[tabindex], button, input'),
            ].filter((el) => el.tabIndex >= 0);
            expect(stops).toEqual([search(), noneButton()]);
            expect(listbox().tabIndex).toBe(-1);
        });

        // Review Focus 2. The panel has no focus trap, and what Tab does there is the engine's loop,
        // the same as the Vue family's (probed): Tab on the empty entry goes round to the search
        // field and Shift+Tab on the search field to the empty entry, and the panel stays open. A
        // Tab between two stops is the browser's own move, which jsdom does not make.
        it('loops Tab and Shift+Tab between its two stops, and the panel stays open', async () => {
            const { emitted } = mountPicker({ value: '' });
            await open();
            const last = noneButton();
            act(() => last.focus());
            key(last, 'Tab');
            expect(document.activeElement).toBe(search());
            expect(panel()).not.toBeNull();

            key(search(), 'Tab', { shiftKey: true });
            expect(document.activeElement).toBe(last);
            expect(panel()).not.toBeNull();
            expect(emitted).toEqual([]);
        });

        it('leaves a Tab between its two stops to the browser, uncancelled, and moves no symbol', async () => {
            mountPicker();
            await open();
            const before = search().getAttribute('aria-activedescendant');
            expect(key(search(), 'Tab')).toBe(true);
            expect(search().getAttribute('aria-activedescendant')).toBe(before);
            expect(panel()).not.toBeNull();
        });

        it('leaves Home and End to the field, so the caret can reach the ends of the query', async () => {
            mountPicker();
            await open();
            type('soccer');
            const before = search().getAttribute('aria-activedescendant');
            expect(key(search(), 'Home')).toBe(true);
            expect(key(search(), 'End')).toBe(true);
            expect(search().getAttribute('aria-activedescendant')).toBe(before);
        });

        it('closes on Escape, picks nothing and gives the focus back to the trigger', async () => {
            const { emitted } = mountPicker({ value: '🏀' });
            await open();
            key(search(), 'ArrowRight');
            key(search(), 'Escape');
            await settle();
            expect(panel()).toBeNull();
            expect(document.activeElement).toBe(trigger());
            expect(emitted).toEqual([]);
        });

        it('closes on Escape from the empty entry as well', async () => {
            mountPicker();
            await open();
            act(() => noneButton().focus());
            key(noneButton(), 'Escape');
            await settle();
            expect(panel()).toBeNull();
            expect(document.activeElement).toBe(trigger());
        });

        it('returns focus to the trigger when a pick closes the panel', async () => {
            mountPicker();
            await open();
            option('🎾').click();
            await settle();
            expect(panel()).toBeNull();
            // The focus comes back a task after the panel has gone, and on a loaded machine that
            // task has not always run when the fixed wait ends, so this waits for it.
            await vi.waitFor(() => expect(document.activeElement).toBe(trigger()));
        });
    });

    describe('choosing', () => {
        it('picks a symbol on a click, and closes', async () => {
            const { emitted } = mountPicker();
            await open();
            option('🎾').click();
            await settle();
            expect(emitted).toEqual(['🎾']);
            expect(panel()).toBeNull();
        });

        it('emits nothing for the symbol it already has', async () => {
            const { emitted } = mountPicker({ value: '🏀' });
            await open();
            option('🏀').click();
            await settle();
            expect(emitted).toEqual([]);
            expect(panel()).toBeNull();
        });

        it('says no symbol, and clears the value', async () => {
            const { container, emitted } = mountPicker({ value: '🏀' });
            await open();
            expect(noneButton().getAttribute('aria-pressed')).toBe('false');
            noneButton().click();
            await settle();
            expect(emitted).toEqual(['']);
            expect(panel()).toBeNull();
            expect(container.querySelector('[data-slot="input"]')!.textContent).toBe('No symbol');
        });

        it('emits nothing for no symbol when none is held, and marks the entry pressed', async () => {
            const { emitted } = mountPicker({ value: '' });
            await open();
            expect(noneButton().getAttribute('aria-pressed')).toBe('true');
            noneButton().click();
            await settle();
            expect(emitted).toEqual([]);
        });

        it('reports a pick to the parent that does not hold it, and keeps showing what it was given', async () => {
            const { container, emitted } = mountPicker({ value: '🏀', held: false });
            await open();
            option('🎾').click();
            await settle();
            expect(emitted).toEqual(['🎾']);
            expect(container.querySelector('[data-slot="input"]')!.textContent).toContain('🏀');
        });
    });

    describe('inside an open dialog', () => {
        function InDialog({ onOpenChange }: { onOpenChange: (open: boolean) => void }) {
            const [value, setValue] = useState('');
            return (
                <Dialog open onOpenChange={onOpenChange} title="Edit category">
                    <IconPicker value={value} onValueChange={setValue} label="Badge" />
                </Dialog>
            );
        }

        it('closes the panel on the first Escape and the dialog on the next', async () => {
            const onOpenChange = vi.fn();
            render(<InDialog onOpenChange={onOpenChange} />);
            await open();
            expect(document.activeElement).toBe(search());

            key(search(), 'Escape');
            await settle();
            expect(panel()).toBeNull();
            expect(onOpenChange).not.toHaveBeenCalled();
            expect(document.activeElement).toBe(trigger());

            key(trigger(), 'Escape');
            await settle();
            expect(onOpenChange).toHaveBeenCalledWith(false);
        });

        it('is not dismissed by a press on a symbol, and takes the pick', async () => {
            const onOpenChange = vi.fn();
            render(<InDialog onOpenChange={onOpenChange} />);
            await open();
            fireEvent.pointerDown(option('🎾'), { pointerType: 'mouse', button: 0 });
            fireEvent.click(option('🎾'));
            await settle();
            expect(onOpenChange).not.toHaveBeenCalled();
            expect(panel()).toBeNull();
            expect(trigger().textContent).toContain('🎾');
        });
    });
});

describe('IconPicker types', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it("takes no type, which it writes over a consumer's", () => {
        const written: Partial<Parameters<typeof IconPicker>[0]>[] = [
            // @ts-expect-error — the trigger writes its own `type`, `button`
            { type: 'submit' },
        ];
        expect(written).toHaveLength(1);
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
        mountPicker({ icons: mine, value: '🔧' });
        const ids = trigger().getAttribute('aria-describedby')!.split(' ');
        const value = document.getElementById(ids[0]!)!;
        expect(value.querySelector('[aria-hidden="true"]')?.textContent).toBe('🔧');
        expect(value.querySelector('.sr-only')?.textContent).toBe('Wheel truing');
    });

    it('shows an unnamed chosen symbol as before', () => {
        mountPicker({ icons: mine, value: '🚲' });
        const ids = trigger().getAttribute('aria-describedby')!.split(' ');
        const value = document.getElementById(ids[0]!)!;
        expect(value.textContent?.trim()).toBe('🚲');
        expect(value.querySelector('.sr-only')).toBeNull();
    });

    it('finds a symbol by its name', async () => {
        mountPicker({ icons: mine });
        await open();
        type('truing');
        expect(symbols()).toEqual(['🔧']);
    });
});

/**
 * Issue 187: the picker inside a container of the application's own that closes on a `document`
 * keydown and skips a cancelled key. Opening moves the focus into the search field, and the first
 * Escape there closes the panel alone, typed text or none (the engine claims it from the
 * document's capture phase, issue 178).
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
        ['as it opened', ''],
        ['after a search was typed', 'bike'],
    ])('closes only the panel %s, with the focus back on the trigger', async (_, text) => {
        containerClosed = 0;
        document.addEventListener('keydown', container);
        mountPicker();
        await open();
        const focused = document.activeElement as HTMLElement;
        expect(panel()?.contains(focused)).toBe(true);
        expect(focused).toBe(search());
        if (text) {
            type(text);
            await settle();
        }

        const event = new KeyboardEvent('keydown', {
            key: 'Escape',
            bubbles: true,
            cancelable: true,
        });
        act(() => void (document.activeElement as HTMLElement).dispatchEvent(event));
        await settle();

        expect(event.defaultPrevented).toBe(true);
        expect(containerClosed).toBe(0);
        expect(panel()).toBeNull();
        expect(document.activeElement).toBe(trigger());
    });
});

describe('IconPicker with allowCustom', () => {
    const useOption = () => options().find((o) => o.getAttribute('aria-label')?.startsWith('Use '));

    it('offers a typed emoji the set does not hold, first, and picks it on Enter', async () => {
        const { emitted } = mountPicker({ allowCustom: true });
        await open();
        type('🦄');
        expect(symbols()).toEqual(['🦄']);
        expect(option('🦄').getAttribute('aria-label')).toBe('Use 🦄');
        expect(groups()[0]!.querySelector('p')?.textContent?.trim()).toBe('Use 🦄');
        expect(activeOption()).toBe(option('🦄'));
        expect(panel()?.textContent).not.toContain('No matches');
        key(search(), 'Enter');
        await settle();
        expect(emitted).toEqual(['🦄']);
        expect(panel()).toBeNull();
    });

    it('picks it on a click, and the trigger then shows it as its text', async () => {
        const { emitted } = mountPicker({ allowCustom: true });
        await open();
        type(' 🧑‍🔧 ');
        option('🧑‍🔧').click();
        await settle();
        expect(emitted).toEqual(['🧑‍🔧']);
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
        type(symbol);
        expect(symbols()).toEqual([symbol]);
    });

    it.each([
        ['a letter', 'q'],
        ['a digit', '7'],
        ['two emoji', '🦄🦄'],
    ])('offers nothing for %s', async (_, text) => {
        mountPicker({ allowCustom: true });
        await open();
        type(text);
        expect(useOption()).toBeUndefined();
    });

    it('offers nothing without allowCustom', async () => {
        const { emitted } = mountPicker();
        await open();
        type('🦄');
        expect(options()).toHaveLength(0);
        expect(panel()?.textContent).toContain('No matches');
        key(search(), 'Enter');
        await settle();
        expect(emitted).toEqual([]);
    });

    it('shows an emoji the catalogue holds once, in its group, in its spelling', async () => {
        const { emitted } = mountPicker({ allowCustom: true });
        await open();
        // Typed without the variation selector the catalogue spells it with.
        type('🏋');
        expect(symbols()).toEqual(['🏋️']);
        expect(useOption()).toBeUndefined();
        expect(headingOf(groups()[0]!)).toBe('Sport');
        key(search(), 'Enter');
        await settle();
        expect(emitted).toEqual(['🏋️']);
    });

    it('takes its wording from the labels', async () => {
        mountPicker({ allowCustom: true, labels: { iconPickerUse: '{symbol} verwenden' } });
        await open();
        type('🦄');
        expect(option('🦄').getAttribute('aria-label')).toBe('🦄 verwenden');
    });

    it('names the offered group by nothing, so its words are said once', async () => {
        mountPicker({ allowCustom: true });
        await open();
        type('🦄');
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
            type('🦄');
            expect(options()).toHaveLength(0);
            expect(groups()).toHaveLength(0);
        } finally {
            (Intl as { Segmenter?: unknown }).Segmenter = held;
        }
    });

    it('chooses a symbol of its own, shows it on reopening, and No symbol clears it', async () => {
        const { emitted } = mountPicker({ allowCustom: true });
        await open();
        type('🦄');
        key(search(), 'Enter');
        await settle();
        await open();
        expect(headingOf(groups()[0]!)).toBe('Currently chosen');
        expect(option('🦄').getAttribute('aria-selected')).toBe('true');
        noneButton().click();
        await settle();
        expect(emitted).toEqual(['🦄', '']);
    });

    it('marks the stored symbol chosen when it is typed, and Enter emits nothing', async () => {
        const { emitted } = mountPicker({ allowCustom: true, value: '🦄' });
        await open();
        type('🦄');
        expect(option('🦄').getAttribute('aria-selected')).toBe('true');
        key(search(), 'Enter');
        await settle();
        expect(emitted).toEqual([]);
    });

    it('marks a stored text form chosen under its emoji form', async () => {
        mountPicker({ allowCustom: true, value: '\u2764', icons: [] });
        await open();
        type('\u2764');
        expect(symbols()).toEqual(['\u2764\uFE0F']);
        expect(option('\u2764\uFE0F').getAttribute('aria-selected')).toBe('true');
    });

    it("shows a consumer set's own cell for an emoji it holds", async () => {
        const { emitted } = mountPicker({
            allowCustom: true,
            icons: [{ symbol: '🚲', group: 'bench', keys: ['cycle'] }],
            groupNames: { bench: 'Bench' },
        });
        await open();
        type('🚲');
        expect(symbols()).toEqual(['🚲']);
        expect(headingOf(groups()[0]!)).toBe('Bench');
        key(search(), 'Enter');
        await settle();
        expect(emitted).toEqual(['🚲']);
    });
});

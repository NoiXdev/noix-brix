import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import type { DropdownMenuCheckboxItemProps } from 'reka-ui';
import * as reka from 'reka-ui';
import { takeFocusReturn } from '@noix-dev/brix-core';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import * as barrel from '../../index';
import MenuCheckboxItem from './MenuCheckboxItem.vue';
import MenuContent from './MenuContent.vue';
import MenuGroup from './MenuGroup.vue';
import MenuItem from './MenuItem.vue';
import MenuLabel from './MenuLabel.vue';
import MenuRadioGroup from './MenuRadioGroup.vue';
import MenuRadioItem from './MenuRadioItem.vue';
import MenuRoot from './MenuRoot.vue';
import MenuSeparator from './MenuSeparator.vue';
import MenuSub from './MenuSub.vue';
import MenuSubContent from './MenuSubContent.vue';
import MenuSubTrigger from './MenuSubTrigger.vue';
import MenuTrigger from './MenuTrigger.vue';
import { menuItemHintClass, menuLabelClass } from './menuClasses';

// The menu parts are a family: a consumer composes them from the package barrel, and so do the
// families that draw a menu. These suites mount them the way either does, inside the family's
// own root and trigger (never reka's), with the menu open.

const mounted: VueWrapper[] = [];

function reset(): void {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
}

afterEach(reset);

interface HostOptions {
    content?: Record<string, unknown>;
    item?: Record<string, unknown>;
    onSelect?: () => void;
}

async function mountMenu(options: HostOptions = {}) {
    const host = defineComponent({
        setup() {
            return () =>
                h(MenuRoot, { defaultOpen: true, modal: false }, () => [
                    h(MenuTrigger, null, () => 'open'),
                    h(MenuContent, options.content ?? {}, () => [
                        h(
                            MenuItem,
                            { 'data-testid': 'row', onSelect: options.onSelect, ...options.item },
                            () => [
                                h('span', 'Label'),
                                h(
                                    'span',
                                    { class: menuItemHintClass, 'data-testid': 'hint' },
                                    'Hint',
                                ),
                            ],
                        ),
                    ]),
                ]);
        },
    });
    const wrapper = mount(host, { attachTo: document.body });
    mounted.push(wrapper);
    await flushPromises();
    return wrapper;
}

const panel = () => document.body.querySelector<HTMLElement>('[data-slot="menu-content"]');
const row = () => document.body.querySelector<HTMLElement>('[data-testid="row"]');

describe('MenuContent', () => {
    it('is drawn on the body, as a menu, and marks itself', async () => {
        const wrapper = await mountMenu();
        expect(panel()).not.toBeNull();
        expect(panel()?.getAttribute('role')).toBe('menu');
        expect(wrapper.element.contains(panel())).toBe(false);
        expect(panel()?.parentElement?.parentElement).toBe(document.body);
    });

    // The four-pixel offset is deliberately not asserted: reka applies it as a popper transform
    // that floating-ui reports as zeros under jsdom, so no assertion here could tell 4 from 0.
    // It is the `sideOffset` default in `MenuContent.vue` and was looked at in a real browser.
    it('opens below its trigger and aligned to the end of it', async () => {
        await mountMenu();
        expect(panel()?.getAttribute('data-align')).toBe('end');
        expect(panel()?.getAttribute('data-side')).toBe('bottom');
    });

    it('lets a consumer pick the alignment', async () => {
        await mountMenu({ content: { align: 'start' } });
        expect(panel()?.getAttribute('data-align')).toBe('start');
    });

    it('is 16rem wide at least by default, and a consumer class replaces that floor', async () => {
        await mountMenu();
        expect(panel()?.classList.contains('min-w-64')).toBe(true);
        reset();

        await mountMenu({ content: { class: 'min-w-24' } });
        expect(panel()?.classList.contains('min-w-24')).toBe(true);
        expect(panel()?.classList.contains('min-w-64')).toBe(false);
    });

    it('sits on the popover role, never on the page', async () => {
        await mountMenu();
        const classes = [...(panel()?.classList ?? [])];
        expect(classes).toContain('bg-popover');
        expect(classes).toContain('text-popover-foreground');
        expect(classes).not.toContain('bg-background');
    });

    // `overflow-y-auto` on its own is not a scrolling panel: with no cap the panel grows to its
    // content and runs off the window, and the modal menu locks body scroll behind it. reka only
    // publishes the available height as a variable, so the cap has to be written here — and it
    // has to name the variable reka actually sets, which is why the inline style is read rather
    // than the class string alone. Under jsdom floating-ui reports zeros, so the *value* of the
    // cap is not assertable here; it was checked in a browser at a real window edge.
    it('is capped at the height reka leaves it, with scrolling inside the cap', async () => {
        await mountMenu();
        const classes = [...(panel()?.classList ?? [])];
        expect(classes).toContain('max-h-(--reka-dropdown-menu-content-available-height)');
        expect(classes).toContain('overflow-y-auto');
        expect(
            panel()?.style.getPropertyValue('--reka-dropdown-menu-content-available-height'),
        ).toBe('var(--reka-popper-available-height)');
    });
});

describe('MenuItem', () => {
    it('marks itself and is a menu item', async () => {
        await mountMenu();
        expect(row()?.getAttribute('data-slot')).toBe('menu-item');
        expect(row()?.getAttribute('role')).toBe('menuitem');
    });

    it('is not a tab stop', async () => {
        await mountMenu();
        expect(row()?.tabIndex).toBe(-1);
    });

    it('draws the focused row with an inset ring on a wash, never an outset one', async () => {
        await mountMenu();
        const classes = [...(row()?.classList ?? [])];
        for (const expected of [
            'data-highlighted:bg-accent',
            'data-highlighted:text-accent-foreground',
            'data-highlighted:ring-2',
            'data-highlighted:ring-inset',
            'data-highlighted:ring-ring',
        ]) {
            expect(classes, expected).toContain(expected);
        }
    });

    // The row's quiet text is `--muted-foreground`, which on the highlight wash is 4.34 in
    // kingfisher light, under the 4.5 an 11px hint needs. The only other thing that would notice
    // this class being reverted is the live contrast walk.
    it('switches the hint to the highlighted ink while its row is highlighted', async () => {
        await mountMenu();
        expect(row()?.classList.contains('group/item')).toBe(true);
        const hint = document.body.querySelector('[data-testid="hint"]');
        const classes = [...(hint?.classList ?? [])];
        expect(classes).toContain('text-muted-foreground');
        expect(classes).toContain('group-data-highlighted/item:text-accent-foreground');
    });

    it('lays a label and a hint apart by default, and a consumer class can undo that', async () => {
        await mountMenu();
        expect(row()?.classList.contains('justify-between')).toBe(true);
        expect(row()?.classList.contains('whitespace-nowrap')).toBe(true);
        reset();

        await mountMenu({ item: { class: 'justify-start whitespace-normal' } });
        expect(row()?.classList.contains('justify-between')).toBe(false);
        expect(row()?.classList.contains('justify-start')).toBe(true);
        expect(row()?.classList.contains('whitespace-nowrap')).toBe(false);
    });

    it('emits select when chosen', async () => {
        let chosen = 0;
        await mountMenu({ onSelect: () => (chosen += 1) });
        row()?.click();
        await flushPromises();
        expect(chosen).toBe(1);
    });

    it('a disabled row is marked disabled, is faded, and chooses nothing', async () => {
        let chosen = 0;
        await mountMenu({ item: { disabled: true }, onSelect: () => (chosen += 1) });
        expect(row()?.hasAttribute('data-disabled')).toBe(true);
        expect(row()?.getAttribute('aria-disabled')).toBe('true');
        expect(row()?.classList.contains('data-disabled:opacity-50')).toBe(true);
        row()?.click();
        await flushPromises();
        expect(chosen).toBe(0);
        expect(panel()).not.toBeNull();
    });
});

describe('MenuGroup', () => {
    const at = (id: string) => document.body.querySelector<HTMLElement>(`[data-testid="${id}"]`);

    async function mountGroups(labelled: boolean, labelId?: string) {
        const shown = ref(labelled);
        const label = (id: string) =>
            shown.value
                ? [
                      h(
                          MenuLabel,
                          { 'data-testid': id, ...(labelId ? { id: `${labelId}-${id}` } : {}) },
                          () => id,
                      ),
                  ]
                : [];
        const host = defineComponent({
            setup: () => () =>
                h(MenuRoot, { defaultOpen: true, modal: false }, () => [
                    h(MenuTrigger, null, () => 'open'),
                    h(MenuContent, null, () => [
                        h(MenuGroup, { 'data-testid': 'group', 'aria-label': 'Sort' }, () => [
                            ...label('sort'),
                            h(MenuItem, null, () => 'Row'),
                        ]),
                        h(
                            MenuRadioGroup,
                            { 'data-testid': 'radios', 'aria-label': 'Density', modelValue: 'a' },
                            () => [
                                ...label('density'),
                                h(MenuRadioItem, { value: 'a' }, () => 'Normal'),
                            ],
                        ),
                    ]),
                ]),
        });
        mounted.push(mount(host, { attachTo: document.body }));
        await flushPromises();
        return shown;
    }

    it('is named by the MenuLabel inside it, by the id the label was given too', async () => {
        await mountGroups(true);
        expect(at('sort')?.id).not.toBe('');
        expect(at('group')?.getAttribute('aria-labelledby')).toBe(at('sort')?.id);
        expect(at('radios')?.getAttribute('aria-labelledby')).toBe(at('density')?.id);
        reset();
        await mountGroups(true, 'heading');
        expect(at('sort')?.id).toBe('heading-sort');
        expect(at('group')?.getAttribute('aria-labelledby')).toBe('heading-sort');
    });

    it('points at nothing without a label, so an aria-label names it', async () => {
        const shown = await mountGroups(false);
        for (const id of ['group', 'radios']) {
            expect(at(id)?.getAttribute('role')).toBe('group');
            expect(at(id)?.hasAttribute('aria-labelledby')).toBe(false);
            expect(at(id)?.hasAttribute('aria-label')).toBe(true);
        }
        shown.value = true;
        await flushPromises();
        expect(at('group')?.getAttribute('aria-labelledby')).toBe(at('sort')?.id);
        shown.value = false;
        await flushPromises();
        expect(at('group')?.hasAttribute('aria-labelledby')).toBe(false);
    });
});

describe('MenuRadioItem', () => {
    async function mountRadios(
        slots: Record<string, (scope: { checked: boolean }) => unknown> = {},
    ) {
        const chosen = ref('25');
        const host = defineComponent({
            setup() {
                return () =>
                    h(MenuRoot, { defaultOpen: true, modal: false }, () => [
                        h(MenuTrigger, null, () => 'open'),
                        h(MenuContent, null, () =>
                            h(
                                MenuRadioGroup,
                                {
                                    modelValue: chosen.value,
                                    'onUpdate:modelValue': (value: unknown) =>
                                        (chosen.value = String(value)),
                                },
                                () =>
                                    ['10', '25', '50'].map((value) =>
                                        h(
                                            MenuRadioItem,
                                            { value, 'data-testid': `size-${value}` },
                                            { default: () => value, ...slots },
                                        ),
                                    ),
                            ),
                        ),
                    ]);
            },
        });
        const wrapper = mount(host, { attachTo: document.body });
        mounted.push(wrapper);
        await flushPromises();
        return { wrapper, chosen };
    }
    const radio = (value: string) =>
        document.body.querySelector<HTMLElement>(`[data-testid="size-${value}"]`);

    it('is a radio item that reports its state, and draws a tick on the chosen one only', async () => {
        await mountRadios();
        expect(radio('25')?.getAttribute('role')).toBe('menuitemradio');
        expect(radio('25')?.getAttribute('aria-checked')).toBe('true');
        expect(radio('10')?.getAttribute('aria-checked')).toBe('false');
        expect(radio('25')?.querySelector('svg')).not.toBeNull();
        expect(radio('10')?.querySelector('svg')).toBeNull();
    });

    it('is not a panel-wide row: it does not inherit the hint layout', async () => {
        await mountRadios();
        expect(radio('10')?.classList.contains('justify-between')).toBe(false);
    });

    it('chooses on click and moves the tick', async () => {
        const { chosen } = await mountRadios();
        radio('50')?.click();
        await flushPromises();
        expect(chosen.value).toBe('50');
    });

    it("draws a consumer's own tick through the `indicator-icon` slot", async () => {
        await mountRadios({ 'indicator-icon': () => h('b', { 'data-testid': 'mine' }, 'x') });
        const tick = radio('25');
        expect(tick?.querySelector('[data-testid="mine"]')).not.toBeNull();
        expect(tick?.querySelector('svg')).toBeNull();
    });

    // The library's radio row renders `<slot :checked>`, and a wrapper that renders a bare
    // `<slot />` leaves a consumer's `v-slot="{ checked }"` reading undefined — the same way
    // MenuRoot's bare slot did, and the reason `MenuCheckboxItem` forwards its own scope. None
    // of the families that draw a radio row read it, so only a case here notices.
    it('hands its slot the checked scope the library provides', async () => {
        await mountRadios({
            default: ({ checked }: { checked: boolean }) =>
                h('span', { 'data-testid': 'scope' }, String(checked)),
        });
        const scope = (value: string) =>
            radio(value)?.querySelector('[data-testid="scope"]')?.textContent;
        expect(scope('25')).toBe('true');
        expect(scope('10')).toBe('false');
    });
});

describe('MenuSeparator', () => {
    async function mountSeparated(separator: Record<string, unknown> = {}) {
        const host = defineComponent({
            setup() {
                return () =>
                    h(MenuRoot, { defaultOpen: true, modal: false }, () => [
                        h(MenuTrigger, null, () => 'open'),
                        h(MenuContent, null, () => [
                            h(MenuItem, { 'data-testid': 'before' }, () => 'Before'),
                            h(MenuSeparator, { 'data-testid': 'line', ...separator }),
                            h(MenuItem, { 'data-testid': 'after' }, () => 'After'),
                        ]),
                    ]);
            },
        });
        const wrapper = mount(host, { attachTo: document.body });
        mounted.push(wrapper);
        await flushPromises();
    }
    const line = () => document.body.querySelector<HTMLElement>('[data-testid="line"]');

    it('is a separator between two rows and not a row itself', async () => {
        await mountSeparated();
        expect(line()?.getAttribute('data-slot')).toBe('menu-separator');
        expect(line()?.getAttribute('role')).toBe('separator');
        expect(line()?.previousElementSibling?.textContent).toBe('Before');
        expect(line()?.nextElementSibling?.textContent).toBe('After');
        expect(document.body.querySelectorAll('[role="menuitem"]')).toHaveLength(2);
    });

    it('is the border colour, a hairline that runs to the panel edge', async () => {
        await mountSeparated();
        const classes = [...(line()?.classList ?? [])];
        for (const expected of ['bg-border', 'h-px', '-mx-1']) {
            expect(classes, expected).toContain(expected);
        }
    });

    it('takes a consumer class over its spacing', async () => {
        await mountSeparated({ class: 'my-3' });
        expect(line()?.classList.contains('my-3')).toBe(true);
        expect(line()?.classList.contains('my-1')).toBe(false);
    });

    it('is skipped by the arrow keys', async () => {
        await mountSeparated();
        const before = document.body.querySelector<HTMLElement>('[data-testid="before"]');
        before?.focus();
        before?.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }),
        );
        await flushPromises();
        expect(document.activeElement?.getAttribute('data-testid')).toBe('after');
    });
});

describe('MenuRoot and MenuTrigger', () => {
    it('opens on the trigger, which is the consumer button when as-child, and names the panel', async () => {
        const host = defineComponent({
            setup() {
                return () =>
                    h(MenuRoot, { modal: false }, () => [
                        h(MenuTrigger, { asChild: true }, () =>
                            h('button', { type: 'button', 'data-testid': 'mine' }, 'open'),
                        ),
                        h(MenuContent, null, () => h(MenuItem, null, () => 'Row')),
                    ]);
            },
        });
        const wrapper = mount(host, { attachTo: document.body });
        mounted.push(wrapper);
        const trigger = document.body.querySelector<HTMLElement>('[data-testid="mine"]');
        // as-child: the trigger is the consumer's own button, not a second one around it.
        expect(document.body.querySelectorAll('button')).toHaveLength(1);
        expect(trigger?.getAttribute('aria-haspopup')).toBe('menu');
        expect(trigger?.getAttribute('aria-expanded')).toBe('false');
        expect(panel()).toBeNull();

        trigger?.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
        );
        await flushPromises();
        expect(panel()).not.toBeNull();
        expect(trigger?.getAttribute('aria-expanded')).toBe('true');
    });

    it('reports its open state to a v-model:open and can be driven from outside', async () => {
        const open = ref(false);
        const host = defineComponent({
            setup() {
                return () =>
                    h(
                        MenuRoot,
                        {
                            modal: false,
                            open: open.value,
                            'onUpdate:open': (value: boolean) => (open.value = value),
                        },
                        () => [
                            h(MenuTrigger, null, () => 'open'),
                            h(MenuContent, null, () => h(MenuItem, null, () => 'Row')),
                        ],
                    );
            },
        });
        const wrapper = mount(host, { attachTo: document.body });
        mounted.push(wrapper);
        expect(panel()).toBeNull();
        open.value = true;
        await flushPromises();
        expect(panel()).not.toBeNull();
        document.body
            .querySelector<HTMLElement>('[role="menuitem"]')
            ?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        await flushPromises();
        expect(open.value).toBe(false);
    });
});

describe('the scope MenuRoot hands its slot', () => {
    // reka's root renders `<slot :open>`; a wrapper that renders a bare `<slot />` leaves a
    // consumer's `v-slot="{ open }"` reading undefined, which none of the migrated families notice.
    it('reads open and closed through v-slot', async () => {
        const host = defineComponent({
            setup() {
                return () =>
                    h(
                        MenuRoot,
                        { modal: false },
                        {
                            default: ({ open }: { open: boolean }) => [
                                h(MenuTrigger, { 'data-testid': 'state' }, () =>
                                    open ? 'is open' : 'is closed',
                                ),
                                h(MenuContent, null, () => h(MenuItem, null, () => 'Row')),
                            ],
                        },
                    );
            },
        });
        const wrapper = mount(host, { attachTo: document.body });
        mounted.push(wrapper);
        const state = () => document.body.querySelector('[data-testid="state"]');
        expect(state()?.textContent).toBe('is closed');
        state()?.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
        );
        await flushPromises();
        expect(state()?.textContent).toBe('is open');
    });
});

describe('MenuGroup', () => {
    // reka's label takes its id from the group it sits in, and the group points aria-labelledby
    // at it. A label outside a group renders a div with no id and labels nothing.
    it('is labelled by the MenuLabel inside it, and a label outside a group labels nothing', async () => {
        const host = defineComponent({
            setup() {
                return () =>
                    h(MenuRoot, { defaultOpen: true, modal: false }, () => [
                        h(MenuTrigger, null, () => 'open'),
                        h(MenuContent, null, () => [
                            h(MenuGroup, { 'data-testid': 'group' }, () => [
                                h(MenuLabel, { 'data-testid': 'in' }, () => 'Sort by'),
                                h(MenuItem, null, () => 'Row'),
                            ]),
                            h(MenuLabel, { 'data-testid': 'out' }, () => 'Loose'),
                        ]),
                    ]);
            },
        });
        const wrapper = mount(host, { attachTo: document.body });
        mounted.push(wrapper);
        await flushPromises();
        const group = document.body.querySelector<HTMLElement>('[data-testid="group"]');
        const inside = document.body.querySelector<HTMLElement>('[data-testid="in"]');
        const outside = document.body.querySelector<HTMLElement>('[data-testid="out"]');
        expect(group?.getAttribute('role')).toBe('group');
        expect(inside?.id).not.toBe('');
        expect(group?.getAttribute('aria-labelledby')).toBe(inside?.id);
        expect(outside?.id).toBe('');
    });
});

describe('the menu family, composed from the package barrel', () => {
    // Every name a consumer needs to build a menu, read off the barrel. A part dropped from the
    // barrel leaves `undefined` here, which is what a consumer's own import would get.
    const parts = [
        'MenuRoot',
        'MenuTrigger',
        'MenuContent',
        'MenuGroup',
        'MenuItem',
        'MenuLabel',
        'MenuRadioGroup',
        'MenuRadioItem',
        'MenuSeparator',
        'MenuSub',
        'MenuSubTrigger',
        'MenuSubContent',
        'MenuCheckboxItem',
    ] as const;

    // The two class strings are on the barrel for the same reason the parts are: a family that
    // draws a hint or a section heading takes the look from here rather than writing the
    // utilities out again, which is what the sort head and both labelled menus on the family's
    // page had each done by hand.
    it('exports each part, and the hint and heading classes, from the barrel', () => {
        for (const name of parts) expect(barrel[name], name).toBeDefined();
        expect(barrel.menuItemHintClass).toBe(menuItemHintClass);
        expect(barrel.menuLabelClass).toBe(menuLabelClass);
    });

    it('builds a working menu out of nothing but the barrel', async () => {
        let chosen = '';
        const size = ref('25');
        const host = defineComponent({
            setup() {
                return () =>
                    h(barrel.MenuRoot, { modal: false, defaultOpen: true }, () => [
                        h(barrel.MenuTrigger, null, () => 'open'),
                        h(barrel.MenuContent, null, () => [
                            h(
                                barrel.MenuItem,
                                { 'data-testid': 'row', onSelect: () => (chosen = 'rename') },
                                () => 'Rename',
                            ),
                            h(barrel.MenuSeparator),
                            h(
                                barrel.MenuRadioGroup,
                                {
                                    modelValue: size.value,
                                    'onUpdate:modelValue': (value: unknown) =>
                                        (size.value = String(value)),
                                },
                                () =>
                                    ['10', '25'].map((value) =>
                                        h(
                                            barrel.MenuRadioItem,
                                            { value, 'data-testid': `size-${value}` },
                                            () => value,
                                        ),
                                    ),
                            ),
                        ]),
                    ]);
            },
        });
        const wrapper = mount(host, { attachTo: document.body });
        mounted.push(wrapper);
        await flushPromises();
        expect(panel()?.getAttribute('role')).toBe('menu');
        row()?.click();
        await flushPromises();
        expect(chosen).toBe('rename');
    });
});

/**
 * A GUARD, not a fact, and the structural answer to the shape of defect this slice kept
 * producing: a list kept by hand beside a measurable source goes short or stale and is noticed
 * by a reader rather than by a check. The library's own `DropdownMenu*` exports are the
 * measurable source for "what of the engine does this family reach", so an upstream addition
 * reddens a gate here instead of waiting to be spotted — which is how `MenuRoot`,
 * `MenuTrigger`, `MenuRadioGroup`, the sub-menu parts and the tickable row were all found
 * missing one at a time, each after a consumer could already have wanted them.
 *
 * Three ways a library part may be accounted for, and each of the three is checked rather than
 * asserted: this family publishes a wrapper for it, one of its own parts draws it (with the
 * parts that do, named, so dropping one is a failure), or it is on the ignore list with a
 * reason. A part in none of the three is the failure.
 */
describe('the menu family against the library it wraps', () => {
    const PREFIX = 'DropdownMenu';

    /** The part this family publishes for each library part, keyed by what follows the prefix. */
    const WRAPPED: Record<string, unknown> = {
        CheckboxItem: MenuCheckboxItem,
        Content: MenuContent,
        Group: MenuGroup,
        Item: MenuItem,
        Label: MenuLabel,
        RadioGroup: MenuRadioGroup,
        RadioItem: MenuRadioItem,
        Root: MenuRoot,
        Separator: MenuSeparator,
        Sub: MenuSub,
        SubContent: MenuSubContent,
        SubTrigger: MenuSubTrigger,
        Trigger: MenuTrigger,
    };

    /**
     * The parts this family draws inside its own rather than publishing, and which of its parts
     * draw them. A consumer never places one of these, and the panel's portal in particular is
     * load-bearing at the third level of a cascade (`MenuSubContent`'s docblock says why), so
     * the file list is part of the claim and not decoration.
     */
    const COMPOSED: Record<string, string[]> = {
        ItemIndicator: ['MenuCheckboxItem.vue', 'MenuRadioItem.vue'],
        Portal: ['MenuContent.vue', 'MenuSubContent.vue'],
    };

    /** The parts this family deliberately reaches for in neither way, with the reason. */
    const IGNORED: Record<string, string> = {
        // A menu here stands four pixels off its trigger with no tail pointing back at it, and
        // nothing in the catalogue draws one. Offering it would be a look decision, not a gap.
        Arrow: 'this family draws no pointer from the panel back to its trigger',
        // The library's own in-panel filter field. The two in-house menus that search their
        // rows (the column menu, the filter menu) hang on the popover shell with a field and a
        // focus recipe of their own, so adopting this would be a second way to do one job.
        Filter: 'a searchable menu is the popover shell with its own field, not this',
    };

    const directory = dirname(fileURLToPath(import.meta.url));

    const libraryParts = (): string[] =>
        Object.keys(reka)
            .filter((name) => name.startsWith(PREFIX) && /^[A-Z]/.test(name.slice(PREFIX.length)))
            .map((name) => name.slice(PREFIX.length))
            .sort();

    // Without this, a prefix that stopped matching — a library that renamed its exports — would
    // make every loop below pass over an empty list and the guard would report clean.
    it('is reading a real list of library parts', () => {
        expect(libraryParts()).toContain('Root');
        expect(libraryParts().length).toBeGreaterThan(10);
    });

    it('wraps, draws or names every part the library exports', () => {
        const accounted = [
            ...Object.keys(WRAPPED),
            ...Object.keys(COMPOSED),
            ...Object.keys(IGNORED),
        ].sort();
        // The failure that matters: the next part upstream adds belongs to none of the three.
        expect(libraryParts().filter((name) => !accounted.includes(name))).toEqual([]);
        // And the other direction, which is the same defect from its stale side: a name these
        // lists carry that the library no longer exports.
        expect(accounted.filter((name) => !libraryParts().includes(name))).toEqual([]);
        // A wrapper named here and not published would be `undefined`, which is what a
        // consumer's own import of it would get.
        for (const [name, part] of Object.entries(WRAPPED)) expect(part, name).toBeDefined();
    });

    it('draws the parts it does not wrap inside the parts it says draw them', () => {
        for (const [name, files] of Object.entries(COMPOSED)) {
            for (const file of files) {
                const source = readFileSync(join(directory, file), 'utf8');
                expect(source, `${file} draws ${PREFIX}${name}`).toContain(`${PREFIX}${name}`);
            }
        }
    });
});

describe('MenuLabel', () => {
    it('is a heading inside the panel that is not a row, and takes the consumer class', async () => {
        const host = defineComponent({
            setup() {
                return () =>
                    h(MenuRoot, { defaultOpen: true, modal: false }, () => [
                        h(MenuTrigger, null, () => 'open'),
                        h(MenuContent, null, () => [
                            h(
                                MenuLabel,
                                { 'data-testid': 'heading', class: 'text-xs' },
                                () => 'Sort by',
                            ),
                            h(MenuItem, null, () => 'Row'),
                        ]),
                    ]);
            },
        });
        const wrapper = mount(host, { attachTo: document.body });
        mounted.push(wrapper);
        await flushPromises();
        const heading = document.body.querySelector<HTMLElement>('[data-testid="heading"]');
        expect(heading?.textContent).toBe('Sort by');
        expect(heading?.classList.contains('text-xs')).toBe(true);
        expect(panel()?.contains(heading ?? null)).toBe(true);
        expect(document.body.querySelectorAll('[role="menuitem"]')).toHaveLength(1);
    });
});

// A sub-menu is the first part of this family with no in-house precedent: the library ships
// the parts and nothing here or in the applications this package came out of had used them.
// So the library's own behaviour is the reference, and these mount a three-level cascade —
// the depth the navigation that will compose this is written for.

interface CascadeOptions {
    /**
     * Hold the middle sub-menu's open state outside it, so that "it closed" can be read as
     * state and not only as an absent element. Off by default: the uncontrolled form is the
     * one a consumer writes, and the keyboard cases should exercise that one.
     */
    controlSub?: boolean;
    subTrigger?: Record<string, unknown>;
    subContent?: Record<string, unknown>;
}

async function mountCascade(options: CascadeOptions = {}) {
    const open = ref(false);
    const subOpen = ref(false);
    const host = defineComponent({
        setup() {
            const controlled = () =>
                options.controlSub === true
                    ? {
                          open: subOpen.value,
                          'onUpdate:open': (value: boolean) => (subOpen.value = value),
                      }
                    : {};
            return () =>
                h(
                    MenuRoot,
                    {
                        modal: false,
                        open: open.value,
                        'onUpdate:open': (value: boolean) => (open.value = value),
                    },
                    () => [
                        h(MenuTrigger, { asChild: true }, () =>
                            h(
                                'button',
                                { type: 'button', 'data-testid': 'root-trigger' },
                                'Actions',
                            ),
                        ),
                        h(MenuContent, null, () => [
                            h(MenuItem, { 'data-testid': 'root-row' }, () => 'Rename'),
                            h(MenuSub, controlled(), () => [
                                h(
                                    MenuSubTrigger,
                                    { 'data-testid': 'sub-trigger', ...options.subTrigger },
                                    () => 'Move to',
                                ),
                                h(
                                    MenuSubContent,
                                    { 'data-testid': 'sub-panel', ...options.subContent },
                                    () => [
                                        h(
                                            MenuItem,
                                            { 'data-testid': 'sub-row' },
                                            () => 'Bench one',
                                        ),
                                        h(MenuSub, null, () => [
                                            h(
                                                MenuSubTrigger,
                                                { 'data-testid': 'deep-trigger' },
                                                () => 'Back of the shop',
                                            ),
                                            h(MenuSubContent, { 'data-testid': 'deep-panel' }, () =>
                                                h(
                                                    MenuItem,
                                                    { 'data-testid': 'deep-row' },
                                                    () => 'Wheel rack',
                                                ),
                                            ),
                                        ]),
                                    ],
                                ),
                            ]),
                        ]),
                    ],
                );
        },
    });
    const wrapper = mount(host, { attachTo: document.body });
    mounted.push(wrapper);
    await flushPromises();
    return { wrapper, open, subOpen };
}

const at = (id: string) => document.body.querySelector<HTMLElement>(`[data-testid="${id}"]`);

async function press(element: Element | null, key: string): Promise<void> {
    element?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    await flushPromises();
}

/**
 * reka returns focus from a closing panel inside a `setTimeout(…, 0)`, so a microtask flush
 * reads the frame before the move. These cases assert where the focus went, which is exactly
 * the reading that would be taken a frame early.
 */
async function settle(): Promise<void> {
    await flushPromises();
    await new Promise((resolve) => setTimeout(resolve, 0));
    await flushPromises();
}

/** Open the menu the way a keyboard user does, from its own trigger. */
async function openByKeyboard(): Promise<void> {
    at('root-trigger')?.focus();
    await press(at('root-trigger'), 'Enter');
}

describe('a sub-menu under the keyboard', () => {
    // Reddened by building MenuSubTrigger over `DropdownMenuItem` — the base MenuItem.vue
    // uses — instead of `DropdownMenuSubTrigger`: ArrowRight then opens nothing at all.
    it('opens a sub-panel from its trigger and puts the focus in it', async () => {
        await mountCascade();
        await openByKeyboard();
        expect(at('sub-trigger')).not.toBeNull();
        expect(at('sub-panel')).toBeNull();

        at('sub-trigger')?.focus();
        await press(at('sub-trigger'), 'ArrowRight');
        expect(at('sub-panel')).not.toBeNull();
        expect(at('sub-trigger')?.getAttribute('aria-expanded')).toBe('true');
        // Measured rather than assumed: the focus does not stop on the panel it opened, it
        // goes on to the panel's first row, which is where the arrow keys carry on from.
        expect(at('sub-panel')?.contains(document.activeElement)).toBe(true);
        expect(document.activeElement).toBe(at('sub-row'));
    });

    // The docblock on MenuSubTrigger names three keys, so all three are read here rather than
    // the one the case above happens to use.
    it('opens on Enter and on Space as well as on ArrowRight', async () => {
        for (const key of ['Enter', ' ']) {
            await mountCascade();
            await openByKeyboard();
            at('sub-trigger')?.focus();
            await press(at('sub-trigger'), key);
            expect(at('sub-panel'), key).not.toBeNull();
            reset();
        }
    });

    // Reddened by building MenuSubContent over this package's own `MenuContent` instead of
    // `DropdownMenuSubContent`: a root panel has no sub-close keys, so ArrowLeft leaves the
    // sub-panel open and the focus where it was.
    it('closes a sub-panel back onto its own trigger, with the menu still open', async () => {
        await mountCascade();
        await openByKeyboard();
        at('sub-trigger')?.focus();
        await press(at('sub-trigger'), 'ArrowRight');
        expect(at('sub-panel')).not.toBeNull();

        await press(at('sub-panel'), 'ArrowLeft');
        await settle();
        expect(at('sub-panel')).toBeNull();
        expect(document.activeElement).toBe(at('sub-trigger'));
        expect(document.activeElement).not.toBe(at('root-trigger'));
        expect(panel()).not.toBeNull();
    });

    // Reddened by forwarding props alone from MenuSub (`useForwardProps`) instead of props
    // and events: the `update:open` the library fires when the menu around it closes is then
    // swallowed, and a sub-menu held from outside stays open behind a closed menu.
    it('closes with the menu around it and returns the focus to what opened the menu', async () => {
        const { open, subOpen } = await mountCascade({ controlSub: true });
        await openByKeyboard();
        at('sub-trigger')?.focus();
        await press(at('sub-trigger'), 'ArrowRight');
        expect(subOpen.value).toBe(true);
        expect(at('sub-panel')).not.toBeNull();

        await press(at('sub-panel'), 'Escape');
        await settle();
        expect(open.value).toBe(false);
        expect(subOpen.value).toBe(false);
        expect(panel()).toBeNull();
        expect(at('sub-panel')).toBeNull();
        expect(document.activeElement).toBe(at('root-trigger'));

        // It closed rather than went away with the panel above it: the menu opened again is
        // a menu with its sub-panel shut.
        await openByKeyboard();
        expect(panel()).not.toBeNull();
        expect(at('sub-panel')).toBeNull();
    });

    it('cascades three levels deep, and closing the middle one takes the deepest with it', async () => {
        await mountCascade();
        await openByKeyboard();
        at('sub-trigger')?.focus();
        await press(at('sub-trigger'), 'ArrowRight');
        at('deep-trigger')?.focus();
        await press(at('deep-trigger'), 'ArrowRight');
        expect(at('deep-panel')).not.toBeNull();
        expect(document.activeElement).toBe(at('deep-row'));

        // One level out, one level closed. The middle panel surviving is the invariant the
        // portal is there for: left inside that panel, the deepest one would hand it this very
        // keydown — the library decides "is this mine" by `contains(event.target)` and does not
        // stop the event — and both levels would go on one press.
        await press(at('deep-panel'), 'ArrowLeft');
        await settle();
        expect(at('deep-panel')).toBeNull();
        expect(at('sub-panel')).not.toBeNull();
        expect(document.activeElement).toBe(at('deep-trigger'));

        // Reopened on purpose, because the clause this case's title makes — closing the middle
        // level takes the deepest with it — needs a deepest level to be open at the moment the
        // middle one closes. Without this it would read a panel that left two presses ago and
        // could not fail.
        at('deep-trigger')?.focus();
        await press(at('deep-trigger'), 'ArrowRight');
        expect(at('deep-panel')).not.toBeNull();

        await press(at('sub-panel'), 'ArrowLeft');
        await settle();
        expect(at('sub-panel')).toBeNull();
        expect(at('deep-panel')).toBeNull();
        expect(panel()).not.toBeNull();
    });
});

// The keyboard cases above are the whole of what the cascade was verified by, and the pointer
// is the other half of the surface: `MenuSubTrigger` documents a `graceDuration` nothing drove,
// and portalling a sub-panel to the body changes what "outside" means for the panel above it.

const POINTER = { bubbles: true, cancelable: true, pointerType: 'mouse' } as const;

function pointer(element: Element | null, type: string, x: number, y: number): void {
    element?.dispatchEvent(new PointerEvent(type, { ...POINTER, clientX: x, clientY: y }));
}

/** A real wait: the open delay and the grace are `window.setTimeout` inside the library. */
const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * jsdom lays nothing out, so the grace area the library builds out of the sub-panel's own box
 * would be a single point and `isPointerInGraceArea` could never be true. Give the sub-panel a
 * box and leave every other element on jsdom's zeros.
 */
const PANEL_BOX = {
    x: 200,
    y: 100,
    left: 200,
    top: 100,
    right: 400,
    bottom: 300,
    width: 200,
    height: 200,
    toJSON: () => ({}),
} as DOMRect;

function withSubPanelBox(): () => void {
    const original = HTMLElement.prototype.getBoundingClientRect;
    HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) {
        return this.dataset.slot === 'menu-sub-content' ? PANEL_BOX : original.call(this);
    };

    return () => {
        HTMLElement.prototype.getBoundingClientRect = original;
    };
}

describe('a sub-menu under the pointer', () => {
    // Reddened by giving `MenuSubTrigger` the base row (`DropdownMenuItem`, which `MenuItem`
    // uses) instead of `DropdownMenuSubTrigger`: the row then has no pointer handler of its
    // own, hovering it highlights it and opens nothing, and `graceDuration` is a prop the
    // docblock describes and the component does not have.
    it('opens a sub-panel on hover, and keeps it open while the pointer crosses the grace gap', async () => {
        const restore = withSubPanelBox();
        try {
            await mountCascade();
            await openByKeyboard();
            expect(at('sub-panel')).toBeNull();

            pointer(at('sub-trigger'), 'pointermove', 100, 200);
            await flushPromises();
            // Not yet: the library waits 100ms, so a pointer passing over the row on its way
            // somewhere else does not open a panel behind it.
            expect(at('sub-panel')).toBeNull();

            await wait(150);
            await flushPromises();
            expect(at('sub-panel')).not.toBeNull();
            expect(at('sub-trigger')?.getAttribute('data-state')).toBe('open');

            // The pointer leaves the row towards the panel. The library records a grace area
            // spanning the gap and the panel for `graceDuration`, and a hover that lands in it
            // is ignored — which is what keeps a diagonal journey to the sub-panel from
            // highlighting the row it passes over and taking the panel away mid-reach.
            pointer(at('sub-trigger'), 'pointerleave', 190, 200);
            await flushPromises();
            pointer(at('root-row'), 'pointermove', 300, 200);
            await flushPromises();
            expect(at('root-row')?.hasAttribute('data-highlighted')).toBe(false);
            expect(at('sub-panel')).not.toBeNull();

            // Past the grace it is an ordinary hover again, and the row takes the highlight.
            await wait(400);
            pointer(at('root-row'), 'pointermove', 300, 200);
            await flushPromises();
            expect(at('root-row')?.hasAttribute('data-highlighted')).toBe(true);
        } finally {
            restore();
        }
    });

    // THE PORTAL CHANGES WHAT "OUTSIDE" MEANS, and this is the case for it. A sub-panel is
    // teleported to the body, so it is a SIBLING of the panel holding its trigger and not a
    // descendant: a press inside it is, by DOM containment, a press outside the menu, and the
    // menu dismisses on a press outside. It survives because the library's sub-content is a
    // dismissable layer of its own, later in document order than the panel above it, which
    // that panel's own check reads as inside rather than outside.
    //
    // What would redden it: upstream, a change to how a layer decides what is outside it — the
    // rule is document order, and a reka version that dropped it would close the menu on the
    // first press in any sub-panel. In this repository, any change to how `MenuSubContent` is
    // portalled: tried three ways (a plain portalled div instead of the library's sub-content,
    // and a portal aimed at a container ahead of the root panel), each of which left the panel
    // unrendered and this case red at its premise rather than at its press.
    //
    // The last two lines are the control, and without them "still open" would say nothing: a
    // press that really is outside closes the lot, so the harness does dismiss on a press and
    // the reading above is a survival rather than a listener that never fired.
    it('survives a press inside the sub-panel, which the portal put outside the menu', async () => {
        await mountCascade();
        await openByKeyboard();
        at('sub-trigger')?.focus();
        await press(at('sub-trigger'), 'ArrowRight');
        const sub = at('sub-panel');
        expect(sub).not.toBeNull();
        // The premise: it really is outside, which is what makes the press interesting.
        expect(panel()?.contains(sub ?? null)).toBe(false);

        pointer(sub, 'pointerdown', 300, 200);
        await settle();
        expect(at('sub-panel')).not.toBeNull();
        expect(panel()).not.toBeNull();
        expect(at('root-row')).not.toBeNull();

        pointer(document.body, 'pointerdown', 10, 10);
        await settle();
        expect(panel()).toBeNull();
        expect(at('sub-panel')).toBeNull();
    });
});

describe('MenuSubTrigger and MenuSubContent', () => {
    it('is a menu row that says it opens a menu, and marks itself', async () => {
        await mountCascade();
        await openByKeyboard();
        expect(at('sub-trigger')?.getAttribute('data-slot')).toBe('menu-sub-trigger');
        expect(at('sub-trigger')?.getAttribute('role')).toBe('menuitem');
        expect(at('sub-trigger')?.getAttribute('aria-haspopup')).toBe('menu');
        expect(at('sub-trigger')?.getAttribute('aria-expanded')).toBe('false');
        expect(at('sub-trigger')?.getAttribute('data-state')).toBe('closed');
        expect(at('sub-trigger')?.classList.contains('data-highlighted:bg-accent')).toBe(true);
    });

    it('draws the package chevron, and a consumer glyph through the indicator slot', async () => {
        await mountCascade();
        await openByKeyboard();
        expect(at('sub-trigger')?.querySelector('svg')).not.toBeNull();
        reset();

        const host = defineComponent({
            setup() {
                return () =>
                    h(MenuRoot, { defaultOpen: true, modal: false }, () => [
                        h(MenuTrigger, null, () => 'open'),
                        h(MenuContent, null, () =>
                            h(MenuSub, null, () => [
                                h(
                                    MenuSubTrigger,
                                    { 'data-testid': 'sub-trigger' },
                                    {
                                        default: () => 'Move to',
                                        'indicator-icon': () =>
                                            h('b', { 'data-testid': 'mine' }, '>'),
                                    },
                                ),
                                h(MenuSubContent, null, () => h(MenuItem, null, () => 'Bench one')),
                            ]),
                        ),
                    ]);
            },
        });
        const wrapper = mount(host, { attachTo: document.body });
        mounted.push(wrapper);
        await flushPromises();
        expect(at('sub-trigger')?.querySelector('[data-testid="mine"]')).not.toBeNull();
        expect(at('sub-trigger')?.querySelector('svg')).toBeNull();
    });

    it('is a menu panel beside its trigger, named by it, and marks itself', async () => {
        await mountCascade();
        await openByKeyboard();
        at('sub-trigger')?.focus();
        await press(at('sub-trigger'), 'ArrowRight');
        const sub = at('sub-panel');
        expect(sub?.getAttribute('data-slot')).toBe('menu-sub-content');
        expect(sub?.getAttribute('role')).toBe('menu');
        expect(sub?.getAttribute('data-side')).toBe('right');
        expect(sub?.getAttribute('data-align')).toBe('start');
        expect(sub?.getAttribute('aria-labelledby')).toBe(at('sub-trigger')?.id);
    });

    it('takes the family look and its height cap, and a consumer class replaces the floor', async () => {
        await mountCascade();
        await openByKeyboard();
        at('sub-trigger')?.focus();
        await press(at('sub-trigger'), 'ArrowRight');
        const classes = [...(at('sub-panel')?.classList ?? [])];
        for (const expected of [
            'bg-popover',
            'text-popover-foreground',
            'min-w-64',
            'overflow-y-auto',
            'max-h-(--reka-dropdown-menu-content-available-height)',
        ]) {
            expect(classes, expected).toContain(expected);
        }
        reset();

        await mountCascade({ subContent: { class: 'min-w-40' } });
        await openByKeyboard();
        at('sub-trigger')?.focus();
        await press(at('sub-trigger'), 'ArrowRight');
        expect(at('sub-panel')?.classList.contains('min-w-40')).toBe(true);
        expect(at('sub-panel')?.classList.contains('min-w-64')).toBe(false);
    });

    // It is portalled for a reason the cascade case measures rather than for MenuContent's:
    // a sub-panel left inside the panel above it gets that panel's ArrowLeft as well as its
    // own, because the library closes on that key without stopping it.
    it('is drawn on the body, beside the panel that holds its trigger and not inside it', async () => {
        await mountCascade();
        await openByKeyboard();
        at('sub-trigger')?.focus();
        await press(at('sub-trigger'), 'ArrowRight');
        expect(at('sub-panel')).not.toBeNull();
        expect(panel()?.contains(at('sub-panel') ?? null)).toBe(false);
        expect(at('sub-panel')?.parentElement?.parentElement).toBe(document.body);
    });

    it('hands its slot the open scope the library provides', async () => {
        const host = defineComponent({
            setup() {
                return () =>
                    h(MenuRoot, { defaultOpen: true, modal: false }, () => [
                        h(MenuTrigger, null, () => 'open'),
                        h(MenuContent, null, () =>
                            h(MenuSub, null, {
                                default: ({ open }: { open: boolean }) => [
                                    h(MenuSubTrigger, { 'data-testid': 'sub-trigger' }, () =>
                                        open ? 'is open' : 'is closed',
                                    ),
                                    h(MenuSubContent, null, () =>
                                        h(MenuItem, null, () => 'Bench one'),
                                    ),
                                ],
                            }),
                        ),
                    ]);
            },
        });
        const wrapper = mount(host, { attachTo: document.body });
        mounted.push(wrapper);
        await flushPromises();
        expect(at('sub-trigger')?.textContent).toContain('is closed');
        at('sub-trigger')?.focus();
        await press(at('sub-trigger'), 'ArrowRight');
        expect(at('sub-trigger')?.textContent).toContain('is open');
    });
});

describe('MenuCheckboxItem', () => {
    /**
     * The scope a tickable row hands its default slot, as the library spells it: one value
     * under two names, read off the library's own prop type so that this and the component's
     * `defineSlots` cannot drift apart. It was `unknown` on both sides, which typechecks
     * against anything and told a consumer nothing.
     */
    type Checked = NonNullable<DropdownMenuCheckboxItemProps['modelValue']>;
    interface TickScope {
        checked: Checked;
        modelValue: Checked;
    }

    async function mountTickable(
        options: {
            item?: Record<string, unknown>;
            slots?: Record<string, (scope: TickScope) => unknown>;
        } = {},
    ) {
        const parts = ref(true);
        const labour = ref(false);
        const host = defineComponent({
            setup() {
                return () =>
                    h(MenuRoot, { defaultOpen: true, modal: false }, () => [
                        h(MenuTrigger, null, () => 'open'),
                        h(MenuContent, null, () => [
                            h(
                                MenuCheckboxItem,
                                {
                                    'data-testid': 'parts',
                                    modelValue: parts.value,
                                    'onUpdate:modelValue': (value: unknown) =>
                                        (parts.value = value as boolean),
                                    ...options.item,
                                },
                                { default: () => 'Parts', ...options.slots },
                            ),
                            h(
                                MenuCheckboxItem,
                                {
                                    'data-testid': 'labour',
                                    modelValue: labour.value,
                                    'onUpdate:modelValue': (value: unknown) =>
                                        (labour.value = value as boolean),
                                },
                                () => 'Labour',
                            ),
                        ]),
                    ]);
            },
        });
        const wrapper = mount(host, { attachTo: document.body });
        mounted.push(wrapper);
        await flushPromises();
        return { wrapper, parts, labour };
    }

    it('is a checkbox row that reports its state, and ticks only the ones that are on', async () => {
        await mountTickable();
        expect(at('parts')?.getAttribute('data-slot')).toBe('menu-checkbox-item');
        expect(at('parts')?.getAttribute('role')).toBe('menuitemcheckbox');
        expect(at('parts')?.getAttribute('aria-checked')).toBe('true');
        expect(at('parts')?.getAttribute('data-state')).toBe('checked');
        expect(at('labour')?.getAttribute('aria-checked')).toBe('false');
        expect(at('parts')?.querySelector('svg')).not.toBeNull();
        expect(at('labour')?.querySelector('svg')).toBeNull();
    });

    it('flips on click and reports the new state', async () => {
        const { parts } = await mountTickable();
        at('parts')?.click();
        await flushPromises();
        expect(parts.value).toBe(false);
    });

    // The library's indicator is present when the value is `true` OR indeterminate, so the
    // third state draws the tick and says `mixed` beside it rather than drawing nothing. The
    // earlier title here said "rather than as a tick", which is the opposite of what the
    // library does and of what this component's own docblock says.
    it('reports a third state as mixed, and draws the tick beside it', async () => {
        await mountTickable({ item: { modelValue: 'indeterminate' } });
        expect(at('parts')?.getAttribute('aria-checked')).toBe('mixed');
        expect(at('parts')?.getAttribute('data-state')).toBe('indeterminate');
        expect(at('parts')?.querySelector('svg')).not.toBeNull();
    });

    it("draws a consumer's own tick through the indicator-icon slot", async () => {
        await mountTickable({
            slots: { 'indicator-icon': () => h('b', { 'data-testid': 'mine' }, 'x') },
        });
        expect(at('parts')?.querySelector('[data-testid="mine"]')).not.toBeNull();
        expect(at('parts')?.querySelector('svg')).toBeNull();
    });

    it('hands its slot the checked scope the library provides, under both names', async () => {
        await mountTickable({
            slots: {
                default: ({ checked, modelValue }: TickScope) =>
                    h(
                        'span',
                        { 'data-testid': 'scope' },
                        `${String(checked)}/${String(modelValue)}`,
                    ),
            },
        });
        expect(at('scope')?.textContent).toBe('true/true');
    });

    // reka closes a menu on any row's select, a tickable row included. Ticking several in one
    // pass is the use that needs the menu to stay, and `@select` with preventDefault is how.
    it('closes the menu when chosen, unless the select is prevented', async () => {
        await mountTickable();
        at('parts')?.click();
        await flushPromises();
        expect(panel()).toBeNull();
        reset();

        const { parts } = await mountTickable({
            item: { onSelect: (event: Event) => event.preventDefault() },
        });
        at('parts')?.click();
        await flushPromises();
        expect(parts.value).toBe(false);
        expect(panel()).not.toBeNull();
    });

    it('a disabled row is faded, is marked disabled and flips nothing', async () => {
        const { parts } = await mountTickable({ item: { disabled: true } });
        expect(at('parts')?.hasAttribute('data-disabled')).toBe(true);
        expect(at('parts')?.getAttribute('aria-disabled')).toBe('true');
        expect(at('parts')?.classList.contains('data-disabled:opacity-50')).toBe(true);
        at('parts')?.click();
        await flushPromises();
        expect(parts.value).toBe(true);
    });
});

describe("the three rows, drawn by brix with the engine's listeners composed in", () => {
    // Since the rows put a consumer's handler before the engine's, the row element is drawn by
    // brix under the engine part. What a consumer reaches on it is pinned here as it was measured
    // before (jsdom): where the attributes land, which of them win, what each row emits, and that
    // choosing a row still closes the menu and still holds the trigger for a dialog's focus.
    const ROWS = [
        { name: 'MenuItem', part: MenuItem, slot: 'menu-item', role: 'menuitem' },
        {
            name: 'MenuCheckboxItem',
            part: MenuCheckboxItem,
            slot: 'menu-checkbox-item',
            role: 'menuitemcheckbox',
        },
        {
            name: 'MenuRadioItem',
            part: MenuRadioItem,
            slot: 'menu-radio-item',
            role: 'menuitemradio',
        },
    ] as const;

    async function mountRow(
        part: (typeof ROWS)[number]['part'],
        props: Record<string, unknown>,
        content: () => unknown = () => 'Row',
    ) {
        const row = () =>
            part === MenuRadioItem
                ? h(MenuRadioGroup, { modelValue: 'other' }, () =>
                      h(part, { value: 'this', ...props }, content),
                  )
                : h(part as never, props, content);
        const wrapper = mount(
            defineComponent({
                render: () =>
                    h(MenuRoot, { defaultOpen: true, modal: false }, () => [
                        h(MenuTrigger, { 'data-testid': 'trigger' }, () => 'open'),
                        h(MenuContent, null, row),
                    ]),
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 10));
        return wrapper;
    }

    for (const { name, part, slot, role } of ROWS) {
        describe(name, () => {
            it('puts the slot, the classes and the attributes on the row element', async () => {
                await mountRow(part, {
                    id: 'mine',
                    'aria-label': 'Mine',
                    'data-testid': 'row',
                    class: 'consumer-class',
                });
                const el = row()!;
                expect(el.tagName).toBe('DIV');
                expect(el.getAttribute('data-slot')).toBe(slot);
                expect(el.getAttribute('role')).toBe(role);
                expect(el.getAttribute('tabindex')).toBe('-1');
                expect(el.id).toBe('mine');
                expect(el.getAttribute('aria-label')).toBe('Mine');
                expect(el.classList.contains('group/item')).toBe(true);
                expect(el.classList.contains('consumer-class')).toBe(true);
                expect(el.hasAttribute('data-reka-collection-item')).toBe(true);
            });

            it("lets a consumer's role, tabindex, state and slot win, but not the disabled or highlighted marks", async () => {
                await mountRow(part, {
                    'data-testid': 'row',
                    role: 'x-role',
                    tabindex: '7',
                    'aria-checked': 'x',
                    'data-state': 'x-state',
                    'data-slot': 'x-slot',
                    'aria-disabled': 'x',
                    'data-disabled': 'x',
                    'data-highlighted': 'x',
                });
                const el = row()!;
                expect(el.getAttribute('role')).toBe('x-role');
                expect(el.getAttribute('tabindex')).toBe('7');
                expect(el.getAttribute('aria-checked')).toBe('x');
                expect(el.getAttribute('data-state')).toBe('x-state');
                expect(el.getAttribute('data-slot')).toBe('x-slot');
                expect(el.hasAttribute('aria-disabled')).toBe(false);
                expect(el.hasAttribute('data-disabled')).toBe(false);
                expect(el.hasAttribute('data-highlighted')).toBe(false);
            });

            it('emits select, closes the menu and holds the trigger for the focus to go back to', async () => {
                const chosen: Event[] = [];
                await mountRow(part, {
                    'data-testid': 'row',
                    onSelect: (event: Event) => chosen.push(event),
                });
                takeFocusReturn();
                row()!.click();
                await flushPromises();
                expect(chosen).toHaveLength(1);
                expect(panel()).toBeNull();
                expect(takeFocusReturn()).toBe(at('trigger'));
            });

            it('runs a handler on a disabled row, and chooses nothing', async () => {
                const calls: string[] = [];
                await mountRow(part, {
                    'data-testid': 'row',
                    disabled: true,
                    onClick: () => calls.push('click'),
                    onSelect: () => calls.push('select'),
                });
                row()!.click();
                await flushPromises();
                expect(calls).toEqual(['click']);
                expect(panel()).not.toBeNull();
            });

            it('draws the element `as` names, with the consumer attributes on it', async () => {
                await mountRow(part, { 'data-testid': 'row', as: 'a', href: '#here' });
                const el = row()!;
                expect(el.tagName).toBe('A');
                expect(el.getAttribute('href')).toBe('#here');
                expect(el.getAttribute('data-slot')).toBe(slot);
            });
        });
    }

    it("MenuItem as-child: the consumer's child is the row, and its own handler runs with the consumer's", async () => {
        const calls: string[] = [];
        await mountRow(
            MenuItem,
            {
                asChild: true,
                class: 'consumer-class',
                role: 'consumer-role',
                onClick: () => calls.push('consumer'),
                onSelect: () => calls.push('select'),
            },
            () =>
                h(
                    'a',
                    {
                        href: '#y',
                        role: 'child-role',
                        'data-testid': 'row',
                        class: 'child',
                        onClick: () => calls.push('child'),
                    },
                    'Link',
                ),
        );
        const el = row()!;
        expect(el.tagName).toBe('A');
        expect(el.getAttribute('href')).toBe('#y');
        expect(el.getAttribute('role')).toBe('child-role');
        expect(el.getAttribute('data-slot')).toBe('menu-item');
        expect([...el.classList].slice(-2)).toEqual(['consumer-class', 'child']);
        el.click();
        await flushPromises();
        expect(calls).toEqual(['consumer', 'child', 'select']);
    });

    it("a tickable row as-child: the tick's box is the first child, so it is what takes the row, as before", async () => {
        // Measured before the change: the library's as-child takes the first node of the row's
        // own content, which is the box the tick is drawn in, and the consumer's child sits beside
        // it. Kept as it was; a consumer who wants a link row uses MenuItem.
        await mountRow(MenuCheckboxItem, { asChild: true, class: 'consumer-class' }, () =>
            h('a', { href: '#y', 'data-testid': 'link' }, 'Link'),
        );
        const box = document.body.querySelector('[data-slot="menu-checkbox-item"]')!;
        expect(box.tagName).toBe('SPAN');
        expect(box.classList.contains('consumer-class')).toBe(true);
        expect(box.nextElementSibling).toBe(at('link'));
    });

    it('MenuCheckboxItem still emits its model beside select', async () => {
        const calls: unknown[] = [];
        await mountRow(MenuCheckboxItem, {
            'data-testid': 'row',
            modelValue: false,
            'onUpdate:modelValue': (value: unknown) => calls.push(value),
        });
        row()!.click();
        await flushPromises();
        expect(calls).toEqual([true]);
    });

    it('chooses on Enter, and typeahead still moves the highlight across the rows', async () => {
        const chosen: string[] = [];
        mount(
            defineComponent({
                render: () =>
                    h(MenuRoot, { defaultOpen: true, modal: false }, () => [
                        h(MenuTrigger, null, () => 'open'),
                        h(MenuContent, null, () => [
                            h(MenuItem, { onSelect: () => chosen.push('Brake') }, () => 'Brake'),
                            h(MenuItem, { onSelect: () => chosen.push('Chain') }, () => 'Chain'),
                        ]),
                    ]),
            }),
            { attachTo: document.body },
        );
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 10));
        const content = panel()!;
        content.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'c', bubbles: true, cancelable: true }),
        );
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 10));
        const highlighted = document.activeElement as HTMLElement;
        expect(highlighted.textContent).toBe('Chain');
        highlighted.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
        );
        await flushPromises();
        expect(chosen).toEqual(['Chain']);
    });
});

/**
 * The panel's own keydown is the menu's, and a focus scope's before it; the consumer's sits
 * between them on the same element. The scope does nothing unless it traps, which it does in a
 * modal menu, and then only on Tab: so the menu's arrows, typeahead and Home/End all run after the
 * consumer's handler and read its veto, and the one listener ahead of it is the scope's trap. A
 * sub-panel's scope never traps (the engine draws it with `trap-focus` off), so on a sub-panel
 * nothing acts ahead of the consumer's handler at all.
 */
describe("MenuContent and a consumer's keydown", () => {
    async function openPanel(onKeydown: (event: KeyboardEvent) => void) {
        const wrapper = mount(
            {
                render: () =>
                    h(MenuRoot, { defaultOpen: true }, () => [
                        h(MenuTrigger, null, () => 'open'),
                        h(MenuContent, { onKeydown }, () => [
                            h(MenuItem, { 'data-testid': 'brakes' }, () => 'Brakes'),
                            h(MenuItem, { 'data-testid': 'chain' }, () => 'Chain'),
                        ]),
                    ]),
            },
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        await flushPromises();
        await wait(20);
    }
    const keydown = (target: Element, key: string) => {
        const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
        target.dispatchEvent(event);
        return event;
    };

    for (const key of ['ArrowDown', 'End', 'c']) {
        it(`runs before the menu's own move on ${key}, which a veto stops`, async () => {
            let movedAtConsumer: boolean | undefined;
            let veto = false;
            await openPanel((event) => {
                movedAtConsumer = document.activeElement === at('chain');
                if (veto) event.preventDefault();
            });
            at('brakes')!.focus();
            keydown(at('brakes')!, key);
            await wait(20);
            expect(movedAtConsumer).toBe(false);
            expect(document.activeElement).toBe(at('chain'));

            reset();
            veto = true;
            await openPanel((event) => {
                movedAtConsumer = document.activeElement === at('chain');
                if (veto) event.preventDefault();
            });
            at('brakes')!.focus();
            keydown(at('brakes')!, key);
            await wait(20);
            expect(movedAtConsumer).toBe(false);
            expect(document.activeElement).toBe(at('brakes'));
        });
    }

    it("skips the menu's own move when the consumer stops the event", async () => {
        await openPanel((event) => event.stopImmediatePropagation());
        at('brakes')!.focus();
        keydown(at('brakes')!, 'ArrowDown');
        await wait(20);
        expect(document.activeElement).toBe(at('brakes'));
    });

    it("runs a consumer's handler once per key press", async () => {
        const heard: string[] = [];
        await openPanel((event) => heard.push(event.key));
        at('brakes')!.focus();
        keydown(at('brakes')!, 'ArrowDown');
        keydown(at('chain')!, 'ArrowUp');
        expect(heard).toEqual(['ArrowDown', 'ArrowUp']);
    });

    it("leaves the focus scope's Tab trap ahead of it, on a modal menu whose panel holds the focus", async () => {
        // Exception C: the trap is the engine's focus scope, which prevents Tab's default before
        // the consumer's handler runs whenever Tab would leave the panel: when the panel itself
        // holds the focus and has nothing tabbable inside (a menu's rows never are), and when the
        // focus is on the last tabbable element inside it (a field a consumer put in the panel).
        // It is the same default the menu's own handler prevents on Tab in a modal menu, so
        // nothing else a consumer can see differs. This case reads the first of the two.
        // The panel holds the focus when the menu was opened by the pointer: the engine moves a
        // keyboard user's focus on to the first row. Its sense of which is module state, so the
        // case says it is the pointer.
        let preventedAtConsumer: boolean | undefined;
        await openPanel((event) => (preventedAtConsumer = event.defaultPrevented));
        document.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
        panel()!.focus();
        expect(document.activeElement).toBe(panel());
        const event = keydown(panel()!, 'Tab');
        expect(preventedAtConsumer).toBe(true);
        expect(event.defaultPrevented).toBe(true);
    });

    it("runs before a sub-panel's own move, once, and a veto stops the move", async () => {
        for (const veto of [false, true]) {
            const heard: boolean[] = [];
            await mountCascade({
                subContent: {
                    onKeydown: (event: KeyboardEvent) => {
                        heard.push(document.activeElement === at('sub-row'));
                        if (veto) event.preventDefault();
                    },
                },
            });
            await openByKeyboard();
            at('sub-trigger')?.focus();
            await press(at('sub-trigger'), 'ArrowRight');
            expect(document.activeElement).toBe(at('sub-row'));
            await press(at('sub-row'), 'ArrowDown');
            await wait(20);
            expect(heard, String(veto)).toEqual([true]);
            expect(document.activeElement, String(veto)).toBe(
                veto ? at('sub-row') : at('deep-trigger'),
            );
            reset();
        }
    });
});

describe('MenuContent types', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it('takes no role, tabindex or dir, which the engine writes over a consumer value', () => {
        const written: Partial<InstanceType<typeof MenuContent>['$props']>[] = [
            { id: 'job-actions' },
            // @ts-expect-error — the engine writes `role="menu"` on the panel
            { role: 'listbox' },
            // @ts-expect-error — the engine writes `tabindex="-1"` on the panel
            { tabindex: 0 },
            // @ts-expect-error — the engine writes the root's `dir` on the panel
            { dir: 'rtl' },
        ];
        expect(written).toHaveLength(4);
    });
});

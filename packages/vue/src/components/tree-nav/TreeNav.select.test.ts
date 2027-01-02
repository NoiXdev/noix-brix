import de from '@noix-dev/brix-core/catalogues/de.json';
import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h, nextTick, provide, ref } from 'vue';
import { createUiLabels } from '../../labels';
import { NAV_COLLAPSED } from '../nav/navRegistry';
import { navRowCurrentClass } from '../nav/navClasses';
import TreeNav from './TreeNav.vue';
import type { TreeNavRow } from './types';

// The workshop's groups, a record to pick rather than a page to open.
const GROUPS: TreeNavRow[] = [
    { key: 'workshop', label: 'Workshop' },
    { key: 'bench', parentKey: 'workshop', label: 'Bench', count: 3 },
    { key: 'wheels', parentKey: 'bench', label: 'Wheels' },
    { key: 'counter', label: 'Counter', to: '/counter' },
    { key: 'stock', label: 'Stock room', disabled: true },
];

const mounted: VueWrapper[] = [];
afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

interface Options {
    props?: Record<string, unknown>;
    selected?: string;
    labels?: Record<string, string>;
    /** Whether the host binds `v-model:selected`; without it the tree keeps its own. */
    bind?: boolean;
    collapsed?: boolean;
    slots?: Record<string, unknown>;
}

function draw(options: Options = {}) {
    const open = ref<string[]>([]);
    const selected = ref<string | undefined>(options.selected);
    const picked: string[] = [];
    const calls: string[] = [];
    const Host = defineComponent({
        setup() {
            if (options.collapsed) provide(NAV_COLLAPSED, ref(true));
            return () =>
                h(
                    TreeNav,
                    {
                        rows: GROUPS,
                        'aria-label': 'Groups',
                        mode: 'select',
                        ...options.props,
                        open: open.value,
                        'onUpdate:open': (next: string[]) => {
                            open.value = next;
                        },
                        ...(options.bind === false
                            ? {}
                            : {
                                  selected: selected.value,
                                  'onUpdate:selected': (next: string | undefined) => {
                                      calls.push(`model:${next}`);
                                      selected.value = next;
                                  },
                              }),
                        onSelect: (key: string) => {
                            calls.push(`select:${key}`);
                            picked.push(key);
                        },
                    },
                    options.slots as never,
                );
        },
    });
    const wrapper = mount(Host, {
        attachTo: document.body,
        global: options.labels ? { plugins: [createUiLabels(options.labels)] } : {},
    });
    mounted.push(wrapper);
    return { wrapper, open, selected, picked, calls };
}

const tree = (): HTMLElement => document.querySelector<HTMLElement>('[data-slot="tree-nav"]')!;
const rows = (): HTMLElement[] => [
    ...document.querySelectorAll<HTMLElement>('[data-slot="tree-nav-row"]'),
];
const row = (label: string): HTMLElement => {
    const found = rows().find(
        (el) => el.querySelector('[data-slot="tree-nav-label"]')?.textContent === label,
    );
    if (found === undefined) throw new Error(`no row named ${label}`);
    return found;
};
const toggle = (label: string): HTMLElement =>
    row(label).querySelector<HTMLElement>('[data-slot="tree-nav-toggle"]')!;
/** A row's accessible name, read from the elements `aria-labelledby` names. */
const nameOf = (el: HTMLElement): string =>
    (el.getAttribute('aria-labelledby') ?? '')
        .split(' ')
        .map((id) => document.getElementById(id)?.textContent ?? '')
        .join(' ');
const press = (el: Element, key: string, init: KeyboardEventInit = {}): KeyboardEvent => {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
    el.dispatchEvent(event);
    return event;
};
/** Every id a row's `aria-labelledby` names, each found exactly once in the document. */
const namedOnce = (el: HTMLElement): boolean =>
    (el.getAttribute('aria-labelledby') ?? '')
        .split(' ')
        .every((id) => document.querySelectorAll(`[id="${id}"]`).length === 1);
const click = (el: Element): void => {
    el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }));
};

describe('TreeNav in mode="select"', () => {
    it('is a single-select tree: the selected row is aria-selected, none current', async () => {
        draw({ selected: 'counter', props: { current: 'workshop' } });
        await nextTick();
        expect(tree().getAttribute('role')).toBe('tree');
        expect(tree().getAttribute('aria-multiselectable')).toBe('false');
        expect(row('Counter').getAttribute('aria-selected')).toBe('true');
        for (const label of ['Workshop', 'Stock room']) {
            expect(row(label).getAttribute('aria-selected')).toBe('false');
        }
        expect(document.querySelector('[aria-current]')).toBeNull();
    });

    it('does not read `current`: only the selected row has the look and the tab stop', async () => {
        draw({ selected: 'counter', props: { current: 'workshop' } });
        await nextTick();
        const look = navRowCurrentClass.split(' ')[0]!;
        expect(row('Workshop').classList.contains(look)).toBe(false);
        expect(row('Counter').classList.contains(look)).toBe(true);
        expect(rows().filter((el) => el.getAttribute('tabindex') === '0')).toEqual([
            row('Counter'),
        ]);
    });

    it('draws no link: a row with `to` is a row that selects', () => {
        draw();
        expect(document.querySelector('a')).toBeNull();
        expect(row('Counter').tagName).toBe('DIV');
    });

    it('selects on a press: the model, then `select`', async () => {
        const { selected, calls } = draw();
        click(row('Counter'));
        await nextTick();
        expect(selected.value).toBe('counter');
        expect(calls).toEqual(['model:counter', 'select:counter']);
        expect(row('Counter').getAttribute('aria-selected')).toBe('true');
        expect(row('Counter').getAttribute('tabindex')).toBe('0');
    });

    it('selects on Enter, and never a disabled row', async () => {
        const { selected, picked } = draw();
        press(row('Workshop'), 'Enter');
        await nextTick();
        expect(selected.value).toBe('workshop');
        press(row('Stock room'), 'Enter');
        click(row('Stock room'));
        await nextTick();
        expect(selected.value).toBe('workshop');
        expect(picked).toEqual(['workshop']);
    });

    it('selects on Space outside a type-ahead prefix, once however long it is held', async () => {
        const { selected, picked } = draw();
        const event = press(row('Workshop'), ' ');
        await nextTick();
        expect(event.defaultPrevented).toBe(true);
        expect(selected.value).toBe('workshop');
        press(row('Workshop'), ' ', { repeat: true });
        press(row('Stock room'), ' ');
        await nextTick();
        expect(picked).toEqual(['workshop']);
    });

    it('keeps Space in a running type-ahead prefix: "Stock room" is found, not selected', async () => {
        const { selected } = draw();
        row('Workshop').focus();
        press(row('Workshop'), 's');
        press(document.activeElement!, 't');
        press(document.activeElement!, 'o');
        press(document.activeElement!, 'c');
        press(document.activeElement!, 'k');
        press(document.activeElement!, ' ');
        await nextTick();
        expect(selected.value).toBeUndefined();
        expect(document.activeElement).toBe(row('Stock room'));
    });

    it('selects without a bound model, and draws the row it chose', async () => {
        const { picked } = draw({ bind: false });
        click(row('Counter'));
        await nextTick();
        expect(picked).toEqual(['counter']);
        expect(row('Counter').getAttribute('aria-selected')).toBe('true');
        expect(row('Workshop').getAttribute('aria-selected')).toBe('false');
    });

    it('keeps the tree view keys: ArrowRight opens and ArrowDown walks', async () => {
        const { open } = draw({ selected: 'workshop' });
        await nextTick();
        row('Workshop').focus();
        press(row('Workshop'), 'ArrowRight');
        await nextTick();
        expect(open.value).toEqual(['workshop']);
        press(row('Workshop'), 'ArrowDown');
        expect(document.activeElement).toBe(row('Bench'));
    });

    it('opens the folders that hold the selected row', async () => {
        const { open } = draw({ selected: 'wheels' });
        await nextTick();
        expect(open.value).toEqual(expect.arrayContaining(['workshop', 'bench']));
        expect(row('Wheels').getAttribute('aria-selected')).toBe('true');
    });

    it('draws the selected row with the current row look', async () => {
        draw({ selected: 'counter' });
        await nextTick();
        const current = row('Counter').className;
        const other = row('Workshop').className;
        expect(current).not.toBe(other);
        // The look is nav's current row: the same classes a navigation tree gives `current`.
        draw({ props: { mode: 'navigation', current: 'counter' } });
        await nextTick();
        const navigation = rows().filter(
            (el) => el.querySelector('[data-slot="tree-nav-label"]')?.textContent === 'Counter',
        )[1]!;
        expect(navigation.className).toBe(current);
    });

    it('names a folder chevron as a button out of the tab order', async () => {
        draw();
        const chevron = toggle('Workshop');
        expect(chevron.tagName).toBe('BUTTON');
        expect(chevron.getAttribute('type')).toBe('button');
        expect(chevron.getAttribute('tabindex')).toBe('-1');
        expect(chevron.hasAttribute('aria-hidden')).toBe(false);
        expect(chevron.getAttribute('aria-label')).toBe('Expand Workshop');
        click(chevron);
        await nextTick();
        expect(toggle('Workshop').getAttribute('aria-label')).toBe('Collapse Workshop');
    });

    it('opens on a chevron press without selecting, and leaves the focus on the row', async () => {
        const { open, selected, picked } = draw();
        click(toggle('Workshop'));
        await nextTick();
        expect(open.value).toEqual(['workshop']);
        expect(selected.value).toBeUndefined();
        expect(picked).toEqual([]);
        expect(document.activeElement).toBe(row('Workshop'));
        press(row('Workshop'), 'ArrowDown');
        expect(document.activeElement).toBe(row('Bench'));
    });

    it('never lets the chevron keep the focus: focus arriving there goes to the row', async () => {
        draw();
        toggle('Workshop').focus();
        expect(document.activeElement).toBe(row('Workshop'));
        press(row('Workshop'), 'ArrowDown');
        expect(document.activeElement).toBe(row('Counter'));
        const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 });
        toggle('Workshop').dispatchEvent(down);
        expect(down.defaultPrevented).toBe(true);
    });

    it('gives the chevron a 24px hit area, in a navigation tree too', async () => {
        draw();
        expect(toggle('Workshop').className).toContain('after:-inset-[4.5px]');
        draw({ props: { mode: 'navigation' } });
        const spans = [...document.querySelectorAll('span[data-slot="tree-nav-toggle"]')];
        expect(spans.length).toBeGreaterThan(0);
        for (const span of spans) expect(span.className).toContain('after:-inset-[4.5px]');
    });

    it('names a row by its label, its summed count and its end, each id once', async () => {
        draw({
            props: { sumShut: true },
            slots: {
                'row-end': ({ row: r }: { row: TreeNavRow }) =>
                    r.key === 'workshop' ? 'Open' : null,
            },
        });
        await nextTick();
        const first = rows().find((el) => el.textContent?.includes('Open'))!;
        expect(nameOf(first)).toMatch(/^Workshop \S.* Open$/);
        expect(nameOf(first)).toContain('3');
        expect(nameOf(first)).not.toMatch(/Expand|Collapse/);
        expect(first.getAttribute('aria-labelledby')!.split(' ')).toHaveLength(3);
        for (const el of rows()) expect(namedOnce(el)).toBe(true);
    });

    it('keeps the ids of two trees in one application apart', async () => {
        const Two = defineComponent({
            setup: () => () =>
                h('div', [
                    h(TreeNav, { rows: GROUPS, mode: 'select', 'aria-label': 'Groups' }),
                    h(TreeNav, { rows: GROUPS, mode: 'select', 'aria-label': 'More groups' }),
                ]),
        });
        mounted.push(mount(Two, { attachTo: document.body }));
        await nextTick();
        expect(rows()).toHaveLength(6);
        for (const el of rows()) expect(namedOnce(el)).toBe(true);
    });

    it('in the rail: rows stay aria-selected, no chevron, named by the rail name', async () => {
        draw({
            collapsed: true,
            selected: 'counter',
            slots: { icon: () => h('svg') },
        });
        await nextTick();
        expect(document.querySelector('[data-slot="tree-nav-toggle"]')).toBeNull();
        const drawn = rows();
        expect(drawn.map((el) => el.getAttribute('aria-selected'))).toEqual([
            'false',
            'true',
            'false',
        ]);
        expect(drawn.every((el) => !el.hasAttribute('aria-labelledby'))).toBe(true);
        expect(drawn[1]!.querySelector('.sr-only')?.textContent).toBe('Counter');
    });

    it("keeps the chevron's name out of the row's", async () => {
        const { open } = draw();
        open.value = ['workshop'];
        await nextTick();
        expect(nameOf(row('Workshop'))).toBe('Workshop');
        expect(nameOf(row('Bench'))).toMatch(/^Bench \S/);
        expect(nameOf(row('Bench'))).not.toMatch(/Expand|Collapse/);
    });

    it("takes the chevron's words from the label contract", () => {
        draw({ labels: de });
        expect(toggle('Workshop').getAttribute('aria-label')).toBe('Workshop aufklappen');
        draw({ labels: { treeNavExpand: 'Show {name}' } });
        expect(
            [...document.querySelectorAll('[data-slot="tree-nav-toggle"]')].map((el) =>
                el.getAttribute('aria-label'),
            ),
        ).toContain('Show Workshop');
    });
});

describe('TreeNav without mode', () => {
    it('is unchanged: aria-current, no aria-selected, links, and a hidden chevron', async () => {
        draw({ props: { mode: undefined, current: 'counter' } });
        await nextTick();
        expect(tree().hasAttribute('aria-multiselectable')).toBe(false);
        expect(document.querySelector('[aria-selected]')).toBeNull();
        expect(document.querySelector('[aria-labelledby]')).toBeNull();
        expect(row('Counter').getAttribute('aria-current')).toBe('page');
        expect(row('Counter').tagName).toBe('A');
        const chevron = toggle('Workshop');
        expect(chevron.tagName).toBe('SPAN');
        expect(chevron.getAttribute('aria-hidden')).toBe('true');
        expect(chevron.hasAttribute('aria-label')).toBe(false);
        expect(chevron.hasAttribute('tabindex')).toBe(false);
    });

    it('does not read `selected`', async () => {
        const { selected } = draw({ props: { mode: undefined }, selected: 'counter' });
        await nextTick();
        expect(document.querySelector('[aria-selected]')).toBeNull();
        click(row('Workshop'));
        await nextTick();
        expect(selected.value).toBe('counter');
    });
});

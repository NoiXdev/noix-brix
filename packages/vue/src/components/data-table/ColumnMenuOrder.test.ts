import { DEFAULT_UI_LABELS, type DataTableColumn } from '@noix-dev/brix-core';
import de from '@noix-dev/brix-core/catalogues/de.json';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { defineComponent, h, ref, type Component } from 'vue';
import { provideUiLabels } from '../../labels';
import ColumnMenu from './ColumnMenu.vue';
import DataTable from './DataTable.vue';

const COLUMNS: DataTableColumn[] = [
    { key: 'job', label: 'Job', alwaysVisible: true },
    { key: 'customer', label: 'Customer' },
    { key: 'bike', label: 'Bike' },
    { key: 'due', label: 'Due' },
    { key: 'note', label: 'Work notes', defaultVisible: false },
    { key: 'mechanic', label: 'Mechanic' },
];

const mounted: VueWrapper[] = [];
let layout: MockInstance | null = null;
afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    layout?.mockRestore();
    layout = null;
    document.body.innerHTML = '';
});

const byId = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);

describe('ColumnMenu without reorder', () => {
    it('draws the panel byte for byte as before the option existed', async () => {
        const wrapper = mount(ColumnMenu, {
            props: { columns: COLUMNS, visibleKeys: ['job', 'due', 'customer'] },
            attachTo: document.body,
        });
        mounted.push(wrapper);
        byId('column-menu-trigger')!.click();
        await flushPromises();
        expect(byId('column-menu-panel')!.outerHTML).toMatchInlineSnapshot(`
          "<div data-testid="column-menu-panel" class="w-64 max-w-full"><!-- The field's own focus indication, on the wrapper because the input draws no
                               edge of its own: \`focus-within:\`, inset, as \`IconPicker\`'s search field has
                               it. Inset for the recipe's third reason — the panel is \`overflow-y-auto\`, and
                               a scrolling axis clips the other one too, so the 4px an outset ring and its
                               gap need are not there. \`--ring\` over \`--popover\` measures 9.34 12.11 9.65
                               6.46 3.28 7.51 in the six theme/mode pairs, every one over 3:1. --><div class="border-border focus-within:ring-ring -mx-2 -mt-2 flex items-center gap-2 border-b px-2.5 py-1.5 focus-within:ring-2 focus-within:ring-inset"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="text-muted-foreground size-3.5 shrink-0"><circle cx="11" cy="11" r="7"></circle><path d="m20 20-3.5-3.5"></path></svg><input type="text" data-testid="column-menu-search" placeholder="Search…" aria-label="Search Columns" class="placeholder:text-muted-foreground min-w-0 flex-1 bg-transparent text-sm outline-none"></div><ul class="max-h-64 overflow-auto pt-1"><li><label class="hover:bg-muted flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-sm"><button data-slot="checkbox" class="flex shrink-0 items-center justify-center border border-muted-foreground transition data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=indeterminate]:border-primary data-[state=indeterminate]:bg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50 size-4 rounded" data-testid="column-menu-option-customer" role="checkbox" type="button" aria-checked="true" aria-required="false" data-state="checked"><span data-state="checked" style="pointer-events: none;" data-slot="checkbox-indicator" class="text-primary-foreground"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4 h-3.5 w-3.5"><path d="m5 12 5 5 9-10"></path></svg></span></button><!--v-if--><span class="min-w-0 flex-1 truncate">Customer</span><!--v-if--></label></li><li><label class="hover:bg-muted flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-sm"><button data-slot="checkbox" class="flex shrink-0 items-center justify-center border border-muted-foreground transition data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=indeterminate]:border-primary data-[state=indeterminate]:bg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50 size-4 rounded" data-testid="column-menu-option-bike" role="checkbox" type="button" aria-checked="false" aria-required="false" data-state="unchecked"><!----></button><!--v-if--><span class="min-w-0 flex-1 truncate">Bike</span><!--v-if--></label></li><li><label class="hover:bg-muted flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-sm"><button data-slot="checkbox" class="flex shrink-0 items-center justify-center border border-muted-foreground transition data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=indeterminate]:border-primary data-[state=indeterminate]:bg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50 size-4 rounded" data-testid="column-menu-option-due" role="checkbox" type="button" aria-checked="true" aria-required="false" data-state="checked"><span data-state="checked" style="pointer-events: none;" data-slot="checkbox-indicator" class="text-primary-foreground"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4 h-3.5 w-3.5"><path d="m5 12 5 5 9-10"></path></svg></span></button><!--v-if--><span class="min-w-0 flex-1 truncate">Due</span><!--v-if--></label></li><li><label class="hover:bg-muted flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-sm"><button data-slot="checkbox" class="flex shrink-0 items-center justify-center border border-muted-foreground transition data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=indeterminate]:border-primary data-[state=indeterminate]:bg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50 size-4 rounded" data-testid="column-menu-option-note" role="checkbox" type="button" aria-checked="false" aria-required="false" data-state="unchecked"><!----></button><!--v-if--><span class="min-w-0 flex-1 truncate">Work notes</span><span data-testid="column-menu-tag-off-note" title="Hidden by default" class="bg-muted text-muted-foreground shrink-0 rounded px-1 text-[10px] leading-4 font-medium uppercase">off</span></label></li><li><label class="hover:bg-muted flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-sm"><button data-slot="checkbox" class="flex shrink-0 items-center justify-center border border-muted-foreground transition data-[state=checked]:border-primary data-[state=checked]:bg-primary data-[state=indeterminate]:border-primary data-[state=indeterminate]:bg-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50 size-4 rounded" data-testid="column-menu-option-mechanic" role="checkbox" type="button" aria-checked="false" aria-required="false" data-state="unchecked"><!----></button><!--v-if--><span class="min-w-0 flex-1 truncate">Mechanic</span><!--v-if--></label></li><!--v-if--></ul><!-- The reason a locked row cannot be unchecked, for a reader who never hovers. --><!--v-if--><div class="border-border -mx-2 -mb-2 mt-1 flex items-center justify-between gap-2 border-t px-2.5 py-1.5 text-xs"><button type="button" data-testid="column-menu-show-all" class="text-primary-on-wash focus-visible:ring-ring focus-visible:ring-offset-background rounded font-medium outline-none hover:underline focus-visible:ring-2 focus-visible:ring-offset-2">Show all</button><button type="button" data-testid="column-menu-reset" class="text-muted-foreground hover:text-foreground focus-visible:ring-ring focus-visible:ring-offset-background rounded outline-none hover:underline focus-visible:ring-2 focus-visible:ring-offset-2">Reset</button></div></div>"
        `);
    });
});

/** Vue drops an event dispatched in the render's own tick, so every press waits on a real timer. */
const wait = (ms = 5) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function rect(left: number, top: number, width: number, height: number): DOMRect {
    const box = { left, top, width, height, right: left + width, bottom: top + height };
    return { ...box, x: left, y: top, toJSON: () => box } as DOMRect;
}

/** jsdom lays nothing out: each visible row is 28px tall from y = 100, in the order it is drawn. */
function layOut() {
    layout = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: Element,
    ) {
        const rows = [...document.querySelectorAll('[data-slot="column-menu-row"]')];
        const at = rows.indexOf(this);
        if (at >= 0) return rect(0, 100 + at * 28, 240, 28);
        if (this.getAttribute('data-slot') === 'column-menu-list') {
            return rect(0, 100, 240, rows.length * 28);
        }
        return rect(0, 0, 0, 0);
    });
}

function pointer(type: string, x: number, y: number) {
    return new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        pointerType: 'mouse',
        isPrimary: true,
        button: 0,
        buttons: type === 'pointerup' ? 0 : 1,
        clientX: x,
        clientY: y,
    });
}
async function pressAt(target: Element, x: number, y: number) {
    target.dispatchEvent(pointer('pointerdown', x, y));
    await flushPromises();
}
async function moveTo(x: number, y: number) {
    window.dispatchEvent(pointer('pointermove', x, y));
    await flushPromises();
}
async function releaseAt(x: number, y: number) {
    window.dispatchEvent(pointer('pointerup', x, y));
    await flushPromises();
}

const emitted: string[][] = [];

/** A caller that owns the visible keys and takes every new set, as the menu expects. */
const Host = defineComponent({
    props: {
        start: { type: Array as () => string[], default: () => ['job', 'due', 'customer'] },
        reorder: { type: Boolean, default: true },
    },
    setup(props, { expose }) {
        const keys = ref(props.start.slice());
        expose({ keys });
        return () =>
            h(ColumnMenu, {
                columns: COLUMNS,
                visibleKeys: keys.value,
                reorder: props.reorder,
                'onUpdate:visibleKeys': (next: string[]) => {
                    emitted.push(next);
                    keys.value = next;
                },
            });
    },
});

async function openMenu(start?: string[]) {
    emitted.length = 0;
    layOut();
    const wrapper = mount(Host, { props: start ? { start } : {}, attachTo: document.body });
    mounted.push(wrapper);
    byId('column-menu-trigger')!.click();
    await flushPromises();
    await wait();
    return wrapper as unknown as VueWrapper & { vm: { keys: string[] } };
}

const panelOpen = () => byId('column-menu-panel') !== null;
const handle = (label: string) => {
    const found = [
        ...document.querySelectorAll<HTMLElement>('[data-slot="column-menu-handle"]'),
    ].find((el) => el.getAttribute('aria-label')?.startsWith(`Reorder ${label},`));
    if (!found) throw new Error(`no handle for ${label}`);
    return found;
};
const handles = () =>
    [...document.querySelectorAll<HTMLElement>('[data-slot="column-menu-handle"]')].map(
        (el) => el.closest<HTMLElement>('[data-item]')!.dataset.item,
    );
const row = (key: string) => document.querySelector<HTMLElement>(`[data-item="${key}"]`)!;
const order = () =>
    [...document.querySelectorAll<HTMLElement>('[data-slot="column-menu-row"]')].map(
        (each) => each.dataset.item,
    );
const listed = () =>
    [...document.querySelectorAll('[data-testid^="column-menu-option-"]')].map((el) =>
        el.getAttribute('data-testid')!.replace('column-menu-option-', ''),
    );
const option = (key: string) => byId(`column-menu-option-${key}`)!;
const liveText = () =>
    document
        .querySelector('[data-slot="column-menu-live"]')!
        .textContent!.replaceAll(String.fromCharCode(0xa0), '')
        .trim();
const hint = () => document.querySelector('[data-slot="column-menu-hint"]');
const line = () => document.querySelector<HTMLElement>('[data-slot="column-menu-drop"]');
const copy = () => document.querySelector<HTMLElement>('[data-slot="column-menu-copy"]');
async function key(target: Element, name: string, init: KeyboardEventInit = {}) {
    const event = new KeyboardEvent('keydown', {
        key: name,
        bubbles: true,
        cancelable: true,
        ...init,
    });
    target.dispatchEvent(event);
    await flushPromises();
    return event;
}
async function setQuery(value: string) {
    const field = byId('column-menu-search') as HTMLInputElement;
    field.value = value;
    field.dispatchEvent(new Event('input', { bubbles: true }));
    await flushPromises();
}

describe('ColumnMenu with reorder', () => {
    it('lists the visible columns in the order of the keys, the fixed ones first, then the hidden ones', async () => {
        await openMenu(['due', 'job', 'customer']);
        expect(listed()).toEqual(['job', 'due', 'customer', 'bike', 'note', 'mechanic']);
        expect(order()).toEqual(['job', 'due', 'customer']);
    });

    it('draws a handle on every visible movable row, a lock on a fixed one and a blank on a hidden one', async () => {
        await openMenu();
        expect(handles()).toEqual(['due', 'customer']);
        const fixed = row('job').querySelector('[data-slot="column-menu-fixed"]')!;
        expect(fixed.getAttribute('aria-hidden')).toBe('true');
        expect(row('job').querySelector('[data-slot="column-menu-handle"]')).toBeNull();
        expect(option('job').getAttribute('aria-checked')).toBe('true');
        expect(option('job').hasAttribute('disabled')).toBe(true);
        const described = option('job').getAttribute('aria-describedby')!;
        expect(document.getElementById(described)!.textContent).toBe('Job, fixed in place');
        const hidden = document.querySelector('[data-slot="column-menu-hidden"]')!;
        const blanks = hidden.querySelectorAll('li > span[aria-hidden="true"]');
        expect(blanks).toHaveLength(3);
        expect(blanks[0]!.className).toBe('h-7 w-6 shrink-0');
        expect(hidden.querySelector('[data-slot="column-menu-handle"]')).toBeNull();
        // The sortable list's handle look, and the inset ring of a control in a popover panel.
        const classes = [...handle('Due').classList];
        expect(classes).toEqual(expect.arrayContaining(['h-7', 'w-6', 'text-muted-foreground']));
        expect(classes).toEqual(
            expect.arrayContaining([
                'focus-visible:ring-2',
                'focus-visible:ring-inset',
                'focus-visible:ring-ring',
            ]),
        );
        expect(classes).not.toContain('focus-visible:ring-offset-2');
        expect(handle('Due').getAttribute('aria-label')).toBe('Reorder Due, position 2 of 3');
    });

    it('appends a column turned on and drops a column turned off to the hidden ones', async () => {
        const wrapper = await openMenu();
        option('bike').click();
        await flushPromises();
        expect(emitted).toEqual([['job', 'due', 'customer', 'bike']]);
        expect(order()).toEqual(['job', 'due', 'customer', 'bike']);
        option('due').click();
        await flushPromises();
        expect(emitted[1]).toEqual(['job', 'customer', 'bike']);
        expect(listed()).toEqual(['job', 'customer', 'bike', 'due', 'note', 'mechanic']);
        // A fixed column is not toggled.
        option('job').click();
        await flushPromises();
        expect(emitted).toHaveLength(2);
        expect(wrapper.vm.keys).toEqual(['job', 'customer', 'bike']);
    });

    it('carries by the keys: lifts, moves, clamps below the fixed row and drops once', async () => {
        await openMenu(['job', 'due', 'customer', 'mechanic']);
        handle('Customer').focus();
        await key(handle('Customer'), ' ');
        expect(liveText()).toBe('Customer picked up, position 3 of 4.');
        expect(hint()!.textContent).toContain('move');
        expect(row('customer').className).toContain('ring-primary');
        await key(handle('Customer'), 'ArrowUp');
        expect(order()).toEqual(['job', 'customer', 'due', 'mechanic']);
        expect(liveText()).toBe('Position 2 of 4.');
        expect(document.activeElement).toBe(handle('Customer'));
        // Nothing is placed before the fixed row.
        await key(handle('Customer'), 'ArrowUp');
        expect(order()).toEqual(['job', 'customer', 'due', 'mechanic']);
        expect(liveText()).toBe('Position 2 of 4.');
        await key(handle('Customer'), 'Home');
        expect(order()[0]).toBe('job');
        await key(handle('Customer'), 'End');
        expect(order()).toEqual(['job', 'due', 'mechanic', 'customer']);
        expect(emitted).toEqual([]);
        await key(handle('Customer'), 'Enter');
        expect(emitted).toEqual([['job', 'due', 'mechanic', 'customer']]);
        expect(liveText()).toBe('Customer dropped at position 4 of 4.');
        expect(hint()).toBeNull();
        await wait();
        expect(document.activeElement).toBe(handle('Customer'));
    });

    it('acts once on a held Space or Enter, and a drop in place emits nothing', async () => {
        await openMenu();
        handle('Due').focus();
        await key(handle('Due'), 'Enter');
        await key(handle('Due'), 'Enter', { repeat: true });
        expect(handle('Due').getAttribute('aria-pressed')).toBe('true');
        await key(handle('Due'), ' ');
        expect(handle('Due').getAttribute('aria-pressed')).toBe('false');
        expect(emitted).toEqual([]);
    });

    it('drops on Tab, and Tab then closes the panel as it always does', async () => {
        await openMenu();
        handle('Due').focus();
        await key(handle('Due'), ' ');
        await key(handle('Due'), 'ArrowDown');
        await key(handle('Due'), 'Tab');
        expect(emitted).toEqual([['job', 'customer', 'due']]);
        expect(panelOpen()).toBe(false);
    });

    it('puts back on the first Escape with the panel left open, and the next Escape closes it', async () => {
        await openMenu();
        handle('Due').focus();
        await key(handle('Due'), ' ');
        await key(handle('Due'), 'ArrowDown');
        const first = await key(document.activeElement!, 'Escape');
        expect(first.defaultPrevented).toBe(true);
        expect(panelOpen()).toBe(true);
        expect(order()).toEqual(['job', 'due', 'customer']);
        expect(liveText()).toBe('Cancelled. Due is back at position 2 of 3.');
        expect(emitted).toEqual([]);
        window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape', bubbles: true }));
        await wait();
        await key(document.activeElement!, 'Escape');
        await wait(20);
        expect(panelOpen()).toBe(false);
        expect(emitted).toEqual([]);
    });

    it('puts back when the focus leaves the handle any other way', async () => {
        await openMenu();
        handle('Due').focus();
        await key(handle('Due'), ' ');
        await key(handle('Due'), 'ArrowDown');
        byId('column-menu-search')!.focus();
        await wait();
        await flushPromises();
        expect(order()).toEqual(['job', 'due', 'customer']);
        expect(liveText()).toBe('Cancelled. Due is back at position 2 of 3.');
        expect(emitted).toEqual([]);
    });

    it('keeps the panel arrows: they walk every control, a handle before its checkbox', async () => {
        await openMenu();
        const search = byId('column-menu-search')!;
        search.focus();
        const walk: string[] = [];
        for (let step = 0; step < 10; step += 1) {
            await key(document.activeElement!, 'ArrowDown');
            const at = document.activeElement as HTMLElement;
            walk.push(
                at.dataset.testid ??
                    `${at.dataset.slot}:${at.closest<HTMLElement>('[data-item]')?.dataset.item}`,
            );
        }
        expect(walk).toEqual([
            'column-menu-handle:due',
            'column-menu-option-due',
            'column-menu-handle:customer',
            'column-menu-option-customer',
            'column-menu-option-bike',
            'column-menu-option-note',
            'column-menu-option-mechanic',
            'column-menu-show-all',
            'column-menu-reset-order',
            'column-menu-reset',
        ]);
        // An arrow on a carried handle moves the row, not the focus.
        handle('Due').focus();
        await key(handle('Due'), ' ');
        await key(handle('Due'), 'ArrowDown');
        expect(document.activeElement).toBe(handle('Due'));
        expect(order()).toEqual(['job', 'customer', 'due']);
    });

    it('drags by a pointer: a ghost, a copy and a line, and the drop emits once', async () => {
        await openMenu(['job', 'due', 'customer', 'mechanic']);
        // Rows: job 100-128, due 128-156, customer 156-184, mechanic 184-212.
        await pressAt(handle('Due'), 10, 140);
        await moveTo(10, 143);
        expect(copy()).toBeNull();
        await moveTo(10, 200);
        expect(row('due').className).toContain('opacity-40');
        expect(copy()!.className).toContain('ring-2 ring-primary');
        expect(copy()!.getAttribute('aria-hidden')).toBe('true');
        expect(copy()!.textContent).toContain('Due');
        expect(line()!.className).toContain('bg-primary');
        expect(line()!.closest<HTMLElement>('[data-item]')!.dataset.item).toBe('mechanic');
        expect(order()).toEqual(['job', 'due', 'customer', 'mechanic']);
        expect(liveText()).toBe('Due picked up, position 2 of 4.');
        expect(emitted).toEqual([]);
        await releaseAt(10, 200);
        expect(emitted).toEqual([['job', 'customer', 'mechanic', 'due']]);
        expect(copy()).toBeNull();
        expect(line()).toBeNull();
        expect(liveText()).toBe('Due dropped at position 4 of 4.');
    });

    it('never lands a dragged row before the fixed one', async () => {
        await openMenu(['job', 'due', 'customer']);
        await pressAt(handle('Customer'), 10, 170);
        await moveTo(10, 101);
        await releaseAt(10, 101);
        expect(emitted).toEqual([['job', 'customer', 'due']]);
    });

    it('puts a dragged row back on Escape and keeps the panel open', async () => {
        await openMenu();
        await pressAt(handle('Due'), 10, 140);
        await moveTo(10, 175);
        await key(document.activeElement!, 'Escape');
        expect(panelOpen()).toBe(true);
        expect(copy()).toBeNull();
        expect(liveText()).toBe('Cancelled. Due is back at position 2 of 3.');
        window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape', bubbles: true }));
        await releaseAt(10, 175);
        expect(emitted).toEqual([]);
        await wait();
        await key(document.activeElement!, 'Escape');
        await wait(20);
        expect(panelOpen()).toBe(false);
    });

    it('draws no handle while the search field holds text, and typing puts a carry back', async () => {
        await openMenu();
        handle('Due').focus();
        await key(handle('Due'), ' ');
        await key(handle('Due'), 'ArrowDown');
        await setQuery('u');
        expect(document.querySelector('[data-slot="column-menu-handle"]')).toBeNull();
        expect(listed()).toEqual(['due', 'customer']);
        expect(liveText()).toBe('Cancelled. Due is back at position 2 of 3.');
        expect(emitted).toEqual([]);
        await setQuery('zzz');
        expect(byId('column-menu-empty')!.textContent).toContain('No matches');
        await setQuery('');
        expect(order()).toEqual(['job', 'due', 'customer']);
        expect(handles()).toEqual(['due', 'customer']);
    });

    it('offers "Reset order" only while the order differs, and it emits the definition order', async () => {
        const wrapper = await openMenu(['job', 'customer', 'due']);
        expect(byId('column-menu-reset-order')).toBeNull();
        wrapper.vm.keys = ['job', 'due', 'customer'];
        await flushPromises();
        expect(byId('column-menu-reset-order')!.textContent!.trim()).toBe('Reset order');
        byId('column-menu-reset-order')!.click();
        await flushPromises();
        expect(emitted).toEqual([['job', 'customer', 'due']]);
        expect(byId('column-menu-reset-order')).toBeNull();
    });

    it('keeps the carry on its column while the caller hands over a new array', async () => {
        const wrapper = await openMenu();
        handle('Due').focus();
        await key(handle('Due'), ' ');
        await key(handle('Due'), 'ArrowDown');
        wrapper.vm.keys = ['job', 'due', 'customer', 'bike'];
        await flushPromises();
        expect(order()).toEqual(['job', 'customer', 'due', 'bike']);
        await key(handle('Due'), ' ');
        expect(emitted).toEqual([['job', 'customer', 'due', 'bike']]);
    });

    it('takes every word from the contract, and the catalogue carries the German ones', async () => {
        layOut();
        const wrapper = mount(
            defineComponent({
                setup() {
                    provideUiLabels({
                        tableColumnsResetOrder: 'Order as defined',
                        sortableListHandle: 'Move {label} ({position}/{count})',
                        sortableListPickedUp: 'Took {label}',
                    });
                    return () =>
                        h(ColumnMenu, {
                            columns: COLUMNS,
                            visibleKeys: ['job', 'due', 'customer'],
                            reorder: true,
                        });
                },
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        byId('column-menu-trigger')!.click();
        await flushPromises();
        await wait();
        expect(byId('column-menu-reset-order')!.textContent!.trim()).toBe('Order as defined');
        const grip = document.querySelector<HTMLElement>('[data-slot="column-menu-handle"]')!;
        expect(grip.getAttribute('aria-label')).toBe('Move Due (2/3)');
        grip.focus();
        await key(grip, ' ');
        expect(liveText()).toBe('Took Due');
        expect(DEFAULT_UI_LABELS.tableColumnsResetOrder).toBe('Reset order');
        expect(de.tableColumnsResetOrder).toBe('Reihenfolge zurücksetzen');
    });
});

describe('DataTable with columnReorder', () => {
    const tableColumns: DataTableColumn[] = [
        { key: 'customer', label: 'Customer' },
        { key: 'bike', label: 'Bike' },
        { key: 'due', label: 'Due' },
    ];
    const rows = [{ id: 1042, customer: 'Ada', bike: 'Gravel', due: 'Friday' }];

    function mountTable(props: Record<string, unknown>) {
        layOut();
        const wrapper = mount(DataTable as Component, {
            props: {
                columns: tableColumns,
                rows,
                rowKey: (r: { id: number }) => r.id,
                sort: null,
                ...props,
            },
            attachTo: document.body,
        });
        mounted.push(wrapper);
        return wrapper;
    }
    const heads = () =>
        [...document.querySelectorAll('thead th')].map((th) => th.textContent!.trim());

    it('passes the option on to its column menu, and the bound table draws the order it is given', async () => {
        const wrapper = mountTable({
            columnReorder: true,
            columnOrder: 'visibleKeys',
            visibleKeys: ['due', 'customer'],
        });
        byId('column-menu-trigger')!.click();
        await flushPromises();
        await wait();
        expect(handles()).toEqual(['due', 'customer']);
        handle('Due').focus();
        await key(handle('Due'), ' ');
        await key(handle('Due'), 'ArrowDown');
        await key(handle('Due'), ' ');
        expect(wrapper.emitted('update:visibleKeys')).toEqual([[['customer', 'due']]]);
    });

    it('holds the order itself while its visible keys are unbound', async () => {
        mountTable({ columnReorder: true, columnOrder: 'visibleKeys' });
        expect(heads()).toEqual(['Customer', 'Bike', 'Due']);
        byId('column-menu-trigger')!.click();
        await flushPromises();
        await wait();
        handle('Due').focus();
        await key(handle('Due'), ' ');
        await key(handle('Due'), 'Home');
        await key(handle('Due'), ' ');
        expect(heads()).toEqual(['Due', 'Customer', 'Bike']);
        byId('column-menu-reset')!.click();
        await flushPromises();
        expect(heads()).toEqual(['Customer', 'Bike', 'Due']);
    });

    it('warns once in development when the table draws the definition order', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        try {
            const wrapper = mountTable({ columnReorder: true });
            await wrapper.setProps({ rows: [...rows] });
            const calls = warn.mock.calls.filter((call) =>
                String(call[0]).includes('columnReorder'),
            );
            expect(calls).toHaveLength(1);
            expect(String(calls[0]![0])).toContain("columnOrder: 'visibleKeys'");
        } finally {
            warn.mockRestore();
        }
    });

    it('draws no handle and does not warn without the option', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        try {
            mountTable({ columnOrder: 'visibleKeys', visibleKeys: ['due', 'customer'] });
            byId('column-menu-trigger')!.click();
            await flushPromises();
            expect(document.querySelector('[data-slot="column-menu-handle"]')).toBeNull();
            expect(warn).not.toHaveBeenCalled();
        } finally {
            warn.mockRestore();
        }
    });
});

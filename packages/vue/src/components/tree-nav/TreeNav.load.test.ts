import { moveTreeNavRow } from '@noix-dev/brix-core';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';
import { NAV_COLLAPSED } from '../nav/navRegistry';
import TreeNav from './TreeNav.vue';
import type { TreeNavRow } from './types';

// The parts store, as the approved page draws it: Brakes, Wheels and Tyres and tubes not loaded.
const STORE: TreeNavRow[] = [
    { key: 'brakes', label: 'Brakes', unloaded: true },
    { key: 'drivetrain', label: 'Drivetrain' },
    { key: 'chains', parentKey: 'drivetrain', label: 'Chains' },
    { key: 'wheels', label: 'Wheels', unloaded: true, count: 3 },
    { key: 'tyres', label: 'Tyres and tubes', unloaded: true },
];
const PADS: TreeNavRow[] = [
    { key: 'pads', parentKey: 'brakes', label: 'Brake pads' },
    { key: 'discs', parentKey: 'brakes', label: 'Discs' },
];

const mounted: VueWrapper[] = [];
afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    vi.useRealTimers();
    document.body.innerHTML = '';
});

/** A caller that owns the rows and the open folders, and keeps every key it is asked for. */
function draw(
    props: Record<string, unknown> = {},
    opened: string[] = [],
    provide: Record<symbol, unknown> = {},
) {
    const rows = ref(STORE.slice());
    const open = ref<string[]>(opened);
    const asked: string[] = [];
    const Host = defineComponent({
        setup() {
            return () =>
                h(TreeNav, {
                    rows: rows.value,
                    'aria-label': 'Parts store',
                    ...props,
                    open: open.value,
                    'onUpdate:open': (next: string[]) => {
                        open.value = next;
                    },
                    'onLoad-children': (key: string) => asked.push(key),
                });
        },
    });
    const wrapper = mount(Host, { attachTo: document.body, global: { provide } });
    mounted.push(wrapper);
    /** Writes one row as the caller's answer would. */
    const patch = (key: string, change: Partial<TreeNavRow>) => {
        rows.value = rows.value.map((row) => (row.key === key ? { ...row, ...change } : row));
    };
    return { rows, open, asked, patch };
}

const row = (name: string): HTMLElement => {
    const found = [...document.querySelectorAll<HTMLElement>('[data-slot="tree-nav-row"]')].find(
        (el) => el.querySelector('[data-slot="tree-nav-label"]')?.textContent === name,
    );
    if (found === undefined) throw new Error(`no row named ${name}`);
    return found;
};
const failedRow = () =>
    document.querySelector<HTMLElement>('[data-slot="tree-nav-row"][data-state="failed"]');
const status = () => document.querySelector('[data-slot="tree-nav-status"]')!.textContent!.trim();
const press = (el: Element, key: string, init: KeyboardEventInit = {}): KeyboardEvent => {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
    el.dispatchEvent(event);
    return event;
};
function drag(type: string, el: Element): Event {
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'dataTransfer', {
        value: { dropEffect: 'move', types: ['text/plain'], getData: () => 'Rim tape' },
    });
    Object.defineProperty(event, 'relatedTarget', { value: null });
    el.dispatchEvent(event);
    return event;
}
const settle = async (): Promise<void> => {
    await flushPromises();
    await nextTick();
};

describe('TreeNav folders that load their children', () => {
    // Fails if: a folder the rows do not hold children for is drawn as a leaf, or asked at mount.
    it('draws an unloaded folder shut with its chevron, and asks nothing until it opens', async () => {
        const { asked } = draw();
        await settle();
        const brakes = row('Brakes');
        expect(brakes.getAttribute('aria-expanded')).toBe('false');
        expect(brakes.querySelector('[data-slot="tree-nav-toggle"]')).not.toBeNull();
        expect(asked).toEqual([]);
        // The status region is there from the start, empty and polite.
        const region = document.querySelector('[data-slot="tree-nav-status"]')!;
        expect(region.getAttribute('role')).toBe('status');
        expect(region.getAttribute('aria-live')).toBe('polite');
        expect(status()).toBe('');
    });

    // Fails if: opening asks twice, draws an empty group, or moves the focus.
    it('opens at once, asks once and shows the spinner while the children load', async () => {
        const { asked, open } = draw();
        await settle();
        const brakes = row('Brakes');
        brakes.focus();
        expect(press(brakes, 'ArrowRight').defaultPrevented).toBe(true);
        await settle();
        expect(open.value).toEqual(['brakes']);
        expect(asked).toEqual(['brakes']);
        expect(brakes.getAttribute('aria-expanded')).toBe('true');
        expect(brakes.getAttribute('aria-busy')).toBe('true');
        expect(brakes.getAttribute('aria-owns')).toBeNull();
        expect(
            brakes.querySelector('[data-slot="tree-nav-toggle"] [data-slot="spinner"]'),
        ).not.toBeNull();
        expect(brakes.parentElement!.querySelector('[data-slot="tree-nav-group"]')).toBeNull();
        // Nothing to enter yet: the key is the tree's and does nothing.
        expect(press(brakes, 'ArrowRight').defaultPrevented).toBe(true);
        await settle();
        expect(document.activeElement).toBe(brakes);
        expect(asked).toEqual(['brakes']);
    });

    // Fails if: the result is not said at once, or the focus follows the rows that arrive.
    it('draws the children that arrive and says how many, the focus left where it was', async () => {
        const { rows, patch } = draw({}, ['brakes']);
        await settle();
        row('Wheels').focus();
        rows.value = [...rows.value, ...PADS];
        patch('brakes', { unloaded: false });
        await settle();
        const brakes = row('Brakes');
        expect(brakes.getAttribute('aria-busy')).toBeNull();
        expect(brakes.querySelector('[data-slot="spinner"]')).toBeNull();
        expect(row('Discs').getAttribute('aria-level')).toBe('2');
        expect(status()).toBe('Sub-folders of Brakes: 2');
        expect(document.activeElement).toBe(row('Wheels'));
    });

    // Fails if: an empty answer leaves an open folder with nothing in it.
    it('turns a folder that holds nothing into a row with no children, and says so', async () => {
        const { patch } = draw({}, ['tyres']);
        await settle();
        patch('tyres', { unloaded: false });
        await settle();
        const tyres = row('Tyres and tubes');
        expect(tyres.getAttribute('aria-expanded')).toBeNull();
        expect(tyres.querySelector('[data-slot="tree-nav-toggle-spacer"]')).not.toBeNull();
        expect(status()).toBe('Tyres and tubes has no sub-folders');
    });

    // Fails if: "Loading" is said for a quick load, or never for a slow one.
    it('says "Loading {name}…" only when the folder still loads after a second', async () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        const { rows, patch } = draw();
        await nextTick();
        row('Brakes').querySelector<HTMLElement>('[data-slot="tree-nav-toggle"]')!.click();
        await nextTick();
        vi.advanceTimersByTime(999);
        expect(status()).toBe('');
        vi.advanceTimersByTime(1);
        await nextTick();
        expect(status()).toBe('Loading Brakes…');
        // A quick load says its result alone.
        row('Wheels').querySelector<HTMLElement>('[data-slot="tree-nav-toggle"]')!.click();
        await nextTick();
        vi.advanceTimersByTime(400);
        patch('wheels', { unloaded: false });
        rows.value = [...rows.value, { key: 'rims', parentKey: 'wheels', label: 'Rims' }];
        await nextTick();
        vi.advanceTimersByTime(2000);
        await nextTick();
        expect(status()).toBe('Sub-folders of Wheels: 1');
    });

    // Fails if: the failed row is missing, a child of the tree that is not a treeitem, or red.
    it('draws a failed load as a treeitem one level down, and says it at once', async () => {
        const { patch } = draw({}, ['brakes']);
        await settle();
        const brakes = row('Brakes');
        brakes.focus();
        patch('brakes', { loadError: true });
        await settle();
        const failed = failedRow()!;
        expect(failed.getAttribute('role')).toBe('treeitem');
        expect(failed.getAttribute('aria-level')).toBe('2');
        expect(failed.getAttribute('aria-setsize')).toBe('1');
        expect(failed.getAttribute('aria-posinset')).toBe('1');
        expect(failed.getAttribute('aria-expanded')).toBeNull();
        expect(failed.closest('[data-slot="tree-nav-group"]')).not.toBeNull();
        expect(failed.textContent).toBe('Could not be loadedTry again');
        expect(failed.querySelector('[data-slot="tree-nav-icon"]')!.className).toContain(
            'text-destructive',
        );
        expect(brakes.getAttribute('aria-busy')).toBeNull();
        expect(brakes.querySelector('[data-slot="spinner"]')).toBeNull();
        expect(status()).toBe('Brakes could not be loaded');
        expect(document.activeElement).toBe(brakes);
        // The caller's words replace the first line and are said.
        patch('brakes', { loadError: undefined });
        await settle();
        patch('brakes', { loadError: 'The stock list did not answer' });
        await settle();
        expect(failedRow()!.textContent).toBe('The stock list did not answerTry again');
        expect(status()).toBe('Brakes: The stock list did not answer');
    });

    // Fails if: the failed row is out of the arrow sequence, or Try again leaves the focus on it.
    it('walks into the failed row, and Enter or a press asks again with the focus on the folder', async () => {
        const { asked, patch } = draw({}, ['brakes']);
        await settle();
        patch('brakes', { loadError: true });
        await settle();
        const brakes = row('Brakes');
        brakes.focus();
        press(brakes, 'ArrowRight');
        await settle();
        expect(document.activeElement).toBe(failedRow());
        press(failedRow()!, 'ArrowDown');
        await settle();
        expect(document.activeElement).toBe(row('Drivetrain'));
        press(row('Drivetrain'), 'ArrowUp');
        await settle();
        expect(document.activeElement).toBe(failedRow());
        expect(press(failedRow()!, 'Enter').defaultPrevented).toBe(true);
        await settle();
        expect(document.activeElement).toBe(brakes);
        expect(asked).toEqual(['brakes', 'brakes']);
        failedRow()!.click();
        await settle();
        expect(asked).toEqual(['brakes', 'brakes', 'brakes']);
        // The caller clears the error: the failed row leaves and the spinner turns again.
        patch('brakes', { loadError: undefined });
        await settle();
        expect(failedRow()).toBeNull();
        expect(brakes.getAttribute('aria-busy')).toBe('true');
        expect(document.activeElement).toBe(brakes);
    });

    // Fails if: a failed row the caller clears while it holds the focus drops it.
    it('hands the focus to the folder when a focused failed row leaves', async () => {
        const { patch } = draw({}, ['brakes']);
        await settle();
        patch('brakes', { loadError: true });
        await settle();
        failedRow()!.focus();
        patch('brakes', { loadError: undefined });
        await settle();
        await settle();
        expect(document.activeElement).toBe(row('Brakes'));
    });

    // Fails if: the failed row opens a menu, takes a drop or is found by type-ahead.
    it('gives the failed row no menu, no drop and no name to type', async () => {
        const canDrop = vi.fn(() => true);
        const { patch } = draw(
            { actions: () => [{ label: 'Rename', handler: () => {} }], canDrop },
            ['brakes'],
        );
        await settle();
        patch('brakes', { loadError: true });
        await settle();
        const failed = failedRow()!;
        failed.focus();
        press(failed, 'F10', { shiftKey: true });
        await settle();
        expect(document.querySelector('[role="menuitem"]')).toBeNull();
        drag('dragenter', failed);
        expect(drag('dragover', failed).defaultPrevented).toBe(false);
        expect(canDrop).not.toHaveBeenCalled();
        failed.focus();
        press(failed, 'w');
        await settle();
        expect(document.activeElement).toBe(row('Wheels'));
    });

    // Fails if: * opens the unloaded siblings without asking for them.
    it('opens every shut sibling on * and asks for each one not loaded, at once', async () => {
        const { asked, open } = draw();
        await settle();
        row('Drivetrain').focus();
        press(row('Drivetrain'), '*');
        await settle();
        expect(open.value).toEqual(['brakes', 'drivetrain', 'wheels', 'tyres']);
        expect(asked).toEqual(['brakes', 'wheels', 'tyres']);
    });

    // Fails if: an open folder at mount waits for a press, or the tree asks again on a re-render.
    it('asks for a folder open at mount at once, and once per opening', async () => {
        const { asked, open, rows } = draw({}, ['wheels']);
        await settle();
        expect(asked).toEqual(['wheels']);
        rows.value = [...rows.value];
        await settle();
        expect(asked).toEqual(['wheels']);
        open.value = [];
        await settle();
        expect(asked).toEqual(['wheels']);
        open.value = ['wheels'];
        await settle();
        expect(asked).toEqual(['wheels', 'wheels']);
    });

    // Fails if: shutting a loading folder cancels, or rows that arrive under it are dropped.
    it('cancels nothing when a loading folder shuts, and holds what arrives for its next opening', async () => {
        const { asked, open, rows, patch } = draw({}, ['brakes']);
        await settle();
        row('Brakes').querySelector<HTMLElement>('[data-slot="tree-nav-toggle"]')!.click();
        await settle();
        expect(open.value).toEqual([]);
        rows.value = [...rows.value, ...PADS];
        patch('brakes', { unloaded: false });
        await settle();
        expect(status()).toBe('');
        open.value = ['brakes'];
        await settle();
        expect(row('Discs')).toBeTruthy();
        expect(asked).toEqual(['brakes']);
    });

    // Fails if: a drag resting on an unloaded folder never opens it.
    it('opens an unloaded folder a drag rests on, and asks for its children', async () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        const { asked, open } = draw({ canDrop: () => true });
        await nextTick();
        drag('dragenter', row('Wheels'));
        drag('dragover', row('Wheels'));
        vi.advanceTimersByTime(700);
        await nextTick();
        await nextTick();
        expect(open.value).toEqual(['wheels']);
        expect(asked).toEqual(['wheels']);
        expect(row('Wheels').getAttribute('data-slot')).toBe('tree-nav-row');
        expect(row('Wheels').className).toContain('bg-primary/10');
    });

    // Fails if: a keyboard carry puts a row into a folder whose children are not loaded.
    it('never carries a row into a folder that waits for its children', async () => {
        const { rows } = draw({ movable: true });
        rows.value = [...rows.value, { key: 'tools', label: 'Tools' }];
        await settle();
        row('Tools').focus();
        press(row('Tools'), 'F10', { shiftKey: true });
        await settle();
        const move = document.querySelector<HTMLElement>('[data-testid="tree-nav-move"]')!;
        move.focus();
        press(move, 'Enter');
        await settle();
        // Tyres and tubes, the row above, waits: ArrowRight stays at the top.
        press(row('Tools'), 'ArrowRight');
        await settle();
        expect(row('Tools').getAttribute('aria-level')).toBe('1');
    });

    // Fails if: the rail asks for children: it draws the top rows flat and opens nothing.
    it('asks for nothing in the rail, and for a folder opened there when the column returns', async () => {
        const rail = ref(true);
        const { asked } = draw({ icon: undefined }, ['brakes'], {
            [NAV_COLLAPSED as symbol]: rail,
        });
        await settle();
        expect(asked).toEqual([]);
        rail.value = false;
        await settle();
        expect(asked).toEqual(['brakes']);
    });

    // Fails if: going to the rail and back asks again for a folder that loads, retries a failed
    // one without Try again, or loses an answer that came while the column was a rail.
    it('freezes the loads in the rail, and says on the way back what arrived meanwhile', async () => {
        const rail = ref(false);
        const { asked, patch, rows } = draw({ icon: undefined }, ['brakes', 'wheels'], {
            [NAV_COLLAPSED as symbol]: rail,
        });
        await settle();
        patch('brakes', { loadError: true });
        await settle();
        expect(asked).toEqual(['brakes', 'wheels']);
        rail.value = true;
        await settle();
        rows.value = [
            ...rows.value.map((each) =>
                each.key === 'wheels' ? { ...each, unloaded: false } : each,
            ),
            { key: 'rims', parentKey: 'wheels', label: 'Rims' },
        ];
        await settle();
        rail.value = false;
        await settle();
        expect(asked).toEqual(['brakes', 'wheels']);
        expect(failedRow()).not.toBeNull();
        expect(status()).toBe('Sub-folders of Wheels: 1');
    });

    // Fails if: a folder the caller left flagged starts loading again when its children leave.
    it('does not ask again in the same opening when an answered folder’s children all leave', async () => {
        const { asked, rows, open } = draw({}, ['brakes']);
        await settle();
        // The caller answers with the children and leaves the flag on.
        rows.value = [...rows.value, { key: 'pads', parentKey: 'brakes', label: 'Brake pads' }];
        await settle();
        expect(status()).toBe('Sub-folders of Brakes: 1');
        // The last child is moved out to the top.
        rows.value = moveTreeNavRow(rows.value, { key: 'pads', parentKey: null, index: 0 });
        await settle();
        const brakes = row('Brakes');
        expect(asked).toEqual(['brakes']);
        expect(brakes.getAttribute('aria-busy')).toBeNull();
        expect(brakes.querySelector('[data-slot="spinner"]')).toBeNull();
        expect(brakes.parentElement!.querySelector('[data-slot="tree-nav-group"]')).toBeNull();
        // Shut and opened again, the flagged folder is asked again.
        open.value = [];
        await settle();
        open.value = ['brakes'];
        await settle();
        expect(asked).toEqual(['brakes', 'brakes']);
        expect(row('Brakes').getAttribute('aria-busy')).toBe('true');
    });

    // Fails if: a clock outlives the tree.
    it('stops its clocks when the tree goes', async () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        draw({}, ['brakes']);
        await settle();
        expect(vi.getTimerCount()).toBeGreaterThan(0);
        mounted.splice(0).forEach((wrapper) => wrapper.unmount());
        expect(vi.getTimerCount()).toBe(0);
    });

    // Fails if: a folder whose key changes keeps the old clock, or the new key is never asked.
    it('stops the old clock and asks for the new key when a loading folder’s key changes', async () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        const { asked, rows, open } = draw({}, ['brakes']);
        await settle();
        vi.advanceTimersByTime(500);
        rows.value = rows.value.map((each) =>
            each.key === 'brakes' ? { ...each, key: 'brakes-2' } : each,
        );
        open.value = ['brakes-2'];
        await settle();
        expect(asked).toEqual(['brakes', 'brakes-2']);
        vi.advanceTimersByTime(600);
        await settle();
        expect(status()).toBe('');
        vi.advanceTimersByTime(400);
        await settle();
        expect(status()).toBe('Loading Brakes…');
    });
});

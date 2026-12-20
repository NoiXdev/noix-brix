import { moveTreeNavRow } from '@noix-dev/brix-core';
import { act, cleanup, render } from '@testing-library/react';
import { StrictMode, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NAV_COLLAPSED } from '../nav/navRegistry';
import { TreeNav, type TreeNavProps } from './TreeNav';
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

afterEach(() => {
    cleanup();
    vi.useRealTimers();
    document.body.innerHTML = '';
});

/** A caller that owns the rows and the open folders, and keeps every key it is asked for. */
function draw(
    props: Partial<TreeNavProps> = {},
    opened: string[] = [],
    rail?: { value: boolean },
    strict = false,
) {
    const asked: string[] = [];
    const open = { value: opened };
    let latest = STORE.slice();
    let setRows: (next: TreeNavRow[]) => void = () => undefined;
    let setOpenList: (next: string[]) => void = () => undefined;
    let setRail: (next: boolean) => void = () => undefined;
    function Host() {
        const [rows, set] = useState(latest);
        const [value, setOpen] = useState<string[]>(opened);
        const [collapsed, setCollapsed] = useState(rail?.value ?? false);
        open.value = value;
        latest = rows;
        setRows = set;
        setOpenList = setOpen;
        setRail = setCollapsed;
        return (
            <NAV_COLLAPSED value={collapsed}>
                <TreeNav
                    rows={rows}
                    aria-label="Parts store"
                    {...props}
                    open={value}
                    onOpenChange={setOpen}
                    onLoadChildren={(key) => asked.push(key)}
                />
            </NAV_COLLAPSED>
        );
    }
    const view = render(
        strict ? (
            <StrictMode>
                <Host />
            </StrictMode>
        ) : (
            <Host />
        ),
    );
    /** Writes one row as the caller's answer would. */
    const patch = (key: string, change: Partial<TreeNavRow>) =>
        act(() => setRows(latest.map((row) => (row.key === key ? { ...row, ...change } : row))));
    return {
        asked,
        open,
        patch,
        setRows: (next: (rows: TreeNavRow[]) => TreeNavRow[]) => act(() => setRows(next(latest))),
        setOpen: (next: string[]) => act(() => setOpenList(next)),
        setRail: (next: boolean) => act(() => setRail(next)),
        unmount: () => view.unmount(),
    };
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
    act(() => {
        el.dispatchEvent(event);
    });
    return event;
};
const click = (el: Element) =>
    act(() => {
        (el as HTMLElement).click();
    });
const focus = (el: HTMLElement) =>
    act(() => {
        el.focus();
    });
function drag(type: string, el: Element): Event {
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'dataTransfer', {
        value: { dropEffect: 'move', types: ['text/plain'], getData: () => 'Rim tape' },
    });
    Object.defineProperty(event, 'relatedTarget', { value: null });
    act(() => {
        el.dispatchEvent(event);
    });
    return event;
}
const toggle = (name: string) =>
    row(name).querySelector<HTMLElement>('[data-slot="tree-nav-toggle"]')!;

describe('TreeNav folders that load their children', () => {
    // Fails if: a folder the rows do not hold children for is drawn as a leaf, or asked at mount.
    it('draws an unloaded folder shut with its chevron, and asks nothing until it opens', () => {
        const { asked } = draw();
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
    it('opens at once, asks once and shows the spinner while the children load', () => {
        const { asked, open } = draw();
        const brakes = row('Brakes');
        focus(brakes);
        expect(press(brakes, 'ArrowRight').defaultPrevented).toBe(true);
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
        expect(document.activeElement).toBe(brakes);
        expect(asked).toEqual(['brakes']);
    });

    // Fails if: the result is not said at once, or the focus follows the rows that arrive.
    it('draws the children that arrive and says how many, the focus left where it was', () => {
        const { setRows } = draw({}, ['brakes']);
        focus(row('Wheels'));
        setRows((rows) => [
            ...rows.map((each) => (each.key === 'brakes' ? { ...each, unloaded: false } : each)),
            ...PADS,
        ]);
        const brakes = row('Brakes');
        expect(brakes.getAttribute('aria-busy')).toBeNull();
        expect(brakes.querySelector('[data-slot="spinner"]')).toBeNull();
        expect(row('Discs').getAttribute('aria-level')).toBe('2');
        expect(status()).toBe('Sub-folders of Brakes: 2');
        expect(document.activeElement).toBe(row('Wheels'));
    });

    // Fails if: an empty answer leaves an open folder with nothing in it.
    it('turns a folder that holds nothing into a row with no children, and says so', () => {
        const { patch } = draw({}, ['tyres']);
        patch('tyres', { unloaded: false });
        const tyres = row('Tyres and tubes');
        expect(tyres.getAttribute('aria-expanded')).toBeNull();
        expect(tyres.querySelector('[data-slot="tree-nav-toggle-spacer"]')).not.toBeNull();
        expect(status()).toBe('Tyres and tubes has no sub-folders');
    });

    // Fails if: "Loading" is said for a quick load, or never for a slow one.
    it('says "Loading {name}…" only when the folder still loads after a second', () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        const { setRows } = draw();
        click(toggle('Brakes'));
        act(() => vi.advanceTimersByTime(999));
        expect(status()).toBe('');
        act(() => vi.advanceTimersByTime(1));
        expect(status()).toBe('Loading Brakes…');
        // A quick load says its result alone.
        click(toggle('Wheels'));
        act(() => vi.advanceTimersByTime(400));
        setRows((rows) => [
            ...rows.map((each) => (each.key === 'wheels' ? { ...each, unloaded: false } : each)),
            { key: 'rims', parentKey: 'wheels', label: 'Rims' },
        ]);
        act(() => vi.advanceTimersByTime(2000));
        expect(status()).toBe('Sub-folders of Wheels: 1');
    });

    // Fails if: the failed row is missing, a child of the tree that is not a treeitem, or red.
    it('draws a failed load as a treeitem one level down, and says it at once', () => {
        const { patch } = draw({}, ['brakes']);
        const brakes = row('Brakes');
        focus(brakes);
        patch('brakes', { loadError: true });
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
        patch('brakes', { loadError: 'The stock list did not answer' });
        expect(failedRow()!.textContent).toBe('The stock list did not answerTry again');
        expect(status()).toBe('Brakes: The stock list did not answer');
    });

    // Fails if: the failed row is out of the arrow sequence, or Try again leaves the focus on it.
    it('walks into the failed row, and Enter or a press asks again with the focus on the folder', () => {
        const { asked, patch } = draw({}, ['brakes']);
        patch('brakes', { loadError: true });
        const brakes = row('Brakes');
        focus(brakes);
        press(brakes, 'ArrowRight');
        expect(document.activeElement).toBe(failedRow());
        press(failedRow()!, 'ArrowDown');
        expect(document.activeElement).toBe(row('Drivetrain'));
        press(row('Drivetrain'), 'ArrowUp');
        expect(document.activeElement).toBe(failedRow());
        expect(press(failedRow()!, 'Enter').defaultPrevented).toBe(true);
        expect(document.activeElement).toBe(brakes);
        expect(asked).toEqual(['brakes', 'brakes']);
        click(failedRow()!);
        expect(asked).toEqual(['brakes', 'brakes', 'brakes']);
        // The caller clears the error: the failed row leaves and the spinner turns again.
        patch('brakes', { loadError: undefined });
        expect(failedRow()).toBeNull();
        expect(brakes.getAttribute('aria-busy')).toBe('true');
        expect(document.activeElement).toBe(brakes);
    });

    // Fails if: a failed row the caller clears while it holds the focus drops it.
    it('hands the focus to the folder when a focused failed row leaves', () => {
        const { patch } = draw({}, ['brakes']);
        patch('brakes', { loadError: true });
        focus(failedRow()!);
        patch('brakes', { loadError: undefined });
        expect(document.activeElement).toBe(row('Brakes'));
    });

    // Fails if: the failed row opens a menu, takes a drop or is found by type-ahead.
    it('gives the failed row no menu, no drop and no name to type', () => {
        const canDrop = vi.fn(() => true);
        const { patch } = draw(
            { actions: () => [{ label: 'Rename', handler: () => {} }], canDrop },
            ['brakes'],
        );
        patch('brakes', { loadError: true });
        const failed = failedRow()!;
        focus(failed);
        press(failed, 'F10', { shiftKey: true });
        expect(document.querySelector('[role="menuitem"]')).toBeNull();
        drag('dragenter', failed);
        expect(drag('dragover', failed).defaultPrevented).toBe(false);
        expect(canDrop).not.toHaveBeenCalled();
        focus(failed);
        press(failed, 'w');
        expect(document.activeElement).toBe(row('Wheels'));
    });

    // Fails if: * opens the unloaded siblings without asking for them.
    it('opens every shut sibling on * and asks for each one not loaded, at once', () => {
        const { asked, open } = draw();
        focus(row('Drivetrain'));
        press(row('Drivetrain'), '*');
        expect(open.value).toEqual(['brakes', 'drivetrain', 'wheels', 'tyres']);
        expect(asked).toEqual(['brakes', 'wheels', 'tyres']);
    });

    // Fails if: an open folder at mount waits for a press, or the tree asks again on a re-render.
    it('asks for a folder open at mount at once, and once per opening', () => {
        const { asked, setRows, setOpen } = draw({}, ['wheels']);
        expect(asked).toEqual(['wheels']);
        setRows((rows) => [...rows]);
        expect(asked).toEqual(['wheels']);
        setOpen([]);
        expect(asked).toEqual(['wheels']);
        setOpen(['wheels']);
        expect(asked).toEqual(['wheels', 'wheels']);
    });

    // Fails if: shutting a loading folder cancels, or rows that arrive under it are dropped.
    it('cancels nothing when a loading folder shuts, and holds what arrives for its next opening', () => {
        const { asked, open, setRows, setOpen } = draw({}, ['brakes']);
        click(toggle('Brakes'));
        expect(open.value).toEqual([]);
        setRows((rows) => [
            ...rows.map((each) => (each.key === 'brakes' ? { ...each, unloaded: false } : each)),
            ...PADS,
        ]);
        expect(status()).toBe('');
        setOpen(['brakes']);
        expect(row('Discs')).toBeTruthy();
        expect(asked).toEqual(['brakes']);
    });

    // Fails if: a drag resting on an unloaded folder never opens it.
    it('opens an unloaded folder a drag rests on, and asks for its children', () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        const { asked, open } = draw({ canDrop: () => true });
        drag('dragenter', row('Wheels'));
        drag('dragover', row('Wheels'));
        act(() => vi.advanceTimersByTime(700));
        expect(open.value).toEqual(['wheels']);
        expect(asked).toEqual(['wheels']);
        expect(row('Wheels').className).toContain('bg-primary/10');
    });

    // Fails if: a keyboard carry puts a row into a folder whose children are not loaded.
    it('never carries a row into a folder that waits for its children', () => {
        const { setRows } = draw({ movable: true });
        setRows((rows) => [...rows, { key: 'tools', label: 'Tools' }]);
        focus(row('Tools'));
        press(row('Tools'), 'F10', { shiftKey: true });
        const move = document.querySelector<HTMLElement>('[data-testid="tree-nav-move"]')!;
        focus(move);
        press(move, 'Enter');
        // Tyres and tubes, the row above, waits: ArrowRight stays at the top.
        press(row('Tools'), 'ArrowRight');
        expect(row('Tools').getAttribute('aria-level')).toBe('1');
    });

    // Fails if: the rail asks for children: it draws the top rows flat and opens nothing.
    it('asks for nothing in the rail, and for a folder opened there when the column returns', () => {
        const { asked, setRail } = draw({}, ['brakes'], { value: true });
        expect(asked).toEqual([]);
        setRail(false);
        expect(asked).toEqual(['brakes']);
    });

    // Fails if: going to the rail and back asks again for a folder that loads, retries a failed
    // one without Try again, or loses an answer that came while the column was a rail.
    it('freezes the loads in the rail, and says on the way back what arrived meanwhile', () => {
        const { asked, patch, setRows, setRail } = draw({}, ['brakes', 'wheels'], { value: false });
        patch('brakes', { loadError: true });
        expect(asked).toEqual(['brakes', 'wheels']);
        setRail(true);
        setRows((rows) => [
            ...rows.map((each) => (each.key === 'wheels' ? { ...each, unloaded: false } : each)),
            { key: 'rims', parentKey: 'wheels', label: 'Rims' },
        ]);
        setRail(false);
        expect(asked).toEqual(['brakes', 'wheels']);
        expect(failedRow()).not.toBeNull();
        expect(status()).toBe('Sub-folders of Wheels: 1');
    });

    // Fails if: a folder the caller left flagged starts loading again when its children leave.
    it('does not ask again in the same opening when an answered folder’s children all leave', () => {
        const { asked, setRows, setOpen } = draw({}, ['brakes']);
        // The caller answers with the children and leaves the flag on.
        setRows((rows) => [...rows, { key: 'pads', parentKey: 'brakes', label: 'Brake pads' }]);
        expect(status()).toBe('Sub-folders of Brakes: 1');
        // The last child is moved out to the top.
        setRows((rows) => moveTreeNavRow(rows, { key: 'pads', parentKey: null, index: 0 }));
        const brakes = row('Brakes');
        expect(asked).toEqual(['brakes']);
        expect(brakes.getAttribute('aria-busy')).toBeNull();
        expect(brakes.querySelector('[data-slot="spinner"]')).toBeNull();
        expect(brakes.parentElement!.querySelector('[data-slot="tree-nav-group"]')).toBeNull();
        // Shut and opened again, the flagged folder is asked again.
        setOpen([]);
        setOpen(['brakes']);
        expect(asked).toEqual(['brakes', 'brakes']);
        expect(row('Brakes').getAttribute('aria-busy')).toBe('true');
    });

    // Fails if: a clock outlives the tree.
    it('stops its clocks when the tree goes', () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        const { unmount } = draw({}, ['brakes']);
        expect(vi.getTimerCount()).toBeGreaterThan(0);
        unmount();
        expect(vi.getTimerCount()).toBe(0);
    });

    // Fails if: a folder whose key changes keeps the old clock, or the new key is never asked.
    it('stops the old clock and asks for the new key when a loading folder’s key changes', () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        const { asked, setRows, setOpen } = draw({}, ['brakes']);
        act(() => vi.advanceTimersByTime(500));
        setRows((rows) =>
            rows.map((each) => (each.key === 'brakes' ? { ...each, key: 'brakes-2' } : each)),
        );
        setOpen(['brakes-2']);
        expect(asked).toEqual(['brakes', 'brakes-2']);
        act(() => vi.advanceTimersByTime(600));
        expect(status()).toBe('');
        act(() => vi.advanceTimersByTime(400));
        expect(status()).toBe('Loading Brakes…');
    });

    // Fails if: the effects running twice (StrictMode, or an Activity hidden and shown) ask twice,
    // lose the "Loading" sentence, or say it more than once in one wait.
    it('asks once and says "Loading" once under StrictMode', () => {
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        const { asked, setRows } = draw({}, ['wheels'], undefined, true);
        expect(asked).toEqual(['wheels']);
        act(() => vi.advanceTimersByTime(1000));
        expect(status()).toBe('Loading Wheels…');
        // A render that changes nothing about the wait arms no second clock.
        setRows((rows) => [...rows]);
        act(() => vi.advanceTimersByTime(3000));
        // A second saying would end in a no-break space, which `status()` trims away.
        expect(document.querySelector('[data-slot="tree-nav-status"]')!.textContent).toBe(
            'Loading Wheels…',
        );
        expect(asked).toEqual(['wheels']);
    });
});

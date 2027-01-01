import { act, cleanup, render } from '@testing-library/react';
import { StrictMode, useEffect, useLayoutEffect, useState } from 'react';
import { afterEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import { Dialog } from '../dialog';
import { Input } from '../input';
import { RepeatableRows, type RepeatableRowsProps } from './RepeatableRows';
import type { RepeatableRowsColumn } from './types';

interface Part {
    name: string;
    qty: string;
}

const COLUMNS: RepeatableRowsColumn[] = [
    { key: 'name', label: 'Part' },
    { key: 'qty', label: 'Quantity', width: '6rem' },
];
const PARTS: Part[] = [
    { name: 'Brake pads', qty: '2' },
    { name: 'Chain', qty: '1' },
    { name: 'Inner tube', qty: '3' },
];

let layout: MockInstance | null = null;
/** Where the rows' root is drawn; a test moves it to stand for a scroll. */
let rootTop = 60;
afterEach(() => {
    cleanup();
    layout?.mockRestore();
    layout = null;
    rootTop = 60;
    document.body.innerHTML = '';
});

/** What the test reaches inside the rendered callers, filled from their effects. */
const seen: { setValue: (rows: Part[]) => void; open: boolean } = {
    setValue: () => undefined,
    open: true,
};

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 5)));
const emitted: Part[][] = [];

function Host({
    start = PARTS,
    ...rowsProps
}: { start?: Part[] } & Partial<RepeatableRowsProps<Part>>) {
    const [value, setValue] = useState(start);
    useLayoutEffect(() => {
        seen.setValue = setValue;
    }, []);
    return (
        <RepeatableRows<Part>
            value={value}
            columns={COLUMNS}
            create={() => ({ name: '', qty: '' })}
            rowLabel={(row) => row.name}
            isEmpty={(row) => row.name === '' && row.qty === ''}
            {...rowsProps}
            onValueChange={(next) => {
                emitted.push(next);
                setValue(next);
            }}
            renderRow={(row, { update, field }) => (
                <>
                    <Input
                        {...field('name')}
                        value={row.name}
                        onValueChange={(name) => update({ ...row, name })}
                    />
                    <Input
                        {...field('qty')}
                        value={row.qty}
                        onValueChange={(qty) => update({ ...row, qty })}
                    />
                </>
            )}
        />
    );
}

async function make(
    rowsProps: Partial<RepeatableRowsProps<Part>> = {},
    start = PARTS,
    strict = false,
) {
    emitted.length = 0;
    layOut();
    const host = <Host start={start} reorder {...rowsProps} />;
    const view = render(strict ? <StrictMode>{host}</StrictMode> : host);
    await settle();
    return view;
}

function rect(left: number, top: number, width: number, height: number): DOMRect {
    const box = { left, top, width, height, right: left + width, bottom: top + height };
    return { ...box, x: left, y: top, toJSON: () => box } as DOMRect;
}

/** jsdom lays nothing out: each row is 40px tall from y = 100, 48px apart, in the order drawn. */
function layOut() {
    layout = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: Element,
    ) {
        const rows = [...document.querySelectorAll('[data-slot="repeatable-rows-row"]')];
        const at = rows.indexOf(this);
        if (at >= 0) return rect(0, 100 + at * 48, 400, 40);
        if (this.matches('[data-slot="repeatable-rows"]')) return rect(0, rootTop, 400, 260);
        return rect(0, 0, 0, 0);
    });
}

function pointer(type: string, x: number, y: number, init: PointerEventInit = {}) {
    return new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        pointerType: 'mouse',
        // jsdom's default is false, and the engine takes only a primary pointer (ADR 0028).
        isPrimary: true,
        button: 0,
        buttons: type === 'pointerup' ? 0 : 1,
        clientX: x,
        clientY: y,
        ...init,
    });
}
const pressAt = (target: Element, x: number, y: number, init: PointerEventInit = {}) =>
    act(() => {
        target.dispatchEvent(pointer('pointerdown', x, y, init));
    });
const moveTo = (x: number, y: number) =>
    act(() => {
        window.dispatchEvent(pointer('pointermove', x, y));
    });
async function releaseAt(x: number, y: number) {
    await act(() => {
        window.dispatchEvent(pointer('pointerup', x, y));
    });
    await settle();
}

const handle = (index: number) =>
    document.querySelectorAll<HTMLElement>('[data-slot="repeatable-rows-handle"] button')[index]!;
const rowAt = (index: number) => rows()[index]!;
const names = () =>
    [...document.querySelectorAll<HTMLInputElement>('[data-slot="repeatable-rows-row"] input')]
        .filter((_, index) => index % 2 === 0)
        .map((input) => input.value);
const line = () => document.querySelector<HTMLElement>('[data-slot="repeatable-rows-drop"]');
const copy = () => document.querySelector<HTMLElement>('[data-slot="repeatable-rows-copy"]');
const liveText = () =>
    (document.querySelector('[data-slot="repeatable-rows-live"]')?.textContent ?? '')
        .replaceAll(String.fromCharCode(0xa0), '')
        .trim();
const rows = () => [...document.querySelectorAll<HTMLElement>('[data-slot="repeatable-rows-row"]')];
async function click(target: Element): Promise<void> {
    await act(async () => (target as HTMLElement).click());
    await settle();
}

/** The listeners on the window and the document still registered, by type, function and phase. */
function listenerLedger() {
    const live = new Set<string>();
    const ids = new WeakMap<object, number>();
    let next = 0;
    const idOf = (fn: unknown) => {
        if (typeof fn !== 'function' && (typeof fn !== 'object' || fn === null)) return 0;
        if (!ids.has(fn)) ids.set(fn, (next += 1));
        return ids.get(fn)!;
    };
    const keyOf = (name: string, args: unknown[]) => {
        const options = args[2];
        const capture =
            typeof options === 'boolean'
                ? options
                : Boolean((options as AddEventListenerOptions | undefined)?.capture);
        return `${name}:${String(args[0])}:${idOf(args[1])}:${capture}`;
    };
    const spies = (
        [
            [window, 'window'],
            [document, 'document'],
        ] as const
    ).flatMap(([target, name]) => {
        const add = target.addEventListener.bind(target);
        const remove = target.removeEventListener.bind(target);
        return [
            vi.spyOn(target, 'addEventListener').mockImplementation((...args: unknown[]) => {
                live.add(keyOf(name, args));
                (add as (...rest: unknown[]) => void)(...args);
            }),
            vi.spyOn(target, 'removeEventListener').mockImplementation((...args: unknown[]) => {
                live.delete(keyOf(name, args));
                (remove as (...rest: unknown[]) => void)(...args);
            }),
        ];
    });
    return {
        open: () => live.size,
        restore: () => spies.forEach((spy) => spy.mockRestore()),
    };
}

describe('RepeatableRows without the pointer', () => {
    it('draws what it drew before the pointer drag, but for the handle', async () => {
        const view = await make();
        const html = view.container.innerHTML.replace(/«[^»]*»|_r_\w+_|:r\w+:/g, 'ID');
        expect(html).toMatchInlineSnapshot(
            `"<div role="group" data-slot="repeatable-rows" class="grid gap-2"><div data-slot="repeatable-rows-head" aria-hidden="true" class="grid items-start gap-2" style="grid-template-columns: var(--brix-rows-handle, 1.5rem) minmax(0,1fr) 6rem var(--brix-rows-remove, 2rem);"><span></span><span class="text-xs font-semibold text-muted-foreground">Part</span><span class="text-xs font-semibold text-muted-foreground">Quantity</span><span></span></div><div role="group" aria-label="Row 1 of 3" data-slot="repeatable-rows-row" data-row="0" class="grid items-start gap-2" style="grid-template-columns: var(--brix-rows-handle, 1.5rem) minmax(0,1fr) 6rem var(--brix-rows-remove, 2rem);"><span data-slot="repeatable-rows-handle"><button type="button" aria-label="Reorder row 1: Brake pads" aria-describedby="ID-instructions" aria-pressed="false" data-slot="button" data-variant="ghost" data-size="icon" class="focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive rounded-lg border border-transparent bg-clip-padding text-sm font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px [&amp;_svg:not([class*=size-])]:size-4 group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none disabled:pointer-events-none disabled:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0 hover:bg-muted hover:text-foreground dark:hover:bg-muted/50 aria-expanded:bg-muted aria-expanded:text-foreground size-8 h-8 w-6 cursor-grab touch-manipulation p-0 text-muted-foreground select-none [-webkit-touch-callout:none]"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4"><circle cx="9" cy="12" r="1"></circle><circle cx="9" cy="5" r="1"></circle><circle cx="9" cy="19" r="1"></circle><circle cx="15" cy="12" r="1"></circle><circle cx="15" cy="5" r="1"></circle><circle cx="15" cy="19" r="1"></circle></svg></button></span><div data-slot="repeatable-rows-cells" class="contents"><input id="ID-row-0-name" aria-label="Part, row 1" data-slot="input" class="dark:bg-input/30 border-muted-foreground focus-visible:border-ring focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive disabled:bg-input/50 dark:disabled:bg-input/80 h-8 rounded-lg border bg-transparent px-2.5 py-1 text-base transition-colors file:h-6 file:text-sm file:font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 md:text-sm w-full min-w-0 outline-none file:inline-flex file:border-0 file:bg-transparent file:text-foreground placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50" value="Brake pads"><input id="ID-row-0-qty" aria-label="Quantity, row 1" data-slot="input" class="dark:bg-input/30 border-muted-foreground focus-visible:border-ring focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive disabled:bg-input/50 dark:disabled:bg-input/80 h-8 rounded-lg border bg-transparent px-2.5 py-1 text-base transition-colors file:h-6 file:text-sm file:font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 md:text-sm w-full min-w-0 outline-none file:inline-flex file:border-0 file:bg-transparent file:text-foreground placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50" value="2"></div><span data-slot="repeatable-rows-remove"><button type="button" aria-label="Remove row 1: Brake pads" data-slot="button" data-variant="ghost" data-size="icon" class="focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive rounded-lg border border-transparent bg-clip-padding text-sm font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px [&amp;_svg:not([class*=size-])]:size-4 group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0 hover:bg-muted hover:text-foreground dark:hover:bg-muted/50 aria-expanded:bg-muted aria-expanded:text-foreground size-8"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4"><path d="M3 6h18"></path><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path><line x1="10" x2="10" y1="11" y2="17"></line><line x1="14" x2="14" y1="11" y2="17"></line></svg></button></span></div><div role="group" aria-label="Row 2 of 3" data-slot="repeatable-rows-row" data-row="1" class="grid items-start gap-2" style="grid-template-columns: var(--brix-rows-handle, 1.5rem) minmax(0,1fr) 6rem var(--brix-rows-remove, 2rem);"><span data-slot="repeatable-rows-handle"><button type="button" aria-label="Reorder row 2: Chain" aria-describedby="ID-instructions" aria-pressed="false" data-slot="button" data-variant="ghost" data-size="icon" class="focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive rounded-lg border border-transparent bg-clip-padding text-sm font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px [&amp;_svg:not([class*=size-])]:size-4 group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none disabled:pointer-events-none disabled:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0 hover:bg-muted hover:text-foreground dark:hover:bg-muted/50 aria-expanded:bg-muted aria-expanded:text-foreground size-8 h-8 w-6 cursor-grab touch-manipulation p-0 text-muted-foreground select-none [-webkit-touch-callout:none]"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4"><circle cx="9" cy="12" r="1"></circle><circle cx="9" cy="5" r="1"></circle><circle cx="9" cy="19" r="1"></circle><circle cx="15" cy="12" r="1"></circle><circle cx="15" cy="5" r="1"></circle><circle cx="15" cy="19" r="1"></circle></svg></button></span><div data-slot="repeatable-rows-cells" class="contents"><input id="ID-row-1-name" aria-label="Part, row 2" data-slot="input" class="dark:bg-input/30 border-muted-foreground focus-visible:border-ring focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive disabled:bg-input/50 dark:disabled:bg-input/80 h-8 rounded-lg border bg-transparent px-2.5 py-1 text-base transition-colors file:h-6 file:text-sm file:font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 md:text-sm w-full min-w-0 outline-none file:inline-flex file:border-0 file:bg-transparent file:text-foreground placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50" value="Chain"><input id="ID-row-1-qty" aria-label="Quantity, row 2" data-slot="input" class="dark:bg-input/30 border-muted-foreground focus-visible:border-ring focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive disabled:bg-input/50 dark:disabled:bg-input/80 h-8 rounded-lg border bg-transparent px-2.5 py-1 text-base transition-colors file:h-6 file:text-sm file:font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 md:text-sm w-full min-w-0 outline-none file:inline-flex file:border-0 file:bg-transparent file:text-foreground placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50" value="1"></div><span data-slot="repeatable-rows-remove"><button type="button" aria-label="Remove row 2: Chain" data-slot="button" data-variant="ghost" data-size="icon" class="focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive rounded-lg border border-transparent bg-clip-padding text-sm font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px [&amp;_svg:not([class*=size-])]:size-4 group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0 hover:bg-muted hover:text-foreground dark:hover:bg-muted/50 aria-expanded:bg-muted aria-expanded:text-foreground size-8"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4"><path d="M3 6h18"></path><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path><line x1="10" x2="10" y1="11" y2="17"></line><line x1="14" x2="14" y1="11" y2="17"></line></svg></button></span></div><div role="group" aria-label="Row 3 of 3" data-slot="repeatable-rows-row" data-row="2" class="grid items-start gap-2" style="grid-template-columns: var(--brix-rows-handle, 1.5rem) minmax(0,1fr) 6rem var(--brix-rows-remove, 2rem);"><span data-slot="repeatable-rows-handle"><button type="button" aria-label="Reorder row 3: Inner tube" aria-describedby="ID-instructions" aria-pressed="false" data-slot="button" data-variant="ghost" data-size="icon" class="focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive rounded-lg border border-transparent bg-clip-padding text-sm font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px [&amp;_svg:not([class*=size-])]:size-4 group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none disabled:pointer-events-none disabled:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0 hover:bg-muted hover:text-foreground dark:hover:bg-muted/50 aria-expanded:bg-muted aria-expanded:text-foreground size-8 h-8 w-6 cursor-grab touch-manipulation p-0 text-muted-foreground select-none [-webkit-touch-callout:none]"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4"><circle cx="9" cy="12" r="1"></circle><circle cx="9" cy="5" r="1"></circle><circle cx="9" cy="19" r="1"></circle><circle cx="15" cy="12" r="1"></circle><circle cx="15" cy="5" r="1"></circle><circle cx="15" cy="19" r="1"></circle></svg></button></span><div data-slot="repeatable-rows-cells" class="contents"><input id="ID-row-2-name" aria-label="Part, row 3" data-slot="input" class="dark:bg-input/30 border-muted-foreground focus-visible:border-ring focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive disabled:bg-input/50 dark:disabled:bg-input/80 h-8 rounded-lg border bg-transparent px-2.5 py-1 text-base transition-colors file:h-6 file:text-sm file:font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 md:text-sm w-full min-w-0 outline-none file:inline-flex file:border-0 file:bg-transparent file:text-foreground placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50" value="Inner tube"><input id="ID-row-2-qty" aria-label="Quantity, row 3" data-slot="input" class="dark:bg-input/30 border-muted-foreground focus-visible:border-ring focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive disabled:bg-input/50 dark:disabled:bg-input/80 h-8 rounded-lg border bg-transparent px-2.5 py-1 text-base transition-colors file:h-6 file:text-sm file:font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 md:text-sm w-full min-w-0 outline-none file:inline-flex file:border-0 file:bg-transparent file:text-foreground placeholder:text-muted-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50" value="3"></div><span data-slot="repeatable-rows-remove"><button type="button" aria-label="Remove row 3: Inner tube" data-slot="button" data-variant="ghost" data-size="icon" class="focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive rounded-lg border border-transparent bg-clip-padding text-sm font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px [&amp;_svg:not([class*=size-])]:size-4 group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0 hover:bg-muted hover:text-foreground dark:hover:bg-muted/50 aria-expanded:bg-muted aria-expanded:text-foreground size-8"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4"><path d="M3 6h18"></path><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"></path><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"></path><line x1="10" x2="10" y1="11" y2="17"></line><line x1="14" x2="14" y1="11" y2="17"></line></svg></button></span></div><div class="flex flex-wrap items-center gap-3"><span data-slot="repeatable-rows-add" class="min-w-0 max-w-full"><button type="button" data-slot="button" data-variant="outline" data-size="sm" class="focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive border bg-clip-padding font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px group/button inline-flex shrink-0 items-center justify-center transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0 border-border bg-background hover:bg-muted hover:text-foreground dark:bg-input/30 dark:border-input dark:hover:bg-input/50 aria-expanded:bg-muted aria-expanded:text-foreground gap-1 rounded-[min(var(--radius-md),12px)] px-2.5 text-[0.8rem] in-data-[slot=button-group]:rounded-lg has-data-[icon=inline-end]:pr-1.5 has-data-[icon=inline-start]:pl-1.5 [&amp;_svg:not([class*=size-])]:size-3.5 h-auto min-h-7 max-w-full py-0.5 text-start whitespace-normal wrap-anywhere"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4"><path d="M5 12h14"></path><path d="M12 5v14"></path></svg>Add a row</button></span></div><span id="ID-instructions" class="sr-only">Press Space or Enter to pick up. Arrow keys move. Space or Enter drops. Escape cancels.</span><span data-slot="repeatable-rows-live" role="status" aria-live="polite" aria-atomic="true" class="sr-only"></span></div>"`,
        );
    });
});

describe('RepeatableRows by pointer', () => {
    it('drags a row by its handle: a ghost, a copy and a line, and the drop lands on the line', async () => {
        await make();
        await pressAt(handle(0), 10, 120);
        await moveTo(10, 123);
        expect(copy()).toBeNull();
        await moveTo(10, 200);
        expect(rowAt(0).className).toContain('opacity-40');
        // The copy is inert and hidden, and repeats no id of the row it draws.
        expect(copy()?.getAttribute('aria-hidden')).toBe('true');
        expect(copy()?.hasAttribute('inert')).toBe(true);
        expect(copy()?.className).toContain('ring-2 ring-primary');
        expect(copy()?.style.top).toBe('120px');
        const ids = [...document.querySelectorAll('[id]')].map((element) => element.id);
        expect(new Set(ids).size).toBe(ids.length);
        expect(copy()?.querySelector('input')?.value).toBe('Brake pads');
        // Under the row it lands after, in the gap between two rows.
        expect(line()?.closest('[data-slot="repeatable-rows-row"]')).toBe(rowAt(1));
        expect(line()?.className).toContain('-bottom-[5px]');
        expect(names()).toEqual(['Brake pads', 'Chain', 'Inner tube']);
        // A pointer's place is said once it has rested on it.
        await act(() => new Promise<void>((resolve) => setTimeout(resolve, 320)));
        expect(liveText()).toBe('Position 2 of 3.');
        expect(document.activeElement).toBe(handle(0));
        expect(handle(0).getAttribute('aria-pressed')).toBe('true');
        await releaseAt(10, 200);
        expect(emitted).toEqual([[PARTS[1], PARTS[0], PARTS[2]]]);
        expect(names()).toEqual(['Chain', 'Brake pads', 'Inner tube']);
        expect(liveText()).toBe('Brake pads dropped at position 2 of 3.');
        expect(copy()).toBeNull();
        expect(line()).toBeNull();
        expect(document.activeElement).toBe(handle(1));
    });

    it('says the pick-up in the keyboard’s words when the drag begins', async () => {
        await make();
        await pressAt(handle(2), 10, 220);
        await moveTo(10, 230);
        expect(liveText()).toBe('Inner tube picked up, position 3 of 3.');
    });

    it('draws the line over the first row when the drop lands first', async () => {
        await make();
        await pressAt(handle(2), 10, 220);
        await moveTo(10, 90);
        expect(line()?.closest('[data-slot="repeatable-rows-row"]')).toBe(rowAt(0));
        expect(line()?.className).toContain('-top-[5px]');
        await releaseAt(10, 90);
        expect(names()).toEqual(['Inner tube', 'Brake pads', 'Chain']);
    });

    it('takes a press that does not move as a press, and drags only with the main button', async () => {
        await make();
        await pressAt(handle(0), 10, 120, { button: 2, buttons: 2 });
        await moveTo(10, 200);
        expect(copy()).toBeNull();
        await releaseAt(10, 200);
        await pressAt(handle(0), 10, 120);
        await moveTo(11, 121);
        await releaseAt(11, 121);
        await click(handle(0));
        expect(handle(0).getAttribute('aria-pressed')).toBe('true');
        expect(copy()).toBeNull();
        expect(emitted).toEqual([]);
    });

    it('puts the row back on a cancelled pointer, says so, and emits nothing', async () => {
        await make();
        await pressAt(handle(0), 10, 120);
        await moveTo(10, 200);
        await act(() => {
            window.dispatchEvent(pointer('pointercancel', 10, 200));
        });
        expect(emitted).toEqual([]);
        expect(copy()).toBeNull();
        expect(liveText()).toBe('Cancelled. Brake pads is back at position 1 of 3.');
    });

    it('does not drag while the field is disabled', async () => {
        await make({ disabled: true });
        await pressAt(handle(0), 10, 120);
        await moveTo(10, 200);
        expect(copy()).toBeNull();
        await releaseAt(10, 200);
        expect(emitted).toEqual([]);
    });

    it('ends the drag, and says so, when the parent removes the dragged row', async () => {
        await make();
        await pressAt(handle(0), 10, 120);
        await moveTo(10, 200);
        await act(() => seen.setValue(PARTS.slice(1)));
        await settle();
        expect(liveText()).toBe('Brake pads was removed.');
        expect(copy()).toBeNull();
        expect(line()).toBeNull();
        await releaseAt(10, 200);
        expect(emitted).toEqual([]);
        expect(names()).toEqual(['Chain', 'Inner tube']);
    });

    it('leaves no listener behind after a drop, a cancel and an unmount, under StrictMode', async () => {
        const ledger = listenerLedger();
        const view = await make({}, PARTS, true);
        const resting = ledger.open();
        await pressAt(handle(0), 10, 120);
        await moveTo(10, 200);
        expect(ledger.open()).toBeGreaterThan(resting);
        await releaseAt(10, 200);
        expect(ledger.open()).toBe(resting);
        await pressAt(handle(0), 10, 120);
        await moveTo(10, 200);
        await act(() => {
            window.dispatchEvent(pointer('pointercancel', 10, 200));
        });
        await settle();
        expect(ledger.open()).toBe(resting);
        await pressAt(handle(0), 10, 120);
        await moveTo(10, 200);
        view.unmount();
        await settle();
        expect(ledger.open()).toBe(0);
        expect(document.documentElement.style.userSelect).toBe('');
        ledger.restore();
    });

    it('consumes the Escape that cancels a drag in a dialog, and the next Escape is the dialog’s', async () => {
        emitted.length = 0;
        layOut();
        function Shell() {
            const [shown, setShown] = useState(true);
            useLayoutEffect(() => {
                seen.open = shown;
            });
            return (
                <Dialog
                    open={shown}
                    onOpenChange={setShown}
                    title="Parts"
                    description="Put the parts in order."
                >
                    <Host reorder />
                </Dialog>
            );
        }
        render(<Shell />);
        await act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));
        await pressAt(handle(0), 10, 120);
        await moveTo(10, 200);
        const escape = () =>
            act(() => {
                (document.activeElement ?? document.body).dispatchEvent(
                    new KeyboardEvent('keydown', {
                        key: 'Escape',
                        bubbles: true,
                        cancelable: true,
                    }),
                );
            });
        await escape();
        expect(seen.open).toBe(true);
        expect(copy()).toBeNull();
        expect(liveText()).toBe('Cancelled. Brake pads is back at position 1 of 3.');
        document.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape', bubbles: true }));
        await releaseAt(10, 200);
        expect(emitted).toEqual([]);
        await escape();
        await act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));
        expect(seen.open).toBe(false);
    });

    it('draws the copy’s fields at the touch size, as the row’s own are drawn', async () => {
        // The control-size rule as the tokens write it: keyed on the field's `data-slot`.
        const style = document.createElement('style');
        style.textContent =
            "[data-brix-control-size='touch'] [data-slot='input'] { min-height: 3rem; }";
        document.head.append(style);
        document.documentElement.setAttribute('data-brix-control-size', 'touch');
        try {
            await make();
            await pressAt(handle(0), 10, 120);
            await moveTo(10, 200);
            const field = rowAt(0).querySelector('input')!;
            const twin = copy()!.querySelector('input')!;
            expect(twin.dataset.slot).toBe(field.dataset.slot);
            expect(getComputedStyle(field).minHeight).toBe('3rem');
            expect(getComputedStyle(twin).minHeight).toBe(getComputedStyle(field).minHeight);
            await releaseAt(10, 200);
        } finally {
            document.documentElement.removeAttribute('data-brix-control-size');
            style.remove();
        }
    });

    it('draws the copy from the row as drawn, never rendering the row a second time', async () => {
        emitted.length = 0;
        layOut();
        let mounts = 0;
        let unmounts = 0;
        function Cell({ row }: { row: Part }) {
            useEffect(() => {
                mounts += 1;
                return () => void (unmounts += 1);
            }, []);
            return (
                <span>
                    <input
                        type="radio"
                        name="main"
                        id={`main-${row.name}`}
                        defaultChecked={row.name === 'Brake pads'}
                    />
                    <label htmlFor={`main-${row.name}`}>Main</label>
                </span>
            );
        }
        function Radios() {
            const [value, setValue] = useState(PARTS);
            return (
                <RepeatableRows<Part>
                    value={value}
                    columns={COLUMNS}
                    reorder
                    create={() => ({ name: '', qty: '' })}
                    rowLabel={(row) => row.name}
                    onValueChange={(next) => {
                        emitted.push(next);
                        setValue(next);
                    }}
                    renderRow={(row) => <Cell row={row} />}
                />
            );
        }
        render(<Radios />);
        await settle();
        expect(mounts).toBe(3);
        await pressAt(handle(0), 10, 120);
        await moveTo(10, 200);
        expect(copy()).not.toBeNull();
        expect(mounts).toBe(3);
        // The copy holds the row's picture: no id or name twice, its radio in no group.
        const ids = [...document.querySelectorAll('[id]')].map((element) => element.id);
        expect(new Set(ids).size).toBe(ids.length);
        expect(document.querySelectorAll('[name="main"]')).toHaveLength(3);
        expect(copy()!.querySelector<HTMLInputElement>('input[type="radio"]')?.checked).toBe(true);
        expect(copy()!.style.height).toBe('40px');
        expect(document.querySelector<HTMLInputElement>('#main-Brake\\ pads')!.checked).toBe(true);
        await releaseAt(10, 200);
        expect(copy()).toBeNull();
        expect(mounts).toBe(3);
        expect(unmounts).toBe(0);
        expect(document.querySelector<HTMLInputElement>('#main-Brake\\ pads')!.checked).toBe(true);
    });

    it('cancels a pointer drag when the field turns disabled, and emits nothing', async () => {
        const view = await make();
        await pressAt(handle(0), 10, 120);
        await moveTo(10, 200);
        expect(copy()).not.toBeNull();
        view.rerender(<Host reorder disabled />);
        await settle();
        expect(copy()).toBeNull();
        expect(line()).toBeNull();
        expect(rowAt(0).className).not.toContain('opacity-40');
        expect(liveText()).toBe('Cancelled. Brake pads is back at position 1 of 3.');
        await releaseAt(10, 200);
        expect(emitted).toEqual([]);
        expect(names()).toEqual(['Brake pads', 'Chain', 'Inner tube']);
    });

    it('cancels a keyboard carry when the field turns disabled', async () => {
        const view = await make();
        const key = (name: string) =>
            act(() => {
                handle(0).dispatchEvent(
                    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }),
                );
            });
        await key(' ');
        await key('ArrowDown');
        view.rerender(<Host reorder disabled />);
        await settle();
        expect(liveText()).toBe('Cancelled. Brake pads is back at position 1 of 3.');
        expect(names()).toEqual(['Brake pads', 'Chain', 'Inner tube']);
        expect(emitted).toEqual([]);
    });

    it('moves the copy with a scroll under a resting pointer', async () => {
        await make();
        await pressAt(handle(0), 10, 120);
        await moveTo(10, 200);
        const before = parseFloat(copy()!.style.top);
        rootTop = 10;
        await act(() => {
            window.dispatchEvent(new Event('scroll'));
        });
        expect(parseFloat(copy()!.style.top)).toBe(before + 50);
        await releaseAt(10, 200);
    });

    it('says a pointer’s place only once it has rested there 300 ms, and the drop at once', async () => {
        await make();
        const pause = (ms: number) =>
            act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)));
        await pressAt(handle(0), 10, 120);
        await moveTo(10, 200);
        expect(liveText()).toBe('Brake pads picked up, position 1 of 3.');
        await pause(150);
        await moveTo(10, 250);
        await pause(200);
        // The first place was left before it was said, the second not yet rested on.
        expect(liveText()).toBe('Brake pads picked up, position 1 of 3.');
        await pause(150);
        expect(liveText()).toBe('Position 3 of 3.');
        await moveTo(10, 200);
        await releaseAt(10, 200);
        expect(liveText()).toBe('Brake pads dropped at position 2 of 3.');
        await pause(350);
        expect(liveText()).toBe('Brake pads dropped at position 2 of 3.');
    });

    it('draws an empty cell for the move track in the copy', async () => {
        await make({ moveButtons: true });
        await pressAt(handle(0), 10, 120);
        await moveTo(10, 200);
        expect(copy()).not.toBeNull();
        expect(copy()!.style.gridTemplateColumns).toBe(rowAt(0).style.gridTemplateColumns);
        expect(copy()!.children).toHaveLength(4);
        expect(copy()!.children[2]!.tagName).toBe('SPAN');
        expect(copy()!.children[2]!.childElementCount).toBe(0);
        expect(copy()!.children[3]!.childElementCount).toBe(0);
        await releaseAt(10, 200);
    });
});

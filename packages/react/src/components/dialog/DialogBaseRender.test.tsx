import { act, cleanup, render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { installDomShims } from '../../test/dom';
import { ConfirmDialog, Dialog, DialogSurface } from '../../index';

/**
 * A dialog that names none of the phone props renders, byte for byte, the panel it rendered
 * before they existed: the React twin of the Vue package's pin. The strings below were generated
 * by rendering the same seven shapes with the React sources at a528cd21 (`git archive a528cd21
 * packages/core packages/react` into a scratch tree beside this package's own `node_modules`,
 * this file run there with the assertion swapped for a write; ids normalised). A class token or
 * an attribute the new props leave behind fails here, where a token-set pin would pass.
 */

installDomShims();

const BASE: Record<string, string> = {
    dialog: '<div role="dialog" id="X" data-state="open" class="fixed z-50 max-h-[90vh] w-[95vw] bg-popover text-popover-foreground ring-foreground/10 rounded-2xl shadow-xl ring-1 focus:outline-none left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 max-w-2xl grid gap-4 p-6 grid-rows-[auto_minmax(0,1fr)_auto]" tabindex="-1" style="pointer-events: auto;" aria-labelledby="X" aria-describedby="X"><div class="flex items-start justify-between gap-4"><h2 id="X" class="text-primary text-lg font-bold tracking-tight">New job</h2><button aria-label="Close" data-testid="X" type="button" data-slot="button" data-variant="ghost" data-size="icon-sm" class="focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive border border-transparent bg-clip-padding text-sm font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px [&amp;_svg:not([class*=size-])]:size-4 group/button inline-flex items-center justify-center whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0 hover:bg-muted hover:text-foreground dark:hover:bg-muted/50 aria-expanded:bg-muted aria-expanded:text-foreground size-7 rounded-[min(var(--radius-md),12px)] in-data-[slot=button-group]:rounded-lg text-muted-foreground ml-auto shrink-0"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4"><path d="M18 6 6 18"></path><path d="m6 6 12 12"></path></svg></button></div><p id="X" class="sr-only">Book a bike in.</p><div class="-m-1 min-h-0 overflow-y-auto p-1"><input aria-label="Customer"></div><div data-testid="X" class="border-border flex flex-wrap items-center justify-end gap-2 border-t pt-4"><button type="button">Book in</button></div></div>',
    named: '<div role="dialog" id="X" data-state="open" aria-label="Move job" class="fixed z-50 max-h-[90vh] w-[95vw] bg-popover text-popover-foreground ring-foreground/10 rounded-2xl shadow-xl ring-1 focus:outline-none left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 max-w-2xl grid gap-4 p-6 grid-rows-[minmax(0,1fr)_auto]" tabindex="-1" style="pointer-events: auto;" aria-labelledby="X"><h2 id="X" class="sr-only">Move job</h2><div class="-m-1 min-h-0 overflow-y-auto p-1"><p>Bench 2</p></div></div>',
    surface:
        '<div role="dialog" id="X" data-state="open" class="fixed z-50 max-h-[90vh] w-[95vw] bg-popover text-popover-foreground ring-foreground/10 rounded-2xl shadow-xl ring-1 focus:outline-none left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 max-w-2xl" tabindex="-1" style="pointer-events: auto;" aria-labelledby="X"><h2 id="X" class="sr-only">Move job</h2><p>Bench 2</p></div>',
    bare: '<div role="dialog" id="X" data-state="open" aria-label="Move job" class="fixed z-50 max-h-[90vh] w-[95vw] bg-popover text-popover-foreground ring-foreground/10 rounded-2xl shadow-xl ring-1 focus:outline-none left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 max-w-2xl" tabindex="-1" style="pointer-events: auto;"><p>Bench 2</p></div>',
    edge: '<div role="dialog" id="X" data-state="open" class="fixed z-50 bg-popover text-popover-foreground ring-foreground/10 shadow-xl ring-1 focus:outline-none inset-y-0 end-0 max-h-none w-[95vw] rounded-none starting:translate-x-full rtl:starting:-translate-x-full transition-transform duration-200 ease-out motion-reduce:transition-none max-w-2xl" tabindex="-1" style="pointer-events: auto;" aria-labelledby="X"><h2 id="X" class="sr-only">Move job</h2><p>Bench 2</p></div>',
    wide: '<div role="dialog" id="X" data-state="open" class="fixed z-50 max-h-[90vh] w-[95vw] bg-popover text-popover-foreground ring-foreground/10 rounded-2xl shadow-xl ring-1 focus:outline-none left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 max-w-5xl" tabindex="-1" style="pointer-events: auto;" aria-labelledby="X"><h2 id="X" class="sr-only">Move job</h2><p>Bench 2</p></div>',
    confirm:
        '<div role="dialog" id="X" data-state="open" class="fixed z-50 max-h-[90vh] w-[95vw] bg-popover text-popover-foreground ring-foreground/10 rounded-2xl shadow-xl ring-1 focus:outline-none left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 max-w-md grid gap-4 p-6 grid-rows-[auto_minmax(0,1fr)_auto]" tabindex="-1" style="pointer-events: auto;" aria-labelledby="X" aria-describedby="X"><div class="flex items-start justify-between gap-4"><h2 id="X" class="text-primary text-lg font-bold tracking-tight">Scrap the job?</h2></div><p id="X" class="sr-only">The bike goes back to the rack.</p><div class="-m-1 min-h-0 overflow-y-auto p-1"><div class="flex flex-col gap-2.5"><p class="text-muted-foreground text-sm">The bike goes back to the rack.</p></div></div><div data-testid="X" class="border-border flex flex-wrap items-center justify-end gap-2 border-t pt-4"><button type="button" data-testid="X" data-slot="button" data-variant="outline" class="focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive rounded-lg border bg-clip-padding text-sm font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px [&amp;_svg:not([class*=size-])]:size-4 group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0 border-border bg-background hover:bg-muted hover:text-foreground dark:bg-input/30 dark:border-input dark:hover:bg-input/50 aria-expanded:bg-muted aria-expanded:text-foreground h-8 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2">Cancel</button><button type="button" data-testid="X" data-slot="button" data-variant="default" class="focus-visible:ring-ring focus-visible:ring-offset-background aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive dark:aria-invalid:border-destructive rounded-lg border border-transparent bg-clip-padding text-sm font-medium focus-visible:ring-2 focus-visible:ring-offset-2 aria-invalid:ring-3 active:not-aria-[haspopup]:translate-y-px [&amp;_svg:not([class*=size-])]:size-4 group/button inline-flex shrink-0 items-center justify-center whitespace-nowrap transition-all outline-none select-none disabled:pointer-events-none disabled:opacity-50 [&amp;_svg]:pointer-events-none [&amp;_svg]:shrink-0 bg-primary text-primary-foreground [a]:hover:bg-primary/80 h-8 gap-1.5 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2">Confirm</button></div></div>',
};

const shapes: Record<string, () => ReactElement> = {
    dialog: () => (
        <Dialog
            open
            title="New job"
            description="Book a bike in."
            footer={<button type="button">Book in</button>}
        >
            <input aria-label="Customer" />
        </Dialog>
    ),
    named: () => (
        <Dialog open aria-label="Move job" hideClose>
            <p>Bench 2</p>
        </Dialog>
    ),
    surface: () => (
        <DialogSurface open label="Move job">
            <p>Bench 2</p>
        </DialogSurface>
    ),
    bare: () => (
        <DialogSurface open aria-label="Move job">
            <p>Bench 2</p>
        </DialogSurface>
    ),
    edge: () => (
        <DialogSurface open label="Move job" edge="end">
            <p>Bench 2</p>
        </DialogSurface>
    ),
    wide: () => (
        <DialogSurface open label="Move job" size="xl">
            <p>Bench 2</p>
        </DialogSurface>
    ),
    confirm: () => (
        <ConfirmDialog open title="Scrap the job?" description="The bike goes back to the rack." />
    ),
};

const normalise = (html: string): string =>
    html.replace(/(id|aria-labelledby|aria-describedby|aria-controls)="[^"]*"/g, '$1="X"');

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
});

describe('Dialog without the phone props: the shipped render', () => {
    for (const [name, shape] of Object.entries(shapes)) {
        it(`renders the ${name} panel as it did before`, async () => {
            render(shape());
            await act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));
            const panel = document.querySelector('[role="dialog"], [role="alertdialog"]')!;
            expect(normalise(panel.outerHTML)).toBe(BASE[name]);
        });
    }
});

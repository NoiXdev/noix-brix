import { useState } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
// The barrel, as the rest of the family's suites: these are the props a consumer passes.
import {
    Dialog,
    DialogSurface,
    DIALOG_SIZES,
    SearchSelect,
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '../../index';
import { DatePicker } from '../date-picker';
import type { DialogProps } from './Dialog';

installDomShims();

/**
 * The phone forms of the dialog (`fullscreenBelow`, `sheet`), the place the focus starts
 * (`initialFocus`), the 896px step, and the Escape order of a picker inside a dialog. The shipped
 * dialog's class set is pinned in `Dialog.test.tsx`; the cases here pin that none of the new props
 * moves it while they are absent, on a phone as on a desktop.
 */

/** A stand-in for `window.matchMedia` where only the queries in `phone` match. */
function stubMatchMedia(phone: string[]) {
    const matchMedia = vi.fn((media: string) => ({
        matches: phone.includes(media),
        media,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
    }));
    vi.stubGlobal('matchMedia', matchMedia);
    return matchMedia;
}
const BELOW_SM = '(max-width: 639px)';
const BELOW_MD = '(max-width: 767px)';

/** The shipped centred dialog, token for token (as `Dialog.test.tsx` pins it). */
const CENTRED_DIALOG = [
    'fixed',
    'z-50',
    'max-h-[90vh]',
    'w-[95vw]',
    'bg-popover',
    'text-popover-foreground',
    'ring-foreground/10',
    'rounded-2xl',
    'shadow-xl',
    'ring-1',
    'focus:outline-none',
    'left-1/2',
    'top-1/2',
    '-translate-x-1/2',
    '-translate-y-1/2',
    'max-w-2xl',
    'grid',
    'gap-4',
    'p-6',
    'grid-rows-[auto_minmax(0,1fr)_auto]',
];
const FULLSCREEN = [
    'inset-0',
    'h-[100dvh]',
    'max-h-none',
    'w-full',
    'max-w-none',
    'translate-x-0',
    'translate-y-0',
    'rounded-none',
    'ring-0',
];
const SAFE_AREA = 'pb-[calc(0.75rem+env(safe-area-inset-bottom))]';

const panel = (): HTMLElement => document.querySelector<HTMLElement>('[role="dialog"]')!;
const tokens = (): string[] => panel().className.split(/\s+/).filter(Boolean);
const handles = (): HTMLElement[] =>
    Array.from(panel().querySelectorAll<HTMLElement>('div')).filter(
        (el) => el.classList.contains('bg-border') && el.closest('[aria-hidden="true"]') !== null,
    );
const footer = (): HTMLElement =>
    document.querySelector<HTMLElement>('[data-testid="dialog-footer"]')!;

/** The engine mounts the content on a layout effect and its listeners on a zero-delay timer. */
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

function pressEscape(): void {
    fireEvent.keyDown(document.activeElement ?? document, { key: 'Escape' });
}

function NewJob(props: Partial<DialogProps>) {
    const [open, setOpen] = useState(true);
    return (
        <Dialog
            open={open}
            onOpenChange={setOpen}
            title="New job"
            footer={<button type="button">Book in</button>}
            {...props}
        >
            <p>Book a bike in.</p>
            <input aria-label="Customer" />
            <input aria-label="Bike" />
        </Dialog>
    );
}

async function renderJob(props: Partial<DialogProps> = {}) {
    const view = render(<NewJob {...props} />);
    await settle();
    return view;
}

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
});

describe('Dialog on phones: full screen', () => {
    it("keeps today's centred card without fullscreenBelow, on a phone too", async () => {
        const matchMedia = stubMatchMedia([BELOW_SM, BELOW_MD]);
        await renderJob();
        expect([...tokens()].sort()).toEqual([...CENTRED_DIALOG].sort());
        expect(footer().className).not.toContain('safe-area');
        // Not asked at all: a dialog that does not opt in reads no breakpoint.
        expect(matchMedia).not.toHaveBeenCalled();
        expect(handles()).toEqual([]);
    });

    it('keeps the centred card above the breakpoint', async () => {
        stubMatchMedia([]);
        await renderJob({ fullscreenBelow: 'sm' });
        expect([...tokens()].sort()).toEqual([...CENTRED_DIALOG].sort());
        expect(footer().className).not.toContain(SAFE_AREA);
    });

    it('fills the phone below the breakpoint', async () => {
        const matchMedia = stubMatchMedia([BELOW_SM]);
        await renderJob({ fullscreenBelow: 'sm' });
        expect(matchMedia).toHaveBeenCalledWith(BELOW_SM);
        for (const token of FULLSCREEN) expect(tokens()).toContain(token);
        // One class set: the centred position and the size step are gone, not overridden.
        for (const token of ['left-1/2', 'top-1/2', 'max-w-2xl', 'rounded-2xl', 'max-h-[90vh]']) {
            expect(tokens()).not.toContain(token);
        }
        expect(panel().className).toContain('h-[100dvh]');
        expect(footer().className.split(/\s+/)).toContain(SAFE_AREA);
    });

    it('reads md as its own breakpoint', async () => {
        stubMatchMedia([BELOW_MD]);
        const first = await renderJob({ fullscreenBelow: 'md' });
        expect(tokens()).toContain('h-[100dvh]');
        first.unmount();
        await renderJob({ fullscreenBelow: 'sm' });
        expect(tokens()).not.toContain('h-[100dvh]');
    });

    it('is ignored with an edge or a sheet', async () => {
        stubMatchMedia([BELOW_SM]);
        const first = await renderJob({ fullscreenBelow: 'sm', edge: 'end' });
        expect(tokens()).not.toContain('h-[100dvh]');
        expect(tokens()).toContain('end-0');
        first.unmount();
        await renderJob({ fullscreenBelow: 'sm', sheet: true });
        expect(tokens()).not.toContain('h-[100dvh]');
        expect(tokens()).toContain('max-h-[85dvh]');
    });

    it('draws the surface full screen too', async () => {
        stubMatchMedia([BELOW_SM]);
        render(<DialogSurface open label="Move job" fullscreenBelow="sm" />);
        await settle();
        for (const token of FULLSCREEN) expect(tokens()).toContain(token);
    });
});

describe('Dialog on phones: the sheet', () => {
    it('draws a sheet with a handle', async () => {
        stubMatchMedia([]);
        await renderJob({ sheet: true });
        expect(handles()).toHaveLength(1);
        expect(handles()[0]!.className.split(/\s+/).sort()).toEqual(
            ['bg-border', 'h-1', 'w-10', 'rounded-full'].sort(),
        );
        expect(handles()[0]!.parentElement!.getAttribute('aria-hidden')).toBe('true');
        expect(panel().firstElementChild).toBe(handles()[0]!.parentElement);
        for (const token of [
            'inset-x-0',
            'bottom-0',
            'max-h-[85dvh]',
            'rounded-t-[18px]',
            'rounded-b-none',
            'starting:translate-y-full',
            'transition-transform',
        ]) {
            expect(tokens()).toContain(token);
        }
        expect(tokens()).not.toContain('max-h-[90vh]');
        expect(tokens()).not.toContain('left-1/2');
        expect(footer().className.split(/\s+/)).toContain(SAFE_AREA);
    });

    it('takes the bottom edge whatever edge says', async () => {
        stubMatchMedia([]);
        await renderJob({ sheet: true, edge: 'end' });
        expect(tokens()).toContain('bottom-0');
        expect(tokens()).not.toContain('end-0');
    });

    it('draws the handle on the bare surface', async () => {
        stubMatchMedia([]);
        render(<DialogSurface open label="Move job" sheet />);
        await settle();
        expect(handles()).toHaveLength(1);
    });

    it('closes from Escape and from the close button', async () => {
        stubMatchMedia([]);
        const first = await renderJob({ sheet: true });
        pressEscape();
        await settle();
        expect(document.querySelector('[role="dialog"]')).toBeNull();
        first.unmount();
        await renderJob({ sheet: true });
        fireEvent.click(document.querySelector<HTMLElement>('[data-testid="dialog-close"]')!);
        await settle();
        expect(document.querySelector('[role="dialog"]')).toBeNull();
    });
});

describe('Dialog: initial focus', () => {
    it("keeps the engine's choice without initialFocus: the close button", async () => {
        await renderJob();
        expect(document.activeElement).toBe(document.querySelector('[data-testid="dialog-close"]'));
    });

    it('focuses the first field', async () => {
        await renderJob({ initialFocus: 'first-field' });
        expect(document.activeElement).toBe(document.querySelector('[aria-label="Customer"]'));
    });

    it('focuses the panel', async () => {
        await renderJob({ initialFocus: 'panel' });
        expect(document.activeElement).toBe(panel());
    });

    it('focuses the close button', async () => {
        await renderJob({ initialFocus: 'close' });
        expect(document.activeElement).toBe(document.querySelector('[data-testid="dialog-close"]'));
    });

    it('falls back to the panel for close when there is no close button', async () => {
        await renderJob({ initialFocus: 'close', hideClose: true });
        expect(document.activeElement).toBe(panel());
    });

    it('leaves the focus to a caller that prevents the open auto focus', async () => {
        await renderJob({
            initialFocus: 'first-field',
            onOpenAutoFocus: (event) => {
                event.preventDefault();
                document.querySelector<HTMLElement>('[aria-label="Bike"]')?.focus();
            },
        });
        expect(document.activeElement).toBe(document.querySelector('[aria-label="Bike"]'));
    });

    it('keeps a ref given to the close button route', async () => {
        const ref = { current: null as HTMLDivElement | null };
        await renderJob({ initialFocus: 'first-field', ref });
        expect(ref.current).toBe(panel());
    });

    it('focuses the first field of a bare surface', async () => {
        render(
            <DialogSurface open label="Move job" initialFocus="first-field">
                <button type="button">Bench 1</button>
                <input aria-label="Note" />
            </DialogSurface>,
        );
        await settle();
        expect(document.activeElement).toBe(document.querySelector('[aria-label="Note"]'));
    });
});

describe('Dialog: the 896px step', () => {
    it('adds the 896px step', () => {
        expect(DIALOG_SIZES.wide).toBe('max-w-4xl');
        expect(Object.keys(DIALOG_SIZES)).toEqual(['sm', 'md', 'lg', 'wide', 'xl', 'full']);
    });

    it('draws it on the dialog', async () => {
        await renderJob({ size: 'wide' });
        expect(tokens()).toContain('max-w-4xl');
        expect(tokens()).not.toContain('max-w-2xl');
    });
});

describe('Dialog: Escape closes one layer per press', () => {
    const options = [
        { value: 1, label: 'Bench 1' },
        { value: 2, label: 'Bench 2' },
    ];

    async function expectOneLayerPerPress(isPickerOpen: () => boolean) {
        expect(isPickerOpen()).toBe(true);
        pressEscape();
        await settle();
        expect(isPickerOpen()).toBe(false);
        expect(document.querySelector('[role="dialog"]')).not.toBeNull();
        // The second press is not a dead key: the dialog takes it.
        pressEscape();
        await settle();
        expect(document.querySelector('[role="dialog"]')).toBeNull();
    }

    it('closes the picker first: Select', async () => {
        function Host() {
            const [open, setOpen] = useState(true);
            const [list, setList] = useState(true);
            return (
                <Dialog open={open} onOpenChange={setOpen} title="Move job">
                    <Select open={list} onOpenChange={setList}>
                        <SelectTrigger aria-label="Bench">
                            <SelectValue placeholder="Bench" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="1">Bench 1</SelectItem>
                            <SelectItem value="2">Bench 2</SelectItem>
                        </SelectContent>
                    </Select>
                </Dialog>
            );
        }
        render(<Host />);
        await settle();
        await expectOneLayerPerPress(() => document.querySelector('[role="listbox"]') !== null);
    });

    it('closes the picker first: SearchSelect', async () => {
        function Host() {
            const [open, setOpen] = useState(true);
            const [value, setValue] = useState<number | null>(null);
            return (
                <Dialog open={open} onOpenChange={setOpen} title="Move job">
                    <SearchSelect
                        value={value}
                        onValueChange={(next) => setValue(next as number | null)}
                        options={options}
                        aria-label="Bench"
                    />
                </Dialog>
            );
        }
        render(<Host />);
        await settle();
        fireEvent.click(
            document.querySelector<HTMLElement>('[data-testid="search-select-trigger"]')!,
        );
        await settle();
        await expectOneLayerPerPress(
            () => document.querySelector('[data-testid="search-select-panel"]') !== null,
        );
    });

    it('closes the picker first: DatePicker', async () => {
        stubMatchMedia([]);
        function Host() {
            const [open, setOpen] = useState(true);
            const [value, setValue] = useState('2026-12-12');
            return (
                <Dialog open={open} onOpenChange={setOpen} title="Collect by">
                    <DatePicker value={value} onValueChange={setValue} aria-label="Collect by" />
                </Dialog>
            );
        }
        render(<Host />);
        await settle();
        fireEvent.click(document.querySelector<HTMLElement>('[data-testid="date-field-open"]')!);
        await settle();
        await expectOneLayerPerPress(() => document.querySelector('[data-date]') !== null);
    });
});

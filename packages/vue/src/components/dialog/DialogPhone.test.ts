import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, nextTick, ref } from 'vue';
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
import type { DialogFullscreenBelow, DialogInitialFocus } from '../../index';
import { DatePicker } from '../date-picker';

/**
 * The phone forms of the dialog (`fullscreenBelow`, `sheet`), the place the focus starts
 * (`initialFocus`), the 896px step, and the Escape order of a picker inside a dialog. The shipped
 * dialog's class set is pinned in `Dialog.test.ts`; the cases here pin that none of the new props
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
/** A `window.matchMedia` whose phone width can be changed while a dialog is open. */
function resizableMatchMedia() {
    let phone = false;
    const listeners = new Set<() => void>();
    vi.stubGlobal('matchMedia', (media: string) => ({
        get matches() {
            return phone && media === BELOW_SM;
        },
        media,
        onchange: null,
        addEventListener: (_: string, listener: () => void) => listeners.add(listener),
        removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
    }));
    return (next: boolean) => {
        phone = next;
        for (const listener of [...listeners]) listener();
    };
}
const BELOW_SM = '(max-width: 639px)';
const BELOW_MD = '(max-width: 767px)';

/** The shipped centred dialog, token for token (as `Dialog.test.ts` pins it). */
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
const SAFE_AREA_TOP = 'pt-[max(1.5rem,env(safe-area-inset-top))]';
const SURFACE_SAFE_AREA_TOP = 'pt-[env(safe-area-inset-top)]';

const panel = (): HTMLElement => document.querySelector<HTMLElement>('[role="dialog"]')!;
const tokens = (): string[] => panel().className.split(/\s+/).filter(Boolean);
const handles = (): HTMLElement[] =>
    Array.from(panel().querySelectorAll<HTMLElement>('div')).filter(
        (el) => el.classList.contains('bg-border') && el.closest('[aria-hidden="true"]') !== null,
    );
const footer = (): HTMLElement =>
    document.querySelector<HTMLElement>('[data-testid="dialog-footer"]')!;

const settle = async (): Promise<void> => {
    await flushPromises();
    await new Promise((resolve) => setTimeout(resolve, 20));
    await flushPromises();
};

function pressEscape(on: Element | Document = document.activeElement ?? document): void {
    on.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
    );
}

const NewJob = defineComponent({
    components: { JobDialog: Dialog },
    props: { extra: { type: Object, default: () => ({}) } },
    setup() {
        return { open: ref(true) };
    },
    template: `
        <JobDialog v-model:open="open" title="New job" v-bind="extra">
            <p>Book a bike in.</p>
            <label>Customer <input aria-label="Customer" /></label>
            <label>Bike <input aria-label="Bike" /></label>
            <template #footer><button type="button">Book in</button></template>
        </JobDialog>`,
});

const mounted: { unmount(): void }[] = [];
async function mountJob(extra: Record<string, unknown> = {}) {
    const wrapper = mount(NewJob, { props: { extra }, attachTo: document.body });
    mounted.push(wrapper);
    await settle();
    return wrapper;
}

afterEach(() => {
    for (const wrapper of mounted.splice(0)) wrapper.unmount();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
});

describe('Dialog on phones: full screen', () => {
    it("keeps today's centred card without fullscreenBelow, on a phone too", async () => {
        const matchMedia = stubMatchMedia([BELOW_SM, BELOW_MD]);
        await mountJob();
        expect([...tokens()].sort()).toEqual([...CENTRED_DIALOG].sort());
        expect(footer().className).not.toContain('safe-area');
        // Not asked at all: a dialog that does not opt in reads no breakpoint.
        expect(matchMedia).not.toHaveBeenCalled();
        expect(handles()).toEqual([]);
    });

    it('keeps the centred card above the breakpoint', async () => {
        stubMatchMedia([]);
        await mountJob({ fullscreenBelow: 'sm' });
        expect([...tokens()].sort()).toEqual([...CENTRED_DIALOG].sort());
        expect(footer().className).not.toContain(SAFE_AREA);
    });

    it('fills the phone below the breakpoint', async () => {
        const matchMedia = stubMatchMedia([BELOW_SM]);
        await mountJob({ fullscreenBelow: 'sm' });
        expect(matchMedia).toHaveBeenCalledWith(BELOW_SM);
        for (const token of FULLSCREEN) expect(tokens()).toContain(token);
        // One class set: the centred position and the size step are gone, not overridden.
        for (const token of ['left-1/2', 'top-1/2', 'max-w-2xl', 'rounded-2xl', 'max-h-[90vh]']) {
            expect(tokens()).not.toContain(token);
        }
        expect(panel().className).toContain('h-[100dvh]');
        expect(footer().className.split(/\s+/)).toContain(SAFE_AREA);
        // The header clears the top safe area, as the footer clears the bottom one.
        expect(tokens()).toContain(SAFE_AREA_TOP);
        // The dialog's own padding replaces the bare surface's inset, it does not add to it.
        expect(tokens()).not.toContain(SURFACE_SAFE_AREA_TOP);
    });

    it('takes no top safe area on the centred card', async () => {
        stubMatchMedia([]);
        await mountJob({ fullscreenBelow: 'sm' });
        expect(tokens()).not.toContain(SAFE_AREA_TOP);
        expect(tokens()).not.toContain(SURFACE_SAFE_AREA_TOP);
    });

    it('keeps the same panel, field, text and focus across the breakpoint', async () => {
        const resize = resizableMatchMedia();
        await mountJob({ fullscreenBelow: 'sm' });
        const before = panel();
        const field = document.querySelector<HTMLInputElement>('[aria-label="Customer"]')!;
        field.focus();
        field.value = 'Ada';
        expect(tokens()).not.toContain('h-[100dvh]');
        resize(true);
        await settle();
        expect(panel()).toBe(before);
        expect(tokens()).toContain('h-[100dvh]');
        expect(document.querySelector('[aria-label="Customer"]')).toBe(field);
        expect(field.value).toBe('Ada');
        expect(document.activeElement).toBe(field);
        resize(false);
        await settle();
        expect(panel()).toBe(before);
        expect([...tokens()].sort()).toEqual([...CENTRED_DIALOG].sort());
        expect(document.activeElement).toBe(field);
    });

    it('reads md as its own breakpoint', async () => {
        stubMatchMedia([BELOW_MD]);
        await mountJob({ fullscreenBelow: 'md' });
        expect(tokens()).toContain('h-[100dvh]');
        for (const wrapper of mounted.splice(0)) wrapper.unmount();
        document.body.innerHTML = '';
        await mountJob({ fullscreenBelow: 'sm' });
        expect(tokens()).not.toContain('h-[100dvh]');
    });

    it('is ignored with an edge or a sheet', async () => {
        stubMatchMedia([BELOW_SM]);
        await mountJob({ fullscreenBelow: 'sm', edge: 'end' });
        expect(tokens()).not.toContain('h-[100dvh]');
        expect(tokens()).toContain('end-0');
        for (const wrapper of mounted.splice(0)) wrapper.unmount();
        document.body.innerHTML = '';
        await mountJob({ fullscreenBelow: 'sm', sheet: true });
        expect(tokens()).not.toContain('h-[100dvh]');
        expect(tokens()).toContain('max-h-[85dvh]');
    });

    it('draws the surface full screen too', async () => {
        stubMatchMedia([BELOW_SM]);
        const wrapper = mount(DialogSurface, {
            props: { open: true, label: 'Move job', fullscreenBelow: 'sm' },
            attachTo: document.body,
        });
        mounted.push(wrapper);
        await settle();
        for (const token of FULLSCREEN) expect(tokens()).toContain(token);
        // A bare surface has no padding of its own, so its content clears a notch by the inset alone.
        expect(tokens()).toContain(SURFACE_SAFE_AREA_TOP);
    });

    it('gives the centred surface no top inset', async () => {
        stubMatchMedia([]);
        mounted.push(
            mount(DialogSurface, {
                props: { open: true, label: 'Move job', fullscreenBelow: 'sm' },
                attachTo: document.body,
            }),
        );
        await settle();
        expect(tokens()).not.toContain(SURFACE_SAFE_AREA_TOP);
    });
});

describe('Dialog on phones: the sheet', () => {
    it('draws a sheet with a handle', async () => {
        stubMatchMedia([]);
        await mountJob({ sheet: true });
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

    it('drops a size beside it, and says so in development', async () => {
        stubMatchMedia([]);
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        await mountJob({ sheet: true, size: 'sm' });
        expect(tokens()).not.toContain('max-w-sm');
        expect(warn).toHaveBeenCalledTimes(1);
        expect(String(warn.mock.calls[0]![0])).toContain('`size` has no effect on a sheet');
    });

    it('takes the bottom edge whatever edge says', async () => {
        stubMatchMedia([]);
        await mountJob({ sheet: true, edge: 'end' });
        expect(tokens()).toContain('bottom-0');
        expect(tokens()).not.toContain('end-0');
    });

    it('draws the handle on the bare surface', async () => {
        stubMatchMedia([]);
        const wrapper = mount(DialogSurface, {
            props: { open: true, label: 'Move job', sheet: true },
            attachTo: document.body,
        });
        mounted.push(wrapper);
        await settle();
        expect(handles()).toHaveLength(1);
    });

    it('draws a sheet without a handle when sheetHandle is false', async () => {
        stubMatchMedia([]);
        await mountJob({ sheet: true, sheetHandle: false });
        expect(handles()).toEqual([]);
        expect(panel().firstElementChild!.getAttribute('aria-hidden')).toBeNull();
        expect(tokens()).not.toContain('pt-0');
        expect(tokens()).toContain('grid-rows-[auto_minmax(0,1fr)_auto]');
        // Everything else of the sheet stays.
        for (const token of ['inset-x-0', 'bottom-0', 'max-h-[85dvh]', 'rounded-t-[18px]']) {
            expect(tokens()).toContain(token);
        }
        expect(footer().className.split(/\s+/)).toContain(SAFE_AREA);
        for (const wrapper of mounted.splice(0)) wrapper.unmount();
        document.body.innerHTML = '';
        await mountJob({ sheet: true, sheetHandle: false, hideClose: true, title: undefined });
        expect(handles()).toEqual([]);
        expect(tokens()).not.toContain('pt-0');
        expect(tokens()).toContain('grid-rows-[minmax(0,1fr)_auto]');
    });

    it('ignores sheetHandle without sheet', async () => {
        stubMatchMedia([]);
        // The engine's generated ids differ from one mount to the next; nothing else may.
        const markup = (): string =>
            panel().outerHTML.replace(
                /\s(id|aria-labelledby|aria-describedby|aria-controls)="[^"]*"/g,
                ' $1=""',
            );
        await mountJob();
        const plain = markup();
        for (const sheetHandle of [false, true]) {
            for (const wrapper of mounted.splice(0)) wrapper.unmount();
            document.body.innerHTML = '';
            await mountJob({ sheetHandle });
            expect(markup()).toBe(plain);
        }
    });

    // Fails if: `sheetHandle` reaches the full-screen form, or turns a sheet's handle back on
    // when `fullscreenBelow` stands beside it.
    it('pairs sheetHandle=false with fullscreenBelow', async () => {
        stubMatchMedia([BELOW_SM]);
        const markup = (): string =>
            panel().outerHTML.replace(
                /\s(id|aria-labelledby|aria-describedby|aria-controls)="[^"]*"/g,
                ' $1=""',
            );
        await mountJob({ fullscreenBelow: 'sm' });
        const full = markup();
        expect(tokens()).toContain('h-[100dvh]');
        for (const wrapper of mounted.splice(0)) wrapper.unmount();
        document.body.innerHTML = '';
        await mountJob({ fullscreenBelow: 'sm', sheetHandle: false });
        expect(markup()).toBe(full);
        expect(handles()).toEqual([]);

        // With a sheet the sheet wins, as it does over `fullscreenBelow` alone, and has no handle.
        for (const wrapper of mounted.splice(0)) wrapper.unmount();
        document.body.innerHTML = '';
        await mountJob({ fullscreenBelow: 'sm', sheet: true, sheetHandle: false });
        expect(handles()).toEqual([]);
        expect(tokens()).not.toContain('h-[100dvh]');
        expect(tokens()).toContain('max-h-[85dvh]');
        expect(tokens()).not.toContain('pt-0');
    });

    it('draws no handle on the bare surface when sheetHandle is false', async () => {
        stubMatchMedia([]);
        const wrapper = mount(DialogSurface, {
            props: { open: true, label: 'Move job', sheet: true, sheetHandle: false },
            attachTo: document.body,
        });
        mounted.push(wrapper);
        await settle();
        expect(handles()).toEqual([]);
        expect(tokens()).toContain('bottom-0');
    });

    it('closes from the close button and from Escape', async () => {
        stubMatchMedia([]);
        const wrapper = await mountJob({ sheet: true });
        pressEscape();
        await settle();
        expect(document.querySelector('[role="dialog"]')).toBeNull();
        (wrapper.vm as unknown as { open: boolean }).open = true;
        await settle();
        document.querySelector<HTMLElement>('[data-testid="dialog-close"]')!.click();
        await settle();
        expect(document.querySelector('[role="dialog"]')).toBeNull();
    });
});

describe('Dialog: initial focus', () => {
    it("keeps the engine's choice without initialFocus: the close button", async () => {
        await mountJob();
        expect(document.activeElement).toBe(document.querySelector('[data-testid="dialog-close"]'));
    });

    it('focuses the first field', async () => {
        await mountJob({ initialFocus: 'first-field' });
        expect(document.activeElement).toBe(document.querySelector('[aria-label="Customer"]'));
    });

    it('moves on when the first field refuses the focus, as a browser does for a hidden one', async () => {
        const focus = HTMLElement.prototype.focus;
        vi.spyOn(HTMLElement.prototype, 'focus').mockImplementation(function (
            this: HTMLElement,
            options?: FocusOptions,
        ) {
            if (this.getAttribute('aria-label') !== 'Customer') focus.call(this, options);
        });
        await mountJob({ initialFocus: 'first-field' });
        expect(document.activeElement).toBe(document.querySelector('[aria-label="Bike"]'));
    });

    it('focuses the panel', async () => {
        await mountJob({ initialFocus: 'panel' });
        expect(document.activeElement).toBe(panel());
    });

    it('focuses the close button', async () => {
        await mountJob({ initialFocus: 'close' });
        expect(document.activeElement).toBe(document.querySelector('[data-testid="dialog-close"]'));
    });

    it('falls back to the panel for close when there is no close button', async () => {
        await mountJob({ initialFocus: 'close', hideClose: true });
        expect(document.activeElement).toBe(panel());
    });

    it('leaves the focus to a caller that prevents the open auto focus', async () => {
        const Host = defineComponent({
            components: { JobDialog: Dialog },
            setup() {
                const prevent = (event: Event) => {
                    event.preventDefault();
                    document.querySelector<HTMLElement>('[aria-label="Bike"]')?.focus();
                };
                return { prevent };
            },
            template: `<JobDialog :open="true" title="New job" initial-focus="first-field" @open-auto-focus="prevent">
                <input aria-label="Customer" /><input aria-label="Bike" /></JobDialog>`,
        });
        mounted.push(mount(Host, { attachTo: document.body }));
        await settle();
        expect(document.activeElement).toBe(document.querySelector('[aria-label="Bike"]'));
    });

    it('focuses the first field of a bare surface', async () => {
        const wrapper = mount(DialogSurface, {
            props: { open: true, label: 'Move job', initialFocus: 'first-field' },
            slots: { default: '<button type="button">Bench 1</button><input aria-label="Note" />' },
            attachTo: document.body,
        });
        mounted.push(wrapper);
        await settle();
        expect(document.activeElement).toBe(document.querySelector('[aria-label="Note"]'));
    });
});

describe('Dialog: the prop types', () => {
    it('exports the two new prop types from the barrel, so a wrapper can type its own', () => {
        const below: DialogFullscreenBelow = 'sm';
        const focus: DialogInitialFocus = 'first-field';
        expect([below, focus]).toEqual(['sm', 'first-field']);
    });
});

describe('Dialog: the 896px step', () => {
    it('adds the 896px step', () => {
        expect(DIALOG_SIZES.wide).toBe('max-w-4xl');
        expect(Object.keys(DIALOG_SIZES)).toEqual(['sm', 'md', 'lg', 'wide', 'xl', 'full']);
    });

    it('draws it on the dialog', async () => {
        await mountJob({ size: 'wide' });
        expect(tokens()).toContain('max-w-4xl');
        expect(tokens()).not.toContain('max-w-2xl');
    });
});

describe('Dialog: Escape closes one layer per press', () => {
    const options = [
        { value: 1, label: 'Bench 1' },
        { value: 2, label: 'Bench 2' },
    ];

    async function expectOneLayerPerPress(isPickerOpen: () => boolean, host: { open: boolean }) {
        expect(isPickerOpen()).toBe(true);
        pressEscape();
        await settle();
        expect(isPickerOpen()).toBe(false);
        expect(host.open).toBe(true);
        expect(document.querySelector('[role="dialog"]')).not.toBeNull();
        // The second press is not a dead key: the dialog takes it.
        pressEscape();
        await settle();
        expect(host.open).toBe(false);
        expect(document.querySelector('[role="dialog"]')).toBeNull();
    }

    it('closes the picker first: Select', async () => {
        const Host = defineComponent({
            components: {
                JobDialog: Dialog,
                BenchSelect: Select,
                SelectContent,
                SelectItem,
                SelectTrigger,
                SelectValue,
            },
            setup: () => ({ open: ref(true), listOpen: ref(false) }),
            template: `<JobDialog v-model:open="open" title="Move job">
                <BenchSelect v-model:open="listOpen"><SelectTrigger aria-label="Bench"><SelectValue placeholder="Bench" /></SelectTrigger>
                <SelectContent><SelectItem value="1">Bench 1</SelectItem><SelectItem value="2">Bench 2</SelectItem></SelectContent></BenchSelect>
            </JobDialog>`,
        });
        const wrapper = mount(Host, { attachTo: document.body });
        mounted.push(wrapper);
        await settle();
        const vm = wrapper.vm as unknown as { open: boolean; listOpen: boolean };
        vm.listOpen = true;
        await settle();
        await nextTick();
        await expectOneLayerPerPress(() => vm.listOpen, vm);
    });

    it('closes the picker first: SearchSelect', async () => {
        const Host = defineComponent({
            components: { JobDialog: Dialog, SearchSelect },
            setup: () => ({ open: ref(true), value: ref(null), options }),
            template: `<JobDialog v-model:open="open" title="Move job">
                <SearchSelect v-model="value" :options="options" aria-label="Bench" />
            </JobDialog>`,
        });
        const wrapper = mount(Host, { attachTo: document.body });
        mounted.push(wrapper);
        await settle();
        document.querySelector<HTMLElement>('[data-slot="search-select"] > button')!.click();
        await settle();
        const listShown = () =>
            document.querySelector('[data-testid="search-select-panel"]') !== null;
        await expectOneLayerPerPress(listShown, wrapper.vm as unknown as { open: boolean });
    });

    it('closes the phone sheet first: DatePicker in a full-screen dialog', async () => {
        stubMatchMedia([BELOW_SM]);
        const Host = defineComponent({
            components: { JobDialog: Dialog, DatePicker },
            setup: () => ({ open: ref(true), value: ref('2026-12-12') }),
            template: `<JobDialog v-model:open="open" title="Collect by" fullscreen-below="sm">
                <DatePicker v-model="value" aria-label="Collect by" />
            </JobDialog>`,
        });
        const wrapper = mount(Host, { attachTo: document.body });
        mounted.push(wrapper);
        await settle();
        const dialog = panel();
        expect(dialog.className).toContain('h-[100dvh]');
        document.querySelector<HTMLElement>('[data-testid="date-field-open"]')!.click();
        await settle();
        const sheet = () => document.querySelector<HTMLElement>('[data-testid="date-field-sheet"]');
        expect(sheet()).not.toBeNull();
        expect(sheet()!.contains(document.activeElement)).toBe(true);
        const vm = wrapper.vm as unknown as { open: boolean };
        pressEscape();
        await settle();
        expect(sheet()).toBeNull();
        expect(vm.open).toBe(true);
        expect(document.activeElement).toBe(document.querySelector('[aria-label="Collect by"]'));
        pressEscape();
        await settle();
        expect(vm.open).toBe(false);
        expect(document.querySelector('[role="dialog"]')).toBeNull();
    });

    it('closes the picker first: DatePicker', async () => {
        stubMatchMedia([]);
        const Host = defineComponent({
            components: { JobDialog: Dialog, DatePicker },
            setup: () => ({ open: ref(true), value: ref('2026-12-12') }),
            template: `<JobDialog v-model:open="open" title="Collect by">
                <DatePicker v-model="value" aria-label="Collect by" />
            </JobDialog>`,
        });
        const wrapper = mount(Host, { attachTo: document.body });
        mounted.push(wrapper);
        await settle();
        document.querySelector<HTMLElement>('[data-testid="date-field-open"]')!.click();
        await settle();
        const calendarShown = () => document.querySelector('[data-date]') !== null;
        await expectOneLayerPerPress(calendarShown, wrapper.vm as unknown as { open: boolean });
    });
});

import { holdFocusReturn } from '@noix-dev/brix-core';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSSRApp, defineComponent, h, nextTick, ref } from 'vue';
import { renderToString } from 'vue/server-renderer';
import FrameInspector from './FrameInspector.vue';
import { INSPECTOR_WIDE } from './inspectorClasses';

const ROOT = '[data-slot="frame-inspector"]';
const MAIN = '[data-slot="frame-inspector-main"]';
const PANEL = '[data-slot="frame-inspector-panel"]';
const SEPARATOR = '[data-slot="frame-inspector-separator"]';
// The close button is the last control in the panel's head (the button family writes its own slot).
const CLOSE = '[data-slot="frame-pane-head"] > button:last-child';
const SHEET = '[data-slot="frame-inspector-sheet"]';

/** jsdom lays nothing out: the frame is `frame` px wide, and every other element 0. */
let frame = 1200;
let observers: (() => void)[] = [];
const mounted: VueWrapper[] = [];

beforeEach(() => {
    frame = 1200;
    observers = [];
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: Element,
    ) {
        const width = this.matches(ROOT) ? frame : 0;
        const box = { left: 0, top: 0, width, height: 600, right: width, bottom: 600 };
        return { ...box, x: 0, y: 0, toJSON: () => box } as DOMRect;
    });
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (
        this: HTMLElement,
    ) {
        return this.matches(ROOT) ? frame : 0;
    });
    vi.stubGlobal(
        'ResizeObserver',
        class {
            constructor(private readonly callback: () => void) {}
            observe() {
                observers.push(this.callback);
            }
            disconnect() {
                observers = observers.filter((callback) => callback !== this.callback);
            }
        },
    );
});
afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
});

/** Resizes the frame and tells its observer. */
async function resize(width: number) {
    frame = width;
    observers.forEach((callback) => callback());
    await flushPromises();
}

const MAIN_SLOT = () => [
    h('button', { type: 'button', 'data-toggle': '' }, 'Details'),
    h('table', [h('tbody', [h('tr', [h('td', 'Chain, 11-speed')])])]),
];
const PANEL_SLOT = () => [
    h('p', 'In stock: 14'),
    h('button', { type: 'button', 'data-in-panel': '' }, 'Reorder'),
];

function frameOf(props: Record<string, unknown> = {}, slots: Record<string, () => unknown> = {}) {
    const wrapper = mount(FrameInspector, {
        attachTo: document.body,
        props: { panelTitle: 'Chain, 11-speed', ...props },
        slots: { default: MAIN_SLOT, panel: PANEL_SLOT, ...slots },
    });
    mounted.push(wrapper);
    return wrapper;
}

/** A frame whose `open` lives in a parent, as `v-model:open` keeps it. */
function controlled(start: boolean, props: Record<string, unknown> = {}) {
    const open = ref(start);
    const Host = defineComponent({
        setup: () => () =>
            h(
                FrameInspector,
                {
                    panelTitle: 'Chain, 11-speed',
                    open: open.value,
                    'onUpdate:open': (value: boolean) => (open.value = value),
                    ...props,
                },
                { default: MAIN_SLOT, panel: PANEL_SLOT },
            ),
    });
    const wrapper = mount(Host, { attachTo: document.body });
    mounted.push(wrapper);
    return { wrapper, open };
}

const el = (wrapper: VueWrapper, selector: string) => wrapper.get(selector).element as HTMLElement;
const width = (wrapper: VueWrapper) =>
    el(wrapper, ROOT).style.getPropertyValue('--frame-inspector-width');

describe('FrameInspector', () => {
    it('draws the main region alone while closed, and its own scroller', () => {
        const wrapper = frameOf();
        expect(wrapper.find(MAIN).exists()).toBe(true);
        expect(wrapper.find(MAIN).classes()).toContain('overflow-auto');
        expect(wrapper.find(MAIN).classes()).toContain('flex-1');
        expect(wrapper.find(PANEL).exists()).toBe(false);
        expect(wrapper.find(SEPARATOR).exists()).toBe(false);
        expect(wrapper.text()).not.toContain('In stock');
    });

    it('draws the panel at the end as a complementary region named by its title', () => {
        const wrapper = frameOf({ open: true });
        const root = el(wrapper, ROOT);
        const panel = el(wrapper, PANEL);
        expect(root.lastElementChild).toBe(panel);
        expect(panel.tagName).toBe('ASIDE');
        const title = panel.querySelector('h2');
        expect(title?.textContent).toBe('Chain, 11-speed');
        expect(panel.getAttribute('aria-labelledby')).toBe(title?.id);
        expect(panel.querySelector('[data-slot="frame-pane-body"]')?.className).toContain(
            'overflow-y-auto',
        );
        expect(panel.className).toContain('border-s');
        expect(panel.className).toContain(INSPECTOR_WIDE.md);
        expect(width(wrapper)).toBe('380px');
        const close = el(wrapper, CLOSE);
        expect(close.getAttribute('aria-label')).toBe('Close');
    });

    it('takes the panel id a toggle names', () => {
        const wrapper = frameOf({ open: true, resizable: true, panelId: 'part-details' });
        expect(el(wrapper, PANEL).id).toBe('part-details');
        expect(el(wrapper, SEPARATOR).getAttribute('aria-controls')).toBe('part-details');
    });

    it('names its widths by size', () => {
        expect(width(frameOf({ open: true, size: 'sm' }))).toBe('320px');
        expect(width(frameOf({ open: true, size: 'lg' }))).toBe('440px');
    });

    it('draws the panel-actions slot between the title and the close button', () => {
        const wrapper = frameOf(
            { open: true },
            { 'panel-actions': () => h('button', { 'data-action': '' }, 'Edit') },
        );
        const head = el(wrapper, PANEL).querySelector('[data-slot="frame-pane-head"]');
        const order = [...(head?.children ?? [])].map(
            (child) => child.tagName + (child.hasAttribute('data-action') ? ':action' : ''),
        );
        expect(order).toEqual(['H2', 'BUTTON:action', 'BUTTON']);
    });

    describe('open and close', () => {
        it('closes itself uncontrolled, from its close button', async () => {
            const wrapper = frameOf({ open: true });
            await wrapper.get(CLOSE).trigger('click');
            expect(wrapper.emitted('update:open')).toEqual([[false]]);
            expect(wrapper.find(PANEL).exists()).toBe(false);
        });

        it('follows a parent that owns the state, both ways', async () => {
            const { wrapper, open } = controlled(false);
            expect(wrapper.find(PANEL).exists()).toBe(false);
            open.value = true;
            await nextTick();
            expect(wrapper.find(PANEL).exists()).toBe(true);
            await wrapper.get(CLOSE).trigger('click');
            expect(open.value).toBe(false);
            expect(wrapper.find(PANEL).exists()).toBe(false);
        });

        it('moves no focus as it opens beside the main region', async () => {
            const { wrapper, open } = controlled(false);
            const toggle = el(wrapper, '[data-toggle]');
            toggle.focus();
            open.value = true;
            await flushPromises();
            expect(document.activeElement).toBe(toggle);
        });

        it('gives the focus back to the opener when its close button closes it', async () => {
            const { wrapper, open } = controlled(false);
            const toggle = el(wrapper, '[data-toggle]');
            toggle.focus();
            open.value = true;
            await flushPromises();
            el(wrapper, CLOSE).focus();
            await wrapper.get(CLOSE).trigger('click');
            await flushPromises();
            expect(document.activeElement).toBe(toggle);
        });

        it('gives the focus back to what the menu held when its row opened the panel', async () => {
            const { wrapper, open } = controlled(false);
            const kebab = el(wrapper, '[data-toggle]');
            const item = document.createElement('button');
            document.body.append(item);
            item.focus();
            holdFocusReturn(kebab);
            open.value = true;
            await flushPromises();
            item.remove();
            el(wrapper, CLOSE).focus();
            await wrapper.get(CLOSE).trigger('click');
            await flushPromises();
            expect(document.activeElement).toBe(kebab);
        });

        it('gives it to the main region when the opener is in the panel', async () => {
            const wrapper = frameOf({ open: true });
            el(wrapper, '[data-in-panel]').focus();
            await wrapper.setProps({ open: false });
            await flushPromises();
            expect(document.activeElement).toBe(el(wrapper, MAIN));
        });

        it('moves nothing when the panel closes while the focus is elsewhere', async () => {
            const outside = document.createElement('button');
            document.body.append(outside);
            const wrapper = frameOf({ open: true });
            outside.focus();
            await wrapper.setProps({ open: false });
            await flushPromises();
            expect(document.activeElement).toBe(outside);
        });
    });

    describe('the separator', () => {
        const press = async (wrapper: VueWrapper, key: string, extra = {}) => {
            await wrapper.get(SEPARATOR).trigger('keydown', { key, ...extra });
        };
        const widths = (wrapper: VueWrapper) =>
            (wrapper.emitted('update:panelWidth') ?? []).map(([value]) => value);

        it('is a named vertical separator valued in pixels, controlling the panel', () => {
            const wrapper = frameOf({ open: true, resizable: true, size: 'sm' });
            const separator = el(wrapper, SEPARATOR);
            expect(separator.getAttribute('role')).toBe('separator');
            expect(separator.getAttribute('aria-orientation')).toBe('vertical');
            expect(separator.getAttribute('tabindex')).toBe('0');
            expect(separator.getAttribute('aria-label')).toBe('Resize the panel');
            expect(separator.getAttribute('aria-controls')).toBe(el(wrapper, PANEL).id);
            expect(separator.getAttribute('aria-valuenow')).toBe('320');
            expect(separator.getAttribute('aria-valuemin')).toBe('280');
            expect(separator.getAttribute('aria-valuemax')).toBe('560');
            expect(separator.className).toContain(INSPECTOR_WIDE.md);
            expect(el(wrapper, PANEL).className).not.toContain('border-s');
            expect(separator.nextElementSibling).toBe(el(wrapper, PANEL));
        });

        it('is drawn only while the panel is open', () => {
            expect(frameOf({ resizable: true }).find(SEPARATOR).exists()).toBe(false);
        });

        it('widens the panel with the arrow pointing away from it, by 16 and 64px', async () => {
            const wrapper = frameOf({ open: true, resizable: true });
            await press(wrapper, 'ArrowLeft');
            await press(wrapper, 'ArrowRight', { shiftKey: true });
            // The model is the frame's own here, so the second press starts from the first's width.
            expect(widths(wrapper)).toEqual([396, 332]);
        });

        it('goes to the ends with Home and End, and clamps at the end', async () => {
            const wrapper = frameOf({ open: true, resizable: true, panelWidth: 552 });
            await press(wrapper, 'ArrowLeft');
            await wrapper.setProps({ panelWidth: 560 });
            await press(wrapper, 'ArrowLeft');
            await press(wrapper, 'Home');
            await press(wrapper, 'End');
            expect(widths(wrapper)).toEqual([560, 280, 560]);
        });

        it('follows the reading direction', async () => {
            const wrapper = frameOf({ open: true, resizable: true, style: 'direction: rtl' });
            await press(wrapper, 'ArrowRight');
            expect(widths(wrapper)).toEqual([396]);
        });

        it('leaves a key pressed with Alt, Ctrl or Meta to the browser', async () => {
            const wrapper = frameOf({ open: true, resizable: true });
            for (const modifier of ['altKey', 'ctrlKey', 'metaKey']) {
                const event = new KeyboardEvent('keydown', {
                    key: 'ArrowLeft',
                    [modifier]: true,
                    bubbles: true,
                    cancelable: true,
                });
                el(wrapper, SEPARATOR).dispatchEvent(event);
                expect(event.defaultPrevented).toBe(false);
            }
            expect(widths(wrapper)).toEqual([]);
        });

        it('keeps the main region 360px when the frame narrows, and writes nothing', async () => {
            const wrapper = frameOf({ open: true, resizable: true, panelWidth: 520 });
            await resize(800);
            expect(width(wrapper)).toBe('440px');
            expect(el(wrapper, SEPARATOR).getAttribute('aria-valuemax')).toBe('440');
            expect(widths(wrapper)).toEqual([]);
        });

        it('draws a fixed size narrower to leave the main region 360px, never under 280px', async () => {
            const wrapper = frameOf({ open: true, size: 'lg' });
            await resize(780);
            expect(width(wrapper)).toBe('420px');
            await resize(1200);
            expect(width(wrapper)).toBe('440px');
        });

        it('puts the size back on a double click', async () => {
            const wrapper = frameOf({ open: true, resizable: true, panelWidth: 500 });
            await wrapper.get(SEPARATOR).trigger('dblclick');
            expect(widths(wrapper)).toEqual([380]);
        });

        it('draws the width while a pointer drags it, growing as it travels to the start', async () => {
            const wait = (ms = 5) => new Promise<void>((resolve) => setTimeout(resolve, ms));
            const pointer = (type: string, x: number) =>
                new PointerEvent(type, {
                    bubbles: true,
                    cancelable: true,
                    pointerId: 1,
                    pointerType: 'mouse',
                    isPrimary: true,
                    button: 0,
                    buttons: type === 'pointerup' ? 0 : 1,
                    clientX: x,
                    clientY: 300,
                });
            const wrapper = frameOf({ open: true, resizable: true });
            await wait();
            el(wrapper, SEPARATOR).dispatchEvent(pointer('pointerdown', 800));
            await flushPromises();
            window.dispatchEvent(pointer('pointermove', 795));
            window.dispatchEvent(pointer('pointermove', 740));
            await flushPromises();
            expect(width(wrapper)).toBe('440px');
            window.dispatchEvent(pointer('pointerup', 740));
            await flushPromises();
            await wait();
            expect(widths(wrapper)).toEqual([440]);
        });
    });

    describe('below its breakpoint', () => {
        it('draws an open panel as a sheet from the end, with the focus in it', async () => {
            // A narrow frame that mounts with the panel open shows the sheet.
            frame = 600;
            const { wrapper } = controlled(true);
            await flushPromises();
            expect(wrapper.find(PANEL).exists()).toBe(false);
            const sheet = document.querySelector<HTMLElement>(SHEET);
            expect(sheet).not.toBeNull();
            expect(sheet?.getAttribute('role')).toBe('dialog');
            expect(sheet?.className).toContain('end-0');
            expect(sheet?.className).toContain('max-w-[380px]');
            expect(document.querySelector('[data-testid="dialog-overlay"]')).not.toBeNull();
            expect(sheet?.textContent).toContain('In stock: 14');
            const name = document.getElementById(sheet?.getAttribute('aria-labelledby') ?? '');
            expect(name?.textContent).toBe('Chain, 11-speed');
            await flushPromises();
            expect(sheet?.contains(document.activeElement)).toBe(true);
        });

        it('is a sheet only once it has measured itself, and never under no layout', async () => {
            frame = 0;
            const wrapper = frameOf({ open: true });
            expect(wrapper.find(PANEL).exists()).toBe(true);
            expect(document.querySelector(SHEET)).toBeNull();
        });

        it('closes on Escape and gives the focus back to the opener', async () => {
            frame = 600;
            const { wrapper, open } = controlled(false);
            await flushPromises();
            const toggle = el(wrapper, '[data-toggle]');
            toggle.focus();
            open.value = true;
            await flushPromises();
            const sheet = document.querySelector<HTMLElement>(SHEET)!;
            expect(sheet.contains(document.activeElement)).toBe(true);
            sheet.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
            await flushPromises();
            expect(open.value).toBe(false);
            expect(document.querySelector(SHEET)).toBeNull();
            expect(document.activeElement).toBe(toggle);
        });

        it('closes the panel when the frame narrows with the focus outside it, and moves nothing', async () => {
            const { wrapper, open } = controlled(false, { resizable: true });
            const toggle = el(wrapper, '[data-toggle]');
            toggle.focus();
            open.value = true;
            await flushPromises();
            await resize(600);
            expect(open.value).toBe(false);
            expect(document.querySelector(SHEET)).toBeNull();
            expect(wrapper.find(PANEL).exists()).toBe(false);
            expect(document.activeElement).toBe(toggle);
            // The next explicit open draws the sheet.
            open.value = true;
            await flushPromises();
            expect(document.querySelector(SHEET)).not.toBeNull();
        });

        it('becomes the sheet when the frame narrows with the focus in the panel, and carries it', async () => {
            const { wrapper, open } = controlled(false);
            const toggle = el(wrapper, '[data-toggle]');
            toggle.focus();
            open.value = true;
            await flushPromises();
            el(wrapper, '[data-in-panel]').focus();
            const focus = vi.spyOn(HTMLElement.prototype, 'focus');
            await resize(600);
            expect(open.value).toBe(true);
            const sheet = document.querySelector<HTMLElement>(SHEET)!;
            expect(sheet.contains(document.activeElement)).toBe(true);
            // A layout change scrolls nothing.
            const into = focus.mock.contexts.indexOf(document.activeElement as HTMLElement);
            expect(focus.mock.calls[into]?.[0]).toEqual({ preventScroll: true });
            sheet.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
            await flushPromises();
            expect(open.value).toBe(false);
            expect(document.activeElement).toBe(toggle);
        });

        it('gives the focus back to the opener after the frame narrowed with the panel open', async () => {
            const { wrapper, open } = controlled(false);
            const toggle = el(wrapper, '[data-toggle]');
            toggle.focus();
            open.value = true;
            await flushPromises();
            el(wrapper, '[data-in-panel]').focus();
            await resize(600);
            const sheet = document.querySelector<HTMLElement>(SHEET)!;
            expect(sheet.contains(document.activeElement)).toBe(true);
            sheet.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
            await flushPromises();
            expect(open.value).toBe(false);
            expect(document.activeElement).toBe(toggle);
        });

        it('gives the focus to the main region when a narrow frame mounted open', async () => {
            frame = 600;
            const { wrapper, open } = controlled(true);
            await flushPromises();
            const sheet = document.querySelector<HTMLElement>(SHEET)!;
            sheet.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
            await flushPromises();
            expect(open.value).toBe(false);
            expect(document.activeElement).toBe(el(wrapper, MAIN));
        });

        it('closes from its own close button', async () => {
            frame = 600;
            const { open } = controlled(true);
            await flushPromises();
            document
                .querySelector<HTMLElement>(
                    `${SHEET} [data-slot="frame-pane-head"] > button:last-child`,
                )!
                .click();
            await flushPromises();
            expect(open.value).toBe(false);
        });

        it('draws no separator in the sheet, and the panel beside the main region again when wide', async () => {
            frame = 600;
            const { wrapper, open } = controlled(true, { resizable: true });
            await flushPromises();
            expect(wrapper.find(SEPARATOR).exists()).toBe(false);
            expect(document.querySelector(`${SHEET} [role="separator"]`)).toBeNull();
            await resize(1200);
            await flushPromises();
            expect(open.value).toBe(true);
            expect(document.querySelector(SHEET)).toBeNull();
            // Focus the sheet held goes to the panel beside the main region, not to an opener.
            expect(document.activeElement).toBe(el(wrapper, PANEL));
            expect(wrapper.find(PANEL).exists()).toBe(true);
            expect(wrapper.find(SEPARATOR).exists()).toBe(true);
        });

        it('writes no open as it mounts open, narrow or wide', async () => {
            for (const width of [600, 1200]) {
                frame = width;
                const wrapper = frameOf({ open: true });
                await flushPromises();
                expect(wrapper.emitted('update:open')).toBeUndefined();
            }
        });

        it('reads the fractional width the container query reads', async () => {
            frame = 767.5;
            controlled(true);
            await flushPromises();
            expect(document.querySelector(SHEET)).not.toBeNull();
        });

        it('stays beside the main region at the breakpoint itself', async () => {
            frame = 768;
            const { wrapper } = controlled(true);
            await flushPromises();
            expect(document.querySelector(SHEET)).toBeNull();
            expect(wrapper.find(PANEL).exists()).toBe(true);
        });

        it('takes its breakpoint from sheetBelow', async () => {
            frame = 900;
            const { wrapper } = controlled(true, { sheetBelow: 'lg' });
            await flushPromises();
            expect(wrapper.find(PANEL).exists()).toBe(false);
            expect(document.querySelector(SHEET)).not.toBeNull();
        });
    });

    it('renders on a server and hydrates without a mismatch, then measures', async () => {
        const Host = defineComponent({
            setup: () => () =>
                h(
                    FrameInspector,
                    { panelTitle: 'Chain, 11-speed', open: true, resizable: true },
                    { default: MAIN_SLOT, panel: PANEL_SLOT },
                ),
        });
        const html = await renderToString(createSSRApp(Host));
        expect(html).toContain('data-slot="frame-inspector-panel"');
        expect(html).toContain('--frame-inspector-width:380px');
        const container = document.createElement('div');
        container.innerHTML = html;
        document.body.append(container);
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        const app = createSSRApp(Host);
        app.mount(container);
        await flushPromises();
        expect(warn.mock.calls.flat().join(' ')).not.toMatch(/mismatch/i);
        expect(error).not.toHaveBeenCalled();
        expect(container.querySelector(PANEL)).not.toBeNull();
        app.unmount();
    });

    it('exposes the two scrollers and the focus move', async () => {
        const wrapper = frameOf({ open: true });
        const exposed = wrapper.vm as unknown as {
            main: HTMLElement;
            panel: HTMLElement;
            focusPanel(): void;
        };
        expect(exposed.main).toBe(el(wrapper, MAIN));
        expect(exposed.panel.textContent).toContain('In stock');
        exposed.focusPanel();
        expect(document.activeElement).toBe(el(wrapper, PANEL));
    });

    it('lands class and attributes on the root and keeps its own width beside a style', () => {
        const wrapper = frameOf({
            open: true,
            class: 'bg-muted',
            'data-testid': 'inspector',
            style: 'color: red',
        });
        const root = el(wrapper, ROOT);
        expect(root.classList.contains('bg-muted')).toBe(true);
        expect(root.dataset.testid).toBe('inspector');
        expect(root.style.color).toBe('red');
        expect(width(wrapper)).toBe('380px');
    });
});

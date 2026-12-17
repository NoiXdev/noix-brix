import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSSRApp, defineComponent, h, nextTick, ref } from 'vue';
import { renderToString } from 'vue/server-renderer';
import FrameListDetail from './FrameListDetail.vue';
import { STACK } from './listDetailClasses';

const ROOT = '[data-slot="frame-list-detail"]';
const LIST = '[data-slot="frame-list"]';
const DETAIL = '[data-slot="frame-detail"]';
const SEPARATOR = '[data-slot="frame-list-detail-separator"]';
const BACK = '[data-slot="frame-list-detail-back"]';
const SKIP = '[data-slot="frame-list-detail-skip"]';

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
    // The frame reads its content box (`clientWidth` less padding), as the container query does.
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

const ROWS = () =>
    ['W-1042', 'W-1043', 'W-1044'].map((job) =>
        h(
            'button',
            {
                type: 'button',
                'data-job': job,
                'aria-current': job === 'W-1043' ? 'true' : undefined,
            },
            job,
        ),
    );

function frameOf(props: Record<string, unknown> = {}, slots: Record<string, () => unknown> = {}) {
    const wrapper = mount(FrameListDetail, {
        attachTo: document.body,
        props: { listLabel: 'Repair jobs', ...props },
        slots: {
            'list-head': () => h('input', { 'aria-label': 'Search jobs' }),
            list: ROWS,
            detail: () => h('p', 'Front brake pads worn'),
            ...slots,
        },
    });
    mounted.push(wrapper);
    return wrapper;
}

const el = (wrapper: VueWrapper, selector: string) => wrapper.get(selector).element as HTMLElement;
const width = (wrapper: VueWrapper) =>
    el(wrapper, ROOT).style.getPropertyValue('--frame-list-width');

describe('FrameListDetail', () => {
    it('draws two named regions, the list first, with a head, a body and no empty foot', () => {
        const wrapper = frameOf();
        const [list, detail] = wrapper.findAll('section').map((section) => section.element) as [
            HTMLElement,
            HTMLElement,
        ];
        expect(list.matches(LIST)).toBe(true);
        expect(detail.matches(DETAIL)).toBe(true);
        expect(list.getAttribute('aria-label')).toBe('Repair jobs');
        expect(list.querySelector('[data-slot="frame-pane-head"] input')).not.toBeNull();
        expect(list.querySelector('[data-slot="frame-pane-body"]')!.textContent).toBe(
            'W-1042W-1043W-1044',
        );
        expect(list.querySelector('[data-slot="frame-pane-foot"]')).toBeNull();
        expect(wrapper.find('main').exists()).toBe(false);
        expect(wrapper.find(SEPARATOR).exists()).toBe(false);
    });

    it('draws no head when the head slot renders nothing, and a foot when given one', () => {
        const wrapper = frameOf(
            {},
            { 'list-head': () => [], 'list-foot': () => h('p', '12 jobs') },
        );
        const list = el(wrapper, LIST);
        expect(list.querySelector('[data-slot="frame-pane-head"]')).toBeNull();
        expect(list.querySelector('[data-slot="frame-pane-foot"]')!.textContent).toBe('12 jobs');
    });

    it.each([
        ['sm', '280px'],
        ['md', '340px'],
        ['lg', '400px'],
    ])('gives the list the %s size, %s', (listSize, px) => {
        expect(width(frameOf({ listSize }))).toBe(px);
    });

    it('reads no listWidth without resizable, and draws the rule on the list instead', () => {
        const wrapper = frameOf({ listWidth: 300 });
        expect(width(wrapper)).toBe('340px');
        expect(wrapper.get(LIST).classes()).toContain('border-e');
    });

    describe('the empty detail', () => {
        it('draws the empty state with an h2 and names the detail by its title', () => {
            const wrapper = frameOf();
            const detail = el(wrapper, DETAIL);
            expect(detail.querySelector('h2')!.textContent).toBe('Nothing selected');
            expect(detail.textContent).toContain('Choose an item from the list to see it here.');
            expect(detail.getAttribute('aria-label')).toBe('Nothing selected');
            expect(detail.textContent).not.toContain('Front brake pads worn');
        });

        it('takes its own words, and the empty slot whole', () => {
            const worded = frameOf({ emptyTitle: 'No job chosen', emptyText: 'Choose a job.' });
            expect(el(worded, DETAIL).querySelector('h2')!.textContent).toBe('No job chosen');
            expect(el(worded, DETAIL).textContent).toContain('Choose a job.');
            const slotted = frameOf({}, { empty: () => h('p', 'Pick a bike') });
            expect(el(slotted, DETAIL).textContent).toBe('Pick a bike');
        });

        it.each([{ listBusy: true }, { emptyHidden: true }])(
            'draws none with %o, and names the detail "Details"',
            (props) => {
                const detail = el(frameOf(props), DETAIL);
                expect(detail.querySelector('h2')).toBeNull();
                expect(detail.getAttribute('aria-label')).toBe('Details');
            },
        );

        it('names the detail "Details" when the empty slot replaces the empty state', () => {
            const slotted = frameOf({}, { empty: () => h('p', 'Pick a bike') });
            expect(el(slotted, DETAIL).getAttribute('aria-label')).toBe('Details');
        });
    });

    it('sets aria-busy on the busy pane only', () => {
        const wrapper = frameOf({ open: true, detailBusy: true });
        expect(el(wrapper, DETAIL).getAttribute('aria-busy')).toBe('true');
        expect(el(wrapper, LIST).hasAttribute('aria-busy')).toBe(false);
    });

    describe('an open item', () => {
        it('draws the detail, its head row and foot, and names it', () => {
            const wrapper = frameOf(
                { open: true, detailLabel: 'W-1043, Wheel build' },
                {
                    'detail-head': () => h('h2', 'W-1043'),
                    'detail-foot': () => h('p', 'Add a note'),
                },
            );
            const detail = el(wrapper, DETAIL);
            expect(detail.getAttribute('aria-label')).toBe('W-1043, Wheel build');
            expect(detail.querySelector('h2')!.textContent).toBe('W-1043');
            expect(detail.querySelector('[data-slot="frame-pane-foot"]')!.textContent).toBe(
                'Add a note',
            );
            expect(detail.textContent).toContain('Front brake pads worn');
        });

        it('names an open detail "Details" without detailLabel', () => {
            expect(el(frameOf({ open: true }), DETAIL).getAttribute('aria-label')).toBe('Details');
        });

        it('draws the skip link first in the list, only side by side, and it moves focus', async () => {
            const wrapper = frameOf({ open: true, detailLabel: 'W-1043' });
            const skip = el(wrapper, SKIP);
            expect(el(wrapper, LIST).firstElementChild).toBe(skip);
            expect(skip.textContent).toBe('Skip to the details');
            expect(skip.getAttribute('href')).toBe(`#${el(wrapper, DETAIL).id}`);
            expect(skip.className).toContain('sr-only');
            expect(skip.className).toContain(STACK.md.wide);
            skip.click();
            expect(document.activeElement).toBe(el(wrapper, DETAIL));
            expect(frameOf().find(SKIP).exists()).toBe(false);
        });

        it('draws the back control as a button that emits back, worded by the list label', async () => {
            const wrapper = frameOf({ open: true });
            const back = el(wrapper, BACK);
            expect(back.tagName).toBe('BUTTON');
            expect(back.textContent?.trim()).toBe('Repair jobs');
            expect(back.className).toContain(STACK.md.stacked);
            back.click();
            expect(wrapper.emitted('back')).toHaveLength(1);
            await wrapper.setProps({ backLabel: 'All jobs' });
            expect(el(wrapper, BACK).textContent?.trim()).toBe('All jobs');
        });

        it("draws the back control through the application's RouterLink with backTo", () => {
            const RouterLink = defineComponent({
                props: { to: { type: [String, Object], required: true } },
                setup:
                    (props, { slots }) =>
                    () =>
                        h('a', { href: String(props.to), 'data-router': '' }, slots.default?.()),
            });
            const wrapper = mount(FrameListDetail, {
                props: { listLabel: 'Repair jobs', open: true, backTo: '/jobs' },
                global: { components: { RouterLink } },
            });
            mounted.push(wrapper);
            const back = el(wrapper, BACK);
            expect(back.tagName).toBe('A');
            expect(back.getAttribute('href')).toBe('/jobs');
            expect(back.hasAttribute('data-router')).toBe(true);
        });

        it('draws a button that emits back for a backTo the door cannot draw', () => {
            const wrapper = frameOf({ open: true, backTo: { name: 'jobs' } });
            const back = el(wrapper, BACK);
            expect(back.tagName).toBe('BUTTON');
            back.click();
            expect(wrapper.emitted('back')).toHaveLength(1);
        });

        it('hides the head of a detail with no head row side by side, and shows it stacked', () => {
            const head = frameOf({ open: true })
                .get(`${DETAIL} [data-slot="frame-pane-head"]`)
                .classes();
            expect(head).toContain('hidden');
            expect(head).toContain(`@max-[768px]/frame-list-detail:inline-flex`);
        });
    });

    describe('stacking', () => {
        it('hides the list while open and the detail while closed, below the breakpoint only', async () => {
            const wrapper = frameOf();
            expect(el(wrapper, LIST).className).toContain(STACK.md.alone);
            expect(el(wrapper, DETAIL).className).toContain(STACK.md.hidden);
            expect(STACK.md.hidden.split(' ')).toEqual([
                '@max-[768px]/frame-list-detail:invisible',
                '@max-[768px]/frame-list-detail:absolute',
                '@max-[768px]/frame-list-detail:inset-0',
                '@max-[768px]/frame-list-detail:w-full',
            ]);
            await wrapper.setProps({ open: true });
            expect(el(wrapper, LIST).className).toContain(STACK.md.hidden);
            expect(el(wrapper, DETAIL).className).not.toContain('invisible');
            // Both panes stay mounted: the list keeps its rows and its field.
            expect(el(wrapper, LIST).querySelectorAll('[data-job]')).toHaveLength(3);
        });

        it.each(['sm', 'lg', 'xl', '2xl'] as const)('stacks below %s when asked', (stackBelow) => {
            const wrapper = frameOf({ stackBelow, open: true });
            expect(el(wrapper, LIST).className).toContain(STACK[stackBelow].hidden);
            expect(el(wrapper, BACK).className).toContain(STACK[stackBelow].stacked);
        });

        it('makes the hidden pane inert once it has measured itself stacked, and only then', async () => {
            const wrapper = frameOf({ open: true });
            expect(el(wrapper, LIST).hasAttribute('inert')).toBe(false);
            expect(el(wrapper, DETAIL).hasAttribute('inert')).toBe(false);
            await resize(500);
            expect(el(wrapper, LIST).hasAttribute('inert')).toBe(true);
            expect(el(wrapper, DETAIL).hasAttribute('inert')).toBe(false);
            await wrapper.setProps({ open: false });
            expect(el(wrapper, LIST).hasAttribute('inert')).toBe(false);
            expect(el(wrapper, DETAIL).hasAttribute('inert')).toBe(true);
            await resize(900);
            expect(el(wrapper, DETAIL).hasAttribute('inert')).toBe(false);
        });

        it("reads the root's content box, as the container query does", async () => {
            frame = 800;
            const wrapper = frameOf({ open: true, style: 'padding: 0 20px' });
            await flushPromises();
            // 800 less 40px of padding is 760, under the 768px of md.
            expect(el(wrapper, LIST).hasAttribute('inert')).toBe(true);
        });

        it('keeps its width as a flex item', () => {
            expect(el(frameOf(), ROOT).classList).toContain('w-full');
        });

        it('writes the same markup whatever the frame measures, so a server and a client agree', async () => {
            frame = 500;
            const narrow = frameOf({ open: true }).html();
            frame = 1200;
            expect(frameOf({ open: true }).html().replace(/v-\d+/g, '')).toBe(
                narrow.replace(/v-\d+/g, ''),
            );
        });
    });

    it('hydrates an open, resizable frame with a stored width without a mismatch, then measures', async () => {
        frame = 500;
        const app = () =>
            createSSRApp(() =>
                h(
                    FrameListDetail,
                    { listLabel: 'Repair jobs', open: true, resizable: true, listWidth: 400 },
                    { list: ROWS, detail: () => h('p', 'Front brake pads worn') },
                ),
            );
        const html = await renderToString(app());
        expect(html).not.toContain('inert');
        const container = document.createElement('div');
        container.innerHTML = html;
        document.body.append(container);
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        const hydrated = app();
        hydrated.mount(container);
        await flushPromises();
        expect(warn).not.toHaveBeenCalled();
        expect(error).not.toHaveBeenCalled();
        // Measured after hydration: stacked, so the list is inert from now on.
        expect(container.querySelector(LIST)!.hasAttribute('inert')).toBe(true);
        hydrated.unmount();
    });

    describe('focus in a stacked frame', () => {
        it('moves nothing on the first render', () => {
            frame = 500;
            const before = document.activeElement;
            frameOf({ open: true });
            expect(document.activeElement).toBe(before);
        });

        it('moves to the back control on open and back to the row on close', async () => {
            frame = 500;
            const wrapper = frameOf();
            const row = el(wrapper, '[data-job="W-1044"]');
            row.focus();
            await wrapper.setProps({ open: true });
            await flushPromises();
            expect(document.activeElement).toBe(el(wrapper, BACK));
            await wrapper.setProps({ open: false });
            await flushPromises();
            expect(document.activeElement).toBe(row);
        });

        it('falls back to the current row when the row that had focus is gone, then the pane', async () => {
            frame = 500;
            const rows = ref(['W-1042', 'W-1043', 'W-1044']);
            const wrapper = frameOf(
                {},
                {
                    list: () =>
                        rows.value.map((job) =>
                            h(
                                'button',
                                {
                                    'data-job': job,
                                    'aria-current': job === 'W-1043' ? 'page' : undefined,
                                },
                                job,
                            ),
                        ),
                },
            );
            el(wrapper, '[data-job="W-1044"]').focus();
            await wrapper.setProps({ open: true });
            await flushPromises();
            rows.value = ['W-1042', 'W-1043'];
            await wrapper.setProps({ open: false });
            await flushPromises();
            expect(document.activeElement).toBe(el(wrapper, '[data-job="W-1043"]'));
            await wrapper.setProps({ open: true });
            await flushPromises();
            rows.value = [];
            await wrapper.setProps({ open: false });
            await flushPromises();
            expect(document.activeElement).toBe(el(wrapper, LIST));
        });

        it('steals nothing when focus is outside the frame', async () => {
            frame = 500;
            const outside = document.createElement('input');
            document.body.append(outside);
            const wrapper = frameOf();
            outside.focus();
            await wrapper.setProps({ open: true });
            await flushPromises();
            expect(document.activeElement).toBe(outside);
        });

        it('moves nothing side by side', async () => {
            const wrapper = frameOf();
            const row = el(wrapper, '[data-job="W-1042"]');
            row.focus();
            await wrapper.setProps({ open: true });
            await flushPromises();
            expect(document.activeElement).toBe(row);
        });

        it('moves focus in the list to the back control when the frame narrows with an item open', async () => {
            const wrapper = frameOf({ open: true });
            const row = el(wrapper, '[data-job="W-1042"]');
            row.focus();
            await resize(900);
            expect(document.activeElement).toBe(row);
            await resize(500);
            expect(document.activeElement).toBe(el(wrapper, BACK));
        });

        it('leaves focus on the page when the frame never held it, as a window resize does', async () => {
            const wrapper = frameOf({ open: true });
            (document.activeElement as HTMLElement | null)?.blur();
            await resize(500);
            expect(document.activeElement).toBe(document.body);
            expect(el(wrapper, LIST).hasAttribute('inert')).toBe(true);
        });

        it('puts focus that fell from the frame on the back control, scrolling nothing', async () => {
            const wrapper = frameOf({ open: true });
            const row = el(wrapper, '[data-job="W-1042"]');
            row.focus();
            row.blur();
            const focus = vi.spyOn(HTMLElement.prototype, 'focus');
            await resize(500);
            expect(document.activeElement).toBe(el(wrapper, BACK));
            expect(focus).toHaveBeenLastCalledWith({ preventScroll: true });
        });

        it('moves focus in the one frame that held it last, of two on a page', async () => {
            const first = frameOf({ open: true });
            const second = frameOf({ open: true });
            const row = el(second, '[data-job="W-1043"]');
            row.focus();
            row.blur();
            await resize(500);
            expect(document.activeElement).toBe(el(second, BACK));
            el(first, '[data-job="W-1042"]').focus();
            (document.activeElement as HTMLElement).blur();
            await resize(900);
            await resize(500);
            expect(document.activeElement).toBe(el(first, BACK));
        });

        it('takes its first width above 0 as its first layout, not a change', async () => {
            frame = 0;
            const wrapper = frameOf({ open: true });
            const row = el(wrapper, '[data-job="W-1042"]');
            row.focus();
            await resize(500);
            expect(document.activeElement).toBe(row);
            await resize(900);
            await resize(500);
            expect(document.activeElement).toBe(el(wrapper, BACK));
        });

        it('moves focus as a resize does when stackBelow changes at runtime', async () => {
            const wrapper = frameOf({ open: true });
            const row = el(wrapper, '[data-job="W-1042"]');
            row.focus();
            await wrapper.setProps({ stackBelow: 'xl' });
            await flushPromises();
            expect(document.activeElement).toBe(el(wrapper, BACK));
            await wrapper.setProps({ stackBelow: 'md' });
            await flushPromises();
            expect(document.activeElement).toBe(el(wrapper, DETAIL));
        });

        it('moves focus on the back control to the detail pane when the frame widens', async () => {
            frame = 500;
            const wrapper = frameOf({ open: true });
            el(wrapper, BACK).focus();
            await resize(900);
            expect(document.activeElement).toBe(el(wrapper, DETAIL));
        });

        it('moves focus in a drawn empty detail to the list when the frame narrows', async () => {
            const wrapper = frameOf(
                {},
                { empty: () => h('button', { type: 'button', 'data-new': '' }, 'New job') },
            );
            el(wrapper, '[data-new]').focus();
            await resize(500);
            expect(document.activeElement).toBe(el(wrapper, '[data-job="W-1043"]'));
        });
    });

    it('scrolls the detail body to the top when detailScrollKey changes, and the list not', async () => {
        const wrapper = frameOf({ open: true, detailScrollKey: 'W-1042' });
        const vm = wrapper.vm as unknown as { list: HTMLElement; detail: HTMLElement };
        vm.detail.scrollTop = 300;
        vm.list.scrollTop = 200;
        await wrapper.setProps({ detailScrollKey: 'W-1043' });
        expect(vm.detail.scrollTop).toBe(0);
        expect(vm.list.scrollTop).toBe(200);
    });

    it('exposes the two bodies and the two focus moves', () => {
        const wrapper = frameOf({ open: true });
        const vm = wrapper.vm as unknown as {
            list: HTMLElement;
            detail: HTMLElement;
            focusList(): void;
            focusDetail(): void;
        };
        expect(vm.list).toBe(el(wrapper, `${LIST} [data-slot="frame-pane-body"]`));
        expect(vm.detail).toBe(el(wrapper, `${DETAIL} [data-slot="frame-pane-body"]`));
        vm.focusDetail();
        expect(document.activeElement).toBe(el(wrapper, DETAIL));
        vm.focusList();
        expect(document.activeElement).toBe(el(wrapper, '[data-job="W-1043"]'));
    });

    describe('the separator', () => {
        const press = async (wrapper: VueWrapper, key: string, shiftKey = false) => {
            await wrapper.get(SEPARATOR).trigger('keydown', { key, shiftKey });
        };
        const widths = (wrapper: VueWrapper) =>
            (wrapper.emitted('update:listWidth') ?? []).map(([value]) => value);

        it('is a named vertical separator valued in pixels, controlling the list', () => {
            const wrapper = frameOf({ resizable: true, listSize: 'sm' });
            const separator = el(wrapper, SEPARATOR);
            expect(separator.getAttribute('role')).toBe('separator');
            expect(separator.getAttribute('aria-orientation')).toBe('vertical');
            expect(separator.getAttribute('tabindex')).toBe('0');
            expect(separator.getAttribute('aria-label')).toBe('Resize the list');
            expect(separator.getAttribute('aria-controls')).toBe(el(wrapper, LIST).id);
            expect(separator.getAttribute('aria-valuenow')).toBe('280');
            expect(separator.getAttribute('aria-valuemin')).toBe('240');
            expect(separator.getAttribute('aria-valuemax')).toBe('480');
            expect(separator.className).toContain(STACK.md.wide);
            expect(separator.className).toContain('z-10');
            expect(wrapper.get(LIST).classes()).not.toContain('border-e');
        });

        it('steps by 16px, by 64px with Shift, to the ends with Home and End, clamped', async () => {
            const wrapper = frameOf({ resizable: true });
            await press(wrapper, 'ArrowRight');
            await press(wrapper, 'ArrowRight', true);
            await press(wrapper, 'ArrowLeft');
            await press(wrapper, 'End');
            await press(wrapper, 'ArrowRight');
            await press(wrapper, 'Home');
            await press(wrapper, 'ArrowLeft');
            await press(wrapper, 'Tab');
            // A key at an end writes nothing: the width did not change.
            expect(widths(wrapper)).toEqual([356, 420, 404, 480, 240]);
            expect(el(wrapper, SEPARATOR).getAttribute('aria-valuenow')).toBe('240');
            expect(width(wrapper)).toBe('240px');
        });

        it('follows the reading direction', async () => {
            const wrapper = frameOf({ resizable: true, style: 'direction: rtl' });
            await press(wrapper, 'ArrowLeft');
            expect(widths(wrapper)).toEqual([356]);
        });

        it('clamps to what leaves the detail 360px when the frame narrows, and writes nothing', async () => {
            const wrapper = frameOf({ resizable: true, listWidth: 460 });
            expect(width(wrapper)).toBe('460px');
            await resize(700);
            expect(width(wrapper)).toBe('340px');
            expect(el(wrapper, SEPARATOR).getAttribute('aria-valuemax')).toBe('340');
            expect(widths(wrapper)).toEqual([]);
            await resize(500);
            expect(el(wrapper, SEPARATOR).getAttribute('aria-valuemax')).toBe('240');
        });

        it('shows the parent its value when the parent does not take the change', async () => {
            const wrapper = frameOf({
                resizable: true,
                listWidth: 300,
                'onUpdate:listWidth': () => {},
            });
            await press(wrapper, 'ArrowRight');
            expect(widths(wrapper)).toEqual([316]);
            expect(width(wrapper)).toBe('300px');
        });

        it('puts the size back on a double click', async () => {
            const wrapper = frameOf({ resizable: true, listSize: 'lg', listWidth: 300 });
            await wrapper.get(SEPARATOR).trigger('dblclick');
            expect(widths(wrapper)).toEqual([400]);
        });

        it('puts the size back on a double click while the frame draws the stored width clamped', async () => {
            const wrapper = frameOf({ resizable: true, listWidth: 460 });
            await resize(700);
            expect(width(wrapper)).toBe('340px');
            await wrapper.get(SEPARATOR).trigger('dblclick');
            expect(widths(wrapper)).toEqual([340]);
            const sized = frameOf({ resizable: true, listWidth: 340 });
            await sized.get(SEPARATOR).trigger('dblclick');
            expect(widths(sized)).toEqual([]);
        });

        it('leaves a key pressed with Alt, Ctrl or Meta to the browser', async () => {
            const wrapper = frameOf({ resizable: true });
            for (const modifier of ['altKey', 'ctrlKey', 'metaKey']) {
                for (const key of ['ArrowLeft', 'ArrowRight', 'Home', 'End']) {
                    const event = new KeyboardEvent('keydown', {
                        key,
                        [modifier]: true,
                        bubbles: true,
                        cancelable: true,
                    });
                    el(wrapper, SEPARATOR).dispatchEvent(event);
                    expect(event.defaultPrevented).toBe(false);
                }
            }
            await nextTick();
            expect(widths(wrapper)).toEqual([]);
            expect(width(wrapper)).toBe('340px');
        });

        describe('by pointer', () => {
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
            async function dragBy(wrapper: VueWrapper, dx: number, end: 'up' | 'escape') {
                await wait();
                el(wrapper, SEPARATOR).dispatchEvent(pointer('pointerdown', 340));
                await flushPromises();
                window.dispatchEvent(pointer('pointermove', 345));
                window.dispatchEvent(pointer('pointermove', 340 + dx));
                await flushPromises();
                const during = width(wrapper);
                const dragging = el(wrapper, SEPARATOR).hasAttribute('data-dragging');
                if (end === 'up') window.dispatchEvent(pointer('pointerup', 340 + dx));
                else
                    window.dispatchEvent(
                        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
                    );
                await flushPromises();
                await wait();
                return { during, dragging };
            }

            it('draws the width while dragging and writes it once at the end, clamped', async () => {
                const wrapper = frameOf({ resizable: true });
                const { during, dragging } = await dragBy(wrapper, 60, 'up');
                expect(dragging).toBe(true);
                expect(during).toBe('400px');
                expect(widths(wrapper)).toEqual([400]);
                expect(el(wrapper, SEPARATOR).hasAttribute('data-dragging')).toBe(false);
                const far = frameOf({ resizable: true });
                await dragBy(far, 400, 'up');
                expect(widths(far)).toEqual([480]);
            });

            it('puts the width back on Escape and writes nothing', async () => {
                const wrapper = frameOf({ resizable: true });
                const { during } = await dragBy(wrapper, -60, 'escape');
                expect(during).toBe('280px');
                expect(width(wrapper)).toBe('340px');
                expect(widths(wrapper)).toEqual([]);
            });

            it('guards a separator drawn after mount, and lets it go when it goes', async () => {
                const wrapper = frameOf();
                await wrapper.setProps({ resizable: true });
                await flushPromises();
                await wait();
                const touch = (type: string) =>
                    new PointerEvent(type, {
                        bubbles: true,
                        cancelable: true,
                        pointerId: 2,
                        pointerType: 'touch',
                        isPrimary: true,
                        button: 0,
                        buttons: 1,
                        clientX: 340,
                        clientY: 300,
                    });
                const separator = el(wrapper, SEPARATOR);
                separator.dispatchEvent(touch('pointerdown'));
                const menu = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
                separator.dispatchEvent(menu);
                // A held touch on the handle opens no menu: the engine's guard is on it.
                expect(menu.defaultPrevented).toBe(true);
                window.dispatchEvent(
                    new PointerEvent('pointercancel', { pointerId: 2, pointerType: 'touch' }),
                );
                await wrapper.setProps({ resizable: false });
                await flushPromises();
                expect(wrapper.find(SEPARATOR).exists()).toBe(false);
            });

            it('drags the other way in a right-to-left frame', async () => {
                const wrapper = frameOf({ resizable: true, style: 'direction: rtl' });
                await dragBy(wrapper, -60, 'up');
                expect(widths(wrapper)).toEqual([400]);
            });
        });
    });

    it('lands class and attributes on the root and keeps its own width beside a style', () => {
        const wrapper = frameOf({ class: 'border-t', id: 'jobs', style: 'color: red' });
        const root = el(wrapper, ROOT);
        expect(root.id).toBe('jobs');
        expect(root.classList).toContain('border-t');
        expect(root.classList).toContain('@container/frame-list-detail');
        expect(root.style.color).toBe('red');
        expect(width(wrapper)).toBe('340px');
    });

    it('re-renders nothing it does not own when open flips', async () => {
        const Probe = defineComponent({
            setup: (_, { expose }) => {
                const value = ref('');
                expose({ value });
                return () => h('input', { value: value.value, 'aria-label': 'Search jobs' });
            },
        });
        const wrapper = frameOf({}, { 'list-head': () => h(Probe) });
        const input = el(wrapper, 'input') as HTMLInputElement;
        input.value = 'brake';
        await wrapper.setProps({ open: true });
        await nextTick();
        expect(el(wrapper, 'input')).toBe(input);
        expect(input.value).toBe('brake');
    });
});

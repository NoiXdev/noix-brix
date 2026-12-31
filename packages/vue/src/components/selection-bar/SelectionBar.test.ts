import { createLinkDoor } from '../../linkDoor';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, ref } from 'vue';
import { ConfirmDialog, Dialog, SelectionBar, type RowMenuAction } from '../../index';
import { provideUiLabels } from '../../labels';

/** The bar's laid-out width, and every button's: jsdom lays nothing out. */
let barWidth = 0;
let buttonWidth = 100;
let phone = false;
const observers = new Set<() => void>();

beforeEach(() => {
    barWidth = 0;
    buttonWidth = 100;
    phone = false;
    observers.clear();
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(function (
        this: HTMLElement,
    ) {
        return this.dataset.slot === 'selection-bar-group' ? barWidth : 0;
    });
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (
        this: HTMLElement,
    ) {
        return this.dataset.slot === 'selection-bar-lead' && barWidth > 0 ? 200 : 0;
    });
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
        this: Element,
    ) {
        const width = this.tagName === 'BUTTON' || this.tagName === 'A' ? buttonWidth : 0;
        return new DOMRect(0, 0, width, 20);
    });
    vi.stubGlobal(
        'ResizeObserver',
        class {
            private readonly run: () => void;
            constructor(run: () => void) {
                this.run = run;
            }
            observe(target: HTMLElement): void {
                if (target.dataset.slot === 'selection-bar-group') observers.add(this.run);
            }
            unobserve(): void {}
            disconnect(): void {
                observers.delete(this.run);
            }
        },
    );
    // The menu's panel watches its anchor with one where a `ResizeObserver` exists.
    vi.stubGlobal(
        'IntersectionObserver',
        class {
            observe(): void {}
            disconnect(): void {}
        },
    );
    vi.stubGlobal('matchMedia', (query: string) => ({
        matches: phone && query === '(max-width: 639px)',
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
    }));
});

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

async function settle(): Promise<void> {
    await flushPromises();
    await new Promise((resolve) => setTimeout(resolve, 20));
    await flushPromises();
}
async function resize(width: number): Promise<void> {
    barWidth = width;
    observers.forEach((run) => run());
    await settle();
}
const Glyph = defineComponent({ render: () => h('svg', { 'data-testid': 'glyph' }) });
const names = ['Share', 'Move', 'Print', 'Archive', 'Delete'];
const five = (handler = vi.fn()): RowMenuAction[] =>
    names.map((label) => ({ label, handler, testid: label.toLowerCase(), icon: Glyph }));

const group = () => document.querySelector<HTMLElement>('[role="group"][aria-label="Selection"]');
const byId = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
/** A button's name: its label, the hidden copy a tooltip names it by, or its text. */
function nameOf(button: HTMLElement): string {
    const by = button.getAttribute('aria-labelledby');
    return (
        button.getAttribute('aria-label') ??
        (by === null ? button.textContent! : document.getElementById(by)!.textContent!)
    ).trim();
}
const drawn = () => [...document.querySelectorAll<HTMLElement>('[data-bar-action]')].map(nameOf);
const rows = () =>
    [...document.querySelectorAll('[role="menuitem"]')].map((row) => row.textContent!.trim());
async function click(id: string): Promise<void> {
    byId(id).click();
    await settle();
}
const openMore = () => click('selection-bar-more');
async function escape(repeat = false): Promise<void> {
    document.activeElement!.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true, repeat }),
    );
    await settle();
}

async function bar(props: Record<string, unknown>, toolbar?: string): Promise<VueWrapper> {
    const wrapper = mount(SelectionBar, {
        props: { count: 3, ...props } as never,
        slots: toolbar === undefined ? {} : { default: toolbar },
        attachTo: document.body,
    }) as unknown as VueWrapper;
    mounted.push(wrapper);
    await settle();
    return wrapper;
}

/** A list beside the bar, the way a caller composes the two. */
async function page(start = 3): Promise<void> {
    const Page = defineComponent({
        components: { SelectionBar },
        setup() {
            const count = ref(start);
            const list = ref<HTMLElement | null>(null);
            const actions: RowMenuAction[] = [
                {
                    label: 'Delete',
                    testid: 'delete',
                    danger: true,
                    handler: () => (count.value = 0),
                },
            ];
            return { count, list, actions };
        },
        template: `
            <SelectionBar :count="count" :total="214" :actions="actions" :return-focus="list"
                @clear="count = 0">
                <button data-testid="tool" @click="count = 5">Select five</button>
            </SelectionBar>
            <div ref="list">
                <button tabindex="-1">Box</button>
                <div data-testid="stop" tabindex="0" />
            </div>`,
    });
    mounted.push(mount(Page, { attachTo: document.body }));
    await settle();
}

describe('SelectionBar', () => {
    it('stands in the place of the toolbar, which stays mounted and cannot be reached', async () => {
        const wrapper = await bar({ count: 0 }, '<input data-testid="term" />');
        const toolbar = wrapper.get<HTMLElement>('[data-slot="selection-bar-toolbar"]').element;
        const field = byId('term');
        expect(group()).toBeNull();
        expect(toolbar.hasAttribute('inert')).toBe(false);

        await wrapper.setProps({ count: 3, total: 1214 });
        expect(group()!.textContent).toContain('Selected: 3 of 1,214');
        expect(byId('term')).toBe(field);
        expect(toolbar.hasAttribute('inert')).toBe(true);
        expect(toolbar.classList).toContain('invisible');
        // One grid cell for both, each at least 44px high, so nothing moves.
        for (const part of [toolbar, group()!]) {
            for (const name of ['col-start-1', 'row-start-1', 'min-h-11']) {
                expect(part.classList).toContain(name);
            }
        }
        await wrapper.setProps({ count: 0 });
        expect(toolbar.hasAttribute('inert')).toBe(false);
    });

    it('puts the class and every attribute on the root, which is always there', async () => {
        const wrapper = await bar({ count: 0, id: 'bar', class: 'mt-4' });
        expect(wrapper.element.id).toBe('bar');
        expect(wrapper.element.className).toBe('relative grid grid-cols-[minmax(0,1fr)] mt-4');
        expect(wrapper.find('[data-slot="selection-bar-toolbar"]').exists()).toBe(false);
    });

    it('counts alone without a total, and takes its words from the label contract', async () => {
        const Host = defineComponent({
            setup() {
                provideUiLabels({
                    selectionBarCount: '{count} picked',
                    selectionBarLabel: 'Picked',
                });
                return () => h(SelectionBar, { count: 3, onSelectAll: () => {} });
            },
        });
        mounted.push(mount(Host, { attachTo: document.body }));
        await settle();
        const picked = document.querySelector('[role="group"][aria-label="Picked"]')!;
        expect(picked.textContent).toContain('3 picked');
        expect(nameOf(byId('selection-bar-select-all'))).toBe('Select all');
    });

    it('offers "Select all" only while it is listened for and not everything is chosen', async () => {
        const all = vi.fn();
        await bar({ total: 9 });
        expect(byId('selection-bar-select-all')).toBeNull();
        mounted.pop()!.unmount();
        const wrapper = await bar({ total: 9, onSelectAll: all });
        expect(nameOf(byId('selection-bar-select-all'))).toBe('Select all 9');
        await click('selection-bar-select-all');
        expect(all).toHaveBeenCalledOnce();
        await wrapper.setProps({ count: 9 });
        expect(byId('selection-bar-select-all')).toBeNull();
    });

    describe('what fits', () => {
        it('draws every action while they fit, and no menu button', async () => {
            barWidth = 1000;
            await bar({ actions: five() });
            expect(drawn()).toEqual(names);
            expect(byId('selection-bar-more')).toBeNull();
        });

        it('folds the last ones first, in the order of the caller, and unfolds again', async () => {
            barWidth = 1000;
            await bar({ actions: five() });
            // 600 - 200 - 8 = 392: the menu button and two more, with their gaps.
            await resize(600);
            expect(drawn()).toEqual(['Share', 'Move']);
            await openMore();
            expect(rows()).toEqual(['Print', 'Archive', 'Delete']);
            await escape();
            await resize(320);
            expect(drawn()).toEqual([]);
            await resize(1000);
            expect(drawn()).toEqual(names);
        });

        it('measures again when a label grows', async () => {
            barWidth = 900;
            const wrapper = await bar({ actions: five() });
            expect(drawn()).toHaveLength(5);
            buttonWidth = 200;
            await wrapper.setProps({
                actions: five().map((action) => ({ ...action, label: `${action.label} now` })),
            });
            await settle();
            expect(drawn()).toEqual(['Share now', 'Move now']);
        });

        it('makes Clear a glyph and "Select all" the first row of the menu when narrow', async () => {
            barWidth = 700;
            const all = vi.fn();
            await bar({ total: 214, actions: five().slice(0, 2), onSelectAll: all });
            expect(byId('selection-bar-clear').textContent).toBe('');
            expect(nameOf(byId('selection-bar-clear'))).toBe('Clear selection');
            expect(byId('selection-bar-select-all')).toBeNull();
            expect(drawn()).toEqual(['Share', 'Move']);
            await openMore();
            expect(rows()).toEqual(['Select all 214']);
            await click('selection-bar-select-all');
            expect(all).toHaveBeenCalledOnce();
        });

        it('stands still while its menu is open', async () => {
            barWidth = 600;
            await bar({ actions: five() });
            await openMore();
            await resize(1000);
            expect(drawn()).toEqual(['Share', 'Move']);
            await escape();
            expect(drawn()).toEqual(names);
        });

        it('hands the focus of an action that folds to "More actions"', async () => {
            barWidth = 1000;
            await bar({ actions: five() });
            byId('archive').focus();
            await resize(600);
            expect(document.activeElement).toBe(byId('selection-bar-more'));
        });
    });

    describe('the actions', () => {
        it('draws a danger, a link, a dead link and a submenu', async () => {
            const child = vi.fn();
            const go = vi.fn((_to: unknown, event: Event) => event.preventDefault());
            const wrapper = mount(SelectionBar, {
                props: {
                    count: 3,
                    actions: [
                        { label: 'Delete', testid: 'delete', danger: true, handler: () => {} },
                        { label: 'Open', testid: 'open', href: '/jobs/7' },
                        { label: 'Bad', testid: 'bad', href: 'javascript:alert(1)' },
                        {
                            label: 'Move',
                            testid: 'move',
                            children: [{ label: 'Shelf A', testid: 'a', handler: child }],
                        },
                    ],
                },
                global: { plugins: [createLinkDoor({ navigate: go })] },
                attachTo: document.body,
            });
            mounted.push(wrapper as unknown as VueWrapper);
            await settle();
            expect(byId('delete').dataset.variant).toBe('destructive');
            expect(byId('open').tagName).toBe('A');
            expect(byId('open').getAttribute('href')).toBe('/jobs/7');
            await click('open');
            expect(go.mock.calls[0]![0]).toBe('/jobs/7');
            expect(byId('bad').tagName).toBe('BUTTON');
            expect(byId('bad').hasAttribute('disabled')).toBe(true);
            expect(byId('move').getAttribute('aria-haspopup')).toBe('menu');
            await click('move');
            await click('a');
            expect(child).toHaveBeenCalledOnce();
            expect(document.activeElement).toBe(byId('move'));
        });

        it('keeps a disabled action with a reason in reach, and refuses it', async () => {
            const handler = vi.fn();
            await bar({
                actions: [
                    { label: 'Move', testid: 'move', disabled: true, hint: 'Signed', handler },
                    { label: 'Print', testid: 'print', disabled: true, handler },
                ],
            });
            expect(byId('move').getAttribute('aria-disabled')).toBe('true');
            expect(byId('move').hasAttribute('disabled')).toBe(false);
            const note = document.getElementById(byId('move').getAttribute('aria-describedby')!);
            expect(note!.textContent).toBe('Signed');
            await click('move');
            expect(handler).not.toHaveBeenCalled();
            expect(byId('print').hasAttribute('disabled')).toBe(true);
        });

        it('keeps a busy action focused at full strength and refuses it, folded as well', async () => {
            const handler = vi.fn();
            barWidth = 1000;
            await bar({
                actions: [
                    { label: 'Share', testid: 'share', busy: true, handler },
                    { label: 'Print', testid: 'print', disabled: true, hint: 'No paper', handler },
                ],
            });
            byId('share').focus();
            await click('share');
            expect(handler).not.toHaveBeenCalled();
            expect(byId('share').getAttribute('aria-busy')).toBe('true');
            expect(byId('share').hasAttribute('disabled')).toBe(false);
            expect(document.activeElement).toBe(byId('share'));
            expect(byId('share').querySelector('[data-slot="spinner"]')).not.toBeNull();

            await resize(310);
            expect(drawn()).toEqual([]);
            expect(
                byId('selection-bar-more').querySelector('[data-slot="spinner"]'),
            ).not.toBeNull();
            await openMore();
            expect(byId('share').querySelector('[data-slot="spinner"]')).not.toBeNull();
            expect(byId('share').getAttribute('aria-disabled')).toBe('true');
            // The reason is the row's second line.
            expect(byId('print').firstElementChild!.className).toBe('flex flex-col');
            await click('share');
            expect(handler).not.toHaveBeenCalled();
            expect(rows()).toHaveLength(2);
        });
    });

    describe('focus', () => {
        it('never takes it when it appears', async () => {
            await page(0);
            byId('stop').focus();
            await click('tool');
            expect(group()).not.toBeNull();
            expect(document.activeElement).toBe(byId('stop'));
        });

        it('takes it from a toolbar control it covers', async () => {
            await page(0);
            byId('tool').focus();
            await click('tool');
            expect(document.activeElement).toBe(byId('selection-bar-clear'));
        });

        it.each(['selection-bar-clear', 'delete'])(
            'goes to the collection when %s empties it',
            async (id) => {
                await page();
                byId(id).focus();
                await click(id);
                expect(group()).toBeNull();
                expect(document.activeElement).toBe(byId('stop'));
            },
        );

        it('goes to the collection when a folded action empties it', async () => {
            barWidth = 290;
            await page();
            await openMore();
            await click('delete');
            expect(group()).toBeNull();
            expect(document.activeElement).toBe(byId('stop'));
        });

        it('stays where it is when the bar leaves without it', async () => {
            await page();
            const elsewhere = document.createElement('input');
            document.body.append(elsewhere);
            elsewhere.focus();
            await click('delete');
            expect(group()).toBeNull();
            expect(document.activeElement).toBe(elsewhere);
        });

        it('goes to the collection from a dialog whose confirmation empties it', async () => {
            const Confirmed = defineComponent({
                components: { ConfirmDialog, SelectionBar },
                setup() {
                    const count = ref(3);
                    const open = ref(false);
                    const list = ref<HTMLElement | null>(null);
                    const actions: RowMenuAction[] = [
                        {
                            label: 'Delete',
                            testid: 'delete',
                            handler: () => (open.value = true),
                        },
                    ];
                    const confirm = () => {
                        count.value = 0;
                        open.value = false;
                    };
                    return { count, open, list, actions, confirm };
                },
                template: `
                    <SelectionBar :count="count" :actions="actions" :return-focus="list" />
                    <ConfirmDialog v-model:open="open" title="Delete three jobs?"
                        confirm-label="Delete them" @confirm="confirm" />
                    <div ref="list" data-testid="stop" tabindex="0" />`,
            });
            mounted.push(mount(Confirmed, { attachTo: document.body }));
            await settle();
            byId('delete').focus();
            await click('delete');
            [...document.querySelectorAll('button')]
                .find((button) => button.textContent!.trim() === 'Delete them')!
                .click();
            await settle();
            expect(group()).toBeNull();
            expect(document.activeElement).toBe(byId('stop'));
        });
    });

    it('clears on Escape inside it, once, and leaves the dialog around it open', async () => {
        const clear = vi.fn();
        const close = vi.fn();
        const Host = defineComponent({
            setup: () => () =>
                h(
                    Dialog,
                    { open: true, title: 'Parts', 'onUpdate:open': close },
                    { default: () => h(SelectionBar, { count: 3, onClear: clear }) },
                ),
        });
        mounted.push(mount(Host, { attachTo: document.body }));
        await settle();
        byId('selection-bar-clear').focus();
        await escape();
        await escape(true);
        expect(clear).toHaveBeenCalledOnce();
        expect(close).not.toHaveBeenCalled();
    });

    it('leaves Escape to an open tooltip', async () => {
        const clear = vi.fn();
        await bar({ onClear: clear });
        const tip = document.createElement('div');
        tip.dataset.slot = 'tooltip';
        document.body.append(tip);
        byId('selection-bar-clear').focus();
        await escape();
        expect(clear).not.toHaveBeenCalled();
        tip.remove();
        await escape();
        expect(clear).toHaveBeenCalledOnce();
    });

    it('says the count after half a second, not for a new total, and nothing after Clear', async () => {
        const wrapper = await bar({ count: 0, total: 9 });
        vi.useFakeTimers();
        const status = wrapper.get('[role="status"]');
        const wait = async (ms: number) => {
            vi.advanceTimersByTime(ms);
            await nextTick();
        };
        await wrapper.setProps({ count: 1 });
        await wait(300);
        await wrapper.setProps({ count: 2 });
        await wait(499);
        expect(status.text()).toBe('');
        await wait(1);
        expect(status.text()).toBe('Selected: 2 of 9');
        await wrapper.setProps({ total: 60 });
        await wait(1000);
        expect(status.text()).toBe('Selected: 2 of 9');
        await wrapper.setProps({ count: 0 });
        await wait(500);
        expect(status.text()).toBe('');
    });

    describe('on a phone', () => {
        it('stands at the foot of the window in one line, and leaves the toolbar alone', async () => {
            phone = true;
            const wrapper = await bar(
                {
                    count: 12,
                    total: 214,
                    actions: [{ label: 'Rename', handler: () => {} }, ...five()],
                    onSelectAll: () => {},
                },
                '<button>New job</button>',
            );
            for (const name of ['fixed', 'bottom-0', 'z-30', 'bg-card']) {
                expect(group()!.classList).toContain(name);
            }
            expect(
                wrapper.get('[data-slot="selection-bar-toolbar"]').attributes('inert'),
            ).toBeUndefined();
            expect(wrapper.get('[data-slot="selection-bar-selection-count"]').text()).toBe(
                'Selected: 12',
            );
            expect(byId('selection-bar-clear').textContent).toBe('');
            // The first two with a glyph; the one without is in the menu, "Select all" first.
            expect(drawn()).toEqual(['Share', 'Move']);
            await openMore();
            expect(rows()).toEqual(['Select all 214', 'Rename', 'Print', 'Archive', 'Delete']);
        });

        it('stays in the place of the toolbar with dockBelow false', async () => {
            phone = true;
            await bar({ dockBelow: false });
            expect(group()!.classList).not.toContain('fixed');
        });

        it('stands above a tab bar', async () => {
            phone = true;
            const tabs = document.createElement('nav');
            tabs.dataset.slot = 'nav-tab-bar';
            tabs.getBoundingClientRect = () => new DOMRect(0, window.innerHeight - 64, 375, 64);
            document.body.append(tabs);
            await bar({});
            expect(group()!.style.bottom).toBe('64px');
            expect(group()!.style.paddingBottom).toBe('0.75rem');
        });
    });
});

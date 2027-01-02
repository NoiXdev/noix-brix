import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import { ContextMenu, Dialog, PopoverPanel, type RowMenuAction } from '../../index';

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    // Ends a key's held `contextmenu` (core's holdKeyContextmenu), which outlives its test.
    document.dispatchEvent(new Event('pointerdown'));
    document.body.innerHTML = '';
    vi.restoreAllMocks();
});

const rename = vi.fn();
const actions = (): RowMenuAction[] => [
    { label: 'Rename', handler: rename, testid: 'rename' },
    { label: 'Duplicate', handler: vi.fn() },
    { label: 'Remove', handler: vi.fn(), danger: true, testid: 'remove' },
];

function mountCard(
    props: Record<string, unknown> = {},
    content = '<div data-testid="card" class="rounded-lg">Front wheel <a data-testid="link" href="/parts/7">spec sheet</a></div>',
) {
    const wrapper = mount(ContextMenu, {
        props: { actions: actions(), ...props },
        slots: { default: content },
        attachTo: document.body,
    });
    mounted.push(wrapper);
    return wrapper;
}

const card = (testid = 'card'): HTMLElement =>
    document.querySelector<HTMLElement>(`[data-testid="${testid}"]`)!;
const panels = (): NodeListOf<HTMLElement> => document.querySelectorAll('[role="menu"]');
const labels = (): string[] =>
    [...document.querySelectorAll('[role="menuitem"]')].map((row) => row.textContent ?? '');

const settle = async (): Promise<void> => {
    await flushPromises();
    await new Promise((resolve) => setTimeout(resolve, 20));
    await flushPromises();
};

const contextOn = (target: Element, clientX = 60, clientY = 40): MouseEvent => {
    const event = new MouseEvent('contextmenu', {
        bubbles: true,
        cancelable: true,
        clientX,
        clientY,
    });
    target.dispatchEvent(event);
    return event;
};

const keyOn = (target: Element, init: KeyboardEventInit): KeyboardEvent => {
    const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
    target.dispatchEvent(event);
    return event;
};

const landedX = (): number => {
    const wrapperEl = document.body.querySelector<HTMLElement>(
        '[data-reka-popper-content-wrapper]',
    );
    return Number(/translate\(([-\d.]+)px/.exec(wrapperEl?.style.transform ?? '')?.[1]);
};

function boxAt(el: HTMLElement, left: number, top: number): void {
    vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({
        x: left,
        y: top,
        left,
        top,
        right: left + 200,
        bottom: top + 80,
        width: 200,
        height: 80,
        toJSON: () => ({}),
    } as DOMRect);
}

/**
 * Runs `scroll` with every element 40px higher, as a scroll of the page or of a box leaves them. A
 * row menu closes only once its anchor has moved (#371), and jsdom lays nothing out.
 */
function whileMoved(scroll: () => void): void {
    const own = Element.prototype.getBoundingClientRect;
    Element.prototype.getBoundingClientRect = function (this: Element) {
        const { left, top, width, height } = own.call(this);
        return new DOMRect(left, top - 40, width, height);
    };
    try {
        scroll();
    } finally {
        Element.prototype.getBoundingClientRect = own;
    }
}

describe('ContextMenu', () => {
    it('draws no element of its own and puts the caller attributes on the target', async () => {
        mountCard({ id: 'wheel-7', 'data-part': 'front' });
        await settle();
        expect(card().id).toBe('wheel-7');
        expect(card().dataset.part).toBe('front');
        expect(card().parentElement!.hasAttribute('data-v-app')).toBe(true);
        expect(card().hasAttribute('data-menu-open')).toBe(false);
    });

    it('opens at the pointer on a right-click', async () => {
        mountCard();
        await settle();
        const event = contextOn(card(), 140, 60);
        await settle();
        expect(event.defaultPrevented).toBe(true);
        expect(labels()).toEqual(['Rename', 'Duplicate', 'Remove']);
        expect(landedX()).toBe(140);
        expect((document.activeElement as HTMLElement).dataset.testid).toBe('rename');
    });

    it('names the panel with the label, the contract default first', async () => {
        mountCard();
        await settle();
        contextOn(card());
        await settle();
        expect(panels()[0]!.getAttribute('aria-label')).toBe('Actions');
        expect(panels()[0]!.hasAttribute('aria-labelledby')).toBe(false);
    });

    it("keeps the browser's menu on a link inside the target", async () => {
        mountCard();
        await settle();
        const event = contextOn(card('link'));
        await settle();
        expect(event.defaultPrevented).toBe(false);
        expect(panels()).toHaveLength(0);
    });

    it("opens from the keyboard at the target's start", async () => {
        mountCard({}, '<div data-testid="card" tabindex="0">Rear wheel</div>');
        await settle();
        boxAt(card(), 30, 12);
        card().focus();
        const event = keyOn(card(), { key: 'F10', shiftKey: true });
        await settle();
        expect(event.defaultPrevented).toBe(true);
        expect(panels()).toHaveLength(1);
        expect(landedX()).toBe(30);

        keyOn(document.activeElement!, { key: 'Escape' });
        await settle();
        expect(panels()).toHaveLength(0);
        expect(document.activeElement).toBe(card());

        keyOn(card(), { key: 'ContextMenu' });
        await settle();
        expect(panels()).toHaveLength(1);
    });

    it('opens at the end edge of a right-to-left target', async () => {
        mountCard(
            {},
            '<div data-testid="card" tabindex="0" dir="rtl" style="direction: rtl">Rear wheel</div>',
        );
        await settle();
        boxAt(card(), 30, 12);
        card().focus();
        keyOn(card(), { key: 'ContextMenu' });
        await settle();
        expect(landedX()).toBe(230);
    });

    // Fails if: a key held down after it opened the menu opens it again.
    it('opens once for a key that is pressed and then held', async () => {
        mountCard({}, '<div data-testid="card" tabindex="0">Rear wheel</div>');
        await settle();
        card().focus();
        keyOn(card(), { key: 'ContextMenu' });
        await settle();
        expect(panels()).toHaveLength(1);
        const first = document.activeElement;
        keyOn(document.activeElement!, { key: 'ContextMenu', repeat: true });
        const repeat = keyOn(card(), { key: 'ContextMenu', repeat: true });
        await settle();
        expect(repeat.defaultPrevented).toBe(true);
        expect(panels()).toHaveLength(1);
        expect(document.activeElement).toBe(first);
    });

    it('opens once for a held key, and not from a key on an element inside', async () => {
        mountCard(
            {},
            '<div data-testid="card" tabindex="0"><button data-testid="inner" type="button">Edit</button></div>',
        );
        await settle();
        const repeat = keyOn(card(), { key: 'ContextMenu', repeat: true });
        await settle();
        expect(panels()).toHaveLength(0);
        expect(repeat.defaultPrevented).toBe(true);
        keyOn(card('inner'), { key: 'ContextMenu' });
        await settle();
        expect(panels()).toHaveLength(0);
    });

    it('marks the target while open', async () => {
        mountCard();
        await settle();
        contextOn(card());
        await settle();
        expect(card().getAttribute('data-menu-open')).toBe('');
        keyOn(document.activeElement!, { key: 'Escape' });
        await settle();
        expect(card().hasAttribute('data-menu-open')).toBe(false);
    });

    it('returns focus to a focusable target', async () => {
        mountCard({}, '<div data-testid="card" tabindex="0">Rear wheel</div>');
        await settle();
        contextOn(card());
        await settle();
        keyOn(document.activeElement!, { key: 'Escape' });
        await settle();
        expect(document.activeElement).toBe(card());
    });

    it('returns focus to the element that held it, for a target that cannot take it', async () => {
        const before = document.createElement('button');
        before.type = 'button';
        document.body.append(before);
        before.focus();
        mountCard();
        await settle();
        contextOn(card());
        await settle();
        keyOn(document.activeElement!, { key: 'Escape' });
        await settle();
        expect(document.activeElement).toBe(before);
    });

    it('opens nothing for an empty list', async () => {
        mountCard({ actions: [] });
        await settle();
        const event = contextOn(card());
        const key = keyOn(card(), { key: 'ContextMenu' });
        await settle();
        expect(event.defaultPrevented).toBe(false);
        expect(key.defaultPrevented).toBe(false);
        expect(panels()).toHaveLength(0);
    });

    /** A second right-click on a page a modal menu made inert, at a point a target's box holds. */
    const secondRightClick = async (x: number, y: number): Promise<MouseEvent> => {
        document.documentElement.dispatchEvent(
            new MouseEvent('pointerdown', { bubbles: true, button: 2, clientX: x, clientY: y }),
        );
        await flushPromises();
        const event = contextOn(document.documentElement, x, y);
        await settle();
        return event;
    };

    it('switches between two targets', async () => {
        mountCard({}, '<div data-testid="card">Front wheel</div>');
        mountCard(
            { actions: [{ label: 'Order more', handler: vi.fn(), testid: 'order' }] },
            '<div data-testid="tube">Spare tube</div>',
        );
        await settle();
        boxAt(card(), 0, 0);
        boxAt(card('tube'), 0, 100);
        contextOn(card());
        await settle();
        const event = await secondRightClick(150, 150);
        expect(event.defaultPrevented).toBe(true);
        expect(panels()).toHaveLength(1);
        expect(labels()).toEqual(['Order more']);
        expect(card('tube').getAttribute('data-menu-open')).toBe('');
        expect(card().hasAttribute('data-menu-open')).toBe(false);
    });

    // Fails if: the move leaves the held press marked, so Escape drops focus to the body.
    it('returns focus to the target after a second right-click on it moved the menu', async () => {
        mountCard({}, '<div data-testid="card" tabindex="0">Rear wheel</div>');
        await settle();
        boxAt(card(), 0, 0);
        card().focus();
        contextOn(card(), 20, 20);
        await settle();
        await secondRightClick(150, 40);
        expect(panels()).toHaveLength(1);
        expect(landedX()).toBe(150);
        keyOn(document.activeElement!, { key: 'Escape' });
        await settle();
        expect(document.activeElement).toBe(card());
    });

    // Fails if: after a switch, Escape drops focus to the body (the second menu took a row of the
    // first as what held focus before it, and that row left with the first menu).
    it.each([
        ['a focusable target', true],
        ['the element that held focus, for targets that cannot take it', false],
    ])('returns focus after a switch to %s', async (_name, focusable) => {
        const before = document.createElement('button');
        before.type = 'button';
        document.body.append(before);
        const tab = focusable ? ' tabindex="0"' : '';
        mountCard({}, `<div data-testid="card"${tab}>Front wheel</div>`);
        mountCard({}, `<div data-testid="tube"${tab}>Spare tube</div>`);
        await settle();
        boxAt(card(), 0, 0);
        boxAt(card('tube'), 0, 100);
        before.focus();
        contextOn(card());
        await settle();
        await secondRightClick(40, 120);
        expect(card('tube').getAttribute('data-menu-open')).toBe('');
        keyOn(document.activeElement!, { key: 'Escape' });
        await settle();
        expect(document.activeElement).toBe(focusable ? card('tube') : before);
    });

    // Fails if: a target inside a dialog cannot take the second right-click (the dialog's panel
    // is inert too while the menu is open), or a target behind the dialog's scrim can.
    it('switches between targets in a dialog, and not to one behind it', async () => {
        const pageOpen = vi.fn();
        const Host = defineComponent({
            setup() {
                const open = ref(true);
                return () =>
                    h('div', [
                        h(
                            ContextMenu,
                            {
                                actions: [
                                    { label: 'Page action', handler: pageOpen, testid: 'page' },
                                ],
                            },
                            () => h('div', { 'data-testid': 'page' }, 'Workshop'),
                        ),
                        h(
                            Dialog,
                            {
                                open: open.value,
                                'onUpdate:open': (v: boolean) => (open.value = v),
                                title: 'Parts',
                            },
                            () => [
                                h(ContextMenu, { actions: actions() }, () =>
                                    h('div', { 'data-testid': 'card' }, 'Front wheel'),
                                ),
                                h(
                                    ContextMenu,
                                    {
                                        actions: [
                                            {
                                                label: 'Order more',
                                                handler: vi.fn(),
                                                testid: 'order',
                                            },
                                        ],
                                    },
                                    () => h('div', { 'data-testid': 'tube' }, 'Spare tube'),
                                ),
                            ],
                        ),
                    ]);
            },
        });
        mounted.push(mount(Host, { attachTo: document.body }));
        await settle();
        vi.spyOn(card('page'), 'getBoundingClientRect').mockReturnValue({
            x: 0,
            y: 0,
            left: 0,
            top: 0,
            right: 2000,
            bottom: 2000,
            width: 2000,
            height: 2000,
            toJSON: () => ({}),
        } as DOMRect);
        boxAt(card(), 300, 300);
        boxAt(card('tube'), 300, 400);
        contextOn(card(), 320, 320);
        await settle();
        expect(document.querySelector<HTMLElement>('[role="dialog"]')!.style.pointerEvents).toBe(
            'none',
        );
        await secondRightClick(320, 420);
        expect(labels()).toEqual(['Order more']);
        expect(card('tube').getAttribute('data-menu-open')).toBe('');

        const behind = await secondRightClick(50, 50);
        expect(behind.defaultPrevented).toBe(false);
        expect(card('page').hasAttribute('data-menu-open')).toBe(false);
        expect(document.querySelector('[data-testid="page"][role="menuitem"]')).toBeNull();
    });

    // Fails if: a target inside a popover panel cannot take the second right-click.
    it('switches between targets in a popover panel', async () => {
        const Host = defineComponent({
            setup() {
                const open = ref(true);
                return () =>
                    h(
                        PopoverPanel,
                        { open: open.value, 'onUpdate:open': (v: boolean) => (open.value = v) },
                        {
                            trigger: () => h('button', { type: 'button' }, 'Parts'),
                            panel: () => [
                                h(ContextMenu, { actions: actions() }, () =>
                                    h('div', { 'data-testid': 'card' }, 'Front wheel'),
                                ),
                                h(
                                    ContextMenu,
                                    {
                                        actions: [
                                            {
                                                label: 'Order more',
                                                handler: vi.fn(),
                                                testid: 'order',
                                            },
                                        ],
                                    },
                                    () => h('div', { 'data-testid': 'tube' }, 'Spare tube'),
                                ),
                            ],
                        },
                    );
            },
        });
        mounted.push(mount(Host, { attachTo: document.body }));
        await settle();
        boxAt(card(), 300, 300);
        boxAt(card('tube'), 300, 400);
        contextOn(card(), 320, 320);
        await settle();
        expect(panels()).toHaveLength(1);
        await secondRightClick(320, 420);
        expect(labels()).toEqual(['Order more']);
        expect(card('tube').getAttribute('data-menu-open')).toBe('');
    });

    // Where the platform hit-tests, the second right-click goes to what the browser draws at the
    // point, never to a target whose box merely lies under it. jsdom has no hit test, so each
    // case says what a browser finds there.
    describe('asked of the browser', () => {
        afterEach(() => {
            delete (document as { elementsFromPoint?: unknown }).elementsFromPoint;
        });

        const findsAt = (hits: () => Element[]): void => {
            Object.defineProperty(document, 'elementsFromPoint', {
                configurable: true,
                value: hits,
            });
        };

        function overlay(testid: string, text: string): HTMLElement {
            const el = document.createElement('div');
            el.dataset.testid = testid;
            el.textContent = text;
            document.body.append(el);
            return el;
        }

        // Fails if: a card scrolled out of view under a toolbar opens its menu from a right-click
        // on the toolbar, and takes the browser's menu from it.
        it('opens nothing from a toolbar over a target scrolled out of view', async () => {
            mountCard({}, '<div data-testid="card">Front wheel</div>');
            mountCard({}, '<div data-testid="tube">Spare tube</div>');
            await settle();
            const toolbar = overlay('toolbar', 'Bench');
            boxAt(card(), 0, 0);
            boxAt(card('tube'), 0, 100);
            contextOn(card('tube'), 20, 120);
            await settle();
            findsAt(() => [toolbar, document.body]);
            const event = await secondRightClick(40, 40);
            expect(event.defaultPrevented).toBe(false);
            expect(panels()).toHaveLength(0);
            expect(card().hasAttribute('data-menu-open')).toBe(false);
        });

        // Fails if: a target under a sticky header is found through the header.
        it('opens nothing from a sticky header over a target', async () => {
            mountCard({}, '<div data-testid="card">Front wheel</div>');
            mountCard({}, '<div data-testid="tube">Spare tube</div>');
            await settle();
            const header = overlay('header', 'Customer');
            boxAt(card(), 0, 0);
            boxAt(card('tube'), 0, 100);
            contextOn(card('tube'), 20, 120);
            await settle();
            findsAt(() => [header, document.body]);
            const event = await secondRightClick(40, 10);
            expect(event.defaultPrevented).toBe(false);
            expect(panels()).toHaveLength(0);
            expect(card().hasAttribute('data-menu-open')).toBe(false);
        });

        // Fails if: of two targets whose boxes hold the point, the one registered first wins
        // over the one the browser draws on top.
        it('opens the topmost of two overlapping targets', async () => {
            mountCard({}, '<div data-testid="card">Front wheel</div>');
            mountCard(
                { actions: [{ label: 'Order more', handler: vi.fn(), testid: 'order' }] },
                '<div data-testid="tube">Spare tube</div>',
            );
            mountCard({}, '<div data-testid="rim">Rim tape</div>');
            await settle();
            boxAt(card(), 0, 0);
            boxAt(card('tube'), 0, 0);
            boxAt(card('rim'), 0, 200);
            contextOn(card('rim'), 20, 220);
            await settle();
            findsAt(() => [card('tube'), document.body]);
            const event = await secondRightClick(40, 40);
            expect(event.defaultPrevented).toBe(true);
            expect(labels()).toEqual(['Order more']);
            expect(card('tube').getAttribute('data-menu-open')).toBe('');
            expect(card().hasAttribute('data-menu-open')).toBe(false);
        });
    });

    // Fails if: the target the slot draws is replaced (a v-if, a new key) and the new element
    // keeps no menu.
    it('follows the slot element when it is replaced', async () => {
        const loaded = ref(false);
        const Host = defineComponent({
            setup: () => () =>
                h(ContextMenu, { actions: actions() }, () =>
                    loaded.value
                        ? h('section', { key: 'card', 'data-testid': 'card' }, 'Front wheel')
                        : h('div', { key: 'wait', 'data-testid': 'wait' }, 'Loading'),
                ),
        });
        mounted.push(mount(Host, { attachTo: document.body }));
        await settle();
        loaded.value = true;
        await settle();
        const event = contextOn(card());
        await settle();
        expect(event.defaultPrevented).toBe(true);
        expect(panels()).toHaveLength(1);
        expect(card().getAttribute('data-menu-open')).toBe('');
    });

    // Fails if: a target nothing can focus gets no word in development, or a focusable one, or
    // one whose caller says the actions are reachable elsewhere, gets one.
    it('warns once in development when the target cannot take focus', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const wrapper = mountCard({}, '<div data-testid="card">Front wheel</div>');
        await settle();
        await wrapper.setProps({ label: 'Part actions' });
        await settle();
        const focus = warn.mock.calls.filter(([text]) => String(text).includes('focus'));
        expect(focus).toHaveLength(1);
        warn.mockClear();
        mountCard({}, '<div data-testid="other" tabindex="0">Rear wheel</div>');
        mountCard({ actionsElsewhere: true }, '<div data-testid="third">Spare tube</div>');
        mountCard({}, '<button type="button" data-testid="fourth">Spare tube</button>');
        await settle();
        expect(warn.mock.calls.filter(([text]) => String(text).includes('focus'))).toHaveLength(0);
    });

    it('reports the chosen command after its handler', async () => {
        const seen: string[] = [];
        rename.mockImplementation(() => seen.push('handler'));
        const wrapper = mountCard({ onSelect: (id: string) => seen.push(`select ${id}`) });
        await settle();
        contextOn(card());
        await settle();
        document.querySelector<HTMLElement>('[data-testid="rename"]')!.click();
        await settle();
        expect(seen).toEqual(['handler', 'select rename']);
        expect(wrapper.emitted('select')).toEqual([['rename']]);
    });

    it('reports a submenu row through select, after its handler', async () => {
        const seen: string[] = [];
        const wrapper = mountCard({
            actions: [
                {
                    label: 'Move to',
                    testid: 'move-to',
                    children: [
                        {
                            label: 'Bench one',
                            testid: 'bench-one',
                            handler: () => seen.push('handler'),
                        },
                    ],
                },
            ] satisfies RowMenuAction[],
            onSelect: (id: string) => seen.push(`select ${id}`),
        });
        await settle();
        contextOn(card());
        await settle();
        const trigger = document.querySelector<HTMLElement>('[data-testid="move-to"]')!;
        trigger.focus();
        keyOn(trigger, { key: 'ArrowRight' });
        await settle();
        document.querySelector<HTMLElement>('[data-testid="bench-one"]')!.click();
        await settle();
        expect(seen).toEqual(['handler', 'select bench-one']);
        expect(wrapper.emitted('select')).toEqual([['bench-one']]);
    });

    it('opens a submenu with ArrowLeft inside a right-to-left container, the page left to right', async () => {
        mountCard(
            {
                actions: [
                    {
                        label: 'Move to',
                        testid: 'move-to',
                        children: [{ label: 'Bench one', testid: 'bench-one', handler: () => {} }],
                    },
                ] satisfies RowMenuAction[],
            },
            '<div dir="rtl"><div data-testid="card" tabindex="0">Front wheel</div></div>',
        );
        await settle();
        expect(document.body.hasAttribute('dir')).toBe(false);
        contextOn(card());
        await settle();
        const trigger = document.querySelector<HTMLElement>('[data-testid="move-to"]')!;
        trigger.focus();
        keyOn(trigger, { key: 'ArrowRight' });
        await settle();
        expect(document.querySelector('[data-slot="menu-sub-content"]')).toBeNull();
        keyOn(trigger, { key: 'ArrowLeft' });
        await settle();
        expect(document.querySelector('[data-slot="menu-sub-content"]')).not.toBeNull();
    });

    it("runs a caller's contextmenu listener first, and the menu still opens after a veto", async () => {
        const seen: boolean[] = [];
        mountCard({
            onContextmenu: (event: Event) => {
                seen.push(event.defaultPrevented);
                event.preventDefault();
            },
        });
        await settle();
        contextOn(card());
        await settle();
        expect(seen).toEqual([false]);
        expect(panels()).toHaveLength(1);
    });

    it('closes one layer per Escape inside a dialog', async () => {
        const Host = defineComponent({
            setup() {
                const open = ref(true);
                return () =>
                    h(
                        Dialog,
                        {
                            open: open.value,
                            'onUpdate:open': (v: boolean) => (open.value = v),
                            title: 'Parts',
                        },
                        () =>
                            h(ContextMenu, { actions: actions() }, () =>
                                h('div', { 'data-testid': 'card', tabindex: 0 }, 'Rear wheel'),
                            ),
                    );
            },
        });
        const wrapper = mount(Host, { attachTo: document.body });
        mounted.push(wrapper);
        await settle();
        contextOn(card());
        await settle();
        expect(panels()).toHaveLength(1);

        document.activeElement!.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
        );
        await settle();
        expect(panels()).toHaveLength(0);
        expect(document.querySelector('[role="dialog"]')).not.toBeNull();
        expect(document.activeElement).toBe(card());

        document.activeElement!.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
        );
        await settle();
        expect(document.querySelector('[role="dialog"]')).toBeNull();
    });

    it('warns in development when the slot holds more than one element', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        mountCard({}, '<div>Front wheel</div><div>Rear wheel</div>');
        await settle();
        expect(warn).toHaveBeenCalledWith(expect.stringContaining('one element'));
    });
});

describe('ContextMenu on a scroll (#191)', () => {
    function mountInBox() {
        const field = document.createElement('input');
        field.value = 'a value far wider than the field it is typed into';
        const box = document.createElement('div');
        document.body.append(field, box);
        const wrapper = mount(ContextMenu, {
            props: { actions: actions() },
            slots: { default: '<div data-testid="card" tabindex="0">Front wheel</div>' },
            attachTo: box,
        });
        mounted.push(wrapper);
        return { field, box };
    }

    // Fails if: a field beside the target that resets its scroll as the right-click takes its
    // focus closes the menu that click had just opened.
    it('stays open when a field outside the target scrolls after it opens', async () => {
        const { field } = mountInBox();
        await settle();
        field.focus();
        contextOn(card());
        await settle();
        expect(panels()).toHaveLength(1);
        field.dispatchEvent(new Event('scroll'));
        await settle();
        expect(panels()).toHaveLength(1);
    });

    // Fails if: a scroll inside the target, which cannot move it, closes the menu.
    it('stays open for a scroll inside the target', async () => {
        mountInBox();
        await settle();
        contextOn(card());
        await settle();
        card().dispatchEvent(new Event('scroll'));
        await settle();
        expect(panels()).toHaveLength(1);
    });

    // Fails if: a scroll container round the target, or the page, stops closing the menu.
    it.each(['box', 'window'] as const)('closes for a scroll of the %s', async (which) => {
        const { box } = mountInBox();
        await settle();
        contextOn(card());
        await settle();
        expect(panels()).toHaveLength(1);
        whileMoved(() => (which === 'box' ? box : window).dispatchEvent(new Event('scroll')));
        await settle();
        expect(panels()).toHaveLength(0);
    });
});

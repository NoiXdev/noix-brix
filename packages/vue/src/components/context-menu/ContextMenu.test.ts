import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import { ContextMenu, Dialog, type RowMenuAction } from '../../index';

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

    it('switches between two targets', async () => {
        mountCard({}, '<div data-testid="card">Front wheel</div>');
        mountCard(
            { actions: [{ label: 'Order more', handler: vi.fn(), testid: 'order' }] },
            '<div data-testid="tube">Spare tube</div>',
        );
        await settle();
        contextOn(card());
        await settle();
        const tube = card('tube');
        Object.defineProperty(document, 'elementFromPoint', {
            configurable: true,
            value: () => tube,
        });
        try {
            document.documentElement.dispatchEvent(
                new MouseEvent('pointerdown', { bubbles: true, button: 2 }),
            );
            await flushPromises();
            const event = contextOn(document.documentElement, 220, 50);
            await settle();
            expect(event.defaultPrevented).toBe(true);
            expect(panels()).toHaveLength(1);
            expect(labels()).toEqual(['Order more']);
            expect(tube.getAttribute('data-menu-open')).toBe('');
            expect(card().hasAttribute('data-menu-open')).toBe(false);
        } finally {
            delete (document as unknown as Record<string, unknown>).elementFromPoint;
        }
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

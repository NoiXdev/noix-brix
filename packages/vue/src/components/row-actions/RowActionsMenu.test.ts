import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { takeFocusReturn } from '@noix-dev/brix-core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import RowActionsMenu from './RowActionsMenu.vue';
import type { RowMenuAction } from './rowActions';

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
    vi.restoreAllMocks();
});

/** Reka hands focus back on a zero-delay timer once the menu is gone. */
const settle = async (): Promise<void> => {
    await flushPromises();
    await new Promise((resolve) => setTimeout(resolve, 10));
    await flushPromises();
};

const menuOf = (): HTMLElement | null => document.body.querySelector<HTMLElement>('[role="menu"]');

/**
 * A host that owns the open state and the point, as `RowActions` and a data table do, with an
 * element of its own to hand focus back to.
 */
function mountMenu(
    actions: RowMenuAction[],
    options: { kebabTestid?: string; withReturn?: boolean } = {},
) {
    const open = ref(false);
    const point = ref<{ x: number; y: number } | null>(null);
    const host = defineComponent({
        setup() {
            return () =>
                h('div', [
                    h('div', { 'data-testid': 'row', tabindex: '-1' }, 'Job 1042'),
                    h(RowActionsMenu, {
                        actions,
                        kebabTestid: options.kebabTestid,
                        open: open.value,
                        'onUpdate:open': (next: boolean) => (open.value = next),
                        point: point.value,
                        'onUpdate:point': (next: { x: number; y: number } | null) =>
                            (point.value = next),
                        returnFocus:
                            options.withReturn === true
                                ? () => document.querySelector<HTMLElement>('[data-testid="row"]')
                                : undefined,
                    }),
                ]);
        },
    });
    const wrapper = mount(host, { attachTo: document.body });
    mounted.push(wrapper);
    const testid = options.kebabTestid ?? 'kebab';
    return {
        wrapper,
        open,
        point,
        kebab: () => wrapper.get<HTMLButtonElement>(`[data-testid="${testid}"]`).element,
        row: () => wrapper.get<HTMLElement>('[data-testid="row"]').element,
    };
}

const actions = (): RowMenuAction[] => [
    { label: 'Mark as ready', handler: vi.fn(), testid: 'ready', disabled: true },
    { label: 'Assign mechanic', handler: vi.fn(), testid: 'assign' },
];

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

describe('RowActionsMenu', () => {
    // Fails if: the part draws a wrapper of its own, which a table cell would not expect.
    it('draws the kebab and nothing around it', () => {
        const { wrapper, kebab } = mountMenu(actions());
        expect(kebab().parentElement).toBe(wrapper.element);
        expect(kebab().tagName).toBe('BUTTON');
    });

    // Fails if: the kebab path loses its focus on the first enabled action.
    it('opens under the kebab and focuses the first enabled action', async () => {
        const { kebab, open, point } = mountMenu(actions());
        point.value = { x: 5, y: 5 };
        await flushPromises();
        kebab().click();
        await settle();
        expect(open.value).toBe(true);
        expect(point.value).toBeNull();
        expect((document.activeElement as HTMLElement).dataset.testid).toBe('assign');
    });

    // Fails if: an open driven by the owner at a point stops opening the panel.
    it('opens at a point', async () => {
        const { kebab, open, point } = mountMenu(actions());
        point.value = { x: 120, y: 40 };
        open.value = true;
        await settle();
        expect(menuOf()).not.toBeNull();
        expect(kebab().getAttribute('aria-expanded')).toBe('true');
        expect(point.value).toEqual({ x: 120, y: 40 });
    });

    // Fails if: the registry stops being shared, so two row menus stay open.
    it('closes another open row menu', async () => {
        const first = mountMenu(actions(), { kebabTestid: 'first' });
        const second = mountMenu(actions(), { kebabTestid: 'second' });
        first.open.value = true;
        await settle();
        second.open.value = true;
        await settle();
        expect(first.open.value).toBe(false);
        expect(second.open.value).toBe(true);
    });

    // Fails if: a scroll of the panel itself closes it, or a scroll outside it does not.
    it('closes on a scroll outside the panel but not on its own', async () => {
        const { open } = mountMenu(actions());
        open.value = true;
        await settle();
        menuOf()!.dispatchEvent(new Event('scroll'));
        await flushPromises();
        expect(open.value).toBe(true);
        whileMoved(() => document.body.dispatchEvent(new Event('scroll')));
        await flushPromises();
        expect(open.value).toBe(false);
    });

    // Fails if: returnFocus is ignored on close.
    it('returns focus to returnFocus on close', async () => {
        const { open, row } = mountMenu(actions(), { withReturn: true });
        open.value = true;
        await settle();
        document.activeElement?.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
        );
        await settle();
        expect(open.value).toBe(false);
        expect(document.activeElement).toBe(row());
    });

    // Fails if: the menu row's own hold of the kebab is taken ahead of the caller's element.
    it('hands returnFocus to a dialog an action opens', async () => {
        let held: HTMLElement | null = null;
        const { open, row } = mountMenu(
            [
                {
                    label: 'Cancel job',
                    testid: 'cancel',
                    handler: () => {
                        held = takeFocusReturn();
                    },
                },
            ],
            { withReturn: true },
        );
        open.value = true;
        await settle();
        document.querySelector<HTMLElement>('[data-testid="cancel"]')!.click();
        await settle();
        expect(held).toBe(row());
    });

    // Fails if: the default return to the kebab is lost.
    it('returns focus to the kebab without returnFocus', async () => {
        const { open, kebab } = mountMenu(actions());
        open.value = true;
        await settle();
        document.activeElement?.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
        );
        await settle();
        expect(document.activeElement).toBe(kebab());
    });
});

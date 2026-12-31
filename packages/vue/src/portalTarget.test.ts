import type { PortalTarget } from '@noix-dev/brix-core';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, nextTick, provide, ref, type Component } from 'vue';
import {
    Dialog,
    MenuContent,
    MenuItem,
    MenuRoot,
    MenuSub,
    MenuSubContent,
    MenuSubTrigger,
    MenuTrigger,
    PopoverPanel,
    createPortalTarget,
    providePortalTarget,
    usePortalTarget,
} from './index';

// The portal target's delivery (the plugin, the subtree, a ref) and what an overlay drawn in
// place still does: its focus trap, Escape, a press outside, the focus going back and the scroll
// lock. Which site honours what is `lib/portalTarget.pin.test.ts`.

class Observer {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
}

const mounted: VueWrapper[] = [];
beforeEach(() => {
    vi.stubGlobal('ResizeObserver', Observer);
    document.body.innerHTML = '<div id="frame"></div><div id="bench"></div>';
});
afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
});

const at = (selector: string) => document.querySelector<HTMLElement>(selector);
const frame = () => at('#frame')!;

/** Reka hands the focus back on a timer once a layer is gone. */
async function settle(): Promise<void> {
    await flushPromises();
    await new Promise((resolve) => setTimeout(resolve, 10));
    await flushPromises();
}

function draw(component: Component, options: Record<string, unknown> = {}): VueWrapper {
    const root = document.createElement('div');
    root.id = 'app';
    document.body.append(root);
    const wrapper = mount(component as never, { attachTo: root, ...options });
    mounted.push(wrapper);
    return wrapper;
}

/** A dialog the app opens from a button, with two buttons inside. */
function dialogHost(target?: PortalTarget) {
    return defineComponent({
        setup() {
            const open = ref(false);
            return () =>
                h('div', { id: 'host' }, [
                    h(
                        'button',
                        { id: 'opener', type: 'button', onClick: () => (open.value = true) },
                        'Open job',
                    ),
                    h(
                        Dialog,
                        {
                            open: open.value,
                            title: 'Brake service',
                            ...(target === undefined ? {} : { portalTarget: target }),
                            'onUpdate:open': (value: boolean) => (open.value = value),
                        },
                        {
                            default: () => [
                                h('button', { id: 'first', type: 'button' }, 'Pads'),
                                h('button', { id: 'last', type: 'button' }, 'Rotor'),
                            ],
                        },
                    ),
                    h('button', { id: 'outside', type: 'button' }, 'Elsewhere'),
                ]);
        },
    });
}

async function openDialog(): Promise<void> {
    const opener = at('#opener')!;
    opener.focus();
    opener.click();
    await settle();
}

const key = (target: Element, name: string, init: KeyboardEventInit = {}) =>
    target.dispatchEvent(
        new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }),
    );

describe('delivering the portal target', () => {
    it('installs for the whole application with the plugin', async () => {
        draw(dialogHost(), { global: { plugins: [createPortalTarget('#frame')] } });
        await openDialog();
        expect(frame().contains(at('[role="dialog"]'))).toBe(true);
    });

    it('lets a subtree name its own target over the application’s', async () => {
        const Inner = dialogHost();
        const Subtree = defineComponent({
            setup() {
                providePortalTarget('#bench');
                return () => h(Inner);
            },
        });
        draw(Subtree, { global: { plugins: [createPortalTarget('#frame')] } });
        await openDialog();
        expect(at('#bench')!.contains(at('[role="dialog"]'))).toBe(true);
    });

    it('follows a ref, and leaves the overlay on the body while a getter gives undefined', async () => {
        const target = ref<HTMLElement | undefined>(undefined);
        const Inner = dialogHost();
        const Subtree = defineComponent({
            setup() {
                providePortalTarget(() => target.value);
                return () => h(Inner);
            },
        });
        draw(Subtree);
        await openDialog();
        const dialog = at('[role="dialog"]')!;
        expect(dialog.closest('#app')).toBeNull();
        expect(frame().contains(dialog)).toBe(false);

        target.value = frame();
        await nextTick();
        await settle();
        expect(frame().contains(at('[role="dialog"]'))).toBe(true);
    });

    it('reads a target provided by another copy of the package, under the registry key', async () => {
        const Inner = dialogHost();
        const Other = defineComponent({
            setup() {
                provide(Symbol.for('noix.brix.portal-target'), () => '#frame');
                return () => h(Inner);
            },
        });
        draw(Other);
        await openDialog();
        expect(frame().contains(at('[role="dialog"]'))).toBe(true);
    });
});

describe('a dialog drawn in place', () => {
    beforeEach(async () => {
        draw(dialogHost(null));
        await openDialog();
    });

    it('is drawn inside the component that declares it', () => {
        expect(at('#host')!.contains(at('[role="dialog"]'))).toBe(true);
        expect(at('#host')!.contains(at('[data-testid="dialog-overlay"]'))).toBe(true);
    });

    it('takes the focus, keeps Tab inside, and locks the page’s scroll', () => {
        const dialog = at('[role="dialog"]')!;
        expect(dialog.contains(document.activeElement)).toBe(true);
        const last = at('#last')!;
        last.focus();
        key(last, 'Tab');
        expect(dialog.contains(document.activeElement)).toBe(true);
        expect(document.activeElement).not.toBe(last);
        expect(document.body.style.overflow).toBe('hidden');
    });

    it('closes on Escape and gives the focus back to its opener', async () => {
        key(document.activeElement ?? document.body, 'Escape');
        await settle();
        expect(at('[role="dialog"]')).toBeNull();
        expect(document.activeElement).toBe(at('#opener'));
        expect(document.body.style.overflow).not.toBe('hidden');
    });

    it('closes on a press outside it', async () => {
        at('#outside')!.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0 }));
        await settle();
        expect(at('[role="dialog"]')).toBeNull();
    });
});

describe('a popover panel drawn in place', () => {
    async function openPanel(): Promise<void> {
        const host = defineComponent({
            setup() {
                const open = ref(false);
                return () =>
                    h('div', { id: 'host' }, [
                        h(
                            PopoverPanel,
                            {
                                open: open.value,
                                portalTarget: null,
                                'onUpdate:open': (value: boolean) => (open.value = value),
                            },
                            {
                                trigger: () =>
                                    h('button', { id: 'opener', type: 'button' }, 'Parts'),
                                panel: () => h('button', { id: 'chain', type: 'button' }, 'Chain'),
                            },
                        ),
                        h('button', { id: 'outside', type: 'button' }, 'Elsewhere'),
                    ]);
            },
        });
        draw(host);
        const opener = at('#opener')!;
        opener.focus();
        opener.click();
        await settle();
    }

    it('is drawn beside its trigger and closes on Escape, giving the focus back', async () => {
        await openPanel();
        const panel = at('[data-slot="popover-panel"]')!;
        expect(at('#host')!.contains(panel)).toBe(true);
        key(document.activeElement ?? panel, 'Escape');
        await settle();
        expect(at('[data-slot="popover-panel"]')).toBeNull();
        expect(document.activeElement).toBe(at('#opener'));
    });

    it('closes on a press outside it', async () => {
        await openPanel();
        at('#outside')!.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0 }));
        await settle();
        expect(at('[data-slot="popover-panel"]')).toBeNull();
    });
});

describe('a menu drawn in place', () => {
    /** A three-level menu, under a provided `null`. */
    async function openCascade(): Promise<void> {
        const host = defineComponent({
            setup() {
                providePortalTarget(null);
                const open = ref(false);
                return () =>
                    h('div', { id: 'host' }, [
                        h(
                            MenuRoot,
                            {
                                modal: false,
                                open: open.value,
                                'onUpdate:open': (value: boolean) => (open.value = value),
                            },
                            () => [
                                h(MenuTrigger, { asChild: true }, () =>
                                    h('button', { id: 'opener', type: 'button' }, 'Job'),
                                ),
                                h(MenuContent, null, () => [
                                    h(MenuItem, null, () => 'Rename'),
                                    h(MenuSub, null, () => [
                                        h(MenuSubTrigger, { id: 'sub-trigger' }, () => 'Move to'),
                                        h(MenuSubContent, { id: 'sub-panel' }, () => [
                                            h(MenuItem, null, () => 'Bench one'),
                                            h(MenuSub, null, () => [
                                                h(
                                                    MenuSubTrigger,
                                                    { id: 'deep-trigger' },
                                                    () => 'Back of the shop',
                                                ),
                                                h(MenuSubContent, { id: 'deep-panel' }, () =>
                                                    h(MenuItem, { id: 'deep-row' }, () => 'Rack'),
                                                ),
                                            ]),
                                        ]),
                                    ]),
                                ]),
                            ],
                        ),
                    ]);
            },
        });
        draw(host);
        const opener = at('#opener')!;
        opener.focus();
        key(opener, 'Enter');
        await settle();
    }

    it('draws its sub-panels beside its panel, so ArrowLeft closes one level', async () => {
        await openCascade();
        at('#sub-trigger')!.focus();
        key(at('#sub-trigger')!, 'ArrowRight');
        await settle();
        at('#deep-trigger')!.focus();
        key(at('#deep-trigger')!, 'ArrowRight');
        await settle();
        const panel = at('[data-slot="menu-content"]')!;
        expect(at('#host')!.contains(panel)).toBe(true);
        expect(at('#host')!.contains(at('#deep-panel'))).toBe(true);
        expect(panel.contains(at('#sub-panel'))).toBe(false);
        expect(at('#sub-panel')!.contains(at('#deep-panel'))).toBe(false);

        key(at('#deep-panel')!, 'ArrowLeft');
        await settle();
        expect(at('#deep-panel')).toBeNull();
        expect(at('#sub-panel')).not.toBeNull();
    });

    it('closes on Escape and gives the focus back to its trigger', async () => {
        await openCascade();
        expect(at('[data-slot="menu-content"]')).not.toBeNull();
        key(document.activeElement ?? document.body, 'Escape');
        await settle();
        expect(at('[data-slot="menu-content"]')).toBeNull();
        expect(document.activeElement).toBe(at('#opener'));
    });
});

describe('usePortalTarget', () => {
    const Reader = defineComponent({
        setup() {
            const target = usePortalTarget();
            return () => h('p', { id: 'read' }, String(target()));
        },
    });
    const under = (target: Parameters<typeof providePortalTarget>[0], child: Component) =>
        defineComponent({
            setup() {
                providePortalTarget(target);
                return () => h(child);
            },
        });
    const shown = () => at('#read')!.textContent;

    it("reads the application's target, and a nearer provider's before it", () => {
        const plugins = [createPortalTarget('#frame')];
        draw(Reader, { global: { plugins } });
        expect(shown()).toBe('#frame');
        document.body.innerHTML = '';
        draw(under('#bench', Reader), { global: { plugins } });
        expect(shown()).toBe('#bench');
        document.body.innerHTML = '';
        draw(under(null, Reader), { global: { plugins } });
        expect(shown()).toBe('null');
    });

    it('is undefined without a provider and under one that names no target', () => {
        draw(Reader);
        expect(shown()).toBe('undefined');
        document.body.innerHTML = '';
        draw(under('#frame', under(undefined, Reader)));
        expect(shown()).toBe('undefined');
    });

    it('follows a target given as a ref', async () => {
        const target = ref<PortalTarget | undefined>('#frame');
        draw(under(target, Reader));
        expect(shown()).toBe('#frame');
        target.value = '#bench';
        await nextTick();
        expect(shown()).toBe('#bench');
    });
});

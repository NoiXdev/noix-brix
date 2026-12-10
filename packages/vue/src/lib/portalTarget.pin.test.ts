import { toast } from '@noix-dev/brix-core';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PortalTarget } from '@noix-dev/brix-core';
import { defineComponent, h, ref, type Component, type Plugin } from 'vue';
import BlockingScreen from '../components/blocking-screen/BlockingScreen.vue';
import DateField from '../components/date-picker/DateField.vue';
import Dialog from '../components/dialog/Dialog.vue';
import DialogSurface from '../components/dialog/DialogSurface.vue';
import Dropdown from '../components/dropdown/Dropdown.vue';
import MenuContent from '../components/menu/MenuContent.vue';
import MenuItem from '../components/menu/MenuItem.vue';
import MenuRoot from '../components/menu/MenuRoot.vue';
import MenuSub from '../components/menu/MenuSub.vue';
import MenuSubContent from '../components/menu/MenuSubContent.vue';
import MenuSubTrigger from '../components/menu/MenuSubTrigger.vue';
import MenuTrigger from '../components/menu/MenuTrigger.vue';
import NavGroup from '../components/nav/NavGroup.vue';
import NavItem from '../components/nav/NavItem.vue';
import { NAV_FLYOUT_OPEN_DELAY } from '../components/nav/navChain';
import { NAV_COLLAPSED } from '../components/nav/navRegistry';
import PopoverPanel from '../components/popover-panel/PopoverPanel.vue';
import RichEditorMentionList from '../components/rich-editor/RichEditorMentionList.vue';
import type { MentionBridge } from '../components/rich-editor/presets';
import RowActions from '../components/row-actions/RowActions.vue';
import Select from '../components/select/Select.vue';
import SelectContent from '../components/select/SelectContent.vue';
import SelectItem from '../components/select/SelectItem.vue';
import SelectTrigger from '../components/select/SelectTrigger.vue';
import SelectValue from '../components/select/SelectValue.vue';
import ToastHost from '../components/toast/ToastHost.vue';
import Tooltip from '../components/tooltip/Tooltip.vue';
import AppearancePicker from '../components/appearance-picker/AppearancePicker.vue';
import { createPortalTarget } from '../portalTarget';

// Where every overlay landed with no portal target, recorded before the target existed: each one
// is a child of `document.body`, outside the element its component was mounted in. The portal
// target must leave this exactly as it is while nothing names one.

class Observer {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
}

const mounted: VueWrapper[] = [];
beforeEach(() => {
    // jsdom has neither observer nor `matchMedia`, and the positioning layer and the appearance
    // picker ask for them.
    vi.stubGlobal('ResizeObserver', Observer);
    vi.stubGlobal('IntersectionObserver', Observer);
    vi.stubGlobal('matchMedia', () => ({
        matches: false,
        media: '',
        addEventListener: () => {},
        removeEventListener: () => {},
    }));
});
afterEach(() => {
    setup = {};
    vi.unstubAllGlobals();
    while (mounted.length > 0) mounted.pop()!.unmount();
    toast.clear();
    vi.useRealTimers();
    document.body.innerHTML = '';
});

async function settle(): Promise<void> {
    await flushPromises();
    await new Promise((resolve) => setTimeout(resolve, 0));
    await flushPromises();
}

/** What a matrix case adds to every site it draws: plugins for the application, a shell's prop. */
interface Setup {
    plugins?: Plugin[];
    /** The shell's own `portalTarget`; absent, the prop is not passed at all. */
    prop?: { portalTarget: PortalTarget };
}
let setup: Setup = {};
/** The shell's own prop for the case being drawn, spread into the shell's props. */
const shell = (): Record<string, unknown> => setup.prop ?? {};

function draw(component: Component, options: Record<string, unknown> = {}): VueWrapper {
    // Each tree is mounted into a root of its own under `body`, so "in place" can be told apart.
    const root = document.createElement('div');
    root.dataset.mountedRoot = '';
    document.body.append(root);
    const wrapper = mount(component as never, {
        attachTo: root,
        ...options,
        global: {
            ...(options.global as Record<string, unknown> | undefined),
            plugins: setup.plugins ?? [],
        },
    });
    mounted.push(wrapper);
    return wrapper;
}

/** The overlay's element, once it is on the page. */
const find = (selector: string): HTMLElement => {
    const found = document.querySelector<HTMLElement>(selector);
    if (found === null) throw new Error(`nothing matches ${selector}`);
    return found;
};

/** A one-option fake of the editor's mention bridge, open. */
const bridge: MentionBridge = {
    listId: 'pin-mentions',
    state: () => ({
        open: true,
        items: [{ id: 'r1', label: 'Rosa Brake' }],
        active: 0,
        busy: false,
    }),
    subscribe: () => () => {},
    highlight: () => {},
    choose: () => {},
    setListElement: () => {},
    dismiss: () => {},
};

/**
 * Each overlay site, drawn open with nothing naming a target. `open` mounts it and resolves to
 * the selector of the overlay's own element.
 */
const SITES: Record<string, () => Promise<string>> = {
    async DialogSurface() {
        draw(DialogSurface, { props: { open: true, label: 'Brake service', ...shell() } });
        await settle();
        return '[role="dialog"]';
    },
    async 'DialogSurface scrim'() {
        draw(DialogSurface, { props: { open: true, label: 'Brake service', ...shell() } });
        await settle();
        return '[data-testid="dialog-overlay"]';
    },
    async Dialog() {
        draw(Dialog, { props: { open: true, title: 'Brake service', ...shell() } });
        await settle();
        return '[role="dialog"]';
    },
    async PopoverPanel() {
        draw(PopoverPanel, {
            props: { open: true, ...shell() },
            slots: {
                trigger: () => h('button', { type: 'button' }, 'Parts'),
                panel: () => 'Chain, cassette',
            },
        });
        await settle();
        return '[data-slot="popover-panel"]';
    },
    async MenuContent() {
        draw(
            defineComponent({
                render: () =>
                    h(MenuRoot, { defaultOpen: true, modal: false }, () => [
                        h(MenuTrigger, null, () => 'Job'),
                        h(MenuContent, shell(), () => [h(MenuItem, null, () => 'Close job')]),
                    ]),
            }),
        );
        await settle();
        return '[data-slot="menu-content"]';
    },
    async MenuSubContent() {
        draw(
            defineComponent({
                render: () =>
                    h(MenuRoot, { defaultOpen: true, modal: false }, () => [
                        h(MenuTrigger, null, () => 'Job'),
                        h(MenuContent, null, () => [
                            h(MenuSub, { open: true }, () => [
                                h(MenuSubTrigger, null, () => 'Move to'),
                                h(MenuSubContent, shell(), () => [
                                    h(MenuItem, null, () => 'Bench 2'),
                                ]),
                            ]),
                        ]),
                    ]),
            }),
        );
        await settle();
        return '[data-slot="menu-sub-content"]';
    },
    async SelectContent() {
        draw(
            defineComponent({
                render: () =>
                    h(Select, { defaultOpen: true }, () => [
                        h(SelectTrigger, null, () => h(SelectValue, { placeholder: 'Bench' })),
                        h(SelectContent, shell(), () => [
                            h(SelectItem, { value: 'one' }, () => 'Bench 1'),
                        ]),
                    ]),
            }),
        );
        await settle();
        return '[data-slot="select-content"]';
    },
    async Tooltip() {
        draw(Tooltip, {
            props: { open: true, ...shell() },
            slots: {
                trigger: () => h('button', { type: 'button' }, 'Del'),
                content: () => 'Delete job',
            },
        });
        await settle();
        return '[data-slot="tooltip"]';
    },
    async ToastHost() {
        draw(ToastHost, { props: shell() });
        toast.success('Job saved');
        await settle();
        return '[data-testid="toast-host"]';
    },
    async 'DateField popover'() {
        draw(DateField, {
            props: {
                slotName: 'date-picker',
                text: '',
                placeholder: 'DD.MM.YYYY',
                open: true,
                narrow: false,
            },
            slots: { default: () => h('div', { 'data-testid': 'calendar' }, 'calendar') },
        });
        await settle();
        return '[data-testid="calendar"]';
    },
    async 'DateField sheet'() {
        draw(DateField, {
            props: {
                slotName: 'date-picker',
                text: '',
                placeholder: 'DD.MM.YYYY',
                open: true,
                narrow: true,
            },
            slots: { default: () => h('div', { 'data-testid': 'calendar' }, 'calendar') },
        });
        await settle();
        return '[data-testid="date-field-sheet"]';
    },
    async NavFlyout() {
        vi.useFakeTimers();
        const wrapper = draw(
            defineComponent({
                render: () =>
                    h(NavGroup, { label: 'Catalog' }, () => [
                        h(NavItem, { to: '/wheels' }, () => 'Wheels'),
                    ]),
            }),
            { global: { provide: { [NAV_COLLAPSED as symbol]: ref(true) } } },
        );
        const row = wrapper.get('[data-slot="nav-group-trigger"]').element;
        row.dispatchEvent(new PointerEvent('pointerenter', { bubbles: false }));
        await vi.advanceTimersByTimeAsync(NAV_FLYOUT_OPEN_DELAY);
        await vi.advanceTimersByTimeAsync(0);
        return '[data-slot="nav-flyout"]';
    },
    async 'BlockingScreen overlay'() {
        draw(BlockingScreen, { props: { title: 'Back shortly', mode: 'overlay' } });
        await settle();
        return '[data-slot="blocking-screen"]';
    },
    async 'RichEditor mention list'() {
        draw(RichEditorMentionList, { props: { bridge, announce: () => {} } });
        await settle();
        return '[data-slot="rich-editor-mention-list"]';
    },
    async Dropdown() {
        draw(Dropdown, {
            props: {
                open: true,
                label: 'Job',
                items: [{ kind: 'action', label: 'Close job', handler: () => {} }],
            },
        });
        await settle();
        return '[data-slot="menu-content"]';
    },
    async 'RowActions kebab'() {
        const wrapper = draw(RowActions, {
            props: { actions: [{ label: 'Close job', handler: () => {} }] },
            slots: { default: () => 'Courier bike' },
        });
        await wrapper.get('[data-testid="kebab"]').trigger('pointerdown', { button: 0 });
        await wrapper.get('[data-testid="kebab"]').trigger('click');
        await settle();
        return '[role="menu"]';
    },
    async 'RowActions cursor'() {
        const wrapper = draw(RowActions, {
            props: { actions: [{ label: 'Close job', handler: () => {} }] },
            slots: { default: () => 'Courier bike' },
        });
        await wrapper.trigger('contextmenu', { clientX: 40, clientY: 30 });
        await settle();
        return '[role="menu"]';
    },
    async 'AppearancePicker portal'() {
        const wrapper = draw(AppearancePicker, {
            props: {
                themes: ['graphite', 'kingfisher'],
                storagePrefix: 'k',
                layout: 'popover',
                portal: true,
            },
        });
        await wrapper.get('[data-testid="appearance-trigger"]').trigger('click');
        await settle();
        return '[data-slot="popover-panel"]';
    },
};

/** Where `element` sits: under `body` directly (outside every mounted root), or in place. */
function where(element: HTMLElement): string {
    let node: HTMLElement | null = element;
    while (node !== null && node.parentElement !== document.body) node = node.parentElement;
    if (node === null) return 'detached';
    return node.dataset.mountedRoot === '' ? 'in place' : 'body';
}

describe('where every overlay lands with no portal target', () => {
    for (const [site, open] of Object.entries(SITES)) {
        it(site, async () => {
            const selector = await open();
            const element = find(selector);
            expect(where(element)).toBe('body');
        });
    }
});

// The portal target, site by site: a provided target is honoured, `null` draws the overlay where
// it is declared, and a shell's own prop wins over the provided value in both directions.

/** The shells a consumer places, which take a `portalTarget` prop of their own. */
const SHELLS = new Set([
    'DialogSurface',
    'DialogSurface scrim',
    'Dialog',
    'PopoverPanel',
    'MenuContent',
    'MenuSubContent',
    'SelectContent',
    'Tooltip',
    'ToastHost',
]);

/** Where `element` sits once targets exist: in `#frame`, in `#bench`, in place, or `body`. */
function placed(element: HTMLElement): string {
    for (const id of ['frame', 'bench']) {
        if (document.getElementById(id)?.contains(element)) return id;
    }
    return where(element);
}

/** Two containers an overlay can be aimed at, beside the mounted roots. */
function targets(): { frame: HTMLElement; bench: HTMLElement } {
    const frame = document.createElement('div');
    frame.id = 'frame';
    const bench = document.createElement('div');
    bench.id = 'bench';
    document.body.append(frame, bench);
    return { frame, bench };
}

describe('the portal target, site by site', () => {
    for (const [site, open] of Object.entries(SITES)) {
        describe(site, () => {
            it('goes into a provided selector', async () => {
                targets();
                setup = { plugins: [createPortalTarget('#frame')] };
                expect(placed(find(await open()))).toBe('frame');
            });

            it('goes into a provided element', async () => {
                const { frame } = targets();
                setup = { plugins: [createPortalTarget(frame)] };
                expect(placed(find(await open()))).toBe('frame');
            });

            it('is drawn in place for a provided null', async () => {
                targets();
                setup = { plugins: [createPortalTarget(null)] };
                const element = find(await open());
                // The navigation chain is never drawn in place: its keys belong to one link.
                expect(placed(element)).toBe(site === 'NavFlyout' ? 'body' : 'in place');
                if (site === 'MenuSubContent') {
                    // In place beside the menu's panel, not inside it.
                    expect(find('[data-slot="menu-content"]').contains(element)).toBe(false);
                }
            });

            if (!SHELLS.has(site)) return;

            it('takes its own selector over the provided one', async () => {
                targets();
                setup = {
                    plugins: [createPortalTarget('#frame')],
                    prop: { portalTarget: '#bench' },
                };
                expect(placed(find(await open()))).toBe('bench');
            });

            it('is drawn in place for its own null under a provided target', async () => {
                targets();
                setup = { plugins: [createPortalTarget('#frame')], prop: { portalTarget: null } };
                const element = find(await open());
                if (site === 'MenuSubContent') {
                    // Never inside the panel that holds its trigger: beside the menu's panel,
                    // which went into the provided target.
                    expect(placed(element)).toBe('frame');
                    expect(find('[data-slot="menu-content"]').contains(element)).toBe(false);
                } else {
                    expect(placed(element)).toBe('in place');
                }
            });

            it('takes its own target over a provided null', async () => {
                targets();
                setup = { plugins: [createPortalTarget(null)], prop: { portalTarget: '#bench' } };
                expect(placed(find(await open()))).toBe('bench');
            });

            it('takes its own element with nothing provided', async () => {
                const { bench } = targets();
                setup = { prop: { portalTarget: bench } };
                expect(placed(find(await open()))).toBe('bench');
            });

            it('reads an undefined prop as unset, not as null', async () => {
                targets();
                setup = {
                    plugins: [createPortalTarget('#frame')],
                    prop: { portalTarget: undefined as unknown as PortalTarget },
                };
                expect(placed(find(await open()))).toBe('frame');
            });
        });
    }
});

import { toast } from '@noix-dev/brix-core';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref, type Component } from 'vue';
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

function draw(component: Component, options: Record<string, unknown> = {}): VueWrapper {
    const wrapper = mount(component as never, { attachTo: document.body, ...options });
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
        draw(DialogSurface, { props: { open: true, label: 'Brake service' } });
        await settle();
        return '[role="dialog"]';
    },
    async 'DialogSurface scrim'() {
        draw(DialogSurface, { props: { open: true, label: 'Brake service' } });
        await settle();
        return '[data-testid="dialog-overlay"]';
    },
    async Dialog() {
        draw(Dialog, { props: { open: true, title: 'Brake service' } });
        await settle();
        return '[role="dialog"]';
    },
    async PopoverPanel() {
        draw(PopoverPanel, {
            props: { open: true },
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
                        h(MenuContent, null, () => [h(MenuItem, null, () => 'Close job')]),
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
                                h(MenuSubContent, null, () => [h(MenuItem, null, () => 'Bench 2')]),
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
                        h(SelectContent, null, () => [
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
            props: { open: true },
            slots: {
                trigger: () => h('button', { type: 'button' }, 'Del'),
                content: () => 'Delete job',
            },
        });
        await settle();
        return '[data-slot="tooltip"]';
    },
    async ToastHost() {
        draw(ToastHost);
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
    const roots = mounted.map((wrapper) => wrapper.element.parentElement);
    let node: HTMLElement | null = element;
    while (node !== null && node.parentElement !== document.body) node = node.parentElement;
    if (node === null) return 'detached';
    return roots.includes(node) ? 'in place' : 'body';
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

import { claimDrop, claimedDrop } from '@noix-dev/brix-core';
import { mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { h, nextTick } from 'vue';
import { DropArea } from '../drop-area';
import Breadcrumbs from './Breadcrumbs.vue';
import type { BreadcrumbItem } from './trail';

// A crumb that is a link as a drop target. The React package's `Breadcrumbs.drop.test.tsx` holds
// the same cases by name.

const mounted: VueWrapper[] = [];
afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
    vi.restoreAllMocks();
});

const items: BreadcrumbItem[] = [
    { label: 'Customers', to: '/customers' },
    { label: 'Workshop notes' },
    { label: 'Mara Linden', to: '/customers/1' },
    { label: 'Job #1042', to: '/jobs/1042' },
];

function draw(props: Record<string, unknown> = {}) {
    const wrapper = mount(Breadcrumbs as never, {
        attachTo: document.body,
        props: { items, ...props } as never,
    }) as VueWrapper;
    mounted.push(wrapper);
    return wrapper;
}

function transfer(types: string[] = []) {
    return { types, dropEffect: 'move', items: [], files: [] };
}

function fire(el: Element, type: string, dataTransfer = transfer()): DragEvent {
    const event = new Event(type, { bubbles: true, cancelable: true }) as DragEvent;
    Object.defineProperty(event, 'dataTransfer', { value: dataTransfer });
    el.dispatchEvent(event);
    return event;
}

const crumb = (label: string) =>
    [...document.querySelectorAll<HTMLElement>('[data-slot="breadcrumbs-link"]')].find(
        (link) => link.textContent === label,
    )!;
const current = () => document.querySelector<HTMLElement>('[data-slot="breadcrumbs-current"]')!;

describe('Breadcrumbs, dropping on a crumb', () => {
    it('without canDrop nothing is prevented', async () => {
        draw();
        expect(fire(crumb('Customers'), 'dragenter').defaultPrevented).toBe(false);
        expect(fire(crumb('Customers'), 'dragover').defaultPrevented).toBe(false);
        expect(fire(crumb('Customers'), 'drop').defaultPrevented).toBe(false);
        await nextTick();
        expect(document.querySelector('[data-drop-target]')).toBeNull();
    });

    it('yes on a linked crumb marks it and claims with its label', async () => {
        draw({ canDrop: () => true });
        const event = fire(crumb('Mara Linden'), 'dragenter');
        await nextTick();
        expect(event.defaultPrevented).toBe(true);
        expect(claimedDrop(event)).toEqual({ name: 'Mara Linden' });
        const link = crumb('Mara Linden');
        expect(link.hasAttribute('data-drop-target')).toBe(true);
        expect(link.classList.contains('outline-dashed')).toBe(true);
        expect(link.classList.contains('outline-none')).toBe(false);
        expect(link.classList.contains('text-foreground')).toBe(true);
        expect(crumb('Customers').hasAttribute('data-drop-target')).toBe(false);
    });

    it('the current crumb and a crumb without a link are never asked', () => {
        const canDrop = vi.fn(() => true);
        draw({ canDrop });
        expect(fire(current(), 'dragover').defaultPrevented).toBe(false);
        expect(fire(crumb('Workshop notes'), 'dragover').defaultPrevented).toBe(false);
        expect(canDrop).not.toHaveBeenCalled();
    });

    it('a folded crumb is never a target', () => {
        const canDrop = vi.fn(() => true);
        draw({ canDrop, maxItems: 2 });
        const more = document.querySelector('[data-slot="breadcrumbs-more"]')!;
        expect(fire(more, 'dragover').defaultPrevented).toBe(false);
        expect(canDrop).toHaveBeenCalledTimes(0);
        expect(document.querySelector('[role="menu"]')).toBeNull();
    });

    it('no: the drop effect is none', () => {
        draw({ canDrop: () => false });
        const data = transfer();
        expect(fire(crumb('Customers'), 'dragover', data).defaultPrevented).toBe(false);
        expect(data.dropEffect).toBe('none');
    });

    it('a drop emits crumbDrop with the index and the event', async () => {
        const wrapper = draw({ canDrop: (_item: BreadcrumbItem, index: number) => index === 2 });
        fire(crumb('Mara Linden'), 'dragenter');
        await nextTick();
        const drop = fire(crumb('Mara Linden'), 'drop');
        await nextTick();
        expect(drop.defaultPrevented).toBe(true);
        expect(wrapper.emitted('crumbDrop')).toEqual([[{ index: 2, event: drop }]]);
        expect(crumb('Mara Linden').hasAttribute('data-drop-target')).toBe(false);
        expect(fire(crumb('Customers'), 'drop').defaultPrevented).toBe(false);
        expect(wrapper.emitted('crumbDrop')).toHaveLength(1);
    });

    it('a drop in the same task as the dragover that marked the crumb is taken', () => {
        const wrapper = draw({ canDrop: () => true });
        const data = transfer();
        fire(crumb('Customers'), 'dragover', data);
        const drop = fire(crumb('Customers'), 'drop', data);
        expect(drop.defaultPrevented).toBe(true);
        expect(wrapper.emitted('crumbDrop')).toHaveLength(1);
    });

    it('a target inside a crumb that took the drag is the only target: the crumb is not marked', async () => {
        const wrapper = draw({ canDrop: () => true });
        // A stand-in for a drop target drawn inside the crumb: it claims every drag that reaches it.
        const link = crumb('Customers');
        for (const type of ['dragenter', 'dragover', 'drop']) {
            link.addEventListener(type, (event) => {
                event.preventDefault();
                claimDrop(event as DragEvent, 'Spoke box');
            });
        }
        const data = transfer();
        fire(link, 'dragenter', data);
        const over = fire(link, 'dragover', data);
        await nextTick();
        expect(claimedDrop(over)).toEqual({ name: 'Spoke box' });
        expect(document.querySelector('[data-drop-target]')).toBeNull();
        fire(link, 'drop', data);
        expect(wrapper.emitted('crumbDrop')).toBeUndefined();
    });

    it("a consumer's native drop listener still receives the native event", async () => {
        const seen: Event[] = [];
        draw({ canDrop: () => true, onDrop: (event: Event) => seen.push(event) });
        fire(crumb('Customers'), 'dragenter');
        await nextTick();
        const drop = fire(crumb('Customers'), 'drop');
        expect(seen).toEqual([drop]);
    });

    it("runs a consumer's dragover before the trail's", () => {
        const order: string[] = [];
        draw({
            canDrop: () => true,
            onDragover: (event: Event) => order.push(`consumer ${event.defaultPrevented}`),
        });
        const event = fire(crumb('Customers'), 'dragover');
        expect(order).toEqual(['consumer false']);
        expect(event.defaultPrevented).toBe(true);
    });

    it('inside a DropArea a crumb that says yes makes the area stand back', async () => {
        mounted.push(
            mount(DropArea, {
                attachTo: document.body,
                slots: { default: () => h(Breadcrumbs, { items, canDrop: () => true }) },
            }) as VueWrapper,
        );
        // Vue skips a listener attached in the same millisecond as the event's first one ran, so
        // the area's own listeners need a real tick before the first synthetic drag.
        await new Promise((resolve) => setTimeout(resolve, 2));
        const files = transfer(['Files']);
        fire(crumb('Customers'), 'dragenter', files);
        fire(crumb('Customers'), 'dragover', files);
        await nextTick();
        expect(document.querySelector('[data-slot="drop-area-layer"]')).toBeNull();
        expect(document.querySelector('[data-slot="drop-area-message"]')!.textContent).toContain(
            'Customers',
        );
    });
});

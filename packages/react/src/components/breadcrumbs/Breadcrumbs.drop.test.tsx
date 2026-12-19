import { claimDrop, claimedDrop } from '@noix-dev/brix-core';
import { act, cleanup, render } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { DropArea } from '../drop-area';
import { Breadcrumbs } from './Breadcrumbs';
import type { BreadcrumbItem } from './trail';

// A crumb that is a link as a drop target. The Vue package's `Breadcrumbs.drop.test.ts` holds the
// same cases by name.

installDomShims();

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    vi.restoreAllMocks();
});

const items: BreadcrumbItem[] = [
    { label: 'Customers', to: '/customers' },
    { label: 'Workshop notes' },
    { label: 'Mara Linden', to: '/customers/1' },
    { label: 'Job #1042', to: '/jobs/1042' },
];

function draw(props: Partial<ComponentProps<typeof Breadcrumbs>> = {}) {
    return render(<Breadcrumbs items={items} {...props} />);
}

function transfer(types: string[] = []) {
    return { types, dropEffect: 'move', items: [], files: [] };
}

function fire(el: Element, type: string, dataTransfer = transfer()): DragEvent {
    const event = new Event(type, { bubbles: true, cancelable: true }) as DragEvent;
    Object.defineProperty(event, 'dataTransfer', { value: dataTransfer });
    act(() => {
        el.dispatchEvent(event);
    });
    return event;
}

const crumb = (label: string) =>
    [...document.querySelectorAll<HTMLElement>('[data-slot="breadcrumbs-link"]')].find(
        (link) => link.textContent === label,
    )!;
const current = () => document.querySelector<HTMLElement>('[data-slot="breadcrumbs-current"]')!;

describe('Breadcrumbs, dropping on a crumb', () => {
    it('without canDrop nothing is prevented', () => {
        draw();
        expect(fire(crumb('Customers'), 'dragenter').defaultPrevented).toBe(false);
        expect(fire(crumb('Customers'), 'dragover').defaultPrevented).toBe(false);
        expect(fire(crumb('Customers'), 'drop').defaultPrevented).toBe(false);
        expect(document.querySelector('[data-drop-target]')).toBeNull();
    });

    it('yes on a linked crumb marks it and claims with its label', () => {
        draw({ canDrop: () => true });
        const event = fire(crumb('Mara Linden'), 'dragenter');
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

    it('a drop emits crumbDrop with the index and the event', () => {
        const onCrumbDrop = vi.fn();
        draw({ canDrop: (_item, index) => index === 2, onCrumbDrop });
        fire(crumb('Mara Linden'), 'dragenter');
        const drop = fire(crumb('Mara Linden'), 'drop');
        expect(drop.defaultPrevented).toBe(true);
        expect(onCrumbDrop.mock.calls).toEqual([[{ index: 2, event: drop }]]);
        expect(crumb('Mara Linden').hasAttribute('data-drop-target')).toBe(false);
        expect(fire(crumb('Customers'), 'drop').defaultPrevented).toBe(false);
        expect(onCrumbDrop).toHaveBeenCalledTimes(1);
    });

    it('a drop in the same task as the dragover that marked the crumb is taken', () => {
        const onCrumbDrop = vi.fn();
        draw({ canDrop: () => true, onCrumbDrop });
        const data = transfer();
        const over = new Event('dragover', { bubbles: true, cancelable: true }) as DragEvent;
        const drop = new Event('drop', { bubbles: true, cancelable: true }) as DragEvent;
        for (const event of [over, drop]) {
            Object.defineProperty(event, 'dataTransfer', { value: data });
        }
        act(() => {
            crumb('Customers').dispatchEvent(over);
            crumb('Customers').dispatchEvent(drop);
        });
        expect(drop.defaultPrevented).toBe(true);
        expect(onCrumbDrop).toHaveBeenCalledTimes(1);
    });

    it('a target inside a crumb that took the drag is the only target: the crumb is not marked', () => {
        const onCrumbDrop = vi.fn();
        draw({ canDrop: () => true, onCrumbDrop });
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
        expect(claimedDrop(over)).toEqual({ name: 'Spoke box' });
        expect(document.querySelector('[data-drop-target]')).toBeNull();
        fire(link, 'drop', data);
        expect(onCrumbDrop).not.toHaveBeenCalled();
    });

    it("a consumer's native drop listener still receives the native event", () => {
        const seen: Event[] = [];
        draw({ canDrop: () => true, onDrop: (event) => seen.push(event.nativeEvent) });
        fire(crumb('Customers'), 'dragenter');
        const drop = fire(crumb('Customers'), 'drop');
        expect(seen).toEqual([drop]);
    });

    it("runs a consumer's dragover before the trail's", () => {
        const order: string[] = [];
        draw({
            canDrop: () => true,
            onDragOver: (event) => order.push(`consumer ${event.defaultPrevented}`),
        });
        const event = fire(crumb('Customers'), 'dragover');
        expect(order).toEqual(['consumer false']);
        expect(event.defaultPrevented).toBe(true);
    });

    it("stands down for a dragover and a drop the consumer's handler on the nav prevented", () => {
        const onCrumbDrop = vi.fn();
        draw({
            canDrop: () => true,
            onCrumbDrop,
            onDragOver: (event) => event.preventDefault(),
            onDrop: (event) => event.preventDefault(),
        });
        // The innermost target wins, and a consumer's answer on the nav runs first and counts.
        fire(crumb('Customers'), 'dragover');
        expect(document.querySelector('[data-drop-target]')).toBeNull();
        fire(crumb('Customers'), 'drop');
        expect(onCrumbDrop).not.toHaveBeenCalled();
    });

    it('inside a DropArea a crumb that says yes makes the area stand back', () => {
        render(
            <DropArea>
                <Breadcrumbs items={items} canDrop={() => true} />
            </DropArea>,
        );
        const files = transfer(['Files']);
        fire(crumb('Customers'), 'dragenter', files);
        fire(crumb('Customers'), 'dragover', files);
        expect(document.querySelector('[data-slot="drop-area-layer"]')).toBeNull();
        expect(document.querySelector('[data-slot="drop-area-message"]')!.textContent).toContain(
            'Customers',
        );
    });
});

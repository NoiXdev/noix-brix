import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { useState } from 'react';
import { takeFocusReturn } from '@noix-dev/brix-core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { RowActionsMenu, type RowMenuPoint } from './RowActionsMenu';
import type { RowMenuAction } from './rowAction';

installDomShims();

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    document.body.removeAttribute('style');
    vi.restoreAllMocks();
});

/** The engine mounts a panel on a layout effect and moves the focus on a zero-delay timer. */
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

const menuOf = () => document.body.querySelector<HTMLElement>('[role="menu"]');

type Control = {
    open: boolean;
    point: RowMenuPoint | null;
    setOpen: (open: boolean) => void;
    setPoint: (point: RowMenuPoint | null) => void;
};

/**
 * A host that owns the open state and the point, as `RowActions` and a data table do, with an
 * element of its own to hand focus back to.
 */
function Host({
    actions,
    kebabTestid,
    withReturn = false,
    control,
}: {
    actions: RowMenuAction[];
    kebabTestid?: string;
    withReturn?: boolean;
    control: Partial<Control>;
}) {
    const [open, setOpen] = useState(false);
    const [point, setPoint] = useState<RowMenuPoint | null>(null);
    Object.assign(control, { open, point, setOpen, setPoint });
    return (
        <div>
            <div data-testid="row" tabIndex={-1}>
                Job 1042
            </div>
            <RowActionsMenu
                actions={actions}
                kebabTestid={kebabTestid}
                open={open}
                onOpenChange={setOpen}
                point={point}
                onPointChange={setPoint}
                returnFocus={
                    withReturn
                        ? () => document.querySelector<HTMLElement>('[data-testid="row"]')
                        : undefined
                }
            />
        </div>
    );
}

async function mountMenu(
    actions: RowMenuAction[],
    options: { kebabTestid?: string; withReturn?: boolean } = {},
) {
    const control: Partial<Control> = {};
    const result = render(<Host actions={actions} control={control} {...options} />);
    await settle();
    const testid = options.kebabTestid ?? 'kebab';
    return {
        ...result,
        control: control as Control,
        kebab: () =>
            result.container.querySelector<HTMLButtonElement>(`[data-testid="${testid}"]`)!,
        row: () => result.container.querySelector<HTMLElement>('[data-testid="row"]')!,
    };
}

const actions = (): RowMenuAction[] => [
    { label: 'Mark as ready', handler: vi.fn(), testid: 'ready', disabled: true },
    { label: 'Assign mechanic', handler: vi.fn(), testid: 'assign' },
];

const escape = async () => {
    if (document.activeElement) fireEvent.keyDown(document.activeElement, { key: 'Escape' });
    await settle();
};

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
    it('draws the kebab and nothing around it', async () => {
        const { kebab, row } = await mountMenu(actions());
        expect(kebab().parentElement).toBe(row().parentElement);
        expect(kebab().tagName).toBe('BUTTON');
    });

    // Fails if: the kebab path loses its focus on the first enabled action, or keeps a point.
    it('opens under the kebab and focuses the first enabled action', async () => {
        const { kebab, control } = await mountMenu(actions());
        fireEvent.pointerDown(kebab(), { button: 0, ctrlKey: false, pointerType: 'mouse' });
        await settle();
        expect(control.open).toBe(true);
        expect(control.point).toBeNull();
        expect((document.activeElement as HTMLElement).dataset.testid).toBe('assign');
    });

    // Fails if: an open driven by the owner at a point stops opening the panel.
    it('opens at a point', async () => {
        const { kebab, control } = await mountMenu(actions());
        act(() => {
            control.setPoint({ x: 120, y: 40 });
            control.setOpen(true);
        });
        await settle();
        expect(menuOf()).not.toBeNull();
        expect(kebab().getAttribute('aria-expanded')).toBe('true');
        expect((document.activeElement as HTMLElement).dataset.testid).toBe('assign');
    });

    // Fails if: the registry stops being shared, so two row menus stay open.
    it('closes another open row menu', async () => {
        const first = await mountMenu(actions(), { kebabTestid: 'first' });
        const second = await mountMenu(actions(), { kebabTestid: 'second' });
        act(() => first.control.setOpen(true));
        await settle();
        act(() => second.control.setOpen(true));
        await settle();
        expect(first.control.open).toBe(false);
        expect(second.control.open).toBe(true);
    });

    // Fails if: a scroll of the panel itself closes it, or a scroll outside it does not.
    it('closes on a scroll outside the panel but not on its own', async () => {
        const { control } = await mountMenu(actions());
        act(() => control.setOpen(true));
        await settle();
        act(() => {
            menuOf()!.dispatchEvent(new Event('scroll'));
        });
        expect(control.open).toBe(true);
        act(() => {
            whileMoved(() => document.body.dispatchEvent(new Event('scroll')));
        });
        await settle();
        expect(control.open).toBe(false);
    });

    // Fails if: returnFocus is ignored on close, on either path.
    it('returns focus to returnFocus on close', async () => {
        const { control, row } = await mountMenu(actions(), { withReturn: true });
        act(() => control.setOpen(true));
        await settle();
        await escape();
        expect(control.open).toBe(false);
        expect(document.activeElement).toBe(row());

        act(() => {
            control.setPoint({ x: 10, y: 10 });
            control.setOpen(true);
        });
        await settle();
        await escape();
        expect(document.activeElement).toBe(row());
        expect(control.point).toBeNull();
    });

    // Fails if: the kebab is held ahead of the caller's element.
    it('hands returnFocus to a dialog an action opens', async () => {
        let held: HTMLElement | null = null;
        const { control, row } = await mountMenu(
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
        act(() => control.setOpen(true));
        await settle();
        fireEvent.click(document.querySelector<HTMLElement>('[data-testid="cancel"]')!);
        await settle();
        expect(held).toBe(row());
    });

    // Fails if: the default return to the kebab is lost.
    it('returns focus to the kebab without returnFocus', async () => {
        const { control, kebab } = await mountMenu(actions());
        act(() => {
            control.setPoint({ x: 10, y: 10 });
            control.setOpen(true);
        });
        await settle();
        await escape();
        expect(document.activeElement).toBe(kebab());
    });
});

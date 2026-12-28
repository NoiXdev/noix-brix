import { act, cleanup, createEvent, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode, createRef, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import * as barrel from '../../index';
import { MenuContent, MenuRoot, menuItemHintClass, menuLabelClass } from '../menu';
import { Dropdown, type DropdownProps } from './Dropdown';
import { DropdownItems } from './DropdownItems';
import type { DropdownItem } from './dropdownItem';

// The panel is portalled to `document.body`, so every lookup reads the body, as `Menu.test.tsx`
// does. Each case renders into the testing library's container and the shared teardown empties
// the body.

installDomShims();

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    document.body.removeAttribute('style');
    vi.restoreAllMocks();
});

/** The engine mounts a panel on a layout effect and moves the focus on a zero-delay timer. */
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

/** A real wait: the sub-menu's open delay and its grace are `window.setTimeout` in the engine. */
const wait = (ms: number) => act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)));

type Props = Partial<DropdownProps> & Record<string, unknown>;

/**
 * Mounts a dropdown controlled open, as the Vue suite mounts one with `open: true`, and hands
 * back the `onOpenChange` spy (the Vue `emitted('update:open')`) and a `setProps` that re-renders
 * with the props merged, as `wrapper.setProps` does.
 */
async function mountDropdown(items: DropdownItem[], props: Props = {}) {
    const onOpenChange = vi.fn();
    let current: Props = { items, open: true, onOpenChange, ...props };
    const draw = () => <Dropdown {...(current as DropdownProps)} />;
    const result = render(draw());
    await settle();
    return {
        ...result,
        onOpenChange,
        async setProps(next: Props) {
            current = { ...current, ...next };
            result.rerender(draw());
            await settle();
        },
    };
}

const body = document.body;
const at = (id: string) => body.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const panel = () => body.querySelector<HTMLElement>('[data-slot="menu-content"]');
const byText = (text: string) =>
    [...body.querySelectorAll<HTMLElement>('[role^="menuitem"]')].find((row) =>
        row.textContent?.includes(text),
    );
const triggerOf = () => body.querySelector<HTMLElement>('[data-slot="button"]');
const tokens = (element: Element | null | undefined) => [...(element?.classList ?? [])].sort();
const split = (classes: string) => classes.split(/\s+/).filter(Boolean).sort();

async function press(element: Element | null | undefined, key: string): Promise<void> {
    if (element) fireEvent.keyDown(element, { key });
    await settle();
}

async function click(element: Element | null | undefined): Promise<void> {
    if (element) fireEvent.click(element);
    await settle();
}

/** The engine opens on a primary-button pointer down, where the Vue family opens on the click. */
async function pointerOpen(trigger: Element | null | undefined): Promise<void> {
    if (trigger) {
        fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false, pointerType: 'mouse' });
    }
    await settle();
}

describe('Dropdown: the six kinds', () => {
    it('draws an action as a menu item that calls its handler once', async () => {
        const handler = vi.fn();
        await mountDropdown([{ kind: 'action', label: 'Rename', handler, testid: 'rename' }]);
        expect(at('rename')?.getAttribute('role')).toBe('menuitem');
        expect(at('rename')?.getAttribute('data-slot')).toBe('menu-item');
        await click(at('rename'));
        expect(handler).toHaveBeenCalledTimes(1);
    });

    it('draws a separator as the menu hairline', async () => {
        await mountDropdown([
            { kind: 'action', label: 'One', handler: () => {} },
            { kind: 'separator' },
            { kind: 'action', label: 'Two', handler: () => {} },
        ]);
        expect(panel()?.querySelectorAll('[data-slot="menu-separator"]')).toHaveLength(1);
    });

    it('draws a radio list whose rows report the chosen value, and only it', async () => {
        const onSelect = vi.fn();
        await mountDropdown([
            {
                kind: 'radio',
                value: 'b',
                onSelect,
                options: [
                    { value: 'a', label: 'Alpha' },
                    { value: 'b', label: 'Beta' },
                    { value: 'c', label: 'Gamma', disabled: true },
                ],
            },
        ]);
        expect(body.querySelectorAll('[role="menuitemradio"]')).toHaveLength(3);
        expect(byText('Beta')?.getAttribute('aria-checked')).toBe('true');
        expect(byText('Alpha')?.getAttribute('aria-checked')).toBe('false');
        expect(byText('Gamma')?.hasAttribute('data-disabled')).toBe(true);

        await click(byText('Alpha'));
        expect(onSelect.mock.calls).toEqual([['a']]);
    });

    it('draws a check row that reports the flipped value', async () => {
        const off = vi.fn();
        const on = vi.fn();
        await mountDropdown([
            { kind: 'check', label: 'Parts', checked: false, onChange: off, testid: 'parts' },
            { kind: 'check', label: 'Labour', checked: true, onChange: on, testid: 'labour' },
        ]);
        expect(at('parts')?.getAttribute('role')).toBe('menuitemcheckbox');
        expect(at('parts')?.getAttribute('aria-checked')).toBe('false');
        expect(at('labour')?.getAttribute('aria-checked')).toBe('true');

        await click(at('parts'));
        expect(off.mock.calls).toEqual([[true]]);
        expect(on).not.toHaveBeenCalled();

        await click(at('labour'));
        expect(on.mock.calls).toEqual([[false]]);
    });

    it('draws a sub-menu whose rows are reachable and work', async () => {
        const handler = vi.fn();
        await mountDropdown([
            {
                kind: 'sub',
                label: 'Move to',
                items: [{ kind: 'action', label: 'Bench one', handler, testid: 'bench' }],
            },
        ]);
        const trigger = body.querySelector<HTMLElement>('[data-slot="menu-sub-trigger"]');
        expect(trigger?.textContent).toContain('Move to');
        expect(at('bench')).toBeNull();

        trigger?.focus();
        await press(trigger, 'ArrowRight');
        expect(body.querySelector('[data-slot="menu-sub-content"]')).not.toBeNull();
        await click(at('bench'));
        expect(handler).toHaveBeenCalledTimes(1);
    });

    it('draws a sub-menu as disabled when it is, and does not open it', async () => {
        await mountDropdown([
            {
                kind: 'sub',
                label: 'Move to',
                disabled: true,
                items: [{ kind: 'action', label: 'Bench one', handler: () => {}, testid: 'bench' }],
            },
        ]);
        const trigger = body.querySelector<HTMLElement>('[data-slot="menu-sub-trigger"]');
        expect(trigger?.hasAttribute('data-disabled')).toBe(true);
        await press(trigger, 'ArrowRight');
        await wait(150);
        expect(at('bench')).toBeNull();
        expect(body.querySelector('[data-slot="menu-sub-content"]')).toBeNull();
    });

    it('reaches a row two sub-menus deep, and runs its handler', async () => {
        const handler = vi.fn();
        await mountDropdown([
            {
                kind: 'sub',
                label: 'Outer',
                items: [
                    {
                        kind: 'sub',
                        label: 'Inner',
                        items: [{ kind: 'action', label: 'Deep', handler, testid: 'deep' }],
                    },
                ],
            },
        ]);
        const outer = body.querySelector<HTMLElement>('[data-slot="menu-sub-trigger"]');
        outer?.focus();
        await press(outer, 'ArrowRight');
        const inner = [
            ...body.querySelectorAll<HTMLElement>('[data-slot="menu-sub-trigger"]'),
        ].find((row) => row.textContent?.includes('Inner'));
        inner?.focus();
        await press(inner, 'ArrowRight');
        expect(body.querySelectorAll('[data-slot="menu-sub-content"]')).toHaveLength(2);
        await click(at('deep'));
        expect(handler).toHaveBeenCalledTimes(1);
    });
});

describe('Dropdown: headings', () => {
    it('names the group it wraps, in the package heading look', async () => {
        await mountDropdown([
            {
                kind: 'heading',
                label: 'Sort by',
                items: [
                    { kind: 'action', label: 'Name', handler: () => {}, testid: 'name' },
                    { kind: 'action', label: 'Date', handler: () => {} },
                ],
            },
        ]);
        const group = body.querySelector<HTMLElement>('[role="group"]');
        const heading = body.querySelector<HTMLElement>(
            `[id="${group?.getAttribute('aria-labelledby')}"]`,
        );
        expect(heading?.textContent).toBe('Sort by');
        expect(tokens(heading)).toEqual(split(menuLabelClass));
        expect(group?.contains(at('name'))).toBe(true);
        expect(group?.querySelectorAll('[role="menuitem"]')).toHaveLength(2);
    });

    it('lets two headings each name their own group', async () => {
        await mountDropdown([
            { kind: 'heading', label: 'First', items: [{ kind: 'separator' }] },
            { kind: 'heading', label: 'Second', items: [{ kind: 'separator' }] },
        ]);
        const names = [...body.querySelectorAll('[role="group"]')].map(
            (group) =>
                document.getElementById(group.getAttribute('aria-labelledby') ?? '')?.textContent,
        );
        expect(names).toEqual(['First', 'Second']);
    });

    it('draws a heading over no rows without throwing, as the caller wrote it', async () => {
        await mountDropdown([{ kind: 'heading', label: 'Empty', items: [] }]);
        expect(body.querySelectorAll('[role="group"]')).toHaveLength(1);
        expect(body.querySelectorAll('[role^="menuitem"]')).toHaveLength(0);
    });
});

// The hint is a row's description, so it must not be its name as well: a name taken from the
// row's content read the label and the hint, and a screen reader read the hint twice. A hinted
// row is named by its label (`aria-labelledby`); the DOM library computes the name.
describe('Dropdown: a hinted row is named by its label alone', () => {
    it('on action and link rows, enabled and disabled', async () => {
        await mountDropdown([
            { kind: 'action', label: 'Rename', handler: () => {}, hint: 'F2', testid: 'rename' },
            {
                kind: 'action',
                label: 'Delete',
                handler: () => {},
                disabled: true,
                hint: 'Closed jobs only',
                testid: 'delete',
            },
            { kind: 'link', label: 'Manual', href: '/manual', hint: 'PDF', testid: 'manual' },
            {
                kind: 'link',
                label: 'Invoice',
                href: '/invoice',
                disabled: true,
                hint: 'Not sent yet',
                testid: 'invoice',
            },
        ]);
        for (const [testid, name, description] of [
            ['rename', 'Rename', 'F2'],
            ['delete', 'Delete', 'Closed jobs only'],
            ['manual', 'Manual', 'PDF'],
            ['invoice', 'Invoice', 'Not sent yet'],
        ] as const) {
            expect(screen.getByRole('menuitem', { name, description }), testid).toBe(at(testid));
        }
    });

    it('leaves a row with no hint named by its content', async () => {
        await mountDropdown([
            { kind: 'action', label: 'Rename', handler: () => {}, testid: 'rename' },
        ]);
        expect(at('rename')!.hasAttribute('aria-labelledby')).toBe(false);
        expect(screen.getByRole('menuitem', { name: 'Rename' })).toBe(at('rename'));
    });
});

describe('Dropdown: an action row', () => {
    it('draws its hint with the package hint look and describes the row by it', async () => {
        await mountDropdown([
            { kind: 'action', label: 'Rename', handler: () => {}, hint: 'F2', testid: 'rename' },
        ]);
        const row = at('rename');
        const hint = [...(row?.querySelectorAll('span') ?? [])].find((s) => s.textContent === 'F2');
        expect(tokens(hint)).toEqual(split(menuItemHintClass));
        expect(row?.getAttribute('aria-describedby')).toBe(hint?.id);
        expect(hint?.id).not.toBe('');
    });

    // Neither row has a testid, so both are keyed by position, index 0 of their own list.
    // Reddened by sharing one id prefix down the tree: the hint at index 0 of the sub-menu then
    // takes the id of the hint at index 0 of the top list.
    it('gives a hint in a sub-menu an id of its own, and each row points at its own', async () => {
        await mountDropdown([
            { kind: 'action', label: 'Top', handler: () => {}, hint: 'top hint' },
            {
                kind: 'sub',
                label: 'More',
                items: [
                    {
                        kind: 'action',
                        label: 'Inner',
                        handler: () => {},
                        hint: 'inner hint',
                    },
                ],
            },
        ]);
        const trigger = body.querySelector<HTMLElement>('[data-slot="menu-sub-trigger"]');
        trigger?.focus();
        await press(trigger, 'ArrowRight');
        const ids = [byText('Top'), byText('Inner')].map((row) =>
            row?.getAttribute('aria-describedby'),
        );
        expect(ids[0]).not.toBe(ids[1]);
        for (const [row, text] of [
            [byText('Top'), 'top hint'],
            [byText('Inner'), 'inner hint'],
        ] as const) {
            const id = row?.getAttribute('aria-describedby') ?? '';
            expect(body.querySelectorAll(`[id="${id}"]`)).toHaveLength(1);
            expect(document.getElementById(id)?.textContent?.trim()).toBe(text);
        }
    });

    // Reddened by applying `menuItemHintClass` unconditionally in `DropdownItems.tsx`: the
    // disabled row's hint then carries `text-muted-foreground`, muted ink under the row's fade.
    it('drops the quiet ink from the hint of a disabled row and keeps it on an enabled one', async () => {
        await mountDropdown([
            { kind: 'action', label: 'Archive', handler: () => {}, hint: 'locked', disabled: true },
            { kind: 'action', label: 'Rename', handler: () => {}, hint: 'F2' },
        ]);
        const hintOf = (label: string) =>
            [...(byText(label)?.querySelectorAll('span') ?? [])].find(
                (s) => s.textContent?.trim() !== label,
            );
        expect(tokens(hintOf('Archive'))).toEqual(['text-[11px]']);
        expect(hintOf('Archive')?.classList.contains('text-muted-foreground')).toBe(false);
        expect(hintOf('Rename')?.classList.contains('text-muted-foreground')).toBe(true);
    });

    // Reddened by building the hint id from the `testid`: a space in it makes
    // `aria-describedby` an id list naming two ids that exist nowhere, and the row stays
    // unlinked from its hint.
    it('links a hint to its row even when the testid holds a space', async () => {
        await mountDropdown([
            {
                kind: 'action',
                label: 'Delete',
                handler: () => {},
                hint: 'cannot be undone',
                testid: 'delete job',
            },
        ]);
        const ids = (at('delete job')?.getAttribute('aria-describedby') ?? '').split(/\s+/);
        expect(ids).toHaveLength(1);
        expect(document.getElementById(ids[0] ?? '')?.textContent?.trim()).toBe('cannot be undone');
    });

    it('leaves a row without a hint undescribed', async () => {
        await mountDropdown([{ kind: 'action', label: 'Rename', handler: () => {}, testid: 'r' }]);
        expect(at('r')?.hasAttribute('aria-describedby')).toBe(false);
    });

    it('never invokes the handler of a disabled action', async () => {
        const handler = vi.fn();
        await mountDropdown([
            { kind: 'action', label: 'Delete', handler, disabled: true, testid: 'del' },
        ]);
        expect(at('del')?.hasAttribute('data-disabled')).toBe(true);
        await click(at('del'));
        await press(at('del'), 'Enter');
        expect(handler).not.toHaveBeenCalled();
    });

    it('draws a danger action in the destructive ink and no other', async () => {
        await mountDropdown([
            { kind: 'action', label: 'Delete', handler: () => {}, danger: true, testid: 'del' },
            { kind: 'action', label: 'Keep', handler: () => {}, testid: 'keep' },
        ]);
        expect(at('del')?.classList.contains('text-destructive')).toBe(true);
        expect(at('keep')?.classList.contains('text-destructive')).toBe(false);
    });

    // Reddened by dropping the `disabled` guard from the danger class: a disabled delete would
    // then be tinted, and read as a different kind of unavailable from any other disabled row.
    it('leaves a disabled danger action in the shared disabled form, with no ink of its own', async () => {
        await mountDropdown([
            {
                kind: 'action',
                label: 'Delete',
                handler: () => {},
                danger: true,
                disabled: true,
                testid: 'del',
            },
        ]);
        expect(at('del')?.classList.contains('text-destructive')).toBe(false);
        expect(at('del')?.classList.contains('data-disabled:opacity-50')).toBe(true);
    });

    // Reddened by keying a row on its label or its index: two "Delete" rows warn about a
    // duplicate key, and removing the first hands its node to the second.
    it('tells two rows with the same label apart by their testid', async () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        const first: DropdownItem = {
            kind: 'action',
            label: 'Delete',
            handler: () => {},
            danger: true,
            testid: 'delete-a',
        };
        const second: DropdownItem = {
            kind: 'action',
            label: 'Delete',
            handler: () => {},
            testid: 'delete-b',
        };
        const dropdown = await mountDropdown([first, second]);
        expect(body.querySelectorAll('[role="menuitem"]')).toHaveLength(2);
        const survivor = at('delete-b');

        await dropdown.setProps({ items: [second] });
        expect(at('delete-b')).toBe(survivor);
        expect(at('delete-b')?.classList.contains('text-destructive')).toBe(false);
        expect(at('delete-a')).toBeNull();
        expect(error).not.toHaveBeenCalled();
    });
});

describe('Dropdown: a disabled row emits nothing, by pointer or by key', () => {
    it('ignores a click, a press of Enter and of Space, and the arrow walk, on a disabled action', async () => {
        const handler = vi.fn();
        const next = vi.fn();
        await mountDropdown([
            { kind: 'action', label: 'Archive', handler, disabled: true, testid: 'off' },
            { kind: 'action', label: 'Rename', handler: next, testid: 'on' },
        ]);
        await click(at('off'));
        fireEvent.pointerUp(at('off')!, { pointerType: 'mouse' });
        await press(at('off'), 'Enter');
        await press(at('off'), ' ');
        // The walk skips it: ArrowDown from the panel lands on the enabled row, not on this one.
        await press(panel(), 'ArrowDown');
        expect(document.activeElement).toBe(at('on'));
        expect(handler).not.toHaveBeenCalled();
        await press(document.activeElement, 'Enter');
        expect(next).toHaveBeenCalledTimes(1);
        expect(handler).not.toHaveBeenCalled();
    });

    it('ignores a disabled check row and a disabled radio option', async () => {
        const onChange = vi.fn();
        const onSelect = vi.fn();
        await mountDropdown([
            {
                kind: 'check',
                label: 'Parts',
                checked: false,
                onChange,
                disabled: true,
                testid: 'p',
            },
            {
                kind: 'radio',
                value: 'a',
                onSelect,
                options: [
                    { value: 'a', label: 'Alpha' },
                    { value: 'b', label: 'Beta', disabled: true },
                ],
            },
        ]);
        await click(at('p'));
        await press(at('p'), 'Enter');
        await press(at('p'), ' ');
        await click(byText('Beta'));
        await press(byText('Beta'), 'Enter');
        await press(byText('Beta'), ' ');
        expect(onChange).not.toHaveBeenCalled();
        expect(onSelect).not.toHaveBeenCalled();
        expect(panel()).not.toBeNull();
    });

    it('does not open a disabled sub-menu by the pointer, the arrow or Enter', async () => {
        await mountDropdown([
            {
                kind: 'sub',
                label: 'Move to',
                disabled: true,
                items: [{ kind: 'action', label: 'Bench', handler: () => {}, testid: 'bench' }],
            },
        ]);
        const trigger = body.querySelector<HTMLElement>('[data-slot="menu-sub-trigger"]');
        fireEvent.pointerMove(trigger!, { pointerType: 'mouse' });
        await click(trigger);
        await press(trigger, 'ArrowRight');
        await press(trigger, 'Enter');
        await wait(150);
        expect(at('bench')).toBeNull();
    });

    it('emits nothing from a disabled action inside a heading group', async () => {
        const handler = vi.fn();
        await mountDropdown([
            {
                kind: 'heading',
                label: 'Group',
                items: [{ kind: 'action', label: 'Off', handler, disabled: true, testid: 'off' }],
            },
        ]);
        await click(at('off'));
        await press(at('off'), 'Enter');
        expect(handler).not.toHaveBeenCalled();
    });
});

describe('Dropdown: an empty list', () => {
    // What the Vue family does: the trigger is a live button, the panel opens, and it holds no
    // row. Nothing is hidden, disabled or thrown.
    it('keeps an enabled trigger and opens an empty panel', async () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        const dropdown = await mountDropdown([], { label: 'Actions' });
        expect(panel()).not.toBeNull();
        expect(panel()?.querySelectorAll('[role^="menuitem"], [role="group"]')).toHaveLength(0);
        const trigger = triggerOf();
        expect(trigger?.hasAttribute('disabled')).toBe(false);
        expect(trigger?.textContent).toBe('Actions');
        expect(error).not.toHaveBeenCalled();
        await dropdown.setProps({ open: false });
        expect(panel()).toBeNull();
    });

    it('opens the empty panel from the trigger by the pointer and by the keyboard, and closes on Escape', async () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        render(<Dropdown items={[]} label="Actions" />);
        await settle();
        expect(panel()).toBeNull();
        await pointerOpen(triggerOf());
        expect(panel()).not.toBeNull();
        await press(panel(), 'ArrowDown');
        await press(panel(), 'Enter');
        await press(panel(), 'Escape');
        expect(panel()).toBeNull();
        await press(triggerOf(), 'Enter');
        expect(panel()).not.toBeNull();
        expect(error).not.toHaveBeenCalled();
    });

    it('opens an empty sub-menu, and draws no option for a radio list of none', async () => {
        await mountDropdown([
            { kind: 'sub', label: 'Nothing here', items: [] },
            { kind: 'radio', value: 'a', onSelect: () => {}, options: [] },
        ]);
        const trigger = body.querySelector<HTMLElement>('[data-slot="menu-sub-trigger"]');
        trigger?.focus();
        await press(trigger, 'ArrowRight');
        expect(body.querySelector('[data-slot="menu-sub-content"]')).not.toBeNull();
        expect(body.querySelectorAll('[role="menuitemradio"]')).toHaveLength(0);
    });
});

describe('Dropdown: the open state', () => {
    it('is drawn when controlled open and absent when controlled closed', async () => {
        const dropdown = await mountDropdown([{ kind: 'separator' }], { open: false });
        expect(panel()).toBeNull();
        await dropdown.setProps({ open: true });
        expect(panel()).not.toBeNull();
        await dropdown.setProps({ open: false });
        expect(panel()).toBeNull();
    });

    it('asks to close, and stays open until the parent agrees, when controlled', async () => {
        const dropdown = await mountDropdown([{ kind: 'separator' }]);
        await press(panel(), 'Escape');
        expect(dropdown.onOpenChange.mock.calls.at(-1)).toEqual([false]);
        expect(panel()).not.toBeNull();
    });

    it('holds its own open state when none is given, and says so', async () => {
        const onOpenChange = vi.fn();
        render(
            <Dropdown
                items={[{ kind: 'separator' }]}
                label="Actions"
                onOpenChange={onOpenChange}
            />,
        );
        await settle();
        expect(panel()).toBeNull();

        const trigger = triggerOf();
        trigger?.focus();
        await press(trigger, 'Enter');
        expect(panel()).not.toBeNull();
        expect(onOpenChange.mock.calls.at(-1)).toEqual([true]);

        await press(panel(), 'Escape');
        expect(panel()).toBeNull();
        expect(onOpenChange.mock.calls.at(-1)).toEqual([false]);
    });

    // Where this package differs from the Vue family: the menu engine opens on the pointer going
    // down, not on the click that follows, so a click on its own opens nothing.
    it('opens on the press of the pointer, and not on a bare click', async () => {
        render(<Dropdown items={[{ kind: 'separator' }]} label="Actions" />);
        await settle();
        await click(triggerOf());
        expect(panel()).toBeNull();
        await pointerOpen(triggerOf());
        expect(panel()).not.toBeNull();
        expect(triggerOf()?.getAttribute('aria-expanded')).toBe('true');
    });

    it('starts open with defaultOpen and keeps its own state afterwards', async () => {
        render(<Dropdown items={[{ kind: 'separator' }]} label="Actions" defaultOpen />);
        await settle();
        expect(panel()).not.toBeNull();
        await press(panel(), 'Escape');
        expect(panel()).toBeNull();
    });

    it('forwards side and align to the panel, and panelClass replaces its width floor', async () => {
        await mountDropdown([{ kind: 'separator' }], {
            side: 'top',
            align: 'start',
            panelClass: 'min-w-24',
        });
        expect(panel()?.getAttribute('data-side')).toBe('top');
        expect(panel()?.getAttribute('data-align')).toBe('start');
        expect(panel()?.classList.contains('min-w-24')).toBe(true);
        expect(panel()?.classList.contains('min-w-64')).toBe(false);
    });

    it('keeps the panel defaults when side and align are passed as undefined', async () => {
        await mountDropdown([{ kind: 'separator' }], { side: undefined, align: undefined });
        expect(panel()?.getAttribute('data-side')).toBe('bottom');
        expect(panel()?.getAttribute('data-align')).toBe('end');
    });
});

describe('Dropdown: ticking rows', () => {
    // Every other case mounts `open`, which hides a close; these open the panel by the trigger
    // so the component owns the state, as a consumer's first dropdown does.
    async function mountUncontrolled(items: DropdownItem[]) {
        render(<Dropdown items={items} label="View" />);
        await settle();
        const trigger = triggerOf();
        trigger?.focus();
        await press(trigger, 'Enter');
        expect(panel()).not.toBeNull();
    }

    // Reddened by dropping the `preventDefault` in the check row's `onSelect`: the first tick
    // then closes the panel, and the second one has nothing to click.
    it('keeps the panel open across two ticks, and closes it on a radio choice', async () => {
        const onChange = vi.fn();
        const onSelect = vi.fn();
        await mountUncontrolled([
            { kind: 'check', label: 'Parts', checked: false, onChange, testid: 'parts' },
            { kind: 'check', label: 'Labour', checked: false, onChange, testid: 'labour' },
            {
                kind: 'radio',
                value: 'a',
                onSelect,
                options: [
                    { value: 'a', label: 'Alpha' },
                    { value: 'b', label: 'Beta' },
                ],
            },
        ]);
        await click(at('parts'));
        expect(panel()).not.toBeNull();
        await click(at('labour'));
        expect(panel()).not.toBeNull();
        expect(onChange.mock.calls).toEqual([[true], [true]]);

        await click(byText('Beta'));
        expect(onSelect.mock.calls).toEqual([['b']]);
        expect(panel()).toBeNull();
    });

    // Reddened by ignoring `closeOnSelect`: the row would then stay open when asked to close.
    it('closes the panel after a tick when the row asks for it', async () => {
        await mountUncontrolled([
            {
                kind: 'check',
                label: 'Parts',
                checked: false,
                onChange: () => {},
                closeOnSelect: true,
                testid: 'parts',
            },
        ]);
        await click(at('parts'));
        expect(panel()).toBeNull();
    });

    it('reports a tick made from the keyboard as well, and keeps the panel open', async () => {
        const onChange = vi.fn();
        await mountUncontrolled([
            { kind: 'check', label: 'Parts', checked: false, onChange, testid: 'parts' },
        ]);
        at('parts')?.focus();
        await press(at('parts'), 'Enter');
        expect(onChange.mock.calls).toEqual([[true]]);
        expect(panel()).not.toBeNull();
    });

    it('follows the checked value the parent passes back in', async () => {
        function Host() {
            const [checked, setChecked] = useState(false);
            return (
                <Dropdown
                    open
                    items={[
                        {
                            kind: 'check',
                            label: 'Parts',
                            checked,
                            onChange: setChecked,
                            testid: 'p',
                        },
                    ]}
                />
            );
        }
        render(<Host />);
        await settle();
        expect(at('p')?.getAttribute('aria-checked')).toBe('false');
        await click(at('p'));
        expect(at('p')?.getAttribute('aria-checked')).toBe('true');
        await click(at('p'));
        expect(at('p')?.getAttribute('aria-checked')).toBe('false');
    });
});

describe('Dropdown: the trigger', () => {
    it('is a plain button named by the label when no node is given', async () => {
        await mountDropdown([{ kind: 'separator' }], { open: false, label: 'More' });
        const trigger = triggerOf();
        expect(trigger?.textContent).toBe('More');
        expect(trigger?.getAttribute('type')).toBe('button');
        expect(trigger?.getAttribute('aria-haspopup')).toBe('menu');
        expect(trigger?.getAttribute('data-variant')).toBe('outline');
        expect(trigger?.hasAttribute('aria-label')).toBe(false);
    });

    it('draws the node as the trigger content, and names the button by the label', async () => {
        await mountDropdown([{ kind: 'separator' }], {
            open: true,
            label: 'Row actions',
            trigger: 'dots',
        });
        expect(triggerOf()?.textContent).toBe('dots');
        expect(triggerOf()?.getAttribute('aria-label')).toBe('Row actions');
    });

    it('draws a function as the trigger content, handing it the open state', async () => {
        const dropdown = await mountDropdown([{ kind: 'separator' }], {
            open: true,
            label: 'Row actions',
            trigger: (state: { open: boolean }) => `dots ${state.open}`,
        });
        expect(triggerOf()?.textContent).toBe('dots true');
        expect(triggerOf()?.getAttribute('aria-label')).toBe('Row actions');
        await dropdown.setProps({ open: false });
        expect(triggerOf()?.textContent).toBe('dots false');
    });

    it('falls back to the label when the trigger node holds nothing', async () => {
        await mountDropdown([{ kind: 'separator' }], { open: false, label: 'More', trigger: null });
        expect(triggerOf()?.textContent).toBe('More');
        expect(triggerOf()?.hasAttribute('aria-label')).toBe(false);
    });

    // Reddened by sending the rest props to the panel, or by dropping them.
    it('puts a consumer attribute and class on the trigger, and panelClass on the panel', async () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        await mountDropdown([{ kind: 'separator' }], {
            open: true,
            label: 'Actions',
            panelClass: 'min-w-24',
            'data-testid': 'dd',
            className: 'from-consumer',
            title: 'Open actions',
        });
        const trigger = at('dd');
        expect(trigger?.getAttribute('data-slot')).toBe('button');
        expect(trigger?.classList.contains('from-consumer')).toBe(true);
        expect(trigger?.getAttribute('title')).toBe('Open actions');
        expect(trigger?.getAttribute('type')).toBe('button');
        expect(panel()?.classList.contains('min-w-24')).toBe(true);
        expect(panel()?.classList.contains('from-consumer')).toBe(false);
        expect(panel()?.hasAttribute('data-testid')).toBe(false);
        expect(error).not.toHaveBeenCalled();
    });

    // The engine rebuilds the trigger child to hang its own handlers on it; a consumer's ref and
    // handlers have to come through that rebuild, and the trigger still has to open.
    it("keeps a consumer's ref and its pointer, click and key handlers on the trigger", async () => {
        const ref = createRef<HTMLButtonElement>();
        const calls: string[] = [];
        const props = {
            items: [{ kind: 'separator' }],
            label: 'Actions',
            ref,
            onPointerDown: () => calls.push('pointerdown'),
            onClick: () => calls.push('click'),
            onKeyDown: () => calls.push('keydown'),
        } as unknown as DropdownProps;
        render(<Dropdown {...props} />);
        await settle();
        expect(ref.current).toBe(triggerOf());

        await pointerOpen(triggerOf());
        expect(panel()).not.toBeNull();
        await click(triggerOf());
        fireEvent.keyDown(triggerOf()!, { key: 'a' });
        expect(calls).toEqual(['pointerdown', 'click', 'keydown']);
    });

    it('lets a consumer className win over the button classes through tailwind-merge', async () => {
        await mountDropdown([{ kind: 'separator' }], {
            open: false,
            className: 'h-20 px-10',
            'data-testid': 'dd',
        });
        const classes = at('dd')?.classList;
        expect(classes?.contains('h-20')).toBe(true);
        expect(classes?.contains('px-10')).toBe(true);
        expect(classes?.contains('h-8')).toBe(false);
        expect(classes?.contains('px-2.5')).toBe(false);
    });

    it('lets a consumer aria-label replace the one the trigger node case sets', async () => {
        await mountDropdown([{ kind: 'separator' }], {
            open: false,
            label: 'Actions',
            trigger: 'dots',
            'aria-label': 'Mine',
        });
        expect(triggerOf()?.getAttribute('aria-label')).toBe('Mine');
    });

    it('keeps type="button" whatever the consumer says, and the data-slot', async () => {
        await mountDropdown([{ kind: 'separator' }], {
            open: false,
            type: 'submit',
            'data-slot': 'mine',
        });
        expect(triggerOf()?.getAttribute('type')).toBe('button');
        expect(triggerOf()?.getAttribute('data-slot')).toBe('button');
        expect(body.querySelector('[data-slot="mine"]')).toBeNull();
    });

    it('does not submit a form around it, on the press that opens or on a click', async () => {
        const onSubmit = vi.fn((event: { preventDefault: () => void }) => event.preventDefault());
        render(
            <form onSubmit={onSubmit}>
                <Dropdown items={[{ kind: 'separator' }]} label="More" />
            </form>,
        );
        await settle();
        await pointerOpen(triggerOf());
        await click(triggerOf());
        expect(onSubmit).not.toHaveBeenCalled();
    });

    it('erases nothing the family writes when a consumer passes a prop as undefined', async () => {
        await mountDropdown([{ kind: 'separator' }], {
            open: false,
            label: 'Actions',
            trigger: 'dots',
            'aria-label': undefined,
            'aria-haspopup': undefined,
            'aria-expanded': undefined,
            type: undefined,
            className: undefined,
            'data-slot': undefined,
            title: undefined,
        });
        const trigger = triggerOf();
        expect(trigger?.getAttribute('aria-label')).toBe('Actions');
        expect(trigger?.getAttribute('aria-haspopup')).toBe('menu');
        expect(trigger?.getAttribute('aria-expanded')).toBe('false');
        expect(trigger?.getAttribute('type')).toBe('button');
        expect(trigger?.getAttribute('data-slot')).toBe('button');
        expect(trigger?.hasAttribute('title')).toBe(false);
    });

    it('keeps the engine state attributes when a consumer passes its own', async () => {
        await mountDropdown([{ kind: 'separator' }], {
            open: true,
            'aria-expanded': 'false',
            'aria-controls': 'nowhere',
            'data-state': 'closed',
        });
        expect(triggerOf()?.getAttribute('aria-expanded')).toBe('true');
        expect(triggerOf()?.getAttribute('data-state')).toBe('open');
        expect(triggerOf()?.getAttribute('aria-controls')).not.toBe('nowhere');
    });

    it('names the panel by a trigger id of the consumer', async () => {
        await mountDropdown([{ kind: 'separator' }], { open: true, id: 'my-trigger' });
        expect(triggerOf()?.id).toBe('my-trigger');
        expect(panel()?.getAttribute('aria-labelledby')).toBe('my-trigger');
    });

    it('draws the same under StrictMode', async () => {
        render(
            <StrictMode>
                <Dropdown
                    open
                    items={[{ kind: 'action', label: 'One', handler: () => {}, testid: 'one' }]}
                />
            </StrictMode>,
        );
        await settle();
        expect(body.querySelectorAll('[role="menuitem"]')).toHaveLength(1);
    });
});

describe('Dropdown: a link row', () => {
    const linkItems: DropdownItem[] = [
        { kind: 'action', label: 'Assign mechanic', handler: () => {}, testid: 'assign' },
        { kind: 'link', label: 'Open job card', href: '/jobs/1042', testid: 'open' },
        {
            kind: 'link',
            label: 'Download invoice',
            href: '/invoices/1042.pdf',
            download: 'invoice-1042.pdf',
            testid: 'invoice',
        },
        {
            kind: 'link',
            label: 'Parts supplier',
            href: 'https://parts.example/1042',
            target: '_blank',
            hint: 'New tab',
            testid: 'supplier',
        },
        {
            kind: 'link',
            label: 'Archive',
            href: '/jobs/1042/archive',
            disabled: true,
            testid: 'archive',
        },
        { kind: 'link', label: 'Script', href: 'javascript:alert(1)', testid: 'script' },
        {
            kind: 'link',
            label: 'Scrap the frame',
            href: '/jobs/1042/scrap',
            danger: true,
            testid: 'scrap',
        },
        {
            kind: 'sub',
            label: 'More',
            items: [{ kind: 'link', label: 'Quote', href: '/quotes/7', testid: 'quote' }],
        },
    ];

    /** What an application's handler does: cancel the press and route. */
    function navigator() {
        return vi.fn((_to: string, event: { preventDefault: () => void }) =>
            event.preventDefault(),
        );
    }

    async function mountLinks(props: Props = {}) {
        render(<Dropdown items={linkItems} label="Job" {...(props as Partial<DropdownProps>)} />);
        await settle();
        await pointerOpen(triggerOf());
    }

    function pressOn(testid: string, init: MouseEventInit = {}) {
        const target = at(testid)!;
        const event = createEvent.click(target, { button: 0, ...init });
        fireEvent(target, event);
        return event;
    }

    // Fails if: a link row stops being a real anchor that is still a menu row.
    it('draws a link row as an anchor menu row', async () => {
        await mountLinks();
        const open = at('open');
        expect(open?.tagName).toBe('A');
        expect(open?.getAttribute('role')).toBe('menuitem');
        expect(open?.getAttribute('href')).toBe('/jobs/1042');
        expect(open?.getAttribute('data-slot')).toBe('menu-item');
    });

    // Fails if: a plain press on an in-app link is not handed over once, or leaves the panel open.
    it('hands a plain press on an in-app link to onNavigate and closes the panel', async () => {
        const onNavigate = navigator();
        const onOpenChange = vi.fn();
        await mountLinks({ onNavigate, onOpenChange });
        const event = pressOn('open');
        await settle();
        expect(onNavigate).toHaveBeenCalledTimes(1);
        expect(onNavigate.mock.calls[0]![0]).toBe('/jobs/1042');
        expect(event.defaultPrevented).toBe(true);
        expect(panel()).toBeNull();
        expect(onOpenChange).toHaveBeenLastCalledWith(false);
    });

    // Fails if: a controlled dropdown closes itself instead of asking its parent.
    it('asks a controlled parent to close after a routed press', async () => {
        const onNavigate = navigator();
        const { onOpenChange } = await mountDropdown(linkItems, { onNavigate });
        pressOn('open');
        await settle();
        expect(onNavigate).toHaveBeenCalledTimes(1);
        expect(onOpenChange).toHaveBeenLastCalledWith(false);
        expect(panel()).not.toBeNull();
    });

    // Fails if: a link row in a sub-menu is not handed over.
    it('hands over a link row in a sub-menu as well', async () => {
        const onNavigate = navigator();
        await mountLinks({ onNavigate });
        await press(byText('More'), 'ArrowRight');
        pressOn('quote');
        await settle();
        expect(onNavigate.mock.calls[0]![0]).toBe('/quotes/7');
        expect(panel()).toBeNull();
    });

    // Fails if: a modified press, or a press with no onNavigate, is taken from the browser.
    it('leaves a modified press, and every press without onNavigate, to the browser', async () => {
        const onNavigate = navigator();
        await mountLinks({ onNavigate });
        expect(pressOn('open', { metaKey: true }).defaultPrevented).toBe(false);
        expect(onNavigate).not.toHaveBeenCalled();
        cleanup();
        await mountLinks();
        expect(pressOn('open').defaultPrevented).toBe(false);
    });

    // Fails if: a download or a new-tab link is handed to onNavigate, or loses its attributes.
    it('never hands a download or a new-tab link to onNavigate', async () => {
        const onNavigate = navigator();
        await mountLinks({ onNavigate });
        expect(at('invoice')?.getAttribute('download')).toBe('invoice-1042.pdf');
        expect(at('supplier')?.getAttribute('target')).toBe('_blank');
        expect(at('supplier')?.getAttribute('rel')).toBe('noopener');
        expect(pressOn('invoice').defaultPrevented).toBe(false);
        expect(onNavigate).not.toHaveBeenCalled();
    });

    // Fails if: a link row is not routed through the application's link door, or a row the
    // door's navigate routed leaves the menu open.
    it('routes a link row through the link door and closes the panel', async () => {
        const navigate = vi.fn((_to: unknown, event: { preventDefault: () => void }) =>
            event.preventDefault(),
        );
        render(
            <barrel.LinkDoorProvider door={{ navigate }}>
                <Dropdown items={linkItems} label="Job" />
            </barrel.LinkDoorProvider>,
        );
        await settle();
        await pointerOpen(triggerOf());
        // A download is never routed: it keeps its attribute and is drawn as a plain anchor.
        expect(at('invoice')?.getAttribute('download')).toBe('invoice-1042.pdf');
        const event = pressOn('open');
        await settle();
        expect(navigate).toHaveBeenCalledTimes(1);
        expect(navigate.mock.calls[0]![0]).toBe('/jobs/1042');
        expect(event.defaultPrevented).toBe(true);
        expect(panel()).toBeNull();
    });

    // Fails if: a link row stops being drawn by the door's component, or stops being a menu row.
    it('draws a link row with the door’s component, still a menu row', async () => {
        function BenchLink({ to, ...rest }: { to: string } & Record<string, unknown>) {
            return <a {...rest} href={`/bench${to}`} data-bench-link="" />;
        }
        render(
            <barrel.LinkDoorProvider door={{ component: BenchLink, prop: 'to' }}>
                <Dropdown items={linkItems} label="Job" />
            </barrel.LinkDoorProvider>,
        );
        await settle();
        await pointerOpen(triggerOf());
        expect(at('open')?.getAttribute('href')).toBe('/bench/jobs/1042');
        expect(at('open')?.getAttribute('role')).toBe('menuitem');
        expect(at('supplier')?.hasAttribute('data-bench-link')).toBe(false);
    });

    // Fails if: a link row hands a door with `props` its target in one prop, or the mapped props
    // override the row's menu role or slot.
    it('draws a link row with the props a door’s props gives, still a menu row', async () => {
        function SpreadLink({
            to,
            from,
            ...rest
        }: { to: string; from: string } & Record<string, unknown>) {
            return <a {...rest} href={to} data-from={from} />;
        }
        render(
            <barrel.LinkDoorProvider
                door={{
                    component: SpreadLink,
                    props: (to) => ({ to, from: 'menu', role: 'link', 'data-slot': 'route' }),
                }}
            >
                <Dropdown items={linkItems} label="Job" />
            </barrel.LinkDoorProvider>,
        );
        await settle();
        await pointerOpen(triggerOf());
        expect(at('open')?.getAttribute('href')).toBe('/jobs/1042');
        expect(at('open')?.getAttribute('data-from')).toBe('menu');
        expect(at('open')?.getAttribute('role')).toBe('menuitem');
        expect(at('open')?.getAttribute('data-slot')).toBe('menu-item');
        expect(at('supplier')?.hasAttribute('data-from')).toBe(false);
    });

    // Fails if: a disabled row, or one whose address can run script, keeps an href.
    it('draws a disabled link and a refused address without an href', async () => {
        await mountLinks();
        for (const testid of ['archive', 'script']) {
            expect(at(testid)?.hasAttribute('href'), testid).toBe(false);
            expect(at(testid)?.getAttribute('aria-disabled'), testid).toBe('true');
        }
    });

    // Fails if: a link row loses the hint or the danger ink an action row draws.
    it('gives a link row the hint and the danger ink of an action row', async () => {
        await mountLinks();
        const supplier = at('supplier');
        const hint = document.getElementById(supplier?.getAttribute('aria-describedby') ?? '');
        expect(hint?.textContent?.trim()).toBe('New tab');
        expect(tokens(hint)).toEqual(split(menuItemHintClass));
        expect(at('scrap')?.classList).toContain('text-destructive');
        expect(at('open')?.classList).not.toContain('text-destructive');
    });
});

describe('DropdownItems', () => {
    it('is the recursion the dropdown uses: a heading holds a list and a sub-menu holds one', async () => {
        render(
            <MenuRoot open modal={false}>
                <MenuContent>
                    <DropdownItems
                        items={[
                            {
                                kind: 'heading',
                                label: 'Outer',
                                items: [
                                    { kind: 'sub', label: 'Inner', items: [{ kind: 'separator' }] },
                                ],
                            },
                        ]}
                    />
                </MenuContent>
            </MenuRoot>,
        );
        await settle();
        expect(body.querySelector('[role="group"] [data-slot="menu-sub-trigger"]')).not.toBeNull();
    });

    it('throws, naming the kind, for an item of a kind it does not draw', () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        const odd = [{ kind: 'mystery' }] as unknown as DropdownItem[];
        expect(() => render(<Dropdown open items={odd} />)).toThrow(/unknown kind/);
    });
});

describe('the barrel', () => {
    it('exports Dropdown and nothing private', () => {
        expect(barrel.Dropdown).toBe(Dropdown);
        expect('DropdownItems' in barrel).toBe(false);
    });
});

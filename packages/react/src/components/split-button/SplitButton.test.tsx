import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { installDomShims } from '../../test/dom';
// The package barrel, not `./SplitButton`: the node prop below has to be mounted the way a
// consumer mounts it.
import { SplitButton, type SplitButtonItem } from '../../index';
import * as family from './index';

installDomShims();

const primary: SplitButtonItem = { value: 'save', label: 'Save' };
const items: SplitButtonItem[] = [
    { value: 'show', label: 'Save and view', hint: 'Detail page' },
    { value: 'edit', label: 'Save and keep editing' },
    { value: 'new', label: 'Save and add another' },
];

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    document.body.removeAttribute('style');
});

/** The engine mounts a panel on a layout effect and moves the focus on a zero-delay timer. */
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

type Props = Partial<Parameters<typeof SplitButton>[0]>;

async function mountButton(props: Props = {}) {
    const onSelect = vi.fn();
    const result = render(
        <SplitButton
            primary={primary}
            items={items}
            testid="save"
            onSelect={onSelect}
            {...props}
        />,
    );
    await settle();
    return { ...result, onSelect };
}

const body = document.body;
const main = () => body.querySelector<HTMLButtonElement>('[data-testid="save"]');
const arrow = () => body.querySelector<HTMLButtonElement>('[data-testid="save-menu"]');
const item = (value: string) =>
    body.querySelector<HTMLElement>(`[data-testid="save-item-${value}"]`);
const panel = () => body.querySelector<HTMLElement>('[role="menu"]');

/** The engine opens on a primary-button pointer down, where the Vue family opens on the click. */
async function openMenu(): Promise<void> {
    fireEvent.pointerDown(arrow()!, { button: 0, ctrlKey: false, pointerType: 'mouse' });
    await settle();
}

async function press(target: Element | null, key: string): Promise<void> {
    if (target) fireEvent.keyDown(target, { key });
    await settle();
}

async function click(target: Element | null): Promise<void> {
    if (target) fireEvent.click(target);
    await settle();
}

describe('SplitButton', () => {
    it('emits the primary value when the main part is clicked', async () => {
        const { onSelect } = await mountButton();
        await click(main());
        expect(onSelect.mock.calls).toEqual([['save']]);
    });

    it('labels the main part with the primary label', async () => {
        await mountButton();
        expect(main()?.textContent).toBe('Save');
    });

    it('opens a menu with every item from the arrow and offers the hint beside the label', async () => {
        await mountButton();
        expect(item('show')).toBeNull();

        await openMenu();

        expect(item('show')?.textContent).toContain('Save and view');
        expect(item('show')?.textContent).toContain('Detail page');
        expect(item('edit')?.textContent).toContain('Save and keep editing');
    });

    it('draws a danger entry in the destructive tone at rest, and the others in none', async () => {
        await mountButton({
            items: [...items, { value: 'discard', label: 'Discard the quote', danger: true }],
        });
        await openMenu();
        expect(item('discard')?.classList.contains('text-destructive')).toBe(true);
        expect(item('discard')?.textContent).toBe('Discard the quote');
        expect(item('edit')?.classList.contains('text-destructive')).toBe(false);
        // The main part ignores it, as it ignores `hint`.
        cleanup();
        await mountButton({ primary: { ...primary, danger: true } });
        expect(main()?.classList.contains('text-destructive')).toBe(false);
    });

    it('does not open on a bare click, only on the press', async () => {
        await mountButton();
        await click(arrow());
        expect(panel()).toBeNull();
    });

    it('marks the arrow as a menu trigger and names it from the label contract', async () => {
        await mountButton();
        expect(arrow()?.getAttribute('aria-haspopup')).toBe('menu');
        expect(arrow()?.getAttribute('aria-label')).toBe('More actions');
        expect(arrow()?.getAttribute('aria-expanded')).toBe('false');

        await openMenu();
        expect(arrow()?.getAttribute('aria-expanded')).toBe('true');
    });

    it('takes the arrow label from menuLabel before the contract', async () => {
        await mountButton({ menuLabel: 'More save options' });
        expect(arrow()?.getAttribute('aria-label')).toBe('More save options');
    });

    it('takes the arrow label from a host that provides the contract', async () => {
        render(
            <UiLabelsProvider labels={{ moreActions: 'Weitere Aktionen' }}>
                <SplitButton primary={primary} items={items} testid="save" />
            </UiLabelsProvider>,
        );
        await settle();
        expect(arrow()?.getAttribute('aria-label')).toBe('Weitere Aktionen');
    });

    it('emits the chosen item and closes the menu', async () => {
        const { onSelect } = await mountButton();
        await openMenu();

        await click(item('edit'));

        expect(onSelect.mock.calls).toEqual([['edit']]);
        expect(item('edit')).toBeNull();
        expect(arrow()?.getAttribute('aria-expanded')).toBe('false');
    });

    it('closes on Escape without emitting', async () => {
        const { onSelect } = await mountButton();
        await openMenu();
        expect(item('show')).not.toBeNull();

        await press(item('show'), 'Escape');

        expect(item('show')).toBeNull();
        expect(onSelect).not.toHaveBeenCalled();
    });

    it('closes on an outside press without emitting', async () => {
        const { onSelect } = await mountButton();
        await openMenu();
        expect(item('show')).not.toBeNull();

        fireEvent.pointerDown(document.body, { button: 0, pointerType: 'mouse' });
        await settle();

        expect(item('show')).toBeNull();
        expect(onSelect).not.toHaveBeenCalled();
    });

    it('does not throw without an onSelect', async () => {
        render(<SplitButton primary={primary} items={items} testid="save" />);
        await settle();
        await click(main());
        await openMenu();
        await click(item('edit'));
        expect(item('edit')).toBeNull();
    });

    it('draws the same under StrictMode', async () => {
        const onSelect = vi.fn();
        render(
            <StrictMode>
                <SplitButton primary={primary} items={items} testid="save" onSelect={onSelect} />
            </StrictMode>,
        );
        await settle();
        await openMenu();
        expect(body.querySelectorAll('[role="menuitem"]')).toHaveLength(items.length);
        await click(item('new'));
        expect(onSelect.mock.calls).toEqual([['new']]);
    });
});

describe('SplitButton: with no items', () => {
    it('renders a single plain button without an arrow', async () => {
        await mountButton({ items: [] });
        expect(main()).not.toBeNull();
        expect(arrow()).toBeNull();
        expect(body.querySelector('[data-slot="split-button"]')?.children).toHaveLength(1);
    });

    it('still emits the primary value', async () => {
        const { onSelect } = await mountButton({ items: [] });
        await click(main());
        expect(onSelect.mock.calls).toEqual([['save']]);
    });

    it('has no menu to open, by the pointer or by a key, and throws nothing', async () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        await mountButton({ items: [] });
        fireEvent.pointerDown(main()!, { button: 0, ctrlKey: false, pointerType: 'mouse' });
        await press(main(), 'ArrowDown');
        await press(main(), 'Enter');
        expect(panel()).toBeNull();
        expect(error).not.toHaveBeenCalled();
        error.mockRestore();
    });

    it('rounds both corners of the main part when there is no arrow beside it', async () => {
        await mountButton({ items: [] });
        expect(main()?.classList.contains('rounded-r-none')).toBe(false);
    });

    it('goes from one plain button to a pill when the list fills in', async () => {
        const { rerender } = await mountButton({ items: [] });
        expect(arrow()).toBeNull();
        rerender(<SplitButton primary={primary} items={items} testid="save" />);
        await settle();
        expect(arrow()).not.toBeNull();
        expect(main()?.classList.contains('rounded-r-none')).toBe(true);
    });
});

describe('SplitButton: disabled', () => {
    it('disables both parts and emits nothing by the pointer', async () => {
        const { onSelect } = await mountButton({ disabled: true });
        expect(main()?.disabled).toBe(true);
        expect(arrow()?.disabled).toBe(true);

        await click(main());
        await openMenu();
        await click(arrow());

        expect(onSelect).not.toHaveBeenCalled();
        expect(panel()).toBeNull();
    });

    it('opens nothing by a key from the disabled arrow, and emits nothing', async () => {
        const { onSelect } = await mountButton({ disabled: true });
        for (const key of ['ArrowDown', 'Enter', ' ']) {
            await press(arrow(), key);
            await press(main(), key);
        }
        expect(panel()).toBeNull();
        expect(onSelect).not.toHaveBeenCalled();
    });

    // The twin of the Vue case of the same name: the press and every opening key, from the start.
    it('never opens when it is disabled from the start', async () => {
        const { onSelect } = await mountButton({ disabled: true });
        await openMenu();
        for (const key of ['Enter', ' ', 'ArrowDown']) {
            await press(arrow(), key);
        }
        expect(panel()).toBeNull();
        expect(item('show')).toBeNull();
        expect(arrow()?.getAttribute('aria-expanded')).toBe('false');
        expect(onSelect).not.toHaveBeenCalled();
    });

    it('disables a lone main part too, and emits nothing', async () => {
        const { onSelect } = await mountButton({ disabled: true, items: [] });
        expect(main()?.disabled).toBe(true);
        await click(main());
        expect(onSelect).not.toHaveBeenCalled();
    });

    it('leaves both parts enabled by default', async () => {
        await mountButton();
        expect(main()?.disabled).toBe(false);
        expect(arrow()?.disabled).toBe(false);
    });

    it('closes an open menu at once when it turns disabled, and emits nothing on the change', async () => {
        const { onSelect, rerender } = await mountButton();
        arrow()?.focus();
        await openMenu();
        expect(panel()?.getAttribute('data-state')).toBe('open');
        rerender(
            <SplitButton
                primary={primary}
                items={items}
                testid="save"
                onSelect={onSelect}
                disabled
            />,
        );
        await settle();
        expect(panel()).toBeNull();
        expect(item('show')).toBeNull();
        expect(arrow()?.getAttribute('aria-expanded')).toBe('false');
        expect(arrow()?.disabled).toBe(true);
        expect(onSelect).not.toHaveBeenCalled();
        // The engine hands focus back to the arrow, which is disabled by then and cannot take it.
        expect(document.activeElement).toBe(document.body);
    });

    it('opens again after it is enabled again, with nothing left open meanwhile', async () => {
        const { onSelect, rerender } = await mountButton();
        const render = (disabled: boolean) =>
            rerender(
                <SplitButton
                    primary={primary}
                    items={items}
                    testid="save"
                    onSelect={onSelect}
                    disabled={disabled}
                />,
            );
        await openMenu();
        render(true);
        await settle();
        render(false);
        await settle();
        expect(panel()).toBeNull();

        await openMenu();
        expect(panel()?.getAttribute('data-state')).toBe('open');
    });
});

describe('SplitButton: by keyboard', () => {
    // Nothing here presses the pointer: the arrow is focused and keys are pressed, because a menu
    // a pointer can open and a keyboard cannot is the failure this describe exists to catch.
    it('reaches every item from the arrow, and Escape returns focus to it', async () => {
        const { onSelect } = await mountButton();
        arrow()?.focus();
        expect(document.activeElement).toBe(arrow());

        await press(arrow(), 'ArrowDown');
        expect(item('show')).not.toBeNull();

        // Opened by keyboard, focus is already on the first item.
        const visited: (string | null)[] = [];
        for (const expected of items) {
            const focused = document.activeElement as HTMLElement | null;
            visited.push(focused?.getAttribute('data-testid') ?? null);
            expect(focused?.getAttribute('data-testid'), expected.value).toBe(
                `save-item-${expected.value}`,
            );
            await press(focused, 'ArrowDown');
        }
        expect(visited).toEqual(items.map((entry) => `save-item-${entry.value}`));

        await press(document.activeElement, 'Escape');

        expect(item('show')).toBeNull();
        expect(document.activeElement).toBe(arrow());
        expect(onSelect).not.toHaveBeenCalled();
    });

    it('opens from Enter and from Space as well as the arrow key', async () => {
        for (const key of ['Enter', ' ']) {
            await mountButton();
            arrow()?.focus();
            await press(arrow(), key);
            expect(item('show'), JSON.stringify(key)).not.toBeNull();
            cleanup();
            document.body.innerHTML = '';
        }
    });

    it('stops at the ends of the list rather than wrapping, and walks back with ArrowUp', async () => {
        await mountButton();
        arrow()?.focus();
        await press(arrow(), 'ArrowDown');

        // Past the last row, and stays on it. The count is rows + 1 on purpose: with three rows
        // a wrapping list ends on the second row after four presses, whereas a count that is a
        // multiple of three would land back on the last row and hide the wrap.
        for (let i = 0; i < items.length + 1; i += 1) {
            await press(document.activeElement, 'ArrowDown');
        }
        expect((document.activeElement as HTMLElement).dataset.testid).toBe('save-item-new');

        // Back to the first, and one more: stays on it.
        for (let i = 0; i < items.length + 1; i += 1) {
            await press(document.activeElement, 'ArrowUp');
        }
        expect((document.activeElement as HTMLElement).dataset.testid).toBe('save-item-show');
    });

    it('chooses the focused item with Enter and hands focus back to the arrow', async () => {
        const { onSelect } = await mountButton();
        arrow()?.focus();
        await press(arrow(), 'ArrowDown');
        await press(document.activeElement, 'ArrowDown');
        await press(document.activeElement, 'Enter');

        expect(onSelect.mock.calls).toEqual([['edit']]);
        expect(item('edit')).toBeNull();
        expect(document.activeElement).toBe(arrow());
    });

    it('chooses the focused item with Space as well', async () => {
        const { onSelect } = await mountButton();
        arrow()?.focus();
        await press(arrow(), 'ArrowDown');
        await press(document.activeElement, ' ');
        expect(onSelect.mock.calls).toEqual([['show']]);
    });

    it('keeps focus inside the open menu: Tab is held, and no item is a tab stop', async () => {
        await mountButton();
        arrow()?.focus();
        await press(arrow(), 'ArrowDown');

        const rows = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')];
        expect(rows).toHaveLength(items.length);
        // Rows are reached by the arrow keys, never by Tab. The Vue engine writes -1 on every
        // row, the focused one included; this one roves: the row that holds focus is 0 and the
        // others are -1, and Tab is held either way (below), so no row is a way in by Tab.
        expect(rows.map((row) => row.tabIndex)).toEqual([0, -1, -1]);
        expect(document.activeElement).toBe(rows[0]);

        const notPrevented = fireEvent.keyDown(document.activeElement!, { key: 'Tab' });
        expect(notPrevented).toBe(false);
    });
});

describe('SplitButton: the triggerIcon prop', () => {
    it('draws the package glyph by default', async () => {
        await mountButton();
        expect(arrow()?.querySelector('svg')).not.toBeNull();
        expect(arrow()?.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
        expect(arrow()?.querySelector('svg')?.classList.contains('size-3.5')).toBe(true);
    });

    it("passes a consumer's own icon through SplitButton itself", async () => {
        await mountButton({ triggerIcon: <b data-testid="mine">v</b> });
        expect(arrow()?.querySelector('[data-testid="mine"]')).not.toBeNull();
        expect(arrow()?.querySelector('svg')).toBeNull();
        expect(arrow()?.getAttribute('aria-label')).toBe('More actions');
    });

    it('falls back to the chevron for an icon that holds nothing', async () => {
        for (const empty of [null, false, '', '  ']) {
            await mountButton({ triggerIcon: empty });
            expect(arrow()?.querySelector('svg'), JSON.stringify(empty)).not.toBeNull();
            cleanup();
        }
    });
});

describe('SplitButton: what it draws', () => {
    it('marks its parts, so a page style or a test can find them', async () => {
        const { container } = await mountButton();
        const root = container.firstElementChild;
        expect(root?.getAttribute('data-slot')).toBe('split-button');
        expect(main()?.getAttribute('data-slot')).toBe('button');
        expect(arrow()?.getAttribute('data-slot')).toBe('split-button-trigger');
        await openMenu();
        expect(panel()?.getAttribute('data-slot')).toBe('menu-content');
        expect(item('show')?.getAttribute('data-slot')).toBe('menu-item');
    });

    it('draws the open menu on the body, outside an ancestor that clips', async () => {
        const host = document.createElement('div');
        host.className = 'overflow-hidden';
        document.body.appendChild(host);
        render(<SplitButton primary={primary} items={items} testid="save" />, {
            container: host,
        });
        await settle();
        await openMenu();

        expect(panel()).not.toBeNull();
        expect(host.contains(panel())).toBe(false);
    });

    it('joins the two parts into one pill: only the outer corners are rounded', async () => {
        await mountButton();
        expect(main()?.classList.contains('rounded-r-none')).toBe(true);
        expect(arrow()?.classList.contains('rounded-l-none')).toBe(true);
    });

    it('lets both fills reach their own border box, so the pill is one height and the divider sits on the fill', async () => {
        await mountButton();
        expect(main()?.classList.contains('bg-clip-border')).toBe(true);
        expect(arrow()?.classList.contains('bg-clip-border')).toBe(true);
    });

    it('dresses the arrow in the button look, as the Button beside it', async () => {
        await mountButton();
        for (const token of ['inline-flex', 'bg-primary', 'text-primary-foreground', 'h-8']) {
            expect(main()?.classList.contains(token), `main ${token}`).toBe(true);
            expect(arrow()?.classList.contains(token), `arrow ${token}`).toBe(true);
        }
        expect(arrow()?.getAttribute('type')).toBe('button');
    });

    it('lifts the focused part and draws the divider on the arrow', async () => {
        await mountButton();
        for (const part of [main(), arrow()]) {
            expect(part?.classList.contains('relative')).toBe(true);
            expect(part?.classList.contains('focus-visible:z-10')).toBe(true);
        }
        expect(arrow()?.classList.contains('border-l-primary-foreground/35')).toBe(true);
    });

    it('draws the focused item with an inset ring, because it sits in a clipping panel', async () => {
        await mountButton();
        await openMenu();
        const classes = item('show')!.className;
        expect(classes).toContain('data-highlighted:ring-2');
        expect(classes).toContain('data-highlighted:ring-inset');
        expect(classes).toContain('data-highlighted:ring-ring');
    });

    it('draws the hint in the quiet ink, and in the highlighted ink on a highlighted row', async () => {
        await mountButton();
        await openMenu();
        const hint = item('show')?.querySelector('span:nth-child(2)');
        const classes = [...(hint?.classList ?? [])];
        expect(classes).toContain('text-muted-foreground');
        expect(classes).toContain('group-data-highlighted/item:text-accent-foreground');
        expect(item('edit')?.querySelectorAll('span')).toHaveLength(1);
    });

    it('fades a disabled item to opacity-50', async () => {
        await mountButton();
        await openMenu();
        expect(item('show')!.className).toContain('data-disabled:opacity-50');
    });
});

describe('SplitButton: what a consumer passes', () => {
    it('puts a consumer attribute and class on the root, and wins a class conflict', async () => {
        const { container } = await mountButton({
            id: 'pill',
            className: 'from-consumer inline-block',
            'data-extra': 'x',
            'aria-label': 'Save group',
        } as Props);
        const root = container.firstElementChild!;
        expect(root.id).toBe('pill');
        expect(root.classList.contains('from-consumer')).toBe(true);
        expect(root.classList.contains('inline-block')).toBe(true);
        expect(root.classList.contains('inline-flex')).toBe(false);
        expect(root.getAttribute('data-extra')).toBe('x');
        expect(root.getAttribute('aria-label')).toBe('Save group');
        expect(main()?.hasAttribute('data-extra')).toBe(false);
    });

    it('keeps the data-slot of the root whatever the consumer says', async () => {
        const { container } = await mountButton({ 'data-slot': 'mine' } as Props);
        expect(container.firstElementChild?.getAttribute('data-slot')).toBe('split-button');
        expect(body.querySelector('[data-slot="mine"]')).toBeNull();
    });

    it('erases nothing it writes when a consumer passes a prop as undefined', async () => {
        const { container, onSelect } = await mountButton({
            className: undefined,
            id: undefined,
            'data-slot': undefined,
            disabled: undefined,
            menuLabel: undefined,
            triggerIcon: undefined,
        } as Props);
        const root = container.firstElementChild!;
        expect(root.getAttribute('data-slot')).toBe('split-button');
        expect(root.classList.contains('inline-flex')).toBe(true);
        expect(main()?.disabled).toBe(false);
        expect(arrow()?.getAttribute('aria-label')).toBe('More actions');
        expect(arrow()?.getAttribute('aria-haspopup')).toBe('menu');
        expect(arrow()?.querySelector('svg')).not.toBeNull();
        await click(main());
        expect(onSelect.mock.calls).toEqual([['save']]);
    });

    it('holds a consumer onSelect to the chosen value only, not the DOM select event', async () => {
        const { onSelect } = await mountButton();
        await openMenu();
        await click(item('new'));
        expect(onSelect.mock.calls).toEqual([['new']]);
    });
});

describe('the family barrel', () => {
    it('exports SplitButton and nothing private', () => {
        expect(Object.keys(family)).toEqual(['SplitButton']);
    });
});

describe('SplitButton: loading', () => {
    it("keeps today's split button without loading", async () => {
        // The engine's generated id differs per mount, and is the one thing that may.
        const markup = (root: HTMLElement) => root.innerHTML.replace(/id="radix-[^"]*"/g, 'id=""');
        const { container, unmount } = await mountButton();
        const html = markup(container);
        expect(main()!.hasAttribute('aria-busy')).toBe(false);
        expect(main()!.querySelector('[data-slot="spinner"]')).toBeNull();
        expect(arrow()!.hasAttribute('aria-disabled')).toBe(false);
        expect(arrow()!.classList.contains('opacity-50')).toBe(false);
        unmount();
        const off = await mountButton({ loading: false });
        expect(markup(off.container)).toBe(html);
    });

    it('busies the main part', async () => {
        await mountButton({ loading: true });
        expect(main()!.getAttribute('aria-busy')).toBe('true');
        expect(main()!.getAttribute('aria-disabled')).toBe('true');
        expect(main()!.disabled).toBe(false);
        expect(main()!.querySelector('[data-slot="spinner"]')).not.toBeNull();
        expect(main()!.textContent).toBe('Save');
    });

    it('ignores a press on the busy main part', async () => {
        const { onSelect } = await mountButton({ loading: true });
        main()!.focus();
        main()!.click();
        await press(main(), 'Enter');
        await click(main());
        expect(onSelect).not.toHaveBeenCalled();
        expect(document.activeElement).toBe(main());
    });

    it('shuts the arrow while busy', async () => {
        const { onSelect } = await mountButton({ loading: true });
        expect(arrow()!.getAttribute('aria-disabled')).toBe('true');
        expect(arrow()!.classList.contains('opacity-50')).toBe(true);
        // Faded but not natively disabled: it keeps its tab stop beside the busy main part.
        expect(arrow()!.disabled).toBe(false);

        await openMenu();
        await click(arrow());
        arrow()!.focus();
        for (const key of ['Enter', ' ', 'ArrowDown']) await press(arrow(), key);
        expect(panel()).toBeNull();
        expect(item('show')).toBeNull();
        expect(onSelect).not.toHaveBeenCalled();
    });

    it('closes an open menu when it turns busy, and opens again once it is not', async () => {
        const onSelect = vi.fn();
        const view = (loading: boolean) => (
            <SplitButton
                primary={primary}
                items={items}
                testid="save"
                onSelect={onSelect}
                loading={loading}
            />
        );
        const { rerender } = render(view(false));
        await settle();
        await openMenu();
        expect(panel()).not.toBeNull();
        rerender(view(true));
        await settle();
        expect(panel()).toBeNull();
        rerender(view(false));
        await settle();
        await openMenu();
        expect(panel()).not.toBeNull();
        expect(onSelect).not.toHaveBeenCalled();
    });
});

describe('SplitButton: disabled with a reason', () => {
    const REASON = 'The job is closed.';

    // Fails if: the prop, absent or empty, changes the markup.
    it('draws what it drew without a reason, and an empty string is no reason', async () => {
        // The engine's ids come from one counter that every render moves on.
        const html = async (props: Props) =>
            (await mountButton(props)).container.innerHTML.replace(/radix-_r_\w+_/g, 'radix-id');
        const plain = await html({});
        cleanup();
        expect(await html({ disabledReason: undefined })).toBe(plain);
        cleanup();
        expect(await html({ disabledReason: '' })).toBe(plain);
    });

    // Fails if: either part is natively disabled, unfaded, faded whole or not described.
    it('disables both parts with the reason, focusable and described by it', async () => {
        await mountButton({ disabledReason: REASON, disabled: true });
        for (const el of [main()!, arrow()!]) {
            expect(el.getAttribute('aria-disabled')).toBe('true');
            expect(el.hasAttribute('data-disabled-reason')).toBe(true);
            expect(el.disabled).toBe(false);
            expect(el.classList.contains('opacity-50')).toBe(false);
            expect(el.classList.contains('bg-primary/50')).toBe(true);
            expect(el.classList.contains('cursor-not-allowed')).toBe(true);
            const ids = el.getAttribute('aria-describedby')!.split(' ');
            expect(document.getElementById(ids[ids.length - 1]!)?.textContent).toBe(REASON);
            act(() => el.focus());
            expect(document.activeElement).toBe(el);
        }
    });

    // Fails if: the arrow's copy of the reason is page text a screen reader reads in browse mode.
    it("hides the arrow's copy of the reason rather than drawing it visually hidden", async () => {
        await mountButton({ disabledReason: REASON });
        const ids = arrow()!.getAttribute('aria-describedby')!.split(' ');
        const note = document.getElementById(ids[ids.length - 1]!)!;
        expect(note.getAttribute('data-slot')).toBe('split-button-reason');
        expect(note.hidden).toBe(true);
        expect(note.classList.contains('sr-only')).toBe(false);
    });

    // Fails if: a press on the main part emits, or the arrow opens its menu.
    it('refuses both parts: the main part emits nothing and the menu does not open', async () => {
        const { onSelect } = await mountButton({ disabledReason: REASON, loading: true });
        expect(main()!.hasAttribute('aria-busy')).toBe(false);
        await click(main());
        await press(main(), 'Enter');
        await openMenu();
        await click(arrow());
        act(() => arrow()!.focus());
        for (const key of ['Enter', ' ', 'ArrowDown']) await press(arrow(), key);
        expect(panel()).toBeNull();
        expect(item('show')).toBeNull();
        expect(onSelect).not.toHaveBeenCalled();
    });

    // Fails if: a menu open when the reason arrives stays open.
    it('closes an open menu when a reason arrives', async () => {
        const view = (disabledReason?: string) => (
            <SplitButton
                primary={primary}
                items={items}
                testid="save"
                disabledReason={disabledReason}
            />
        );
        const { rerender } = render(view());
        await settle();
        await openMenu();
        expect(item('show')).not.toBeNull();
        rerender(view(REASON));
        await settle();
        expect(item('show')).toBeNull();
    });

    // Fails if: a reason arriving or leaving mounts either part again.
    it('keeps both parts mounted and focused while a reason arrives and leaves', async () => {
        const { rerender } = await mountButton();
        const at = (disabledReason?: string) => (
            <SplitButton
                primary={primary}
                items={items}
                testid="save"
                onSelect={() => {}}
                disabledReason={disabledReason}
            />
        );
        const mainPart = main()!;
        const arrowPart = arrow()!;
        for (const part of [mainPart, arrowPart]) {
            act(() => part.focus());
            for (const next of [REASON, undefined]) {
                rerender(at(next));
                await settle();
                expect(main()).toBe(mainPart);
                expect(arrow()).toBe(arrowPart);
                expect(document.activeElement).toBe(part);
            }
        }
    });
});

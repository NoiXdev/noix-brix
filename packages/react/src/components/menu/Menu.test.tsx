import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { useState } from 'react';
import type { ComponentProps, ReactNode } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { DropdownMenu as MenuPrimitive } from 'radix-ui';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as barrel from '../../index';
import { installDomShims } from '../../test/dom';
import { MenuCheckboxItem } from './MenuCheckboxItem';
import { MenuContent } from './MenuContent';
import { MenuGroup } from './MenuGroup';
import { MenuItem } from './MenuItem';
import { MenuLabel } from './MenuLabel';
import { MenuRadioGroup } from './MenuRadioGroup';
import { MenuRadioItem } from './MenuRadioItem';
import { MenuRoot } from './MenuRoot';
import { MenuSeparator } from './MenuSeparator';
import { MenuSub } from './MenuSub';
import { MenuSubContent } from './MenuSubContent';
import { MenuSubTrigger } from './MenuSubTrigger';
import { MenuTrigger } from './MenuTrigger';
import { menuItemHintClass, menuLabelClass } from './menuClasses';
import { menuTriggerOf } from './menuReturn';

// The menu parts are a family: a consumer composes them from the package barrel, and so do the
// families that draw a menu. These suites mount them the way either does, inside the family's
// own root and trigger (never the library's), with the menu open.

installDomShims();

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    document.body.removeAttribute('style');
});

/**
 * The engine mounts a panel on a layout effect, moves the focus on a zero-delay timer, attaches
 * its outside-press listener on another, and hands the focus back once a panel is gone. Twenty
 * milliseconds covers all of it.
 */
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

/** A real wait: the sub-menu's open delay and its grace are `window.setTimeout` in the engine. */
const wait = (ms: number) => act(() => new Promise<void>((resolve) => setTimeout(resolve, ms)));

const at = (id: string) => document.body.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const panel = () => document.body.querySelector<HTMLElement>('[data-slot="menu-content"]');
const row = () => at('row');
const tokens = (el: Element | null): string[] => (el?.className ?? '').split(/\s+/).filter(Boolean);

async function press(element: Element | null, key: string): Promise<void> {
    if (element) fireEvent.keyDown(element, { key });
    await settle();
}

/**
 * The engine opens a dropdown on a primary-button POINTER DOWN with no ctrl key, and on Enter,
 * Space and ArrowDown; never on the click that follows a press. Where the Vue family opens on
 * the click, this is the press that a click starts with.
 */
async function pressTrigger(trigger: Element | null, init: Partial<PointerEventInit> = {}) {
    if (trigger) {
        fireEvent.pointerDown(trigger, {
            button: 0,
            ctrlKey: false,
            pointerType: 'mouse',
            ...init,
        });
    }
    await settle();
}

/** A mouse moving over `element` at the given point. */
function pointerMove(element: Element | null, x = 0, y = 0): void {
    if (element) fireEvent.pointerMove(element, { pointerType: 'mouse', clientX: x, clientY: y });
}

/**
 * The pointer leaving `from` for `to`. React derives its leave handler from `pointerout`, never
 * from a native `pointerleave`, so the out event with its destination is what reaches it.
 */
function pointerLeave(from: Element | null, to: Element | null, x: number, y: number): void {
    if (from) {
        fireEvent.pointerOut(from, {
            pointerType: 'mouse',
            clientX: x,
            clientY: y,
            relatedTarget: to,
        });
    }
}

interface HostOptions {
    content?: Record<string, unknown>;
    item?: Record<string, unknown>;
    onSelect?: (event: Event) => void;
    modal?: boolean;
}

async function mountMenu(options: HostOptions = {}) {
    const result = render(
        <MenuRoot defaultOpen modal={options.modal ?? false}>
            <MenuTrigger>open</MenuTrigger>
            <MenuContent {...options.content}>
                <MenuItem data-testid="row" onSelect={options.onSelect} {...options.item}>
                    <span>Label</span>
                    <span className={menuItemHintClass} data-testid="hint">
                        Hint
                    </span>
                </MenuItem>
            </MenuContent>
        </MenuRoot>,
    );
    await settle();
    return result;
}

describe('MenuContent', () => {
    it('is drawn on the body, as a menu, and marks itself', async () => {
        const { container } = await mountMenu();
        expect(panel()).not.toBeNull();
        expect(panel()?.getAttribute('role')).toBe('menu');
        expect(container.contains(panel())).toBe(false);
        expect(panel()?.parentElement?.parentElement).toBe(document.body);
    });

    // The four-pixel offset is deliberately not asserted: the engine applies it as a popper
    // transform that floating-ui reports as zeros under jsdom, so no assertion here could tell
    // 4 from 0. It is the `sideOffset` default in `MenuContent.tsx`.
    it('opens below its trigger and aligned to the end of it', async () => {
        await mountMenu();
        expect(panel()?.getAttribute('data-align')).toBe('end');
        expect(panel()?.getAttribute('data-side')).toBe('bottom');
    });

    it('lets a consumer pick the alignment', async () => {
        await mountMenu({ content: { align: 'start' } });
        expect(panel()?.getAttribute('data-align')).toBe('start');
    });

    it('keeps the end alignment when a consumer passes the alignment as undefined', async () => {
        await mountMenu({ content: { align: undefined } });
        expect(panel()?.getAttribute('data-align')).toBe('end');
    });

    it('is 16rem wide at least by default, and a consumer class replaces that floor', async () => {
        await mountMenu();
        expect(tokens(panel())).toContain('min-w-64');
        cleanup();

        await mountMenu({ content: { className: 'min-w-24' } });
        expect(tokens(panel())).toContain('min-w-24');
        expect(tokens(panel())).not.toContain('min-w-64');
    });

    it('sits on the popover role, never on the page', async () => {
        await mountMenu();
        const classes = tokens(panel());
        expect(classes).toContain('bg-popover');
        expect(classes).toContain('text-popover-foreground');
        expect(classes).not.toContain('bg-background');
    });

    it('sits on the content layer', async () => {
        await mountMenu();
        expect(tokens(panel())).toContain('z-50');
    });

    // `overflow-y-auto` on its own is not a scrolling panel: with no cap the panel grows to its
    // content and runs off the window. The class names the Vue engine's variable, so the panel
    // aliases it onto the one this engine declares on the same element (ADR 0023); the inline
    // style is read rather than the class string alone, and the engine's own declaration is
    // read beside it, so the alias is known to point at a name that exists there.
    it('is capped at the height the engine leaves it, with scrolling inside the cap', async () => {
        await mountMenu();
        const classes = tokens(panel());
        expect(classes).toContain('max-h-(--reka-dropdown-menu-content-available-height)');
        expect(classes).toContain('overflow-y-auto');
        expect(
            panel()?.style.getPropertyValue('--reka-dropdown-menu-content-available-height'),
        ).toBe('var(--radix-dropdown-menu-content-available-height)');
        expect(
            panel()?.style.getPropertyValue('--radix-dropdown-menu-content-available-height'),
        ).toBe('var(--radix-popper-available-height)');
    });

    it('merges a consumer style over the alias instead of replacing it', async () => {
        await mountMenu({ content: { style: { color: 'red' } } });
        expect(panel()?.style.color).toBe('red');
        expect(
            panel()?.style.getPropertyValue('--reka-dropdown-menu-content-available-height'),
        ).toBe('var(--radix-dropdown-menu-content-available-height)');
    });
});

describe('MenuItem', () => {
    it('marks itself and is a menu item', async () => {
        await mountMenu();
        expect(row()?.getAttribute('data-slot')).toBe('menu-item');
        expect(row()?.getAttribute('role')).toBe('menuitem');
    });

    it('is not a tab stop', async () => {
        await mountMenu();
        expect(row()?.tabIndex).toBe(-1);
    });

    it('draws the focused row with an inset ring on a wash, never an outset one', async () => {
        await mountMenu();
        const classes = tokens(row());
        for (const expected of [
            'data-highlighted:bg-accent',
            'data-highlighted:text-accent-foreground',
            'data-highlighted:ring-2',
            'data-highlighted:ring-inset',
            'data-highlighted:ring-ring',
        ]) {
            expect(classes, expected).toContain(expected);
        }
        expect(classes.filter((c) => c.includes('ring-offset'))).toEqual([]);
    });

    // The library marks the row it focuses; a mouse over a row focuses it. This is the attribute
    // every class above reads, so it is read off the row rather than assumed.
    it('is highlighted under the pointer, and the row it leaves is not', async () => {
        render(
            <MenuRoot defaultOpen modal={false}>
                <MenuTrigger>open</MenuTrigger>
                <MenuContent>
                    <MenuItem data-testid="one">One</MenuItem>
                    <MenuItem data-testid="two">Two</MenuItem>
                </MenuContent>
            </MenuRoot>,
        );
        await settle();
        pointerMove(at('one'), 10, 10);
        await settle();
        expect(at('one')?.hasAttribute('data-highlighted')).toBe(true);
        expect(document.activeElement).toBe(at('one'));
        pointerMove(at('two'), 12, 30);
        await settle();
        expect(at('two')?.hasAttribute('data-highlighted')).toBe(true);
        expect(at('one')?.hasAttribute('data-highlighted')).toBe(false);
    });

    // The row's quiet text is `--muted-foreground`, which on the highlight wash is 4.34 in
    // kingfisher light, under the 4.5 an 11px hint needs.
    it('switches the hint to the highlighted ink while its row is highlighted', async () => {
        await mountMenu();
        expect(tokens(row())).toContain('group/item');
        const classes = tokens(at('hint'));
        expect(classes).toContain('text-muted-foreground');
        expect(classes).toContain('group-data-highlighted/item:text-accent-foreground');
    });

    it('lays a label and a hint apart by default, and a consumer class can undo that', async () => {
        await mountMenu();
        expect(tokens(row())).toContain('justify-between');
        expect(tokens(row())).toContain('whitespace-nowrap');
        cleanup();

        await mountMenu({ item: { className: 'justify-start whitespace-normal' } });
        expect(tokens(row())).not.toContain('justify-between');
        expect(tokens(row())).toContain('justify-start');
        expect(tokens(row())).not.toContain('whitespace-nowrap');
    });

    it('reports onSelect when chosen, and the menu closes', async () => {
        let chosen = 0;
        await mountMenu({ onSelect: () => (chosen += 1) });
        fireEvent.click(row()!);
        await settle();
        expect(chosen).toBe(1);
        expect(panel()).toBeNull();
    });

    it('keeps the menu open when the select is prevented', async () => {
        let chosen = 0;
        await mountMenu({
            onSelect: (event) => {
                chosen += 1;
                event.preventDefault();
            },
        });
        fireEvent.click(row()!);
        await settle();
        expect(chosen).toBe(1);
        expect(panel()).not.toBeNull();
    });

    it('chooses with Enter and with Space on a focused row', async () => {
        for (const key of ['Enter', ' ']) {
            let chosen = 0;
            await mountMenu({ onSelect: () => (chosen += 1) });
            row()?.focus();
            await press(row(), key);
            expect(chosen, key).toBe(1);
            expect(panel(), key).toBeNull();
            cleanup();
        }
    });

    it('a disabled row is marked disabled, is faded, and chooses nothing', async () => {
        let chosen = 0;
        await mountMenu({ item: { disabled: true }, onSelect: () => (chosen += 1) });
        expect(row()?.hasAttribute('data-disabled')).toBe(true);
        expect(row()?.getAttribute('aria-disabled')).toBe('true');
        expect(tokens(row())).toContain('data-disabled:opacity-50');
        expect(tokens(row())).toContain('data-disabled:pointer-events-none');
        fireEvent.click(row()!);
        await settle();
        expect(chosen).toBe(0);
        expect(panel()).not.toBeNull();
    });
});

describe('the keyboard inside a panel', () => {
    async function mountRows(): Promise<void> {
        render(
            <MenuRoot modal={false}>
                <MenuTrigger data-testid="trigger">open</MenuTrigger>
                <MenuContent>
                    <MenuItem data-testid="rename">Rename</MenuItem>
                    <MenuItem data-testid="duplicate">Duplicate</MenuItem>
                    <MenuItem data-testid="off" disabled>
                        Disabled
                    </MenuItem>
                    <MenuItem data-testid="archive">Archive</MenuItem>
                </MenuContent>
            </MenuRoot>,
        );
        await settle();
    }

    // ADR 0023: a menu opened by a key highlights its first row, which is where the arrows go on.
    it('lands on the first row when opened by a key', async () => {
        await mountRows();
        at('trigger')?.focus();
        await press(at('trigger'), 'Enter');
        expect(document.activeElement).toBe(at('rename'));
        expect(at('rename')?.hasAttribute('data-highlighted')).toBe(true);
    });

    it('moves with the arrows, steps over a disabled row and stops at the ends', async () => {
        await mountRows();
        at('trigger')?.focus();
        await press(at('trigger'), 'ArrowDown');
        expect(document.activeElement).toBe(at('rename'));
        await press(document.activeElement, 'ArrowUp');
        expect(document.activeElement).toBe(at('rename'));
        await press(document.activeElement, 'ArrowDown');
        expect(document.activeElement).toBe(at('duplicate'));
        await press(document.activeElement, 'ArrowDown');
        expect(document.activeElement).toBe(at('archive'));
        await press(document.activeElement, 'ArrowDown');
        expect(document.activeElement).toBe(at('archive'));
    });

    it('jumps to the ends with Home and End', async () => {
        await mountRows();
        at('trigger')?.focus();
        await press(at('trigger'), 'Enter');
        await press(document.activeElement, 'End');
        expect(document.activeElement).toBe(at('archive'));
        await press(document.activeElement, 'Home');
        expect(document.activeElement).toBe(at('rename'));
    });

    it('jumps to a row by its first letter', async () => {
        await mountRows();
        at('trigger')?.focus();
        await press(at('trigger'), 'Enter');
        await press(document.activeElement, 'a');
        expect(document.activeElement).toBe(at('archive'));
        // A disabled row is not a match, so the letter only it starts with goes nowhere.
        await wait(1100);
        await press(document.activeElement, 'd');
        expect(document.activeElement).toBe(at('duplicate'));
    });

    it('closes on Escape and hands the focus back to the trigger', async () => {
        await mountRows();
        at('trigger')?.focus();
        await press(at('trigger'), 'Enter');
        expect(panel()).not.toBeNull();
        await press(document.activeElement, 'Escape');
        expect(panel()).toBeNull();
        expect(document.activeElement).toBe(at('trigger'));
    });

    it('hands the focus back to the trigger after a row is chosen', async () => {
        await mountRows();
        at('trigger')?.focus();
        await press(at('trigger'), 'Enter');
        await press(document.activeElement, 'Enter');
        expect(panel()).toBeNull();
        expect(document.activeElement).toBe(at('trigger'));
    });
});

describe('MenuRadioItem', () => {
    function Radios({
        children,
        indicatorIcon,
        initial = '25',
    }: {
        children?: (value: string) => ReactNode | ((state: { checked: boolean }) => ReactNode);
        indicatorIcon?: ReactNode;
        initial?: string;
    }) {
        const [chosen, setChosen] = useState(initial);
        return (
            <MenuRoot defaultOpen modal={false}>
                <MenuTrigger>open</MenuTrigger>
                <MenuContent>
                    <MenuRadioGroup value={chosen} onValueChange={setChosen}>
                        {['10', '25', '50'].map((value) => (
                            <MenuRadioItem
                                key={value}
                                value={value}
                                data-testid={`size-${value}`}
                                indicatorIcon={indicatorIcon}
                            >
                                {children ? children(value) : value}
                            </MenuRadioItem>
                        ))}
                    </MenuRadioGroup>
                </MenuContent>
                <output data-testid="chosen">{chosen}</output>
            </MenuRoot>
        );
    }

    async function mountRadios(props: Parameters<typeof Radios>[0] = {}) {
        const result = render(<Radios {...props} />);
        await settle();
        return result;
    }
    const radio = (value: string) => at(`size-${value}`);

    it('is a radio item that reports its state, and draws a tick on the chosen one only', async () => {
        await mountRadios();
        expect(radio('25')?.getAttribute('role')).toBe('menuitemradio');
        expect(radio('25')?.getAttribute('data-slot')).toBe('menu-radio-item');
        expect(radio('25')?.getAttribute('aria-checked')).toBe('true');
        expect(radio('10')?.getAttribute('aria-checked')).toBe('false');
        expect(radio('25')?.querySelector('svg')).not.toBeNull();
        expect(radio('10')?.querySelector('svg')).toBeNull();
    });

    it('is not a panel-wide row: it does not inherit the hint layout', async () => {
        await mountRadios();
        expect(tokens(radio('10'))).not.toContain('justify-between');
        expect(tokens(radio('10'))).toContain('pr-8');
    });

    it('chooses on click and moves the tick, and the menu closes', async () => {
        await mountRadios();
        fireEvent.click(radio('50')!);
        await settle();
        expect(at('chosen')?.textContent).toBe('50');
        expect(panel()).toBeNull();
    });

    it("draws a consumer's own tick through `indicatorIcon`", async () => {
        await mountRadios({ indicatorIcon: <b data-testid="mine">x</b> });
        expect(radio('25')?.querySelector('[data-testid="mine"]')).not.toBeNull();
        expect(radio('25')?.querySelector('svg')).toBeNull();
    });

    // The Vue row hands its default slot `{ checked }`; here that is a function child.
    it('hands a function child whether it is the chosen one', async () => {
        await mountRadios({
            children: () => (state) => (
                <span data-testid="scope-line">{String(state.checked)}</span>
            ),
        });
        const scope = (value: string) =>
            radio(value)?.querySelector('[data-testid="scope-line"]')?.textContent;
        expect(scope('25')).toBe('true');
        expect(scope('10')).toBe('false');
    });

    it('keeps its own value when the group is given none', async () => {
        render(
            <MenuRoot defaultOpen modal={false}>
                <MenuTrigger>open</MenuTrigger>
                <MenuContent>
                    <MenuRadioGroup defaultValue="b">
                        <MenuRadioItem value="a" data-testid="a">
                            A
                        </MenuRadioItem>
                        <MenuRadioItem value="b" data-testid="b">
                            B
                        </MenuRadioItem>
                    </MenuRadioGroup>
                </MenuContent>
            </MenuRoot>,
        );
        await settle();
        expect(at('b')?.getAttribute('aria-checked')).toBe('true');
        expect(at('a')?.getAttribute('aria-checked')).toBe('false');
    });
});

describe('MenuRadioGroup, a value the caller clears', () => {
    // A group that has once been given a defined value stays the caller's: a later `undefined`
    // checks nothing, never a return to the state it kept of its own.
    function Clearable({ defaultValue, given = true }: { defaultValue?: string; given?: boolean }) {
        const [chosen, setChosen] = useState<string>();
        return (
            <>
                <MenuRoot open modal={false}>
                    <MenuTrigger>open</MenuTrigger>
                    <MenuContent>
                        <MenuRadioGroup
                            value={given ? chosen : undefined}
                            defaultValue={defaultValue}
                            onValueChange={setChosen}
                        >
                            {['10', '25', '50'].map((value) => (
                                <MenuRadioItem
                                    key={value}
                                    value={value}
                                    data-testid={`size-${value}`}
                                >
                                    {value}
                                </MenuRadioItem>
                            ))}
                        </MenuRadioGroup>
                    </MenuContent>
                </MenuRoot>
                <button type="button" data-testid="set-25" onClick={() => setChosen('25')}>
                    25
                </button>
                <button type="button" data-testid="clear" onClick={() => setChosen(undefined)}>
                    clear
                </button>
            </>
        );
    }
    const checked = () =>
        ['10', '25', '50'].filter((v) => at(`size-${v}`)?.getAttribute('aria-checked') === 'true');
    const click = async (id: string) => {
        fireEvent.click(at(id)!);
        await settle();
    };

    it('checks nothing once a chosen value is cleared', async () => {
        render(<Clearable />);
        await settle();
        await click('size-50');
        expect(checked()).toEqual(['50']);

        await click('clear');
        expect(checked()).toEqual([]);
    });

    it('follows a value that arrives after a first render without one, and its clearing', async () => {
        render(<Clearable defaultValue="10" />);
        await settle();
        expect(checked()).toEqual(['10']);

        await click('set-25');
        expect(checked()).toEqual(['25']);

        await click('clear');
        expect(checked()).toEqual([]);
    });

    it('keeps its own value while it has never been given one', async () => {
        render(<Clearable defaultValue="10" given={false} />);
        await settle();
        expect(checked()).toEqual(['10']);

        await click('size-50');
        expect(checked()).toEqual(['50']);
    });
});

describe('MenuSeparator', () => {
    async function mountSeparated(separator: Record<string, unknown> = {}) {
        render(
            <MenuRoot defaultOpen modal={false}>
                <MenuTrigger>open</MenuTrigger>
                <MenuContent>
                    <MenuItem data-testid="before">Before</MenuItem>
                    <MenuSeparator data-testid="line" {...separator} />
                    <MenuItem data-testid="after">After</MenuItem>
                </MenuContent>
            </MenuRoot>,
        );
        await settle();
    }
    const line = () => at('line');

    it('is a separator between two rows and not a row itself', async () => {
        await mountSeparated();
        expect(line()?.getAttribute('data-slot')).toBe('menu-separator');
        expect(line()?.getAttribute('role')).toBe('separator');
        expect(line()?.previousElementSibling?.textContent).toBe('Before');
        expect(line()?.nextElementSibling?.textContent).toBe('After');
        expect(document.body.querySelectorAll('[role="menuitem"]')).toHaveLength(2);
    });

    it('is the border colour, a hairline that runs to the panel edge', async () => {
        await mountSeparated();
        for (const expected of ['bg-border', 'h-px', '-mx-1']) {
            expect(tokens(line()), expected).toContain(expected);
        }
    });

    it('takes a consumer class over its spacing', async () => {
        await mountSeparated({ className: 'my-3' });
        expect(tokens(line())).toContain('my-3');
        expect(tokens(line())).not.toContain('my-1');
    });

    it('is skipped by the arrow keys', async () => {
        await mountSeparated();
        at('before')?.focus();
        await press(at('before'), 'ArrowDown');
        expect(document.activeElement).toBe(at('after'));
    });
});

describe('MenuRoot and MenuTrigger', () => {
    it('opens on the trigger, which is the consumer button with asChild, and names the panel', async () => {
        render(
            <MenuRoot modal={false}>
                <MenuTrigger asChild>
                    <button type="button" data-testid="mine">
                        open
                    </button>
                </MenuTrigger>
                <MenuContent>
                    <MenuItem>Row</MenuItem>
                </MenuContent>
            </MenuRoot>,
        );
        const trigger = at('mine');
        // asChild: the trigger is the consumer's own button, not a second one around it.
        expect(document.body.querySelectorAll('button')).toHaveLength(1);
        expect(trigger?.getAttribute('aria-haspopup')).toBe('menu');
        expect(trigger?.getAttribute('aria-expanded')).toBe('false');
        expect(trigger?.getAttribute('data-state')).toBe('closed');
        expect(panel()).toBeNull();

        await press(trigger, 'Enter');
        expect(panel()).not.toBeNull();
        expect(trigger?.getAttribute('aria-expanded')).toBe('true');
        expect(trigger?.getAttribute('data-state')).toBe('open');
        expect(trigger?.getAttribute('aria-controls')).toBe(panel()?.id);
        expect(panel()?.getAttribute('aria-labelledby')).toBe(trigger?.id);
    });

    it('opens on Space and on ArrowDown as well as on Enter', async () => {
        for (const key of [' ', 'ArrowDown']) {
            render(
                <MenuRoot modal={false}>
                    <MenuTrigger data-testid="trigger">open</MenuTrigger>
                    <MenuContent>
                        <MenuItem>Row</MenuItem>
                    </MenuContent>
                </MenuRoot>,
            );
            await press(at('trigger'), key);
            expect(panel(), key).not.toBeNull();
            cleanup();
        }
    });

    // The engine opens on the PRESS of a primary button with no ctrl key, not on the click. A
    // ctrl press is a right click on a Mac, and opens nothing.
    it('opens by pointer on a primary press, and a ctrl press or another button does not', async () => {
        render(
            <MenuRoot modal={false}>
                <MenuTrigger data-testid="trigger">open</MenuTrigger>
                <MenuContent>
                    <MenuItem>Row</MenuItem>
                </MenuContent>
            </MenuRoot>,
        );
        await pressTrigger(at('trigger'), { ctrlKey: true });
        expect(panel()).toBeNull();
        await pressTrigger(at('trigger'), { button: 2 });
        expect(panel()).toBeNull();
        fireEvent.click(at('trigger')!);
        await settle();
        expect(panel()).toBeNull();
        await pressTrigger(at('trigger'));
        expect(panel()).not.toBeNull();
        // A second press on the trigger closes it again.
        await pressTrigger(at('trigger'));
        expect(panel()).toBeNull();
    });

    it('opens nothing while disabled', async () => {
        render(
            <MenuRoot modal={false}>
                <MenuTrigger data-testid="trigger" disabled>
                    open
                </MenuTrigger>
                <MenuContent>
                    <MenuItem>Row</MenuItem>
                </MenuContent>
            </MenuRoot>,
        );
        expect(at('trigger')?.hasAttribute('data-disabled')).toBe(true);
        await pressTrigger(at('trigger'));
        await press(at('trigger'), 'Enter');
        expect(panel()).toBeNull();
    });

    it('reports its open state and can be driven from outside', async () => {
        const seen: boolean[] = [];
        function Host() {
            const [open, setOpen] = useState(false);
            return (
                <>
                    <MenuRoot
                        modal={false}
                        open={open}
                        onOpenChange={(next) => {
                            seen.push(next);
                            setOpen(next);
                        }}
                    >
                        <MenuTrigger>open</MenuTrigger>
                        <MenuContent>
                            <MenuItem>Row</MenuItem>
                        </MenuContent>
                    </MenuRoot>
                    <button type="button" data-testid="outside" onClick={() => setOpen(true)}>
                        drive
                    </button>
                </>
            );
        }
        render(<Host />);
        expect(panel()).toBeNull();
        fireEvent.click(at('outside')!);
        await settle();
        expect(panel()).not.toBeNull();
        fireEvent.click(document.body.querySelector('[role="menuitem"]')!);
        await settle();
        expect(seen).toEqual([false]);
        expect(panel()).toBeNull();
    });

    it('keeps its own open state when none is given, from defaultOpen', async () => {
        render(
            <MenuRoot defaultOpen modal={false}>
                <MenuTrigger data-testid="trigger">open</MenuTrigger>
                <MenuContent>
                    <MenuItem>Row</MenuItem>
                </MenuContent>
            </MenuRoot>,
        );
        await settle();
        expect(panel()).not.toBeNull();
        await press(panel(), 'Escape');
        expect(panel()).toBeNull();
    });

    // The Vue root hands its default slot `{ open }`; here that is a function child.
    it('hands a function child its open state', async () => {
        render(
            <MenuRoot modal={false}>
                {({ open }) => (
                    <>
                        <MenuTrigger data-testid="state">
                            {open ? 'is open' : 'is closed'}
                        </MenuTrigger>
                        <MenuContent>
                            <MenuItem>Row</MenuItem>
                        </MenuContent>
                    </>
                )}
            </MenuRoot>,
        );
        expect(at('state')?.textContent).toBe('is closed');
        await press(at('state'), 'Enter');
        expect(at('state')?.textContent).toBe('is open');
    });

    // The Vue root passes `modal` through, and the engine's default, there and here, is `true`:
    // the page behind an open menu takes no pointer and is hidden from assistive technology.
    it('makes the page behind it inert by default, and not with modal false', async () => {
        render(
            <>
                <MenuRoot>
                    <MenuTrigger data-testid="trigger">open</MenuTrigger>
                    <MenuContent>
                        <MenuItem>Row</MenuItem>
                    </MenuContent>
                </MenuRoot>
                <p data-testid="page">page</p>
            </>,
        );
        await press(at('trigger'), 'Enter');
        expect(document.body.style.pointerEvents).toBe('none');
        expect(at('page')?.closest('[aria-hidden="true"]')).not.toBeNull();
        await press(document.activeElement, 'Escape');
        expect(document.body.style.pointerEvents).toBe('');
        cleanup();

        render(
            <>
                <MenuRoot modal={false}>
                    <MenuTrigger data-testid="trigger">open</MenuTrigger>
                    <MenuContent>
                        <MenuItem>Row</MenuItem>
                    </MenuContent>
                </MenuRoot>
                <p data-testid="page">page</p>
            </>,
        );
        await press(at('trigger'), 'Enter');
        expect(document.body.style.pointerEvents).toBe('');
        expect(at('page')?.closest('[aria-hidden="true"]')).toBeNull();
    });

    // The engine dismisses a menu on the POINTER DOWN outside it, as the Vue engine does (unlike
    // its dialog and popover, which wait for the click). Its listener is attached on a zero-delay
    // timer after the panel mounts, which `settle` covers; the press itself is what closes it,
    // before any click.
    it('closes on a press outside, on the pointer down', async () => {
        render(
            <>
                <MenuRoot modal={false}>
                    <MenuTrigger data-testid="trigger">open</MenuTrigger>
                    <MenuContent>
                        <MenuItem>Row</MenuItem>
                    </MenuContent>
                </MenuRoot>
                <p data-testid="page">page</p>
            </>,
        );
        await press(at('trigger'), 'Enter');
        expect(panel()).not.toBeNull();
        fireEvent.pointerDown(at('page')!, { button: 0, pointerType: 'mouse' });
        await settle();
        expect(panel()).toBeNull();
    });

    it('lets the trigger carry a consumer id, and the panel stays named by it', async () => {
        render(
            <MenuRoot modal={false}>
                <MenuTrigger asChild>
                    <button type="button" id="actions-button" data-testid="mine">
                        open
                    </button>
                </MenuTrigger>
                <MenuContent>
                    <MenuItem>Row</MenuItem>
                </MenuContent>
            </MenuRoot>,
        );
        await press(at('mine'), 'Enter');
        expect(at('mine')?.id).toBe('actions-button');
        expect(panel()?.getAttribute('aria-labelledby')).toBe('actions-button');
        cleanup();

        render(
            <MenuRoot modal={false}>
                <MenuTrigger id="plain-button" data-testid="mine">
                    open
                </MenuTrigger>
                <MenuContent>
                    <MenuItem>Row</MenuItem>
                </MenuContent>
            </MenuRoot>,
        );
        await press(at('mine'), 'Enter');
        expect(panel()?.getAttribute('aria-labelledby')).toBe('plain-button');
    });

    // With asChild the engine merges the child's props over its own, so the child's word would
    // win; the trigger takes these off the child first, and it always says what the menu does.
    it('does not let a consumer overwrite what the trigger reports', async () => {
        render(
            <MenuRoot modal={false}>
                <MenuTrigger asChild>
                    <button
                        type="submit"
                        data-testid="mine"
                        aria-haspopup="dialog"
                        aria-expanded="true"
                        aria-controls="elsewhere"
                        data-state="open"
                        data-disabled="yes"
                    >
                        open
                    </button>
                </MenuTrigger>
                <MenuContent>
                    <MenuItem>Row</MenuItem>
                </MenuContent>
            </MenuRoot>,
        );
        const trigger = at('mine');
        expect(trigger?.getAttribute('aria-haspopup')).toBe('menu');
        expect(trigger?.getAttribute('aria-expanded')).toBe('false');
        expect(trigger?.hasAttribute('aria-controls')).toBe(false);
        expect(trigger?.getAttribute('data-state')).toBe('closed');
        expect(trigger?.hasAttribute('data-disabled')).toBe(false);
        // A trigger inside a form must not submit it on the click after the press that opens.
        expect(trigger?.getAttribute('type')).toBe('button');
        await press(trigger, 'Enter');
        expect(trigger?.getAttribute('aria-expanded')).toBe('true');
        expect(trigger?.getAttribute('aria-controls')).toBe(panel()?.id);
        cleanup();

        render(
            <MenuRoot modal={false}>
                <MenuTrigger
                    data-testid="plain"
                    {...({
                        'aria-haspopup': 'dialog',
                        'aria-expanded': 'true',
                        'data-state': 'open',
                        type: 'submit',
                        id: undefined,
                    } as object)}
                >
                    open
                </MenuTrigger>
                <MenuContent>
                    <MenuItem>Row</MenuItem>
                </MenuContent>
            </MenuRoot>,
        );
        expect(at('plain')?.getAttribute('aria-haspopup')).toBe('menu');
        expect(at('plain')?.getAttribute('aria-expanded')).toBe('false');
        expect(at('plain')?.getAttribute('data-state')).toBe('closed');
        expect(at('plain')?.getAttribute('type')).toBe('button');
        // An id passed as undefined does not erase the engine's.
        expect(at('plain')?.id).not.toBe('');
    });

    it('runs a consumer handler first and its own after it', async () => {
        const order: string[] = [];
        render(
            <MenuRoot modal={false} onOpenChange={(open) => order.push(`open:${open}`)}>
                <MenuTrigger data-testid="trigger" onKeyDown={() => order.push('trigger')}>
                    open
                </MenuTrigger>
                <MenuContent>
                    <MenuItem
                        data-testid="row"
                        onClick={() => order.push('click')}
                        onSelect={() => order.push('select')}
                    >
                        Row
                    </MenuItem>
                </MenuContent>
            </MenuRoot>,
        );
        await press(at('trigger'), 'Enter');
        expect(order).toEqual(['trigger', 'open:true']);
        fireEvent.click(row()!);
        await settle();
        expect(order).toEqual(['trigger', 'open:true', 'click', 'select', 'open:false']);
    });

    // The library's contract, kept: the veto CLAUDE.md records for the families on it, and
    // ADR 0023 with it.
    it('lets a consumer handler that prevents the default veto the part’s own', async () => {
        let chosen = 0;
        render(
            <MenuRoot modal={false}>
                <MenuTrigger
                    data-testid="trigger"
                    onPointerDown={(event) => event.preventDefault()}
                >
                    open
                </MenuTrigger>
                <MenuContent>
                    <MenuItem
                        data-testid="row"
                        onClick={(event) => event.preventDefault()}
                        onSelect={() => (chosen += 1)}
                    >
                        Row
                    </MenuItem>
                </MenuContent>
            </MenuRoot>,
        );
        await pressTrigger(at('trigger'));
        expect(panel()).toBeNull();
        // A key still opens it; the row's own click is then vetoed.
        await press(at('trigger'), 'Enter');
        fireEvent.click(row()!);
        await settle();
        expect(chosen).toBe(0);
        expect(panel()).not.toBeNull();
    });
});

describe('MenuGroup', () => {
    // The Vue engine takes the label's id from the group it sits in, and the group points
    // aria-labelledby at it. This engine wires nothing, so the family does it; a label outside a
    // group renders no id and labels nothing, in both.
    it('is labelled by the MenuLabel inside it, and a label outside a group labels nothing', async () => {
        render(
            <MenuRoot defaultOpen modal={false}>
                <MenuTrigger>open</MenuTrigger>
                <MenuContent>
                    <MenuGroup data-testid="group">
                        <MenuLabel data-testid="in">Sort by</MenuLabel>
                        <MenuItem>Row</MenuItem>
                    </MenuGroup>
                    <MenuLabel data-testid="out">Loose</MenuLabel>
                </MenuContent>
            </MenuRoot>,
        );
        await settle();
        expect(at('group')?.getAttribute('role')).toBe('group');
        expect(at('in')?.id).not.toBe('');
        expect(at('group')?.getAttribute('aria-labelledby')).toBe(at('in')?.id);
        expect(at('out')?.id).toBe('');
    });

    it('points at nothing without a label, so an aria-label names it', async () => {
        render(
            <MenuRoot defaultOpen modal={false}>
                <MenuTrigger>open</MenuTrigger>
                <MenuContent>
                    <MenuGroup data-testid="group" aria-label="Sort">
                        <MenuItem>Row</MenuItem>
                    </MenuGroup>
                    <MenuRadioGroup data-testid="radios" aria-label="Density" value="a">
                        <MenuRadioItem value="a">Normal</MenuRadioItem>
                    </MenuRadioGroup>
                </MenuContent>
            </MenuRoot>,
        );
        await settle();
        for (const [id, name] of [
            ['group', 'Sort'],
            ['radios', 'Density'],
        ] as const) {
            expect(at(id)?.hasAttribute('aria-labelledby')).toBe(false);
            expect(at(id)?.getAttribute('aria-label')).toBe(name);
        }
    });

    it('follows a label that comes and goes', async () => {
        const menu = (labelled: boolean) => (
            <MenuRoot defaultOpen modal={false}>
                <MenuTrigger>open</MenuTrigger>
                <MenuContent>
                    <MenuGroup data-testid="group">
                        {labelled ? <MenuLabel data-testid="in">Sort by</MenuLabel> : null}
                        <MenuItem>Row</MenuItem>
                    </MenuGroup>
                </MenuContent>
            </MenuRoot>
        );
        const view = render(menu(false));
        await settle();
        expect(at('group')?.hasAttribute('aria-labelledby')).toBe(false);
        view.rerender(menu(true));
        expect(at('group')?.getAttribute('aria-labelledby')).toBe(at('in')?.id);
        view.rerender(menu(false));
        expect(at('group')?.hasAttribute('aria-labelledby')).toBe(false);
    });

    it('follows a consumer id on its label, and keeps its own role and name', async () => {
        render(
            <MenuRoot defaultOpen modal={false}>
                <MenuTrigger>open</MenuTrigger>
                <MenuContent>
                    <MenuGroup
                        data-testid="group"
                        {...({ role: 'list', 'aria-labelledby': 'elsewhere' } as object)}
                    >
                        <MenuLabel id="sort-heading">Sort by</MenuLabel>
                        <MenuItem>Row</MenuItem>
                    </MenuGroup>
                </MenuContent>
            </MenuRoot>,
        );
        await settle();
        expect(at('group')?.getAttribute('role')).toBe('group');
        expect(at('group')?.getAttribute('aria-labelledby')).toBe('sort-heading');
    });

    // Recorded, not endorsed: the Vue engine's group context reaches every label below it, and
    // so does this one's. A label in a sub-panel whose sub-menu sits in a group takes that
    // group's id, and two id-less labels in one group carry the same id. Pinned so that a change
    // here is a decision rather than an accident.
    it('hands its generated id to every id-less label below it, a sub-panel included', async () => {
        render(
            <MenuRoot defaultOpen modal={false}>
                <MenuTrigger>open</MenuTrigger>
                <MenuContent>
                    <MenuGroup data-testid="group">
                        <MenuLabel data-testid="first">Sort by</MenuLabel>
                        <MenuLabel data-testid="second">Then by</MenuLabel>
                        <MenuSub>
                            <MenuSubTrigger data-testid="sub-trigger">More</MenuSubTrigger>
                            <MenuSubContent>
                                <MenuLabel data-testid="deep">Deeper</MenuLabel>
                                <MenuItem>Deep</MenuItem>
                            </MenuSubContent>
                        </MenuSub>
                    </MenuGroup>
                </MenuContent>
            </MenuRoot>,
        );
        await settle();
        const trigger = at('sub-trigger');
        trigger?.focus();
        await press(trigger, 'ArrowRight');
        const named = at('group')?.getAttribute('aria-labelledby');
        expect(named).toBeTruthy();
        expect(at('first')?.id).toBe(named);
        expect(at('second')?.id).toBe(named);
        expect(at('deep')?.id).toBe(named);
    });

    it('names a radio group by the label inside it as well', async () => {
        render(
            <MenuRoot defaultOpen modal={false}>
                <MenuTrigger>open</MenuTrigger>
                <MenuContent>
                    <MenuRadioGroup data-testid="group" value="a">
                        <MenuLabel data-testid="in">Density</MenuLabel>
                        <MenuRadioItem value="a">A</MenuRadioItem>
                    </MenuRadioGroup>
                </MenuContent>
            </MenuRoot>,
        );
        await settle();
        expect(at('group')?.getAttribute('role')).toBe('group');
        expect(at('group')?.getAttribute('aria-labelledby')).toBe(at('in')?.id);
        expect(at('in')?.id).not.toBe('');
    });
});

describe('the menu family, composed from the package barrel', () => {
    const parts = [
        'MenuRoot',
        'MenuTrigger',
        'MenuContent',
        'MenuGroup',
        'MenuItem',
        'MenuLabel',
        'MenuRadioGroup',
        'MenuRadioItem',
        'MenuSeparator',
        'MenuSub',
        'MenuSubTrigger',
        'MenuSubContent',
        'MenuCheckboxItem',
    ] as const;

    it('exports each part, and the hint and heading classes, from the barrel', () => {
        for (const name of parts) expect(barrel[name], name).toBeDefined();
        expect(barrel.menuItemHintClass).toBe(menuItemHintClass);
        expect(barrel.menuLabelClass).toBe(menuLabelClass);
    });

    it('builds a working menu out of nothing but the barrel', async () => {
        let chosen = '';
        render(
            <barrel.MenuRoot modal={false} defaultOpen>
                <barrel.MenuTrigger>open</barrel.MenuTrigger>
                <barrel.MenuContent>
                    <barrel.MenuItem data-testid="row" onSelect={() => (chosen = 'rename')}>
                        Rename
                    </barrel.MenuItem>
                    <barrel.MenuSeparator />
                    <barrel.MenuRadioGroup defaultValue="25">
                        {['10', '25'].map((value) => (
                            <barrel.MenuRadioItem key={value} value={value}>
                                {value}
                            </barrel.MenuRadioItem>
                        ))}
                    </barrel.MenuRadioGroup>
                </barrel.MenuContent>
            </barrel.MenuRoot>,
        );
        await settle();
        expect(panel()?.getAttribute('role')).toBe('menu');
        fireEvent.click(row()!);
        await settle();
        expect(chosen).toBe('rename');
    });
});

/**
 * A GUARD, not a fact: the library's own dropdown exports are the measurable source for "what
 * of the engine does this family reach", so an upstream addition reddens a gate here instead of
 * waiting to be spotted. A part is accounted for in one of three ways, each checked: this family
 * publishes a wrapper for it, one of its own parts draws it (named, so dropping one fails), or
 * it is on the ignore list with a reason.
 */
describe('the menu family against the library it wraps', () => {
    const WRAPPED: Record<string, unknown> = {
        CheckboxItem: MenuCheckboxItem,
        Content: MenuContent,
        Group: MenuGroup,
        Item: MenuItem,
        Label: MenuLabel,
        RadioGroup: MenuRadioGroup,
        RadioItem: MenuRadioItem,
        Root: MenuRoot,
        Separator: MenuSeparator,
        Sub: MenuSub,
        SubContent: MenuSubContent,
        SubTrigger: MenuSubTrigger,
        Trigger: MenuTrigger,
    };

    /** The parts this family draws inside its own rather than publishing, and which draw them. */
    const COMPOSED: Record<string, string[]> = {
        ItemIndicator: ['MenuCheckboxItem.tsx', 'MenuRadioItem.tsx'],
        Portal: ['MenuContent.tsx', 'MenuSubContent.tsx'],
    };

    /** The parts this family deliberately reaches for in neither way, with the reason. */
    const IGNORED: Record<string, string> = {
        Arrow: 'this family draws no pointer from the panel back to its trigger',
    };

    const directory = dirname(fileURLToPath(import.meta.url));

    // The namespace carries every part twice, as `Item` and as `DropdownMenuItem`; the short
    // names are the list, and the scope factory is not a part.
    const libraryParts = (): string[] =>
        Object.keys(MenuPrimitive)
            .filter((name) => /^[A-Z]/.test(name) && !name.startsWith('DropdownMenu'))
            .sort();

    it('is reading a real list of library parts', () => {
        expect(libraryParts()).toContain('Root');
        expect(libraryParts().length).toBeGreaterThan(10);
    });

    it('wraps, draws or names every part the library exports', () => {
        const accounted = [
            ...Object.keys(WRAPPED),
            ...Object.keys(COMPOSED),
            ...Object.keys(IGNORED),
        ].sort();
        expect(libraryParts().filter((name) => !accounted.includes(name))).toEqual([]);
        expect(accounted.filter((name) => !libraryParts().includes(name))).toEqual([]);
        for (const [name, part] of Object.entries(WRAPPED)) expect(part, name).toBeDefined();
    });

    it('draws the parts it does not wrap inside the parts it says draw them', () => {
        for (const [name, files] of Object.entries(COMPOSED)) {
            for (const file of files) {
                const source = readFileSync(join(directory, file), 'utf8');
                expect(source, `${file} draws MenuPrimitive.${name}`).toContain(
                    `MenuPrimitive.${name}`,
                );
            }
        }
    });
});

describe('MenuLabel', () => {
    it('is a heading inside the panel that is not a row, and takes the consumer class', async () => {
        render(
            <MenuRoot defaultOpen modal={false}>
                <MenuTrigger>open</MenuTrigger>
                <MenuContent>
                    <MenuLabel data-testid="heading" className="text-xs">
                        Sort by
                    </MenuLabel>
                    <MenuItem>Row</MenuItem>
                </MenuContent>
            </MenuRoot>,
        );
        await settle();
        const heading = at('heading');
        expect(heading?.textContent).toBe('Sort by');
        expect(tokens(heading)).toContain('text-xs');
        expect(panel()?.contains(heading)).toBe(true);
        expect(document.body.querySelectorAll('[role="menuitem"]')).toHaveLength(1);
    });
});

// A three-level cascade, the depth the navigation that will compose this is written for.

interface CascadeOptions {
    controlSub?: boolean;
    subTrigger?: Record<string, unknown>;
    subContent?: Record<string, unknown>;
}

const state = { open: false, subOpen: false };

function Cascade({ controlSub = false, subTrigger = {}, subContent = {} }: CascadeOptions) {
    const [open, setOpen] = useState(false);
    const [subOpen, setSubOpen] = useState(false);
    // Recorded from the handlers, which is what a caller holding the state sees.
    const onSubOpenChange = (next: boolean) => {
        state.subOpen = next;
        setSubOpen(next);
    };
    const onOpenChange = (next: boolean) => {
        state.open = next;
        setOpen(next);
    };
    const controlled = controlSub ? { open: subOpen, onOpenChange: onSubOpenChange } : {};
    return (
        <MenuRoot modal={false} open={open} onOpenChange={onOpenChange}>
            <MenuTrigger asChild>
                <button type="button" data-testid="root-trigger">
                    Actions
                </button>
            </MenuTrigger>
            <MenuContent>
                <MenuItem data-testid="root-row">Rename</MenuItem>
                <MenuSub {...controlled}>
                    <MenuSubTrigger data-testid="sub-trigger" {...subTrigger}>
                        Move to
                    </MenuSubTrigger>
                    <MenuSubContent data-testid="sub-panel" {...subContent}>
                        <MenuItem data-testid="sub-row">Bench one</MenuItem>
                        <MenuSub>
                            <MenuSubTrigger data-testid="deep-trigger">
                                Back of the shop
                            </MenuSubTrigger>
                            <MenuSubContent data-testid="deep-panel">
                                <MenuItem data-testid="deep-row">Wheel rack</MenuItem>
                            </MenuSubContent>
                        </MenuSub>
                    </MenuSubContent>
                </MenuSub>
            </MenuContent>
        </MenuRoot>
    );
}

async function mountCascade(options: CascadeOptions = {}) {
    state.open = false;
    state.subOpen = false;
    render(<Cascade {...options} />);
    await settle();
}

/** Open the menu the way a keyboard user does, from its own trigger. */
async function openByKeyboard(): Promise<void> {
    at('root-trigger')?.focus();
    await press(at('root-trigger'), 'Enter');
}

async function intoSub(): Promise<void> {
    at('sub-trigger')?.focus();
    await press(at('sub-trigger'), 'ArrowRight');
}

describe('a sub-menu under the keyboard', () => {
    it('opens a sub-panel from its trigger and puts the focus in it', async () => {
        await mountCascade();
        await openByKeyboard();
        expect(at('sub-trigger')).not.toBeNull();
        expect(at('sub-panel')).toBeNull();

        await intoSub();
        expect(at('sub-panel')).not.toBeNull();
        expect(at('sub-trigger')?.getAttribute('aria-expanded')).toBe('true');
        expect(at('sub-panel')?.contains(document.activeElement)).toBe(true);
        expect(document.activeElement).toBe(at('sub-row'));
    });

    it('opens on Enter and on Space as well as on ArrowRight', async () => {
        for (const key of ['Enter', ' ']) {
            await mountCascade();
            await openByKeyboard();
            at('sub-trigger')?.focus();
            await press(at('sub-trigger'), key);
            expect(at('sub-panel'), key).not.toBeNull();
            cleanup();
        }
    });

    it('closes a sub-panel back onto its own trigger, with the menu still open', async () => {
        await mountCascade();
        await openByKeyboard();
        await intoSub();
        expect(at('sub-panel')).not.toBeNull();

        await press(document.activeElement, 'ArrowLeft');
        expect(at('sub-panel')).toBeNull();
        expect(document.activeElement).toBe(at('sub-trigger'));
        expect(document.activeElement).not.toBe(at('root-trigger'));
        expect(panel()).not.toBeNull();
    });

    it('closes with the menu around it and returns the focus to what opened the menu', async () => {
        await mountCascade({ controlSub: true });
        await openByKeyboard();
        await intoSub();
        expect(state.subOpen).toBe(true);
        expect(at('sub-panel')).not.toBeNull();

        await press(document.activeElement, 'Escape');
        expect(state.open).toBe(false);
        expect(state.subOpen).toBe(false);
        expect(panel()).toBeNull();
        expect(at('sub-panel')).toBeNull();
        expect(document.activeElement).toBe(at('root-trigger'));

        // It closed rather than went away with the panel above it: the menu opened again is a
        // menu with its sub-panel shut.
        await openByKeyboard();
        expect(panel()).not.toBeNull();
        expect(at('sub-panel')).toBeNull();
    });

    it('cascades three levels deep, and closing the middle one takes the deepest with it', async () => {
        await mountCascade();
        await openByKeyboard();
        await intoSub();
        at('deep-trigger')?.focus();
        await press(at('deep-trigger'), 'ArrowRight');
        expect(at('deep-panel')).not.toBeNull();
        expect(document.activeElement).toBe(at('deep-row'));

        // One level out, one level closed.
        await press(document.activeElement, 'ArrowLeft');
        expect(at('deep-panel')).toBeNull();
        expect(at('sub-panel')).not.toBeNull();
        expect(document.activeElement).toBe(at('deep-trigger'));

        // Reopened, so that a deepest level is open when the middle one closes.
        await press(at('deep-trigger'), 'ArrowRight');
        expect(at('deep-panel')).not.toBeNull();

        at('sub-row')?.focus();
        await press(at('sub-row'), 'ArrowLeft');
        expect(at('sub-panel')).toBeNull();
        expect(at('deep-panel')).toBeNull();
        expect(panel()).not.toBeNull();
    });
});

/**
 * jsdom lays nothing out, so the grace area the engine builds out of the sub-panel's own box
 * would be a single point. Give the sub-panel a box and leave every other element on zeros.
 */
const PANEL_BOX = {
    x: 200,
    y: 100,
    left: 200,
    top: 100,
    right: 400,
    bottom: 300,
    width: 200,
    height: 200,
    toJSON: () => ({}),
} as DOMRect;

function withSubPanelBox(): () => void {
    const original = HTMLElement.prototype.getBoundingClientRect;
    HTMLElement.prototype.getBoundingClientRect = function (this: HTMLElement) {
        return this.dataset.slot === 'menu-sub-content' ? PANEL_BOX : original.call(this);
    };
    return () => {
        HTMLElement.prototype.getBoundingClientRect = original;
    };
}

describe('a sub-menu under the pointer', () => {
    it('opens a sub-panel on hover, and keeps it open while the pointer crosses the grace gap', async () => {
        const restore = withSubPanelBox();
        try {
            await mountCascade();
            await openByKeyboard();
            expect(at('sub-panel')).toBeNull();

            pointerMove(at('sub-trigger'), 100, 200);
            await act(async () => {});
            // Not yet: the engine waits 100ms, so a pointer passing over the row does not open
            // a panel behind it.
            expect(at('sub-panel')).toBeNull();

            await wait(150);
            expect(at('sub-panel')).not.toBeNull();
            expect(at('sub-trigger')?.getAttribute('data-state')).toBe('open');

            // The pointer leaves the row towards the panel: a hover inside the grace area is
            // ignored for the grace duration.
            pointerLeave(at('sub-trigger'), at('root-row'), 190, 200);
            pointerMove(at('root-row'), 300, 200);
            await settle();
            expect(at('root-row')?.hasAttribute('data-highlighted')).toBe(false);
            expect(at('sub-panel')).not.toBeNull();

            // Past the grace it is an ordinary hover again, and the row takes the highlight.
            await wait(400);
            pointerMove(at('root-row'), 300, 200);
            await settle();
            expect(at('root-row')?.hasAttribute('data-highlighted')).toBe(true);
        } finally {
            restore();
        }
    });

    it('opens a sub-panel on a click on its trigger', async () => {
        await mountCascade();
        await openByKeyboard();
        fireEvent.click(at('sub-trigger')!);
        await settle();
        expect(at('sub-panel')).not.toBeNull();
    });

    // A sub-panel is portalled to the body, a SIBLING of the panel holding its trigger: by DOM
    // containment a press inside it is outside the menu. It survives because the engine decides
    // "inside" by the component tree, which a portal does not change. The last lines are the
    // control: a press that really is outside closes the lot.
    it('survives a press inside the sub-panel, which the portal put outside the menu', async () => {
        await mountCascade();
        await openByKeyboard();
        await intoSub();
        const sub = at('sub-panel');
        expect(sub).not.toBeNull();
        expect(panel()?.contains(sub)).toBe(false);

        fireEvent.pointerDown(sub!, {
            button: 0,
            pointerType: 'mouse',
            clientX: 300,
            clientY: 200,
        });
        await settle();
        expect(at('sub-panel')).not.toBeNull();
        expect(panel()).not.toBeNull();

        fireEvent.pointerDown(document.body, { button: 0, pointerType: 'mouse' });
        await settle();
        expect(panel()).toBeNull();
        expect(at('sub-panel')).toBeNull();
    });
});

describe('MenuSubTrigger and MenuSubContent', () => {
    it('is a menu row that says it opens a menu, and marks itself', async () => {
        await mountCascade();
        await openByKeyboard();
        const trigger = at('sub-trigger');
        expect(trigger?.getAttribute('data-slot')).toBe('menu-sub-trigger');
        expect(trigger?.getAttribute('role')).toBe('menuitem');
        expect(trigger?.getAttribute('aria-haspopup')).toBe('menu');
        expect(trigger?.getAttribute('aria-expanded')).toBe('false');
        expect(trigger?.getAttribute('data-state')).toBe('closed');
        expect(tokens(trigger)).toContain('data-highlighted:bg-accent');
        expect(tokens(trigger)).toContain('justify-between');
    });

    it('draws the package chevron, and a consumer glyph through `indicatorIcon`', async () => {
        await mountCascade();
        await openByKeyboard();
        expect(at('sub-trigger')?.querySelector('svg')).not.toBeNull();
        cleanup();

        await mountCascade({ subTrigger: { indicatorIcon: <b data-testid="mine">&gt;</b> } });
        await openByKeyboard();
        expect(at('sub-trigger')?.querySelector('[data-testid="mine"]')).not.toBeNull();
        expect(at('sub-trigger')?.querySelector('svg')).toBeNull();
    });

    it('a disabled sub-trigger is faded and opens nothing', async () => {
        await mountCascade({ subTrigger: { disabled: true } });
        await openByKeyboard();
        expect(at('sub-trigger')?.hasAttribute('data-disabled')).toBe(true);
        at('sub-trigger')?.focus();
        await press(at('sub-trigger'), 'ArrowRight');
        fireEvent.click(at('sub-trigger')!);
        await settle();
        expect(at('sub-panel')).toBeNull();
    });

    it('is a menu panel beside its trigger, named by it, and marks itself', async () => {
        await mountCascade();
        await openByKeyboard();
        await intoSub();
        const sub = at('sub-panel');
        expect(sub?.getAttribute('data-slot')).toBe('menu-sub-content');
        expect(sub?.getAttribute('role')).toBe('menu');
        expect(sub?.getAttribute('data-side')).toBe('right');
        expect(sub?.getAttribute('data-align')).toBe('start');
        expect(sub?.getAttribute('aria-labelledby')).toBe(at('sub-trigger')?.id);
        expect(at('sub-trigger')?.getAttribute('aria-controls')).toBe(sub?.id);
    });

    it('stays named by a sub-trigger that carries a consumer id', async () => {
        await mountCascade({ subTrigger: { id: 'move-row' } });
        await openByKeyboard();
        await intoSub();
        expect(at('sub-trigger')?.id).toBe('move-row');
        expect(at('sub-panel')?.getAttribute('aria-labelledby')).toBe('move-row');
    });

    it('takes the family look, its height cap and the layer, and a consumer class replaces the floor', async () => {
        await mountCascade();
        await openByKeyboard();
        await intoSub();
        const classes = tokens(at('sub-panel'));
        for (const expected of [
            'bg-popover',
            'text-popover-foreground',
            'min-w-64',
            'overflow-y-auto',
            'z-50',
            'max-h-(--reka-dropdown-menu-content-available-height)',
        ]) {
            expect(classes, expected).toContain(expected);
        }
        expect(
            at('sub-panel')?.style.getPropertyValue(
                '--reka-dropdown-menu-content-available-height',
            ),
        ).toBe('var(--radix-dropdown-menu-content-available-height)');
        cleanup();

        await mountCascade({ subContent: { className: 'min-w-40' } });
        await openByKeyboard();
        await intoSub();
        expect(tokens(at('sub-panel'))).toContain('min-w-40');
        expect(tokens(at('sub-panel'))).not.toContain('min-w-64');
    });

    it('is drawn on the body, beside the panel that holds its trigger and not inside it', async () => {
        await mountCascade();
        await openByKeyboard();
        await intoSub();
        expect(at('sub-panel')).not.toBeNull();
        expect(panel()?.contains(at('sub-panel'))).toBe(false);
        expect(at('sub-panel')?.parentElement?.parentElement).toBe(document.body);
    });

    // The Vue sub-menu hands its default slot `{ open }`; here that is a function child.
    it('hands a function child its open state', async () => {
        render(
            <MenuRoot defaultOpen modal={false}>
                <MenuTrigger>open</MenuTrigger>
                <MenuContent>
                    <MenuSub>
                        {({ open }) => (
                            <>
                                <MenuSubTrigger data-testid="sub-trigger">
                                    {open ? 'is open' : 'is closed'}
                                </MenuSubTrigger>
                                <MenuSubContent>
                                    <MenuItem>Bench one</MenuItem>
                                </MenuSubContent>
                            </>
                        )}
                    </MenuSub>
                </MenuContent>
            </MenuRoot>,
        );
        await settle();
        expect(at('sub-trigger')?.textContent).toContain('is closed');
        at('sub-trigger')?.focus();
        await press(at('sub-trigger'), 'ArrowRight');
        expect(at('sub-trigger')?.textContent).toContain('is open');
    });

    it('keeps its own open state when none is given, and reports each change', async () => {
        const seen: boolean[] = [];
        render(
            <MenuRoot modal={false}>
                <MenuTrigger asChild>
                    <button type="button" data-testid="root-trigger">
                        open
                    </button>
                </MenuTrigger>
                <MenuContent>
                    <MenuSub onOpenChange={(next) => seen.push(next)}>
                        <MenuSubTrigger data-testid="sub-trigger">Move to</MenuSubTrigger>
                        <MenuSubContent data-testid="sub-panel">
                            <MenuItem data-testid="sub-row">Bench one</MenuItem>
                        </MenuSubContent>
                    </MenuSub>
                </MenuContent>
            </MenuRoot>,
        );
        await openByKeyboard();
        await intoSub();
        expect(at('sub-panel')).not.toBeNull();
        await press(document.activeElement, 'ArrowLeft');
        expect(at('sub-panel')).toBeNull();
        expect(seen).toEqual([true, false]);
    });

    // Both engines close a sub-panel when the focus goes anywhere but its own trigger, and a
    // menu that opens puts the focus on its own panel. So a sub-menu that starts open inside a
    // menu that opens is shut, and says so, before anyone sees it.
    it('is shut by the library when it starts open inside a menu that is opening', async () => {
        const seen: boolean[] = [];
        render(
            <MenuRoot defaultOpen modal={false}>
                <MenuTrigger>open</MenuTrigger>
                <MenuContent>
                    <MenuSub defaultOpen onOpenChange={(next) => seen.push(next)}>
                        <MenuSubTrigger>Move to</MenuSubTrigger>
                        <MenuSubContent data-testid="sub-panel">
                            <MenuItem>Bench one</MenuItem>
                        </MenuSubContent>
                    </MenuSub>
                </MenuContent>
            </MenuRoot>,
        );
        await settle();
        expect(at('sub-panel')).toBeNull();
        expect(seen).toEqual([false]);
    });
});

describe('MenuCheckboxItem', () => {
    type Checked = boolean | 'indeterminate';

    function Tickable({
        item = {},
        initial = true,
        indicatorIcon,
        children,
    }: {
        item?: Record<string, unknown>;
        initial?: Checked;
        indicatorIcon?: ReactNode;
        children?: ReactNode | ((scope: { checked: Checked; value: Checked }) => ReactNode);
    }) {
        const [parts, setParts] = useState<Checked>(initial);
        const [labour, setLabour] = useState<Checked>(false);
        return (
            <MenuRoot defaultOpen modal={false}>
                <MenuTrigger>open</MenuTrigger>
                <MenuContent>
                    <MenuCheckboxItem
                        data-testid="parts"
                        value={parts}
                        onValueChange={setParts}
                        indicatorIcon={indicatorIcon}
                        {...item}
                    >
                        {children ?? 'Parts'}
                    </MenuCheckboxItem>
                    <MenuCheckboxItem data-testid="labour" value={labour} onValueChange={setLabour}>
                        Labour
                    </MenuCheckboxItem>
                </MenuContent>
                <output data-testid="parts-value">{String(parts)}</output>
            </MenuRoot>
        );
    }

    async function mountTickable(props: Parameters<typeof Tickable>[0] = {}) {
        render(<Tickable {...props} />);
        await settle();
    }
    const partsValue = () => at('parts-value')?.textContent;

    it('is a checkbox row that reports its state, and ticks only the ones that are on', async () => {
        await mountTickable();
        expect(at('parts')?.getAttribute('data-slot')).toBe('menu-checkbox-item');
        expect(at('parts')?.getAttribute('role')).toBe('menuitemcheckbox');
        expect(at('parts')?.getAttribute('aria-checked')).toBe('true');
        expect(at('parts')?.getAttribute('data-state')).toBe('checked');
        expect(at('labour')?.getAttribute('aria-checked')).toBe('false');
        expect(at('parts')?.querySelector('svg')).not.toBeNull();
        expect(at('labour')?.querySelector('svg')).toBeNull();
        expect(tokens(at('parts'))).toContain('pr-8');
    });

    it('flips on click and reports the new state', async () => {
        await mountTickable();
        fireEvent.click(at('parts')!);
        await settle();
        expect(partsValue()).toBe('false');
    });

    // The library's indicator is present when the value is `true` OR indeterminate, so the third
    // state draws the tick and says `mixed` beside it.
    it('reports a third state as mixed, and draws the tick beside it', async () => {
        await mountTickable({ initial: 'indeterminate' });
        expect(at('parts')?.getAttribute('aria-checked')).toBe('mixed');
        expect(at('parts')?.getAttribute('data-state')).toBe('indeterminate');
        expect(at('parts')?.querySelector('svg')).not.toBeNull();
    });

    it('goes from the third state to on when chosen', async () => {
        await mountTickable({
            initial: 'indeterminate',
            item: { onSelect: (e: Event) => e.preventDefault() },
        });
        fireEvent.click(at('parts')!);
        await settle();
        expect(partsValue()).toBe('true');
    });

    it("draws a consumer's own tick through `indicatorIcon`", async () => {
        await mountTickable({ indicatorIcon: <b data-testid="mine">x</b> });
        expect(at('parts')?.querySelector('[data-testid="mine"]')).not.toBeNull();
        expect(at('parts')?.querySelector('svg')).toBeNull();
    });

    // The Vue row hands its slot `{ checked, modelValue }`, one value under two names; here the
    // function child gets it as `checked` and `value`, the package's name for the model.
    it('hands a function child its state, under both names', async () => {
        await mountTickable({
            children: ({ checked, value }) => (
                <span data-testid="scope-line">{`${String(checked)}/${String(value)}`}</span>
            ),
        });
        expect(at('scope-line')?.textContent).toBe('true/true');
    });

    it('closes the menu when chosen, unless the select is prevented', async () => {
        await mountTickable();
        fireEvent.click(at('parts')!);
        await settle();
        expect(panel()).toBeNull();
        cleanup();

        await mountTickable({ item: { onSelect: (event: Event) => event.preventDefault() } });
        fireEvent.click(at('parts')!);
        await settle();
        expect(partsValue()).toBe('false');
        expect(panel()).not.toBeNull();
    });

    it('a disabled row is faded, is marked disabled and flips nothing', async () => {
        await mountTickable({ item: { disabled: true } });
        expect(at('parts')?.hasAttribute('data-disabled')).toBe(true);
        expect(at('parts')?.getAttribute('aria-disabled')).toBe('true');
        expect(tokens(at('parts'))).toContain('data-disabled:opacity-50');
        fireEvent.click(at('parts')!);
        await settle();
        expect(partsValue()).toBe('true');
    });

    it('keeps its own state from defaultValue when none is given, and reports a boolean', async () => {
        const seen: boolean[] = [];
        render(
            <MenuRoot defaultOpen modal={false}>
                <MenuTrigger>open</MenuTrigger>
                <MenuContent>
                    <MenuCheckboxItem
                        data-testid="own"
                        defaultValue="indeterminate"
                        onValueChange={(next) => seen.push(next)}
                        onSelect={(event) => event.preventDefault()}
                    >
                        Own
                    </MenuCheckboxItem>
                </MenuContent>
            </MenuRoot>,
        );
        await settle();
        expect(at('own')?.getAttribute('aria-checked')).toBe('mixed');
        fireEvent.click(at('own')!);
        await settle();
        expect(at('own')?.getAttribute('aria-checked')).toBe('true');
        fireEvent.click(at('own')!);
        await settle();
        expect(at('own')?.getAttribute('aria-checked')).toBe('false');
        expect(seen).toEqual([true, false]);
    });
});

describe('what a consumer passes in', () => {
    function Everything({ extra }: { extra: (part: string) => Record<string, unknown> }) {
        return (
            <MenuRoot defaultOpen modal={false}>
                <MenuTrigger {...extra('trigger')}>open</MenuTrigger>
                <MenuContent {...extra('content')}>
                    <MenuGroup {...extra('group')}>
                        <MenuLabel {...extra('label')}>Heading</MenuLabel>
                        <MenuItem {...extra('item')}>Item</MenuItem>
                    </MenuGroup>
                    <MenuSeparator {...extra('separator')} />
                    <MenuCheckboxItem value {...extra('checkbox-item')}>
                        Tick
                    </MenuCheckboxItem>
                    <MenuRadioGroup value="a" {...extra('radio-group')}>
                        <MenuRadioItem value="a" {...extra('radio-item')}>
                            A
                        </MenuRadioItem>
                    </MenuRadioGroup>
                    <MenuSub>
                        <MenuSubTrigger {...extra('sub-trigger')}>More</MenuSubTrigger>
                        <MenuSubContent {...extra('sub-content')}>
                            <MenuItem>Deep</MenuItem>
                        </MenuSubContent>
                    </MenuSub>
                </MenuContent>
            </MenuRoot>
        );
    }

    /** Opens the fixture's sub-menu by its trigger, the keyboard's way. */
    async function openTheSub(): Promise<void> {
        await settle();
        const trigger = document.querySelector<HTMLElement>('[data-slot="menu-sub-trigger"]');
        trigger?.focus();
        await press(trigger, 'ArrowRight');
    }

    it('merges a consumer className over the part’s own with tailwind-merge', async () => {
        const classes: Record<string, string> = {
            content: 'min-w-48',
            item: 'px-4',
            separator: 'bg-primary',
            'checkbox-item': 'py-3',
            'radio-item': 'pr-10',
            'sub-trigger': 'gap-1',
            'sub-content': 'p-3',
        };
        render(
            <Everything extra={(part) => ({ className: classes[part], 'data-testid': part })} />,
        );
        await openTheSub();
        expect(tokens(at('content'))).toContain('min-w-48');
        expect(tokens(at('content'))).not.toContain('min-w-64');
        expect(tokens(at('item'))).toContain('px-4');
        expect(tokens(at('item'))).not.toContain('px-2.5');
        expect(tokens(at('separator'))).toContain('bg-primary');
        expect(tokens(at('separator'))).not.toContain('bg-border');
        expect(tokens(at('checkbox-item'))).toContain('py-3');
        expect(tokens(at('checkbox-item'))).not.toContain('py-2');
        expect(tokens(at('radio-item'))).toContain('pr-10');
        expect(tokens(at('radio-item'))).not.toContain('pr-8');
        expect(tokens(at('sub-trigger'))).toContain('gap-1');
        expect(tokens(at('sub-trigger'))).not.toContain('gap-4');
        expect(tokens(at('sub-content'))).toContain('p-3');
        expect(tokens(at('sub-content'))).not.toContain('p-1');
    });

    it('puts a data attribute on the element the Vue fallthrough puts it on', async () => {
        render(<Everything extra={(part) => ({ 'data-mine': part })} />);
        await openTheSub();
        const of = (part: string) => document.querySelector(`[data-mine="${part}"]`);
        expect(of('trigger')?.tagName).toBe('BUTTON');
        expect(of('trigger')?.getAttribute('aria-haspopup')).toBe('menu');
        expect(of('content')?.getAttribute('data-slot')).toBe('menu-content');
        expect(of('group')?.getAttribute('role')).toBe('group');
        expect(of('label')?.textContent).toBe('Heading');
        expect(of('item')?.getAttribute('data-slot')).toBe('menu-item');
        expect(of('separator')?.getAttribute('data-slot')).toBe('menu-separator');
        expect(of('checkbox-item')?.getAttribute('data-slot')).toBe('menu-checkbox-item');
        expect(of('radio-group')?.getAttribute('role')).toBe('group');
        expect(of('radio-item')?.getAttribute('data-slot')).toBe('menu-radio-item');
        expect(of('sub-trigger')?.getAttribute('data-slot')).toBe('menu-sub-trigger');
        expect(of('sub-content')?.getAttribute('data-slot')).toBe('menu-sub-content');
    });

    it('does not let a consumer overwrite a data-slot', async () => {
        // The trigger, the groups and the label carry no data-slot of their own, in Vue as here,
        // so a consumer's lands on them; every part that has one keeps it.
        const slotted = [
            'content',
            'item',
            'separator',
            'checkbox-item',
            'radio-item',
            'sub-trigger',
            'sub-content',
        ];
        render(
            <Everything
                extra={(part) => (slotted.includes(part) ? { 'data-slot': 'mine' } : {})}
            />,
        );
        await openTheSub();
        expect(document.querySelector('[data-slot="mine"]')).toBeNull();
        for (const slot of [
            'menu-content',
            'menu-item',
            'menu-separator',
            'menu-checkbox-item',
            'menu-radio-item',
            'menu-sub-trigger',
            'menu-sub-content',
        ]) {
            expect(document.querySelector(`[data-slot="${slot}"]`), slot).not.toBeNull();
        }
    });

    it('does not let a consumer overwrite what a panel reports', async () => {
        const forged = {
            role: 'dialog',
            id: 'mine',
            'aria-labelledby': 'elsewhere',
            'aria-orientation': 'horizontal',
            'data-state': 'closed',
            'data-side': 'top',
            'data-align': 'center',
            tabIndex: 3,
        };
        render(
            <Everything
                extra={(part) =>
                    part === 'content' || part === 'sub-content'
                        ? { ...forged, 'data-testid': part }
                        : {}
                }
            />,
        );
        await openTheSub();
        for (const part of ['content', 'sub-content']) {
            const el = at(part);
            expect(el?.getAttribute('role'), part).toBe('menu');
            expect(el?.id, part).not.toBe('mine');
            expect(el?.getAttribute('aria-labelledby'), part).not.toBe('elsewhere');
            expect(el?.getAttribute('aria-orientation'), part).toBe('vertical');
            expect(el?.getAttribute('data-state'), part).toBe('open');
            expect(el?.getAttribute('data-side'), part).not.toBe('top');
            expect(el?.getAttribute('tabindex'), part).not.toBe('3');
        }
        expect(at('content')?.getAttribute('data-align')).toBe('end');
    });

    it('does not let a consumer overwrite what a row reports', async () => {
        const forged = {
            role: 'option',
            'aria-checked': 'mixed',
            'aria-disabled': 'true',
            'aria-haspopup': 'dialog',
            'aria-expanded': 'true',
            'aria-controls': 'elsewhere',
            'data-state': 'mine',
            'data-highlighted': 'mine',
            'data-disabled': 'mine',
            tabIndex: 5,
        };
        render(
            <Everything
                extra={(part) =>
                    ['item', 'checkbox-item', 'radio-item', 'sub-trigger'].includes(part)
                        ? { ...forged, 'data-testid': part }
                        : {}
                }
            />,
        );
        await openTheSub();
        expect(at('item')?.getAttribute('role')).toBe('menuitem');
        expect(at('checkbox-item')?.getAttribute('role')).toBe('menuitemcheckbox');
        expect(at('checkbox-item')?.getAttribute('aria-checked')).toBe('true');
        expect(at('checkbox-item')?.getAttribute('data-state')).toBe('checked');
        expect(at('radio-item')?.getAttribute('role')).toBe('menuitemradio');
        expect(at('radio-item')?.getAttribute('aria-checked')).toBe('true');
        expect(at('radio-item')?.getAttribute('data-state')).toBe('checked');
        expect(at('sub-trigger')?.getAttribute('role')).toBe('menuitem');
        expect(at('sub-trigger')?.getAttribute('aria-haspopup')).toBe('menu');
        expect(at('sub-trigger')?.getAttribute('aria-expanded')).toBe('true');
        expect(at('sub-trigger')?.getAttribute('aria-controls')).toBe(
            document.querySelector('[data-slot="menu-sub-content"]')?.id,
        );
        expect(at('sub-trigger')?.getAttribute('data-state')).toBe('open');
        for (const part of ['item', 'checkbox-item', 'radio-item', 'sub-trigger']) {
            const el = at(part);
            expect(el?.hasAttribute('aria-disabled'), part).toBe(false);
            expect(el?.hasAttribute('data-disabled'), part).toBe(false);
            // The focus is in the sub-panel, so none of these rows is highlighted: the library
            // writes no attribute at all, and the forged one is gone with it.
            expect(el?.hasAttribute('data-highlighted'), part).toBe(false);
            // The roving focus writes 0 on the row it last focused and -1 on the others.
            expect(['0', '-1'], part).toContain(el?.getAttribute('tabindex'));
        }
    });

    it('lets the library mark a highlighted row, whatever a consumer passed', async () => {
        render(
            <Everything
                extra={(part) =>
                    part === 'item' ? { 'data-highlighted': undefined, 'data-testid': part } : {}
                }
            />,
        );
        await settle();
        const item = at('item');
        expect(item?.hasAttribute('data-highlighted')).toBe(false);
        pointerMove(item);
        await settle();
        expect(item?.getAttribute('data-highlighted')).toBe('');
    });

    it('does not let an undefined consumer value erase what a row or a panel reports', async () => {
        render(
            <Everything
                extra={(part) => ({ role: undefined, id: undefined, 'data-testid': part })}
            />,
        );
        await openTheSub();
        expect(at('item')?.getAttribute('role')).toBe('menuitem');
        expect(at('content')?.getAttribute('role')).toBe('menu');
        expect(at('separator')?.getAttribute('role')).toBe('separator');
        expect(at('group')?.getAttribute('role')).toBe('group');
        expect(at('sub-trigger')?.id).not.toBe('');
        expect(at('sub-content')?.getAttribute('aria-labelledby')).toBe(at('sub-trigger')?.id);
        expect(at('label')?.id).not.toBe('');
    });

    it('does not let a consumer overwrite what a separator reports', async () => {
        render(
            <Everything
                extra={(part) =>
                    part === 'separator'
                        ? { role: 'none', 'aria-orientation': 'vertical', 'data-testid': part }
                        : {}
                }
            />,
        );
        await settle();
        expect(at('separator')?.getAttribute('role')).toBe('separator');
        expect(at('separator')?.getAttribute('aria-orientation')).toBe('horizontal');
    });

    it('forwards the library’s own panel props, such as the Escape handler', async () => {
        let escapes = 0;
        await mountMenu({
            content: {
                onEscapeKeyDown: (event: KeyboardEvent) => {
                    escapes += 1;
                    event.preventDefault();
                },
            },
        });
        await press(panel(), 'Escape');
        expect(escapes).toBe(1);
        expect(panel()).not.toBeNull();
    });
});

// With asChild the library merges the child's props over its own, so a child's attribute of one
// of the library's names would win, and a child's undefined would erase the library's value. Each
// part that keeps asChild takes those names off the child as well as off its own props.
describe('what an asChild child passes in', () => {
    // The child is rebuilt, and one with no key must be rebuilt with none: React turns a
    // `key: null` into the key "null", so a child keyed "null" would pass for the same element
    // and keep the first one's state.
    it('gives a child with no key no key, so it is not the child keyed "null"', async () => {
        function Counted(props: Record<string, unknown>) {
            const [count, setCount] = useState(0);
            return (
                <button
                    type="button"
                    {...props}
                    data-count={count}
                    onDoubleClick={() => setCount((n) => n + 1)}
                />
            );
        }
        const menu = (keyed: boolean) => (
            <MenuRoot defaultOpen modal={false}>
                <MenuTrigger asChild>
                    {keyed ? <Counted key="null" data-testid="t" /> : <Counted data-testid="t" />}
                </MenuTrigger>
                <MenuContent>
                    <MenuItem asChild>
                        {keyed ? (
                            <Counted key="null" data-testid="r" />
                        ) : (
                            <Counted data-testid="r" />
                        )}
                    </MenuItem>
                </MenuContent>
            </MenuRoot>
        );
        const { rerender } = render(menu(false));
        await settle();
        fireEvent.doubleClick(at('t')!);
        fireEvent.doubleClick(at('r')!);
        expect([at('t')?.getAttribute('data-count'), at('r')?.getAttribute('data-count')]).toEqual([
            '1',
            '1',
        ]);
        rerender(menu(true));
        await settle();
        expect([at('t')?.getAttribute('data-count'), at('r')?.getAttribute('data-count')]).toEqual([
            '0',
            '0',
        ]);
    });

    it('keeps a row a menu item whatever its child says', async () => {
        render(
            <MenuRoot defaultOpen modal={false}>
                <MenuTrigger>open</MenuTrigger>
                <MenuContent>
                    <MenuItem asChild>
                        <a
                            href="#bench"
                            data-testid="link"
                            role="link"
                            aria-disabled="true"
                            data-disabled="mine"
                            data-highlighted="mine"
                            tabIndex={5}
                        >
                            Open the bench
                        </a>
                    </MenuItem>
                </MenuContent>
            </MenuRoot>,
        );
        await settle();
        const link = at('link');
        expect(link?.tagName).toBe('A');
        expect(link?.getAttribute('href')).toBe('#bench');
        expect(link?.getAttribute('role')).toBe('menuitem');
        expect(link?.hasAttribute('aria-disabled')).toBe(false);
        expect(link?.hasAttribute('data-disabled')).toBe(false);
        expect(link?.getAttribute('data-highlighted')).not.toBe('mine');
        expect(['0', '-1']).toContain(link?.getAttribute('tabindex'));
        expect(link?.getAttribute('data-slot')).toBe('menu-item');
    });

    it('keeps a disabled row disabled when its child passes the state as undefined', async () => {
        render(
            <MenuRoot defaultOpen modal={false}>
                <MenuTrigger>open</MenuTrigger>
                <MenuContent>
                    <MenuItem asChild disabled>
                        <a
                            href="#rack"
                            data-testid="link"
                            role={undefined}
                            aria-disabled={undefined}
                            data-disabled={undefined}
                        >
                            Open the rack
                        </a>
                    </MenuItem>
                </MenuContent>
            </MenuRoot>,
        );
        await settle();
        const link = at('link');
        expect(link?.getAttribute('role')).toBe('menuitem');
        expect(link?.getAttribute('aria-disabled')).toBe('true');
        expect(link?.hasAttribute('data-disabled')).toBe(true);
        expect(tokens(link)).toContain('data-disabled:opacity-50');
    });

    it('keeps a group, a radio group, a label and a separator what they are', async () => {
        render(
            <MenuRoot defaultOpen modal={false}>
                <MenuTrigger>open</MenuTrigger>
                <MenuContent>
                    <MenuGroup asChild>
                        <div data-testid="group" role="list" aria-labelledby="elsewhere">
                            <MenuLabel asChild>
                                <div data-testid="label" id={undefined}>
                                    Sort by
                                </div>
                            </MenuLabel>
                            <MenuItem>Row</MenuItem>
                        </div>
                    </MenuGroup>
                    <MenuSeparator asChild>
                        <div data-testid="separator" role="none" aria-orientation="vertical" />
                    </MenuSeparator>
                    <MenuRadioGroup value="a" asChild>
                        <div data-testid="radio-group" role={undefined} aria-labelledby="elsewhere">
                            <MenuLabel asChild>
                                <div data-testid="radio-label" id="density-heading">
                                    Density
                                </div>
                            </MenuLabel>
                            <MenuRadioItem value="a">A</MenuRadioItem>
                        </div>
                    </MenuRadioGroup>
                </MenuContent>
            </MenuRoot>,
        );
        await settle();
        expect(at('group')?.getAttribute('role')).toBe('group');
        expect(at('label')?.id).not.toBe('');
        expect(at('group')?.getAttribute('aria-labelledby')).toBe(at('label')?.id);
        expect(at('separator')?.getAttribute('role')).toBe('separator');
        expect(at('separator')?.getAttribute('aria-orientation')).toBe('horizontal');
        expect(at('radio-group')?.getAttribute('role')).toBe('group');
        // A child's own id is the label's id, and the group follows it.
        expect(at('radio-label')?.id).toBe('density-heading');
        expect(at('radio-group')?.getAttribute('aria-labelledby')).toBe('density-heading');
    });

    it('keeps a panel and a sub-panel a menu whatever their child says', async () => {
        const forged = { role: 'dialog', 'data-state': 'mine', 'aria-labelledby': 'elsewhere' };
        render(
            <MenuRoot defaultOpen modal={false}>
                <MenuTrigger data-testid="trigger">open</MenuTrigger>
                <MenuContent asChild>
                    <div data-testid="content" {...forged}>
                        <MenuSub>
                            <MenuSubTrigger data-testid="sub-trigger">More</MenuSubTrigger>
                            <MenuSubContent asChild>
                                <div data-testid="sub-content" {...forged} id={undefined}>
                                    <MenuItem>Deep</MenuItem>
                                </div>
                            </MenuSubContent>
                        </MenuSub>
                    </div>
                </MenuContent>
            </MenuRoot>,
        );
        await settle();
        const trigger = at('sub-trigger');
        trigger?.focus();
        await press(trigger, 'ArrowRight');
        expect(at('content')?.getAttribute('role')).toBe('menu');
        expect(at('content')?.getAttribute('data-state')).toBe('open');
        expect(at('content')?.getAttribute('aria-labelledby')).toBe(at('trigger')?.id);
        expect(at('sub-content')?.getAttribute('role')).toBe('menu');
        expect(at('sub-content')?.getAttribute('data-state')).toBe('open');
        expect(at('sub-content')?.id).not.toBe('');
        expect(at('sub-content')?.getAttribute('aria-labelledby')).toBe(at('sub-trigger')?.id);
    });
});

// ADR 0024: a panel and a sub-panel are each portalled to the end of `body`, and each stops its
// events there, as the Vue family's teleported panels are outside every element above them for
// their listeners too.
describe('events from inside a panel', () => {
    it('reach no React ancestor outside the menu', async () => {
        const outer = { onClick: vi.fn(), onKeyDown: vi.fn(), onPointerDown: vi.fn() };
        render(
            <div {...outer}>
                <MenuRoot defaultOpen modal={false}>
                    <MenuTrigger>open</MenuTrigger>
                    <MenuContent>
                        <MenuItem data-testid="row">Rename</MenuItem>
                    </MenuContent>
                </MenuRoot>
            </div>,
        );
        await settle();
        fireEvent.pointerDown(row()!, { button: 0, pointerType: 'mouse' });
        fireEvent.keyDown(row()!, { key: 'ArrowDown' });
        fireEvent.click(row()!);
        expect(outer.onClick).not.toHaveBeenCalled();
        expect(outer.onKeyDown).not.toHaveBeenCalled();
        expect(outer.onPointerDown).not.toHaveBeenCalled();
    });

    it('still reach a handler given to the panel itself', async () => {
        const onKeyDown = vi.fn();
        const onClick = vi.fn();
        await mountMenu({ content: { onKeyDown, onClick } });
        fireEvent.keyDown(row()!, { key: 'x' });
        fireEvent.click(row()!);
        expect(onKeyDown).toHaveBeenCalledTimes(1);
        expect(onClick).toHaveBeenCalledTimes(1);
    });

    // The sub-panel stops every event but focus and blur (ADR 0024): the engine clears the menu's
    // typeahead when a node outside the menu panel loses focus, and it hears that from a
    // sub-row's blur reaching the menu panel along the component tree.
    it('from a sub-panel stop at it, but for focus and blur, which stop at the menu panel', async () => {
        const outside = { onKeyDown: vi.fn(), onClick: vi.fn(), onFocus: vi.fn(), onBlur: vi.fn() };
        const wrapping = {
            onKeyDown: vi.fn(),
            onClick: vi.fn(),
            onFocus: vi.fn(),
            onBlur: vi.fn(),
        };
        const panelOwn = {
            onKeyDown: vi.fn(),
            onClick: vi.fn(),
            onFocus: vi.fn(),
            onBlur: vi.fn(),
        };
        const subKeys = vi.fn();
        render(
            <div {...outside}>
                <MenuRoot modal={false}>
                    <MenuTrigger asChild>
                        <button type="button" data-testid="root-trigger">
                            Actions
                        </button>
                    </MenuTrigger>
                    <MenuContent {...panelOwn}>
                        <MenuItem data-testid="root-row">Rename</MenuItem>
                        <div {...wrapping}>
                            <MenuSub>
                                <MenuSubTrigger data-testid="sub-trigger">Move to</MenuSubTrigger>
                                <MenuSubContent data-testid="sub-panel" onKeyDown={subKeys}>
                                    <MenuItem data-testid="sub-row">Bench one</MenuItem>
                                    <MenuItem data-testid="sub-row-2">Bench two</MenuItem>
                                </MenuSubContent>
                            </MenuSub>
                        </div>
                    </MenuContent>
                </MenuRoot>
            </div>,
        );
        await settle();
        at('root-trigger')?.focus();
        await press(at('root-trigger'), 'Enter');
        at('sub-trigger')?.focus();
        await press(at('sub-trigger'), 'ArrowRight');
        for (const spy of [
            ...Object.values(outside),
            ...Object.values(wrapping),
            ...Object.values(panelOwn),
        ]) {
            spy.mockClear();
        }

        // ArrowDown moves the focus from one sub-row to the next: a key, a blur and a focus.
        await press(document.activeElement, 'ArrowDown');
        expect(document.activeElement).toBe(at('sub-row-2'));
        fireEvent.click(at('sub-row-2')!);
        expect(subKeys).toHaveBeenCalledTimes(1);
        for (const spies of [wrapping, panelOwn]) {
            expect(spies.onKeyDown).not.toHaveBeenCalled();
            expect(spies.onClick).not.toHaveBeenCalled();
            expect(spies.onBlur).toHaveBeenCalled();
            expect(spies.onFocus).toHaveBeenCalled();
        }
        for (const spy of Object.values(outside)) expect(spy).not.toHaveBeenCalled();
    });

    it('keeps the menu’s typeahead fresh after a trip into a sub-panel and straight back', async () => {
        await mountCascade();
        await openByKeyboard();
        // "M" lands on the sub-trigger and leaves "m" in the menu's search, which lasts a
        // second; ArrowRight, ArrowDown and ArrowLeft are not typed, so they do not end it.
        await press(document.activeElement, 'm');
        expect(document.activeElement).toBe(at('sub-trigger'));
        await press(document.activeElement, 'ArrowRight');
        await press(document.activeElement, 'ArrowLeft');
        expect(document.activeElement).toBe(at('sub-trigger'));
        // The focus leaving the sub-panel cleared it, so "r" is a search of its own.
        await press(document.activeElement, 'r');
        expect(document.activeElement).toBe(at('root-row'));
    });
});

describe('menuTriggerOf', () => {
    it('reads the root trigger through a panel’s name', () => {
        document.body.innerHTML =
            '<button id="t">Actions</button>' +
            '<div role="menu" aria-labelledby="t"><div role="menuitem" id="r">Edit</div></div>';
        expect(menuTriggerOf(document.getElementById('r'))).toBe(document.getElementById('t'));
    });

    it('returns null for a row in no panel, or a name that does not resolve', () => {
        document.body.innerHTML =
            '<div id="loose">Edit</div>' +
            '<div role="menu" aria-labelledby="missing"><div id="r">Edit</div></div>';
        expect(menuTriggerOf(document.getElementById('loose'))).toBeNull();
        expect(menuTriggerOf(document.getElementById('r'))).toBeNull();
    });

    // A consumer's own `role="menu"` named by an element inside itself: the name resolves back
    // into the same panel on every step. Without the guard the walk never ends; reddened by
    // removing it, which hangs the suite.
    it('ends a walk that comes back to an element it has visited', () => {
        document.body.innerHTML =
            '<div role="menu" aria-labelledby="own"><span id="own">Menu</span>' +
            '<div id="r">Edit</div></div>';
        expect(menuTriggerOf(document.getElementById('r'))).toBe(document.getElementById('own'));
    });
});

describe('MenuContent types', () => {
    it('takes none of the keys the engine writes and the part removes', () => {
        const written: Partial<ComponentProps<typeof MenuContent>>[] = [
            { lang: 'en' },
            // @ts-expect-error — the engine writes the panel's `id`, which the trigger names
            { id: 'job-actions' },
            // @ts-expect-error — the engine names the panel by its trigger
            { 'aria-labelledby': 'job-actions-trigger' },
            // @ts-expect-error — the engine writes the panel's orientation
            { 'aria-orientation': 'horizontal' },
            // @ts-expect-error — the engine writes `role="menu"` on the panel
            { role: 'listbox' },
            // @ts-expect-error — the engine writes `tabIndex={-1}` on the panel
            { tabIndex: 0 },
            // @ts-expect-error — the engine writes the root's `dir` on the panel
            { dir: 'rtl' },
        ];
        expect(written).toHaveLength(7);
    });
});

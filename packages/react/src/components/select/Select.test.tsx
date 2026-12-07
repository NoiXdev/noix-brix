import { useState, type ReactNode } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { Select } from './Select';
import { SelectContent } from './SelectContent';
import { SelectGroup } from './SelectGroup';
import { SelectItem } from './SelectItem';
import { SelectItemText } from './SelectItemText';
import { SelectLabel } from './SelectLabel';
import { SelectSeparator } from './SelectSeparator';
import { SelectTrigger } from './SelectTrigger';
import { SelectValue } from './SelectValue';

installDomShims();

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    document.body.innerHTML = '';
});

/**
 * The engine mounts the list on a layout effect, positions it, focuses the chosen option and
 * unmounts it again on another turn. Twenty milliseconds covers all of it.
 */
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

const trigger = (): HTMLButtonElement =>
    document.querySelector<HTMLButtonElement>('[data-slot="select-trigger"]')!;
const content = (): HTMLElement | null =>
    document.querySelector<HTMLElement>('[data-slot="select-content"]');
const options = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[role="option"]')];
const option = (label: string): HTMLElement =>
    options().find((o) => o.textContent?.includes(label))!;
const tokens = (el: Element): string[] => el.className.split(/\s+/).filter(Boolean);

/**
 * A primary-button press on the trigger, the way the engine opens by pointer: on pointer DOWN,
 * not on the click that follows (`pointerType: 'mouse'` is what it asks for, and a touch press
 * opens on the click instead).
 */
async function openByPointer(): Promise<void> {
    fireEvent.pointerDown(trigger(), { button: 0, ctrlKey: false, pointerType: 'mouse' });
    await settle();
}

async function press(key: string, target: Element = trigger()): Promise<void> {
    fireEvent.keyDown(target, { key });
    await settle();
}

interface Fixture {
    selectProps?: Partial<Parameters<typeof Select>[0]>;
    triggerProps?: Partial<Parameters<typeof SelectTrigger>[0]>;
    contentProps?: Partial<Parameters<typeof SelectContent>[0]>;
    valueProps?: Partial<Parameters<typeof SelectValue>[0]>;
    children?: ReactNode;
}

const PRIORITIES = (
    <>
        <SelectItem value="low">Low</SelectItem>
        <SelectItem value="normal">Normal</SelectItem>
        <SelectItem value="urgent">Urgent</SelectItem>
    </>
);

function Fixed({
    selectProps,
    triggerProps,
    contentProps,
    valueProps,
    children = PRIORITIES,
}: Fixture) {
    return (
        <Select {...selectProps}>
            <SelectTrigger aria-label="Priority" {...triggerProps}>
                <SelectValue placeholder="Job priority" {...valueProps} />
            </SelectTrigger>
            <SelectContent {...contentProps}>{children}</SelectContent>
        </Select>
    );
}

describe('Select', () => {
    it('renders a trigger with a placeholder', () => {
        render(<Fixed />);
        expect(trigger().textContent).toContain('Job priority');
        expect(trigger().hasAttribute('data-placeholder')).toBe(true);
    });

    it('draws the focus ring from the ring role, with a gap, and an edge that shows', () => {
        render(<Fixed />);
        // A list of tokens, so these are exact matches and a halved `focus-visible:ring-ring/50`
        // is not one of them. The filter says so out loud.
        const classes = tokens(trigger());
        expect(classes).toContain('focus-visible:ring-ring');
        expect(classes).toContain('focus-visible:ring-2');
        expect(classes).toContain('focus-visible:ring-offset-2');
        expect(classes).toContain('focus-visible:ring-offset-background');
        expect(classes).toContain('focus-visible:border-ring');
        expect(classes).toContain('border-muted-foreground');
        expect(classes).not.toContain('border-input');
        expect(classes.filter((c) => c.includes('ring-ring/'))).toEqual([]);
    });

    it('names a role once rather than a rung per mode', () => {
        const { container } = render(<Fixed />);
        const html = container.innerHTML;
        expect(html).not.toMatch(/teal|orange/);
        expect(html).not.toContain('dark:focus-visible:ring');
        // Halving the invalid edge in dark measured 2.37-2.98:1 against the page, under the 3:1 an
        // edge needs, so the invalid edge keeps its full strength in both modes.
        expect(html).not.toContain('dark:aria-invalid:border-destructive');
        expect(html).toContain('aria-invalid:border-destructive');
    });

    it('draws the invalid recipe: a full-strength edge and the halo pair', () => {
        render(<Fixed triggerProps={{ 'aria-invalid': true }} />);
        const classes = tokens(trigger());
        expect(trigger().getAttribute('aria-invalid')).toBe('true');
        for (const wanted of [
            'aria-invalid:border-destructive',
            'aria-invalid:ring-3',
            'aria-invalid:ring-destructive/20',
            'dark:aria-invalid:ring-destructive/40',
        ]) {
            expect(classes).toContain(wanted);
        }
        expect(classes.filter((c) => c.includes('border-destructive/'))).toEqual([]);
    });

    it('draws the disabled recipe and keeps a disabled select shut', async () => {
        render(<Fixed selectProps={{ disabled: true }} />);
        expect(trigger().disabled).toBe(true);
        expect(trigger().hasAttribute('data-disabled')).toBe(true);
        expect(tokens(trigger())).toContain('disabled:opacity-50');
        expect(tokens(trigger())).toContain('disabled:cursor-not-allowed');
        await openByPointer();
        expect(content()).toBeNull();
    });

    it('takes its disabled state from the trigger as well', async () => {
        render(<Fixed triggerProps={{ disabled: true }} />);
        expect(trigger().disabled).toBe(true);
        await press('Enter');
        expect(content()).toBeNull();
    });

    it('has two heights, named by data-size, the default one when none is given', () => {
        render(
            <>
                <Fixed />
                <Fixed triggerProps={{ size: 'sm', 'aria-label': 'Small' }} />
            </>,
        );
        const [plain, small] = [
            ...document.querySelectorAll<HTMLElement>('[data-slot="select-trigger"]'),
        ];
        expect(plain!.getAttribute('data-size')).toBe('default');
        expect(small!.getAttribute('data-size')).toBe('sm');
        expect(tokens(plain!)).toContain('data-[size=default]:h-8');
        expect(tokens(plain!)).toContain('data-[size=sm]:h-7');
        // `size` is a prop, not an attribute of the DOM button.
        expect(plain!.hasAttribute('size')).toBe(false);
    });

    it('paints the keyboard highlight as a ring as well as a wash', async () => {
        // A wash alone measured 1.1-1.3:1 against the list, which is not a highlight.
        render(<Fixed selectProps={{ open: true }} />);
        await settle();
        const classes = tokens(options()[0]!);
        expect(classes).toContain('focus:bg-accent');
        expect(classes).toContain('focus:text-accent-foreground');
        expect(classes).toContain('focus:ring-2');
        expect(classes).toContain('focus:ring-inset');
        expect(classes).toContain('focus:ring-ring');
    });

    it("renders the package's own item-text wrapper inside an option", async () => {
        render(
            <Fixed selectProps={{ open: true }}>
                <SelectItem value="a">A</SelectItem>
            </Fixed>,
        );
        await settle();
        const text = document.querySelector('[role="option"] [data-slot="select-item-text"]');
        expect(text).not.toBeNull();
        expect(text!.textContent).toBe('A');
    });

    it('lets a consumer replace the glyph it draws', () => {
        render(
            <Select>
                <SelectTrigger icon={<svg data-testid="mine" />} />
            </Select>,
        );
        expect(document.querySelector('[data-testid="mine"]')).not.toBeNull();
        expect(trigger().querySelectorAll('svg')).toHaveLength(1);
    });

    it('draws its own chevron on the trigger by default', () => {
        render(<Fixed />);
        expect(trigger().querySelectorAll('svg')).toHaveLength(1);
        expect(trigger().querySelector('svg path')).not.toBeNull();
    });

    it('marks the chosen option with the package tick, and nothing else', async () => {
        render(
            <Fixed selectProps={{ value: 'fixed', open: true }}>
                <SelectGroup>
                    <SelectLabel>Repair status</SelectLabel>
                    <SelectItem value="fixed">Fixed</SelectItem>
                    <SelectItem value="waiting">Waiting for parts</SelectItem>
                </SelectGroup>
                <SelectSeparator />
            </Fixed>,
        );
        await settle();
        expect(options()).toHaveLength(2);
        expect(document.body.textContent).toContain('Repair status');
        // Only the chosen option draws a tick, and it is the package's own: one svg, one path.
        expect(options()[0]!.querySelectorAll('svg')).toHaveLength(1);
        expect(options()[0]!.querySelectorAll('svg path')).toHaveLength(1);
        expect(options()[1]!.querySelectorAll('svg')).toHaveLength(0);
    });

    it('lets a consumer replace the tick rather than add a second one', async () => {
        render(
            <Fixed selectProps={{ value: 'fixed', open: true }}>
                <SelectItem value="fixed" indicatorIcon={<svg data-testid="mine" />}>
                    Fixed
                </SelectItem>
            </Fixed>,
        );
        await settle();
        const chosen = options()[0]!;
        expect(chosen.querySelector('[data-testid="mine"]')).not.toBeNull();
        expect(chosen.querySelectorAll('svg')).toHaveLength(1);
        expect(chosen.querySelector('svg path')).toBeNull();
    });

    it('shows the chosen option in the trigger while the list is shut', () => {
        render(<Fixed selectProps={{ value: 'normal' }} />);
        expect(trigger().textContent).toContain('Normal');
        expect(trigger().hasAttribute('data-placeholder')).toBe(false);
        expect(content()).toBeNull();
    });
});

describe('Select, the state it keeps', () => {
    it('keeps its own value and open state, and starts from the defaults', async () => {
        const seen: string[] = [];
        render(
            <Fixed
                selectProps={{
                    defaultValue: 'low',
                    defaultOpen: true,
                    onValueChange: (value) => seen.push(value),
                }}
            />,
        );
        await settle();
        expect(content()).not.toBeNull();
        expect(trigger().textContent).toContain('Low');

        fireEvent.click(option('Urgent'));
        await settle();
        expect(seen).toEqual(['urgent']);
        expect(trigger().textContent).toContain('Urgent');
        expect(content()).toBeNull();
    });

    it('is the caller that owns the value when one is given', async () => {
        const seen: string[] = [];
        render(
            <Fixed selectProps={{ value: 'low', onValueChange: (value) => seen.push(value) }} />,
        );
        await press('ArrowDown');
        fireEvent.click(option('Normal'));
        await settle();
        expect(seen).toEqual(['normal']);
        expect(trigger().textContent).toContain('Low');
    });

    it('reports the open state, and the caller that owns it keeps the list shut', async () => {
        const seen: boolean[] = [];
        render(<Fixed selectProps={{ open: false, onOpenChange: (open) => seen.push(open) }} />);
        await openByPointer();
        expect(seen).toEqual([true]);
        expect(content()).toBeNull();
    });

    describe('a value the caller clears', () => {
        // A root that has once been given a defined value stays the caller's: a later
        // `undefined` is "nothing chosen", never a return to the state it kept of its own.
        function Clearable({ defaultValue }: { defaultValue?: string }) {
            const [value, setValue] = useState<string>();
            return (
                <>
                    <Fixed selectProps={{ value, defaultValue, onValueChange: setValue }} />
                    <button
                        type="button"
                        data-testid="set-normal"
                        onClick={() => setValue('normal')}
                    >
                        normal
                    </button>
                    <button type="button" data-testid="clear" onClick={() => setValue(undefined)}>
                        clear
                    </button>
                </>
            );
        }
        const pressButton = async (id: string) => {
            fireEvent.click(document.querySelector(`[data-testid="${id}"]`)!);
            await settle();
        };

        it('shows the placeholder again once a chosen value is cleared', async () => {
            render(<Clearable />);
            await press('Enter');
            fireEvent.click(option('Urgent'));
            await settle();
            expect(trigger().textContent).toContain('Urgent');

            await pressButton('clear');
            expect(trigger().hasAttribute('data-placeholder')).toBe(true);
            expect(trigger().textContent).toContain('Job priority');
            expect(trigger().textContent).not.toContain('Urgent');
        });

        it('follows a value that arrives after a first render without one, and its clearing', async () => {
            // The default is what the select keeps of its own; once the caller has given a
            // value, clearing it shows the placeholder rather than falling back to that default.
            render(<Clearable defaultValue="urgent" />);
            expect(trigger().textContent).toContain('Urgent');

            await pressButton('set-normal');
            expect(trigger().textContent).toContain('Normal');

            await press('Enter');
            fireEvent.click(option('Low'));
            await settle();
            expect(trigger().textContent).toContain('Low');

            await pressButton('clear');
            expect(trigger().hasAttribute('data-placeholder')).toBe(true);
            expect(trigger().textContent).not.toContain('Low');
            expect(trigger().textContent).not.toContain('Urgent');
        });

        it('keeps its own value while it has never been given one', async () => {
            const seen: string[] = [];
            const { rerender } = render(
                <Fixed
                    selectProps={{
                        value: undefined,
                        defaultValue: 'low',
                        onValueChange: (v) => seen.push(v),
                    }}
                />,
            );
            expect(trigger().textContent).toContain('Low');
            await press('Enter');
            fireEvent.click(option('Urgent'));
            await settle();
            rerender(
                <Fixed
                    selectProps={{
                        value: undefined,
                        defaultValue: 'low',
                        onValueChange: (v) => seen.push(v),
                    }}
                />,
            );
            expect(seen).toEqual(['urgent']);
            expect(trigger().textContent).toContain('Urgent');
        });
    });

    it('hands its value and open state to a render function', async () => {
        const seen: { value: string | undefined; open: boolean }[] = [];
        render(
            <Select defaultValue="low">
                {(state) => {
                    seen.push(state);
                    return (
                        <>
                            <SelectTrigger aria-label="Priority">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>{PRIORITIES}</SelectContent>
                        </>
                    );
                }}
            </Select>,
        );
        expect(seen[0]).toEqual({ value: 'low', open: false });
        await openByPointer();
        expect(seen.at(-1)).toEqual({ value: 'low', open: true });
    });
});

describe('Select, keyboard', () => {
    it.each(['Enter', ' ', 'ArrowDown', 'ArrowUp'])('opens on %j', async (key) => {
        render(<Fixed />);
        await press(key);
        expect(content()).not.toBeNull();
        expect(trigger().getAttribute('aria-expanded')).toBe('true');
    });

    it('opens by pointer on the press, and a modified press does not open it', async () => {
        render(<Fixed />);
        fireEvent.pointerDown(trigger(), { button: 0, ctrlKey: true, pointerType: 'mouse' });
        await settle();
        expect(content()).toBeNull();
        await openByPointer();
        expect(content()).not.toBeNull();
    });

    it('opens on the click of a touch press, which has no pointer down to open on', async () => {
        render(<Fixed />);
        fireEvent.pointerDown(trigger(), { button: 0, pointerType: 'touch' });
        expect(content()).toBeNull();
        fireEvent.click(trigger());
        await settle();
        expect(content()).not.toBeNull();
    });

    it('lands on the chosen option, moves with the arrows, chooses with Enter and closes', async () => {
        const seen: string[] = [];
        render(
            <Fixed selectProps={{ defaultValue: 'normal', onValueChange: (v) => seen.push(v) }} />,
        );
        await press('Enter');
        expect(document.activeElement).toBe(option('Normal'));
        expect(option('Normal').hasAttribute('data-highlighted')).toBe(true);

        await press('ArrowDown', option('Normal'));
        expect(document.activeElement).toBe(option('Urgent'));
        // The listbox clamps: at the last option ArrowDown stays put.
        await press('ArrowDown', option('Urgent'));
        expect(document.activeElement).toBe(option('Urgent'));

        await press('Home', option('Urgent'));
        expect(document.activeElement).toBe(option('Low'));
        await press('End', option('Low'));
        expect(document.activeElement).toBe(option('Urgent'));

        await press('Enter', option('Urgent'));
        expect(seen).toEqual(['urgent']);
        expect(content()).toBeNull();
        expect(document.activeElement).toBe(trigger());
    });

    it('chooses with Space on a highlighted option', async () => {
        const seen: string[] = [];
        render(<Fixed selectProps={{ defaultValue: 'low', onValueChange: (v) => seen.push(v) }} />);
        await press('Enter');
        await press(' ', option('Low'));
        expect(content()).toBeNull();
        // The chosen option was the one already chosen: nothing changes, so nothing is reported.
        expect(seen).toEqual([]);
    });

    it('closes on Escape and hands focus back to the trigger', async () => {
        render(<Fixed />);
        await press('Enter');
        expect(content()).not.toBeNull();
        fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
        await settle();
        expect(content()).toBeNull();
        expect(document.activeElement).toBe(trigger());
    });

    // A DIFFERENCE FROM THE VUE FAMILY (ADR 0023): the library writes `aria-selected` on the
    // chosen option only while it holds the focus; reka writes it on the chosen one throughout.
    it('reports the chosen option as selected only while it holds the focus', async () => {
        render(<Fixed selectProps={{ defaultValue: 'normal', open: true }} />);
        await settle();
        expect(document.activeElement).toBe(option('Normal'));
        expect(option('Normal').getAttribute('aria-selected')).toBe('true');

        fireEvent.pointerMove(option('Urgent'), { pointerType: 'mouse' });
        expect(document.activeElement).toBe(option('Urgent'));
        expect(option('Normal').getAttribute('data-state')).toBe('checked');
        expect(option('Normal').getAttribute('aria-selected')).toBe('false');
        expect(option('Urgent').getAttribute('aria-selected')).toBe('false');
    });

    it('moves the highlight to the pointer, by real focus', async () => {
        render(<Fixed selectProps={{ open: true }} />);
        await settle();
        fireEvent.pointerMove(option('Urgent'), { pointerType: 'mouse' });
        expect(option('Urgent').hasAttribute('data-highlighted')).toBe(true);
        expect(document.activeElement).toBe(option('Urgent'));
        expect(option('Low').hasAttribute('data-highlighted')).toBe(false);
    });

    it('chooses by mouse on the release, not on the press', async () => {
        const seen: string[] = [];
        render(<Fixed selectProps={{ onValueChange: (v) => seen.push(v) }} />);
        await openByPointer();
        // The release that ends the press which opened the list is the engine's to swallow: it
        // must not choose whatever the list opened under the pointer.
        fireEvent.pointerUp(option('Normal'), { pointerType: 'mouse' });
        await settle();
        expect(seen).toEqual([]);
        fireEvent.pointerDown(option('Normal'), { pointerType: 'mouse' });
        expect(seen).toEqual([]);
        fireEvent.pointerUp(option('Normal'), { pointerType: 'mouse' });
        await settle();
        expect(seen).toEqual(['normal']);
    });

    it('jumps to an option by its first letters while the list is shut', async () => {
        const seen: string[] = [];
        render(<Fixed selectProps={{ onValueChange: (v) => seen.push(v) }} />);
        await press('u');
        expect(seen).toEqual(['urgent']);
        expect(content()).toBeNull();
    });

    it('jumps to an option by its first letters while the list is open', async () => {
        render(<Fixed selectProps={{ open: true }} />);
        await settle();
        await press('n', content()!);
        expect(document.activeElement).toBe(option('Normal'));
    });
});

describe('Select, dismissal', () => {
    it('closes the open list on a press outside it', async () => {
        const seen: boolean[] = [];
        render(
            <div>
                <Fixed selectProps={{ onOpenChange: (open) => seen.push(open) }} />
                <button type="button" id="outside">
                    outside
                </button>
            </div>,
        );
        await press('Enter');
        expect(content()).not.toBeNull();

        const outside = document.getElementById('outside')!;
        fireEvent.pointerDown(outside, { button: 0, pointerType: 'mouse' });
        fireEvent.pointerUp(outside, { button: 0, pointerType: 'mouse' });
        fireEvent.click(outside);
        await settle();
        expect(seen).toEqual([true, false]);
        expect(content()).toBeNull();
    });
});

describe('Select, options, groups and labels', () => {
    it('keeps a disabled option out of reach and out of the choice', async () => {
        const seen: string[] = [];
        render(
            <Fixed selectProps={{ onValueChange: (v) => seen.push(v) }}>
                <SelectItem value="low">Low</SelectItem>
                <SelectItem value="normal" disabled>
                    Normal
                </SelectItem>
                <SelectItem value="urgent">Urgent</SelectItem>
            </Fixed>,
        );
        await press('Enter');
        const disabled = option('Normal');
        expect(disabled.hasAttribute('data-disabled')).toBe(true);
        expect(disabled.getAttribute('aria-disabled')).toBe('true');
        expect(tokens(disabled)).toContain('data-[disabled]:opacity-50');
        expect(tokens(disabled)).toContain('data-[disabled]:pointer-events-none');

        fireEvent.click(disabled);
        await settle();
        expect(seen).toEqual([]);
        expect(content()).not.toBeNull();

        // The arrows walk past it.
        await press('ArrowDown', option('Low'));
        expect(document.activeElement).toBe(option('Urgent'));
    });

    it('draws a group with its label, named by it, and a separator that is hidden from readers', async () => {
        render(
            <Fixed selectProps={{ open: true }}>
                <SelectGroup>
                    <SelectLabel>On the bench today</SelectLabel>
                    <SelectItem value="ines">Ines Carvalho</SelectItem>
                </SelectGroup>
                <SelectSeparator />
                <SelectGroup>
                    <SelectLabel>Off today</SelectLabel>
                    <SelectItem value="priya">Priya Nair</SelectItem>
                </SelectGroup>
            </Fixed>,
        );
        await settle();
        const groups = [...document.querySelectorAll<HTMLElement>('[data-slot="select-group"]')];
        expect(groups).toHaveLength(2);
        expect(groups[0]!.getAttribute('role')).toBe('group');
        const label = groups[0]!.querySelector<HTMLElement>('[data-slot="select-label"]')!;
        expect(label.textContent).toBe('On the bench today');
        expect(groups[0]!.getAttribute('aria-labelledby')).toBe(label.id);
        expect(tokens(groups[0]!)).toEqual(expect.arrayContaining(['scroll-my-1', 'p-1']));
        expect(tokens(label)).toEqual(
            expect.arrayContaining(['text-muted-foreground', 'px-1.5', 'py-1', 'text-xs']),
        );
        const separator = document.querySelector('[data-slot="select-separator"]')!;
        expect(separator.getAttribute('aria-hidden')).toBe('true');
        expect(tokens(separator)).toEqual(
            expect.arrayContaining(['bg-border', '-mx-1', 'my-1', 'h-px', 'pointer-events-none']),
        );
    });
});

describe('Select, the list', () => {
    it('is portalled to the body, not drawn inside the page', async () => {
        const { container } = render(<Fixed selectProps={{ open: true }} />);
        await settle();
        expect(content()).not.toBeNull();
        expect(container.contains(content())).toBe(false);
        expect(content()!.closest('body')).toBe(document.body);
        expect(content()!.getAttribute('role')).toBe('listbox');
    });

    it('sits on the content layer, with the scroll buttons one layer above its rows', async () => {
        render(<Fixed selectProps={{ open: true }} />);
        await settle();
        expect(tokens(content()!)).toContain('z-50');
    });

    it('aligns to the trigger by default and says so on the element', async () => {
        render(<Fixed selectProps={{ open: true }} />);
        await settle();
        expect(content()!.getAttribute('data-align-trigger')).toBe('true');
        expect(tokens(content()!)).toContain('data-[align-trigger=true]:animate-none');
        expect(tokens(content()!)).not.toContain('data-[side=bottom]:translate-y-1');
        const viewport = document.querySelector('[data-radix-select-viewport]')!;
        expect(viewport.getAttribute('data-position')).toBe('item-aligned');
    });

    it('floats under the trigger in popper position, with the nudge that goes with it', async () => {
        render(<Fixed selectProps={{ open: true }} contentProps={{ position: 'popper' }} />);
        await settle();
        expect(content()!.getAttribute('data-align-trigger')).toBe('false');
        for (const nudge of [
            'data-[side=bottom]:translate-y-1',
            'data-[side=left]:-translate-x-1',
            'data-[side=right]:translate-x-1',
            'data-[side=top]:-translate-y-1',
        ]) {
            expect(tokens(content()!)).toContain(nudge);
        }
        expect(content()!.getAttribute('data-side')).toBe('bottom');
        const viewport = document.querySelector('[data-radix-select-viewport]')!;
        expect(viewport.getAttribute('data-position')).toBe('popper');
        expect(tokens(viewport)).toEqual(
            expect.arrayContaining([
                'data-[position=popper]:h-(--reka-select-trigger-height)',
                'data-[position=popper]:w-full',
                'data-[position=popper]:min-w-(--reka-select-trigger-width)',
            ]),
        );
    });

    it('aliases the four custom properties its classes read onto the library names', async () => {
        render(<Fixed selectProps={{ open: true }} contentProps={{ position: 'popper' }} />);
        await settle();
        const style = content()!.style;
        expect(style.getPropertyValue('--reka-select-content-available-height')).toBe(
            'var(--radix-select-content-available-height)',
        );
        expect(style.getPropertyValue('--reka-select-content-transform-origin')).toBe(
            'var(--radix-select-content-transform-origin)',
        );
        expect(style.getPropertyValue('--reka-select-trigger-height')).toBe(
            'var(--radix-select-trigger-height)',
        );
        expect(style.getPropertyValue('--reka-select-trigger-width')).toBe(
            'var(--radix-select-trigger-width)',
        );
        // The element that carries the alias declares the library's own name as well, so the
        // substitution happens where both exist.
        expect(style.getPropertyValue('--radix-select-trigger-width')).not.toBe('');
    });

    it('merges a consumer style over the aliases instead of replacing them', async () => {
        render(
            <Fixed selectProps={{ open: true }} contentProps={{ style: { maxWidth: '12rem' } }} />,
        );
        await settle();
        expect(content()!.style.maxWidth).toBe('12rem');
        expect(content()!.style.getPropertyValue('--reka-select-trigger-width')).toBe(
            'var(--radix-select-trigger-width)',
        );
    });

    it('draws the list shell from the popover roles', async () => {
        render(<Fixed selectProps={{ open: true }} />);
        await settle();
        expect(tokens(content()!)).toEqual(
            expect.arrayContaining([
                'bg-popover',
                'text-popover-foreground',
                'ring-foreground/10',
                'ring-1',
                'rounded-lg',
                'min-w-36',
                'overflow-y-auto',
                'data-open:animate-in',
                'data-closed:animate-out',
            ]),
        );
        expect(content()!.getAttribute('data-state')).toBe('open');
    });
});

describe('Select, the hidden native select of a form', () => {
    const native = (): HTMLSelectElement | null =>
        document.querySelector<HTMLSelectElement>('select[aria-hidden="true"]');

    it('carries the name, the value and the required flag into the form', async () => {
        const { container } = render(
            <form>
                <Fixed selectProps={{ name: 'priority', required: true, defaultValue: 'normal' }} />
            </form>,
        );
        await settle();
        expect(native()).not.toBeNull();
        expect(native()!.name).toBe('priority');
        expect(native()!.required).toBe(true);
        expect(native()!.tabIndex).toBe(-1);
        expect(native()!.value).toBe('normal');
        const form = container.querySelector('form')!;
        expect(new FormData(form).get('priority')).toBe('normal');
        expect(trigger().getAttribute('aria-required')).toBe('true');
    });

    it('follows a choice into the form data', async () => {
        const { container } = render(
            <form>
                <Fixed selectProps={{ name: 'priority' }} />
            </form>,
        );
        await press('Enter');
        fireEvent.click(option('Urgent'));
        await settle();
        expect(new FormData(container.querySelector('form')!).get('priority')).toBe('urgent');
    });

    it('is disabled with the select, and takes no part in the form data', async () => {
        const { container } = render(
            <form>
                <Fixed selectProps={{ name: 'priority', disabled: true, defaultValue: 'low' }} />
            </form>,
        );
        await settle();
        expect(native()!.disabled).toBe(true);
        expect(new FormData(container.querySelector('form')!).has('priority')).toBe(false);
    });

    // The library's reset listener puts back the value the root was FIRST rendered with and
    // reports it, so a select that started empty and was given a value later resets to ''.
    it('reports the value it was first rendered with when its form is reset', async () => {
        const seen: string[] = [];
        const { container } = render(
            <form>
                <Fixed
                    selectProps={{
                        name: 'priority',
                        defaultValue: 'normal',
                        onValueChange: (v) => seen.push(v),
                    }}
                />
            </form>,
        );
        await press('Enter');
        fireEvent.click(option('Urgent'));
        await settle();
        expect(seen).toEqual(['urgent']);

        act(() => container.querySelector('form')!.reset());
        await settle();
        expect(seen).toEqual(['urgent', 'normal']);
        expect(trigger().textContent).toContain('Normal');
    });

    it('resets to the empty value when it started empty and its value arrived later', async () => {
        const seen: string[] = [];
        const onValueChange = (v: string) => seen.push(v);
        const { container, rerender } = render(
            <form>
                <Fixed selectProps={{ name: 'priority', value: undefined, onValueChange }} />
            </form>,
        );
        rerender(
            <form>
                <Fixed selectProps={{ name: 'priority', value: 'low', onValueChange }} />
            </form>,
        );
        await settle();
        expect(trigger().textContent).toContain('Low');

        act(() => container.querySelector('form')!.reset());
        await settle();
        expect(seen).toEqual(['']);
    });

    it('is not drawn for a select that is not in a form', async () => {
        render(<Fixed selectProps={{ name: 'priority', defaultValue: 'low' }} />);
        await settle();
        expect(native()).toBeNull();
    });
});

describe('Select, an empty-string option and a value that matches nothing', () => {
    // DELIBERATE DIFFERENCE FROM THE VUE FAMILY (ADR 0023). reka throws when an item's value is
    // '' (read in its source). Radix accepts it, and this family keeps that: no guard is added.
    it('accepts an option whose value is empty, unlike the Vue family, which throws on one', async () => {
        const seen: string[] = [];
        render(
            <Fixed selectProps={{ defaultValue: 'low', onValueChange: (v) => seen.push(v) }}>
                <SelectItem value="">No priority</SelectItem>
                <SelectItem value="low">Low</SelectItem>
            </Fixed>,
        );
        await press('Enter');
        expect(options().map((o) => o.textContent)).toEqual(['No priority', 'Low']);
        expect(trigger().hasAttribute('data-placeholder')).toBe(false);

        fireEvent.click(option('No priority'));
        await settle();
        // Choosing it reports the empty string and puts the trigger back on its placeholder.
        expect(seen).toEqual(['']);
        expect(trigger().hasAttribute('data-placeholder')).toBe(true);
        expect(trigger().textContent).toContain('Job priority');
        expect(trigger().textContent).not.toContain('No priority');
    });

    it('treats a controlled empty value as the cleared one, and an unset one as well', () => {
        const { unmount } = render(<Fixed selectProps={{ value: '' }} />);
        expect(trigger().hasAttribute('data-placeholder')).toBe(true);
        expect(trigger().textContent).toContain('Job priority');
        unmount();
        render(<Fixed />);
        expect(trigger().hasAttribute('data-placeholder')).toBe(true);
    });

    // Recorded in ADR 0023 as a kept difference: an option is ticked when its value equals the
    // root's, and the root hands the library '' while nothing is chosen, so the empty option
    // carries the tick while the trigger still shows its placeholder.
    it('draws an empty-valued option chosen while nothing is chosen and the placeholder shows', async () => {
        render(
            <Fixed selectProps={{ open: true }}>
                <SelectItem value="">No priority</SelectItem>
                <SelectItem value="low">Low</SelectItem>
            </Fixed>,
        );
        await settle();
        expect(option('No priority').getAttribute('data-state')).toBe('checked');
        expect(option('No priority').getAttribute('aria-selected')).toBe('true');
        expect(option('Low').getAttribute('data-state')).toBe('unchecked');
        expect(trigger().hasAttribute('data-placeholder')).toBe(true);
        expect(trigger().textContent).toContain('Job priority');
    });

    it('shows nothing, and no placeholder, for a value that matches no option', () => {
        // The Vue family shows the placeholder text here while the trigger is not marked as a
        // placeholder (read in reka's source); this one shows an empty value (ADR 0023).
        render(<Fixed selectProps={{ value: 'no-such-priority' }} />);
        expect(trigger().hasAttribute('data-placeholder')).toBe(false);
        expect(trigger().textContent).toBe('');
        expect(trigger().querySelector('[data-slot="select-value"]')!.textContent).toBe('');
    });
});

describe('Select, what a consumer passes in', () => {
    it('merges a consumer className over the part’s own with tailwind-merge', async () => {
        render(
            <Fixed
                selectProps={{ open: true, value: 'low' }}
                triggerProps={{ className: 'border-input w-48' }}
                contentProps={{ className: 'min-w-48' }}
            >
                <SelectGroup className="p-3" data-testid="group">
                    <SelectLabel className="text-sm" data-testid="label">
                        Label
                    </SelectLabel>
                    <SelectItem value="low" className="py-3" data-testid="item">
                        Low
                    </SelectItem>
                    <SelectSeparator className="bg-primary" data-testid="separator" />
                </SelectGroup>
            </Fixed>,
        );
        await settle();
        const by = (id: string) => document.querySelector(`[data-testid="${id}"]`)!;
        expect(tokens(trigger())).toContain('border-input');
        expect(tokens(trigger())).not.toContain('border-muted-foreground');
        expect(tokens(trigger())).toContain('w-48');
        expect(tokens(content()!)).toContain('min-w-48');
        expect(tokens(content()!)).not.toContain('min-w-36');
        expect(tokens(by('group'))).toContain('p-3');
        expect(tokens(by('group'))).not.toContain('p-1');
        expect(tokens(by('label'))).toContain('text-sm');
        expect(tokens(by('label'))).not.toContain('text-xs');
        expect(tokens(by('item'))).toContain('py-3');
        expect(tokens(by('item'))).not.toContain('py-1');
        expect(tokens(by('separator'))).toContain('bg-primary');
        expect(tokens(by('separator'))).not.toContain('bg-border');
    });

    it('puts a data attribute on the element the Vue fallthrough puts it on', async () => {
        render(
            <Fixed
                selectProps={{ open: true, value: 'low' }}
                triggerProps={{ 'data-mine': 'trigger' } as object}
                contentProps={{ 'data-mine': 'content' } as object}
                valueProps={{ 'data-mine': 'value' } as object}
            >
                <SelectGroup {...({ 'data-mine': 'group' } as object)}>
                    <SelectLabel {...({ 'data-mine': 'label' } as object)}>Label</SelectLabel>
                    <SelectItem value="low" {...({ 'data-mine': 'item' } as object)}>
                        <SelectItemText data-mine="item-text">Low</SelectItemText>
                    </SelectItem>
                    <SelectSeparator {...({ 'data-mine': 'separator' } as object)} />
                </SelectGroup>
            </Fixed>,
        );
        await settle();
        const slotOf = (mine: string) =>
            document.querySelector(`[data-mine="${mine}"]`)?.getAttribute('data-slot');
        expect(slotOf('trigger')).toBe('select-trigger');
        expect(slotOf('content')).toBe('select-content');
        expect(slotOf('value')).toBe('select-value');
        expect(slotOf('group')).toBe('select-group');
        expect(slotOf('label')).toBe('select-label');
        expect(slotOf('item')).toBe('select-item');
        expect(slotOf('separator')).toBe('select-separator');
        // The item text of the item above is the package's own wrapper inside the library's.
        expect(document.querySelector('[data-mine="item-text"]')).not.toBeNull();
    });

    it('does not let a consumer overwrite a data-slot', async () => {
        render(
            <Fixed
                selectProps={{ open: true, value: 'low' }}
                triggerProps={{ 'data-slot': 'mine' } as object}
                contentProps={{ 'data-slot': 'mine' } as object}
                valueProps={{ 'data-slot': 'mine' } as object}
            >
                <SelectGroup {...({ 'data-slot': 'mine' } as object)}>
                    <SelectLabel {...({ 'data-slot': 'mine' } as object)}>Label</SelectLabel>
                    <SelectItem value="low" {...({ 'data-slot': 'mine' } as object)}>
                        Low
                    </SelectItem>
                    <SelectSeparator {...({ 'data-slot': 'mine' } as object)} />
                </SelectGroup>
            </Fixed>,
        );
        await settle();
        expect(document.querySelector('[data-slot="mine"]')).toBeNull();
        for (const slot of [
            'select-trigger',
            'select-content',
            'select-value',
            'select-group',
            'select-label',
            'select-item',
            'select-item-text',
            'select-separator',
        ]) {
            expect(document.querySelector(`[data-slot="${slot}"]`), slot).not.toBeNull();
        }
    });

    it('does not let a consumer overwrite what the trigger reports', async () => {
        render(
            <Fixed
                triggerProps={
                    {
                        role: 'button',
                        type: 'submit',
                        'aria-expanded': 'true',
                        'aria-controls': 'elsewhere',
                        'aria-autocomplete': 'list',
                        'aria-required': 'true',
                        'data-state': 'open',
                        'data-placeholder': 'mine',
                    } as object
                }
            />,
        );
        expect(trigger().getAttribute('role')).toBe('combobox');
        expect(trigger().getAttribute('type')).toBe('button');
        expect(trigger().getAttribute('aria-expanded')).toBe('false');
        expect(trigger().hasAttribute('aria-controls')).toBe(false);
        expect(trigger().getAttribute('aria-autocomplete')).toBe('none');
        expect(trigger().hasAttribute('aria-required')).toBe(false);
        expect(trigger().getAttribute('data-state')).toBe('closed');
        expect(trigger().getAttribute('data-placeholder')).toBe('');
        await press('Enter');
        expect(trigger().getAttribute('aria-expanded')).toBe('true');
        expect(trigger().getAttribute('aria-controls')).toBe(content()!.id);
    });

    // The root's `dir` is the engine's, written on the trigger and on the list; a part's own
    // `dir`, or one passed as `undefined`, must not turn that one element the other way.
    it('does not let a consumer overwrite the direction the root gives the trigger and the list', async () => {
        render(
            <Fixed
                selectProps={{ dir: 'rtl' }}
                triggerProps={{ dir: 'ltr' } as object}
                contentProps={{ dir: undefined } as object}
            />,
        );
        expect(trigger().getAttribute('dir')).toBe('rtl');
        await press('Enter');
        expect(content()!.getAttribute('dir')).toBe('rtl');
    });

    // The engine's focus scope writes `tabindex="-1"` on the list so that it can hold the focus
    // without becoming a stop in the tab sequence; a consumer's must not make it one.
    it('does not let a consumer overwrite the tabindex the engine gives the list', async () => {
        render(<Fixed contentProps={{ tabIndex: 0 } as object} />);
        await press('Enter');
        expect(content()!.getAttribute('tabindex')).toBe('-1');
    });

    it('does not let a consumer overwrite what the trigger reports about being disabled', () => {
        render(
            <Fixed
                selectProps={{ disabled: true }}
                triggerProps={{ 'data-disabled': 'no' } as object}
            />,
        );
        expect(trigger().getAttribute('data-disabled')).toBe('');
    });

    it('does not let a consumer overwrite what the list reports', async () => {
        render(
            <Fixed
                selectProps={{ open: true }}
                contentProps={{ role: 'menu', id: 'mine', 'data-state': 'closed' } as object}
            />,
        );
        await settle();
        expect(content()!.getAttribute('role')).toBe('listbox');
        expect(content()!.id).not.toBe('mine');
        expect(content()!.getAttribute('data-state')).toBe('open');
        expect(trigger().getAttribute('aria-controls')).toBe(content()!.id);
    });

    it('does not let a consumer overwrite what an option, a group or a label reports', async () => {
        render(
            <Fixed selectProps={{ open: true, value: 'low' }}>
                <SelectGroup {...({ role: 'list', 'aria-labelledby': 'mine' } as object)}>
                    <SelectLabel {...({ id: 'mine' } as object)}>Label</SelectLabel>
                    <SelectItem
                        value="low"
                        {...({
                            role: 'menuitem',
                            'aria-selected': 'false',
                            'aria-disabled': 'true',
                            'aria-labelledby': 'mine',
                            'data-state': 'unchecked',
                            'data-highlighted': 'mine',
                            'data-disabled': '',
                            tabIndex: 0,
                        } as object)}
                    >
                        Low
                    </SelectItem>
                    <SelectItem value="normal">Normal</SelectItem>
                </SelectGroup>
            </Fixed>,
        );
        await settle();
        const group = document.querySelector('[data-slot="select-group"]')!;
        const label = document.querySelector('[data-slot="select-label"]')!;
        expect(group.getAttribute('role')).toBe('group');
        expect(label.id).not.toBe('mine');
        expect(group.getAttribute('aria-labelledby')).toBe(label.id);
        const low = option('Low');
        expect(low.getAttribute('role')).toBe('option');
        expect(low.getAttribute('data-state')).toBe('checked');
        expect(low.hasAttribute('data-disabled')).toBe(false);
        expect(low.hasAttribute('aria-disabled')).toBe(false);
        expect(low.getAttribute('tabindex')).toBe('-1');
        expect(low.getAttribute('aria-labelledby')).not.toBe('mine');
        expect(low.getAttribute('data-highlighted')).not.toBe('mine');
    });

    it('does not let a consumer overwrite what the option text and the separator report', async () => {
        render(
            <Fixed selectProps={{ open: true, value: 'low' }}>
                <SelectItem value="low">
                    <SelectItemText id="mine">Low</SelectItemText>
                </SelectItem>
                <SelectSeparator aria-hidden={false} />
            </Fixed>,
        );
        await settle();
        // The option wraps its children in the package's own item text, so the consumer's is
        // the innermost one.
        const text = [
            ...document.querySelectorAll('[role="option"] [data-slot="select-item-text"]'),
        ].at(-1)!;
        expect(text.id).not.toBe('mine');
        expect(option('Low').getAttribute('aria-labelledby')).toBe(text.id);
        expect(
            document.querySelector('[data-slot="select-separator"]')!.getAttribute('aria-hidden'),
        ).toBe('true');
    });

    // An optional prop is written `prop={cond ? value : undefined}`, and a key whose value is
    // `undefined` still overrides in a spread: every name a part strips must survive one.
    describe('passed as undefined', () => {
        it('does not erase what the trigger reports', async () => {
            render(
                <Fixed
                    selectProps={{ disabled: true }}
                    triggerProps={
                        {
                            role: undefined,
                            type: undefined,
                            'aria-expanded': undefined,
                            'aria-controls': undefined,
                            'aria-autocomplete': undefined,
                            'aria-required': undefined,
                            'data-state': undefined,
                            'data-disabled': undefined,
                            'data-placeholder': undefined,
                        } as object
                    }
                />,
            );
            expect(trigger().getAttribute('role')).toBe('combobox');
            expect(trigger().getAttribute('type')).toBe('button');
            expect(trigger().getAttribute('aria-expanded')).toBe('false');
            expect(trigger().getAttribute('aria-autocomplete')).toBe('none');
            expect(trigger().getAttribute('data-state')).toBe('closed');
            expect(trigger().getAttribute('data-disabled')).toBe('');
            expect(trigger().getAttribute('data-placeholder')).toBe('');
        });

        it('does not erase what the list reports', async () => {
            render(
                <Fixed
                    selectProps={{ open: true }}
                    contentProps={
                        { role: undefined, id: undefined, 'data-state': undefined } as object
                    }
                />,
            );
            await settle();
            expect(content()!.getAttribute('role')).toBe('listbox');
            expect(content()!.id).not.toBe('');
            expect(content()!.getAttribute('data-state')).toBe('open');
            expect(trigger().getAttribute('aria-controls')).toBe(content()!.id);
        });

        it('does not erase what an option, a group, a label, an option text or a separator reports', async () => {
            const none = (...names: string[]) =>
                Object.fromEntries(names.map((name) => [name, undefined])) as object;
            render(
                <Fixed selectProps={{ open: true, value: 'low' }}>
                    <SelectGroup {...none('role', 'aria-labelledby')}>
                        <SelectLabel {...none('id')}>Label</SelectLabel>
                        <SelectItem
                            value="low"
                            disabled
                            {...none(
                                'role',
                                'aria-selected',
                                'aria-disabled',
                                'aria-labelledby',
                                'data-state',
                                'data-highlighted',
                                'data-disabled',
                                'tabIndex',
                            )}
                        >
                            <SelectItemText {...none('id')}>Low</SelectItemText>
                        </SelectItem>
                        <SelectItem value="normal" {...none('tabIndex', 'role')}>
                            Normal
                        </SelectItem>
                    </SelectGroup>
                    <SelectSeparator {...none('aria-hidden')} />
                </Fixed>,
            );
            await settle();
            const group = document.querySelector('[data-slot="select-group"]')!;
            const label = document.querySelector('[data-slot="select-label"]')!;
            expect(group.getAttribute('role')).toBe('group');
            expect(label.id).not.toBe('');
            expect(group.getAttribute('aria-labelledby')).toBe(label.id);
            const low = option('Low');
            // The option wraps its children in the package's own item text, so the consumer's
            // is the innermost one.
            const text = [...low.querySelectorAll('[data-slot="select-item-text"]')].at(-1)!;
            expect(low.getAttribute('role')).toBe('option');
            // The library writes `aria-selected` as chosen-and-focused; nothing holds focus here.
            expect(low.getAttribute('aria-selected')).toBe('false');
            expect(low.getAttribute('aria-disabled')).toBe('true');
            expect(low.getAttribute('data-state')).toBe('checked');
            expect(low.getAttribute('data-disabled')).toBe('');
            // A disabled option takes no tabindex, so the enabled one carries that name.
            expect(option('Normal').getAttribute('tabindex')).toBe('-1');
            expect(text.id).not.toBe('');
            expect(low.getAttribute('aria-labelledby')).toBe(text.id);
            expect(
                document
                    .querySelector('[data-slot="select-separator"]')!
                    .getAttribute('aria-hidden'),
            ).toBe('true');
        });
    });

    it('keeps a consumer aria-invalid, aria-label and id on the trigger', () => {
        render(<Fixed triggerProps={{ id: 'priority-field', 'aria-describedby': 'hint' }} />);
        expect(trigger().id).toBe('priority-field');
        expect(trigger().getAttribute('aria-describedby')).toBe('hint');
        expect(trigger().getAttribute('aria-label')).toBe('Priority');
    });

    it('runs a consumer handler first and its own after it', async () => {
        const order: string[] = [];
        render(
            <Fixed
                selectProps={{
                    onOpenChange: (open) => order.push(`open:${open}`),
                    onValueChange: (value) => order.push(`value:${value}`),
                }}
                triggerProps={{ onPointerDown: () => order.push('trigger') }}
            >
                <SelectItem value="low" onClick={() => order.push('item')}>
                    Low
                </SelectItem>
            </Fixed>,
        );
        await openByPointer();
        expect(order).toEqual(['trigger', 'open:true']);
        fireEvent.click(option('Low'));
        await settle();
        expect(order).toEqual(['trigger', 'open:true', 'item', 'value:low', 'open:false']);
    });

    it('lets a consumer handler that prevents the default veto the part’s own', async () => {
        // The library's contract, kept: the veto CLAUDE.md records for the families on it, and
        // ADR 0023 with it.
        const seen: string[] = [];
        render(
            <Fixed
                selectProps={{ onValueChange: (v) => seen.push(v) }}
                triggerProps={{
                    onPointerDown: (event) => {
                        if (event.pointerType === 'mouse') event.preventDefault();
                    },
                }}
            >
                <SelectItem value="low" onClick={(event) => event.preventDefault()}>
                    Low
                </SelectItem>
                <SelectItem value="normal">Normal</SelectItem>
            </Fixed>,
        );
        await openByPointer();
        expect(content()).toBeNull();

        // A key still opens it; the item's own click is then vetoed, the other one is not.
        await press('Enter');
        fireEvent.click(option('Low'));
        await settle();
        expect(seen).toEqual([]);
        expect(content()).not.toBeNull();
        fireEvent.click(option('Normal'));
        await settle();
        expect(seen).toEqual(['normal']);
    });

    it('forwards the library’s own content props, such as the Escape handler', async () => {
        const onEscapeKeyDown = vi.fn((event: KeyboardEvent) => event.preventDefault());
        render(<Fixed selectProps={{ open: true }} contentProps={{ onEscapeKeyDown }} />);
        await settle();
        fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
        await settle();
        expect(onEscapeKeyDown).toHaveBeenCalledTimes(1);
        expect(content()).not.toBeNull();
    });
});

describe('Select, the real scroll buttons', () => {
    // The library draws a scroll button only while the list can scroll that way, which needs
    // layout. jsdom has none, so the sizes are stubbed; this proves the buttons exist and wear
    // the package's classes where the replaced ones of `SelectScrollButtons.test.tsx` cannot.
    function overflowing(scrollTop: number): void {
        vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockReturnValue(500);
        vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(100);
        vi.spyOn(Element.prototype, 'scrollTop', 'get').mockReturnValue(scrollTop);
    }

    it('draws no button while the list fits', async () => {
        render(<Fixed selectProps={{ open: true }} />);
        await settle();
        expect(document.querySelector('[data-slot="select-scroll-up-button"]')).toBeNull();
        expect(document.querySelector('[data-slot="select-scroll-down-button"]')).toBeNull();
    });

    it('draws both buttons, with the package chevrons, while there is more each way', async () => {
        overflowing(100);
        render(<Fixed selectProps={{ open: true }} />);
        await settle();
        for (const which of ['up', 'down']) {
            const button = document.querySelector<HTMLElement>(
                `[data-slot="select-scroll-${which}-button"]`,
            )!;
            expect(button, which).not.toBeNull();
            expect(button.getAttribute('aria-hidden')).toBe('true');
            expect(tokens(button)).toEqual(expect.arrayContaining(['bg-popover', 'z-10']));
            expect(button.querySelectorAll('svg')).toHaveLength(1);
        }
    });

    it('draws only the down button at the top of the list', async () => {
        overflowing(0);
        render(<Fixed selectProps={{ open: true }} />);
        await settle();
        expect(document.querySelector('[data-slot="select-scroll-up-button"]')).toBeNull();
        expect(document.querySelector('[data-slot="select-scroll-down-button"]')).not.toBeNull();
    });
});

// ADR 0024: the list is portalled to the end of `body`, and the list stops its events there.
describe('Select, events from inside the open list', () => {
    it('reach no React ancestor outside the portal', async () => {
        const onClick = vi.fn();
        const onKeyDown = vi.fn();
        render(
            <div onClick={onClick} onKeyDown={onKeyDown}>
                <Fixed />
            </div>,
        );
        await openByPointer();
        expect(content()).not.toBeNull();
        fireEvent.keyDown(option('Normal'), { key: 'ArrowDown' });
        fireEvent.click(option('Normal'));
        expect(onClick).not.toHaveBeenCalled();
        expect(onKeyDown).not.toHaveBeenCalled();
    });

    it('still reach a handler given to the list itself, and the list still works', async () => {
        const onKeyDown = vi.fn();
        const onValueChange = vi.fn();
        render(<Fixed selectProps={{ onValueChange }} contentProps={{ onKeyDown }} />);
        trigger().focus();
        await press('Enter');
        await press('u', document.activeElement!);
        expect(document.activeElement).toBe(option('Urgent'));
        await press('ArrowUp', document.activeElement!);
        expect(document.activeElement).toBe(option('Normal'));
        await press('Enter', document.activeElement!);
        expect(onKeyDown.mock.calls.map(([event]) => event.key)).toEqual(['u', 'ArrowUp', 'Enter']);
        expect(onValueChange.mock.calls).toEqual([['normal']]);
    });
});

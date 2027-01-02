import { useState } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PALETTE } from '@noix-dev/brix-core';
import { UiLabelsProvider } from '../../labels';
import { installDomShims } from '../../test/dom';
import * as barrel from '../../index';
import { ColourPicker, Dialog, FormField } from '../../index';
import type { ComponentProps } from 'react';

installDomShims();

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    document.body.removeAttribute('style');
});

type PickerProps = ComponentProps<typeof ColourPicker>;

/**
 * The picker with its model wired back, the way a parent holds it, and every value it reports
 * collected. `held` is false for the case that leaves the prop where it was.
 */
function Held({
    emitted,
    held = true,
    value: first = '',
    ...props
}: PickerProps & { emitted: unknown[]; held?: boolean }) {
    const [value, setValue] = useState(first);
    return (
        <ColourPicker
            {...props}
            value={value}
            onValueChange={(next) => {
                emitted.push(next);
                if (held) setValue(next);
            }}
        />
    );
}

function mountPicker(props: PickerProps & { held?: boolean } = {}) {
    const emitted: unknown[] = [];
    const view = render(<Held emitted={emitted} {...props} />);
    return { ...view, emitted };
}

const trigger = () => document.querySelector<HTMLButtonElement>('button[aria-expanded]')!;
const panel = () => document.querySelector<HTMLElement>('[data-slot="popover-panel"]');
const listbox = () => document.querySelector<HTMLElement>('[role="listbox"]')!;
const swatches = () => [...listbox().querySelectorAll<HTMLElement>('[role="option"]')];
const swatch = (hex: string) => swatches().find((s) => s.getAttribute('aria-label') === hex)!;
const selectedSwatches = () =>
    swatches()
        .filter((s) => s.getAttribute('aria-selected') === 'true')
        .map((s) => s.getAttribute('aria-label'));
const panelButtons = () => [
    ...document.querySelectorAll<HTMLButtonElement>('[data-slot="popover-panel"] button'),
];
// The no-colour entry is the last button of the panel, so it is found by place, not by wording.
const noneButton = () => panelButtons().at(-1)!;
const disclosure = () => panelButtons().find((b) => b.hasAttribute('aria-controls'))!;
const hexInput = () =>
    document.querySelector<HTMLInputElement>('[data-slot="popover-panel"] input')!;
const rgb = (hex: string) =>
    `rgb(${[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)).join(', ')})`;
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));
const active = () => listbox().getAttribute('aria-activedescendant');

async function open() {
    fireEvent.click(trigger());
    await settle();
}

const key = (el: Element, name: string, init: KeyboardEventInit = {}) =>
    fireEvent.keyDown(el, { key: name, ...init });

function type(input: HTMLInputElement, value: string) {
    fireEvent.change(input, { target: { value } });
}

describe('ColourPicker', () => {
    describe('the field', () => {
        it('shows the chosen colour as a swatch and its hex beside it', () => {
            const { container } = mountPicker({ value: '#0d4f4f' });
            expect(container.textContent).toContain('#0D4F4F');
            const dot = container.querySelector<HTMLElement>('[data-testid="colour-dot"]')!;
            expect(dot.style.backgroundColor).toBe('rgb(13, 79, 79)');
            expect(dot.className).not.toContain('border-dashed');
        });

        it('says no colour, and means it: empty is not black', () => {
            const { container } = mountPicker({ value: '' });
            expect(container.textContent).toContain('No colour');
            expect(container.textContent).not.toContain('#000000');
            const dot = container.querySelector<HTMLElement>('[data-testid="colour-dot"]')!;
            expect(dot.style.backgroundColor).toBe('');
            expect(dot.className).toContain('border-dashed');
        });

        it('describes the trigger by the value it shows, so the value is announced', () => {
            const { container } = mountPicker({ value: '#0d4f4f', hint: 'Pick one', error: 'Bad' });
            const ids = trigger().getAttribute('aria-describedby')!.split(' ');
            const described = ids.map((id) => document.getElementById(id)?.textContent?.trim());
            expect(described).toEqual(['#0D4F4F', 'Pick one', 'Bad']);
            expect(trigger().getAttribute('aria-invalid')).toBe('true');
            expect(container.querySelector('[role="alert"]')?.textContent).toBe('Bad');
        });

        it("keeps a consumer's aria-describedby in front of its own ids", () => {
            mountPicker({ value: '#0d4f4f', 'aria-describedby': 'outside' });
            const ids = trigger().getAttribute('aria-describedby')!.split(' ');
            expect(ids[0]).toBe('outside');
            expect(document.getElementById(ids[1]!)?.textContent?.trim()).toBe('#0D4F4F');
        });

        it('points its label at the trigger, with an id of its own or one it was given', () => {
            const own = mountPicker({ label: 'Category colour' });
            expect(trigger().id).not.toBe('');
            expect(own.container.querySelector('label')?.getAttribute('for')).toBe(trigger().id);

            cleanup();
            const given = mountPicker({ label: 'Category colour', id: 'cat' });
            expect(trigger().id).toBe('cat');
            expect(given.container.querySelector('label')?.getAttribute('for')).toBe('cat');
        });

        it('marks a required field with a star the reader skips', () => {
            const { container } = mountPicker({ label: 'Colour', required: true });
            const star = container.querySelector('label span')!;
            expect(star.textContent).toBe('*');
            expect(star.getAttribute('aria-hidden')).toBe('true');
        });

        // Fails if: a field that draws its own label marks it differently from a `FormField` beside it.
        it("draws the FormField's own required marker", () => {
            const { container } = mountPicker({ label: 'Colour', required: true });
            const own = container.querySelector('label [data-slot="form-field-required"]')!;
            const field = render(
                <barrel.FormField label="Colour" required>
                    {() => <input />}
                </barrel.FormField>,
            );
            const theirs = field.container.querySelector('[data-slot="form-field-required"]')!;
            expect(own.outerHTML).toBe(theirs.outerHTML);
        });
    });

    describe('what the page reaches it by', () => {
        it('is exported from the root barrel', () => {
            expect(barrel.ColourPicker).toBe(ColourPicker);
        });

        it('carries the form-field, label and input slots the page density settings address', () => {
            const { container } = mountPicker({ label: 'Colour' });
            expect(container.firstElementChild?.getAttribute('data-slot')).toBe('form-field');
            expect(container.querySelector('label')?.getAttribute('data-slot')).toBe('label');
            expect(container.querySelector('[data-slot="input"] button')).not.toBeNull();
        });

        it('puts className and style on the outer element and every other attribute on the trigger', () => {
            const { container } = mountPicker({
                className: 'w-64',
                style: { opacity: 0.9 },
                name: 'accent',
                'data-testid': 'field',
                'aria-label': 'ignored',
            } as PickerProps);
            const outer = container.firstElementChild as HTMLElement;
            expect(outer.className).toContain('w-64');
            expect(outer.style.opacity).toBe('0.9');
            expect(trigger().getAttribute('name')).toBe('accent');
            expect(trigger().getAttribute('data-testid')).toBe('field');
            expect(trigger().className).not.toContain('w-64');
            expect(outer.getAttribute('data-testid')).toBeNull();
        });

        it("lets a consumer's className win over the outer element's own gap", () => {
            const { container } = mountPicker({ className: 'gap-4' });
            const outer = container.firstElementChild as HTMLElement;
            expect(outer.className).toContain('gap-4');
            expect(outer.className).not.toContain('gap-1.5');
        });

        it('does not let a consumer data-slot replace the ones it draws', () => {
            const { container } = mountPicker({
                // @ts-expect-error a data attribute is not in the prop type
                'data-slot': 'mine',
            });
            expect(container.firstElementChild?.getAttribute('data-slot')).toBe('form-field');
            expect(container.querySelector('[data-slot="input"]')).not.toBeNull();
        });

        it('keeps what it writes on the trigger when a consumer passes it as undefined', () => {
            mountPicker({
                type: undefined,
                'aria-label': undefined,
                'aria-describedby': undefined,
                'aria-required': undefined,
                id: undefined,
            } as PickerProps);
            expect(trigger().getAttribute('type')).toBe('button');
            expect(trigger().getAttribute('aria-label')).toBe('Choose a colour');
            expect(trigger().id).not.toBe('');
            expect(
                document.getElementById(trigger().getAttribute('aria-describedby')!),
            ).not.toBeNull();
        });

        it('does not let a consumer aria-label, type or aria-required replace what it writes', () => {
            mountPicker({ required: true, 'aria-label': 'mine', 'aria-required': false });
            expect(trigger().getAttribute('aria-label')).toBe('Choose a colour');
            expect(trigger().getAttribute('aria-required')).toBe('true');
        });

        it('keeps a consumer aria-expanded, aria-controls and data-state off the trigger', async () => {
            mountPicker({
                'aria-expanded': true,
                'aria-controls': 'mine',
                'data-state': 'open',
            } as PickerProps);
            expect(trigger().getAttribute('aria-expanded')).toBe('false');
            expect(trigger().hasAttribute('aria-controls')).toBe(false);
            expect(trigger().getAttribute('data-state')).toBe('closed');
            await open();
            expect(trigger().getAttribute('aria-expanded')).toBe('true');
            expect(trigger().getAttribute('aria-controls')).toBe(panel()?.id);
            expect(trigger().getAttribute('data-state')).toBe('open');
        });

        it('runs a consumer onClick on the trigger beside its own opening', async () => {
            const onClick = vi.fn();
            mountPicker({ onClick });
            await open();
            expect(onClick).toHaveBeenCalledTimes(1);
            expect(panel()).not.toBeNull();
        });

        it('hands the trigger to a ref', () => {
            const ref = { current: null as HTMLButtonElement | null };
            mountPicker({ ref });
            expect(ref.current).toBe(trigger());
        });
    });

    describe('the trigger and the panel', () => {
        it('lets every glyph be replaced through its prop, leaving no drawn one behind', async () => {
            render(
                <ColourPicker
                    value=""
                    chevronIcon={<b data-testid="chevron">v</b>}
                    expandIcon={<b data-testid="expand">+</b>}
                    collapseIcon={<b data-testid="collapse">-</b>}
                    clearIcon={<b data-testid="clear">x</b>}
                />,
            );
            expect(trigger().querySelector('[data-testid="chevron"]')).not.toBeNull();
            expect(trigger().querySelector('svg')).toBeNull();

            await open();
            const inPanel = (id: string) => panel()!.querySelector(`[data-testid="${id}"]`);
            expect(inPanel('expand')).not.toBeNull();
            expect(inPanel('clear')).not.toBeNull();
            expect(inPanel('collapse')).toBeNull();
            fireEvent.click(disclosure());
            await settle();
            expect(inPanel('collapse')).not.toBeNull();
            expect(inPanel('expand')).toBeNull();
            expect(panel()!.querySelector('svg')).toBeNull();
        });

        it('draws its own glyphs where a glyph prop draws nothing', async () => {
            render(
                <ColourPicker
                    value=""
                    chevronIcon={null}
                    expandIcon={false}
                    collapseIcon=" "
                    clearIcon={undefined}
                />,
            );
            expect(trigger().querySelector('svg')).not.toBeNull();
            await open();
            expect(disclosure().querySelector('svg')).not.toBeNull();
            expect(noneButton().querySelector('svg')).not.toBeNull();
            fireEvent.click(disclosure());
            await settle();
            expect(disclosure().querySelector('svg')).not.toBeNull();
        });

        it('announces a required field on the trigger, which is a button and has no native required', () => {
            mountPicker({ label: 'Colour', required: true });
            expect(trigger().getAttribute('aria-required')).toBe('true');
            cleanup();
            mountPicker({ label: 'Colour' });
            expect(trigger().hasAttribute('aria-required')).toBe(false);
        });

        it('draws the active swatch ring ungated, because a programmatic focus sets no focus-visible', async () => {
            mountPicker({ value: '' });
            await open();
            const classes = swatch(PALETTE[0]!).className;
            expect(classes).toContain('data-active:ring-foreground');
            expect(classes).not.toContain('group-focus-visible');
        });

        it('draws the custom row field with the resting field edge, not the faint input edge', async () => {
            mountPicker({ value: '#123456' });
            await open();
            const row = hexInput().parentElement!;
            expect(row.classList.contains('border-muted-foreground')).toBe(true);
            expect(row.classList.contains('border-input')).toBe(false);
        });

        it('draws the field box and the panel controls with the control-state recipe', async () => {
            const { container } = mountPicker({ value: '' });
            const box = container.querySelector<HTMLElement>('[data-slot="input"]')!;
            for (const name of [
                'border-muted-foreground',
                'focus-within:ring-2',
                'focus-within:ring-offset-2',
                'has-[button[aria-invalid=true]]:ring-3',
            ]) {
                expect(box.classList.contains(name), name).toBe(true);
            }
            await open();
            for (const el of [disclosure(), noneButton()]) {
                expect(el.className).toContain('focus-visible:ring-inset');
                expect(el.className).toContain('focus-visible:ring-2');
            }
            expect(listbox().className).toContain('focus-visible:ring-inset');
        });

        it('draws the disabled box faded and the panel above the page on the popover layer', async () => {
            const { container } = mountPicker({ disabled: true });
            const box = container.querySelector<HTMLElement>('[data-slot="input"]')!;
            expect(box.className).toContain('opacity-50');
            expect(box.className).toContain('cursor-not-allowed');
            cleanup();
            mountPicker();
            await open();
            expect(panel()!.classList.contains('z-50')).toBe(true);
            expect(panel()!.firstElementChild!.className).toContain('w-[262px]');
        });

        it('names the trigger for the action, and that name is the panel’s name', async () => {
            mountPicker();
            expect(trigger().getAttribute('aria-label')).toBe('Choose a colour');
            expect(trigger().getAttribute('aria-expanded')).toBe('false');
            await open();
            expect(panel()?.getAttribute('role')).toBe('dialog');
            expect(panel()?.getAttribute('aria-labelledby')).toBe(trigger().id);
        });

        it('names the trigger, and so the panel, after its field as well as the action', async () => {
            mountPicker({ label: 'Category colour' });
            mountPicker({ label: 'Border colour' });
            const [first, second] = [
                ...document.querySelectorAll<HTMLButtonElement>('button[aria-expanded]'),
            ];
            expect(first!.getAttribute('aria-label')).toBe('Choose a colour, Category colour');
            expect(second!.getAttribute('aria-label')).toBe('Choose a colour, Border colour');
            expect(first!.id).not.toBe(second!.id);

            fireEvent.click(first!);
            await settle();
            expect(panel()?.getAttribute('aria-labelledby')).toBe(first!.id);
        });

        it('stays shut when disabled, whatever drives the trigger', async () => {
            mountPicker({ disabled: true });
            expect(trigger().disabled).toBe(true);
            trigger().disabled = false;
            await open();
            expect(panel()).toBeNull();
        });

        it('keeps the contract’s wording for a member `labels` names as undefined', async () => {
            mountPicker({
                labels: {
                    colourPickerChoose: undefined,
                    colourPickerNone: undefined,
                    colourPickerCustom: undefined,
                },
            });
            expect(trigger().getAttribute('aria-label')).toBe('Choose a colour');
            await open();
            expect(noneButton().textContent?.trim()).toBe('No colour');
            expect(disclosure().textContent).toContain('Custom colour');
        });

        it('lets `labels` replace the wording member by member', async () => {
            mountPicker({ labels: { colourPickerNone: 'Transparent' } });
            await open();
            expect(trigger().getAttribute('aria-label')).toBe('Choose a colour');
            expect(noneButton().textContent?.trim()).toBe('Transparent');
            expect(disclosure().textContent).toContain('Custom colour');
        });

        it('takes its wording from a provider above it', () => {
            render(
                <UiLabelsProvider labels={{ colourPickerChoose: 'Farbe wählen' }}>
                    <ColourPicker value="" />
                </UiLabelsProvider>,
            );
            expect(trigger().getAttribute('aria-label')).toBe('Farbe wählen');
        });
    });

    describe('the grid', () => {
        it('offers every palette colour, once, as an option', async () => {
            mountPicker();
            await open();
            expect(swatches().map((s) => s.getAttribute('aria-label'))).toEqual([...PALETTE]);
        });

        it('paints every swatch in the colour its own name gives', async () => {
            mountPicker();
            await open();
            for (const el of swatches()) {
                expect(el.style.backgroundColor, el.id).toBe(rgb(el.getAttribute('aria-label')!));
            }
        });

        it('picks a colour from the grid, and closes', async () => {
            const { emitted, container } = mountPicker({ value: '' });
            await open();
            fireEvent.click(swatch('#2A9D8F'));
            await settle();
            expect(emitted).toEqual(['#2A9D8F']);
            expect(panel()).toBeNull();
            expect(container.textContent).toContain('#2A9D8F');
        });

        it('marks the colour in force with aria-selected, and only that', async () => {
            mountPicker({ value: '#2a9d8f' });
            await open();
            expect(selectedSwatches()).toEqual(['#2A9D8F']);
        });

        it('picks no colour, and the field then says so', async () => {
            const { emitted, container } = mountPicker({ value: '#2A9D8F' });
            await open();
            fireEvent.click(noneButton());
            await settle();
            expect(emitted).toEqual(['']);
            expect(container.textContent).toContain('No colour');
        });

        it('clears a stored value that is not a hex, which has no colour yet is not empty', async () => {
            const { emitted, container } = mountPicker({ value: 'red' });
            expect(container.textContent).toContain('red');
            await open();
            fireEvent.click(noneButton());
            await settle();
            expect(emitted).toEqual(['']);
        });

        it('says on the no-colour entry whether it is the value in force', async () => {
            mountPicker({ value: '' });
            await open();
            expect(noneButton().getAttribute('aria-pressed')).toBe('true');
            cleanup();
            mountPicker({ value: '#2A9D8F' });
            await open();
            expect(noneButton().getAttribute('aria-pressed')).toBe('false');
        });

        it('does not emit when the colour picked is the one already held', async () => {
            const { emitted } = mountPicker({ value: '#2A9D8F' });
            await open();
            fireEvent.click(swatch('#2A9D8F'));
            await settle();
            expect(emitted).toEqual([]);
            expect(panel()).toBeNull();
        });

        it('does not emit when no colour is picked over no colour', async () => {
            const { emitted } = mountPicker({ value: '' });
            await open();
            fireEvent.click(noneButton());
            await settle();
            expect(emitted).toEqual([]);
        });
    });

    describe("the consumer's palette and spelling", () => {
        const JOBS = [
            { value: '#c0392b', label: 'Repair red' },
            { value: '#2471a3', label: 'Service blue' },
            { value: '#1e8449', label: 'Tune-up green' },
            { value: '#b9770e', label: 'Parts amber' },
            { value: '#6c3483', label: 'Custom build purple' },
            { value: '#117a65', label: 'Wheel teal' },
            { value: '#5d6d7e', label: 'Storage grey' },
            { value: '#a04000' },
        ];

        it("keeps today's output without the new props", async () => {
            const { emitted, container } = mountPicker();
            await open();
            expect(swatches()).toHaveLength(50);
            expect(swatches().map((s) => s.getAttribute('aria-label'))).toEqual([...PALETTE]);
            expect(listbox().classList.contains('grid-cols-10')).toBe(true);
            fireEvent.click(swatch('#2A9D8F'));
            await settle();
            expect(emitted).toEqual(['#2A9D8F']);
            expect(container.textContent).toContain('#2A9D8F');
        });

        it("draws the consumer's palette", async () => {
            mountPicker({ palette: JOBS });
            await open();
            expect(swatches()).toHaveLength(8);
            expect(listbox().classList.contains('grid-cols-10')).toBe(true);
            expect(swatches()[0]!.style.backgroundColor).toBe(rgb('#C0392B'));
        });

        it('names a swatch by its label', async () => {
            mountPicker({ palette: JOBS });
            await open();
            expect(swatches()[1]!.getAttribute('aria-label')).toBe('Service blue');
        });

        it('names an unlabelled swatch by its hex', async () => {
            mountPicker({ palette: JOBS });
            await open();
            expect(swatches()[7]!.getAttribute('aria-label')).toBe('#A04000');
        });

        it("marks a stored lower-case value's swatch", async () => {
            mountPicker({ palette: JOBS, value: '#1E8449' });
            await open();
            expect(selectedSwatches()).toEqual(['Tune-up green']);
        });

        it("emits the palette's own spelling with preserve", async () => {
            const { emitted, container } = mountPicker({ palette: JOBS, hexCase: 'preserve' });
            await open();
            fireEvent.click(swatches()[0]!);
            await settle();
            expect(emitted).toEqual(['#c0392b']);
            expect(container.textContent).toContain('#c0392b');
        });

        it('emits a three-digit and a mixed-case palette entry untouched with preserve', async () => {
            const palette = [{ value: 'abc' }, { value: '#DeF' }, { value: '#0d4F4f' }];
            const { emitted } = mountPicker({ palette, hexCase: 'preserve' });
            await open();
            // Announced as the palette spells it too, for a swatch without a label.
            expect(swatches().map((s) => s.getAttribute('aria-label'))).toEqual([
                'abc',
                '#DeF',
                '#0d4F4f',
            ]);
            for (const index of [0, 1, 2]) {
                if (index > 0) {
                    await open();
                }
                fireEvent.click(swatches()[index]!);
                await settle();
            }
            expect(emitted).toEqual(['abc', '#DeF', '#0d4F4f']);
        });

        it('spells the same entries as a full hex without hexCase', async () => {
            const palette = [{ value: 'abc' }, { value: '#0d4F4f' }];
            const { emitted } = mountPicker({ palette });
            await open();
            fireEvent.click(swatches()[0]!);
            await settle();
            await open();
            fireEvent.click(swatches()[1]!);
            await settle();
            expect(emitted).toEqual(['#AABBCC', '#0D4F4F']);
        });

        it('emits lower case with lower', async () => {
            const { emitted } = mountPicker({ hexCase: 'lower' });
            await open();
            fireEvent.click(swatch('#2a9d8f'));
            await settle();
            expect(emitted).toEqual(['#2a9d8f']);
            await open();
            fireEvent.click(disclosure());
            type(hexInput(), 'ABC');
            key(hexInput(), 'Enter');
            await settle();
            expect(emitted).toEqual(['#2a9d8f', '#aabbcc']);
        });

        it('shows a stored value as stored with preserve', async () => {
            const { emitted, container } = mountPicker({
                hexCase: 'preserve',
                value: '#0d4F4f',
            });
            expect(container.textContent).toContain('#0d4F4f');
            await open();
            fireEvent.click(disclosure());
            type(hexInput(), 'aBc');
            key(hexInput(), 'Enter');
            await settle();
            expect(emitted).toEqual(['#aaBBcc']);
        });

        it('does not rewrite a stored value until a pick', async () => {
            const first = mountPicker({ value: '#0d4f4f' });
            await open();
            key(listbox(), 'Escape');
            await settle();
            expect(first.emitted).toEqual([]);
            await open();
            fireEvent.click(swatch('#0D4F4F'));
            await settle();
            expect(first.emitted).toEqual([]);
            first.unmount();
            // Under preserve, the swatch that equals a differently spelled stored value emits nothing.
            const preserved = mountPicker({ hexCase: 'preserve', value: '#C0392B', palette: JOBS });
            await open();
            fireEvent.click(swatches().find((s) => s.getAttribute('aria-label') === 'Repair red')!);
            await settle();
            expect(preserved.emitted).toEqual([]);
        });

        it('focuses the custom row when the palette is empty', async () => {
            mountPicker({ palette: [] });
            await open();
            expect(document.querySelector('[role="listbox"]')).toBeNull();
            expect(document.activeElement).toBe(disclosure());
        });
    });

    describe('the custom row', () => {
        it('is closed for a palette colour and opens from the disclosure', async () => {
            mountPicker({ value: '#2A9D8F' });
            await open();
            expect(disclosure().getAttribute('aria-expanded')).toBe('false');
            expect(hexInput()).toBeNull();
            fireEvent.click(disclosure());
            await settle();
            expect(disclosure().getAttribute('aria-expanded')).toBe('true');
            expect(hexInput().getAttribute('aria-label')).toBe('Custom colour');
            expect(disclosure().getAttribute('aria-controls')).toBe(hexInput().parentElement!.id);
        });

        it('shows a stored colour outside the palette as chosen, through the custom row', async () => {
            const { container } = mountPicker({ value: '#123456' });
            expect(container.textContent).toContain('#123456');
            await open();
            expect(selectedSwatches()).toEqual([]);
            expect(disclosure().getAttribute('aria-expanded')).toBe('true');
            expect(hexInput().value).toBe('#123456');
        });

        it('commits a hex on Enter, in its normal form, and closes', async () => {
            const { emitted } = mountPicker({ value: '' });
            await open();
            fireEvent.click(disclosure());
            await settle();
            type(hexInput(), 'abc');
            expect(emitted).toEqual([]);
            key(hexInput(), 'Enter');
            await settle();
            expect(emitted).toEqual(['#AABBCC']);
            expect(panel()).toBeNull();
        });

        it('previews the typed colour in the custom row’s dot, and none for text that is no colour', async () => {
            mountPicker({ value: '' });
            await open();
            fireEvent.click(disclosure());
            await settle();
            const dot = hexInput().previousElementSibling as HTMLElement;
            expect(dot.style.backgroundColor).toBe('');
            type(hexInput(), 'ff0000');
            expect(dot.style.backgroundColor).toBe('rgb(255, 0, 0)');
            type(hexInput(), 'ff00');
            expect(dot.style.backgroundColor).toBe('');
        });

        it('rejects a hex it cannot read, without committing it', async () => {
            const { emitted } = mountPicker({ value: '#2A9D8F' });
            await open();
            fireEvent.click(disclosure());
            await settle();
            type(hexInput(), '#GGGGGG');
            key(hexInput(), 'Enter');
            await settle();
            expect(emitted).toEqual([]);
            expect(hexInput().getAttribute('aria-invalid')).toBe('true');
            expect(hexInput().className).toContain('text-destructive');
            expect(panel()).not.toBeNull();
        });

        it('takes the invalid mark off as soon as the text changes again', async () => {
            mountPicker({ value: '#2A9D8F' });
            await open();
            fireEvent.click(disclosure());
            await settle();
            type(hexInput(), 'nope');
            key(hexInput(), 'Enter');
            expect(hexInput().getAttribute('aria-invalid')).toBe('true');
            type(hexInput(), 'nope2');
            expect(hexInput().hasAttribute('aria-invalid')).toBe(false);
        });

        it('keeps the draft while the panel is open, however focus moves', async () => {
            const { emitted } = mountPicker({ value: '#2A9D8F' });
            await open();
            fireEvent.click(disclosure());
            await settle();
            type(hexInput(), '#ff0000');
            // A click on blank space in the panel blurs the field with no related target, and so
            // does a button in a browser that does not focus buttons on click.
            fireEvent.blur(hexInput(), { relatedTarget: null });
            fireEvent.blur(hexInput(), { relatedTarget: document.body });
            fireEvent.blur(hexInput(), { relatedTarget: disclosure() });
            await settle();
            expect(panel()).not.toBeNull();
            expect(hexInput().value).toBe('#ff0000');
            expect(emitted).toEqual([]);
        });

        it('drops the draft when the panel closes without Enter, and reopens on the held colour', async () => {
            const { emitted } = mountPicker({ value: '#2A9D8F' });
            await open();
            fireEvent.click(disclosure());
            await settle();
            type(hexInput(), '#ff0000');
            key(hexInput(), 'Escape');
            await settle();
            expect(panel()).toBeNull();

            await open();
            fireEvent.click(disclosure());
            await settle();
            expect(hexInput().value).toBe('#2A9D8F');
            expect(emitted).toEqual([]);
        });

        it('drops the draft when a press outside closes the panel', async () => {
            const { emitted } = mountPicker({ value: '#2A9D8F' });
            await open();
            fireEvent.click(disclosure());
            await settle();
            type(hexInput(), '#ff0000');
            fireEvent.pointerDown(document.body, { pointerType: 'mouse', button: 0 });
            fireEvent.click(document.body);
            await settle();
            expect(panel()).toBeNull();
            expect(emitted).toEqual([]);
            await open();
            fireEvent.click(disclosure());
            await settle();
            expect(hexInput().value).toBe('#2A9D8F');
        });

        it('does not commit typed text when Escape dismisses the panel', async () => {
            const { emitted } = mountPicker({ value: '#2A9D8F' });
            await open();
            fireEvent.click(disclosure());
            await settle();
            const field = hexInput();
            act(() => field.focus());
            type(field, '#ff0000');
            key(field, 'Escape');
            await settle();
            // The Vue case also asserts that the field blurs on the way out (a blur was once what
            // committed the draft). Under React the field is removed with the panel before the
            // engine moves focus, and no blur arrives, so it is not asserted; the field has no
            // blur handler, and the case above sends a blur with the panel still open.
            expect(panel()).toBeNull();
            expect(emitted).toEqual([]);
            expect(document.activeElement).toBe(trigger());
        });

        it('emits once on Enter, though the unmounting input blurs before the model updates', async () => {
            // Not wired back: the prop stays as it was, as it does until the parent re-renders.
            const { emitted } = mountPicker({ value: '', held: false });
            await open();
            fireEvent.click(disclosure());
            await settle();
            const field = hexInput();
            type(field, '#ff0000');
            key(field, 'Enter');
            await settle();
            fireEvent.blur(field, { relatedTarget: document.body });
            await settle();
            expect(emitted).toEqual(['#FF0000']);
        });

        it('shows a draft again from the held colour when the parent changes it while the panel is open', async () => {
            function Outer() {
                const [value, setValue] = useState('#2A9D8F');
                return (
                    <>
                        <button type="button" id="swap" onClick={() => setValue('#E63946')}>
                            swap
                        </button>
                        <ColourPicker value={value} onValueChange={setValue} />
                    </>
                );
            }
            render(<Outer />);
            await open();
            fireEvent.click(disclosure());
            await settle();
            type(hexInput(), '#ff0000');
            fireEvent.click(document.getElementById('swap')!);
            await settle();
            expect(hexInput().value).toBe('#E63946');
            expect(hexInput().hasAttribute('aria-invalid')).toBe(false);
        });
    });

    describe('a value the field cannot hold', () => {
        it('reads a hex typed with spaces round it, and refuses one with spaces inside', async () => {
            const { emitted } = mountPicker({ value: '' });
            await open();
            fireEvent.click(disclosure());
            await settle();
            type(hexInput(), '  #2a9d8f  ');
            key(hexInput(), 'Enter');
            await settle();
            expect(emitted).toEqual(['#2A9D8F']);

            await open();
            fireEvent.click(disclosure());
            await settle();
            type(hexInput(), '#2a 9d 8f');
            key(hexInput(), 'Enter');
            await settle();
            expect(emitted).toEqual(['#2A9D8F']);
            expect(hexInput().getAttribute('aria-invalid')).toBe('true');
        });

        it('refuses a pasted string that is not a colour, whatever its length, and emits nothing', async () => {
            const { emitted } = mountPicker({ value: '#2A9D8F' });
            await open();
            fireEvent.click(disclosure());
            await settle();
            for (const text of [
                '',
                ' ',
                '#',
                '#12',
                '#12345',
                '#1234567',
                'rgb(0,0,0)',
                'NaN',
                'undefined',
            ]) {
                type(hexInput(), text);
                key(hexInput(), 'Enter');
                expect(emitted, text).toEqual([]);
                expect(hexInput().getAttribute('aria-invalid'), text).toBe('true');
            }
            expect(panel()).not.toBeNull();
        });

        it('reads a short hex without its hash as a whole colour', async () => {
            const { emitted } = mountPicker({ value: '' });
            await open();
            fireEvent.click(disclosure());
            await settle();
            type(hexInput(), 'f0a');
            key(hexInput(), 'Enter');
            await settle();
            expect(emitted).toEqual(['#FF00AA']);
        });

        it('shows a value that is not in the palette as it is stored, and marks no swatch', async () => {
            const { container } = mountPicker({ value: '#12345' });
            expect(container.textContent).toContain('#12345');
            const dot = container.querySelector<HTMLElement>('[data-testid="colour-dot"]')!;
            expect(dot.style.backgroundColor).toBe('');
            expect(dot.className).not.toContain('border-dashed');
            await open();
            expect(selectedSwatches()).toEqual([]);
            expect(active()).toBe(swatches()[0]!.id);
            // Not a hex, so the row is not opened for it: there is no colour to show in it.
            expect(disclosure().getAttribute('aria-expanded')).toBe('false');
        });

        it('shows a stored short hex in its normal form', () => {
            const { container } = mountPicker({ value: '#abc' });
            expect(container.textContent).toContain('#AABBCC');
        });

        it('never draws NaN, undefined or null for a value the parent sets to something odd', () => {
            // Rendered directly rather than through `Held`, so every rerender below is a parent
            // update to the same instance rather than a remount by a different root type.
            const { container, rerender } = render(<ColourPicker value="#2A9D8F" />);
            for (const value of [undefined, '', '   ', 'rgb(1,2,3)', '#zzz', '#12345678']) {
                rerender(<ColourPicker value={value} />);
                const text = container.textContent ?? '';
                expect(text).not.toMatch(/NaN|undefined|null/);
            }
        });

        it('treats a value that goes back to undefined as no colour once the parent has owned it', () => {
            const { container, rerender } = render(<ColourPicker value="#2A9D8F" />);
            expect(container.textContent).toContain('#2A9D8F');
            rerender(<ColourPicker value={undefined} />);
            expect(container.textContent).toContain('No colour');
        });

        it('keeps its own colour when no value is ever given, and starts from defaultValue', async () => {
            const emitted: string[] = [];
            const { container } = render(
                <ColourPicker defaultValue="#e63946" onValueChange={(v) => emitted.push(v)} />,
            );
            expect(container.textContent).toContain('#E63946');
            await open();
            fireEvent.click(swatch('#2A9D8F'));
            await settle();
            expect(emitted).toEqual(['#2A9D8F']);
            expect(container.textContent).toContain('#2A9D8F');
        });

        it('opens on the swatch of a palette colour written in lower case, found by its normal form', async () => {
            mountPicker({ value: '#2a9d8f' });
            await open();
            expect(active()).toBe(swatch('#2A9D8F').id);
        });
    });

    describe('the keyboard', () => {
        it('holds the whole grid as one tab stop, and no swatch takes focus', async () => {
            mountPicker({ value: '#2A9D8F' });
            await open();
            const stops = [...listbox().querySelectorAll<HTMLElement>('*')].filter(
                (el) => el.tabIndex >= 0,
            );
            expect(stops).toEqual([]);
            expect(listbox().tabIndex).toBe(0);
        });

        it('puts focus on the listbox when the panel opens, active cell on the chosen colour', async () => {
            mountPicker({ value: '#2A9D8F' });
            await open();
            expect(document.activeElement).toBe(listbox());
            expect(active()).toBe(swatch('#2A9D8F').id);
        });

        it('starts on the first swatch when nothing in the palette is chosen', async () => {
            mountPicker({ value: '' });
            await open();
            expect(active()).toBe(swatches()[0]!.id);
        });

        it('marks the active swatch with data-active, and only that one', async () => {
            mountPicker({ value: '' });
            await open();
            key(listbox(), 'ArrowRight');
            expect(swatches().filter((s) => s.hasAttribute('data-active'))).toEqual([
                swatches()[1],
            ]);
        });

        it('walks the grid by one swatch and by one row, picking nothing', async () => {
            const { emitted } = mountPicker({ value: '' });
            await open();
            key(listbox(), 'ArrowRight');
            expect(active()).toBe(swatches()[1]!.id);
            key(listbox(), 'ArrowDown');
            expect(active()).toBe(swatches()[11]!.id);
            key(listbox(), 'ArrowLeft');
            key(listbox(), 'ArrowUp');
            expect(active()).toBe(swatches()[0]!.id);
            expect(emitted).toEqual([]);
        });

        it('stops at the ends of the grid, and Home and End jump to them', async () => {
            mountPicker({ value: '' });
            await open();
            key(listbox(), 'ArrowLeft');
            key(listbox(), 'ArrowUp');
            expect(active()).toBe(swatches()[0]!.id);
            key(listbox(), 'End');
            expect(active()).toBe(swatches()[PALETTE.length - 1]!.id);
            key(listbox(), 'ArrowDown');
            key(listbox(), 'ArrowRight');
            expect(active()).toBe(swatches()[PALETTE.length - 1]!.id);
            key(listbox(), 'Home');
            expect(active()).toBe(swatches()[0]!.id);
        });

        it('cancels the keys it handles and leaves the others alone', async () => {
            mountPicker({ value: '' });
            await open();
            for (const name of [
                'ArrowLeft',
                'ArrowRight',
                'ArrowUp',
                'ArrowDown',
                'Home',
                'End',
                'Enter',
                ' ',
            ]) {
                const proceed = fireEvent.keyDown(listbox(), { key: name });
                expect(proceed, name).toBe(false);
                if (name === 'Enter' || name === ' ') await open();
            }
            expect(fireEvent.keyDown(listbox(), { key: 'a' })).toBe(true);
        });

        it('picks the active swatch on Enter, and on Space', async () => {
            const { emitted } = mountPicker({ value: '' });
            await open();
            key(listbox(), 'ArrowRight');
            key(listbox(), 'Enter');
            await settle();
            expect(emitted).toEqual([PALETTE[1]]);

            await open();
            key(listbox(), 'End');
            key(listbox(), ' ');
            await settle();
            expect(emitted.at(-1)).toEqual(PALETTE.at(-1));
        });

        it('closes on Escape and gives the focus back to the trigger', async () => {
            mountPicker({ value: '#2A9D8F' });
            await open();
            key(listbox(), 'Escape');
            await settle();
            expect(panel()).toBeNull();
            expect(document.activeElement).toBe(trigger());
        });

        // The panel has no focus trap, and what Tab does there is the engine's loop, the same as
        // the Vue family's (probed): Tab on the last stop goes round to the first and Shift+Tab on
        // the first to the last, and the panel stays open. A Tab between two stops is the
        // browser's own move, which jsdom does not make. The arrows move the grid's cursor, so the
        // grid is not pointer-only.
        it('loops Tab and Shift+Tab inside the panel, which stays open', async () => {
            const { emitted } = mountPicker({ value: '' });
            await open();
            const last = noneButton();
            act(() => last.focus());
            key(last, 'Tab');
            expect(document.activeElement).toBe(listbox());
            expect(panel()).not.toBeNull();

            key(listbox(), 'Tab', { shiftKey: true });
            expect(document.activeElement).toBe(last);
            expect(panel()).not.toBeNull();
            expect(emitted).toEqual([]);
        });

        it('reaches every control of the panel with Tab order alone: listbox, custom toggle, none', async () => {
            mountPicker({ value: '#2A9D8F' });
            await open();
            const stops = [
                ...panel()!.querySelectorAll<HTMLElement>('[tabindex], button, input'),
            ].filter((el) => el.tabIndex >= 0);
            expect(stops.map((el) => el.getAttribute('role') ?? el.tagName)).toEqual([
                'listbox',
                'BUTTON',
                'BUTTON',
            ]);
        });

        it('returns focus to the trigger when a pick closes the panel', async () => {
            mountPicker({ value: '' });
            await open();
            key(listbox(), 'Enter');
            await settle();
            expect(panel()).toBeNull();
            expect(document.activeElement).toBe(trigger());
        });
    });

    describe('inside an open dialog', () => {
        function InDialog({ onOpenChange }: { onOpenChange: (open: boolean) => void }) {
            const [value, setValue] = useState('');
            return (
                <Dialog open onOpenChange={onOpenChange} title="Edit category">
                    <ColourPicker value={value} onValueChange={setValue} label="Category colour" />
                </Dialog>
            );
        }

        const dialogContent = () =>
            [...document.querySelectorAll<HTMLElement>('[role="dialog"]')].find(
                (el) => el !== panel(),
            )!;

        it('draws the panel on the popover layer, after the dialog in the document', async () => {
            render(<InDialog onOpenChange={() => {}} />);
            await open();
            expect(panel()!.classList.contains('z-50')).toBe(true);
            expect(dialogContent().classList.contains('z-50')).toBe(true);
            // Same layer: the later in the document is the one on top.
            expect(
                dialogContent().compareDocumentPosition(panel()!) &
                    Node.DOCUMENT_POSITION_FOLLOWING,
            ).toBeTruthy();
            expect(dialogContent().contains(panel())).toBe(false);
        });

        it('takes focus into the grid, and is not dismissed by a press inside the panel', async () => {
            const onOpenChange = vi.fn();
            render(<InDialog onOpenChange={onOpenChange} />);
            await open();
            expect(document.activeElement).toBe(listbox());

            // The panel's own padding, then a swatch: neither is outside the dialog's layer.
            fireEvent.pointerDown(panel()!, { pointerType: 'mouse', button: 0 });
            fireEvent.click(panel()!);
            await settle();
            expect(panel()).not.toBeNull();
            fireEvent.pointerDown(swatch('#2A9D8F'), { pointerType: 'mouse', button: 0 });
            fireEvent.click(swatch('#2A9D8F'));
            await settle();
            expect(onOpenChange).not.toHaveBeenCalled();
            expect(panel()).toBeNull();
            expect(dialogContent()).toBeTruthy();
            expect(trigger().textContent).toContain('#2A9D8F');
        });

        it('closes the panel on the first Escape and the dialog on the next', async () => {
            const onOpenChange = vi.fn();
            render(<InDialog onOpenChange={onOpenChange} />);
            await open();

            key(listbox(), 'Escape');
            await settle();
            expect(panel()).toBeNull();
            expect(onOpenChange).not.toHaveBeenCalled();
            expect(document.activeElement).toBe(trigger());

            key(trigger(), 'Escape');
            await settle();
            expect(onOpenChange).toHaveBeenCalledWith(false);
        });

        it('lets a press on the dialog outside the panel close the panel only', async () => {
            const onOpenChange = vi.fn();
            render(<InDialog onOpenChange={onOpenChange} />);
            await open();
            const heading = document.querySelector<HTMLElement>('[role="dialog"] h2')!;
            fireEvent.pointerDown(heading, { pointerType: 'mouse', button: 0 });
            fireEvent.click(heading);
            await settle();
            expect(panel()).toBeNull();
            expect(onOpenChange).not.toHaveBeenCalled();
        });
    });
});

describe('ColourPicker, a required field and a labelled swatch', () => {
    const workshop = [
        { value: '#0D4F4F', label: 'Frame teal' },
        { value: '#C0392B', label: 'Repair red' },
        { value: '#F1C40F' },
    ];
    const valueText = () => trigger().textContent!.replace(/\s+/g, ' ').trim();
    const description = () =>
        trigger()
            .getAttribute('aria-describedby')!
            .split(' ')
            .map((id) => document.getElementById(id)?.textContent?.trim())
            .join(' | ');
    const offersNone = () => panelButtons().some((b) => b.textContent?.includes('No colour'));

    it('offers no "No colour" entry when it is required', async () => {
        mountPicker({ value: '#0D4F4F', required: true });
        await open();
        expect(offersNone()).toBe(false);
        expect(panelButtons().some((b) => b.hasAttribute('aria-pressed'))).toBe(false);
    });

    it('offers the entry again once it is not required', async () => {
        mountPicker({ value: '#0D4F4F' });
        await open();
        expect(offersNone()).toBe(true);
    });

    it('hides the entry when the field it sits in is required, whatever its own prop', async () => {
        render(
            <FormField label="Frame colour" required>
                {() => <ColourPicker defaultValue="#0D4F4F" required={false} />}
            </FormField>,
        );
        await open();
        expect(offersNone()).toBe(false);
    });

    it("trims a label in the swatch's name as in the field", async () => {
        mountPicker({ value: '#0D4F4F', palette: [{ value: '#0D4F4F', label: '  Frame teal  ' }] });
        expect(valueText()).toBe('Frame teal · #0D4F4F');
        await open();
        const option = document.querySelector('[role="option"]');
        expect(option?.getAttribute('aria-label')).toBe('Frame teal');
    });

    it('leaves no other way to empty a required field: an empty hex is refused', async () => {
        const { emitted } = mountPicker({ value: '#0D4F4F', required: true });
        await open();
        fireEvent.click(disclosure());
        await settle();
        type(hexInput(), '');
        key(hexInput(), 'Enter');
        await settle();
        expect(emitted).toEqual([]);
        expect(hexInput().getAttribute('aria-invalid')).toBe('true');
    });

    it('still shows an empty value the caller sets as no colour', () => {
        mountPicker({ value: '', required: true });
        expect(valueText()).toBe('No colour');
    });

    it("shows a labelled swatch's label first and its hex after it, muted", () => {
        mountPicker({ value: '#0d4f4f', palette: workshop, label: 'Frame colour' });
        expect(valueText()).toBe('Frame teal · #0D4F4F');
        const hex = document.getElementById(trigger().getAttribute('aria-describedby')!)!;
        expect(hex.textContent).toBe('#0D4F4F');
        expect(hex.parentElement!.parentElement!.textContent).toBe('Frame teal · #0D4F4F');
        expect(hex.parentElement!.className).toBe('text-muted-foreground');
        expect(hex.previousElementSibling!.getAttribute('aria-hidden')).toBe('true');
    });

    it('names the trigger, and so the panel, by the label, and describes it by the hex alone', async () => {
        mountPicker({ value: '#C0392B', palette: workshop, label: 'Frame colour' });
        expect(trigger().getAttribute('aria-label')).toBe(
            'Choose a colour, Frame colour, Repair red',
        );
        expect(description()).toBe('#C0392B');
        await open();
        const named = document.getElementById(panel()!.getAttribute('aria-labelledby')!);
        expect(named).toBe(trigger());
    });

    it('names the trigger by the label without a field label too', () => {
        mountPicker({ value: '#C0392B', palette: workshop });
        expect(trigger().getAttribute('aria-label')).toBe('Choose a colour, Repair red');
    });

    it('stays as it was for a swatch without a label, a custom colour and no colour', () => {
        const { rerender } = render(
            <ColourPicker value="#F1C40F" palette={workshop} label="Frame colour" />,
        );
        expect(valueText()).toBe('#F1C40F');
        expect(trigger().getAttribute('aria-label')).toBe('Choose a colour, Frame colour');
        rerender(<ColourPicker value="#123456" palette={workshop} label="Frame colour" />);
        expect(valueText()).toBe('#123456');
        expect(trigger().getAttribute('aria-label')).toBe('Choose a colour, Frame colour');
        rerender(<ColourPicker value="" palette={workshop} label="Frame colour" />);
        expect(valueText()).toBe('No colour');
        expect(description()).toBe('No colour');
    });

    it('follows the value from one labelled swatch to the next', async () => {
        const { emitted } = mountPicker({ value: '#0D4F4F', palette: workshop });
        await open();
        fireEvent.click(swatch('Repair red'));
        await settle();
        expect(emitted).toEqual(['#C0392B']);
        expect(valueText()).toBe('Repair red · #C0392B');
    });

    it('spells the hex after the label as hexCase says', () => {
        mountPicker({ value: '#0D4F4F', palette: workshop, hexCase: 'lower' });
        expect(valueText()).toBe('Frame teal · #0d4f4f');
    });
});

describe('ColourPicker, mixing a colour', () => {
    const well = () =>
        document.querySelector<HTMLInputElement>('[data-slot="popover-panel"] input[type="color"]');
    const hexField = () =>
        document.querySelector<HTMLInputElement>('[data-slot="popover-panel"] input[type="text"]')!;

    async function openCustom(props: PickerProps = {}) {
        const view = mountPicker({ mixable: true, ...props });
        await open();
        if (!hexField()) {
            fireEvent.click(disclosure());
            await settle();
        }
        return view;
    }

    it('puts the system picker where the dot sits, named by the contract', async () => {
        await openCustom();
        const input = well()!;
        expect(input.type).toBe('color');
        expect(input.getAttribute('aria-label')).toBe('Mix your own');
        const box = input.parentElement!;
        expect(box.className).toContain('size-5');
        expect(box.className).toContain('ring-1');
        expect(box.className).toContain('ring-foreground/15');
        // The ring is the keyboard's: a press that opens the system picker draws none.
        expect(box.className).toContain('has-[input:focus-visible]:ring-offset-2');
        expect(box.className).not.toContain('focus-within:');
        expect(box.parentElement).toBe(hexField().parentElement);
        expect(
            box.compareDocumentPosition(hexField()) & Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
    });

    it('writes the hex field while mixing, and emits once when the mix is done', async () => {
        const { emitted } = await openCustom();
        fireEvent.input(well()!, { target: { value: '#1f6f78' } });
        expect(hexField().value).toBe('#1F6F78');
        expect(emitted).toEqual([]);
        act(() => {
            well()!.dispatchEvent(new Event('change', { bubbles: true }));
        });
        await settle();
        expect(emitted).toEqual(['#1F6F78']);
    });

    it('sets the well from a typed hex', async () => {
        await openCustom();
        type(hexField(), '#2a2a2a');
        expect(well()!.value).toBe('#2a2a2a');
    });

    it('stays open when focus leaves for the system picker, and closes when it moves outside', async () => {
        await openCustom();
        act(() => well()!.focus());
        // A system picker takes the window's focus: the page sees a focusout to nothing and a
        // window blur, and neither a pointer press nor a focusin outside, which is what dismisses.
        fireEvent.focusOut(well()!, { relatedTarget: null });
        fireEvent.blur(window);
        await settle();
        expect(panel()).not.toBeNull();
        const outside = document.body.appendChild(document.createElement('button'));
        act(() => outside.focus());
        await settle();
        expect(panel()).toBeNull();
    });

    it('holds a colour that is not black while the field is empty, so black can be mixed', async () => {
        const { emitted } = await openCustom();
        expect(hexField().value).toBe('');
        expect(well()!.value).not.toBe('#000000');
        fireEvent.input(well()!, { target: { value: '#000000' } });
        act(() => {
            well()!.dispatchEvent(new Event('change', { bubbles: true }));
        });
        await settle();
        expect(emitted).toEqual(['#000000']);
    });

    it('draws no well without mixable', async () => {
        mountPicker({ value: '#123456' });
        await open();
        expect(well()).toBeNull();
        expect(hexField()).not.toBeNull();
    });

    it('commits nothing on an Enter an input method composes with', async () => {
        const { emitted } = await openCustom();
        type(hexField(), '#2a2a2a');
        fireEvent.keyDown(hexField(), { key: 'Enter', isComposing: true });
        await settle();
        expect(emitted).toEqual([]);
        expect(panel()).not.toBeNull();
    });
});

describe('ColourPicker types', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it("takes no type, which it writes over a consumer's", () => {
        const written: Partial<Parameters<typeof ColourPicker>[0]>[] = [
            // @ts-expect-error — the trigger writes its own `type`, `button`
            { type: 'submit' },
        ];
        expect(written).toHaveLength(1);
    });
});

/**
 * Issue 187: the picker inside a container of the application's own that closes on a `document`
 * keydown and skips a cancelled key. Opening moves the focus into the panel, and the first Escape
 * there closes the panel alone (the engine claims it from the
 * document's capture phase, issue 178).
 */
describe('ColourPicker over a container that closes on a document Escape', () => {
    let containerClosed = 0;
    const container = (event: KeyboardEvent) => {
        if (event.key === 'Escape' && !event.defaultPrevented) containerClosed += 1;
    };
    afterEach(() => {
        document.removeEventListener('keydown', container);
        window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape' }));
    });

    it('closes only the panel, with the focus back on the trigger', async () => {
        containerClosed = 0;
        document.addEventListener('keydown', container);
        mountPicker();
        await open();
        const focused = document.activeElement as HTMLElement;
        expect(panel()?.contains(focused)).toBe(true);

        const event = new KeyboardEvent('keydown', {
            key: 'Escape',
            bubbles: true,
            cancelable: true,
        });
        act(() => void (document.activeElement as HTMLElement).dispatchEvent(event));
        await settle();

        expect(event.defaultPrevented).toBe(true);
        expect(containerClosed).toBe(0);
        expect(panel()).toBeNull();
        expect(document.activeElement).toBe(trigger());
    });
});

import { StrictMode, useState } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { installDomShims } from '../../test/dom';
import * as barrel from '../../index';
import { Dialog, TimePicker } from '../../index';
import type { ComponentProps } from 'react';

installDomShims();

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    document.body.removeAttribute('style');
});

type PickerProps = ComponentProps<typeof TimePicker>;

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
        <TimePicker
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

const input = () => document.querySelector<HTMLInputElement>('[data-slot="input"] input')!;
const trigger = () => document.querySelector<HTMLButtonElement>('button[aria-expanded]')!;
const panel = () => document.querySelector<HTMLElement>('[data-slot="popover-panel"]');
const column = (name: 'hour' | 'minute') =>
    [...document.querySelectorAll<HTMLElement>('[role="listbox"]')][name === 'hour' ? 0 : 1]!;
const options = (name: 'hour' | 'minute') => [
    ...column(name).querySelectorAll<HTMLElement>('[role="option"]'),
];
const optionText = (name: 'hour' | 'minute') => options(name).map((o) => o.textContent?.trim());
const selected = (name: 'hour' | 'minute') =>
    options(name)
        .filter((o) => o.getAttribute('aria-selected') === 'true')
        .map((o) => o.textContent?.trim());
const option = (name: 'hour' | 'minute', text: string) =>
    options(name).find((o) => o.textContent?.trim() === text)!;
const stops = () =>
    [...document.querySelectorAll<HTMLElement>('[role="option"]')].filter((o) => o.tabIndex >= 0);
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

async function open() {
    fireEvent.click(trigger());
    await settle();
}

/** What the accessibility tree calls this element: its `aria-labelledby` text, else `aria-label`. */
function nameOf(el: HTMLElement): string | null {
    const ids = el.getAttribute('aria-labelledby');
    if (ids) {
        return ids
            .split(' ')
            .map((id) => document.getElementById(id)?.textContent?.trim() ?? '')
            .join(' ');
    }
    return el.getAttribute('aria-label');
}

/** A key press; returns false when something called `preventDefault()` on it. */
const key = (el: Element, name: string, init: KeyboardEventInit = {}) =>
    fireEvent.keyDown(el, { key: name, ...init });

function type(value: string) {
    fireEvent.change(input(), { target: { value } });
}

describe('TimePicker', () => {
    describe('the field', () => {
        it('shows the model as hh:mm, shortening one that carries seconds', () => {
            mountPicker({ value: '09:30' });
            expect(input().value).toBe('09:30');
            cleanup();
            mountPicker({ value: '09:30:00' });
            expect(input().value).toBe('09:30');
        });

        it('is a text field with the numeric keyboard, and names its label', () => {
            const { container } = mountPicker({ label: 'Start time' });
            expect(input().getAttribute('type')).toBe('text');
            expect(input().getAttribute('inputmode')).toBe('numeric');
            expect(input().getAttribute('autocomplete')).toBe('off');
            const label = container.querySelector('label')!;
            expect(label.textContent).toContain('Start time');
            expect(label.getAttribute('for')).toBe(input().id);
            expect(input().id).not.toBe('');
        });

        it('commits a whole time as it is typed', () => {
            const { emitted } = mountPicker({ value: '' });
            type('14:45');
            expect(emitted).toEqual(['14:45']);

            type('9:30');
            expect(emitted.at(-1)).toBe('09:30');
        });

        it('does not commit while the text is not yet a whole time', () => {
            const { emitted } = mountPicker({ value: '09:30' });
            for (const partial of ['1', '14', '14:', '14:4', '25:00', 'abc']) type(partial);
            expect(emitted).toEqual([]);
            // The text stays what was typed: the field is not rewritten under the fingers.
            expect(input().value).toBe('abc');
        });

        it('puts the last committed time back when the field is left unfinished', () => {
            const { emitted } = mountPicker({ value: '09:30' });
            type('14:');
            fireEvent.blur(input());
            expect(input().value).toBe('09:30');
            expect(emitted).toEqual([]);
        });

        it.each([
            ['1430', '14:30'],
            ['1000', '10:00'],
            ['1230', '12:30'],
            ['2015', '20:15'],
            ['0930', '09:30'],
        ])(
            'reads %s digit by digit and ends on %s, committing only at the fourth',
            (digits, shown) => {
                const { emitted } = mountPicker({ value: '' });
                for (let n = 1; n <= digits.length; n += 1) {
                    type(digits.slice(0, n));
                    if (n < 4) {
                        // Not a commit, and not a rewrite: `143` must not become `01:43` under the fingers.
                        expect(emitted).toEqual([]);
                        expect(input().value).toBe(digits.slice(0, n));
                    }
                }
                expect(emitted).toEqual([shown]);
                expect(input().value).toBe(shown);
                fireEvent.blur(input());
                expect(input().value).toBe(shown);
                expect(emitted).toEqual([shown]);
            },
        );

        it('reads three digits on blur, and on Enter, and not before', () => {
            const view = mountPicker({ value: '' });
            for (const prefix of ['9', '93', '930']) type(prefix);
            expect(view.emitted).toEqual([]);
            fireEvent.blur(input());
            expect(view.emitted).toEqual(['09:30']);
            expect(input().value).toBe('09:30');

            cleanup();
            const second = mountPicker({ value: '' });
            type('143');
            expect(second.emitted).toEqual([]);
            key(input(), 'Enter');
            expect(second.emitted).toEqual(['01:43']);
            expect(input().value).toBe('01:43');
        });

        it('treats an empty value as empty rather than as midnight', async () => {
            const { emitted } = mountPicker({ value: '', placeholder: 'hh:mm' });
            expect(input().value).toBe('');
            expect(input().getAttribute('placeholder')).toBe('hh:mm');
            expect(emitted).toEqual([]);

            await open();
            expect(selected('hour')).toEqual([]);
            expect(selected('minute')).toEqual([]);
        });

        it('empties the model when the text is cleared', () => {
            const { emitted } = mountPicker({ value: '09:30' });
            type('');
            expect(emitted).toEqual(['']);
        });

        it('does not report an empty model again when the text is cleared on an empty field', () => {
            const { emitted } = mountPicker({ value: '' });
            type('   ');
            expect(emitted).toEqual([]);
        });

        it('follows the model when the parent replaces it', () => {
            const view = render(<TimePicker value="09:30" />);
            expect(input().value).toBe('09:30');
            view.rerender(<TimePicker value="17:00" />);
            expect(input().value).toBe('17:00');
        });

        it('shortens a model that carries seconds, once, so the form never holds the long one', () => {
            const long = mountPicker({ value: '09:30:00' });
            expect(long.emitted).toEqual(['09:30']);
            cleanup();
            const short = mountPicker({ value: '09:30' });
            expect(short.emitted).toEqual([]);
            cleanup();
            const empty = mountPicker({ value: '' });
            expect(empty.emitted).toEqual([]);
        });

        it('shortens a model that carries seconds once under StrictMode, as the Vue family does', () => {
            // StrictMode runs every effect twice on mount; the report is still one.
            const emitted: string[] = [];
            render(
                <StrictMode>
                    <TimePicker value="09:30:00" onValueChange={(v) => emitted.push(v)} />
                </StrictMode>,
            );
            expect(emitted).toEqual(['09:30']);
        });

        it('shortens a long model again when the parent writes it back after it settled', () => {
            // A form reset to a stored value: long, settled short, long again. Each long value is
            // reported, as the Vue family's immediate watch reports every change of the model.
            const emitted: string[] = [];
            const onValueChange = (v: string) => emitted.push(v);
            const view = render(<TimePicker value="09:30:00" onValueChange={onValueChange} />);
            view.rerender(<TimePicker value="09:30" onValueChange={onValueChange} />);
            view.rerender(<TimePicker value="09:30:00" onValueChange={onValueChange} />);
            expect(emitted).toEqual(['09:30', '09:30']);
        });

        it('shortens a model that carries seconds once when the parent keeps its prop', () => {
            const { emitted } = mountPicker({ value: '09:30:45', held: false });
            expect(emitted).toEqual(['09:30']);
            expect(input().value).toBe('09:30');
            // Leaving the field reports it again while the prop still holds the long form: the
            // blur compares the time with the prop, as the Vue family does (probed).
            fireEvent.blur(input());
            expect(emitted).toEqual(['09:30', '09:30']);
        });

        it('passes required, disabled and the caller attributes to the input', () => {
            mountPicker({
                required: true,
                disabled: true,
                id: 'start',
                name: 'start',
                'data-testid': 'start-time',
            } as PickerProps);
            expect(input().hasAttribute('required')).toBe(true);
            expect(input().hasAttribute('disabled')).toBe(true);
            expect(input().id).toBe('start');
            expect(input().getAttribute('name')).toBe('start');
            expect(input().getAttribute('data-testid')).toBe('start-time');
        });

        it('says what is wrong, and ties the hint and the error to the input', () => {
            const { container } = mountPicker({
                error: 'Must be in opening hours',
                hint: 'Local time',
            });
            expect(input().getAttribute('aria-invalid')).toBe('true');
            const alert = container.querySelector('[role="alert"]')!;
            expect(alert.textContent).toBe('Must be in opening hours');
            const described = input().getAttribute('aria-describedby')!.split(' ');
            expect(described).toContain(alert.id);
            expect(described).toContain(
                container.querySelector('[data-testid="time-picker-hint"]')!.id,
            );
        });

        it('has no aria-invalid and no alert without an error', () => {
            const { container } = mountPicker({ hint: 'Local time' });
            expect(input().hasAttribute('aria-invalid')).toBe(false);
            expect(container.querySelector('[role="alert"]')).toBeNull();
        });

        it("keeps a consumer's aria-describedby in front of its own ids, and its aria-invalid until an error", () => {
            mountPicker({
                hint: 'Local time',
                'aria-describedby': 'outside',
                'aria-invalid': true,
            });
            expect(input().getAttribute('aria-describedby')!.split(' ')[0]).toBe('outside');
            expect(input().getAttribute('aria-invalid')).toBe('true');
            cleanup();
            mountPicker({ error: 'Bad', 'aria-invalid': false });
            expect(input().getAttribute('aria-invalid')).toBe('true');
        });
    });

    describe('what the page reaches it by', () => {
        it('is exported from the root barrel', () => {
            expect(barrel.TimePicker).toBe(TimePicker);
        });

        it('carries the form-field, label and input slots the page density settings address', () => {
            const { container } = mountPicker({ label: 'Start time' });
            expect(container.firstElementChild?.getAttribute('data-slot')).toBe('form-field');
            expect(container.querySelector('label')?.getAttribute('data-slot')).toBe('label');
            const box = container.querySelector('[data-slot="input"]')!;
            expect(box.querySelector('input')).not.toBeNull();
            expect(box.querySelector('button')).not.toBeNull();
        });

        it('marks a required field in the label, hidden from the accessibility tree', () => {
            const { container } = mountPicker({ label: 'Start time', required: true });
            const marker = container.querySelector('label span')!;
            expect(marker.textContent).toBe('*');
            expect(marker.getAttribute('aria-hidden')).toBe('true');
        });

        // Fails if: a field that draws its own label marks it differently from a `FormField` beside it.
        it("draws the FormField's own required marker", () => {
            const { container } = mountPicker({ label: 'Start time', required: true });
            const own = container.querySelector('label [data-slot="form-field-required"]')!;
            const field = render(
                <barrel.FormField label="Start time" required>
                    {() => <input />}
                </barrel.FormField>,
            );
            const theirs = field.container.querySelector('[data-slot="form-field-required"]')!;
            expect(own.outerHTML).toBe(theirs.outerHTML);
        });

        it('puts className and style on the outer element and every other attribute on the input', () => {
            const { container } = mountPicker({
                className: 'w-64',
                style: { opacity: 0.9 },
                name: 'start',
                'data-testid': 'field',
            } as PickerProps);
            const outer = container.firstElementChild as HTMLElement;
            expect(outer.className).toContain('w-64');
            expect(outer.style.opacity).toBe('0.9');
            expect(input().getAttribute('name')).toBe('start');
            expect(input().getAttribute('data-testid')).toBe('field');
            expect(input().className).not.toContain('w-64');
            expect(outer.getAttribute('data-testid')).toBeNull();
        });

        it("lets a consumer's className win over the outer element's own gap", () => {
            const { container } = mountPicker({ className: 'gap-4' });
            const outer = container.firstElementChild as HTMLElement;
            expect(outer.className).toContain('gap-4');
            expect(outer.className).not.toContain('gap-1.5');
        });

        it('does not let a consumer data-slot replace the ones the family draws', () => {
            const { container } = mountPicker({
                label: 'Start',
                // @ts-expect-error a data attribute is not in the prop type
                'data-slot': 'mine',
            });
            // Like the Vue fallthrough, the attribute lands on the input, which draws no slot of its own.
            expect(container.firstElementChild?.getAttribute('data-slot')).toBe('form-field');
            expect(container.querySelector('label')?.getAttribute('data-slot')).toBe('label');
            expect(container.querySelector('[data-slot="input"]')).not.toBeNull();
        });

        it('keeps what it writes on the input when a consumer passes it as undefined', () => {
            mountPicker({
                // @ts-expect-error `type` is the family's own and not in the prop type
                type: undefined,
                inputMode: undefined,
                autoComplete: undefined,
                'aria-describedby': undefined,
                'aria-invalid': undefined,
                id: undefined,
                hint: 'Local time',
            });
            expect(input().getAttribute('type')).toBe('text');
            expect(input().getAttribute('inputmode')).toBe('numeric');
            expect(input().getAttribute('autocomplete')).toBe('off');
            expect(input().id).not.toBe('');
            expect(
                document.getElementById(input().getAttribute('aria-describedby')!),
            ).not.toBeNull();
        });

        it('does not let a consumer type, inputMode or autoComplete replace what it writes', () => {
            mountPicker({
                // @ts-expect-error `type` is the family's own and not in the prop type
                type: 'number',
                inputMode: 'text',
                autoComplete: 'on',
            });
            expect(input().getAttribute('type')).toBe('text');
            expect(input().getAttribute('inputmode')).toBe('numeric');
            expect(input().getAttribute('autocomplete')).toBe('off');
        });

        it('hands the input to a ref', () => {
            const ref = { current: null as HTMLInputElement | null };
            mountPicker({ ref });
            expect(ref.current).toBe(input());
        });

        it('runs a consumer onChange, onKeyDown and onBlur before its own work', () => {
            const order: string[] = [];
            const { emitted } = mountPicker({
                value: '',
                onChange: () => order.push(`change ${emitted.length}`),
                onKeyDown: () => order.push('keydown'),
                onBlur: () => order.push('blur'),
            });
            type('1430');
            key(input(), 'Enter');
            fireEvent.blur(input());
            expect(order).toEqual(['change 0', 'keydown', 'blur']);
            expect(emitted).toEqual(['14:30']);
        });

        it('keeps a consumer aria-expanded, aria-controls and data-state off the trigger', async () => {
            mountPicker({
                'aria-expanded': true,
                'aria-controls': 'mine',
                'data-state': 'open',
            } as PickerProps);
            // They land on the input, like every other attribute, and never on the button.
            expect(input().getAttribute('aria-expanded')).toBe('true');
            expect(trigger().getAttribute('aria-expanded')).toBe('false');
            expect(trigger().hasAttribute('aria-controls')).toBe(false);
            expect(trigger().getAttribute('data-state')).toBe('closed');
            await open();
            expect(trigger().getAttribute('aria-expanded')).toBe('true');
            expect(trigger().getAttribute('aria-controls')).toBe(panel()?.id);
            expect(trigger().getAttribute('data-state')).toBe('open');
            expect(input().getAttribute('aria-expanded')).toBe('true');
        });
    });

    describe('the trigger and the panel', () => {
        it('lets the clock glyph be replaced through clockIcon', () => {
            render(<TimePicker value="" clockIcon={<b data-testid="mine">c</b>} />);
            const button = trigger();
            expect(button.querySelector('[data-testid="mine"]')).not.toBeNull();
            expect(button.querySelector('svg')).toBeNull();
            cleanup();
            // And without it the drawn glyph is there: an emptied fallback fails here.
            render(<TimePicker value="" />);
            expect(trigger().querySelector('svg')).not.toBeNull();
            cleanup();
            // A node that draws nothing falls back to the drawn glyph, as an empty Vue slot does.
            render(<TimePicker value="" clockIcon={null} />);
            expect(trigger().querySelector('svg')).not.toBeNull();
        });

        it('centres the minute column on a stored minute a fine raster puts out of sight', async () => {
            // jsdom has no layout, so the measures the centring reads are given: 30px cells, a 176px
            // window. WHAT THIS DOES NOT PROVE: with the measures stubbed they are available at once,
            // so this cannot tell a first opening from a later one, or a list that mounts late from
            // one that is there.
            const defs: [string, PropertyDescriptor][] = [
                [
                    'offsetTop',
                    {
                        get() {
                            return (this as HTMLElement).dataset.value
                                ? Number((this as HTMLElement).dataset.value) * 30
                                : 0;
                        },
                    },
                ],
                [
                    'clientHeight',
                    {
                        get() {
                            return (this as HTMLElement).getAttribute('role') === 'listbox'
                                ? 176
                                : 30;
                        },
                    },
                ],
            ];
            // What jsdom defined is put back afterwards, not deleted: later tests read it too.
            const originals = defs.map(
                ([name]) =>
                    [name, Object.getOwnPropertyDescriptor(HTMLElement.prototype, name)] as const,
            );
            defs.forEach(([name, desc]) =>
                Object.defineProperty(HTMLElement.prototype, name, { ...desc, configurable: true }),
            );
            try {
                mountPicker({ value: '09:50', minuteStep: 5 });
                await open();
                await settle();
                // Minute 50 asks for a scroll; so does hour 09 in the other column.
                expect(column('minute').scrollTop).not.toBe(0);
                expect(column('hour').scrollTop).not.toBe(0);
            } finally {
                originals.forEach(([name, original]) => {
                    if (original) {
                        Object.defineProperty(HTMLElement.prototype, name, original);
                    } else {
                        delete (HTMLElement.prototype as never)[name];
                    }
                });
            }
        });

        it('positions both columns, so the open-time centring measures from the list', async () => {
            mountPicker({ value: '09:30' });
            await open();
            expect(column('hour').classList.contains('relative')).toBe(true);
            expect(column('minute').classList.contains('relative')).toBe(true);
        });

        it('is named for what it does, and that name is the panel’s name', async () => {
            mountPicker();
            expect(trigger().getAttribute('aria-label')).toBe('Choose a time');
            expect(trigger().getAttribute('aria-expanded')).toBe('false');
            expect(trigger().getAttribute('type')).toBe('button');

            await open();
            expect(trigger().getAttribute('aria-expanded')).toBe('true');
            expect(panel()?.getAttribute('role')).toBe('dialog');
            expect(panel()?.getAttribute('aria-labelledby')).toBe(trigger().id);
            expect(trigger().id).not.toBe('');
        });

        it('opens inward, its right edge held to the trigger’s, so it does not hang off the field', async () => {
            mountPicker();
            await open();
            expect(panel()?.getAttribute('data-align')).toBe('end');
        });

        it('stays shut when disabled, whatever drives the trigger', async () => {
            mountPicker({ disabled: true });
            expect(trigger().disabled).toBe(true);
            // A native disabled button swallows the click by itself, which would pass this test
            // with the shell never told. Enabling the element leaves only the shell to refuse.
            trigger().disabled = false;
            await open();
            expect(panel()).toBeNull();
        });

        it('names the trigger, and so the panel, after its field as well as the action', async () => {
            mountPicker({ label: 'Start time' });
            mountPicker({ label: 'End time' });
            const [start, end] = [
                ...document.querySelectorAll<HTMLButtonElement>('button[aria-expanded]'),
            ];
            expect(start!.getAttribute('aria-label')).toBe('Choose a time, Start time');
            expect(end!.getAttribute('aria-label')).toBe('Choose a time, End time');

            fireEvent.click(start!);
            await settle();
            expect(panel()?.getAttribute('aria-labelledby')).toBe(start!.id);
        });

        it('keeps a bare action name where there is no label', () => {
            mountPicker();
            expect(trigger().getAttribute('aria-label')).toBe('Choose a time');
        });

        it('keeps the contract’s wording for a member `labels` names as undefined', async () => {
            mountPicker({ labels: { timePickerHour: undefined, timePickerChoose: undefined } });
            expect(trigger().getAttribute('aria-label')).toBe('Choose a time');
            await open();
            expect(nameOf(column('hour'))).toBe('Hour');
        });

        it('names the two columns from the contract, and lets `labels` replace them', async () => {
            mountPicker();
            await open();
            expect(nameOf(column('hour'))).toBe('Hour');
            expect(nameOf(column('minute'))).toBe('Minute');
            cleanup();
            document.body.innerHTML = '';

            mountPicker({ labels: { timePickerHour: 'Stunde', timePickerChoose: 'Zeit' } });
            expect(trigger().getAttribute('aria-label')).toBe('Zeit');
            await open();
            expect(nameOf(column('hour'))).toBe('Stunde');
            // A member `labels` leaves out keeps the contract's wording.
            expect(nameOf(column('minute'))).toBe('Minute');
        });

        it('takes its wording from a provider above it', () => {
            render(
                <UiLabelsProvider labels={{ timePickerChoose: 'Uhrzeit wählen' }}>
                    <TimePicker value="" />
                </UiLabelsProvider>,
            );
            expect(trigger().getAttribute('aria-label')).toBe('Uhrzeit wählen');
        });

        it('lists the twenty-four hours and, by default, the quarter hours', async () => {
            mountPicker();
            await open();
            expect(options('hour')).toHaveLength(24);
            expect(optionText('minute')).toEqual(['00', '15', '30', '45']);
        });

        it('takes its minute raster from `minuteStep`', async () => {
            mountPicker({ minuteStep: 5 });
            await open();
            expect(options('minute')).toHaveLength(12);
        });

        it('picks an hour and a minute from the two columns, and stays open for the second', async () => {
            const { emitted } = mountPicker({ value: '09:30' });
            await open();

            fireEvent.click(option('hour', '14'));
            await settle();
            expect(emitted.at(-1)).toBe('14:30');

            fireEvent.click(option('minute', '45'));
            await settle();
            expect(emitted.at(-1)).toBe('14:45');
            expect(input().value).toBe('14:45');
            expect(panel()).not.toBeNull();
        });

        it('completes an empty field with 00 for the half not picked yet', async () => {
            const { emitted } = mountPicker({ value: '' });
            await open();
            fireEvent.click(option('hour', '08'));
            await settle();
            expect(emitted).toEqual(['08:00']);
        });

        it('completes an empty field with 00 for the hour when a minute is picked first', async () => {
            const { emitted } = mountPicker({ value: '' });
            await open();
            fireEvent.click(option('minute', '45'));
            await settle();
            expect(emitted).toEqual(['00:45']);
        });

        it('marks the hour and the minute in force with aria-selected, and only those', async () => {
            mountPicker({ value: '09:30' });
            await open();
            expect(selected('hour')).toEqual(['09']);
            expect(selected('minute')).toEqual(['30']);
            expect(option('hour', '10').getAttribute('aria-selected')).toBe('false');
        });

        it('keeps an off-raster minute selectable by showing it as chosen', async () => {
            const { emitted } = mountPicker({ value: '09:07' });
            await open();
            // In its place in the column, not at the end, and the raster is otherwise intact.
            expect(optionText('minute')).toEqual(['00', '07', '15', '30', '45']);
            expect(selected('minute')).toEqual(['07']);
            expect(input().value).toBe('09:07');

            // Picking an hour must not round the minute onto the raster.
            fireEvent.click(option('hour', '10'));
            await settle();
            expect(emitted.at(-1)).toBe('10:07');
        });

        it('drops the off-raster entry once another minute is chosen', async () => {
            mountPicker({ value: '09:07' });
            await open();
            fireEvent.click(option('minute', '15'));
            await settle();
            expect(optionText('minute')).toEqual(['00', '15', '30', '45']);
        });

        it('closes the panel with nothing reported when it is opened and shut again', async () => {
            const { emitted } = mountPicker({ value: '09:30' });
            await open();
            fireEvent.click(trigger());
            await settle();
            expect(panel()).toBeNull();
            expect(emitted).toEqual([]);
        });
    });

    describe('the keyboard', () => {
        it('holds one tab stop between both columns, on the hour in force', async () => {
            mountPicker({ value: '09:30' });
            await open();
            expect(stops()).toEqual([option('hour', '09')]);
            expect(document.activeElement).toBe(option('hour', '09'));
        });

        it('starts the stop on the morning when nothing is chosen, not on midnight', async () => {
            mountPicker({ value: '' });
            await open();
            expect(stops()).toEqual([option('hour', '08')]);
        });

        it('walks a column with the arrow keys without choosing anything', async () => {
            const { emitted } = mountPicker({ value: '09:30' });
            await open();

            key(option('hour', '09'), 'ArrowDown');
            await settle();
            expect(document.activeElement).toBe(option('hour', '10'));
            key(option('hour', '10'), 'ArrowUp');
            key(option('hour', '09'), 'ArrowUp');
            await settle();
            expect(document.activeElement).toBe(option('hour', '08'));
            expect(emitted).toEqual([]);
            // Still exactly one tab stop, and it followed the focus.
            expect(stops()).toEqual([option('hour', '08')]);
        });

        it('moves a page at a time with PageUp and PageDown, and stops at the ends', async () => {
            mountPicker({ value: '09:30' });
            await open();
            key(option('hour', '09'), 'PageDown');
            await settle();
            expect(document.activeElement).toBe(option('hour', '15'));
            key(option('hour', '15'), 'PageDown');
            key(option('hour', '21'), 'PageDown');
            await settle();
            expect(document.activeElement).toBe(option('hour', '23'));
            key(option('hour', '23'), 'ArrowDown');
            await settle();
            expect(document.activeElement).toBe(option('hour', '23'));
            key(option('hour', '23'), 'PageUp');
            await settle();
            expect(document.activeElement).toBe(option('hour', '17'));
        });

        it('stops at the ends of a column, and Home and End jump to them', async () => {
            mountPicker({ value: '00:00' });
            await open();
            key(option('hour', '00'), 'ArrowUp');
            await settle();
            expect(document.activeElement).toBe(option('hour', '00'));
            key(option('hour', '00'), 'End');
            await settle();
            expect(document.activeElement).toBe(option('hour', '23'));
            key(option('hour', '23'), 'Home');
            await settle();
            expect(document.activeElement).toBe(option('hour', '00'));
        });

        it('crosses between the columns with the left and right arrows', async () => {
            mountPicker({ value: '09:30' });
            await open();
            key(option('hour', '09'), 'ArrowRight');
            await settle();
            expect(document.activeElement).toBe(option('minute', '30'));
            key(option('minute', '30'), 'ArrowLeft');
            await settle();
            expect(document.activeElement).toBe(option('hour', '09'));
        });

        it('lands on the first minute when the other column has nothing chosen', async () => {
            mountPicker({ value: '' });
            await open();
            key(option('hour', '08'), 'ArrowRight');
            await settle();
            expect(document.activeElement).toBe(option('minute', '00'));
        });

        it('does nothing for the arrow that points away from the other column', async () => {
            mountPicker({ value: '09:30' });
            await open();
            // Left in the hour column and Right in the minute column have nowhere to go: the
            // key is not taken, which is what lets a browser or a parent use it.
            expect(key(option('hour', '09'), 'ArrowLeft')).toBe(true);
            expect(key(option('hour', '09'), 'ArrowRight')).toBe(false);
            await settle();
            expect(key(option('minute', '30'), 'ArrowRight')).toBe(true);
            expect(document.activeElement).toBe(option('minute', '30'));
        });

        it('resets the tab stop on every open, not only the first', async () => {
            mountPicker({ value: '09:30' });
            await open();
            key(option('hour', '09'), 'ArrowRight');
            await settle();
            key(option('minute', '30'), 'ArrowDown');
            await settle();
            expect(option('minute', '45').tabIndex).toBe(0);

            key(option('minute', '45'), 'Escape');
            await settle();
            expect(panel()).toBeNull();

            await open();
            expect(stops()).toEqual([option('hour', '09')]);
        });

        it('closes on Escape and gives the focus back to the trigger', async () => {
            const { emitted } = mountPicker({ value: '09:30' });
            await open();
            key(option('hour', '09'), 'Escape');
            await settle();
            expect(panel()).toBeNull();
            expect(document.activeElement).toBe(trigger());
            expect(emitted).toEqual([]);
        });

        it('opens and picks from the keyboard through the options own click', async () => {
            const { emitted } = mountPicker({ value: '09:30' });
            await open();
            key(option('hour', '09'), 'ArrowDown');
            await settle();
            // Enter and Space on a native button end in its click; moving picked nothing.
            expect(emitted).toEqual([]);
            fireEvent.click(document.activeElement!);
            await settle();
            expect(emitted).toEqual(['10:30']);
        });

        // The panel has no focus trap, and what Tab does there is the engine's loop, the same as
        // the Vue family's (probed): with one tab stop for both columns, Tab and Shift+Tab on it
        // are taken, focus stays on it and the panel stays open. A Tab between two stops is the
        // browser's own move, which jsdom does not make. The Vue family's docblock says Tab
        // leaves the panel; that sentence is wrong of the Vue code, which keeps Tab in it (probed).
        it('keeps Tab and Shift+Tab on the one stop, with the panel open', async () => {
            const { emitted } = mountPicker({ value: '09:30' });
            await open();
            const stop = option('hour', '09');
            expect(key(stop, 'Tab')).toBe(false);
            expect(document.activeElement).toBe(stop);
            expect(panel()).not.toBeNull();
            expect(key(stop, 'Tab', { shiftKey: true })).toBe(false);
            expect(document.activeElement).toBe(stop);
            expect(panel()).not.toBeNull();
            expect(emitted).toEqual([]);
        });

        it('has exactly one tab stop in the whole panel, so Tab never walks the columns', async () => {
            mountPicker({ value: '09:30' });
            await open();
            const reachable = [
                ...panel()!.querySelectorAll<HTMLElement>('button, input, [tabindex]'),
            ].filter((el) => el.tabIndex >= 0);
            expect(reachable).toEqual([option('hour', '09')]);
        });
    });

    describe('a value the field cannot hold', () => {
        const SHAPE = /^(\d\d:\d\d)?$/;

        it('keeps a typed 25:99 as text, reports nothing and puts the last time back on blur', () => {
            const { emitted } = mountPicker({ value: '09:30' });
            type('25:99');
            expect(input().value).toBe('25:99');
            key(input(), 'Enter');
            expect(emitted).toEqual([]);
            fireEvent.blur(input());
            expect(input().value).toBe('09:30');
            expect(emitted).toEqual([]);
        });

        it('treats half a time as not a time: kept while typing, put back on blur, never reported on leaving', () => {
            const { emitted } = mountPicker({ value: '' });
            for (const half of ['14:', ':30', '14:30:', '14:30:9']) {
                type(half);
                expect(input().value).toBe(half);
                // `14:3` and `1:5` are short forms, read on Enter and on blur alike (14:03, 01:05):
                // the typed forms below pin that.
                key(input(), 'Enter');
                fireEvent.blur(input());
                expect(input().value).toBe('');
            }
            expect(emitted).toEqual([]);
        });

        it('puts the last time back for half a time on a field that holds one', () => {
            const { emitted } = mountPicker({ value: '17:00' });
            type('9:');
            fireEvent.blur(input());
            expect(input().value).toBe('17:00');
            expect(emitted).toEqual([]);
        });

        it('reads a pasted string with spaces round it, and refuses spaces inside it', () => {
            const view = mountPicker({ value: '' });
            type(' 14:30 ');
            expect(view.emitted).toEqual(['14:30']);
            // Settled to the canonical text as the model followed.
            expect(input().value).toBe('14:30');

            cleanup();
            const refused = mountPicker({ value: '' });
            for (const spaced of ['1 4:30', '14 :30', '14: 30', '14 30', '1 430']) {
                type(spaced);
                key(input(), 'Enter');
                fireEvent.blur(input());
                expect(input().value).toBe('');
            }
            expect(refused.emitted).toEqual([]);
        });

        it('shortens a pasted time that carries seconds and refuses seconds out of range', () => {
            const view = mountPicker({ value: '' });
            type('14:30:15');
            expect(view.emitted).toEqual(['14:30']);
            cleanup();
            const refused = mountPicker({ value: '' });
            type('14:30:99');
            fireEvent.blur(input());
            expect(refused.emitted).toEqual([]);
            expect(input().value).toBe('');
        });

        it('shows nothing, and reports nothing, for a model that is not a time at all', () => {
            for (const odd of ['25:99', 'abc', '9:5', '0960', '24:00', '14:30:99', ' ']) {
                const { emitted } = mountPicker({ value: odd, held: false });
                expect(input().value).toBe('');
                expect(emitted).toEqual([]);
                cleanup();
            }
        });

        it('reads an odd model the parent sets later the same way, and a good one after it', () => {
            const view = mountPicker({ value: '09:30' });
            expect(input().value).toBe('09:30');
            view.rerender(<TimePicker value="25:99" onValueChange={(v) => view.emitted.push(v)} />);
            expect(input().value).toBe('');
            expect(view.emitted).toEqual([]);
            view.rerender(
                <TimePicker value="07:07 " onValueChange={(v) => view.emitted.push(v)} />,
            );
            expect(input().value).toBe('07:07');
            // The model was a time, but not in its canonical form: it is corrected on the spot.
            expect(view.emitted).toEqual(['07:07']);
        });

        it('shows a model whose minute is not on the raster as chosen, and keeps it on an hour pick', async () => {
            const { emitted } = mountPicker({ value: '23:59', minuteStep: 30 });
            expect(input().value).toBe('23:59');
            await open();
            expect(optionText('minute')).toEqual(['00', '30', '59']);
            expect(selected('minute')).toEqual(['59']);
            fireEvent.click(option('hour', '22'));
            await settle();
            expect(emitted).toEqual(['22:59']);
        });

        it('falls back to the quarter hour for a step that cannot build a column', async () => {
            for (const bad of [0, -5, 7.5, 90, Number.NaN]) {
                mountPicker({ minuteStep: bad });
                await open();
                expect(optionText('minute')).toEqual(['00', '15', '30', '45']);
                cleanup();
                document.body.innerHTML = '';
            }
        });

        it('never reports undefined, NaN or a malformed string, whatever is typed or picked', async () => {
            const { emitted } = mountPicker({ value: '' });
            const typed = [
                '',
                ' ',
                'a',
                '25:99',
                '99',
                '999',
                '9999',
                '0',
                '00',
                '000',
                '00:00',
                '23:59',
                '23:60',
                '2360',
                '1:5',
                '12 30',
                ' 9:05 ',
                '09:05:07',
                '09:05:60',
                '１２：３０',
                '-1:30',
                '1e3',
                '0x1f',
                'NaN',
                'undefined',
            ];
            for (const text of typed) {
                type(text);
                key(input(), 'Enter');
                fireEvent.blur(input());
            }
            await open();
            fireEvent.click(option('minute', '45'));
            fireEvent.click(option('hour', '14'));
            await settle();
            expect(emitted.length).toBeGreaterThan(0);
            for (const value of emitted) {
                expect(typeof value).toBe('string');
                expect(value as string).toMatch(SHAPE);
            }
            expect(input().value).toBe('14:45');
        });

        it('keeps an uncontrolled field on its own time, and reports each change', async () => {
            const onValueChange = vi.fn();
            render(<TimePicker defaultValue="09:30" onValueChange={onValueChange} />);
            expect(input().value).toBe('09:30');
            type('14:45');
            expect(onValueChange).toHaveBeenLastCalledWith('14:45');
            expect(input().value).toBe('14:45');
            await open();
            expect(selected('hour')).toEqual(['14']);
            fireEvent.click(option('minute', '15'));
            await settle();
            expect(onValueChange).toHaveBeenLastCalledWith('14:15');
            expect(input().value).toBe('14:15');
        });

        it('starts an uncontrolled field with no time when it is given none', () => {
            const onValueChange = vi.fn();
            render(<TimePicker onValueChange={onValueChange} />);
            expect(input().value).toBe('');
            expect(onValueChange).not.toHaveBeenCalled();
        });

        it('shows no time once a value that was given goes back to undefined', () => {
            const view = render(<TimePicker value="09:30" />);
            expect(input().value).toBe('09:30');
            view.rerender(<TimePicker value={undefined} />);
            expect(input().value).toBe('');
        });
    });

    describe('inside an open dialog', () => {
        function InDialog({ onOpenChange }: { onOpenChange: (open: boolean) => void }) {
            const [value, setValue] = useState('09:30');
            return (
                <Dialog open onOpenChange={onOpenChange} title="Edit shift">
                    <TimePicker value={value} onValueChange={setValue} label="Starts" />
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
            expect(
                dialogContent().compareDocumentPosition(panel()!) &
                    Node.DOCUMENT_POSITION_FOLLOWING,
            ).toBeTruthy();
            expect(dialogContent().contains(panel())).toBe(false);
        });

        it('is not dismissed by a press inside the panel, and a pick leaves both open', async () => {
            const onOpenChange = vi.fn();
            render(<InDialog onOpenChange={onOpenChange} />);
            await open();
            fireEvent.pointerDown(option('hour', '10'), { pointerType: 'mouse', button: 0 });
            fireEvent.click(option('hour', '10'));
            await settle();
            expect(onOpenChange).not.toHaveBeenCalled();
            expect(panel()).not.toBeNull();
            expect(input().value).toBe('10:30');
        });

        it('closes the panel on the first Escape and the dialog on the next', async () => {
            const onOpenChange = vi.fn();
            render(<InDialog onOpenChange={onOpenChange} />);
            await open();

            key(document.activeElement!, 'Escape');
            await settle();
            expect(panel()).toBeNull();
            expect(onOpenChange).not.toHaveBeenCalled();
            expect(document.activeElement).toBe(trigger());

            key(trigger(), 'Escape');
            await settle();
            expect(onOpenChange).toHaveBeenCalledWith(false);
        });
    });
});

describe('TimePicker typed forms on Enter and blur', () => {
    it('commits a dotted time on blur', () => {
        const { emitted } = mountPicker({ value: '09:30' });
        type('14.45');
        expect(emitted).toEqual([]);
        fireEvent.blur(input());
        expect(emitted).toEqual(['14:45']);
        expect(input().value).toBe('14:45');
    });

    it('commits a comma time on Enter', () => {
        const { emitted } = mountPicker({ value: '09:30' });
        type('14,45');
        key(input(), 'Enter');
        expect(emitted).toEqual(['14:45']);
        expect(input().value).toBe('14:45');
    });

    it('commits a dotted time with a comma on blur', () => {
        const { emitted } = mountPicker({ value: '09:30' });
        type('14,45');
        fireEvent.blur(input());
        expect(emitted).toEqual(['14:45']);
    });

    it('reads a bare hour on Enter', () => {
        const { emitted } = mountPicker({ value: '09:30' });
        type('14');
        key(input(), 'Enter');
        expect(emitted).toEqual(['14:00']);
        expect(input().value).toBe('14:00');
    });

    it('pads a one-digit minute on Enter', () => {
        const { emitted } = mountPicker({ value: '09:30' });
        type('19:7');
        key(input(), 'Enter');
        expect(emitted).toEqual(['19:07']);
        expect(input().value).toBe('19:07');
    });

    it('reads a bare hour or a one-digit minute on blur, as Enter does (#179)', () => {
        for (const [text, read] of [
            ['8', '08:00'],
            ['19', '19:00'],
            ['9:5', '09:05'],
            ['14:3', '14:03'],
            ['1', '01:00'],
            ['19:7', '19:07'],
            ['1:5', '01:05'],
        ] as const) {
            const { emitted, unmount } = mountPicker({ value: '14:30' });
            type(text);
            fireEvent.blur(input());
            expect(emitted, text).toEqual([read]);
            expect(input().value, text).toBe(read);
            unmount();
        }
    });

    it('puts the old time back on blur for an hour or a minute out of range', () => {
        for (const text of ['24', '9:', '25:5', '99']) {
            const { emitted, unmount } = mountPicker({ value: '14:30' });
            type(text);
            fireEvent.blur(input());
            expect(emitted, text).toEqual([]);
            expect(input().value, text).toBe('14:30');
            unmount();
        }
    });

    describe('Enter inside a form (#179)', () => {
        /** Presses Enter on the input as a browser does: a cancelable event; true when not prevented. */
        const pressEnter = (init: KeyboardEventInit & { keyCode?: number } = {}) =>
            fireEvent.keyDown(input(), { key: 'Enter', ...init });

        it("confirms a short form and prevents Enter's default", () => {
            for (const [text, read] of [
                ['8', '08:00'],
                ['9:5', '09:05'],
                ['14,45', '14:45'],
            ] as const) {
                const { emitted, unmount } = mountPicker({ value: '14:30' });
                type(text);
                expect(pressEnter(), text).toBe(false);
                expect(emitted, text).toEqual([read]);
                unmount();
            }
        });

        it("prevents Enter's default for text that is no time", () => {
            const { emitted } = mountPicker({ value: '14:30' });
            type('noon');
            expect(pressEnter()).toBe(false);
            expect(emitted).toEqual([]);
        });

        it('leaves Enter to the form when the text stands for the time in force', () => {
            const { emitted } = mountPicker({ value: '14:30' });
            expect(pressEnter()).toBe(true);
            // A whole time typing has already committed has nothing left to confirm.
            type('9:30');
            expect(emitted).toEqual(['09:30']);
            expect(pressEnter()).toBe(true);
        });

        it('leaves Enter to the form on an empty field with no time', () => {
            mountPicker({ value: '' });
            expect(pressEnter()).toBe(true);
        });

        it("rewrites 14,45 on a field that holds 14:45, prevents Enter's default and reports nothing", () => {
            const { emitted } = mountPicker({ value: '14:45' });
            type('14,45');
            expect(pressEnter()).toBe(false);
            expect(input().value).toBe('14:45');
            expect(emitted).toEqual([]);
        });

        it('acts once on a held Enter: a repeat is prevented and does nothing else', () => {
            const { emitted } = mountPicker({ value: '14:30' });
            type('8');
            expect(pressEnter()).toBe(false);
            expect(emitted).toEqual(['08:00']);
            // The text now stands for the time in force, where a fresh Enter would submit.
            expect(pressEnter({ repeat: true })).toBe(false);
            expect(pressEnter({ repeat: true })).toBe(false);
            expect(emitted).toEqual(['08:00']);
            // A repeat reads nothing either.
            type('9');
            expect(pressEnter({ repeat: true })).toBe(false);
            expect(emitted).toEqual(['08:00']);
        });

        it('leaves an Enter an input method composes with alone', () => {
            const { emitted } = mountPicker({ value: '14:30' });
            type('8');
            expect(pressEnter({ isComposing: true })).toBe(true);
            expect(pressEnter({ keyCode: 229 })).toBe(true);
            expect(emitted).toEqual([]);
            expect(input().value).toBe('8');
        });

        it("runs a consumer's onKeyDown first and commits after its preventDefault (no veto)", () => {
            const seen: boolean[] = [];
            const { emitted } = mountPicker({
                value: '14:30',
                onKeyDown: (event) => {
                    seen.push(event.defaultPrevented);
                    event.preventDefault();
                },
            });
            type('9:5');
            pressEnter();
            expect(seen).toEqual([false]);
            expect(emitted).toEqual(['09:05']);
        });
    });

    it('leaves a whole time as typed on Enter, as before', () => {
        mountPicker({ value: '09:30' });
        type('9:30');
        key(input(), 'Enter');
        expect(input().value).toBe('9:30');
    });

    it('does not commit 19:4 while typing 19:45', () => {
        const { emitted } = mountPicker({ value: '' });
        for (const text of ['1', '19', '19:', '19:4']) type(text);
        expect(emitted).toEqual([]);
        type('19:45');
        expect(emitted).toEqual(['19:45']);
    });

    it('still puts the old time back for text that is no time', () => {
        const { emitted } = mountPicker({ value: '09:30' });
        type('noon');
        fireEvent.blur(input());
        expect(emitted).toEqual([]);
        expect(input().value).toBe('09:30');
        type('noon');
        key(input(), 'Enter');
        expect(emitted).toEqual([]);
    });
    // Stage 3d: Clear and Done, opt-in with `footer`.
    describe('the footer', () => {
        const button = (words: string) =>
            [...panel()!.querySelectorAll<HTMLButtonElement>('button')].find(
                (b) => b.textContent?.trim() === words,
            );

        it('draws no footer without the prop, and the panel it drew', async () => {
            mountPicker({ value: '14:30' });
            await open();
            expect(panel()!.querySelectorAll('button:not([role="option"])')).toHaveLength(0);
            expect(panel()!.innerHTML.slice(-600)).toMatchInlineSnapshot(
                `"e:ring-ring focus-visible:ring-2 focus-visible:ring-inset aria-selected:font-semibold">30</button><button type="button" data-slot="time-picker-option" role="option" data-value="45" aria-selected="false" tabindex="-1" class="text-foreground hover:bg-muted aria-selected:bg-primary aria-selected:text-primary-foreground aria-selected:hover:bg-primary block w-full rounded-[calc(var(--radius)-6px)] px-2 py-[5px] text-left text-sm tabular-nums transition-colors outline-none focus-visible:ring-ring focus-visible:ring-2 focus-visible:ring-inset aria-selected:font-semibold">45</button></div></div></div>"`,
            );
        });

        it('empties the field with Clear, closes the panel and focuses the input', async () => {
            const { emitted } = mountPicker({ footer: true, value: '14:30' });
            await open();
            fireEvent.click(button('Clear')!);
            await settle();
            expect(emitted.at(-1)).toBe('');
            expect(panel()).toBeNull();
            expect(document.activeElement).toBe(input());
        });

        it('reports nothing for Clear on a field that is already empty', async () => {
            const { emitted } = mountPicker({ footer: true, value: '' });
            await open();
            fireEvent.click(button('Clear')!);
            await settle();
            expect(emitted).toEqual([]);
            expect(panel()).toBeNull();
        });

        it('wipes a half-typed time with Clear', async () => {
            const { emitted } = mountPicker({ footer: true, value: '14:30' });
            fireEvent.change(input(), { target: { value: '9:4' } });
            await open();
            fireEvent.click(button('Clear')!);
            await settle();
            expect(input().value).toBe('');
            expect(emitted.at(-1)).toBe('');
        });

        it('closes with Done, focuses the input and reports nothing', async () => {
            const { emitted } = mountPicker({ footer: true, value: '14:30' });
            await open();
            fireEvent.click(button('Done')!);
            await settle();
            expect(emitted).toEqual([]);
            expect(panel()).toBeNull();
            expect(document.activeElement).toBe(input());
        });

        it('draws no Clear on a required field, and still draws Done', async () => {
            mountPicker({ footer: true, required: true, value: '14:30' });
            await open();
            expect(button('Clear')).toBeUndefined();
            expect(button('Done')).toBeDefined();
        });

        it('puts Clear and Done after the columns in the tab order', async () => {
            mountPicker({ footer: true, value: '14:30' });
            await open();
            const tabbable = [...panel()!.querySelectorAll<HTMLElement>('button')].filter(
                (b) => b.tabIndex === 0,
            );
            expect(tabbable.map((b) => b.textContent?.trim())).toEqual(['14', 'Clear', 'Done']);
            // The engine's loop takes Tab on the last stop only now: from the column it is the
            // browser's own move to Clear.
            tabbable[0]!.focus();
            expect(key(tabbable[0]!, 'Tab')).toBe(true);
            tabbable[2]!.focus();
            expect(key(tabbable[2]!, 'Tab')).toBe(false);
            expect(document.activeElement).toBe(tabbable[0]);
        });

        it("draws Done in the primary ink and Clear's darkening on hover", async () => {
            mountPicker({ footer: true, value: '14:30' });
            await open();
            expect(button('Done')!.className).toContain('text-primary');
            expect(button('Clear')!.className).toContain('text-muted-foreground');
            expect(button('Clear')!.className).toContain('hover:text-foreground');
            expect(button('Clear')!.className).toContain('focus-visible:ring-inset');
            expect(button('Clear')!.type).toBe('button');
        });

        it('words the footer in German', async () => {
            const de = (await import('@noix-dev/brix-core/catalogues/de.json')).default;
            render(
                <UiLabelsProvider labels={de}>
                    <TimePicker footer value="14:30" />
                </UiLabelsProvider>,
            );
            await open();
            const words = [...panel()!.querySelectorAll('button:not([role="option"])')].map((b) =>
                b.textContent?.trim(),
            );
            expect(words).toEqual(['Leeren', 'Fertig']);
        });
    });
});

describe('TimePicker types', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it("takes no inputMode or autoComplete, which it writes over a consumer's", () => {
        const written: Partial<Parameters<typeof TimePicker>[0]>[] = [
            // @ts-expect-error — the input writes its own `inputMode`
            { inputMode: 'text' },
            // @ts-expect-error — the input writes its own `autoComplete`
            { autoComplete: 'on' },
        ];
        expect(written).toHaveLength(2);
    });
});

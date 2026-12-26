import { mergeUiLabels } from '@noix-dev/brix-core';
import de from '@noix-dev/brix-core/catalogues/de.json';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { StrictMode, useState, type ComponentProps } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { installDomShims } from '../../test/dom';
import { FormField } from '../form-field';
import { RecurrenceField } from './RecurrenceField';

installDomShims();

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
});

/** The engine mounts on a layout effect and moves the focus on an effect and a timer. */
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 30)));

// The bicycle workshop's bench clean starts on Monday 18 January 2027.
const START = '2027-01-18';

type Props = ComponentProps<typeof RecurrenceField>;

/** A parent that owns the value, as an application does, and records what the field reported. */
function Wired({ heard, ...props }: Props & { heard: string[] }) {
    const [value, setValue] = useState(props.value);
    const [seen, setSeen] = useState(props.value);
    if (props.value !== seen) {
        setSeen(props.value);
        setValue(props.value);
    }
    return (
        <RecurrenceField
            {...props}
            value={value}
            onValueChange={(next) => {
                heard.push(next);
                setValue(next);
            }}
        />
    );
}

async function mountField(props: Partial<Props> = {}) {
    const values: string[] = [];
    const base = { start: START, locale: 'en-GB', ...props } as Props;
    const view = render(
        <StrictMode>
            <Wired {...base} heard={values} />
        </StrictMode>,
    );
    await settle();
    const again = async (next: Partial<Props>) => {
        view.rerender(
            <StrictMode>
                <Wired {...base} {...next} heard={values} />
            </StrictMode>,
        );
        await settle();
    };
    return { view, values, again };
}

const trigger = (): HTMLButtonElement =>
    document.querySelector<HTMLButtonElement>('[data-slot="select-trigger"]')!;
const rows = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[role="option"]')];
const rowTexts = () => rows().map((row) => row.textContent?.trim());
const dialog = () => document.querySelector<HTMLElement>('[role="dialog"]');
const inDialog = (selector: string) => dialog()?.querySelector<HTMLElement>(selector) ?? null;
const button = (name: string) =>
    [...document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')].find(
        (entry) => entry.textContent?.trim() === name,
    );

async function openList(): Promise<void> {
    fireEvent.pointerDown(trigger(), { button: 0, ctrlKey: false, pointerType: 'mouse' });
    await settle();
}

async function choose(name: string): Promise<void> {
    await openList();
    const row = rows().find((entry) => entry.textContent?.trim() === name);
    if (!row) throw new Error(`no row named "${name}" in ${JSON.stringify(rowTexts())}`);
    fireEvent.click(row);
    await settle();
    await settle();
}

const openBuilder = () => choose('Custom…');

function typeInto(selector: string, text: string): void {
    fireEvent.change(inDialog(selector)!, { target: { value: text } });
}

const chip = (weekday: number) =>
    inDialog(`[data-slot="chip"][data-weekday="${weekday}"]`) as HTMLElement;

describe('RecurrenceField, the field', () => {
    it('keeps its one column within the space it is given', () => {
        // A shrinkable track: a wide control inside shrinks rather than widening the field.
        const { container } = render(
            <RecurrenceField start="2027-01-18" aria-label="Service check" />,
        );
        expect((container.firstElementChild as HTMLElement).classList).toContain(
            'grid-cols-[minmax(0,1fr)]',
        );
    });

    it('shows no repeat for an empty value', async () => {
        await mountField({ value: '' });
        expect(document.querySelector('[data-slot="recurrence-field"]')).not.toBeNull();
        expect(trigger().textContent).toContain('Does not repeat');
    });

    it('lists the presets that follow from the start, the current rule and Custom', async () => {
        await mountField({ value: 'FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE;UNTIL=20270630' });
        expect(trigger().textContent).toContain(
            'Weekly (every 2) on Monday and Wednesday, until 30 June 2027',
        );
        await openList();
        expect(rowTexts()).toEqual([
            'Does not repeat',
            'Every day',
            'Every week on Monday',
            'Every month on the third Monday',
            'Every year on 18 January',
            'Weekly (every 2) on Monday and Wednesday, until 30 June 2027',
            'Custom…',
        ]);
        expect(document.querySelector('[data-slot="select-separator"]')).not.toBeNull();
        expect(rows()[5]!.getAttribute('aria-selected')).toBe('true');
    });

    it('checks the preset a rule is in other words, and does not rewrite it', async () => {
        const { values } = await mountField({ value: 'FREQ=WEEKLY' });
        await openList();
        expect(rows()[2]!.getAttribute('aria-selected')).toBe('true');
        expect(rows()).toHaveLength(6);
        expect(values).toEqual([]);
    });

    it('writes a preset, and no repeat as an empty text', async () => {
        const { values } = await mountField({ value: '' });
        await choose('Every month on the third Monday');
        expect(values).toEqual(['FREQ=MONTHLY;BYDAY=3MO']);
        await choose('Does not repeat');
        expect(values).toEqual(['FREQ=MONTHLY;BYDAY=3MO', '']);
    });

    it('lists only none, the rule and Custom without presets', async () => {
        await mountField({ value: 'FREQ=DAILY', presets: false });
        await openList();
        expect(rowTexts()).toEqual(['Does not repeat', 'Every day', 'Custom…']);
    });

    it('keeps a rule it cannot edit as its text, with a note on the trigger', async () => {
        const { values } = await mountField({ value: 'FREQ=MONTHLY;BYMONTHDAY=1,15' });
        const root = document.querySelector('[data-slot="recurrence-field"]')!;
        expect(root.getAttribute('data-kept')).toBe('');
        expect(trigger().querySelector('.font-mono')?.textContent).toBe(
            'FREQ=MONTHLY;BYMONTHDAY=1,15',
        );
        const note = document.querySelector('[data-slot="recurrence-field-kept-note"]')!;
        expect(note.textContent).toBe('This rule cannot be changed here. It is kept as it is.');
        expect(trigger().getAttribute('aria-describedby')).toContain(note.id);
        expect(values).toEqual([]);
    });

    it('opens the builder from Custom, which writes nothing', async () => {
        const { values } = await mountField({ value: 'FREQ=DAILY' });
        await openBuilder();
        expect(dialog()?.textContent).toContain('Repeat');
        expect(values).toEqual([]);
        expect(trigger().textContent).toContain('Every day');
    });

    it('hands its props to the trigger and its className to the root', async () => {
        render(
            <RecurrenceField
                start={START}
                value=""
                id="bench-repeat"
                aria-invalid="true"
                className="max-w-md"
            />,
        );
        await settle();
        expect(trigger().id).toBe('bench-repeat');
        expect(trigger().getAttribute('aria-invalid')).toBe('true');
        const root = document.querySelector('[data-slot="recurrence-field"]')!;
        expect(root.className).toContain('max-w-md');
        expect(trigger().className).not.toContain('max-w-md');
    });

    it('takes a type and keeps its trigger a plain button, which a form never submits by', async () => {
        render(<RecurrenceField start={START} value="" type="submit" />);
        await settle();
        expect(trigger().getAttribute('type')).toBe('button');
    });

    it('is named by a FormField label', async () => {
        render(
            <FormField label="Repeats">
                {({ attrs }) => <RecurrenceField {...attrs} start={START} value="" />}
            </FormField>,
        );
        await settle();
        const label = document.getElementById(trigger().getAttribute('aria-labelledby')!);
        expect(label?.textContent).toContain('Repeats');
    });

    it('opens nothing while disabled', async () => {
        await mountField({ value: '', disabled: true });
        expect(trigger().disabled).toBe(true);
        await openList();
        expect(rows()).toHaveLength(0);
    });
});

describe('RecurrenceField, the builder', () => {
    it("opens a new rule on weekly with the start's weekday pressed", async () => {
        await mountField({ value: '' });
        await openBuilder();
        expect(
            inDialog('[data-testid="recurrence-frequency-weekly"]')?.getAttribute('aria-checked'),
        ).toBe('true');
        expect(chip(1).getAttribute('aria-pressed')).toBe('true');
        expect(chip(1).getAttribute('aria-label')).toBe('Monday');
        expect(chip(1).textContent?.trim()).toBe('Mon');
        expect(inDialog('[data-slot="recurrence-field-summary"]')?.textContent).toBe(
            'Every week on Monday',
        );
    });

    it('applies a weekly rule every two weeks until a date, and returns the focus', async () => {
        const { values } = await mountField({ value: '' });
        await openBuilder();
        typeInto('[data-slot="recurrence-field-interval"] input', '2');
        fireEvent.click(chip(3));
        fireEvent.click(inDialog('[data-testid="recurrence-end-on"]')!);
        await settle();
        const until = inDialog('[data-slot="recurrence-field-until"] input')!;
        fireEvent.change(until, { target: { value: '30.06.2027' } });
        fireEvent.blur(until);
        await settle();
        expect(inDialog('[data-slot="recurrence-field-summary"]')?.textContent).toBe(
            'Weekly (every 2) on Monday and Wednesday, until 30 June 2027',
        );
        fireEvent.click(button('Apply')!);
        await settle();
        await settle();
        expect(values).toEqual(['FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE;UNTIL=20270630']);
        expect(dialog()).toBeNull();
        expect(document.activeElement).toBe(trigger());
    });

    it('drops the draft on Cancel and returns the focus', async () => {
        const { values } = await mountField({ value: 'FREQ=DAILY' });
        await openBuilder();
        typeInto('[data-slot="recurrence-field-interval"] input', '3');
        fireEvent.click(button('Cancel')!);
        await settle();
        await settle();
        expect(values).toEqual([]);
        expect(dialog()).toBeNull();
        expect(document.activeElement).toBe(trigger());
    });

    it('refuses no day, with the error joined to the group', async () => {
        await mountField({ value: '' });
        await openBuilder();
        fireEvent.click(chip(1));
        const error = inDialog('[data-slot="recurrence-field-error"]')!;
        expect(error.textContent?.trim()).toBe('Choose at least one day.');
        expect(inDialog('[data-slot="chip-group"]')?.getAttribute('aria-describedby')).toContain(
            error.id,
        );
        expect(button('Apply')!.disabled).toBe(true);
        expect(inDialog('[data-slot="recurrence-field-summary"]')).toBeNull();
    });

    it('refuses an interval out of range', async () => {
        await mountField({ value: '' });
        await openBuilder();
        typeInto('[data-slot="recurrence-field-interval"] input', '0');
        expect(dialog()?.textContent).toContain('Enter a whole number from 1 to 99.');
        expect(
            inDialog('[data-slot="recurrence-field-interval"] input')?.getAttribute('aria-invalid'),
        ).toBe('true');
        expect(button('Apply')!.disabled).toBe(true);
        typeInto('[data-slot="recurrence-field-interval"] input', '');
        expect(button('Apply')!.disabled).toBe(true);
    });

    it('refuses a number of times out of range', async () => {
        await mountField({ value: '' });
        await openBuilder();
        fireEvent.click(inDialog('[data-testid="recurrence-end-after"]')!);
        await settle();
        typeInto('[data-slot="recurrence-field-count"] input', '1000');
        expect(dialog()?.textContent).toContain('Enter a whole number from 1 to 999.');
        expect(button('Apply')!.disabled).toBe(true);
        typeInto('[data-slot="recurrence-field-count"] input', '6');
        expect(button('Apply')!.disabled).toBe(false);
        expect(inDialog('[data-slot="recurrence-field-summary"]')?.textContent).toBe(
            'Every week on Monday, 6×',
        );
    });

    it('refuses a last date before the start, naming the start', async () => {
        await mountField({ value: 'FREQ=WEEKLY;BYDAY=MO;UNTIL=20270104' });
        await openBuilder();
        expect(dialog()?.textContent).toContain(
            'The last date is before the start, 18 January 2027.',
        );
        expect(button('Apply')!.disabled).toBe(true);
    });

    it('warns when the start is off the weekly pattern and still applies', async () => {
        const { values } = await mountField({ value: '' });
        await openBuilder();
        fireEvent.click(chip(2));
        fireEvent.click(chip(1));
        const note = inDialog('[data-slot="recurrence-field-note"]')!;
        expect(note.textContent?.trim()).toBe(
            'The start, 18 January 2027, is not on this pattern. It still counts as the first time.',
        );
        expect(note.querySelector('svg')?.getAttribute('class')).toContain('text-warning');
        expect(inDialog('[data-slot="chip-group"]')?.getAttribute('aria-describedby')).toContain(
            note.id,
        );
        fireEvent.click(button('Apply')!);
        await settle();
        expect(values).toEqual(['FREQ=WEEKLY;BYDAY=TU']);
    });

    it('offers the monthly choices that follow from the start', async () => {
        const { values } = await mountField({ value: '', start: '2027-01-29' });
        await openBuilder();
        fireEvent.click(inDialog('[data-testid="recurrence-frequency-monthly"]')!);
        await settle();
        expect(dialog()!.textContent).toContain('On day 29');
        expect(dialog()!.textContent).toContain('On the last Friday');
        // Two options, as the rule has two kinds: the working day is in the weekday select.
        expect(
            dialog()!.querySelectorAll('[data-slot="recurrence-field-monthly"] [role="radio"]'),
        ).toHaveLength(2);
        expect(dialog()!.textContent).toContain('Months without day 29 are skipped.');
        fireEvent.click(button('Apply')!);
        await settle();
        expect(values).toEqual(['FREQ=MONTHLY;BYMONTHDAY=29']);
    });

    it('says a yearly rule on the start date repeats on it, and offers its place', async () => {
        await mountField({ value: 'FREQ=YEARLY' });
        await openBuilder();
        expect(dialog()!.textContent).toContain('On 18 January every year, from the start date.');
        expect(inDialog('[data-slot="recurrence-field-summary"]')?.textContent).toBe(
            'Every year on 18 January',
        );
    });

    it('applies a yearly rule on the start place in its month', async () => {
        // Saturday 27 March 2027 is the last Saturday of its month.
        const { values } = await mountField({ value: 'FREQ=YEARLY', start: '2027-03-27' });
        await openBuilder();
        const place = [
            ...dialog()!.querySelectorAll<HTMLElement>(
                '[data-slot="recurrence-field-yearly"] [role="radio"]',
            ),
        ];
        expect(dialog()!.textContent).toContain('On 27 March');
        expect(dialog()!.textContent).toContain('On the last Saturday of March');
        fireEvent.click(place[1]!);
        await settle();
        expect(dialog()!.textContent).not.toContain('every year, from the start date');
        expect(inDialog('[data-slot="recurrence-field-summary"]')?.textContent).toBe(
            'Every year on the last Saturday of March',
        );
        fireEvent.click(button('Apply')!);
        await settle();
        expect(values).toEqual(['FREQ=YEARLY;BYMONTH=3;BYDAY=-1SA']);
    });

    it('edits a yearly rule on a place in a month, which it no longer keeps', async () => {
        await mountField({ value: 'FREQ=YEARLY;BYMONTH=3;BYDAY=-1SA', start: '2027-03-27' });
        expect(trigger().textContent).toContain('Every year on the last Saturday of March');
        expect(document.querySelector('[data-slot="recurrence-field-kept-note"]')).toBeNull();
        await openBuilder();
        const checked = dialog()!.querySelector(
            '[data-slot="recurrence-field-yearly"] [role="radio"][aria-checked="true"]',
        );
        expect(checked?.closest('[data-slot="radio-option"], label')?.textContent).toContain(
            'last Saturday of March',
        );
    });

    it('puts the focus on the checked frequency when it opens', async () => {
        await mountField({ value: 'FREQ=MONTHLY;BYMONTHDAY=18' });
        await openBuilder();
        const monthly = inDialog('[data-testid="recurrence-frequency-monthly"]');
        expect(monthly?.getAttribute('aria-checked')).toBe('true');
        expect(document.activeElement).toBe(monthly);
    });

    it('drops the draft on Escape and returns the focus', async () => {
        const { values } = await mountField({ value: 'FREQ=DAILY' });
        await openBuilder();
        typeInto('[data-slot="recurrence-field-interval"] input', '3');
        fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
        await settle();
        await settle();
        expect(values).toEqual([]);
        expect(dialog()).toBeNull();
        expect(document.activeElement).toBe(trigger());
    });

    it('says nothing when it opens, only once an edit pauses', async () => {
        await mountField({ value: 'FREQ=DAILY' });
        await openBuilder();
        const status = () => inDialog('[role="status"]')!.textContent;
        await act(() => new Promise<void>((resolve) => setTimeout(resolve, 750)));
        expect(status()).toBe('');
        fireEvent.click(button('Cancel')!);
        await settle();
        // A second opening says nothing either.
        await openBuilder();
        await act(() => new Promise<void>((resolve) => setTimeout(resolve, 750)));
        expect(status()).toBe('');
    });

    it('waits the same pause for a sentence that comes back', async () => {
        await mountField({ value: '' });
        await openBuilder();
        const status = () => inDialog('[role="status"]')!.textContent;
        fireEvent.click(chip(3));
        await act(() => new Promise<void>((resolve) => setTimeout(resolve, 750)));
        expect(status()).toBe('Every week on Monday and Wednesday');
        fireEvent.click(chip(3));
        fireEvent.click(chip(3));
        expect(status()).toBe('');
        await act(() => new Promise<void>((resolve) => setTimeout(resolve, 750)));
        expect(status()).toBe('Every week on Monday and Wednesday');
    });

    it('says the sentence politely once the edits pause', async () => {
        await mountField({ value: '' });
        await openBuilder();
        const status = () => inDialog('[role="status"]')!.textContent;
        fireEvent.click(chip(3));
        expect(status()).toBe('');
        await act(() => new Promise<void>((resolve) => setTimeout(resolve, 750)));
        expect(status()).toBe('Every week on Monday and Wednesday');
    });

    it('names the interval by its unit', async () => {
        await mountField({ value: 'FREQ=DAILY;INTERVAL=3' });
        await openBuilder();
        expect(dialog()!.textContent).toContain('Interval in days');
        expect(inDialog('[data-slot="recurrence-field-summary"]')?.textContent).toBe(
            'Daily (every 3)',
        );
    });

    it('opens a kept rule on the start defaults and writes nothing until Apply', async () => {
        const { values } = await mountField({ value: 'FREQ=HOURLY' });
        await openBuilder();
        expect(chip(1).getAttribute('aria-pressed')).toBe('true');
        expect(values).toEqual([]);
        fireEvent.click(button('Apply')!);
        await settle();
        expect(values).toEqual(['FREQ=WEEKLY;BYDAY=MO']);
    });
});

describe('RecurrenceField, limits', () => {
    it('offers only the allowed frequencies and ends, and draws no choice of one', async () => {
        const { values } = await mountField({
            value: '',
            frequencies: ['weekly'],
            ends: ['never'],
        });
        await openList();
        expect(rowTexts()).toEqual(['Does not repeat', 'Every week on Monday', 'Custom…']);
        const row = rows().find((entry) => entry.textContent?.trim() === 'Custom…')!;
        fireEvent.click(row);
        await settle();
        await settle();
        expect(inDialog('[data-slot="recurrence-field-frequency"]')).toBeNull();
        expect(inDialog('[data-slot="recurrence-field-ends"]')).toBeNull();
        expect(inDialog('[data-slot="recurrence-field-weekdays"]')).not.toBeNull();
        fireEvent.click(chip(3));
        fireEvent.click(button('Apply')!);
        await settle();
        expect(values).toEqual(['FREQ=WEEKLY;BYDAY=MO,WE']);
    });

    it('opens on the first allowed frequency and end', async () => {
        await mountField({ value: '', frequencies: ['yearly', 'monthly'], ends: ['count'] });
        await openBuilder();
        const options = [
            ...dialog()!.querySelectorAll(
                '[data-slot="recurrence-field-frequency"] [role="radio"]',
            ),
        ].map((radio) => radio.textContent?.trim());
        expect(options).toEqual(['Monthly', 'Yearly']);
        expect(
            inDialog('[data-testid="recurrence-frequency-monthly"]')?.getAttribute('aria-checked'),
        ).toBe('true');
        expect(inDialog('[data-slot="recurrence-field-count"]')).not.toBeNull();
        expect(inDialog('[data-slot="recurrence-field-ends"]')).toBeNull();
    });

    it('keeps a rule outside the limits as its text, and never rewrites it', async () => {
        const limited = {
            value: 'FREQ=WEEKLY;BYDAY=MO;COUNT=5',
            frequencies: ['weekly' as const],
            ends: ['never' as const],
        };
        const { values, again } = await mountField(limited);
        expect(trigger().textContent).toContain('FREQ=WEEKLY;BYDAY=MO;COUNT=5');
        expect(document.querySelector('[data-slot="recurrence-field-kept-note"]')).not.toBeNull();
        await again({ ...limited, start: '2027-01-19' });
        expect(values).toEqual([]);
    });
});

describe('RecurrenceField, a moved start', () => {
    it('does not write on the first render', async () => {
        const { values } = await mountField({ value: 'FREQ=WEEKLY;BYDAY=MO' });
        expect(values).toEqual([]);
    });

    it('writes the rewritten rule when the start moves alone', async () => {
        const { values, again } = await mountField({ value: 'FREQ=WEEKLY;BYDAY=MO' });
        await again({ start: '2027-01-26' });
        expect(values).toEqual(['FREQ=WEEKLY;BYDAY=TU']);
    });

    it('writes nothing when the value changes in the same render', async () => {
        const { values, again } = await mountField({ value: 'FREQ=WEEKLY;BYDAY=MO' });
        await again({ start: '2027-01-26', value: 'FREQ=WEEKLY;BYDAY=TU,FR' });
        expect(values).toEqual([]);
    });

    it("moves a monthly rule's day, place or last working day with the start", async () => {
        const day = await mountField({ value: 'FREQ=MONTHLY;BYMONTHDAY=18' });
        await day.again({ start: '2027-01-26' });
        day.view.unmount();
        const place = await mountField({ value: 'FREQ=MONTHLY;BYDAY=3MO' });
        await place.again({ start: '2027-01-26' });
        place.view.unmount();
        // Friday 29 January 2027, the month's last working day.
        const workday = await mountField({
            value: 'FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1',
            start: '2027-01-29',
        });
        await workday.again({ start: '2027-02-26' });
        workday.view.unmount();
        const leaves = await mountField({
            value: 'FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1',
            start: '2027-01-29',
        });
        await leaves.again({ start: '2027-01-26' });
        expect(day.values).toEqual(['FREQ=MONTHLY;BYMONTHDAY=26']);
        expect(place.values).toEqual(['FREQ=MONTHLY;BYDAY=-1TU']);
        expect(workday.values).toEqual([]);
        expect(leaves.values).toEqual(['FREQ=MONTHLY;BYDAY=-1TU']);
    });

    it('leaves a kept rule and a part the person chose', async () => {
        const kept = await mountField({ value: 'FREQ=HOURLY' });
        await kept.again({ start: '2027-01-26' });
        kept.view.unmount();
        const chosen = await mountField({ value: 'FREQ=WEEKLY;BYDAY=MO,WE' });
        await chosen.again({ start: '2027-01-26' });
        expect(kept.values).toEqual([]);
        expect(chosen.values).toEqual([]);
    });

    it('writes nothing with followStart off, while the dates read the new start', async () => {
        const { values, again } = await mountField({
            value: 'FREQ=WEEKLY;BYDAY=MO',
            followStart: false,
            preview: true,
        });
        const dates = () =>
            [...document.querySelectorAll('[data-slot="recurrence-field-date"] label')].map(
                (label) => label.textContent,
            );
        expect(dates().slice(0, 2)).toEqual(['Mon, 18 Jan 2027', 'Mon, 25 Jan 2027']);
        // Moved from a Monday to Tuesday 26 January: the series still repeats on Mondays.
        await again({ start: '2027-01-26' });
        expect(values).toEqual([]);
        expect(trigger().textContent).toContain('Every week on Monday');
        expect(dates().slice(0, 2)).toEqual(['Tue, 26 Jan 2027', 'Mon, 1 Feb 2027']);
    });

    it('writes nothing when followStart is switched back on', async () => {
        const { values, again } = await mountField({
            value: 'FREQ=WEEKLY;BYDAY=MO',
            followStart: false,
        });
        await again({ start: '2027-01-26' });
        await again({ start: '2027-01-26', followStart: true });
        expect(values).toEqual([]);
    });

    it('warns of the new start with followStart off', async () => {
        const { again } = await mountField({ value: 'FREQ=WEEKLY;BYDAY=MO', followStart: false });
        await again({ start: '2027-01-26' });
        await openBuilder();
        expect(inDialog('[data-slot="recurrence-field-note"]')?.textContent?.trim()).toBe(
            'The start, 26 January 2027, is not on this pattern. It still counts as the first time.',
        );
    });

    it('still follows the start with followStart on, as by default', async () => {
        const { values, again } = await mountField({
            value: 'FREQ=WEEKLY;BYDAY=MO',
            followStart: true,
        });
        await again({ start: '2027-01-26' });
        expect(values).toEqual(['FREQ=WEEKLY;BYDAY=TU']);
    });
});

describe('RecurrenceField, its words', () => {
    it("takes the label contract's wording and the field's language", async () => {
        render(
            <UiLabelsProvider labels={mergeUiLabels(de)}>
                <RecurrenceField
                    start={START}
                    locale="de-DE"
                    value="FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE;UNTIL=20270630"
                />
            </UiLabelsProvider>,
        );
        await settle();
        expect(trigger().textContent).toContain(
            'Jede 2. Woche am Montag und Mittwoch, bis 30. Juni 2027',
        );
    });
});

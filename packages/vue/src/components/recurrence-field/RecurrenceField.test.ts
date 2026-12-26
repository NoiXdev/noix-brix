import de from '@noix-dev/brix-core/catalogues/de.json';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h, nextTick } from 'vue';
import { provideUiLabels } from '../../labels';
import { FormField } from '../form-field';
import RecurrenceField from './RecurrenceField.vue';

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

/** The engine mounts the list and the dialog across turns, so a step waits on a real timer. */
const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 40));

// The bicycle workshop's bench clean starts on Monday 18 January 2027.
const START = '2027-01-18';

async function mountField(
    props: Record<string, unknown> = {},
    attrs: Record<string, unknown> = {},
) {
    const values: string[] = [];
    const held: { wrapper?: VueWrapper } = {};
    const wrapper = mount(RecurrenceField, {
        props: {
            start: START,
            locale: 'en-GB',
            'onUpdate:modelValue': (value: string) => {
                values.push(value);
                if ('modelValue' in props) void held.wrapper?.setProps({ modelValue: value });
            },
            ...props,
        },
        attrs,
        attachTo: document.body,
    });
    held.wrapper = wrapper;
    mounted.push(wrapper);
    await settle();
    return { wrapper, values };
}

const trigger = (): HTMLElement => document.body.querySelector('[role="combobox"]')!;
const rows = (): HTMLElement[] => [
    ...document.body.querySelectorAll<HTMLElement>('[role="option"]'),
];
const rowTexts = () => rows().map((row) => row.textContent?.trim());
const dialog = () => document.querySelector<HTMLElement>('[role="dialog"]');
const inDialog = (selector: string) => dialog()?.querySelector<HTMLElement>(selector) ?? null;
const button = (name: string) =>
    [...document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')].find(
        (entry) => entry.textContent?.trim() === name,
    );

async function openList(): Promise<void> {
    trigger().focus();
    trigger().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await settle();
}

async function choose(name: string): Promise<void> {
    await openList();
    const row = rows().find((entry) => entry.textContent?.trim() === name);
    if (!row) throw new Error(`no row named "${name}" in ${JSON.stringify(rowTexts())}`);
    row.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse' }));
    row.dispatchEvent(
        new PointerEvent('pointerup', { bubbles: true, pointerType: 'mouse', button: 0 }),
    );
    await settle();
    await settle();
}

async function openBuilder(): Promise<void> {
    await choose('Custom…');
    await flushPromises();
    await settle();
}

async function typeInto(selector: string, text: string): Promise<void> {
    const input = inDialog(selector) as HTMLInputElement;
    input.value = text;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await nextTick();
}

const chip = (weekday: number) =>
    inDialog(`[data-slot="chip"][data-weekday="${weekday}"]`) as HTMLButtonElement;

describe('RecurrenceField, the field', () => {
    it('keeps its one column within the space it is given', async () => {
        // A shrinkable track: a wide control inside shrinks rather than widening the field.
        const { wrapper } = await mountField();
        expect(wrapper.element.classList).toContain('grid-cols-[minmax(0,1fr)]');
    });

    it('shows no repeat for an empty value', async () => {
        const { wrapper } = await mountField({ modelValue: '' });
        expect(wrapper.find('[data-slot="recurrence-field"]').exists()).toBe(true);
        expect(trigger().textContent).toContain('Does not repeat');
    });

    it('lists the presets that follow from the start, the current rule and Custom', async () => {
        await mountField({ modelValue: 'FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE;UNTIL=20270630' });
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
        const current = rows()[5]!;
        expect(current.getAttribute('aria-selected')).toBe('true');
    });

    it('checks the preset a rule is in other words, and does not rewrite it', async () => {
        const { values } = await mountField({ modelValue: 'FREQ=WEEKLY' });
        await openList();
        expect(rows()[2]!.getAttribute('aria-selected')).toBe('true');
        expect(rows()).toHaveLength(6);
        expect(values).toEqual([]);
    });

    it('writes a preset, and no repeat as an empty text', async () => {
        const { values } = await mountField({ modelValue: '' });
        await choose('Every month on the third Monday');
        expect(values).toEqual(['FREQ=MONTHLY;BYDAY=3MO']);
        await choose('Does not repeat');
        expect(values).toEqual(['FREQ=MONTHLY;BYDAY=3MO', '']);
    });

    it('lists only none, the rule and Custom without presets', async () => {
        await mountField({ modelValue: 'FREQ=DAILY', presets: false });
        await openList();
        expect(rowTexts()).toEqual(['Does not repeat', 'Every day', 'Custom…']);
    });

    it('keeps a rule it cannot edit as its text, with a note on the trigger', async () => {
        const { wrapper, values } = await mountField({
            modelValue: 'FREQ=MONTHLY;BYMONTHDAY=1,15',
        });
        expect(wrapper.get('[data-slot="recurrence-field"]').attributes('data-kept')).toBe('');
        expect(trigger().querySelector('.font-mono')?.textContent).toBe(
            'FREQ=MONTHLY;BYMONTHDAY=1,15',
        );
        const note = wrapper.get('[data-slot="recurrence-field-kept-note"]');
        expect(note.text()).toBe('This rule cannot be changed here. It is kept as it is.');
        expect(trigger().getAttribute('aria-describedby')).toContain(note.attributes('id'));
        expect(values).toEqual([]);
    });

    it('opens the builder from Custom, which writes nothing and stays unchecked', async () => {
        const { values } = await mountField({ modelValue: 'FREQ=DAILY' });
        await openBuilder();
        expect(dialog()?.getAttribute('aria-labelledby')).toBeTruthy();
        expect(dialog()?.textContent).toContain('Repeat');
        expect(values).toEqual([]);
        expect(trigger().textContent).toContain('Every day');
    });

    it('hands its attributes to the trigger and its class to the root', async () => {
        const { wrapper } = await mountField(
            { modelValue: '' },
            { id: 'bench-repeat', 'aria-invalid': 'true', class: 'max-w-md', 'data-testid': 'x' },
        );
        expect(trigger().id).toBe('bench-repeat');
        expect(trigger().getAttribute('aria-invalid')).toBe('true');
        expect(wrapper.get('[data-slot="recurrence-field"]').classes()).toContain('max-w-md');
        expect(trigger().classList.contains('max-w-md')).toBe(false);
    });

    it('takes a type and keeps its trigger a plain button, which a form never submits by', async () => {
        await mountField({ modelValue: '' }, { type: 'submit' });
        expect(trigger().getAttribute('type')).toBe('button');
    });

    it('is named by a FormField label', async () => {
        const wrapper = mount(
            defineComponent(
                () => () =>
                    h(
                        FormField,
                        { label: 'Repeats' },
                        {
                            default: ({ attrs }: { attrs: Record<string, unknown> }) =>
                                h(RecurrenceField, { ...attrs, start: START, modelValue: '' }),
                        },
                    ),
            ),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        await settle();
        const label = document.getElementById(trigger().getAttribute('aria-labelledby')!);
        expect(label?.textContent).toContain('Repeats');
    });

    it('opens nothing while disabled', async () => {
        await mountField({ modelValue: '', disabled: true });
        expect((trigger() as HTMLButtonElement).disabled).toBe(true);
        await openList();
        expect(rows()).toHaveLength(0);
    });
});

describe('RecurrenceField, the builder', () => {
    it("opens a new rule on weekly with the start's weekday pressed", async () => {
        await mountField({ modelValue: '' });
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
        const { values } = await mountField({ modelValue: '' });
        await openBuilder();
        await typeInto('[data-slot="recurrence-field-interval"] input', '2');
        chip(3).click();
        await nextTick();
        inDialog('[data-testid="recurrence-end-on"]')!.click();
        await settle();
        const until = inDialog('[data-slot="recurrence-field-until"] input') as HTMLInputElement;
        expect(until).not.toBeNull();
        until.value = '30.06.2027';
        until.dispatchEvent(new Event('input', { bubbles: true }));
        until.dispatchEvent(new Event('change', { bubbles: true }));
        until.dispatchEvent(new FocusEvent('blur'));
        await settle();
        expect(inDialog('[data-slot="recurrence-field-summary"]')?.textContent).toBe(
            'Weekly (every 2) on Monday and Wednesday, until 30 June 2027',
        );
        button('Apply')!.click();
        await settle();
        await settle();
        expect(values).toEqual(['FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE;UNTIL=20270630']);
        expect(dialog()).toBeNull();
        expect(document.activeElement).toBe(trigger());
    });

    it('drops the draft on Cancel and returns the focus', async () => {
        const { values } = await mountField({ modelValue: 'FREQ=DAILY' });
        await openBuilder();
        await typeInto('[data-slot="recurrence-field-interval"] input', '3');
        button('Cancel')!.click();
        await settle();
        await settle();
        expect(values).toEqual([]);
        expect(dialog()).toBeNull();
        expect(document.activeElement).toBe(trigger());
    });

    it('refuses no day, with the error joined to the group', async () => {
        await mountField({ modelValue: '' });
        await openBuilder();
        chip(1).click();
        await nextTick();
        const error = inDialog('[data-slot="recurrence-field-error"]')!;
        expect(error.textContent?.trim()).toBe('Choose at least one day.');
        expect(inDialog('[data-slot="chip-group"]')?.getAttribute('aria-describedby')).toContain(
            error.id,
        );
        expect(button('Apply')!.disabled).toBe(true);
        expect(inDialog('[data-slot="recurrence-field-summary"]')).toBeNull();
    });

    it('refuses an interval out of range', async () => {
        await mountField({ modelValue: '' });
        await openBuilder();
        await typeInto('[data-slot="recurrence-field-interval"] input', '0');
        expect(dialog()?.textContent).toContain('Enter a whole number from 1 to 99.');
        expect(
            inDialog('[data-slot="recurrence-field-interval"] input')?.getAttribute('aria-invalid'),
        ).toBe('true');
        expect(button('Apply')!.disabled).toBe(true);
        await typeInto('[data-slot="recurrence-field-interval"] input', '');
        expect(button('Apply')!.disabled).toBe(true);
    });

    it('refuses a number of times out of range', async () => {
        await mountField({ modelValue: '' });
        await openBuilder();
        inDialog('[data-testid="recurrence-end-after"]')!.click();
        await settle();
        await typeInto('[data-slot="recurrence-field-count"] input', '1000');
        expect(dialog()?.textContent).toContain('Enter a whole number from 1 to 999.');
        expect(button('Apply')!.disabled).toBe(true);
        await typeInto('[data-slot="recurrence-field-count"] input', '6');
        expect(button('Apply')!.disabled).toBe(false);
        expect(inDialog('[data-slot="recurrence-field-summary"]')?.textContent).toBe(
            'Every week on Monday, 6×',
        );
    });

    it('refuses a last date before the start, naming the start', async () => {
        await mountField({ modelValue: 'FREQ=WEEKLY;BYDAY=MO;UNTIL=20270104' });
        // A rule ending before its start is still a rule the field reads.
        await openBuilder();
        expect(dialog()?.textContent).toContain(
            'The last date is before the start, 18 January 2027.',
        );
        expect(button('Apply')!.disabled).toBe(true);
    });

    it('warns when the start is off the weekly pattern and still applies', async () => {
        const { values } = await mountField({ modelValue: '' });
        await openBuilder();
        chip(2).click();
        chip(1).click();
        await nextTick();
        const note = inDialog('[data-slot="recurrence-field-note"]')!;
        expect(note.textContent?.trim()).toBe(
            'The start, 18 January 2027, is not on this pattern. It still counts as the first time.',
        );
        expect(note.querySelector('svg')?.getAttribute('class')).toContain('text-warning');
        expect(inDialog('[data-slot="chip-group"]')?.getAttribute('aria-describedby')).toContain(
            note.id,
        );
        button('Apply')!.click();
        await settle();
        expect(values).toEqual(['FREQ=WEEKLY;BYDAY=TU']);
    });

    it('offers the monthly choices that follow from the start', async () => {
        const { values } = await mountField({ modelValue: '', start: '2027-01-29' });
        await openBuilder();
        inDialog('[data-testid="recurrence-frequency-monthly"]')!.click();
        await settle();
        const labels = [
            ...dialog()!.querySelectorAll('[data-slot="recurrence-field-monthly"] [role="radio"]'),
        ].map(
            (radio) =>
                radio.closest('label, [data-slot="radio-option"]')?.textContent?.trim() ??
                radio.textContent,
        );
        expect(labels.join(' | ')).toContain('On day 29');
        expect(dialog()!.textContent).toContain('On the last Friday');
        // Two options, as the rule has two kinds: the working day is in the weekday select.
        expect(labels).toHaveLength(2);
        expect(dialog()!.textContent).toContain('Months without day 29 are skipped.');
        button('Apply')!.click();
        await settle();
        expect(values).toEqual(['FREQ=MONTHLY;BYMONTHDAY=29']);
    });

    it('says a yearly rule on the start date repeats on it, and offers its place', async () => {
        await mountField({ modelValue: 'FREQ=YEARLY' });
        await openBuilder();
        expect(dialog()!.textContent).toContain('On 18 January every year, from the start date.');
        expect(inDialog('[data-slot="recurrence-field-summary"]')?.textContent).toBe(
            'Every year on 18 January',
        );
    });

    it('applies a yearly rule on the start place in its month', async () => {
        // Saturday 27 March 2027 is the last Saturday of its month.
        const { values } = await mountField({ modelValue: 'FREQ=YEARLY', start: '2027-03-27' });
        await openBuilder();
        const place = [
            ...dialog()!.querySelectorAll<HTMLElement>(
                '[data-slot="recurrence-field-yearly"] [role="radio"]',
            ),
        ];
        expect(dialog()!.textContent).toContain('On 27 March');
        expect(dialog()!.textContent).toContain('On the last Saturday of March');
        place[1]!.click();
        await settle();
        expect(dialog()!.textContent).not.toContain('every year, from the start date');
        expect(inDialog('[data-slot="recurrence-field-summary"]')?.textContent).toBe(
            'Every year on the last Saturday of March',
        );
        button('Apply')!.click();
        await settle();
        expect(values).toEqual(['FREQ=YEARLY;BYMONTH=3;BYDAY=-1SA']);
    });

    it('edits a yearly rule on a place in a month, which it no longer keeps', async () => {
        await mountField({ modelValue: 'FREQ=YEARLY;BYMONTH=3;BYDAY=-1SA', start: '2027-03-27' });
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
        await mountField({ modelValue: 'FREQ=MONTHLY;BYMONTHDAY=18' });
        await openBuilder();
        const monthly = inDialog('[data-testid="recurrence-frequency-monthly"]');
        expect(monthly?.getAttribute('aria-checked')).toBe('true');
        expect(document.activeElement).toBe(monthly);
    });

    it('drops the draft on Escape and returns the focus', async () => {
        const { values } = await mountField({ modelValue: 'FREQ=DAILY' });
        await openBuilder();
        await typeInto('[data-slot="recurrence-field-interval"] input', '3');
        document.activeElement!.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
        );
        await settle();
        await settle();
        expect(values).toEqual([]);
        expect(dialog()).toBeNull();
        expect(document.activeElement).toBe(trigger());
    });

    it('says nothing when it opens, only once an edit pauses', async () => {
        await mountField({ modelValue: 'FREQ=DAILY' });
        await openBuilder();
        const status = () => inDialog('[role="status"]')!.textContent;
        await new Promise<void>((resolve) => setTimeout(resolve, 750));
        expect(status()).toBe('');
        button('Cancel')!.click();
        await settle();
        // A second opening on another rule says nothing either.
        await openBuilder();
        await new Promise<void>((resolve) => setTimeout(resolve, 750));
        expect(status()).toBe('');
    });

    it('waits the same pause for a sentence that comes back', async () => {
        await mountField({ modelValue: '' });
        await openBuilder();
        const status = () => inDialog('[role="status"]')!.textContent;
        chip(3).click();
        await nextTick();
        await new Promise<void>((resolve) => setTimeout(resolve, 750));
        expect(status()).toBe('Every week on Monday and Wednesday');
        chip(3).click();
        await nextTick();
        chip(3).click();
        await nextTick();
        expect(status()).toBe('');
        await new Promise<void>((resolve) => setTimeout(resolve, 750));
        expect(status()).toBe('Every week on Monday and Wednesday');
    });

    it('says the sentence politely once the edits pause', async () => {
        await mountField({ modelValue: '' });
        await openBuilder();
        const status = () => inDialog('[role="status"]')!.textContent;
        chip(3).click();
        await nextTick();
        expect(status()).toBe('');
        await new Promise<void>((resolve) => setTimeout(resolve, 750));
        expect(status()).toBe('Every week on Monday and Wednesday');
    });

    it('names the interval by its unit', async () => {
        await mountField({ modelValue: 'FREQ=DAILY;INTERVAL=3' });
        await openBuilder();
        expect(dialog()!.textContent).toContain('Interval in days');
        expect(inDialog('[data-slot="recurrence-field-summary"]')?.textContent).toBe(
            'Daily (every 3)',
        );
    });

    it('opens a kept rule on the start defaults and writes nothing until Apply', async () => {
        const { values } = await mountField({ modelValue: 'FREQ=HOURLY' });
        await openBuilder();
        expect(chip(1).getAttribute('aria-pressed')).toBe('true');
        expect(values).toEqual([]);
        button('Apply')!.click();
        await settle();
        expect(values).toEqual(['FREQ=WEEKLY;BYDAY=MO']);
    });
});

describe('RecurrenceField, limits', () => {
    it('offers only the allowed frequencies and ends, and draws no choice of one', async () => {
        const { values } = await mountField({
            modelValue: '',
            frequencies: ['weekly'],
            ends: ['never'],
        });
        await openList();
        expect(rowTexts()).toEqual(['Does not repeat', 'Every week on Monday', 'Custom…']);
        trigger().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await settle();
        await openBuilder();
        expect(inDialog('[data-slot="recurrence-field-frequency"]')).toBeNull();
        expect(inDialog('[data-slot="recurrence-field-ends"]')).toBeNull();
        expect(inDialog('[data-slot="recurrence-field-weekdays"]')).not.toBeNull();
        chip(3).click();
        await settle();
        button('Apply')!.click();
        await settle();
        expect(values).toEqual(['FREQ=WEEKLY;BYDAY=MO,WE']);
    });

    it('opens on the first allowed frequency and end', async () => {
        await mountField({ modelValue: '', frequencies: ['yearly', 'monthly'], ends: ['count'] });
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
        const { wrapper, values } = await mountField({
            modelValue: 'FREQ=WEEKLY;BYDAY=MO;COUNT=5',
            frequencies: ['weekly'],
            ends: ['never'],
        });
        expect(trigger().textContent).toContain('FREQ=WEEKLY;BYDAY=MO;COUNT=5');
        expect(document.querySelector('[data-slot="recurrence-field-kept-note"]')).not.toBeNull();
        await wrapper.setProps({ start: '2027-01-19' });
        await settle();
        expect(values).toEqual([]);
    });
});

describe('RecurrenceField, a moved start', () => {
    it('does not write on the first render', async () => {
        const { values } = await mountField({ modelValue: 'FREQ=WEEKLY;BYDAY=MO' });
        expect(values).toEqual([]);
    });

    it('writes the rewritten rule when the start moves alone', async () => {
        const { wrapper, values } = await mountField({ modelValue: 'FREQ=WEEKLY;BYDAY=MO' });
        await wrapper.setProps({ start: '2027-01-26' });
        await flushPromises();
        expect(values).toEqual(['FREQ=WEEKLY;BYDAY=TU']);
    });

    it('writes nothing when the value changes in the same tick', async () => {
        const { wrapper, values } = await mountField({ modelValue: 'FREQ=WEEKLY;BYDAY=MO' });
        await wrapper.setProps({ start: '2027-01-26', modelValue: 'FREQ=WEEKLY;BYDAY=TU,FR' });
        await flushPromises();
        expect(values).toEqual([]);
    });

    it("moves a monthly rule's day, place or last working day with the start", async () => {
        const day = await mountField({ modelValue: 'FREQ=MONTHLY;BYMONTHDAY=18' });
        await day.wrapper.setProps({ start: '2027-01-26' });
        const place = await mountField({ modelValue: 'FREQ=MONTHLY;BYDAY=3MO' });
        await place.wrapper.setProps({ start: '2027-01-26' });
        // Friday 29 January 2027, the month's last working day.
        const workday = await mountField({
            modelValue: 'FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1',
            start: '2027-01-29',
        });
        await workday.wrapper.setProps({ start: '2027-02-26' });
        const leaves = await mountField({
            modelValue: 'FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-1',
            start: '2027-01-29',
        });
        await leaves.wrapper.setProps({ start: '2027-01-26' });
        await flushPromises();
        expect(day.values).toEqual(['FREQ=MONTHLY;BYMONTHDAY=26']);
        expect(place.values).toEqual(['FREQ=MONTHLY;BYDAY=-1TU']);
        expect(workday.values).toEqual([]);
        expect(leaves.values).toEqual(['FREQ=MONTHLY;BYDAY=-1TU']);
    });

    it('leaves a kept rule and a part the person chose', async () => {
        const kept = await mountField({ modelValue: 'FREQ=HOURLY' });
        await kept.wrapper.setProps({ start: '2027-01-26' });
        const chosen = await mountField({ modelValue: 'FREQ=WEEKLY;BYDAY=MO,WE' });
        await chosen.wrapper.setProps({ start: '2027-01-26' });
        await flushPromises();
        expect(kept.values).toEqual([]);
        expect(chosen.values).toEqual([]);
    });

    it('writes nothing with follow-start off, while the dates read the new start', async () => {
        const { wrapper, values } = await mountField({
            modelValue: 'FREQ=WEEKLY;BYDAY=MO',
            followStart: false,
            preview: true,
        });
        const dates = () =>
            [...document.querySelectorAll('[data-slot="recurrence-field-date"] label')].map(
                (label) => label.textContent,
            );
        expect(dates().slice(0, 2)).toEqual(['Mon, 18 Jan 2027', 'Mon, 25 Jan 2027']);
        // Moved from a Monday to Tuesday 26 January: the series still repeats on Mondays.
        await wrapper.setProps({ start: '2027-01-26' });
        await flushPromises();
        await settle();
        expect(values).toEqual([]);
        expect(trigger().textContent).toContain('Every week on Monday');
        expect(dates().slice(0, 2)).toEqual(['Tue, 26 Jan 2027', 'Mon, 1 Feb 2027']);
    });

    it("names each date's box by its label's current words", async () => {
        const { wrapper } = await mountField({
            modelValue: 'FREQ=WEEKLY;BYDAY=MO',
            followStart: false,
            preview: true,
        });
        // The engine copies a `<label for>` into `aria-label` once, as it mounts; the box is
        // named by reference instead, so a date worded again renames it.
        const names = () =>
            [...document.querySelectorAll('[data-slot="recurrence-field-date"] [role="checkbox"]')]
                .slice(0, 2)
                .map(
                    (box) =>
                        document.getElementById(box.getAttribute('aria-labelledby') ?? '')
                            ?.textContent,
                );
        expect(names()).toEqual(['Mon, 18 Jan 2027', 'Mon, 25 Jan 2027']);
        await wrapper.setProps({ start: '2027-01-26' });
        await flushPromises();
        await settle();
        expect(names()).toEqual(['Tue, 26 Jan 2027', 'Mon, 1 Feb 2027']);
    });

    it('writes nothing when follow-start is switched back on', async () => {
        const { wrapper, values } = await mountField({
            modelValue: 'FREQ=WEEKLY;BYDAY=MO',
            followStart: false,
        });
        await wrapper.setProps({ start: '2027-01-26' });
        await wrapper.setProps({ followStart: true });
        await flushPromises();
        await settle();
        expect(values).toEqual([]);
    });

    it('warns of the new start with follow-start off', async () => {
        const { wrapper } = await mountField({
            modelValue: 'FREQ=WEEKLY;BYDAY=MO',
            followStart: false,
        });
        await wrapper.setProps({ start: '2027-01-26' });
        await settle();
        await openBuilder();
        expect(inDialog('[data-slot="recurrence-field-note"]')?.textContent?.trim()).toBe(
            'The start, 26 January 2027, is not on this pattern. It still counts as the first time.',
        );
    });

    it('still follows the start with follow-start on, as by default', async () => {
        const { wrapper, values } = await mountField({
            modelValue: 'FREQ=WEEKLY;BYDAY=MO',
            followStart: true,
        });
        await wrapper.setProps({ start: '2027-01-26' });
        await flushPromises();
        expect(values).toEqual(['FREQ=WEEKLY;BYDAY=TU']);
    });
});

describe('RecurrenceField, its words', () => {
    it("takes the label contract's wording and the field's language", async () => {
        const wrapper = mount(
            defineComponent(() => {
                provideUiLabels(de);
                return () =>
                    h(RecurrenceField, {
                        start: START,
                        locale: 'de-DE',
                        modelValue: 'FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE;UNTIL=20270630',
                    });
            }),
            { attachTo: document.body },
        );
        mounted.push(wrapper);
        await settle();
        expect(trigger().textContent).toContain(
            'Jede 2. Woche am Montag und Mittwoch, bis 30. Juni 2027',
        );
    });
});

import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import RecurrenceField from './RecurrenceField.vue';

// The monthly and yearly rows' free place (stage 21, R-1 A to R-3 A): a weekday's place in its
// month that need not be the start's, the working day at any place, and a yearly place in any month.

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 40));

// The workshop's stock count starts on Tuesday 26 January 2027, the last Tuesday of its month.
const START = '2027-01-26';

async function mountField(modelValue: string) {
    const values: string[] = [];
    const held: { wrapper?: VueWrapper } = {};
    const wrapper = mount(RecurrenceField, {
        props: {
            start: START,
            locale: 'en-GB',
            modelValue,
            'onUpdate:modelValue': (value: string) => {
                values.push(value);
                void held.wrapper?.setProps({ modelValue: value });
            },
        },
        attachTo: document.body,
    });
    held.wrapper = wrapper;
    mounted.push(wrapper);
    await settle();
    return { values };
}

const dialog = () => document.querySelector<HTMLElement>('[role="dialog"]')!;
const options = () => [...document.body.querySelectorAll<HTMLElement>('[role="option"]')];
const place = () => dialog().querySelector<HTMLElement>('[data-slot="recurrence-field-place"]');
const selectNamed = (name: string) =>
    dialog().querySelector<HTMLElement>(`[role="combobox"][aria-label="${name}"]`);
const radios = (row: string) => [
    ...dialog().querySelectorAll<HTMLElement>(
        `[data-slot="recurrence-field-${row}"] [role="radio"]`,
    ),
];
const summary = () => dialog().querySelector('[data-slot="recurrence-field-summary"]')?.textContent;
const offNote = () =>
    [...dialog().querySelectorAll('[data-slot="recurrence-field-note"]')].find((note) =>
        note.textContent?.includes('is not on this pattern'),
    );

async function pick(option: string): Promise<void> {
    const row = options().find((entry) => entry.textContent?.trim() === option);
    if (!row) throw new Error(`no option "${option}"`);
    row.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse' }));
    row.dispatchEvent(
        new PointerEvent('pointerup', { bubbles: true, pointerType: 'mouse', button: 0 }),
    );
    await settle();
}

async function openSelect(trigger: HTMLElement): Promise<void> {
    trigger.focus();
    trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await settle();
}

async function openBuilder(): Promise<void> {
    await openSelect(document.querySelector<HTMLElement>('[role="combobox"]')!);
    await pick('Custom…');
    await flushPromises();
    await settle();
    await settle();
}

async function apply(): Promise<void> {
    [...dialog().querySelectorAll<HTMLButtonElement>('button')]
        .find((entry) => entry.textContent?.trim() === 'Apply')!
        .click();
    await settle();
}

describe('RecurrenceField, a place the start is not on', () => {
    it('edits a monthly rule on another weekday, with the off-start note', async () => {
        await mountField('FREQ=MONTHLY;BYDAY=-1FR');
        expect(document.body.textContent).toContain('Every month on the last Friday');
        expect(document.querySelector('[data-slot="recurrence-field-kept-note"]')).toBeNull();
        await openBuilder();
        const [day, second] = radios('monthly');
        expect(day!.textContent).toContain('On day 26');
        expect(second!.getAttribute('aria-checked')).toBe('true');
        expect(second!.textContent).toContain('On the last Friday');
        const group = place()!;
        expect(group.getAttribute('role')).toBe('group');
        expect(group.getAttribute('aria-label')).toBe('On the last Friday');
        expect(selectNamed('Place in the month')!.textContent).toContain('last');
        expect(selectNamed('Day of the week')!.textContent).toContain('Friday');
        const note = offNote()!;
        expect(note.textContent).toContain('The start, 26 January 2027, is not on this pattern.');
        expect(group.getAttribute('aria-describedby')).toBe(note.id);
    });

    it("opens the selects on the start's own place, and takes them away for the day", async () => {
        const { values } = await mountField('FREQ=MONTHLY;BYMONTHDAY=26');
        await openBuilder();
        expect(place()).toBeNull();
        expect(radios('monthly')[1]!.textContent).toContain('On the last Tuesday');
        radios('monthly')[1]!.click();
        await settle();
        expect(selectNamed('Place in the month')!.textContent).toContain('last');
        expect(selectNamed('Day of the week')!.textContent).toContain('Tuesday');
        expect(offNote()).toBeUndefined();
        await openSelect(selectNamed('Day of the week')!);
        await pick('Friday');
        expect(summary()).toBe('Every month on the last Friday');
        expect(radios('monthly')[1]!.textContent).toContain('On the last Friday');
        expect(offNote()).toBeDefined();
        radios('monthly')[0]!.click();
        await settle();
        expect(place()).toBeNull();
        expect(offNote()).toBeUndefined();
        radios('monthly')[1]!.click();
        await settle();
        await apply();
        expect(values).toEqual(['FREQ=MONTHLY;BYDAY=-1FR']);
    });

    it('ends the weekday select with the working day, at any place', async () => {
        const { values } = await mountField('FREQ=MONTHLY;BYDAY=-1TU');
        await openBuilder();
        await openSelect(selectNamed('Day of the week')!);
        expect(options().map((entry) => entry.textContent?.trim())).toEqual([
            'Monday',
            'Tuesday',
            'Wednesday',
            'Thursday',
            'Friday',
            'Saturday',
            'Sunday',
            'Weekday (Monday to Friday)',
        ]);
        expect(document.querySelector('[role="listbox"] [data-slot="select-separator"]')).not.toBe(
            null,
        );
        await pick('Weekday (Monday to Friday)');
        await openSelect(selectNamed('Place in the month')!);
        expect(options().map((entry) => entry.textContent?.trim())).toEqual([
            'first',
            'second',
            'third',
            'fourth',
            'last',
        ]);
        await pick('second');
        expect(summary()).toBe('Every month on the second weekday');
        await apply();
        expect(values).toEqual(['FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=2']);
    });

    it('edits a yearly place in another month, with a third select', async () => {
        const { values } = await mountField('FREQ=YEARLY;BYMONTH=11;BYDAY=4TH');
        expect(document.body.textContent).toContain(
            'Every year on the fourth Thursday of November',
        );
        await openBuilder();
        const [date, second] = radios('yearly');
        expect(date!.textContent).toContain('On 26 January');
        expect(second!.getAttribute('aria-checked')).toBe('true');
        expect(place()!.getAttribute('aria-label')).toBe('On the fourth Thursday of November');
        expect(selectNamed('Month')!.textContent).toContain('November');
        const of = [...place()!.querySelectorAll('span')].find(
            (entry) => entry.textContent === 'of',
        );
        expect(of?.getAttribute('aria-hidden')).toBe('true');
        expect(offNote()).toBeDefined();
        await openSelect(selectNamed('Month')!);
        await pick('December');
        expect(summary()).toBe('Every year on the fourth Thursday of December');
        await apply();
        expect(values).toEqual(['FREQ=YEARLY;BYMONTH=12;BYDAY=4TH']);
    });

    it("opens a new yearly place on the start's own month and place", async () => {
        const { values } = await mountField('FREQ=YEARLY');
        await openBuilder();
        radios('yearly')[1]!.click();
        await settle();
        expect(selectNamed('Month')!.textContent).toContain('January');
        expect(selectNamed('Day of the week')!.textContent).toContain('Tuesday');
        expect(offNote()).toBeUndefined();
        await apply();
        expect(values).toEqual(['FREQ=YEARLY;BYMONTH=1;BYDAY=-1TU']);
    });
});

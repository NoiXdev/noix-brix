import { mergeUiLabels, type CronValidity } from '@noix-dev/brix-core';
import de from '@noix-dev/brix-core/catalogues/de.json';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';
// The package barrel, what a consumer mounts: the dialog is brix's own `Dialog`.
import * as barrel from '../../index';
import { provideUiLabels } from '../../labels';
import { FormField } from '../form-field';
import CronField from './CronField.vue';

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
    vi.useRealTimers();
});

/** Vue drops a synthetic event dispatched in the render's own tick: wait real time first. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 15));

const NOW = new Date('2026-12-10T12:00:00Z');

interface Heard {
    values: string[];
    validity: CronValidity[];
}

async function mountField(props: Record<string, unknown> = {}) {
    const heard: Heard = { values: [], validity: [] };
    const held: { wrapper?: VueWrapper } = {};
    const wrapper = mount(CronField, {
        props: {
            'onUpdate:modelValue': (value: string) => {
                heard.values.push(value);
                if ('modelValue' in props) void held.wrapper?.setProps({ modelValue: value });
            },
            onValidity: (value: CronValidity) => heard.validity.push(value),
            ...props,
        },
        attachTo: document.body,
    });
    held.wrapper = wrapper;
    mounted.push(wrapper);
    await settle();
    return { wrapper, heard, input: wrapper.get<HTMLInputElement>('input') };
}

async function type(input: ReturnType<VueWrapper['get']>, text: string) {
    await input.setValue(text);
    await flushPromises();
}

const box = (wrapper: VueWrapper) => wrapper.get('[data-slot="input"]');
const errorLine = (wrapper: VueWrapper) => wrapper.find('[data-slot="cron-field-error"]');
const dialog = () => document.querySelector<HTMLElement>('[role="dialog"]');
const inDialog = (selector: string) => dialog()?.querySelector<HTMLElement>(selector) ?? null;
const buttonNamed = (text: string) =>
    [...document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')].find(
        (button) => button.textContent?.trim() === text,
    );
const applyButton = () => inDialog('[data-testid="cron-field-apply"]') as HTMLButtonElement | null;

async function openBuilder(wrapper: VueWrapper) {
    await wrapper.get('[data-slot="cron-field-builder"]').trigger('click');
    await flushPromises();
    await settle();
}

async function press(element: HTMLElement | null | undefined) {
    element!.click();
    await flushPromises();
    await settle();
}

async function typeRow(index: number, value: string) {
    const field = inDialog(`[data-field="${index}"] input`) as HTMLInputElement;
    field.value = value;
    field.dispatchEvent(new Event('input', { bubbles: true }));
    await flushPromises();
}

describe('CronField, the field', () => {
    it('keeps its one column within the space it is given', async () => {
        // A shrinkable track: a wide control inside shrinks rather than widening the field.
        const { wrapper } = await mountField();
        expect(wrapper.element.classList).toContain('grid-cols-[minmax(0,1fr)]');
    });

    it('is on the root barrel', () => {
        expect(barrel.CronField).toBe(CronField);
    });

    it('draws a text field in the field box, in the monospace face, and nothing else by default', async () => {
        const { wrapper, input } = await mountField({ modelValue: '30 7 * * 1-5' });
        expect(input.element.value).toBe('30 7 * * 1-5');
        expect(input.classes()).toContain('font-mono');
        expect(box(wrapper).classes()).toContain('focus-within:ring-2');
        expect(wrapper.find('[data-slot="cron-field-builder"]').exists()).toBe(false);
        expect(wrapper.find('[data-slot="cron-field-description"]').exists()).toBe(false);
        expect(wrapper.find('[data-slot="cron-field-preview"]').exists()).toBe(false);
    });

    it('says nothing about an empty field until something is typed', async () => {
        const { wrapper, heard, input } = await mountField();
        expect(errorLine(wrapper).exists()).toBe(false);
        expect(heard.validity).toEqual([]);
        await type(input, '30 25 * * 1-5');
        expect(errorLine(wrapper).text()).toBe('Hour: 25 is outside 0 to 23.');
        expect(box(wrapper).attributes('aria-invalid')).toBe('true');
        expect(input.attributes('aria-invalid')).toBe('true');
        expect(input.attributes('aria-describedby')).toBe(errorLine(wrapper).attributes('id'));
        await type(input, '');
        expect(errorLine(wrapper).text()).toBe('Enter a schedule.');
    });

    it('validates a given value from the first render', async () => {
        const { wrapper, heard } = await mountField({ modelValue: '0 0 31 2 *' });
        expect(errorLine(wrapper).text()).toBe(
            'This schedule never runs: none of its months has day 31.',
        );
        expect(heard.validity).toEqual([
            {
                valid: false,
                error: { field: 2, position: 4, reason: 'never-runs', token: '31' },
            },
        ]);
    });

    it('reports the validity of every text it validates, and the normalised form', async () => {
        const { heard, input } = await mountField();
        await type(input, '@daily');
        await type(input, '0 0 * * 0 7');
        expect(heard.validity).toEqual([
            { valid: true, normalized: '0 0 * * *' },
            {
                valid: false,
                error: { field: 0, position: 0, reason: 'unsupported-seconds', token: '0' },
            },
        ]);
    });

    it('never rewrites what is typed', async () => {
        const { heard, input } = await mountField({ modelValue: '' });
        await type(input, '  0  8 * jan mon ');
        expect(input.element.value).toBe('  0  8 * jan mon ');
        expect(heard.values).toEqual(['  0  8 * jan mon ']);
    });

    it('shows a new value from the parent', async () => {
        const { wrapper, input } = await mountField({ modelValue: '0 8 * * *' });
        await wrapper.setProps({ modelValue: '60 8 * * *' });
        expect(input.element.value).toBe('60 8 * * *');
        expect(errorLine(wrapper).text()).toBe('Minute: 60 is outside 0 to 59.');
    });

    it('says the refusal through a polite live region once the typing pauses', async () => {
        const { wrapper, input } = await mountField();
        vi.useFakeTimers();
        await type(input, '* * * * 8');
        const region = wrapper.get('[role="status"]');
        expect(region.attributes('aria-live')).toBe('polite');
        expect(region.text()).toBe('');
        vi.advanceTimersByTime(700);
        await flushPromises();
        expect(region.text()).toBe('Day of the week: 8 is outside 0 to 7.');
    });

    it('runs a consumer input listener before its own', async () => {
        const order: string[] = [];
        const { input } = await mountField({
            onInput: () => order.push('consumer'),
            'onUpdate:modelValue': () => order.push('field'),
        });
        await type(input, '* * * * *');
        expect(order).toEqual(['consumer', 'field']);
    });

    it('takes a FormField wiring onto its input', async () => {
        const Host = defineComponent(
            () => () =>
                h(
                    FormField,
                    { label: 'Pick-up reminders', hint: 'Five fields' },
                    {
                        default: ({ attrs }: { attrs: Record<string, unknown> }) =>
                            h(CronField, {
                                ...attrs,
                                builder: true,
                                describe: true,
                                modelValue: '0 8 * * *',
                            }),
                    },
                ),
        );
        const wrapper = mount(Host, { attachTo: document.body });
        mounted.push(wrapper);
        await settle();
        const input = wrapper.get('input');
        const label = wrapper.get('label');
        expect(input.attributes('id')).toBe(label.attributes('for'));
        const described = input.attributes('aria-describedby')!.split(' ');
        expect(described).toContain(wrapper.get('[data-slot="form-field-hint"]').attributes('id'));
        expect(described).toContain(
            wrapper.get('[data-slot="cron-field-description"]').attributes('id'),
        );
        const button = wrapper.get('[data-slot="cron-field-builder"]');
        const names = button
            .attributes('aria-labelledby')!
            .split(' ')
            .map((id) => document.getElementById(id)?.textContent?.trim());
        expect(names).toEqual(['Open the schedule builder', 'Pick-up reminders']);
    });

    it('fades when disabled and draws no builder button when read-only', async () => {
        const disabled = await mountField({
            modelValue: '0 8 * * *',
            builder: true,
            disabled: true,
        });
        expect(disabled.input.attributes('disabled')).toBeDefined();
        expect(box(disabled.wrapper).classes()).toContain('has-[input:disabled]:opacity-50');
        expect(
            disabled.wrapper.get('[data-slot="cron-field-builder"]').attributes('disabled'),
        ).toBeDefined();
        const readonly = await mountField({
            modelValue: '0 8 * * *',
            builder: true,
            readonly: true,
        });
        expect(readonly.input.attributes('readonly')).toBeDefined();
        expect(readonly.wrapper.find('[data-slot="cron-field-builder"]').exists()).toBe(false);
    });
});

describe('CronField, the description and the preview', () => {
    it('draws the schedule in plain words', async () => {
        const { wrapper, input } = await mountField({
            modelValue: '30 7 * * 1-5',
            describe: true,
            locale: 'en-GB',
        });
        const line = () => wrapper.find('[data-slot="cron-field-description"]');
        expect(line().text()).toBe('Monday to Friday at 07:30');
        await type(input, '30 7 * * 9');
        expect(line().exists()).toBe(false);
    });

    it('lists the next runs in the zone, named, from the moment given', async () => {
        const { wrapper } = await mountField({
            modelValue: '30 7 * * 1-5',
            preview: true,
            previewCount: 3,
            now: NOW,
            timeZone: 'Europe/Berlin',
            locale: 'de-DE',
        });
        const preview = wrapper.get('[data-slot="cron-field-preview"]');
        expect(preview.text()).toContain('Next runs (Europe/Berlin)');
        const times = preview.findAll('time');
        expect(times.map((time) => time.attributes('datetime'))).toEqual([
            '2026-12-11T06:30:00.000Z',
            '2026-12-14T06:30:00.000Z',
            '2026-12-15T06:30:00.000Z',
        ]);
        expect(times[0]!.text()).toBe('Fr., 11.12., 07:30');
    });

    it('names the year of a run outside the year it counts from', async () => {
        const { wrapper } = await mountField({
            modelValue: '30 2 27-29 3 *',
            preview: true,
            now: NOW,
            timeZone: 'Europe/Berlin',
            locale: 'en-GB',
        });
        const times = wrapper.get('[data-slot="cron-field-preview"]').findAll('time');
        // 28 March 2027 at 02:30 does not exist in Berlin; 2028 follows 2027.
        expect(times.map((time) => time.text())).toEqual([
            'Sat, 27/03/2027, 02:30',
            'Mon, 29/03/2027, 02:30',
            'Mon, 27/03/2028, 02:30',
            'Tue, 28/03/2028, 02:30',
            'Wed, 29/03/2028, 02:30',
        ]);
    });

    it('keeps the count within its limits and says when nothing runs', async () => {
        const many = await mountField({
            modelValue: '* * * * *',
            preview: true,
            previewCount: 500,
            now: NOW,
            timeZone: 'UTC',
        });
        expect(many.wrapper.findAll('time')).toHaveLength(20);
        // A Sunday that is 29 February: 2032, then 2060, past the bounded search.
        const none = await mountField({
            modelValue: '0 0 29 2 */7',
            preview: true,
            now: new Date('2033-03-01T00:00:00Z'),
            timeZone: 'UTC',
        });
        expect(none.wrapper.findAll('time')).toHaveLength(0);
        expect(none.wrapper.get('[data-slot="cron-field-preview"]').text()).toContain(
            'No run in the coming years. Years searched: 8.',
        );
    });

    it('takes its words from the label contract', async () => {
        const Host = defineComponent(() => {
            provideUiLabels(mergeUiLabels(de));
            return () =>
                h(CronField, {
                    modelValue: '30 25 * * 1-5',
                    describe: true,
                    preview: true,
                    timeZone: 'Europe/Berlin',
                    locale: 'de-DE',
                    now: NOW,
                });
        });
        const wrapper = mount(Host, { attachTo: document.body });
        mounted.push(wrapper);
        await settle();
        expect(wrapper.get('[data-slot="cron-field-error"]').text()).toBe(
            'Stunde: 25 liegt außerhalb von 0 bis 23.',
        );
        const input = wrapper.get('input');
        await input.setValue('30 7 * * 1-5');
        await flushPromises();
        expect(wrapper.get('[data-slot="cron-field-description"]').text()).toBe(
            'Montag bis Freitag um 07:30',
        );
        expect(wrapper.get('[data-slot="cron-field-preview"]').text()).toContain(
            'Nächste Läufe (Europe/Berlin)',
        );
    });
});

describe('CronField, the builder', () => {
    it('opens on the preset the expression is, with its inputs only', async () => {
        const { wrapper } = await mountField({ modelValue: '30 7 * * 1-5', builder: true });
        expect(dialog()).toBeNull();
        await openBuilder(wrapper);
        expect(dialog()?.textContent).toContain('Set the schedule');
        const weekly = inDialog('[data-testid="cron-preset-weekly"]')!;
        expect(weekly.getAttribute('aria-checked')).toBe('true');
        const pressed = [...dialog()!.querySelectorAll('[data-weekday]')]
            .filter((chip) => chip.getAttribute('aria-pressed') === 'true')
            .map((chip) => chip.getAttribute('data-weekday'));
        expect(pressed).toEqual(['1', '2', '3', '4', '5']);
        expect(inDialog('[data-slot="cron-field-time"]')).not.toBeNull();
        expect(inDialog('[data-slot="cron-field-rows"]')).toBeNull();
        expect(inDialog('[data-slot="cron-field-draft-expression"]')?.textContent).toBe(
            '30 7 * * 1-5',
        );
    });

    it('opens on custom with the five rows filled when no preset fits', async () => {
        const { wrapper } = await mountField({ modelValue: '*/5 8-17 * * 1-5', builder: true });
        await openBuilder(wrapper);
        expect(inDialog('[data-testid="cron-preset-custom"]')?.getAttribute('aria-checked')).toBe(
            'true',
        );
        const rows = [...dialog()!.querySelectorAll<HTMLInputElement>('[data-field] input')];
        expect(rows.map((row) => row.value)).toEqual(['*/5', '8-17', '*', '*', '1-5']);
        expect(inDialog('[data-field="1"]')?.textContent).toContain('0 to 23');
    });

    it('checks each custom row, and disables Apply while the draft is refused', async () => {
        const { wrapper, heard } = await mountField({
            modelValue: '*/5 8-17 * * 1-5',
            builder: true,
        });
        await openBuilder(wrapper);
        await typeRow(1, '8-25');
        expect(inDialog('[data-field="1"] [role="alert"]')?.textContent).toBe(
            'Hour: 25 is outside 0 to 23.',
        );
        expect(applyButton()?.disabled).toBe(true);
        await typeRow(1, '9');
        expect(applyButton()?.disabled).toBe(false);
        await press(applyButton());
        expect(dialog()).toBeNull();
        expect(heard.values.at(-1)).toBe('*/5 9 * * 1-5');
    });

    it('writes the normalised expression on Apply, and only then', async () => {
        const { wrapper, heard, input } = await mountField({ modelValue: '', builder: true });
        await openBuilder(wrapper);
        // An empty field opens on the daily preset at midnight.
        expect(inDialog('[data-testid="cron-preset-daily"]')?.getAttribute('aria-checked')).toBe(
            'true',
        );
        await press(inDialog('[data-testid="cron-preset-weekly"]'));
        const monday = inDialog('[data-weekday="1"]')!;
        await press(monday);
        expect(inDialog('[data-slot="cron-field-draft-expression"]')?.textContent).toBe(
            '0 0 * * 2-5',
        );
        expect(heard.values).toEqual([]);
        await press(applyButton());
        expect(heard.values).toEqual(['0 0 * * 2-5']);
        expect(input.element.value).toBe('0 0 * * 2-5');
    });

    it('applies a shorthand as its five fields', async () => {
        const { wrapper, heard } = await mountField({ modelValue: '@hourly', builder: true });
        await openBuilder(wrapper);
        expect(inDialog('[data-testid="cron-preset-hourly"]')?.getAttribute('aria-checked')).toBe(
            'true',
        );
        await press(applyButton());
        expect(heard.values).toEqual(['0 * * * *']);
    });

    it('refuses a weekly draft with no day', async () => {
        const { wrapper } = await mountField({ modelValue: '0 9 * * 1', builder: true });
        await openBuilder(wrapper);
        await press(inDialog('[data-weekday="1"]'));
        expect(inDialog('[data-slot="cron-field-draft-error"]')?.textContent?.trim()).toBe(
            'Choose at least one day.',
        );
        expect(applyButton()?.disabled).toBe(true);
    });

    it('carries the draft into the custom rows', async () => {
        const { wrapper } = await mountField({ modelValue: '15 6 * * *', builder: true });
        await openBuilder(wrapper);
        await press(inDialog('[data-testid="cron-preset-custom"]'));
        const rows = [...dialog()!.querySelectorAll<HTMLInputElement>('[data-field] input')];
        expect(rows.map((row) => row.value)).toEqual(['15', '6', '*', '*', '*']);
    });

    it('drops the draft on Cancel and returns the focus to its button', async () => {
        const { wrapper, heard } = await mountField({ modelValue: '0 9 * * 1', builder: true });
        await openBuilder(wrapper);
        await press(inDialog('[data-testid="cron-preset-minutely"]'));
        await press(buttonNamed('Cancel'));
        expect(dialog()).toBeNull();
        expect(heard.values).toEqual([]);
        await settle();
        expect(document.activeElement).toBe(
            wrapper.get('[data-slot="cron-field-builder"]').element,
        );
    });

    it('shows the next runs of the draft with the preview on', async () => {
        const { wrapper } = await mountField({
            modelValue: '0 8 1 * *',
            builder: true,
            preview: true,
            now: NOW,
            timeZone: 'UTC',
        });
        await openBuilder(wrapper);
        expect(inDialog('[data-testid="cron-preset-monthly"]')?.getAttribute('aria-checked')).toBe(
            'true',
        );
        const times = [...dialog()!.querySelectorAll('time')].map((time) =>
            time.getAttribute('datetime'),
        );
        expect(times[0]).toBe('2027-01-01T08:00:00.000Z');
        // The draft's runs count from the same moment, so a run in 2027 names its year.
        expect(dialog()!.querySelector('time')?.textContent).toMatch(/2027/);
        expect(inDialog('[data-slot="cron-field-draft-description"]')?.textContent?.trim()).toBe(
            'On day 1 of the month at 08:00',
        );
    });

    it('opens nothing while disabled', async () => {
        const { wrapper } = await mountField({
            modelValue: '0 9 * * 1',
            builder: true,
            disabled: true,
        });
        await wrapper.get('[data-slot="cron-field-builder"]').trigger('click');
        await settle();
        expect(dialog()).toBeNull();
    });
});

describe('CronField types', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it("takes no type, autocomplete or spellcheck, which it writes over a consumer's", () => {
        const written: Partial<InstanceType<typeof CronField>['$props']>[] = [
            // @ts-expect-error — the input writes its own `type`
            { type: 'submit' },
            // @ts-expect-error — the input writes its own `autocomplete`
            { autocomplete: 'on' },
            // @ts-expect-error — the input writes its own `spellcheck`
            { spellcheck: true },
        ];
        expect(written).toHaveLength(3);
    });
});

describe('CronField, a `?` in the day fields', () => {
    it('refuses it by default, and reads it with allowAny, the text as written', async () => {
        const { wrapper, heard, input } = await mountField({
            modelValue: '0 7 ? * 1-5',
            describe: true,
            preview: true,
            previewCount: 2,
            timeZone: 'UTC',
            locale: 'en-GB',
            now: NOW,
        });
        expect(heard.validity.at(-1)).toMatchObject({ valid: false });
        expect(errorLine(wrapper).exists()).toBe(true);

        // Read by the other rule, the same text is reported again.
        const before = heard.validity.length;
        await wrapper.setProps({ allowAny: true });
        expect(heard.validity.slice(before)).toEqual([{ valid: true, normalized: '0 7 ? * 1-5' }]);
        expect(errorLine(wrapper).exists()).toBe(false);
        expect(wrapper.get('[data-slot="cron-field-description"]').text()).toBe(
            'Monday to Friday at 07:00',
        );
        expect(
            [...document.querySelectorAll('time')].map((time) => time.getAttribute('datetime')),
        ).toEqual(['2026-12-11T07:00:00.000Z', '2026-12-14T07:00:00.000Z']);
        expect(input.element.value).toBe('0 7 ? * 1-5');
        expect(heard.values).toEqual([]);

        await type(input, '? 7 * * *');
        expect(heard.validity.at(-1)).toMatchObject({ valid: false });
    });

    it('keeps it through the builder: a preset, its custom rows and Apply', async () => {
        const { wrapper, heard } = await mountField({
            modelValue: '0 7 ? * 1-5',
            allowAny: true,
            builder: true,
        });
        await openBuilder(wrapper);
        expect(inDialog('[data-testid="cron-preset-weekly"]')?.getAttribute('aria-checked')).toBe(
            'true',
        );
        await press(applyButton());
        expect(heard.values).toEqual(['0 7 ? * 1-5']);

        await openBuilder(wrapper);
        await press(inDialog('[data-testid="cron-preset-custom"]'));
        const rows = [...dialog()!.querySelectorAll<HTMLInputElement>('[data-field] input')];
        expect(rows.map((row) => row.value)).toEqual(['0', '7', '?', '*', '1-5']);
        expect(inDialog('[data-field] [role="alert"]')).toBeNull();
        await typeRow(3, '?');
        expect(inDialog('[data-field="3"] [role="alert"]')).not.toBeNull();
        expect(applyButton()!.disabled).toBe(true);
    });
});

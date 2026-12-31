import { mergeUiLabels, type CronValidity } from '@noix-dev/brix-core';
import de from '@noix-dev/brix-core/catalogues/de.json';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { StrictMode, useState, type ComponentProps } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
// The package barrel, what a consumer mounts: the dialog is brix's own `Dialog`.
import * as barrel from '../../index';
import { UiLabelsProvider } from '../../labels';
import { installDomShims } from '../../test/dom';
import { FormField } from '../form-field';
import { CronField } from './CronField';

installDomShims();

afterEach(() => {
    cleanup();
    vi.useRealTimers();
    document.body.innerHTML = '';
});

/** The engine mounts on a layout effect and moves the focus on an effect and a timer. */
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

const NOW = new Date('2026-12-10T12:00:00Z');

type Props = ComponentProps<typeof CronField>;

interface Heard {
    values: string[];
    validity: CronValidity[];
}

/** A parent that owns the value, as an application does, and records what the field reported. */
function Wired({ heard, ...props }: Props & { heard: Heard }) {
    const [value, setValue] = useState(props.value);
    const [seen, setSeen] = useState(props.value);
    if (props.value !== seen) {
        setSeen(props.value);
        setValue(props.value);
    }
    return (
        <CronField
            {...props}
            value={value}
            onValueChange={(next) => {
                heard.values.push(next);
                setValue(next);
            }}
            onValidity={(validity) => heard.validity.push(validity)}
        />
    );
}

async function mountField(props: Partial<Props> = {}) {
    const heard: Heard = { values: [], validity: [] };
    const view = render(
        <StrictMode>
            <Wired {...props} heard={heard} />
        </StrictMode>,
    );
    await settle();
    const again = async (next: Partial<Props>) => {
        view.rerender(
            <StrictMode>
                <Wired {...props} {...next} heard={heard} />
            </StrictMode>,
        );
        await settle();
    };
    const input = view.container.querySelector('input') as HTMLInputElement;
    return { view, heard, input, again };
}

function type(input: HTMLInputElement, text: string) {
    act(() => {
        fireEvent.change(input, { target: { value: text } });
    });
}

const q = (selector: string) => document.querySelector<HTMLElement>(selector);
const box = () => q('[data-slot="input"]')!;
const errorLine = () => q('[data-slot="cron-field-error"]');
const dialog = () => q('[role="dialog"]');
const inDialog = (selector: string) => dialog()?.querySelector<HTMLElement>(selector) ?? null;
const buttonNamed = (text: string) =>
    [...document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')].find(
        (button) => button.textContent?.trim() === text,
    );
const applyButton = () => inDialog('[data-testid="cron-field-apply"]') as HTMLButtonElement | null;
const builderButton = () => q('[data-slot="cron-field-builder"]') as HTMLButtonElement;
const classes = (el: Element | null | undefined) => (el?.className ?? '').split(/\s+/);

async function openBuilder() {
    fireEvent.click(builderButton());
    await settle();
}

async function press(element: HTMLElement | null | undefined) {
    fireEvent.click(element!);
    await settle();
}

function typeRow(index: number, value: string) {
    act(() => {
        fireEvent.change(inDialog(`[data-field="${index}"] input`)!, { target: { value } });
    });
}

describe('CronField, the field', () => {
    it('keeps its one column within the space it is given', () => {
        // A shrinkable track: a wide control inside shrinks rather than widening the field.
        const { container } = render(<CronField aria-label="Service check" />);
        expect((container.firstElementChild as HTMLElement).classList).toContain(
            'grid-cols-[minmax(0,1fr)]',
        );
    });

    it('is on the root barrel', () => {
        expect(barrel.CronField).toBe(CronField);
    });

    it('draws a text field in the field box, in the monospace face, and nothing else by default', async () => {
        const { input } = await mountField({ value: '30 7 * * 1-5' });
        expect(input.value).toBe('30 7 * * 1-5');
        expect(classes(input)).toContain('font-mono');
        expect(classes(box())).toContain('focus-within:ring-2');
        expect(q('[data-slot="cron-field-builder"]')).toBeNull();
        expect(q('[data-slot="cron-field-description"]')).toBeNull();
        expect(q('[data-slot="cron-field-preview"]')).toBeNull();
    });

    it('says nothing about an empty field until something is typed', async () => {
        const { heard, input } = await mountField({ value: '' });
        expect(errorLine()).toBeNull();
        expect(heard.validity).toEqual([]);
        type(input, '30 25 * * 1-5');
        expect(errorLine()?.textContent).toBe('Hour: 25 is outside 0 to 23.');
        expect(box().getAttribute('aria-invalid')).toBe('true');
        expect(input.getAttribute('aria-invalid')).toBe('true');
        expect(input.getAttribute('aria-describedby')).toBe(errorLine()?.id);
        type(input, '');
        expect(errorLine()?.textContent).toBe('Enter a schedule.');
    });

    it('validates a given value from the first render', async () => {
        const { heard } = await mountField({ value: '0 0 31 2 *' });
        expect(errorLine()?.textContent).toBe(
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
        const { heard, input } = await mountField({ value: '' });
        type(input, '@daily');
        type(input, '0 0 * * 0 7');
        expect(heard.validity).toEqual([
            { valid: true, normalized: '0 0 * * *' },
            {
                valid: false,
                error: { field: 0, position: 0, reason: 'unsupported-seconds', token: '0' },
            },
        ]);
    });

    it('never rewrites what is typed', async () => {
        const { heard, input } = await mountField({ value: '' });
        type(input, '  0  8 * jan mon ');
        expect(input.value).toBe('  0  8 * jan mon ');
        expect(heard.values).toEqual(['  0  8 * jan mon ']);
    });

    it('keeps its own text when no value is given', async () => {
        const seen: string[] = [];
        const view = render(
            <CronField defaultValue="0 8 * * *" onValueChange={(v) => seen.push(v)} />,
        );
        const input = view.container.querySelector('input')!;
        type(input, '0 9 * * *');
        expect(input.value).toBe('0 9 * * *');
        expect(seen).toEqual(['0 9 * * *']);
    });

    it('shows a new value from the parent', async () => {
        const { input, again } = await mountField({ value: '0 8 * * *' });
        await again({ value: '60 8 * * *' });
        expect(input.value).toBe('60 8 * * *');
        expect(errorLine()?.textContent).toBe('Minute: 60 is outside 0 to 59.');
    });

    it('says the refusal through a polite live region once the typing pauses', async () => {
        const { input } = await mountField({ value: '' });
        vi.useFakeTimers();
        type(input, '* * * * 8');
        const region = q('[role="status"]')!;
        expect(region.getAttribute('aria-live')).toBe('polite');
        expect(region.textContent).toBe('');
        act(() => {
            vi.advanceTimersByTime(700);
        });
        expect(region.textContent).toBe('Day of the week: 8 is outside 0 to 7.');
    });

    it('runs a consumer onChange before its own', async () => {
        const order: string[] = [];
        const view = render(
            <CronField
                onChange={() => order.push('consumer')}
                onValueChange={() => order.push('field')}
            />,
        );
        type(view.container.querySelector('input')!, '* * * * *');
        expect(order).toEqual(['consumer', 'field']);
    });

    it('takes a FormField wiring onto its input', async () => {
        render(
            <FormField label="Pick-up reminders" hint="Five fields">
                {({ attrs }) => <CronField {...attrs} builder describe defaultValue="0 8 * * *" />}
            </FormField>,
        );
        await settle();
        const input = q('input')!;
        const label = q('label')!;
        expect(input.id).toBe(label.getAttribute('for'));
        const described = input.getAttribute('aria-describedby')!.split(' ');
        expect(described).toContain(q('[data-slot="form-field-hint"]')!.id);
        expect(described).toContain(q('[data-slot="cron-field-description"]')!.id);
        const names = builderButton()
            .getAttribute('aria-labelledby')!
            .split(' ')
            .map((id) => document.getElementById(id)?.textContent?.trim());
        expect(names).toEqual(['Open the schedule builder', 'Pick-up reminders']);
    });

    it('fades when disabled and draws no builder button when read-only', async () => {
        const first = render(<CronField defaultValue="0 8 * * *" builder disabled />);
        expect(first.container.querySelector('input')!.disabled).toBe(true);
        expect(classes(first.container.querySelector('[data-slot="input"]'))).toContain(
            'has-[input:disabled]:opacity-50',
        );
        expect(builderButton().disabled).toBe(true);
        first.unmount();
        const second = render(<CronField defaultValue="0 8 * * *" builder readOnly />);
        expect(second.container.querySelector('input')!.readOnly).toBe(true);
        expect(q('[data-slot="cron-field-builder"]')).toBeNull();
    });
});

describe('CronField, the description and the preview', () => {
    it('draws the schedule in plain words', async () => {
        const { input } = await mountField({
            value: '30 7 * * 1-5',
            describe: true,
            locale: 'en-GB',
        });
        expect(q('[data-slot="cron-field-description"]')?.textContent).toBe(
            'Monday to Friday at 07:30',
        );
        type(input, '30 7 * * 9');
        expect(q('[data-slot="cron-field-description"]')).toBeNull();
    });

    it('lists the next runs in the zone, named, from the moment given', async () => {
        await mountField({
            value: '30 7 * * 1-5',
            preview: true,
            previewCount: 3,
            now: NOW,
            timeZone: 'Europe/Berlin',
            locale: 'de-DE',
        });
        const preview = q('[data-slot="cron-field-preview"]')!;
        expect(preview.textContent).toContain('Next runs (Europe/Berlin)');
        const times = [...preview.querySelectorAll('time')];
        expect(times.map((time) => time.getAttribute('datetime'))).toEqual([
            '2026-12-11T06:30:00.000Z',
            '2026-12-14T06:30:00.000Z',
            '2026-12-15T06:30:00.000Z',
        ]);
        expect(times[0]!.textContent).toBe('Fr., 11.12., 07:30');
    });

    it('names the year of a run outside the year it counts from', async () => {
        await mountField({
            value: '30 2 27-29 3 *',
            preview: true,
            now: NOW,
            timeZone: 'Europe/Berlin',
            locale: 'en-GB',
        });
        const times = [...q('[data-slot="cron-field-preview"]')!.querySelectorAll('time')];
        // 28 March 2027 at 02:30 does not exist in Berlin; 2028 follows 2027.
        expect(times.map((time) => time.textContent)).toEqual([
            'Sat, 27/03/2027, 02:30',
            'Mon, 29/03/2027, 02:30',
            'Mon, 27/03/2028, 02:30',
            'Tue, 28/03/2028, 02:30',
            'Wed, 29/03/2028, 02:30',
        ]);
    });

    it('keeps the count within its limits and says when nothing runs', async () => {
        const many = render(
            <CronField
                defaultValue="* * * * *"
                preview
                previewCount={500}
                now={NOW}
                timeZone="UTC"
            />,
        );
        expect(many.container.querySelectorAll('time')).toHaveLength(20);
        many.unmount();
        // A Sunday that is 29 February: 2032, then 2060, past the bounded search.
        const none = render(
            <CronField
                defaultValue="0 0 29 2 */7"
                preview
                now={new Date('2033-03-01T00:00:00Z')}
                timeZone="UTC"
            />,
        );
        expect(none.container.querySelectorAll('time')).toHaveLength(0);
        expect(q('[data-slot="cron-field-preview"]')?.textContent).toContain(
            'No run in the coming years. Years searched: 8.',
        );
    });

    it('takes its words from the label contract', async () => {
        const view = render(
            <UiLabelsProvider labels={mergeUiLabels(de)}>
                <CronField
                    defaultValue="30 25 * * 1-5"
                    describe
                    preview
                    timeZone="Europe/Berlin"
                    locale="de-DE"
                    now={NOW}
                />
            </UiLabelsProvider>,
        );
        expect(errorLine()?.textContent).toBe('Stunde: 25 liegt außerhalb von 0 bis 23.');
        type(view.container.querySelector('input')!, '30 7 * * 1-5');
        expect(q('[data-slot="cron-field-description"]')?.textContent).toBe(
            'Montag bis Freitag um 07:30',
        );
        expect(q('[data-slot="cron-field-preview"]')?.textContent).toContain(
            'Nächste Läufe (Europe/Berlin)',
        );
    });
});

describe('CronField, the builder', () => {
    it('opens on the preset the expression is, with its inputs only', async () => {
        await mountField({ value: '30 7 * * 1-5', builder: true });
        expect(dialog()).toBeNull();
        await openBuilder();
        expect(dialog()?.textContent).toContain('Set the schedule');
        expect(inDialog('[data-testid="cron-preset-weekly"]')?.getAttribute('aria-checked')).toBe(
            'true',
        );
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
        await mountField({ value: '*/5 8-17 * * 1-5', builder: true });
        await openBuilder();
        expect(inDialog('[data-testid="cron-preset-custom"]')?.getAttribute('aria-checked')).toBe(
            'true',
        );
        const rows = [...dialog()!.querySelectorAll<HTMLInputElement>('[data-field] input')];
        expect(rows.map((row) => row.value)).toEqual(['*/5', '8-17', '*', '*', '1-5']);
        expect(inDialog('[data-field="1"]')?.textContent).toContain('0 to 23');
    });

    it('checks each custom row, and disables Apply while the draft is refused', async () => {
        const { heard } = await mountField({ value: '*/5 8-17 * * 1-5', builder: true });
        await openBuilder();
        typeRow(1, '8-25');
        expect(inDialog('[data-field="1"] [role="alert"]')?.textContent).toBe(
            'Hour: 25 is outside 0 to 23.',
        );
        expect(applyButton()?.disabled).toBe(true);
        typeRow(1, '9');
        expect(applyButton()?.disabled).toBe(false);
        await press(applyButton());
        expect(dialog()).toBeNull();
        expect(heard.values.at(-1)).toBe('*/5 9 * * 1-5');
    });

    it('writes the normalised expression on Apply, and only then', async () => {
        const { heard, input } = await mountField({ value: '', builder: true });
        await openBuilder();
        // An empty field opens on the daily preset at midnight.
        expect(inDialog('[data-testid="cron-preset-daily"]')?.getAttribute('aria-checked')).toBe(
            'true',
        );
        await press(inDialog('[data-testid="cron-preset-weekly"]'));
        await press(inDialog('[data-weekday="1"]'));
        expect(inDialog('[data-slot="cron-field-draft-expression"]')?.textContent).toBe(
            '0 0 * * 2-5',
        );
        expect(heard.values).toEqual([]);
        await press(applyButton());
        expect(heard.values).toEqual(['0 0 * * 2-5']);
        expect(input.value).toBe('0 0 * * 2-5');
    });

    it('applies a shorthand as its five fields', async () => {
        const { heard } = await mountField({ value: '@hourly', builder: true });
        await openBuilder();
        expect(inDialog('[data-testid="cron-preset-hourly"]')?.getAttribute('aria-checked')).toBe(
            'true',
        );
        await press(applyButton());
        expect(heard.values).toEqual(['0 * * * *']);
    });

    it('refuses a weekly draft with no day', async () => {
        await mountField({ value: '0 9 * * 1', builder: true });
        await openBuilder();
        await press(inDialog('[data-weekday="1"]'));
        expect(inDialog('[data-slot="cron-field-draft-error"]')?.textContent?.trim()).toBe(
            'Choose at least one day.',
        );
        expect(applyButton()?.disabled).toBe(true);
    });

    it('carries the draft into the custom rows', async () => {
        await mountField({ value: '15 6 * * *', builder: true });
        await openBuilder();
        await press(inDialog('[data-testid="cron-preset-custom"]'));
        const rows = [...dialog()!.querySelectorAll<HTMLInputElement>('[data-field] input')];
        expect(rows.map((row) => row.value)).toEqual(['15', '6', '*', '*', '*']);
    });

    it('drops the draft on Cancel and returns the focus to its button', async () => {
        const { heard } = await mountField({ value: '0 9 * * 1', builder: true });
        await openBuilder();
        await press(inDialog('[data-testid="cron-preset-minutely"]'));
        await press(buttonNamed('Cancel'));
        expect(dialog()).toBeNull();
        expect(heard.values).toEqual([]);
        await settle();
        expect(document.activeElement).toBe(builderButton());
    });

    it('shows the next runs of the draft with the preview on', async () => {
        await mountField({
            value: '0 8 1 * *',
            builder: true,
            preview: true,
            now: NOW,
            timeZone: 'UTC',
        });
        await openBuilder();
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
        await mountField({ value: '0 9 * * 1', builder: true, disabled: true });
        fireEvent.click(builderButton());
        await settle();
        expect(dialog()).toBeNull();
    });
});

describe('CronField, a `?` in the day fields', () => {
    it('refuses it by default, and reads it with allowAny, the text as written', async () => {
        const { heard, input, again } = await mountField({
            value: '0 7 ? * 1-5',
            describe: true,
            preview: true,
            previewCount: 2,
            timeZone: 'UTC',
            locale: 'en-GB',
            now: NOW,
        });
        expect(heard.validity.at(-1)).toMatchObject({ valid: false });
        expect(q('[data-slot="cron-field-error"]')).not.toBeNull();

        // Read by the other rule, the same text is reported again.
        const before = heard.validity.length;
        await again({ allowAny: true });
        expect(heard.validity.slice(before)).toEqual([{ valid: true, normalized: '0 7 ? * 1-5' }]);
        expect(q('[data-slot="cron-field-error"]')).toBeNull();
        expect(q('[data-slot="cron-field-description"]')?.textContent).toBe(
            'Monday to Friday at 07:00',
        );
        expect(
            [...document.querySelectorAll('time')].map((time) => time.getAttribute('datetime')),
        ).toEqual(['2026-12-11T07:00:00.000Z', '2026-12-14T07:00:00.000Z']);
        expect(input.value).toBe('0 7 ? * 1-5');
        expect(heard.values).toEqual([]);

        type(input, '? 7 * * *');
        expect(heard.validity.at(-1)).toMatchObject({ valid: false });
    });

    it('keeps it through the builder: a preset, its custom rows and Apply', async () => {
        const { heard } = await mountField({ value: '0 7 ? * 1-5', allowAny: true, builder: true });
        await openBuilder();
        expect(inDialog('[data-testid="cron-preset-weekly"]')?.getAttribute('aria-checked')).toBe(
            'true',
        );
        await press(applyButton());
        expect(heard.values).toEqual(['0 7 ? * 1-5']);

        await openBuilder();
        await press(inDialog('[data-testid="cron-preset-custom"]'));
        const rows = [...dialog()!.querySelectorAll<HTMLInputElement>('[data-field] input')];
        expect(rows.map((row) => row.value)).toEqual(['0', '7', '?', '*', '1-5']);
        expect(inDialog('[data-field] [role="alert"]')).toBeNull();
        await typeRow(3, '?');
        expect(inDialog('[data-field="3"] [role="alert"]')).not.toBeNull();
        expect(applyButton()!.disabled).toBe(true);
    });
});

describe('CronField types', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it("takes no autoComplete, autoCapitalize or spellCheck, which it writes over a consumer's", () => {
        const written: Partial<Parameters<typeof CronField>[0]>[] = [
            // @ts-expect-error — the input writes its own `autoComplete`
            { autoComplete: 'on' },
            // @ts-expect-error — the input writes its own `autoCapitalize`
            { autoCapitalize: 'on' },
            // @ts-expect-error — the input writes its own `spellCheck`
            { spellCheck: true },
        ];
        expect(written).toHaveLength(3);
    });
});

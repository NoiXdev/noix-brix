import { cleanup, fireEvent, render } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { installDomShims } from '../../test/dom';
import { UntilDatePicker, type UntilDatePickerProps } from './UntilDatePicker';

installDomShims();

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
});

type Props = Partial<UntilDatePickerProps> & Record<string, unknown>;

/** Rendered with both values wired back, as a parent holding them in state would. */
function renderPicker(props: Props = {}) {
    const onValueChange = vi.fn();
    const onOpenEndChange = vi.fn();
    function Harness() {
        const [value, setValue] = useState((props.value as string | undefined) ?? '');
        const [openEnd, setOpenEnd] = useState((props.openEnd as boolean | undefined) ?? false);
        return (
            <UntilDatePicker
                {...props}
                value={value}
                openEnd={openEnd}
                onValueChange={(next) => {
                    onValueChange(next);
                    setValue(next);
                }}
                onOpenEndChange={(next) => {
                    onOpenEndChange(next);
                    setOpenEnd(next);
                }}
            />
        );
    }
    const result = render(<Harness />);
    return { ...result, onValueChange, onOpenEndChange };
}

function toggle(container: HTMLElement): HTMLButtonElement {
    return container.querySelector('[data-testid="until-open-end"]')!;
}

describe('UntilDatePicker', () => {
    it('passes locale, format and weekStart to its field', () => {
        const { container } = renderPicker({
            value: '2026-03-05',
            locale: 'en-US',
            format: 'locale',
            weekStart: 'sun',
        });

        expect(container.querySelector('input')!.value).toBe('03/05/2026');
        expect(container.querySelector('input')!.placeholder).toBe('MM/DD/YYYY');
    });

    it('shows the date field and an unpressed open-end button beside it', () => {
        const { container } = renderPicker({ value: '2022-06-30', 'data-testid': 'until' });

        expect(container.querySelector<HTMLInputElement>('input[data-testid="until"]')!.value).toBe(
            '30.06.2022',
        );
        expect(toggle(container).textContent).toBe('until today');
        expect(toggle(container).getAttribute('aria-pressed')).toBe('false');
    });

    it('turns the open end on and empties the date when the button is pressed', () => {
        const { container, onValueChange, onOpenEndChange } = renderPicker({
            value: '2022-06-30',
            'data-testid': 'until',
        });

        fireEvent.click(toggle(container));

        expect(onOpenEndChange.mock.calls).toEqual([[true]]);
        expect(onValueChange.mock.calls).toEqual([['']]);
        expect(toggle(container).getAttribute('aria-pressed')).toBe('true');
        expect(container.querySelector('input')).toBeNull();
        expect(container.querySelector('[data-testid="until-today"]')!.textContent).toBe('Today');
    });

    it('reports the switch before the emptied date', () => {
        const order: string[] = [];
        const { container } = render(
            <UntilDatePicker
                value="2022-06-30"
                openEnd={false}
                data-testid="until"
                onOpenEndChange={() => order.push('openEnd')}
                onValueChange={() => order.push('value')}
            />,
        );

        fireEvent.click(toggle(container));

        expect(order).toEqual(['openEnd', 'value']);
    });

    it('does not emit a date when the end is opened over an empty field', () => {
        const { container, onValueChange, onOpenEndChange } = renderPicker({
            value: '',
            'data-testid': 'until',
        });

        fireEvent.click(toggle(container));

        expect(onOpenEndChange.mock.calls).toEqual([[true]]);
        expect(onValueChange).not.toHaveBeenCalled();
    });

    it('brings an editable date field back, empty, when the button is pressed again', () => {
        const { container, onValueChange, onOpenEndChange } = renderPicker({
            openEnd: true,
            'data-testid': 'until',
        });

        fireEvent.click(toggle(container));

        expect(onOpenEndChange.mock.calls).toEqual([[false]]);
        const field = container.querySelector<HTMLInputElement>('input[data-testid="until"]')!;
        expect(field.value).toBe('');
        expect(field.disabled).toBe(false);

        fireEvent.change(field, { target: { value: '01.02.2023' } });
        fireEvent.blur(field);
        expect(onValueChange.mock.calls).toEqual([['2023-02-01']]);
    });

    it('keeps its own switch and date when neither is given', () => {
        const onValueChange = vi.fn();
        const { container } = render(
            <UntilDatePicker
                defaultValue="2022-06-30"
                data-testid="until"
                onValueChange={onValueChange}
            />,
        );

        fireEvent.click(toggle(container));

        expect(toggle(container).getAttribute('aria-pressed')).toBe('true');
        expect(onValueChange.mock.calls).toEqual([['']]);

        fireEvent.click(toggle(container));
        expect(container.querySelector<HTMLInputElement>('input')!.value).toBe('');
    });

    it('draws the open-end label in the primary role, not in a brand rung', () => {
        const { container } = renderPicker({ openEnd: true, 'data-testid': 'until' });

        const cls = [...container.querySelector('[data-testid="until-today"]')!.classList];
        expect(cls).toContain('text-primary');
        expect(cls.some((c) => /^(dark:)?text-brand/.test(c))).toBe(false);
    });

    it('gives the open-end button a focus ring, in the fill ink while it is pressed', () => {
        const { container } = renderPicker({ 'data-testid': 'until' });

        expect(toggle(container).classList).toContain('focus-visible:ring-2');
        expect(toggle(container).classList).toContain('focus-visible:ring-ring');

        fireEvent.click(toggle(container));
        expect(toggle(container).classList).toContain('focus-visible:ring-primary-foreground');
    });

    it('only the button switches: the rest of the row is no click target', () => {
        const { container, onOpenEndChange } = renderPicker({ 'data-testid': 'until' });

        fireEvent.click(container.querySelector('[data-slot="until-date-picker"]')!);

        expect(onOpenEndChange).not.toHaveBeenCalled();
    });

    it('takes its button text from the contract when openEndLabel is absent', () => {
        const { container } = render(
            <UiLabelsProvider labels={{ dateOpenEnd: 'ongoing' }}>
                <UntilDatePicker value="" openEnd={false} />
            </UiLabelsProvider>,
        );

        expect(container.querySelector('button[aria-pressed]')!.textContent).toBe('ongoing');
    });

    it('lets openEndLabel override the contract', () => {
        const { container } = render(
            <UiLabelsProvider labels={{ dateOpenEnd: 'ongoing' }}>
                <UntilDatePicker value="" openEnd={false} openEndLabel="running" />
            </UiLabelsProvider>,
        );

        expect(container.querySelector('button[aria-pressed]')!.textContent).toBe('running');
    });

    it('locks the button and the field when disabled', () => {
        const { container } = renderPicker({ disabled: true, 'data-testid': 'until' });

        expect(toggle(container).disabled).toBe(true);
        expect(container.querySelector('input')!.disabled).toBe(true);
    });

    it('puts className on the row and style on the date field', () => {
        const { container } = renderPicker({
            className: 'w-60',
            style: { maxWidth: '12rem' },
            'data-testid': 'until',
        });
        const row = container.querySelector<HTMLElement>('[data-slot="until-date-picker"]')!;
        const picker = container.querySelector<HTMLElement>('[data-slot="date-picker"]')!;

        expect(row.classList).toContain('w-60');
        expect(row.getAttribute('style')).toBeNull();
        expect(picker.style.maxWidth).toBe('12rem');
    });
});

describe('UntilDatePicker types', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it("takes no placeholder, which it writes over a consumer's", () => {
        const written: Partial<Parameters<typeof UntilDatePicker>[0]>[] = [
            // @ts-expect-error — the date picker inside writes its own `placeholder`
            { placeholder: 'Pick a day' },
        ];
        expect(written).toHaveLength(1);
    });
});

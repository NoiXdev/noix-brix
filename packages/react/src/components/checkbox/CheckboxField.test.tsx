import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { CheckboxField } from './CheckboxField';
import {
    CHECKBOX_FIELD_DESCRIPTION,
    CHECKBOX_FIELD_ERROR,
    CHECKBOX_FIELD_LABEL,
    CHECKBOX_FIELD_REASON,
    CHECKBOX_FIELD_ROW,
} from './checkboxClasses';
import {
    SWITCH_FIELD_DESCRIPTION,
    SWITCH_FIELD_LABEL,
    SWITCH_FIELD_REASON,
    SWITCH_FIELD_ROW,
} from '../switch/switchClasses';

installDomShims();
afterEach(cleanup);

const box = (): HTMLElement => screen.getByRole('checkbox');
const part = (root: HTMLElement, slot: string): HTMLElement =>
    root.querySelector(`[data-slot="${slot}"]`) as HTMLElement;

/** The text the ids in `aria-describedby` name, in order. */
function described(): string[] {
    return (box().getAttribute('aria-describedby') ?? '')
        .split(/\s+/)
        .filter(Boolean)
        .map((id) => document.getElementById(id)?.textContent?.trim() ?? '');
}

const REASON = 'The customer has no email address on file.';

describe('CheckboxField', () => {
    it("draws SwitchField's leading row with the box in the first column", () => {
        // The strings are restated in this family; they stay the switch row's, and the label and
        // the description are only as wide as their words.
        expect(CHECKBOX_FIELD_ROW).toBe(SWITCH_FIELD_ROW);
        expect(CHECKBOX_FIELD_LABEL).toBe(`justify-self-start ${SWITCH_FIELD_LABEL}`);
        expect(CHECKBOX_FIELD_DESCRIPTION.replace('justify-self-start ', '')).toBe(
            SWITCH_FIELD_DESCRIPTION,
        );
        expect(CHECKBOX_FIELD_DESCRIPTION).toContain('justify-self-start');
        expect(CHECKBOX_FIELD_REASON).toBe(SWITCH_FIELD_REASON);
        const { container } = render(
            <CheckboxField
                label="Notify the customer"
                description="Sends an email when the job is done."
            />,
        );
        const row = part(container, 'checkbox-field');
        expect(row.className).toBe(CHECKBOX_FIELD_ROW);
        expect(row.firstElementChild?.getAttribute('data-slot')).toBe('checkbox');
        expect(container.querySelector('label')!.className).toBe(CHECKBOX_FIELD_LABEL);
        expect(part(container, 'checkbox-field-description').className).toBe(
            CHECKBOX_FIELD_DESCRIPTION,
        );
    });

    it('names the box by its label, live, and describes it with the description', () => {
        const { rerender } = render(
            <CheckboxField
                label="Notify the customer"
                description="Sends an email when the job is done."
            />,
        );
        expect(screen.getByRole('checkbox', { name: 'Notify the customer' })).toBeTruthy();
        expect(described()).toEqual(['Sends an email when the job is done.']);
        rerender(<CheckboxField label="Notify the customer when the bike is ready" />);
        expect(
            screen.getByRole('checkbox', { name: 'Notify the customer when the bike is ready' }),
        ).toBeTruthy();
    });

    it("keeps a consumer's name and aria-describedby first", () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        render(
            <CheckboxField
                label="Notify the customer"
                aria-label="Notify"
                aria-describedby="workshop-note"
                description="Sends an email."
            />,
        );
        expect(box().getAttribute('aria-labelledby')).toBeNull();
        expect(screen.getByRole('checkbox', { name: 'Notify' })).toBeTruthy();
        expect(box().getAttribute('aria-describedby')!.split(' ')[0]).toBe('workshop-note');
        warn.mockRestore();
    });

    it('toggles from the label, the description and the row, once each', () => {
        const onValueChange = vi.fn();
        const { container } = render(
            <CheckboxField
                label="Notify the customer"
                description="Sends an email when the job is done."
                onValueChange={onValueChange}
            />,
        );
        fireEvent.click(screen.getByText('Notify the customer'));
        fireEvent.click(part(container, 'checkbox-field-description'));
        fireEvent.click(part(container, 'checkbox-field'));
        fireEvent.click(box());
        expect(onValueChange.mock.calls).toEqual([[true], [false], [true], [false]]);
    });

    describe('the room beside short words', () => {
        const rect = (left: number, top: number, width: number, height: number) =>
            ({ left, top, width, height, right: left + width, bottom: top + height }) as DOMRect;
        /** jsdom lays nothing out: a 700px row, its 20px box and a 40px label at its start. */
        const layOut = (row: Element, rtl = false) => {
            const place = (part: Element, left: number, width: number) => {
                const start = rtl ? 700 - left - width : left;
                part.getBoundingClientRect = () => rect(start, 10, width, 20);
            };
            place(row.querySelector('[role="checkbox"]')!, 0, 20);
            place(row.querySelector('label')!, 30, 40);
        };
        const press = (row: Element, clientX: number, clientY = 20) => {
            fireEvent.click(row, { clientX, clientY });
        };

        it('does nothing beside the label or below it, in either direction', () => {
            for (const rtl of [false, true]) {
                const onValueChange = vi.fn();
                const { container } = render(
                    <CheckboxField
                        label="Short"
                        description="Sends an email when the job is done."
                        onValueChange={onValueChange}
                    />,
                );
                const row = part(container, 'checkbox-field');
                layOut(row, rtl);
                const x = (left: number) => (rtl ? 700 - left : left);
                press(row, x(400));
                press(row, x(400), 38);
                press(row, x(50), 38);
                expect(onValueChange).toHaveBeenCalledTimes(0);
                // The gap between the box and the label is theirs.
                press(row, x(25));
                expect(onValueChange).toHaveBeenCalledTimes(1);
                cleanup();
            }
        });

        it('keeps the row over and under a label that stands alone', () => {
            const onValueChange = vi.fn();
            const { container } = render(
                <CheckboxField label="Short" onValueChange={onValueChange} />,
            );
            const row = part(container, 'checkbox-field');
            layOut(row);
            press(row, 50, 2);
            press(row, 5, 38);
            expect(onValueChange).toHaveBeenCalledTimes(2);
            press(row, 400, 2);
            expect(onValueChange).toHaveBeenCalledTimes(2);
        });

        it('does nothing below the label with an error under it', () => {
            const onValueChange = vi.fn();
            const { container } = render(
                <CheckboxField label="Short" error="Choose one." onValueChange={onValueChange} />,
            );
            const row = part(container, 'checkbox-field');
            layOut(row);
            press(row, 50, 38);
            expect(onValueChange).toHaveBeenCalledTimes(0);
        });
    });

    it('does nothing when disabled, and fades the label', () => {
        const onValueChange = vi.fn();
        const { container } = render(
            <CheckboxField
                label="Notify the customer"
                description="Sends an email."
                disabled
                onValueChange={onValueChange}
            />,
        );
        expect(box().hasAttribute('disabled')).toBe(true);
        fireEvent.click(part(container, 'checkbox-field-description'));
        fireEvent.click(part(container, 'checkbox-field'));
        expect(onValueChange).not.toHaveBeenCalled();
        expect(container.querySelector('label')!.className).toContain('opacity-50');
    });

    it('keeps its own value when uncontrolled, and lands the id on the box', () => {
        const { container } = render(
            <CheckboxField label="Notify the customer" id="notify" className="mt-4" />,
        );
        fireEvent.click(box());
        expect(box().getAttribute('aria-checked')).toBe('true');
        expect(box().id).toBe('notify');
        expect(container.querySelector('label')!.htmlFor).toBe('notify');
        expect(part(container, 'checkbox-field').className).toContain('mt-4');
        expect(box().className).not.toContain('mt-4');
    });

    describe('a disabled reason', () => {
        it('stays focusable and refuses every press and key', () => {
            const onValueChange = vi.fn();
            const { container } = render(
                <CheckboxField
                    label="Notify the customer"
                    description="Sends an email when the job is done."
                    disabled
                    disabledReason={REASON}
                    value
                    onValueChange={onValueChange}
                />,
            );
            const el = box();
            expect(el.hasAttribute('disabled')).toBe(false);
            expect(el.getAttribute('aria-disabled')).toBe('true');
            el.focus();
            expect(document.activeElement).toBe(el);
            fireEvent.keyDown(el, { key: ' ' });
            fireEvent.keyDown(el, { key: 'Enter' });
            fireEvent.click(el);
            fireEvent.click(screen.getByText('Notify the customer'));
            fireEvent.click(part(container, 'checkbox-field'));
            expect(onValueChange).not.toHaveBeenCalled();
            expect(el.getAttribute('aria-checked')).toBe('true');
            expect(described()).toEqual(['Sends an email when the job is done.', REASON]);
        });

        it('keeps the box mounted and focused while a reason arrives and leaves', () => {
            const { rerender } = render(<CheckboxField label="Notify the customer" value />);
            const el = box();
            el.focus();
            rerender(<CheckboxField label="Notify the customer" value disabledReason={REASON} />);
            expect(box()).toBe(el);
            expect(document.activeElement).toBe(el);
            expect(el.getAttribute('aria-disabled')).toBe('true');
            rerender(<CheckboxField label="Notify the customer" value />);
            expect(box()).toBe(el);
            expect(document.activeElement).toBe(el);
            expect(el.hasAttribute('aria-disabled')).toBe(false);
        });

        it('keeps its own value unchanged when uncontrolled', () => {
            render(<CheckboxField label="Notify the customer" disabledReason={REASON} />);
            fireEvent.click(box());
            expect(box().getAttribute('aria-checked')).toBe('false');
        });

        it('fades the label and the box by its colours, never the box or the reason', () => {
            const { container } = render(
                <CheckboxField label="Notify the customer" disabledReason={REASON} value />,
            );
            const classes = box().className.split(' ');
            expect(classes).not.toContain('opacity-50');
            expect(classes).toContain('border-muted-foreground/50');
            expect(classes).not.toContain('border-muted-foreground');
            expect(classes).toContain('data-[state=checked]:bg-primary/50');
            expect(classes).not.toContain('data-[state=checked]:bg-primary');
            expect(classes).toContain('*:opacity-50');
            expect(classes).toContain('focus-visible:ring-ring');
            expect(container.querySelector('label')!.className).toContain('opacity-50');
            expect(part(container, 'checkbox-field-reason').className).toBe(CHECKBOX_FIELD_REASON);
        });
    });

    describe('an error', () => {
        it('draws the error as an alert, describes the box with it last and marks it invalid', () => {
            const { container } = render(
                <CheckboxField
                    label="Notify the customer"
                    description="Sends an email when the job is done."
                    disabledReason={REASON}
                    error="Choose whether to notify the customer."
                />,
            );
            const error = part(container, 'checkbox-field-error');
            expect(error.getAttribute('role')).toBe('alert');
            expect(error.className).toBe(CHECKBOX_FIELD_ERROR);
            expect(box().getAttribute('aria-invalid')).toBe('true');
            expect(described()).toEqual([
                'Sends an email when the job is done.',
                REASON,
                'Choose whether to notify the customer.',
            ]);
            expect(box().className).toContain('aria-invalid:border-destructive');
        });

        it('draws nothing of it without an error, and no press on it toggles', () => {
            const onValueChange = vi.fn();
            const { container, rerender } = render(<CheckboxField label="Notify the customer" />);
            expect(part(container, 'checkbox-field-error')).toBeNull();
            expect(box().getAttribute('aria-invalid')).toBeNull();
            expect(box().className).not.toContain('aria-invalid:border-destructive');
            rerender(
                <CheckboxField
                    label="Notify the customer"
                    error="Choose whether to notify the customer."
                    onValueChange={onValueChange}
                />,
            );
            fireEvent.click(part(container, 'checkbox-field-error'));
            expect(onValueChange).not.toHaveBeenCalled();
        });
    });

    it('warns without a name, and when label and aria-label meet', () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const unnamed = render(<CheckboxField />);
        expect(error).toHaveBeenCalledTimes(1);
        unnamed.unmount();
        render(<CheckboxField label="Notify the customer" aria-label="Notify" />);
        expect(warn).toHaveBeenCalledTimes(1);
        error.mockRestore();
        warn.mockRestore();
    });
});

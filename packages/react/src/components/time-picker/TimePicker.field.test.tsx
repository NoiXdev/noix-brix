import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { createRef } from 'react';
import type { ComponentProps, ReactElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Dialog } from '../dialog';
import { FormField } from '../form-field';
import type { FormFieldProps } from '../form-field/FormField';
import { useFormFieldContext } from '../form-field/formFieldContext';
import { installDomShims } from '../../test/dom';
import { TimePicker } from './TimePicker';

installDomShims();

/**
 * Markup one tag per line, so a pin reads as a diff, and every generated id (Vue's `v-N`, React's
 * `_r_N_`, which counts across roots) renumbered in order of appearance, so the pin does not
 * depend on which cases ran first. Nothing else is touched.
 */
function stableMarkup(html: string): string {
    const ids = new Map<string, string>();
    return html
        .replace(/\bv-\d+\b|_r_[0-9a-z]+_/g, (id) => {
            if (!ids.has(id)) ids.set(id, `id${ids.size + 1}`);
            return ids.get(id)!;
        })
        .replace(/></g, '>\n<');
}

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    vi.restoreAllMocks();
});

/** A picker inside a `FormField`; the field's argument is deliberately not spread by hand. */
function inField(
    field: Omit<FormFieldProps, 'children'>,
    picker: ComponentProps<typeof TimePicker> = {},
) {
    return render(<FormField {...field}>{() => <TimePicker {...picker} />}</FormField>);
}

/** A picker inside a `FormField` with the field's `attrs` spread on it as well, as its docblock shows. */
function bound(
    field: Omit<FormFieldProps, 'children'>,
    picker: ComponentProps<typeof TimePicker> = {},
) {
    return render(
        <FormField {...field}>{(f) => <TimePicker {...f.attrs} {...picker} />}</FormField>,
    );
}
const input = () => document.querySelector<HTMLInputElement>('[data-slot="input"] input')!;
const box = () => document.querySelector<HTMLElement>('[data-slot="input"]')!;
const trigger = () => document.querySelector<HTMLButtonElement>('button[aria-expanded]')!;
const occurrences = (text: string) => document.body.textContent!.split(text).length - 1;

/** The field's own markup, one tag per line, its generated ids numbered in order. */
function markup(element: ReactElement): string {
    const view = render(element);
    const html = stableMarkup(view.container.innerHTML);
    view.unmount();
    return html;
}

describe('TimePicker inside a form field', () => {
    // Pinned from the sources before the field wiring existed: alone, the markup is unchanged.
    it('keeps its own label alone', () => {
        // bare
        expect(markup(<TimePicker />)).toMatchInlineSnapshot(`
          "<div data-slot="form-field" class="grid grid-cols-[minmax(0,1fr)] content-start gap-1.5">
          <div data-slot="input" class="border-muted-foreground dark:bg-input/30 relative flex h-9 w-full min-w-0 items-center rounded-lg border bg-transparent transition-colors focus-within:border-ring focus-within:ring-ring focus-within:ring-offset-background focus-within:ring-2 focus-within:ring-offset-2 has-[input[aria-invalid=true]]:border-destructive has-[input[aria-invalid=true]]:ring-destructive/20 dark:has-[input[aria-invalid=true]]:ring-destructive/40 has-[input[aria-invalid=true]]:ring-3">
          <input id="id1" inputmode="numeric" autocomplete="off" class="placeholder:text-muted-foreground h-full min-w-0 flex-1 bg-transparent pr-9 pl-2.5 text-base tabular-nums outline-none disabled:cursor-not-allowed md:text-sm" type="text" value="">
          <button type="button" data-slot="time-picker-trigger" aria-label="Choose a time" class="text-muted-foreground hover:text-foreground absolute inset-y-0 right-0 grid w-9 place-items-center rounded-r-lg transition-colors outline-none focus-visible:ring-ring focus-visible:ring-2 focus-visible:ring-inset disabled:pointer-events-none" id="id2" aria-haspopup="dialog" aria-expanded="false" data-state="closed">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4">
          <circle cx="12" cy="12" r="9">
          </circle>
          <path d="M12 7v5l3 2">
          </path>
          </svg>
          </button>
          </div>
          </div>"
        `);
        // labelled
        expect(
            markup(
                <TimePicker
                    label="Pick-up time"
                    hint="Between 8 and 18"
                    error="Choose a time"
                    required
                    value="09:30"
                    placeholder="hh:mm"
                    id="pickup"
                    name="pickup"
                />,
            ),
        ).toMatchInlineSnapshot(`
          "<div data-slot="form-field" class="grid grid-cols-[minmax(0,1fr)] content-start gap-1.5">
          <label for="pickup" data-slot="label" class="gap-2 text-sm leading-none font-medium group-data-[disabled=true]:opacity-50 peer-disabled:opacity-50 flex items-center select-none group-data-[disabled=true]:pointer-events-none peer-disabled:cursor-not-allowed">Pick-up time<span data-slot="form-field-required" aria-hidden="true" class="font-semibold">*</span>
          </label>
          <div data-slot="input" class="border-muted-foreground dark:bg-input/30 relative flex h-9 w-full min-w-0 items-center rounded-lg border bg-transparent transition-colors focus-within:border-ring focus-within:ring-ring focus-within:ring-offset-background focus-within:ring-2 focus-within:ring-offset-2 has-[input[aria-invalid=true]]:border-destructive has-[input[aria-invalid=true]]:ring-destructive/20 dark:has-[input[aria-invalid=true]]:ring-destructive/40 has-[input[aria-invalid=true]]:ring-3">
          <input id="pickup" inputmode="numeric" autocomplete="off" placeholder="hh:mm" required="" aria-invalid="true" aria-describedby="id1-hint id1-error" class="placeholder:text-muted-foreground h-full min-w-0 flex-1 bg-transparent pr-9 pl-2.5 text-base tabular-nums outline-none disabled:cursor-not-allowed md:text-sm" type="text" value="09:30" name="pickup">
          <button type="button" data-slot="time-picker-trigger" aria-label="Choose a time, Pick-up time" class="text-muted-foreground hover:text-foreground absolute inset-y-0 right-0 grid w-9 place-items-center rounded-r-lg transition-colors outline-none focus-visible:ring-ring focus-visible:ring-2 focus-visible:ring-inset disabled:pointer-events-none" id="id2" aria-haspopup="dialog" aria-expanded="false" data-state="closed">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4">
          <circle cx="12" cy="12" r="9">
          </circle>
          <path d="M12 7v5l3 2">
          </path>
          </svg>
          </button>
          </div>
          <p id="id1-hint" data-testid="time-picker-hint" class="text-muted-foreground text-xs">Between 8 and 18</p>
          <p id="id1-error" role="alert" class="text-destructive text-sm">Choose a time</p>
          </div>"
        `);
        // disabled
        expect(markup(<TimePicker label="Pick-up time" disabled />)).toMatchInlineSnapshot(`
          "<div data-slot="form-field" class="grid grid-cols-[minmax(0,1fr)] content-start gap-1.5">
          <label for="id1" data-slot="label" class="gap-2 text-sm leading-none font-medium group-data-[disabled=true]:opacity-50 peer-disabled:opacity-50 flex items-center select-none group-data-[disabled=true]:pointer-events-none peer-disabled:cursor-not-allowed">Pick-up time</label>
          <div data-slot="input" class="border-muted-foreground relative flex h-9 w-full min-w-0 items-center rounded-lg border transition-colors focus-within:border-ring focus-within:ring-ring focus-within:ring-offset-background focus-within:ring-2 focus-within:ring-offset-2 has-[input[aria-invalid=true]]:border-destructive has-[input[aria-invalid=true]]:ring-destructive/20 dark:has-[input[aria-invalid=true]]:ring-destructive/40 has-[input[aria-invalid=true]]:ring-3 bg-input/50 dark:bg-input/80 cursor-not-allowed opacity-50">
          <input id="id1" inputmode="numeric" autocomplete="off" disabled="" class="placeholder:text-muted-foreground h-full min-w-0 flex-1 bg-transparent pr-9 pl-2.5 text-base tabular-nums outline-none disabled:cursor-not-allowed md:text-sm" type="text" value="">
          <button type="button" data-slot="time-picker-trigger" aria-label="Choose a time, Pick-up time" disabled="" class="text-muted-foreground hover:text-foreground absolute inset-y-0 right-0 grid w-9 place-items-center rounded-r-lg transition-colors outline-none focus-visible:ring-ring focus-visible:ring-2 focus-visible:ring-inset disabled:pointer-events-none" id="id2" aria-haspopup="dialog" aria-expanded="false" data-state="closed">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4">
          <circle cx="12" cy="12" r="9">
          </circle>
          <path d="M12 7v5l3 2">
          </path>
          </svg>
          </button>
          </div>
          </div>"
        `);
    });

    it("takes the field's wiring", () => {
        inField({
            label: 'Pick-up time',
            required: true,
            hint: 'Between 8 and 18',
            error: 'Choose a time',
        });
        const label = document.querySelector('label')!;
        expect(occurrences('Pick-up time')).toBe(1);
        expect(label.getAttribute('for')).toBe(input().id);
        expect(input().getAttribute('aria-labelledby')).toBe(label.id);
        expect(input().getAttribute('aria-invalid')).toBe('true');
        expect(input().getAttribute('aria-required')).toBe('true');
        expect(input().hasAttribute('required')).toBe(false);
        expect(input().getAttribute('aria-describedby')).toBe(
            `${input().id}-hint ${input().id}-error`,
        );
        expect(box().getAttribute('aria-invalid')).toBe('true');
        expect(document.querySelectorAll('[role="alert"]')).toHaveLength(1);
        expect(document.querySelector('[data-testid="time-picker-hint"]')).toBeNull();
        expect(trigger().getAttribute('aria-label')).toBe('Choose a time, Pick-up time');
    });

    it("takes the field's disabled", () => {
        inField({ label: 'Pick-up time', disabled: true });
        expect(input().disabled).toBe(true);
        expect(trigger().disabled).toBe(true);
        expect(box().classList).toContain('opacity-50');
    });

    it('draws no Clear in a required field', async () => {
        inField({ label: 'Pick-up time', required: true }, { footer: true });
        fireEvent.click(trigger());
        await act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));
        const words = [...document.querySelectorAll('[data-slot="popover-panel"] button')].map(
            (button) => button.textContent!.trim(),
        );
        expect(words).toContain('Done');
        expect(words).not.toContain('Clear');
    });

    it('ignores its own label inside a field and warns once', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const view = inField(
            { label: 'Pick-up time' },
            { label: 'Own label', hint: 'Own hint', error: 'Own error', required: true },
        );
        expect(occurrences('Own')).toBe(0);
        expect(input().getAttribute('aria-invalid')).toBeNull();
        expect(input().hasAttribute('required')).toBe(false);
        expect(trigger().getAttribute('aria-label')).toBe('Choose a time, Pick-up time');
        view.rerender(
            <FormField label="Pick-up time">
                {() => <TimePicker label="Another label" hint="Another hint" />}
            </FormField>,
        );
        expect(occurrences('Another')).toBe(0);
        expect(warn).toHaveBeenCalledTimes(1);
        expect(String(warn.mock.calls[0]![0])).toMatch(/TimePicker/);
    });

    it('hands no wiring to its descendants', () => {
        const seen: unknown[] = [];
        function Probe() {
            seen.push(useFormFieldContext());
            return <span>probe</span>;
        }
        inField({ label: 'Pick-up time' }, { clockIcon: <Probe /> });
        expect(seen.length).toBeGreaterThan(0);
        expect(seen.every((value) => value === null)).toBe(true);
    });

    it("keeps the field's id over its own", () => {
        inField({ label: 'Pick-up time', id: 'pickup' }, { id: 'own' });
        expect(input().id).toBe('pickup');
        expect(document.querySelector('label')!.getAttribute('for')).toBe('pickup');
    });

    it("keeps a consumer's ref inside a field", () => {
        const object = createRef<HTMLInputElement>();
        const cleanupRef = vi.fn();
        const callback = vi.fn((node: HTMLInputElement | null) => (node ? cleanupRef : undefined));
        const view = render(
            <FormField label="Pick-up time">
                {() => (
                    <>
                        <TimePicker ref={object} />
                        <TimePicker ref={callback} />
                    </>
                )}
            </FormField>,
        );
        expect(object.current).toBeInstanceOf(HTMLInputElement);
        expect(callback).toHaveBeenCalledWith(expect.any(HTMLInputElement));
        view.unmount();
        expect(cleanupRef).toHaveBeenCalledTimes(1);
    });

    it('closes one layer per Escape inside a dialog', async () => {
        const onOpenChange = vi.fn();
        render(
            <Dialog open onOpenChange={onOpenChange} title="Pick-up">
                <FormField label="Pick-up time">
                    {() => <TimePicker defaultValue="09:30" />}
                </FormField>
            </Dialog>,
        );
        await act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));
        fireEvent.click(trigger());
        await act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));
        const panel = () => document.querySelector('[data-slot="popover-panel"]');
        expect(panel()).not.toBeNull();
        fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
        await act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));
        expect(panel()).toBeNull();
        expect(onOpenChange).not.toHaveBeenCalled();
        expect(document.activeElement).toBe(trigger());
        fireEvent.keyDown(trigger(), { key: 'Escape' });
        await act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));
        expect(onOpenChange).toHaveBeenCalledWith(false);
    });

    it("wires once when the field's attrs are bound as well", () => {
        bound({
            label: 'Pick-up time',
            required: true,
            hint: 'Between 8 and 18',
            error: 'Choose a time',
            disabled: true,
        });
        const label = document.querySelector('label')!;
        const id = input().id;
        expect(document.querySelectorAll(`[id="${id}"]`)).toHaveLength(1);
        expect(label.getAttribute('for')).toBe(id);
        expect(input().getAttribute('aria-describedby')).toBe(`${id}-hint ${id}-error`);
        expect(input().getAttribute('aria-labelledby')).toBe(label.id);
        expect(input().getAttribute('aria-invalid')).toBe('true');
        expect(input().getAttribute('aria-required')).toBe('true');
        expect(input().disabled).toBe(true);
        expect(trigger().getAttribute('aria-label')).toBe('Choose a time, Pick-up time');
    });

    it("lets a consumer's aria-label name the input over the field's label", () => {
        inField({ label: 'Pick-up time' }, { 'aria-label': 'Collection' });
        expect(input().getAttribute('aria-label')).toBe('Collection');
        expect(input().getAttribute('aria-labelledby')).toBeNull();
    });
});

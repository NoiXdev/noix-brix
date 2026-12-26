import { cleanup, render } from '@testing-library/react';
import { createRef } from 'react';
import type { ComponentProps, ReactElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FormField } from '../form-field';
import type { FormFieldProps } from '../form-field/FormField';
import { installDomShims } from '../../test/dom';
import { PinField } from './PinField';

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
    picker: ComponentProps<typeof PinField> = {},
) {
    return render(<FormField {...field}>{() => <PinField {...picker} />}</FormField>);
}

/** A picker inside a `FormField` with the field's `attrs` spread on it as well, as its docblock shows. */
function bound(
    field: Omit<FormFieldProps, 'children'>,
    picker: ComponentProps<typeof PinField> = {},
) {
    return render(<FormField {...field}>{(f) => <PinField {...f.attrs} {...picker} />}</FormField>);
}
const occurrences = (text: string) => document.body.textContent!.split(text).length - 1;

/** The field's own markup, one tag per line, its generated ids numbered in order. */
function markup(element: ReactElement): string {
    const view = render(element);
    const html = stableMarkup(view.container.innerHTML);
    view.unmount();
    return html;
}

describe('PinField inside a form field', () => {
    // Pinned from the sources before the field wiring existed: alone, the markup is unchanged.
    it('keeps its own label alone', () => {
        // bare
        expect(markup(<PinField />)).toMatchInlineSnapshot(`
          "<div data-slot="form-field" class="grid grid-cols-[minmax(0,1fr)] content-start gap-1.5">
          <div role="group" aria-label="Security code" class="flex gap-2">
          <input data-slot="input" inputmode="numeric" autocomplete="off" maxlength="1" tabindex="0" aria-label="Digit 1 of 6" class="h-[46px] w-10 rounded-lg border text-center text-lg font-semibold tabular-nums transition-colors border-muted-foreground text-foreground dark:bg-input/30 bg-transparent outline-none focus-visible:border-ring focus-visible:ring-ring focus-visible:ring-offset-background focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50" type="password" value="">
          <input data-slot="input" inputmode="numeric" autocomplete="off" maxlength="1" tabindex="-1" aria-label="Digit 2 of 6" class="h-[46px] w-10 rounded-lg border text-center text-lg font-semibold tabular-nums transition-colors border-muted-foreground text-foreground dark:bg-input/30 bg-transparent outline-none focus-visible:border-ring focus-visible:ring-ring focus-visible:ring-offset-background focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50" type="password" value="">
          <input data-slot="input" inputmode="numeric" autocomplete="off" maxlength="1" tabindex="-1" aria-label="Digit 3 of 6" class="h-[46px] w-10 rounded-lg border text-center text-lg font-semibold tabular-nums transition-colors border-muted-foreground text-foreground dark:bg-input/30 bg-transparent outline-none focus-visible:border-ring focus-visible:ring-ring focus-visible:ring-offset-background focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50" type="password" value="">
          <input data-slot="input" inputmode="numeric" autocomplete="off" maxlength="1" tabindex="-1" aria-label="Digit 4 of 6" class="h-[46px] w-10 rounded-lg border text-center text-lg font-semibold tabular-nums transition-colors border-muted-foreground text-foreground dark:bg-input/30 bg-transparent outline-none focus-visible:border-ring focus-visible:ring-ring focus-visible:ring-offset-background focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50" type="password" value="">
          <input data-slot="input" inputmode="numeric" autocomplete="off" maxlength="1" tabindex="-1" aria-label="Digit 5 of 6" class="h-[46px] w-10 rounded-lg border text-center text-lg font-semibold tabular-nums transition-colors border-muted-foreground text-foreground dark:bg-input/30 bg-transparent outline-none focus-visible:border-ring focus-visible:ring-ring focus-visible:ring-offset-background focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50" type="password" value="">
          <input data-slot="input" inputmode="numeric" autocomplete="off" maxlength="1" tabindex="-1" aria-label="Digit 6 of 6" class="h-[46px] w-10 rounded-lg border text-center text-lg font-semibold tabular-nums transition-colors border-muted-foreground text-foreground dark:bg-input/30 bg-transparent outline-none focus-visible:border-ring focus-visible:ring-ring focus-visible:ring-offset-background focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50" type="password" value="">
          </div>
          </div>"
        `);
        // labelled
        expect(markup(<PinField label="Workshop PIN" length={4} value="12" id="pin" />))
            .toMatchInlineSnapshot(`
          "<div data-slot="form-field" class="grid grid-cols-[minmax(0,1fr)] content-start gap-1.5">
          <label id="id1" data-slot="label" class="gap-2 text-sm leading-none font-medium group-data-[disabled=true]:opacity-50 peer-disabled:opacity-50 flex items-center select-none group-data-[disabled=true]:pointer-events-none peer-disabled:cursor-not-allowed">Workshop PIN</label>
          <div id="pin" role="group" aria-labelledby="id1" class="flex gap-2">
          <input data-slot="input" inputmode="numeric" autocomplete="off" maxlength="1" tabindex="-1" aria-label="Digit 1 of 4" class="h-[46px] w-10 rounded-lg border text-center text-lg font-semibold tabular-nums transition-colors border-muted-foreground text-foreground dark:bg-input/30 bg-transparent outline-none focus-visible:border-ring focus-visible:ring-ring focus-visible:ring-offset-background focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50" type="password" value="1">
          <input data-slot="input" inputmode="numeric" autocomplete="off" maxlength="1" tabindex="-1" aria-label="Digit 2 of 4" class="h-[46px] w-10 rounded-lg border text-center text-lg font-semibold tabular-nums transition-colors border-muted-foreground text-foreground dark:bg-input/30 bg-transparent outline-none focus-visible:border-ring focus-visible:ring-ring focus-visible:ring-offset-background focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50" type="password" value="2">
          <input data-slot="input" inputmode="numeric" autocomplete="off" maxlength="1" tabindex="0" aria-label="Digit 3 of 4" class="h-[46px] w-10 rounded-lg border text-center text-lg font-semibold tabular-nums transition-colors border-muted-foreground text-foreground dark:bg-input/30 bg-transparent outline-none focus-visible:border-ring focus-visible:ring-ring focus-visible:ring-offset-background focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50" type="password" value="">
          <input data-slot="input" inputmode="numeric" autocomplete="off" maxlength="1" tabindex="-1" aria-label="Digit 4 of 4" class="h-[46px] w-10 rounded-lg border text-center text-lg font-semibold tabular-nums transition-colors border-muted-foreground text-foreground dark:bg-input/30 bg-transparent outline-none focus-visible:border-ring focus-visible:ring-ring focus-visible:ring-offset-background focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50" type="password" value="">
          </div>
          </div>"
        `);
        // single and disabled
        expect(markup(<PinField label="Workshop PIN" variant="single" disabled />))
            .toMatchInlineSnapshot(`
          "<div data-slot="form-field" class="grid grid-cols-[minmax(0,1fr)] content-start gap-1.5">
          <label id="id1" for="id2" data-slot="label" class="gap-2 text-sm leading-none font-medium group-data-[disabled=true]:opacity-50 peer-disabled:opacity-50 flex items-center select-none group-data-[disabled=true]:pointer-events-none peer-disabled:cursor-not-allowed">Workshop PIN</label>
          <div class="relative flex w-fit gap-2">
          <input id="id2" inputmode="numeric" maxlength="6" autocomplete="off" spellcheck="false" disabled="" class="peer absolute inset-0 size-full cursor-text text-base opacity-0 caret-transparent outline-none disabled:cursor-not-allowed" type="password" value="">
          <span data-pin-box="true" data-slot="input" aria-hidden="true" class="h-[46px] w-10 rounded-lg border text-center text-lg font-semibold tabular-nums transition-colors border-muted-foreground text-foreground dark:bg-input/30 bg-transparent grid place-items-center peer-focus-visible:border-ring peer-focus-visible:ring-ring peer-focus-visible:ring-offset-background peer-focus-visible:ring-2 peer-focus-visible:ring-offset-2 opacity-50">
          </span>
          <span data-pin-box="true" data-slot="input" aria-hidden="true" class="h-[46px] w-10 rounded-lg border text-center text-lg font-semibold tabular-nums transition-colors border-muted-foreground text-foreground dark:bg-input/30 bg-transparent grid place-items-center opacity-50">
          </span>
          <span data-pin-box="true" data-slot="input" aria-hidden="true" class="h-[46px] w-10 rounded-lg border text-center text-lg font-semibold tabular-nums transition-colors border-muted-foreground text-foreground dark:bg-input/30 bg-transparent grid place-items-center opacity-50">
          </span>
          <span data-pin-box="true" data-slot="input" aria-hidden="true" class="h-[46px] w-10 rounded-lg border text-center text-lg font-semibold tabular-nums transition-colors border-muted-foreground text-foreground dark:bg-input/30 bg-transparent grid place-items-center opacity-50">
          </span>
          <span data-pin-box="true" data-slot="input" aria-hidden="true" class="h-[46px] w-10 rounded-lg border text-center text-lg font-semibold tabular-nums transition-colors border-muted-foreground text-foreground dark:bg-input/30 bg-transparent grid place-items-center opacity-50">
          </span>
          <span data-pin-box="true" data-slot="input" aria-hidden="true" class="h-[46px] w-10 rounded-lg border text-center text-lg font-semibold tabular-nums transition-colors border-muted-foreground text-foreground dark:bg-input/30 bg-transparent grid place-items-center opacity-50">
          </span>
          </div>
          </div>"
        `);
    });

    it("takes the field's wiring on the single input", () => {
        inField(
            { label: 'Workshop PIN', required: true, hint: 'Four digits', error: 'Enter the PIN' },
            { variant: 'single', length: 4 },
        );
        const label = document.querySelector('label')!;
        const input = document.querySelector<HTMLInputElement>('input')!;
        expect(occurrences('Workshop PIN')).toBe(1);
        expect(label.getAttribute('for')).toBe(input.id);
        expect(input.getAttribute('aria-labelledby')).toBe(label.id);
        expect(input.getAttribute('aria-label')).toBeNull();
        expect(input.getAttribute('aria-invalid')).toBe('true');
        expect(input.getAttribute('aria-required')).toBe('true');
        expect(input.getAttribute('aria-describedby')).toBe(`${input.id}-hint ${input.id}-error`);
        const boxes = [...document.querySelectorAll('[data-pin-box]')];
        expect(boxes.every((box) => box.getAttribute('aria-invalid') === 'true')).toBe(true);
        expect(document.querySelectorAll('[role="alert"]')).toHaveLength(1);
    });

    it("takes the field's wiring on the first box", () => {
        inField(
            { label: 'Workshop PIN', required: true, hint: 'Four digits', error: 'Enter the PIN' },
            { length: 4 },
        );
        const label = document.querySelector('label')!;
        const group = document.querySelector('[role="group"]')!;
        const boxes = [...document.querySelectorAll<HTMLInputElement>('input')];
        expect(occurrences('Workshop PIN')).toBe(1);
        expect(group.getAttribute('aria-labelledby')).toBe(label.id);
        expect(group.getAttribute('aria-label')).toBeNull();
        expect(label.getAttribute('for')).toBe(boxes[0]!.id);
        expect(boxes[0]!.getAttribute('aria-label')).toBe('Digit 1 of 4');
        expect(boxes[0]!.getAttribute('aria-required')).toBe('true');
        expect(boxes[0]!.getAttribute('aria-describedby')).toBe(
            `${boxes[0]!.id}-hint ${boxes[0]!.id}-error`,
        );
        expect(boxes.every((box) => box.getAttribute('aria-invalid') === 'true')).toBe(true);
        expect(boxes[1]!.hasAttribute('id')).toBe(false);
        expect(boxes[1]!.getAttribute('aria-label')).toBe('Digit 2 of 4');
    });

    it("takes the field's disabled", () => {
        inField({ label: 'Workshop PIN', disabled: true }, { length: 4 });
        const boxes = [...document.querySelectorAll<HTMLInputElement>('input')];
        expect(boxes.every((box) => box.disabled)).toBe(true);
    });

    it('ignores its own label inside a field and warns once', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const view = inField({ label: 'Workshop PIN' }, { label: 'Own label' });
        expect(occurrences('Own')).toBe(0);
        view.rerender(
            <FormField label="Workshop PIN">{() => <PinField label="Another label" />}</FormField>,
        );
        expect(occurrences('Another')).toBe(0);
        expect(warn).toHaveBeenCalledTimes(1);
        expect(String(warn.mock.calls[0]![0])).toMatch(/PinField/);
    });

    it("keeps the field's id over its own", () => {
        inField({ label: 'Workshop PIN', id: 'pin' }, { id: 'own', variant: 'single' });
        expect(document.querySelector('input')!.id).toBe('pin');
        expect(document.querySelector('label')!.getAttribute('for')).toBe('pin');
    });

    it("keeps a consumer's ref inside a field", () => {
        const object = createRef<HTMLDivElement>();
        const cleanupRef = vi.fn();
        const callback = vi.fn((node: HTMLDivElement | null) => (node ? cleanupRef : undefined));
        const view = render(
            <FormField label="Workshop PIN">
                {() => (
                    <>
                        <PinField ref={object} />
                        <PinField ref={callback} />
                    </>
                )}
            </FormField>,
        );
        expect(object.current).toBeInstanceOf(HTMLDivElement);
        expect(callback).toHaveBeenCalledWith(expect.any(HTMLDivElement));
        view.unmount();
        expect(cleanupRef).toHaveBeenCalledTimes(1);
    });

    it("wires the first box once when the field's attrs are bound as well", () => {
        bound(
            { label: 'Workshop PIN', required: true, hint: 'Four digits', error: 'Enter the PIN' },
            { length: 4 },
        );
        const label = document.querySelector('label')!;
        const group = document.querySelector('[role="group"]')!;
        const boxes = [...document.querySelectorAll<HTMLInputElement>('input')];
        const id = label.getAttribute('for')!;
        expect(document.querySelectorAll(`[id="${id}"]`)).toHaveLength(1);
        expect(document.getElementById(id)).toBe(boxes[0]);
        expect(boxes[0]!.getAttribute('aria-describedby')).toBe(`${id}-hint ${id}-error`);
        expect(group.hasAttribute('id')).toBe(false);
        expect(group.hasAttribute('aria-invalid')).toBe(false);
        expect(group.hasAttribute('aria-required')).toBe(false);
        expect(group.hasAttribute('aria-describedby')).toBe(false);
        expect(group.getAttribute('aria-labelledby')).toBe(label.id);
    });

    it("wires the single input once when the field's attrs are bound as well", () => {
        bound(
            { label: 'Workshop PIN', required: true, hint: 'Four digits', error: 'Enter the PIN' },
            { variant: 'single', length: 4 },
        );
        const label = document.querySelector('label')!;
        const input = document.querySelector<HTMLInputElement>('input')!;
        const id = label.getAttribute('for')!;
        expect(document.querySelectorAll(`[id="${id}"]`)).toHaveLength(1);
        expect(input.id).toBe(id);
        expect(input.getAttribute('aria-describedby')).toBe(`${id}-hint ${id}-error`);
        expect(input.getAttribute('aria-labelledby')).toBe(label.id);
        expect(input.getAttribute('aria-label')).toBeNull();
    });

    it('keeps its own name on the single input in a field without a label', () => {
        inField({ error: 'Enter the PIN' }, { variant: 'single' });
        const input = document.querySelector<HTMLInputElement>('input')!;
        expect(input.getAttribute('aria-label')).toBe('Security code');
        expect(input.getAttribute('aria-labelledby')).toBeNull();
    });

    it("lets a consumer's aria-label name the single input over the field's label", () => {
        inField({ label: 'Workshop PIN' }, { variant: 'single', 'aria-label': 'Door code' });
        const input = document.querySelector<HTMLInputElement>('input')!;
        expect(input.getAttribute('aria-label')).toBe('Door code');
        expect(input.getAttribute('aria-labelledby')).toBeNull();
    });

    it("names and describes the read-only group by the field's label and hint", () => {
        inField({ label: 'Workshop PIN', hint: 'Four digits' }, { interactive: false });
        const label = document.querySelector('label')!;
        const group = document.querySelector('[role="group"]')!;
        expect(group.getAttribute('aria-labelledby')).toBe(label.id);
        expect(group.getAttribute('aria-describedby')).toBe(`${label.getAttribute('for')}-hint`);
    });
});

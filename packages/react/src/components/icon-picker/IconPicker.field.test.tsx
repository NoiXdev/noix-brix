import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { createRef } from 'react';
import type { ComponentProps, ReactElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Dialog } from '../dialog';
import { FormField } from '../form-field';
import type { FormFieldProps } from '../form-field/FormField';
import { useFormFieldContext } from '../form-field/formFieldContext';
import { installDomShims } from '../../test/dom';
import { IconPicker } from './IconPicker';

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
    picker: ComponentProps<typeof IconPicker> = {},
) {
    return render(<FormField {...field}>{() => <IconPicker {...picker} />}</FormField>);
}

/** A picker inside a `FormField` with the field's `attrs` spread on it as well, as its docblock shows. */
function bound(
    field: Omit<FormFieldProps, 'children'>,
    picker: ComponentProps<typeof IconPicker> = {},
) {
    return render(
        <FormField {...field}>{(f) => <IconPicker {...f.attrs} {...picker} />}</FormField>,
    );
}
const box = () => document.querySelector<HTMLElement>('[data-slot="input"]')!;
const trigger = () => document.querySelector<HTMLButtonElement>('button[aria-expanded]')!;
const occurrences = (text: string) => document.body.textContent!.split(text).length - 1;
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

/** The field's own markup, one tag per line, its generated ids numbered in order. */
function markup(element: ReactElement): string {
    const view = render(element);
    const html = stableMarkup(view.container.innerHTML);
    view.unmount();
    return html;
}

describe('IconPicker inside a form field', () => {
    // Pinned from the sources before the field wiring existed: alone, the markup is unchanged.
    it('keeps its own label alone', () => {
        // bare
        expect(markup(<IconPicker />)).toMatchInlineSnapshot(`
          "<div data-slot="form-field" class="grid grid-cols-[minmax(0,1fr)] content-start gap-1.5">
          <div data-slot="input" class="border-muted-foreground dark:bg-input/30 relative flex h-9 w-full min-w-0 items-center rounded-lg border bg-transparent transition-colors focus-within:border-ring focus-within:ring-ring focus-within:ring-offset-background focus-within:ring-2 focus-within:ring-offset-2 has-[button[aria-invalid=true]]:border-destructive has-[button[aria-invalid=true]]:ring-destructive/20 dark:has-[button[aria-invalid=true]]:ring-destructive/40 has-[button[aria-invalid=true]]:ring-3">
          <button id="id1" type="button" aria-label="Choose a symbol" aria-describedby="id1-value" class="flex h-full w-full min-w-0 items-center gap-2 rounded-lg bg-transparent px-2.5 text-left text-base outline-none disabled:pointer-events-none md:text-sm" aria-haspopup="dialog" aria-expanded="false" data-state="closed">
          <span id="id1-value" class="flex-1 truncate text-muted-foreground">No symbol</span>
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4 text-muted-foreground">
          <path d="m6 9 6 6 6-6">
          </path>
          </svg>
          </button>
          </div>
          </div>"
        `);
        // labelled
        expect(
            markup(
                <IconPicker
                    label="Mechanic symbol"
                    hint="Shown on the board"
                    error="Choose a symbol"
                    required
                    value="🧑‍🔧"
                    id="symbol"
                    name="symbol"
                />,
            ),
        ).toMatchInlineSnapshot(`
          "<div data-slot="form-field" class="grid grid-cols-[minmax(0,1fr)] content-start gap-1.5">
          <label for="symbol" data-slot="label" class="gap-2 text-sm leading-none font-medium group-data-[disabled=true]:opacity-50 peer-disabled:opacity-50 flex items-center select-none group-data-[disabled=true]:pointer-events-none peer-disabled:cursor-not-allowed">Mechanic symbol<span data-slot="form-field-required" aria-hidden="true" class="font-semibold">*</span>
          </label>
          <div data-slot="input" class="border-muted-foreground dark:bg-input/30 relative flex h-9 w-full min-w-0 items-center rounded-lg border bg-transparent transition-colors focus-within:border-ring focus-within:ring-ring focus-within:ring-offset-background focus-within:ring-2 focus-within:ring-offset-2 has-[button[aria-invalid=true]]:border-destructive has-[button[aria-invalid=true]]:ring-destructive/20 dark:has-[button[aria-invalid=true]]:ring-destructive/40 has-[button[aria-invalid=true]]:ring-3">
          <button name="symbol" id="symbol" type="button" aria-label="Choose a symbol, Mechanic symbol" aria-required="true" aria-describedby="id1-value id1-hint id1-error" aria-invalid="true" class="flex h-full w-full min-w-0 items-center gap-2 rounded-lg bg-transparent px-2.5 text-left text-base outline-none disabled:pointer-events-none md:text-sm" aria-haspopup="dialog" aria-expanded="false" data-state="closed">
          <span id="id1-value" class="flex-1 truncate text-lg leading-none">🧑‍🔧</span>
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4 text-muted-foreground">
          <path d="m6 9 6 6 6-6">
          </path>
          </svg>
          </button>
          </div>
          <p id="id1-hint" data-testid="icon-picker-hint" class="text-muted-foreground text-xs">Shown on the board</p>
          <p id="id1-error" role="alert" class="text-destructive text-sm">Choose a symbol</p>
          </div>"
        `);
        // disabled
        expect(markup(<IconPicker label="Mechanic symbol" disabled />)).toMatchInlineSnapshot(`
          "<div data-slot="form-field" class="grid grid-cols-[minmax(0,1fr)] content-start gap-1.5">
          <label for="id1" data-slot="label" class="gap-2 text-sm leading-none font-medium group-data-[disabled=true]:opacity-50 peer-disabled:opacity-50 flex items-center select-none group-data-[disabled=true]:pointer-events-none peer-disabled:cursor-not-allowed">Mechanic symbol</label>
          <div data-slot="input" class="border-muted-foreground relative flex h-9 w-full min-w-0 items-center rounded-lg border transition-colors focus-within:border-ring focus-within:ring-ring focus-within:ring-offset-background focus-within:ring-2 focus-within:ring-offset-2 has-[button[aria-invalid=true]]:border-destructive has-[button[aria-invalid=true]]:ring-destructive/20 dark:has-[button[aria-invalid=true]]:ring-destructive/40 has-[button[aria-invalid=true]]:ring-3 bg-input/50 dark:bg-input/80 cursor-not-allowed opacity-50">
          <button id="id1" type="button" aria-label="Choose a symbol, Mechanic symbol" aria-describedby="id1-value" class="flex h-full w-full min-w-0 items-center gap-2 rounded-lg bg-transparent px-2.5 text-left text-base outline-none disabled:pointer-events-none md:text-sm" disabled="" aria-haspopup="dialog" aria-expanded="false" data-state="closed">
          <span id="id1-value" class="flex-1 truncate text-muted-foreground">No symbol</span>
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4 text-muted-foreground">
          <path d="m6 9 6 6 6-6">
          </path>
          </svg>
          </button>
          </div>
          </div>"
        `);
    });

    it("takes the field's wiring", () => {
        inField({
            label: 'Mechanic symbol',
            required: true,
            hint: 'Shown on the board',
            error: 'Choose a symbol',
        });
        const label = document.querySelector('label')!;
        expect(occurrences('Mechanic symbol')).toBe(1);
        expect(label.getAttribute('for')).toBe(trigger().id);
        expect(trigger().getAttribute('aria-label')).toBe('Choose a symbol, Mechanic symbol');
        expect(trigger().getAttribute('aria-labelledby')).toBeNull();
        expect(trigger().getAttribute('aria-invalid')).toBe('true');
        expect(trigger().getAttribute('aria-required')).toBe('true');
        expect(trigger().getAttribute('aria-describedby')).toContain(
            `${trigger().id}-hint ${trigger().id}-error`,
        );
        expect(box().getAttribute('aria-invalid')).toBe('true');
        expect(document.querySelectorAll('[role="alert"]')).toHaveLength(1);
        expect(document.querySelector('[data-testid="icon-picker-hint"]')).toBeNull();
    });

    it("takes the field's disabled", async () => {
        inField({ label: 'Mechanic symbol', disabled: true });
        expect(box().classList).toContain('opacity-50');
        fireEvent.click(trigger());
        await settle();
        expect(document.querySelector('[data-slot="popover-panel"]')).toBeNull();
    });

    it('ignores its own label inside a field and warns once', () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const view = inField(
            { label: 'Mechanic symbol' },
            { label: 'Own label', hint: 'Own hint', error: 'Own error', required: true },
        );
        expect(occurrences('Own')).toBe(0);
        expect(trigger().getAttribute('aria-invalid')).toBeNull();
        expect(trigger().getAttribute('aria-required')).toBeNull();
        expect(trigger().getAttribute('aria-label')).toBe('Choose a symbol, Mechanic symbol');
        view.rerender(
            <FormField label="Mechanic symbol">
                {() => <IconPicker label="Another label" hint="Another hint" />}
            </FormField>,
        );
        expect(occurrences('Another')).toBe(0);
        expect(warn).toHaveBeenCalledTimes(1);
        expect(String(warn.mock.calls[0]![0])).toMatch(/IconPicker/);
    });

    it('hands no wiring to its descendants', () => {
        const seen: unknown[] = [];
        function Probe() {
            seen.push(useFormFieldContext());
            return <span>probe</span>;
        }
        inField({ label: 'Mechanic symbol' }, { chevronIcon: <Probe /> });
        expect(seen.length).toBeGreaterThan(0);
        expect(seen.every((value) => value === null)).toBe(true);
    });

    it("keeps the field's id over its own", () => {
        inField({ label: 'Mechanic symbol', id: 'field' }, { id: 'own' });
        expect(trigger().id).toBe('field');
        expect(document.querySelector('label')!.getAttribute('for')).toBe('field');
    });

    it("keeps a consumer's ref inside a field", () => {
        const object = createRef<HTMLButtonElement>();
        const cleanupRef = vi.fn();
        const callback = vi.fn((node: HTMLButtonElement | null) => (node ? cleanupRef : undefined));
        const view = render(
            <FormField label="Mechanic symbol">
                {() => (
                    <>
                        <IconPicker ref={object} />
                        <IconPicker ref={callback} />
                    </>
                )}
            </FormField>,
        );
        expect(object.current).toBeInstanceOf(HTMLButtonElement);
        expect(callback).toHaveBeenCalledWith(expect.any(HTMLButtonElement));
        view.unmount();
        expect(cleanupRef).toHaveBeenCalledTimes(1);
    });

    it('closes one layer per Escape inside a dialog', async () => {
        const onOpenChange = vi.fn();
        render(
            <Dialog open onOpenChange={onOpenChange} title="Job card">
                <FormField label="Mechanic symbol">
                    {() => <IconPicker defaultValue={'🧑‍🔧'} />}
                </FormField>
            </Dialog>,
        );
        await settle();
        fireEvent.click(trigger());
        await settle();
        const panel = () => document.querySelector('[data-slot="popover-panel"]');
        expect(panel()).not.toBeNull();
        fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
        await settle();
        expect(panel()).toBeNull();
        expect(onOpenChange).not.toHaveBeenCalled();
        expect(document.activeElement).toBe(trigger());
        fireEvent.keyDown(trigger(), { key: 'Escape' });
        await settle();
        expect(onOpenChange).toHaveBeenCalledWith(false);
    });

    it("wires once when the field's attrs are bound as well", () => {
        bound({
            label: 'Mechanic symbol',
            required: true,
            hint: 'Shown on the board',
            error: 'Choose a symbol',
        });
        const label = document.querySelector('label')!;
        const id = trigger().id;
        const tokens = trigger().getAttribute('aria-describedby')!.split(' ');
        expect(document.querySelectorAll(`[id="${id}"]`)).toHaveLength(1);
        expect(label.getAttribute('for')).toBe(id);
        expect(new Set(tokens).size).toBe(tokens.length);
        expect(tokens.slice(-2)).toEqual([`${id}-hint`, `${id}-error`]);
        expect(trigger().getAttribute('aria-labelledby')).toBeNull();
        expect(trigger().getAttribute('aria-label')).toBe('Choose a symbol, Mechanic symbol');
        expect(trigger().getAttribute('aria-invalid')).toBe('true');
        expect(trigger().getAttribute('aria-required')).toBe('true');
    });
});

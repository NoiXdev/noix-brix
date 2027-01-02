import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import Dialog from '../dialog/Dialog.vue';
import { FormField } from '../form-field';
import { injectFormField } from '../form-field/formFieldContext';
import ColourPicker from './ColourPicker.vue';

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
    document.body.innerHTML = '';
    vi.restoreAllMocks();
});

/** A picker inside a `FormField`; the field's slot props are deliberately not bound by hand. */
function mountInField(
    field: Record<string, unknown>,
    picker: Record<string, unknown> = {},
    slots: Record<string, () => unknown> = {},
) {
    const fieldProps = ref(field);
    const pickerProps = ref(picker);
    const wrapper = mount(
        defineComponent({
            setup: () => () =>
                h(FormField, fieldProps.value, {
                    default: () => h(ColourPicker, pickerProps.value, slots),
                }),
        }),
        { attachTo: document.body },
    );
    return { wrapper, fieldProps, pickerProps };
}

/** A picker inside a `FormField` with the field's `attrs` bound on it as well, as its docblock shows. */
function mountBound(field: Record<string, unknown>, picker: Record<string, unknown> = {}) {
    return mount(
        defineComponent({
            setup: () => () =>
                h(FormField, field, {
                    default: ({ attrs }: { attrs: Record<string, unknown> }) =>
                        h(ColourPicker, { ...attrs, ...picker }),
                }),
        }),
        { attachTo: document.body },
    );
}

const box = () => document.querySelector<HTMLElement>('[data-slot="input"]')!;
const trigger = () => document.querySelector<HTMLButtonElement>('button[aria-expanded]')!;
const occurrences = (text: string) => document.body.textContent!.split(text).length - 1;

/** The field's own markup, one tag per line, its generated ids numbered in order. */
function markup(props: Record<string, unknown>, attrs: Record<string, unknown> = {}): string {
    const wrapper = mount(ColourPicker, { props, attrs, attachTo: document.body });
    const html = stableMarkup(wrapper.element.outerHTML);
    wrapper.unmount();
    return html;
}

describe('ColourPicker inside a form field', () => {
    // Pinned from the sources before the field wiring existed: alone, the markup is unchanged.
    it('keeps its own label alone', () => {
        // bare
        expect(markup({}, {})).toMatchInlineSnapshot(`
          "<div data-slot="form-field" class="grid grid-cols-[minmax(0,1fr)] content-start gap-1.5">
          <!--v-if-->
          <!-- The field box is the \`input\` slot: it is what a page's density settings size. -->
          <div data-slot="input" class="border-muted-foreground dark:bg-input/30 relative flex h-9 w-full min-w-0 items-center rounded-lg border bg-transparent transition-colors focus-within:border-ring focus-within:ring-ring focus-within:ring-offset-background focus-within:ring-2 focus-within:ring-offset-2 has-[button[aria-invalid=true]]:border-destructive has-[button[aria-invalid=true]]:ring-destructive/20 dark:has-[button[aria-invalid=true]]:ring-destructive/40 has-[button[aria-invalid=true]]:ring-3">
          <button id="id1" type="button" aria-haspopup="dialog" aria-expanded="false" data-state="closed" aria-label="Choose a colour" aria-describedby="id2-value" class="flex h-full w-full min-w-0 items-center gap-2 rounded-lg bg-transparent px-2.5 text-left text-base outline-none disabled:pointer-events-none md:text-sm">
          <span data-testid="colour-dot" class="size-4 flex-none rounded-full border border-muted-foreground border-dashed">
          </span>
          <span id="id2-value" class="flex-1 truncate tabular-nums text-muted-foreground">No colour</span>
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4 text-muted-foreground">
          <path d="m6 9 6 6 6-6">
          </path>
          </svg>
          </button>
          <!--v-if-->
          </div>
          <!--v-if-->
          <!--v-if-->
          </div>"
        `);
        // labelled
        expect(
            markup(
                {
                    label: 'Frame colour',
                    hint: 'The main tube',
                    error: 'Choose a colour',
                    required: true,
                    modelValue: '#1E40AF',
                },
                { id: 'frame', name: 'frame' },
            ),
        ).toMatchInlineSnapshot(`
          "<div data-slot="form-field" class="grid grid-cols-[minmax(0,1fr)] content-start gap-1.5">
          <label data-slot="label" for="frame" class="gap-2 text-sm leading-none font-medium group-data-[disabled=true]:opacity-50 peer-disabled:opacity-50 flex items-center select-none group-data-[disabled=true]:pointer-events-none peer-disabled:cursor-not-allowed">Frame colour <span data-slot="form-field-required" aria-hidden="true" class="font-semibold">*</span>
          </label>
          <!-- The field box is the \`input\` slot: it is what a page's density settings size. -->
          <div data-slot="input" class="border-muted-foreground dark:bg-input/30 relative flex h-9 w-full min-w-0 items-center rounded-lg border bg-transparent transition-colors focus-within:border-ring focus-within:ring-ring focus-within:ring-offset-background focus-within:ring-2 focus-within:ring-offset-2 has-[button[aria-invalid=true]]:border-destructive has-[button[aria-invalid=true]]:ring-destructive/20 dark:has-[button[aria-invalid=true]]:ring-destructive/40 has-[button[aria-invalid=true]]:ring-3">
          <button id="frame" type="button" aria-haspopup="dialog" aria-expanded="false" data-state="closed" name="frame" aria-label="Choose a colour, Frame colour" aria-required="true" aria-describedby="id1-value id2-hint id3-error" aria-invalid="true" class="flex h-full w-full min-w-0 items-center gap-2 rounded-lg bg-transparent px-2.5 text-left text-base outline-none disabled:pointer-events-none md:text-sm">
          <span data-testid="colour-dot" class="size-4 flex-none rounded-full border border-foreground/15" style="background-color: rgb(30, 64, 175);">
          </span>
          <span id="id1-value" class="flex-1 truncate tabular-nums">#1E40AF</span>
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4 text-muted-foreground">
          <path d="m6 9 6 6 6-6">
          </path>
          </svg>
          </button>
          <!--v-if-->
          </div>
          <p id="id2-hint" data-testid="colour-picker-hint" class="text-muted-foreground text-xs">The main tube</p>
          <p id="id3-error" role="alert" class="text-destructive text-sm">Choose a colour</p>
          </div>"
        `);
        // disabled
        expect(markup({ label: 'Frame colour', disabled: true }, {})).toMatchInlineSnapshot(`
          "<div data-slot="form-field" class="grid grid-cols-[minmax(0,1fr)] content-start gap-1.5">
          <label data-slot="label" for="id1" class="gap-2 text-sm leading-none font-medium group-data-[disabled=true]:opacity-50 peer-disabled:opacity-50 flex items-center select-none group-data-[disabled=true]:pointer-events-none peer-disabled:cursor-not-allowed">Frame colour <!--v-if-->
          </label>
          <!-- The field box is the \`input\` slot: it is what a page's density settings size. -->
          <div data-slot="input" class="border-muted-foreground relative flex h-9 w-full min-w-0 items-center rounded-lg border transition-colors focus-within:border-ring focus-within:ring-ring focus-within:ring-offset-background focus-within:ring-2 focus-within:ring-offset-2 has-[button[aria-invalid=true]]:border-destructive has-[button[aria-invalid=true]]:ring-destructive/20 dark:has-[button[aria-invalid=true]]:ring-destructive/40 has-[button[aria-invalid=true]]:ring-3 bg-input/50 dark:bg-input/80 cursor-not-allowed opacity-50">
          <button disabled="" id="id1" type="button" aria-haspopup="dialog" aria-expanded="false" data-state="closed" aria-label="Choose a colour, Frame colour" aria-describedby="id2-value" class="flex h-full w-full min-w-0 items-center gap-2 rounded-lg bg-transparent px-2.5 text-left text-base outline-none disabled:pointer-events-none md:text-sm">
          <span data-testid="colour-dot" class="size-4 flex-none rounded-full border border-muted-foreground border-dashed">
          </span>
          <span id="id2-value" class="flex-1 truncate tabular-nums text-muted-foreground">No colour</span>
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4 text-muted-foreground">
          <path d="m6 9 6 6 6-6">
          </path>
          </svg>
          </button>
          <!--v-if-->
          </div>
          <!--v-if-->
          <!--v-if-->
          </div>"
        `);
    });

    it("takes the field's wiring", () => {
        mountInField({
            label: 'Frame colour',
            required: true,
            hint: 'Shown on the job card',
            error: 'Choose a colour',
        });
        const label = document.querySelector('label')!;
        expect(occurrences('Frame colour')).toBe(1);
        expect(label.getAttribute('for')).toBe(trigger().id);
        expect(trigger().getAttribute('aria-label')).toBe('Choose a colour, Frame colour');
        expect(trigger().getAttribute('aria-labelledby')).toBeNull();
        expect(trigger().getAttribute('aria-invalid')).toBe('true');
        expect(trigger().getAttribute('aria-required')).toBe('true');
        expect(trigger().getAttribute('aria-describedby')).toContain(
            `${trigger().id}-hint ${trigger().id}-error`,
        );
        expect(box().getAttribute('aria-invalid')).toBe('true');
        expect(document.querySelectorAll('[role="alert"]')).toHaveLength(1);
        expect(document.querySelector('[data-testid="colour-picker-hint"]')).toBeNull();
    });

    it("takes the field's disabled", async () => {
        mountInField({ label: 'Frame colour', disabled: true });
        expect(box().classList).toContain('opacity-50');
        trigger().click();
        await flushPromises();
        expect(document.querySelector('[data-slot="popover-panel"]')).toBeNull();
    });

    it('ignores its own label inside a field and warns once', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const { pickerProps } = mountInField(
            { label: 'Frame colour' },
            { label: 'Own label', hint: 'Own hint', error: 'Own error', required: true },
        );
        expect(occurrences('Own')).toBe(0);
        expect(trigger().getAttribute('aria-invalid')).toBeNull();
        expect(trigger().getAttribute('aria-required')).toBeNull();
        expect(trigger().getAttribute('aria-label')).toBe('Choose a colour, Frame colour');
        pickerProps.value = { label: 'Another label', hint: 'Another hint' };
        await flushPromises();
        expect(occurrences('Another')).toBe(0);
        expect(warn).toHaveBeenCalledTimes(1);
        expect(String(warn.mock.calls[0]![0])).toMatch(/ColourPicker/);
    });

    it('hands no wiring to its descendants', () => {
        const seen: unknown[] = [];
        const Probe = defineComponent({
            setup() {
                seen.push(injectFormField());
                return () => h('span', 'probe');
            },
        });
        mountInField({ label: 'Frame colour' }, {}, { 'chevron-icon': () => h(Probe) });
        expect(seen).toEqual([null]);
    });

    it("keeps the field's id over its own", () => {
        mountInField({ label: 'Frame colour', id: 'field' }, { id: 'own' });
        expect(trigger().id).toBe('field');
        expect(document.querySelector('label')!.getAttribute('for')).toBe('field');
    });

    it('closes one layer per Escape inside a dialog', async () => {
        const open = ref(true);
        mount(
            defineComponent({
                setup: () => () =>
                    h(
                        Dialog,
                        {
                            open: open.value,
                            title: 'Job card',
                            description: 'The bike on the bench.',
                            'onUpdate:open': (value: boolean) => (open.value = value),
                        },
                        () =>
                            h(FormField, { label: 'Frame colour' }, () =>
                                h(ColourPicker, { modelValue: '#1E40AF' }),
                            ),
                    ),
            }),
            { attachTo: document.body },
        );
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 20));
        trigger().click();
        await flushPromises();
        const panel = () => document.querySelector('[data-slot="popover-panel"]');
        expect(panel()).not.toBeNull();
        const escape = () =>
            document.activeElement!.dispatchEvent(
                new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
            );
        escape();
        await flushPromises();
        expect(panel()).toBeNull();
        expect(open.value).toBe(true);
        expect(document.activeElement).not.toBe(document.body);
        escape();
        await flushPromises();
        expect(open.value).toBe(false);
    });

    it("wires once when the field's attrs are bound as well", () => {
        mountBound({
            label: 'Frame colour',
            required: true,
            hint: 'Shown on the job card',
            error: 'Choose a colour',
        });
        const label = document.querySelector('label')!;
        const id = trigger().id;
        const tokens = trigger().getAttribute('aria-describedby')!.split(' ');
        expect(document.querySelectorAll(`[id="${id}"]`)).toHaveLength(1);
        expect(label.getAttribute('for')).toBe(id);
        expect(new Set(tokens).size).toBe(tokens.length);
        expect(tokens.slice(-2)).toEqual([`${id}-hint`, `${id}-error`]);
        expect(trigger().getAttribute('aria-labelledby')).toBeNull();
        expect(trigger().getAttribute('aria-label')).toBe('Choose a colour, Frame colour');
        expect(trigger().getAttribute('aria-invalid')).toBe('true');
        expect(trigger().getAttribute('aria-required')).toBe('true');
    });
});

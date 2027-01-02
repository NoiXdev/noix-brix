import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import Dialog from '../dialog/Dialog.vue';
import { FormField } from '../form-field';
import { injectFormField } from '../form-field/formFieldContext';
import TimePicker from './TimePicker.vue';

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
                    default: () => h(TimePicker, pickerProps.value, slots),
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
                        h(TimePicker, { ...attrs, ...picker }),
                }),
        }),
        { attachTo: document.body },
    );
}

const input = () => document.querySelector<HTMLInputElement>('[data-slot="input"] input')!;
const box = () => document.querySelector<HTMLElement>('[data-slot="input"]')!;
const trigger = () => document.querySelector<HTMLButtonElement>('button[aria-expanded]')!;
const occurrences = (text: string) => document.body.textContent!.split(text).length - 1;

/** The field's own markup, one tag per line, its generated ids numbered in order. */
function markup(props: Record<string, unknown>, attrs: Record<string, unknown> = {}): string {
    const wrapper = mount(TimePicker, { props, attrs, attachTo: document.body });
    const html = stableMarkup(wrapper.element.outerHTML);
    wrapper.unmount();
    return html;
}

describe('TimePicker inside a form field', () => {
    // Pinned from the sources before the field wiring existed: alone, the markup is unchanged.
    it('keeps its own label alone', () => {
        // bare
        expect(markup({}, {})).toMatchInlineSnapshot(`
          "<div data-slot="form-field" class="grid grid-cols-[minmax(0,1fr)] content-start gap-1.5">
          <!--v-if-->
          <!-- The field box is the \`input\` slot: it is what a page's density settings size. -->
          <div data-slot="input" class="border-muted-foreground dark:bg-input/30 relative flex h-9 w-full min-w-0 items-center rounded-lg border bg-transparent transition-colors focus-within:border-ring focus-within:ring-ring focus-within:ring-offset-background focus-within:ring-2 focus-within:ring-offset-2 has-[input[aria-invalid=true]]:border-destructive has-[input[aria-invalid=true]]:ring-destructive/20 dark:has-[input[aria-invalid=true]]:ring-destructive/40 has-[input[aria-invalid=true]]:ring-3">
          <input id="id1" type="text" inputmode="numeric" autocomplete="off" class="placeholder:text-muted-foreground h-full min-w-0 flex-1 bg-transparent pr-9 pl-2.5 text-base tabular-nums outline-none disabled:cursor-not-allowed md:text-sm" value="">
          <!--
                                  An inset focus ring, and why: the field box draws its own outset focus ring
                                  (2px, with a 2px offset) as soon as the input OR this button holds
                                  focus, and this button sits flush on the box's right edge, so its own
                                  outset ring would land on those same 4px. The inset ring says which of
                                  the two has it, inside the box.
                              -->
          <button id="reka-popover-trigger-id2" type="button" aria-haspopup="dialog" aria-expanded="false" data-state="closed" data-slot="time-picker-trigger" aria-label="Choose a time" class="text-muted-foreground hover:text-foreground absolute inset-y-0 right-0 grid w-9 place-items-center rounded-r-lg transition-colors outline-none focus-visible:ring-ring focus-visible:ring-2 focus-visible:ring-inset disabled:pointer-events-none">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4">
          <circle cx="12" cy="12" r="9">
          </circle>
          <path d="M12 7v5l3 2">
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
                    label: 'Pick-up time',
                    hint: 'Between 8 and 18',
                    error: 'Choose a time',
                    required: true,
                    modelValue: '09:30',
                    placeholder: 'hh:mm',
                },
                { id: 'pickup', name: 'pickup' },
            ),
        ).toMatchInlineSnapshot(`
          "<div data-slot="form-field" class="grid grid-cols-[minmax(0,1fr)] content-start gap-1.5">
          <label data-slot="label" for="pickup" class="gap-2 text-sm leading-none font-medium group-data-[disabled=true]:opacity-50 peer-disabled:opacity-50 flex items-center select-none group-data-[disabled=true]:pointer-events-none peer-disabled:cursor-not-allowed">Pick-up time <span data-slot="form-field-required" aria-hidden="true" class="font-semibold">*</span>
          </label>
          <!-- The field box is the \`input\` slot: it is what a page's density settings size. -->
          <div data-slot="input" class="border-muted-foreground dark:bg-input/30 relative flex h-9 w-full min-w-0 items-center rounded-lg border bg-transparent transition-colors focus-within:border-ring focus-within:ring-ring focus-within:ring-offset-background focus-within:ring-2 focus-within:ring-offset-2 has-[input[aria-invalid=true]]:border-destructive has-[input[aria-invalid=true]]:ring-destructive/20 dark:has-[input[aria-invalid=true]]:ring-destructive/40 has-[input[aria-invalid=true]]:ring-3">
          <input id="pickup" name="pickup" type="text" inputmode="numeric" autocomplete="off" placeholder="hh:mm" required="" aria-invalid="true" aria-describedby="id1-hint id2-error" class="placeholder:text-muted-foreground h-full min-w-0 flex-1 bg-transparent pr-9 pl-2.5 text-base tabular-nums outline-none disabled:cursor-not-allowed md:text-sm" value="09:30">
          <!--
                                  An inset focus ring, and why: the field box draws its own outset focus ring
                                  (2px, with a 2px offset) as soon as the input OR this button holds
                                  focus, and this button sits flush on the box's right edge, so its own
                                  outset ring would land on those same 4px. The inset ring says which of
                                  the two has it, inside the box.
                              -->
          <button id="reka-popover-trigger-id3" type="button" aria-haspopup="dialog" aria-expanded="false" data-state="closed" data-slot="time-picker-trigger" aria-label="Choose a time, Pick-up time" class="text-muted-foreground hover:text-foreground absolute inset-y-0 right-0 grid w-9 place-items-center rounded-r-lg transition-colors outline-none focus-visible:ring-ring focus-visible:ring-2 focus-visible:ring-inset disabled:pointer-events-none">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4">
          <circle cx="12" cy="12" r="9">
          </circle>
          <path d="M12 7v5l3 2">
          </path>
          </svg>
          </button>
          <!--v-if-->
          </div>
          <p id="id1-hint" data-testid="time-picker-hint" class="text-muted-foreground text-xs">Between 8 and 18</p>
          <p id="id2-error" role="alert" class="text-destructive text-sm">Choose a time</p>
          </div>"
        `);
        // disabled
        expect(markup({ label: 'Pick-up time', disabled: true }, {})).toMatchInlineSnapshot(`
          "<div data-slot="form-field" class="grid grid-cols-[minmax(0,1fr)] content-start gap-1.5">
          <label data-slot="label" for="id1" class="gap-2 text-sm leading-none font-medium group-data-[disabled=true]:opacity-50 peer-disabled:opacity-50 flex items-center select-none group-data-[disabled=true]:pointer-events-none peer-disabled:cursor-not-allowed">Pick-up time <!--v-if-->
          </label>
          <!-- The field box is the \`input\` slot: it is what a page's density settings size. -->
          <div data-slot="input" class="border-muted-foreground relative flex h-9 w-full min-w-0 items-center rounded-lg border transition-colors focus-within:border-ring focus-within:ring-ring focus-within:ring-offset-background focus-within:ring-2 focus-within:ring-offset-2 has-[input[aria-invalid=true]]:border-destructive has-[input[aria-invalid=true]]:ring-destructive/20 dark:has-[input[aria-invalid=true]]:ring-destructive/40 has-[input[aria-invalid=true]]:ring-3 bg-input/50 dark:bg-input/80 cursor-not-allowed opacity-50">
          <input id="id1" type="text" inputmode="numeric" autocomplete="off" disabled="" class="placeholder:text-muted-foreground h-full min-w-0 flex-1 bg-transparent pr-9 pl-2.5 text-base tabular-nums outline-none disabled:cursor-not-allowed md:text-sm" value="">
          <!--
                                  An inset focus ring, and why: the field box draws its own outset focus ring
                                  (2px, with a 2px offset) as soon as the input OR this button holds
                                  focus, and this button sits flush on the box's right edge, so its own
                                  outset ring would land on those same 4px. The inset ring says which of
                                  the two has it, inside the box.
                              -->
          <button disabled="" id="reka-popover-trigger-id2" type="button" aria-haspopup="dialog" aria-expanded="false" data-state="closed" data-slot="time-picker-trigger" aria-label="Choose a time, Pick-up time" class="text-muted-foreground hover:text-foreground absolute inset-y-0 right-0 grid w-9 place-items-center rounded-r-lg transition-colors outline-none focus-visible:ring-ring focus-visible:ring-2 focus-visible:ring-inset disabled:pointer-events-none">
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false" class="size-4">
          <circle cx="12" cy="12" r="9">
          </circle>
          <path d="M12 7v5l3 2">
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
        mountInField({ label: 'Pick-up time', disabled: true });
        expect(input().disabled).toBe(true);
        expect(trigger().disabled).toBe(true);
        expect(box().classList).toContain('opacity-50');
    });

    it('draws no Clear in a required field', async () => {
        mountInField({ label: 'Pick-up time', required: true }, { footer: true });
        trigger().click();
        await flushPromises();
        const words = [...document.querySelectorAll('[data-slot="popover-panel"] button')].map(
            (button) => button.textContent!.trim(),
        );
        expect(words).toContain('Done');
        expect(words).not.toContain('Clear');
    });

    it('ignores its own label inside a field and warns once', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const { pickerProps } = mountInField(
            { label: 'Pick-up time' },
            { label: 'Own label', hint: 'Own hint', error: 'Own error', required: true },
        );
        expect(occurrences('Own')).toBe(0);
        expect(input().getAttribute('aria-invalid')).toBeNull();
        expect(input().hasAttribute('required')).toBe(false);
        expect(trigger().getAttribute('aria-label')).toBe('Choose a time, Pick-up time');
        pickerProps.value = { label: 'Another label', hint: 'Another hint' };
        await flushPromises();
        expect(occurrences('Another')).toBe(0);
        expect(warn).toHaveBeenCalledTimes(1);
        expect(String(warn.mock.calls[0]![0])).toMatch(/TimePicker/);
    });

    it('hands no wiring to its descendants', () => {
        const seen: unknown[] = [];
        const Probe = defineComponent({
            setup() {
                seen.push(injectFormField());
                return () => h('span', 'probe');
            },
        });
        mountInField({ label: 'Pick-up time' }, {}, { 'clock-icon': () => h(Probe) });
        expect(seen).toEqual([null]);
    });

    it("keeps the field's id over its own", () => {
        mountInField({ label: 'Pick-up time', id: 'pickup' }, { id: 'own' });
        expect(input().id).toBe('pickup');
        expect(document.querySelector('label')!.getAttribute('for')).toBe('pickup');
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
                            title: 'Pick-up',
                            description: 'When the bike is ready.',
                            'onUpdate:open': (value: boolean) => (open.value = value),
                        },
                        () =>
                            h(FormField, { label: 'Pick-up time' }, () =>
                                h(TimePicker, { modelValue: '09:30' }),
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
        mountInField({ label: 'Pick-up time' }, { 'aria-label': 'Collection' });
        expect(input().getAttribute('aria-label')).toBe('Collection');
        expect(input().getAttribute('aria-labelledby')).toBeNull();
    });
});

import type { ObjectDirective, Ref } from 'vue';
import { consumerFirst, type Listener } from './consumerFirst';

type Field = HTMLInputElement | HTMLTextAreaElement;

/** What `v-model` on a native field does with a number: `parseFloat`, and the text if it is not one. */
function looseToNumber(text: string): string | number {
    const number = parseFloat(text);
    return Number.isNaN(number) ? text : number;
}

/**
 * The text field's model, written by hand where the DOM `v-model` directive used to do it.
 *
 * The directive bound `input`, `change`, `compositionstart` and `compositionend` on the element
 * before a consumer's own listeners were attached, so the model was always written first. These
 * are the same four handlers, bound through `consumerFirst`: a consumer's `@input` runs first and
 * sees the model as it was. What they do is what the directive did without modifiers (the
 * consumer's `v-model.trim` and `.number` are applied by Vue where the field emits):
 *
 * - `input` writes the text, as a number when the rendered field is `type="number"` (read from the
 *   element, so a consumer's `type` counts only where it reaches the element, as on `Input`), and
 *   does nothing while an input method composes;
 * - `compositionstart` opens that state, and `compositionend` or `change` closes it and
 *   dispatches the `input` event the browser held back;
 * - the value is written into the field as the directive wrote it: in a server render into the
 *   markup, and in the browser into the DOM property only, never the
 *   `value` content attribute (which would put a password into serialised markup and take the
 *   text out of a form's `reset()`), as the field mounts and before every update. The update
 *   leaves the text alone when it already reads as the model (`1.0` in a number field stays `1.0`
 *   for the model `1`) and leaves it alone during a composition. A consumer's own `value`
 *   attribute is bound as any other attribute, after this hook, so it is in the markup from the
 *   mount and is what the field shows from the first update on, as it was beside the directive.
 *
 * A consumer's handler that calls `stopImmediatePropagation()` skips the own one, as everywhere
 * the helper binds: stopping `compositionend` or `change` leaves the composition open until the
 * next one of the two ends it.
 *
 * The field must take `attrs` through `inheritAttrs: false`, bind `bound()`, and carry the
 * returned directive with the model (`v-field-value="modelValue"`), with no `:value` binding.
 */
export function useTextFieldModel(
    model: Ref<string | number | undefined>,
    attrs: Record<string, unknown>,
) {
    let composing = false;

    const own: Record<string, Listener> = {
        onInput(event) {
            if (composing) return;
            const field = event.target as Field;
            // The element's own type, never the consumer's attribute: a field that writes its own
            // `type` after the attributes (a search field, a chip input, a textarea) stays text.
            model.value = field.type === 'number' ? looseToNumber(field.value) : field.value;
        },
        onChange: endComposition,
        onCompositionstart() {
            composing = true;
        },
        onCompositionend: endComposition,
    };

    function endComposition(event: Event): void {
        if (!composing) return;
        composing = false;
        // The directive's own event: plain, so it reaches the field's listeners and no ancestor's.
        event.target!.dispatchEvent(new Event('input'));
    }

    /** Writes the model into the field's DOM property, as `vModelText` did. */
    function write(el: Field, value: string | number | undefined): void {
        if (composing) return;
        const next = value ?? '';
        const reads =
            el.type === 'number' && !/^0\d/.test(el.value) ? looseToNumber(el.value) : el.value;
        if (reads === next) return;
        el.value = String(next);
    }

    const fieldValue: ObjectDirective<Field, string | number | undefined> = {
        mounted(el, { value }) {
            el.value = value == null ? '' : String(value);
        },
        beforeUpdate(el, { value }) {
            write(el, value);
        },
        // A server render has no DOM property to write, so the value goes into the markup there,
        // as `vModelText` put it; hydration then takes the field over.
        getSSRProps: ({ value }) => ({ value }),
    };

    return {
        /** The attributes to bind: the consumer's, with the own listeners behind theirs. */
        bound: (): Record<string, unknown> => consumerFirst(attrs, own),
        /** The directive that writes the model into the field: `v-field-value="modelValue"`. */
        vFieldValue: fieldValue,
    };
}

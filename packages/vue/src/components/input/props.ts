// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { HTMLAttributes } from 'vue';

export interface InputProps<T extends string | number = string | number> {
    /** The text the field starts with when no `v-model` is bound. */
    defaultValue?: string | number;
    /**
     * The field's text. `T` is its type, taken from the bound value: a `string`, a `number`,
     * or either. Only a `type="number"` field emits a number, and an emptied or unreadable
     * one emits `''`, so a `number` model is the caller's promise: bind one only with
     * `type="number"`, and expect `''` when the field is cleared.
     */
    modelValue?: T;
    /**
     * `default` is the compact field of a dense screen. `sm` is 28px tall, the height of
     * `Button size="sm"`, for a filter bar of fields, pickers and buttons in one row; its text
     * stays 16px below `md`, so a phone does not zoom the page on focus. `lg` is the roomier,
     * phone-friendly field for a full-width entry surface. Each only changes geometry, the
     * focus/invalid/disabled tokens stay. A size other than `default` is drawn as
     * `data-size`.
     */
    size?: 'sm' | 'default' | 'lg';
    class?: HTMLAttributes['class'];
}

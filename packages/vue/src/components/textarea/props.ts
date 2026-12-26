// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { HTMLAttributes } from 'vue';

export interface TextareaProps {
    class?: HTMLAttributes['class'];
    /** The text the field starts with when no `v-model` is bound. */
    defaultValue?: string | number;
    /**
     * The field's text. A number is shown as its text; what the field emits is always text, so
     * a `v-model` binds a `string` (or a `string | number`).
     */
    modelValue?: string | number;
}

export interface LimitedTextareaProps {
    /**
     * The field's text. A number is shown as its text; what the field emits is always text, so
     * a `v-model` binds a `string` (or a `string | number`).
     */
    modelValue?: string | number;
    /**
     * How many characters the text may have, counted after trimming; `null` for no limit and no
     * counter.
     */
    limit: number | null;
    /** Overrides the label contract's `textLimitReached`. */
    reachedText?: string;
    /** Overrides the label contract's `textLimitOver`; receives the excess. */
    overText?: (excess: number) => string;
    /**
     * The locale the count is grouped in. Left out, the provided language (`createUiLanguage`),
     * else the runtime's own locale.
     */
    locale?: string;
}

export interface TextLimitCounterProps {
    /** How many characters the field holds now. */
    count: number;
    /** How many characters the field may hold; `null` draws nothing. */
    limit: number | null;
    /** Overrides the label contract's `textLimitReached`. */
    reachedText?: string;
    /** Overrides the label contract's `textLimitOver`; receives the excess. */
    overText?: (excess: number) => string;
    // Not `'en-US'` on purpose: this is the family that exists to prove the label contract
    // works, and a consumer who supplies the German catalogue should not get German words
    // beside American digit grouping.

    /**
     * The locale the numbers are grouped in. Left out, the provided language
     * (`createUiLanguage`), else `Intl.NumberFormat` takes the runtime's own locale, so the
     * digits follow the reader's language. A tag `Intl` refuses (`en_US`) falls back to the
     * runtime's own too. A caller who wants a fixed grouping names it here.
     */
    locale?: string;
}

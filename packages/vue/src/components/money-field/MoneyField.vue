<script setup lang="ts">
import {
    MONEY_FIELD_LABELS,
    formatLabel,
    formatMoney,
    formatMoneyAmount,
    moneyCurrencyName,
    parseMoney,
    resolveDateLocale,
} from '@noix-dev/brix-core';
import {
    computed,
    onBeforeUnmount,
    ref,
    useAttrs,
    useId,
    watch,
    watchEffect,
    type HTMLAttributes,
} from 'vue';
import { useFamilyLabels } from '../../lib/familyLabels';
import { usePageLanguage } from '../../lib/pageLanguage';
import { cn } from '../../lib/cn';
import { consumerFirst, type Listener } from '../../lib/consumerFirst';
import { latchedModel } from '../../lib/latchedModel';
import { FIELD_ADORNMENT, FIELD_BOX, FIELD_BOX_INPUT } from './fieldBoxClasses';
import type { FieldPassThrough } from '../../lib/passThrough';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

defineOptions({ inheritAttrs: false });

/**
 * A text field for an amount of money. Its value is a whole number of the currency's minor units
 * (cents for euros, yen for yen), or `null` while it is empty (never 0); how many minor digits a
 * currency has comes from ISO 4217 (core's `moneyFractionDigits`), or from `fractionDigits`, never
 * from an assumed 100. It reads either decimal separator and drops grouping, as core's
 * `parseMoney` says, with the locale breaking the one tie the text cannot (`1,234`), and never
 * rounds: an amount with more minor digits than the currency has is refused.
 *
 * A value that is not a whole number (`19.99 * 100` is not 1999), and a currency `Intl` refuses
 * (an empty code while a record loads), are drawn as an empty field with a development warning
 * naming the prop; the field never throws while it renders.
 *
 * Only an edit writes: a blur or an Enter after the text was typed in reads it, while tabbing
 * through, or a blur of a read-only field, writes, rounds and refuses nothing. A new value from
 * the parent is shown at once, even over typed text and with focus in the field: the typed text
 * is dropped and a blur writes nothing; only an echo of the field's own last write keeps it.
 * While the field has focus the text is otherwise left as typed. On a commit it is
 * the locale's form (`1.234,50` in de-DE, `1,234.50` in en-GB), with the currency's mark as an adornment on the
 * side the locale puts it, and a negative with a true minus sign and no colour of its own. The
 * name carries the currency: its name from `Intl.DisplayNames` ("Euro"), else its code, hidden,
 * appended to an `aria-labelledby` (a `FormField`'s `attrs` carries one) or else joined to the
 * description.
 *
 * Text it cannot read, a negative without `allowNegative`, and an amount past `max` or under `min`
 * are a refusal: the text stays as typed, the value does not change, the box draws the invalid
 * edge and `refusal-change` carries the message, then `null` on the next keystroke, on a new value
 * from the parent (which is shown) and on unmount. The field never draws the message: hand it to
 * a `FormField`'s `error`. While it refuses, the input carries the message as its custom
 * validity, so a native submit (Enter, or a press of Save) is blocked rather than posting the old
 * amount. `name` posts the parsed value through a hidden input, the minor units as a decimal
 * string (`2990`) or the empty string, never the text; the visible input carries no `name`, and
 * a `form` attribute goes on both, so a field outside its form posts into it.
 *
 * The locale is `locale`, else the provided language (`createUiLanguage`), else the document's
 * `lang` once the field has mounted, resolved as the date fields resolve theirs (`de` when none
 * names one). A text input with `inputmode="decimal"`, not
 * `type="number"` and no `spinbutton`. `class` and `style` land on the root; every other attribute
 * (`id`, `aria-*`, `disabled`, listeners) on the input, so `v-bind="attrs"` from a `FormField`
 * reaches it.
 */
const props = withDefaults(
    defineProps<
        {
            /**
             * The amount in whole minor units, `null` when empty. Leave it out and the field keeps
             * its own.
             */
            modelValue?: number | null;
            /** The currency, an ISO 4217 code such as `EUR`. */
            currency: string;
            /** How many minor digits the value carries: what your backend stores. Else ISO 4217's. */
            fractionDigits?: number;
            /**
             * A BCP 47 tag, such as `de-DE`; else the provided language, else the document's `lang`.
             */
            locale?: string;
            /** Takes a negative amount (a credit); refused otherwise. */
            allowNegative?: boolean;
            /** The smallest amount taken, in minor units; a smaller one is refused. */
            min?: number;
            /** The largest amount taken, in minor units; a larger one is refused. */
            max?: number;
            /** Shown while the field is empty. */
            placeholder?: string;
            /** Greys the field out. */
            disabled?: boolean;
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ Omit<
            FieldPassThrough,
            'placeholder' | 'min' | 'max' | 'disabled' | 'type' | 'inputmode' | 'autocomplete'
        >
    >(),
    {
        modelValue: undefined,
        fractionDigits: undefined,
        locale: undefined,
        allowNegative: false,
        min: undefined,
        max: undefined,
        placeholder: undefined,
        disabled: false,
        class: undefined,
    },
);
const emit = defineEmits<{
    /** Called with the minor units, or `null`, when a blur or Enter writes a new amount. */
    (e: 'update:modelValue', value: number | null): void;
    /** Called with a refusal's message, and with `null` when the next keystroke clears it. */
    (e: 'refusal-change', message: string | null): void;
}>();

const attrs = useAttrs();
const labels = useFamilyLabels(MONEY_FIELD_LABELS);
const nameId = useId();

// The page's language, read as the date fields read it: the provided language, else the
// document's once the field has mounted, so a server render and the first client render agree.
const pageLanguage = usePageLanguage();
const format = computed(() => ({
    locale: resolveDateLocale(props.locale || pageLanguage.value),
    currency: props.currency,
    fractionDigits: props.fractionDigits,
}));
/** Whether `Intl` takes the currency and the digits; an unusable format draws an empty field. */
const usable = computed(() => {
    try {
        formatMoney(0, format.value);
        return true;
    } catch {
        return false;
    }
});

const model = latchedModel<number | null>(() => props.modelValue, null);
const holdable = (value: number | null | undefined): value is number =>
    typeof value === 'number' && Number.isSafeInteger(value);
const written = (value: number | null | undefined) =>
    holdable(value) && usable.value ? formatMoney(value, format.value).text : '';
const text = ref(written(model.current.value));
/** Whether the text was typed in since it was last written; only then does a blur read it. */
const dirty = ref(false);
/**
 * The value the field last wrote, until the parent's next value arrives. Only that next value,
 * when it is this one, is the echo that keeps typed text; any value from the parent clears it,
 * so a later reset to the same number is a reset.
 */
let lastWritten: { value: number | null } | null = null;
const refusal = ref<string | null>(null);
const inputEl = ref<HTMLInputElement | null>(null);
const hiddenEl = ref<HTMLInputElement | null>(null);

const warned = new Set<string>();
watchEffect(() => {
    if (process.env.NODE_ENV === 'production') return;
    const value = model.current.value;
    const problems: string[] = [];
    if (value !== null && value !== undefined && !holdable(value)) {
        problems.push(
            `\`modelValue\` is ${value}, not a whole number of minor units; the field shows it empty.`,
        );
    }
    if (!usable.value) {
        problems.push(
            `\`currency\` "${props.currency}"` +
                (props.fractionDigits === undefined
                    ? ''
                    : ` with \`fractionDigits\` ${props.fractionDigits}`) +
                ' is not one the field can write; it shows the amount empty.',
        );
    }
    for (const problem of problems) {
        if (warned.has(problem)) continue;
        warned.add(problem);
        console.warn(`Warning: a \`MoneyField\`'s ${problem}`);
    }
});

watch(
    () => model.current.value,
    (value) => {
        // A new value from the parent wins over typed text and clears a refusal: the field wrote
        // nothing since. Only the echo of the field's own last write, as the parent's answer to
        // it, keeps the typed text.
        const echo = lastWritten !== null && value === lastWritten.value;
        lastWritten = null;
        if (refusal.value || (dirty.value && !echo)) {
            dirty.value = false;
            refuse(null);
        } else if (dirty.value) {
            return;
        }
        text.value = written(value);
        post(value);
    },
);
watch(format, () => {
    if (!dirty.value && !refusal.value) text.value = written(model.current.value);
});

onBeforeUnmount(() => {
    if (refusal.value) emit('refusal-change', null);
});

function refuse(message: string | null): void {
    // Set at once, not after a render: the submit an Enter starts reads it in the same task.
    inputEl.value?.setCustomValidity(message ?? '');
    if (refusal.value === message) return;
    refusal.value = message;
    emit('refusal-change', message);
}

/** What the hidden input posts: the minor units as a decimal string, else nothing. */
const posted = (value: number | null | undefined) => (holdable(value) ? String(value) : '');
/** Written into the hidden input at once, so a submit in the same task posts the new value. */
function post(value: number | null | undefined): void {
    if (hiddenEl.value) hiddenEl.value.value = posted(value);
}

const readOnly = computed(() => attrs.readonly !== undefined && attrs.readonly !== false);

/** Reads the typed text and writes it, or refuses it; on blur and on Enter after an edit. */
function commit(): void {
    if (!dirty.value || readOnly.value || !usable.value) return;
    const reading = parseMoney(text.value, {
        ...format.value,
        allowNegative: props.allowNegative,
    });
    if (reading.kind === 'empty') {
        dirty.value = false;
        text.value = '';
        refuse(null);
        setValue(null);
        return;
    }
    if (reading.kind === 'unreadable') {
        const example = formatMoney(1250, format.value).text;
        refuse(formatLabel(labels.value.moneyFieldUnreadable, { example }));
        return;
    }
    if (reading.kind === 'negative') {
        refuse(labels.value.moneyFieldNegative);
        return;
    }
    if (props.max !== undefined && reading.minor > props.max) {
        const amount = formatMoneyAmount(props.max, format.value);
        refuse(formatLabel(labels.value.moneyFieldAtMost, { amount }));
        return;
    }
    if (props.min !== undefined && reading.minor < props.min) {
        const amount = formatMoneyAmount(props.min, format.value);
        refuse(formatLabel(labels.value.moneyFieldAtLeast, { amount }));
        return;
    }
    dirty.value = false;
    refuse(null);
    text.value = written(reading.minor);
    setValue(reading.minor);
}

function setValue(value: number | null): void {
    if (model.current.value === value) return;
    lastWritten = { value };
    model.set(value);
    post(value);
    emit('update:modelValue', value);
}

const own: Record<string, Listener> = {
    onInput(event) {
        text.value = (event.target as HTMLInputElement).value;
        dirty.value = true;
        refuse(null);
    },
    onBlur() {
        commit();
    },
    onKeydown(event) {
        if ((event as KeyboardEvent).key === 'Enter') commit();
    },
};

const mark = computed(() =>
    usable.value ? formatMoney(0, format.value) : { symbol: '', symbolAt: 'end' as const },
);
const currencyName = computed(() => moneyCurrencyName(format.value));

const invalid = computed(
    () =>
        Boolean(refusal.value) ||
        attrs['aria-invalid'] === 'true' ||
        attrs['aria-invalid'] === true,
);

const inputAttrs = computed(() => {
    const rest = Object.fromEntries(
        Object.entries(attrs).filter(([key]) => !['class', 'style', 'name'].includes(key)),
    );
    const labelledBy = rest['aria-labelledby'] as string | undefined;
    const describedBy =
        [rest['aria-describedby'] as string | undefined, labelledBy ? undefined : nameId]
            .filter(Boolean)
            .join(' ') || undefined;
    return consumerFirst(
        {
            ...rest,
            'aria-labelledby': labelledBy ? `${labelledBy} ${nameId}` : undefined,
            'aria-describedby': describedBy,
            'aria-invalid': invalid.value ? 'true' : undefined,
            disabled: props.disabled || rest.disabled ? true : undefined,
        },
        own,
    );
});
</script>

<template>
    <div
        data-slot="money-field"
        :class="cn('grid gap-1.5', props.class)"
        :style="attrs.style as HTMLAttributes['style']"
    >
        <div data-slot="input" :aria-invalid="invalid ? 'true' : undefined" :class="FIELD_BOX">
            <span
                v-if="mark.symbolAt === 'start'"
                data-slot="money-field-symbol"
                aria-hidden="true"
                :class="FIELD_ADORNMENT"
                >{{ mark.symbol }}</span
            >
            <input
                v-bind="inputAttrs"
                ref="inputEl"
                data-slot="money-field-input"
                type="text"
                inputmode="decimal"
                autocomplete="off"
                :value="text"
                :placeholder="props.placeholder"
                :class="FIELD_BOX_INPUT"
            />
            <span
                v-if="mark.symbolAt === 'end'"
                data-slot="money-field-symbol"
                aria-hidden="true"
                :class="FIELD_ADORNMENT"
                >{{ mark.symbol }}</span
            >
            <span :id="nameId" class="sr-only">{{ currencyName }}</span>
        </div>
        <input
            v-if="attrs.name !== undefined"
            ref="hiddenEl"
            type="hidden"
            :name="attrs.name as string"
            :form="attrs.form as string"
            :value="posted(model.current.value)"
            :disabled="props.disabled || inputAttrs.disabled ? true : undefined"
        />
    </div>
</template>

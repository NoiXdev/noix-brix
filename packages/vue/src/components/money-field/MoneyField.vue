<script setup lang="ts">
import {
    formatLabel,
    formatMoney,
    formatMoneyAmount,
    moneyCurrencyName,
    parseMoney,
    resolveDateLocale,
} from '@noix-dev/brix-core';
import { computed, ref, useAttrs, useId, watch, type HTMLAttributes } from 'vue';
import { useUiLabels } from '../../labels';
import { cn } from '../../lib/cn';
import { consumerFirst, type Listener } from '../../lib/consumerFirst';
import { latchedModel } from '../../lib/latchedModel';
import { FIELD_ADORNMENT, FIELD_BOX, FIELD_BOX_INPUT } from './fieldBoxClasses';

defineOptions({ inheritAttrs: false });

/**
 * A text field for an amount of money. Its value is an integer of the currency's minor units
 * (cents for euros, yen for yen), or `null` while it is empty (never 0); how many minor digits a
 * currency has comes from `Intl`, never from an assumed 100. It reads either decimal separator and
 * drops grouping, as core's `parseMoney` says, and never rounds: an amount with more minor digits
 * than the currency has is refused.
 *
 * While the field has focus the text is left as typed. On blur and on Enter it is the locale's
 * form (`1.234,50` in de-DE, `1,234.50` in en-GB), with the currency's mark as an adornment on the
 * side the locale puts it, and a negative with a true minus sign and no colour of its own. The
 * name carries the currency: its name from `Intl.DisplayNames` ("Euro"), else its code, hidden,
 * appended to an `aria-labelledby` (a `FormField`'s `attrs` carries one) or else joined to the
 * description.
 *
 * Text it cannot read, a negative without `allowNegative`, and an amount past `max` or under `min`
 * are a refusal: the text stays as typed, the value does not change, the box draws the invalid
 * edge and `refusal-change` carries the message, then `null` on the next keystroke. The field
 * never draws the message: hand it to a `FormField`'s `error`.
 *
 * The locale is `locale`, else the document's `lang` when the field is set up, resolved as the date fields
 * resolve theirs (`de` when neither names one). A text input with `inputmode="decimal"`, not
 * `type="number"` and no `spinbutton`. `class` and `style` land on the root; every other attribute
 * (`id`, `aria-*`, `disabled`, listeners) on the input, so `v-bind="attrs"` from a `FormField`
 * reaches it.
 */
const props = withDefaults(
    defineProps<{
        /** The amount in minor units, `null` when empty. Leave it out and the field keeps its own. */
        modelValue?: number | null;
        /** The currency, an ISO 4217 code such as `EUR`. */
        currency: string;
        /** A BCP 47 tag, such as `de-DE`; else the document's `lang`. */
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
    }>(),
    {
        modelValue: undefined,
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
const labels = useUiLabels();
const nameId = useId();

// The document's language, read as the date fields read it; nothing on a server.
const documentLang = typeof document !== 'undefined' ? document.documentElement.lang : '';
const format = computed(() => ({
    locale: resolveDateLocale(props.locale || documentLang),
    currency: props.currency,
}));

const model = latchedModel<number | null>(() => props.modelValue, null);
const written = (value: number | null | undefined) =>
    value === null || value === undefined ? '' : formatMoney(value, format.value).text;
const text = ref(written(model.current.value));
const focused = ref(false);
const refusal = ref<string | null>(null);

watch([() => model.current.value, format], () => {
    if (!focused.value && !refusal.value) text.value = written(model.current.value);
});

function refuse(message: string | null): void {
    if (refusal.value === message) return;
    refusal.value = message;
    emit('refusal-change', message);
}

/** Reads the text and writes it, or refuses it; on blur and on Enter. */
function commit(): void {
    const reading = parseMoney(text.value, {
        ...format.value,
        allowNegative: props.allowNegative,
    });
    if (reading.kind === 'empty') {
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
    refuse(null);
    text.value = written(reading.minor);
    setValue(reading.minor);
}

function setValue(value: number | null): void {
    if (model.current.value === value) return;
    model.set(value);
    emit('update:modelValue', value);
}

const own: Record<string, Listener> = {
    onInput(event) {
        text.value = (event.target as HTMLInputElement).value;
        refuse(null);
    },
    onFocus() {
        focused.value = true;
    },
    onBlur() {
        focused.value = false;
        commit();
    },
    onKeydown(event) {
        if ((event as KeyboardEvent).key === 'Enter') commit();
    },
};

const mark = computed(() => formatMoney(0, format.value));
const currencyName = computed(() => moneyCurrencyName(format.value));

const invalid = computed(
    () =>
        Boolean(refusal.value) ||
        attrs['aria-invalid'] === 'true' ||
        attrs['aria-invalid'] === true,
);

const inputAttrs = computed(() => {
    const rest = Object.fromEntries(
        Object.entries(attrs).filter(([key]) => key !== 'class' && key !== 'style'),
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
    </div>
</template>

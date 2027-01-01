<script setup lang="ts">
import {
    WEB_ADDRESS_FIELD_LABELS,
    formatLabel,
    readWebAddress,
    webAddressFieldText,
    webAddressRefusalMessage,
    webSchemeOf,
    type WebScheme,
} from '@noix-dev/brix-core';
import { computed, ref, useAttrs, useId, type HTMLAttributes } from 'vue';
import { cn } from '../../lib/cn';
import { consumerFirst, type Listener } from '../../lib/consumerFirst';
import { useFamilyLabels } from '../../lib/familyLabels';
import type { FieldPassThrough } from '../../lib/passThrough';
import { useReadField } from '../../lib/readField';
import { ChevronsUpDownIcon } from '../icon';
import type { WebAddressFieldProps } from './props';
import {
    WEB_ADDRESS_BOX,
    WEB_ADDRESS_CHANGED,
    WEB_ADDRESS_ERROR,
    WEB_ADDRESS_INPUT,
    WEB_ADDRESS_NOTE,
    WEB_ADDRESS_SCHEME,
    WEB_ADDRESS_SCHEME_BUTTON,
    WEB_ADDRESS_SCHEME_ICON,
    WEB_ADDRESS_SUFFIX,
} from './webAddressClasses';

defineOptions({ inheritAttrs: false });

/**
 * A text field for a domain or a whole web address. The value is one clean text: the host in lower
 * case and in its technical form (`xn--…` for letters beyond ASCII, which a line names), with its
 * scheme for a `url`, and the empty string while the field is empty or its text cannot be read. The
 * reading is core's `readWebAddress`, for a form or a server to use as well. No server is asked,
 * so a domain that reads well may not exist.
 *
 * The scheme stands in front of the text: fixed where one is taken (`https` alone by default), a
 * button where both are, and a pasted address loses its own. The text is read when the field is left,
 * or on Enter, and only after an edit.
 *
 * A text it refuses stays, with a sentence under the box that names the rule; the value is then
 * empty, `refusal-change` carries the sentence, and the input carries it as its custom validity, so a
 * native submit is blocked. The field draws that sentence itself, so a `FormField` round it
 * needs no `error` for it. An address with a name or a password in it is refused, so that no
 * secret is stored with it. What the field changed on its own (the scheme, or a whole address cut to
 * its domain) is said in a line too, and announced.
 *
 * Subdomains are counted under `within`, or under what `registrable` answers: without either the
 * field cannot know that `shop.co.uk` is a domain of its own, because that takes a large public list.
 *
 * `name` posts the value through a hidden input, never the text. The field is written from left to
 * right in every language. `class` and `style` land on the root; every other attribute (`id`,
 * `aria-*`, `disabled`, listeners) on the input, so `v-bind="attrs"` from a `FormField` reaches it.
 */
const props = withDefaults(
    defineProps<
        WebAddressFieldProps &
            /* @vue-ignore */ Omit<FieldPassThrough, 'placeholder' | 'disabled' | 'type'>
    >(),
    {
        modelValue: undefined,
        kind: 'url',
        schemes: () => ['https'],
        otherScheme: 'change',
        wholeAddress: 'take',
        within: undefined,
        suffix: false,
        registrable: undefined,
        maxLevels: undefined,
        wildcard: false,
        allowIp: false,
        allowShort: false,
        path: true,
        port: true,
        subdomainLine: undefined,
        placeholder: undefined,
        disabled: false,
        class: undefined,
    },
);
const emit = defineEmits<{
    /** Called with the clean text when a new value is read, and with `''` when there is none. */
    (e: 'update:modelValue', value: string): void;
    /** Called with a refusal's message, and with `null` when it is gone. */
    (e: 'refusal-change', message: string | null): void;
}>();

const attrs = useAttrs();
const labels = useFamilyLabels(WEB_ADDRESS_FIELD_LABELS);
const errorId = useId();
const noteId = useId();
const schemeId = useId();
const suffixId = useId();

const readOnly = computed(() => attrs.readonly !== undefined && attrs.readonly !== false);
const isDisabled = computed(
    () => props.disabled || (attrs.disabled !== undefined && attrs.disabled !== false),
);

/** The scheme while no value has one. */
const chosen = ref<WebScheme | null>(null);
const inputEl = ref<HTMLInputElement | null>(null);
const hiddenEl = ref<HTMLInputElement | null>(null);
const field = useReadField({
    inputEl,
    hiddenEl,
    given: () => props.modelValue,
    write: (value) => webAddressFieldText(value, props),
    read: (typed) => {
        const reading = readWebAddress(typed, {
            ...props,
            scheme: props.schemes.find((each) => each === scheme.value),
        });
        // A refused text has no value to keep its scheme for it.
        chosen.value = scheme.value;
        if (reading.kind === 'refused') {
            return { refusal: webAddressRefusalMessage(reading, labels.value) };
        }
        if (reading.kind === 'empty') return { value: '', shown: '', note: null };
        if (reading.scheme) chosen.value = reading.scheme;
        const change =
            reading.changed === 'scheme'
                ? labels.value.webAddressSchemeChanged
                : labels.value.webAddressDomainTaken;
        return {
            value: reading.text,
            shown: webAddressFieldText(reading.shown, props),
            note:
                reading.changed === null
                    ? null
                    : formatLabel(change, { scheme: reading.scheme ?? '', typed: typed.trim() }),
        };
    },
    readOnly: () => readOnly.value,
    onValue: (value) => emit('update:modelValue', value),
    onRefusal: (message) => emit('refusal-change', message),
});
const { text, note, refusal, dirty } = field;
const value = computed(() => field.value.value ?? '');
const scheme = computed<WebScheme>(
    () =>
        chosenFor.value ?? webSchemeOf(value.value) ?? chosen.value ?? props.schemes[0] ?? 'https',
);
/** The scheme just pressed, until the text has been read with it. */
const chosenFor = ref<WebScheme | null>(null);

function changeScheme(): void {
    const next = props.schemes.find((each) => each !== scheme.value);
    if (next === undefined) return;
    chosenFor.value = next;
    chosen.value = next;
    if (text.value.trim() !== '') field.take(webAddressFieldText(text.value));
    chosenFor.value = null;
}

/** The value taken apart, for the lines under the field. */
const parts = computed(() => {
    if (refusal.value !== null || value.value === '') return null;
    const reading = readWebAddress(value.value, {
        kind: props.kind,
        schemes: ['https', 'http'],
        within: props.within,
        registrable: props.registrable,
        wildcard: true,
        allowIp: true,
        allowShort: true,
    });
    return 'host' in reading ? reading : null;
});
const stored = computed(() =>
    parts.value && !dirty.value && /[^\0-\x7f]/.test(text.value)
        ? formatLabel(labels.value.webAddressStored, { text: parts.value.host })
        : null,
);
const subdomain = computed(() => {
    const known = parts.value;
    if (props.subdomainLine === false || known?.domain === undefined) return null;
    if (!known.subdomain) return labels.value.webAddressPlain;
    return formatLabel(labels.value.webAddressSubdomain, {
        subdomain: known.subdomain,
        domain: props.within ?? known.domain,
        count: String(known.levels),
    });
});
const lines = computed(() => [stored.value, subdomain.value].filter((each) => each !== null));

/** The fixed end, unless the value does not lie under it. */
const end = computed(() =>
    props.kind === 'domain' &&
    props.suffix &&
    props.within !== undefined &&
    (value.value === '' || webAddressFieldText(value.value, props) !== value.value)
        ? `.${props.within}`
        : null,
);
const example = computed(() => (end.value === null ? 'example.com' : 'shop'));

const own: Record<string, Listener> = {
    onInput(event) {
        field.type((event.target as HTMLInputElement).value);
    },
    onBlur() {
        field.commit();
    },
    onKeydown(event) {
        if ((event as KeyboardEvent).key === 'Enter') field.commit();
    },
};

const invalid = computed(
    () =>
        refusal.value !== null ||
        attrs['aria-invalid'] === 'true' ||
        attrs['aria-invalid'] === true,
);
const inputAttrs = computed(() => {
    const rest = Object.fromEntries(
        Object.entries(attrs).filter(([key]) => !['class', 'style', 'name'].includes(key)),
    );
    const describedBy = [
        rest['aria-describedby'] as string | undefined,
        props.kind === 'url' && props.schemes.length < 2 ? schemeId : undefined,
        end.value !== null ? suffixId : undefined,
        refusal.value !== null ? errorId : undefined,
        note.value !== null || lines.value.length > 0 ? noteId : undefined,
    ];
    return consumerFirst(
        {
            dir: 'ltr',
            inputmode: 'url',
            autocomplete: 'off',
            autocapitalize: 'off',
            spellcheck: 'false',
            ...rest,
            'aria-describedby': describedBy.filter(Boolean).join(' ') || undefined,
            'aria-invalid': invalid.value ? 'true' : undefined,
            disabled: isDisabled.value ? true : undefined,
        },
        own,
    );
});
</script>

<template>
    <div
        data-slot="web-address-field"
        :class="cn('grid grid-cols-[minmax(0,1fr)] gap-1.5', props.class)"
        :style="attrs.style as HTMLAttributes['style']"
    >
        <div
            data-slot="input"
            dir="ltr"
            :aria-invalid="invalid ? 'true' : undefined"
            :class="WEB_ADDRESS_BOX"
        >
            <template v-if="props.kind === 'url'">
                <button
                    v-if="props.schemes.length > 1"
                    type="button"
                    data-slot="web-address-field-scheme-button"
                    :aria-label="`${labels.webAddressSchemeName}, ${scheme}`"
                    :disabled="isDisabled || readOnly"
                    :class="WEB_ADDRESS_SCHEME_BUTTON"
                    @click="changeScheme"
                >
                    {{ scheme }}://
                    <ChevronsUpDownIcon :class="WEB_ADDRESS_SCHEME_ICON" />
                </button>
                <span
                    v-else
                    :id="schemeId"
                    data-slot="web-address-field-scheme"
                    :class="WEB_ADDRESS_SCHEME"
                    >{{ scheme }}://</span
                >
            </template>
            <input
                v-bind="inputAttrs"
                ref="inputEl"
                data-slot="web-address-field-input"
                type="text"
                :value="text"
                :placeholder="props.placeholder ?? example"
                :class="WEB_ADDRESS_INPUT"
            />
            <span
                v-if="end !== null"
                :id="suffixId"
                data-slot="web-address-field-suffix"
                :class="WEB_ADDRESS_SUFFIX"
                >{{ end }}</span
            >
            <span role="status" aria-live="polite" class="sr-only">{{ refusal ?? note }}</span>
        </div>
        <p
            v-if="refusal !== null"
            :id="errorId"
            data-slot="web-address-field-error"
            :class="WEB_ADDRESS_ERROR"
        >
            {{ refusal }}
        </p>
        <div v-if="note !== null || lines.length > 0" :id="noteId">
            <p
                v-if="note !== null"
                data-slot="web-address-field-changed"
                :class="WEB_ADDRESS_CHANGED"
            >
                {{ note }}
            </p>
            <p
                v-for="each in lines"
                :key="each"
                data-slot="web-address-field-line"
                :class="WEB_ADDRESS_NOTE"
            >
                {{ each }}
            </p>
        </div>
        <input
            v-if="attrs.name !== undefined"
            ref="hiddenEl"
            type="hidden"
            :name="attrs.name as string"
            :form="attrs.form as string"
            :value="value"
            :disabled="isDisabled ? true : undefined"
        />
    </div>
</template>

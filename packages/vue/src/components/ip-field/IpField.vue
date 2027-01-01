<script setup lang="ts">
import {
    IP_FIELD_LABELS,
    cleanIpText,
    formatIpCount,
    formatLabel,
    ipExamples,
    ipPreview,
    ipRefusalMessage,
    ipSizeChoices,
    readIp,
    resolveDateLocale,
} from '@noix-dev/brix-core';
import { computed, ref, useAttrs, useId, type HTMLAttributes } from 'vue';
import { cn } from '../../lib/cn';
import { consumerFirst, type Listener } from '../../lib/consumerFirst';
import { useFamilyLabels } from '../../lib/familyLabels';
import { usePageLanguage } from '../../lib/pageLanguage';
import type { FieldPassThrough } from '../../lib/passThrough';
import { useReadField } from '../../lib/readField';
import { ChevronDownIcon } from '../icon';
import { MenuContent, MenuRadioGroup, MenuRadioItem, MenuRoot, MenuTrigger } from '../menu';
import {
    IP_FIELD_BOX,
    IP_FIELD_CHANGED,
    IP_FIELD_DETAILS,
    IP_FIELD_ERROR,
    IP_FIELD_INPUT,
    IP_FIELD_NOTE,
    IP_FIELD_SIZE,
    IP_FIELD_SIZE_COUNT,
    IP_FIELD_SIZE_ICON,
    IP_FIELD_SIZE_ROW,
    IP_FIELD_SIZES,
    IP_FIELD_TERM,
    IP_FIELD_VALUE,
    IP_FIELD_VERSION,
} from './ipFieldClasses';
import type { IpFieldProps } from './props';

defineOptions({ inheritAttrs: false });

/**
 * A text field for an IP address, a network or a range of addresses, in either version of the
 * protocol. The value is one clean text: an IPv6 address in lower case and short
 * (`2001:db8::1`), a network with its prefix (`192.0.2.0/24`), a range with both ends
 * (`192.0.2.10-192.0.2.50`), and the empty string while the field is empty or its text cannot be
 * read. The reading is core's `readIp`, for a form or a server to use as well.
 *
 * The text is read when the field is left, or on Enter, and only after an edit. While typing, a
 * character no address holds is dropped and a comma becomes a dot, because a number pad may have
 * none; a pasted text is left whole. A network takes a prefix or a subnet mask, after a slash or a
 * space, and a range may name only the last number of its end (`192.0.2.10-50`).
 *
 * A text it refuses stays, with a sentence under the box that names the rule; the value is then
 * empty, `refusal-change` carries the sentence, and the input carries it as its custom validity, so
 * a native submit is blocked. The field draws that sentence itself, so a `FormField` round it
 * needs no `error` for it. What the field changed on its own (an address made its network) is said
 * in a line too, and announced.
 *
 * Where networks are taken, the end of the box shows the size and opens a list of them, each with
 * its mask and how many addresses a device can take; choosing one rewrites the text. `preview` puts
 * a line, or a table, under a value.
 *
 * `name` posts the value through a hidden input, never the text. The field is written from left to
 * right in every language. `class` and `style` land on the root; every other attribute (`id`,
 * `aria-*`, `disabled`, listeners) on the input, so `v-bind="attrs"` from a `FormField` reaches it.
 */
const props = withDefaults(
    defineProps<
        IpFieldProps & /* @vue-ignore */ Omit<FieldPassThrough, 'placeholder' | 'disabled' | 'type'>
    >(),
    {
        modelValue: undefined,
        kinds: () => ['address'],
        versions: () => [4, 6],
        hostPart: 'mask',
        preview: 'line',
        prefixMenu: true,
        within: undefined,
        exclude: undefined,
        minPrefix: undefined,
        maxPrefix: undefined,
        locale: undefined,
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
const labels = useFamilyLabels(IP_FIELD_LABELS);
const errorId = useId();
const noteId = useId();
const pageLanguage = usePageLanguage();
const language = computed(() => resolveDateLocale(props.locale || pageLanguage.value));

const readOnly = computed(() => attrs.readonly !== undefined && attrs.readonly !== false);
const isDisabled = computed(
    () => props.disabled || (attrs.disabled !== undefined && attrs.disabled !== false),
);

const inputEl = ref<HTMLInputElement | null>(null);
const hiddenEl = ref<HTMLInputElement | null>(null);
const field = useReadField({
    inputEl,
    hiddenEl,
    given: () => props.modelValue,
    write: (value) => value,
    read: (typed) => {
        const reading = readIp(typed, props);
        if (reading.kind === 'refused') {
            return { refusal: ipRefusalMessage(reading, labels.value) };
        }
        if (reading.kind === 'empty') return { value: '', shown: '', note: null };
        const note = reading.masked
            ? formatLabel(labels.value.ipFieldMasked, {
                  network: reading.text,
                  typed: typed.trim(),
              })
            : null;
        return { value: reading.text, shown: reading.text, note };
    },
    readOnly: () => readOnly.value,
    onValue: (value) => emit('update:modelValue', value),
    onRefusal: (message) => emit('refusal-change', message),
});
const { text, note, refusal } = field;

const shown = computed(() =>
    refusal.value === null
        ? ipPreview(field.value.value ?? '', labels.value, language.value)
        : null,
);
const line = computed(() => (props.preview === 'line' ? (shown.value?.line ?? null) : null));
const details = computed(() => (props.preview === 'details' ? (shown.value?.details ?? []) : []));

const showsSizes = computed(() => props.prefixMenu && props.kinds.includes('network'));
const sizes = computed(() => (showsSizes.value ? ipSizeChoices(text.value, props) : null));
const size = computed(() => (sizes.value?.prefix == null ? '/' : `/${sizes.value.prefix}`));
const open = ref(false);

function onOpenChange(next: boolean): void {
    open.value = next;
    // Closed without a choice: the text the field was left with is read now.
    if (!next) field.commit();
}
function choose(prefix: string): void {
    const choice = sizes.value?.choices.find((each) => String(each.prefix) === prefix);
    if (choice) field.take(choice.text);
}
/** Puts the focus on the size in use once the list has opened on its first row. */
const vStartHere = {
    mounted(row: HTMLElement, { value }: { value: boolean }) {
        if (!value) return;
        setTimeout(() => row.closest<HTMLElement>('[role="menuitemradio"]')?.focus());
    },
};

const own: Record<string, Listener> = {
    onInput(event) {
        const input = event.target as HTMLInputElement;
        const typing = event as InputEvent;
        if (typing.inputType === 'insertText' && !typing.isComposing) {
            const clean = cleanIpText(input.value);
            if (clean !== input.value) {
                const caret = cleanIpText(
                    input.value.slice(0, input.selectionStart ?? input.value.length),
                ).length;
                input.value = clean;
                input.setSelectionRange(caret, caret);
            }
        }
        field.type(input.value);
    },
    onBlur(event) {
        // On the way to the sizes the text is not finished: the size may be what it lacks.
        const box = (event.currentTarget as HTMLElement).parentElement;
        if (box?.contains((event as FocusEvent).relatedTarget as Node | null)) return;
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
        refusal.value !== null ? errorId : undefined,
        note.value !== null || line.value !== null ? noteId : undefined,
    ];
    return consumerFirst(
        {
            dir: 'ltr',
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
        data-slot="ip-field"
        :class="cn('grid grid-cols-[minmax(0,1fr)] gap-1.5', props.class)"
        :style="attrs.style as HTMLAttributes['style']"
    >
        <div
            data-slot="input"
            dir="ltr"
            :aria-invalid="invalid ? 'true' : undefined"
            :class="IP_FIELD_BOX"
        >
            <input
                v-bind="inputAttrs"
                ref="inputEl"
                data-slot="ip-field-input"
                type="text"
                :value="text"
                :placeholder="props.placeholder ?? ipExamples(props)[0]"
                :class="IP_FIELD_INPUT"
            />
            <span
                v-if="props.versions.length > 1 && shown"
                data-slot="ip-field-version"
                :class="IP_FIELD_VERSION"
                >IPv{{ shown.version }}</span
            >
            <MenuRoot v-if="showsSizes" :open="open" @update:open="onOpenChange">
                <MenuTrigger as-child>
                    <button
                        type="button"
                        data-slot="ip-field-size"
                        :aria-label="`${labels.ipFieldSize}, ${size}`"
                        :disabled="isDisabled || readOnly || sizes === null"
                        :class="IP_FIELD_SIZE"
                        @blur="open || field.commit()"
                    >
                        {{ size }}
                        <ChevronDownIcon :class="IP_FIELD_SIZE_ICON" />
                    </button>
                </MenuTrigger>
                <MenuContent :class="IP_FIELD_SIZES">
                    <MenuRadioGroup
                        :model-value="String(sizes?.prefix)"
                        @update:model-value="choose($event as string)"
                    >
                        <MenuRadioItem
                            v-for="choice in sizes?.choices"
                            :key="choice.prefix"
                            :value="String(choice.prefix)"
                        >
                            <span
                                v-start-here="choice.prefix === sizes?.prefix"
                                data-slot="ip-field-size-row"
                                dir="ltr"
                                :class="IP_FIELD_SIZE_ROW"
                            >
                                <span>/{{ choice.prefix }}</span>
                                <span>{{ choice.mask }}</span>
                                <span :class="IP_FIELD_SIZE_COUNT">{{
                                    formatIpCount(choice.usable, language)
                                }}</span>
                            </span>
                        </MenuRadioItem>
                    </MenuRadioGroup>
                </MenuContent>
            </MenuRoot>
            <span role="status" aria-live="polite" class="sr-only">{{ refusal ?? note }}</span>
        </div>
        <p v-if="refusal !== null" :id="errorId" data-slot="ip-field-error" :class="IP_FIELD_ERROR">
            {{ refusal }}
        </p>
        <div v-if="note !== null || line !== null" :id="noteId">
            <p v-if="note !== null" data-slot="ip-field-changed" :class="IP_FIELD_CHANGED">
                {{ note }}
            </p>
            <p v-if="line !== null" data-slot="ip-field-line" :class="IP_FIELD_NOTE">{{ line }}</p>
        </div>
        <dl v-if="details.length > 0" data-slot="ip-field-details" :class="IP_FIELD_DETAILS">
            <template v-for="detail in details" :key="detail.label">
                <dt :class="IP_FIELD_TERM">{{ detail.label }}</dt>
                <dd :class="detail.plain ? undefined : IP_FIELD_VALUE">{{ detail.value }}</dd>
            </template>
        </dl>
        <input
            v-if="attrs.name !== undefined"
            ref="hiddenEl"
            type="hidden"
            :name="attrs.name as string"
            :form="attrs.form as string"
            :value="field.value.value ?? ''"
            :disabled="isDisabled ? true : undefined"
        />
    </div>
</template>

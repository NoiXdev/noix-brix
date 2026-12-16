<script setup lang="ts" generic="T extends string | number = number">
import { MORPH_SELECT_LABELS } from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { computed, onBeforeUnmount, ref, shallowRef, useAttrs, watch } from 'vue';
import type { HTMLAttributes } from 'vue';
import { Combobox } from '../combobox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../select';
import type { PlainButtonPassThrough } from '../../lib/passThrough';

/**
 * Two controls that make one value: a type, then an entry of that type. Choosing a type
 * clears the entry and loads the new type's list through `search`. Choosing the type that is
 * already chosen does nothing: it reports no `null` and searches nothing. A search answer is
 * used only while it is the latest request, so a type changed during an earlier search never
 * shows that search's entries, and an answer arriving after the component is gone is dropped.
 *
 * Both halves are keyboard-operable: the type is a `Select` (Tab to it, Enter or ArrowDown to
 * open, arrows and Enter to choose), the entry is a `Combobox` (see its keyboard notes). `id`
 * and `aria-describedby` — what a `FormField` hands its control — land on the type trigger,
 * the first control, which is what the field's label should point at. `class` stays on the
 * outer box.
 *
 * With `creatable`, the entry offers the combobox's quick-create row for a typed term that
 * names no entry: `true` offers it for every type, a list of type values only for those types,
 * and with no type chosen there is no row. Choosing it reports `create` with the type and the
 * trimmed term; the component adds nothing and leaves the value alone, so a caller that creates
 * the entry and chooses it passes `initialOption` for it, as the list does not hold it yet.
 *
 * An entry's id is a number or a string, and the type follows what `search` answers with: a
 * caller whose search answers numbers gets numbers back. Ids compare with `===`.
 */
defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<
        {
            /**
             * The type and the entry chosen, or `null` for none. `T` is the entry's id type, a number or
             * a string, taken from what `search` answers with.
             */
            modelValue: { type: string; id: T } | null;
            /** The types on offer in the first control, each a `value` and a `label`. */
            types: { value: string; label: string }[];
            /**
             * Answers a search for entries of a type: called with the type and the text typed, it resolves
             * to the matching entries.
             */
            search: (type: string, q: string) => Promise<{ id: T; label: string }[]>;
            /** Placeholder for the type select. Overrides the label contract's `typePlaceholder`. */
            placeholder?: string;
            /** Placeholder for the entity Combobox, once a type is selected. */
            entityPlaceholder?: string;
            /** Accessible name of the entry combobox, which a `FormField` label cannot also name. */
            entityLabel?: string;
            /** Preloaded label for the current `modelValue`, so the Combobox doesn't render empty until a search runs (e.g. edit-form population). */
            initialOption?: { id: T; label: string };
            /**
             * Offers a quick-create row in the entry for a typed term that matches no entry exactly:
             * `true` for every type, or the type values that offer it.
             */
            creatable?: boolean | readonly string[];
        } & /* @vue-ignore */ PlainButtonPassThrough
    >(),
    { creatable: false },
);
const emit = defineEmits<{
    /**
     * The type and the entry chosen, or `null` when a new type is chosen or the entry is cleared.
     */
    (e: 'update:modelValue', value: { type: string; id: T } | null): void;
    /** The chosen type and the trimmed term, when the entry's quick-create row is chosen. */
    (e: 'create', value: { type: string; term: string }): void;
}>();

const labels = useFamilyLabels(MORPH_SELECT_LABELS);
const attrs = useAttrs();
const rootAttrs = computed(() => ({ class: attrs.class, style: attrs.style }));
const triggerAttrs = computed(() =>
    Object.fromEntries(Object.entries(attrs).filter(([key]) => key !== 'class' && key !== 'style')),
);
/**
 * Two controls make one value, so one invalid field marks both halves. `id` and
 * `aria-describedby` go to the type trigger alone — they name a single control — but a
 * `FormField`'s `aria-invalid` is about the value, and a red edge on the type with a plain
 * edge on the entry beside it reads as "the type is wrong".
 */
const ariaInvalid = computed(() => attrs['aria-invalid'] as HTMLAttributes['aria-invalid']);

const type = ref<string>(props.modelValue?.type ?? '');
// Shallow, so the generic id type is not run through ref unwrapping.
const entityId = shallowRef<T | null>(props.modelValue?.id ?? null);
const options = shallowRef<{ id: T; label: string }[]>([]);
const loading = ref(false);

// Seeds `options` from `initialOption` so the Combobox's `selectedLabel` lookup
// resolves without a search. A real search (fetchOptions) still replaces `options`
// for the active type, and this never overwrites an already-loaded matching option.
function seedInitialOption(): void {
    if (props.modelValue === null || props.initialOption === undefined) {
        return;
    }
    const { id, label } = props.initialOption;
    if (id !== props.modelValue.id || options.value.some((o) => o.id === id)) {
        return;
    }
    options.value = [{ id, label }];
}
seedInitialOption();

// The number of the latest search. An answer is taken only while it is still the latest, so a
// type changed during an earlier search cannot show that search's entries under the new type,
// and an answer arriving after the component is gone writes nothing.
let latestSearch = 0;
onBeforeUnmount(() => {
    latestSearch += 1;
});

async function fetchOptions(q: string): Promise<void> {
    const mine = ++latestSearch;
    if (!type.value) {
        options.value = [];
        loading.value = false;
        return;
    }
    loading.value = true;
    try {
        const answer = await props.search(type.value, q);
        if (mine === latestSearch) {
            options.value = answer;
        }
    } finally {
        if (mine === latestSearch) {
            loading.value = false;
        }
    }
}

async function onTypeChange(next: string): Promise<void> {
    // The same type again is no change: nothing is reported and nothing is searched, as in the
    // React family, whose select does not report the type that is already chosen.
    if (next === type.value) {
        return;
    }
    type.value = next;
    entityId.value = null;
    emit('update:modelValue', null);
    await fetchOptions('');
}

// The row is the entry's, so it needs a type: with none chosen there is nothing to create.
const entryCreatable = computed(() => {
    if (type.value === '') return false;
    const offered = props.creatable;
    return offered === true || (Array.isArray(offered) && offered.includes(type.value));
});

function onCreate(term: string): void {
    emit('create', { type: type.value, term });
}

// The inner combobox is handed `options`, which are `T`'s, but a generic component inside a
// generic component reports its own constraint, so the id is narrowed back here.
function onEntityChange(chosen: string | number | null): void {
    const id = chosen as T | null;
    entityId.value = id;
    emit('update:modelValue', id === null ? null : { type: type.value, id });
}

// Keep in sync if the parent resets the model (e.g. form load). A null model
// only clears the entity, never the type: `onTypeChange` emits null by design
// (a type change clears the previous entity), and a parent that binds the
// model round-trips that null straight back here — resetting `type` on a null
// model would wipe the type the user just picked before they get to choose
// an entity for it.
watch(
    () => props.modelValue,
    (v) => {
        if (v) {
            type.value = v.type;
            entityId.value = v.id;
        } else {
            entityId.value = null;
        }
        seedInitialOption();
    },
);

defineSlots<{
    /** The glyph on the entry's clear button. Defaults to the package's own cross. */
    'clear-icon'?: () => unknown;
}>();
</script>

<template>
    <div v-bind="rootAttrs" class="flex gap-2">
        <Select :model-value="type" @update:model-value="(v) => onTypeChange(v as string)">
            <SelectTrigger v-bind="triggerAttrs" class="w-44" data-testid="morph-type"
                ><SelectValue :placeholder="placeholder ?? labels.typePlaceholder"
            /></SelectTrigger>
            <SelectContent>
                <SelectItem v-for="t in types" :key="t.value" :value="t.value">{{
                    t.label
                }}</SelectItem>
            </SelectContent>
        </Select>
        <div class="flex-1">
            <Combobox
                :model-value="entityId"
                :options="options"
                :loading="loading"
                :placeholder="entityPlaceholder ?? labels.entryPlaceholder"
                :aria-label="entityLabel ?? labels.entryLabel"
                :aria-invalid="ariaInvalid"
                :creatable="entryCreatable"
                @update:model-value="onEntityChange"
                @create="onCreate"
                @search="fetchOptions"
            >
                <template v-if="$slots['clear-icon']" #clear-icon
                    ><slot name="clear-icon"
                /></template>
            </Combobox>
        </div>
    </div>
</template>

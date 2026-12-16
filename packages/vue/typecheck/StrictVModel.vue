<script setup lang="ts">
/**
 * Never mounted: `pnpm typecheck` reads it under `strictTemplates` with `strictVModel`. Each
 * `v-model` below binds a value no wider than the component emits for it, the shapes a consumer
 * writes: a `string`, a `number`, a value that may be `undefined`, and a component bound to no
 * model at all. A modifier (`v-model.number`) is not among them: the components declare no
 * `modelModifiers`, so a strict check rejects it as an unknown prop whatever the model's type.
 * The script reads the exported props type as a consumer's helper would. Values come from the
 * demo world. It is outside `src`, so it does not ship.
 */
import { ref } from 'vue';
import { Input, LimitedTextarea, Textarea } from '../src/index';

const workshop = ref('Spoke & Chain');
const spokes = ref(32);
const note = ref<string | undefined>(undefined);
const either = ref<string | number>('');

/** What a consumer reads off the exported component: the model's type with nothing bound. */
type InputProps = Parameters<typeof Input>[0];
const readText: InputProps['modelValue'] = 'Spoke & Chain';
const readNumber: InputProps['modelValue'] = 32;
type TextareaProps = Parameters<typeof Textarea>[0];
const readNote: TextareaProps['modelValue'] = 'Rear hub runs rough';
void [readText, readNumber, readNote];

function seen(value: string): void {
    workshop.value = value;
}
</script>

<template>
    <Input v-model="workshop" aria-label="Workshop name" />
    <Input v-model="spokes" type="number" aria-label="Spokes" />
    <Input v-model="note" aria-label="Note" />
    <Input v-model="either" aria-label="Either" />
    <Input aria-label="Unbound" default-value="Spoke & Chain" />
    <Input aria-label="Unbound, heard" @update:model-value="(value) => void value" />
    <Input :model-value="workshop" aria-label="One way" @update:model-value="seen" />

    <Textarea v-model="workshop" aria-label="Workshop name" />
    <Textarea v-model="spokes" aria-label="Spokes" />
    <Textarea v-model="note" aria-label="Note" />
    <Textarea aria-label="Unbound" />

    <LimitedTextarea v-model="workshop" :limit="80" aria-label="Workshop name" />
    <LimitedTextarea v-model="note" :limit="80" aria-label="Note" />
    <LimitedTextarea :limit="null" aria-label="Unbound" />
</template>

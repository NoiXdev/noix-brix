<script setup lang="ts">
/**
 * Never mounted: `pnpm typecheck` reads it under `strictTemplates` with `strictVModel`. Each
 * `v-model` below binds a value no narrower than what the component emits for it, the shapes a
 * consumer writes: a `string`, a `number` (on an `Input` only with `type="number"`), a value that
 * may be `undefined`, a union of literals, and a component bound to no model at all. A textarea
 * emits text only, so a `number` model is refused there; `Textarea.test.ts` pins that. A modifier
 * (`v-model.number`) is not among them: the components declare no `modelModifiers`, so a strict
 * check rejects it as an unknown prop whatever the model's type. The script reads the exported
 * props type as a consumer's helper would. Values come from the demo world. It is outside `src`,
 * so it does not ship.
 */
import { ref } from 'vue';
import {
    Input,
    LimitedTextarea,
    SegmentedChoice,
    Slider,
    Textarea,
    type SegmentedOption,
} from '../src/index';

const workshop = ref('Spoke & Chain');
const spokes = ref(32);
const note = ref<string | undefined>(undefined);
const either = ref<string | number>('');
/** A union of literals, the options typed with it; and a plain `string` with untyped options. */
type WheelSize = '26' | '27.5' | '29';
const size = ref<WheelSize>('29');
const sizes: SegmentedOption<WheelSize>[] = [
    { value: '26', label: '26"' },
    { value: '27.5', label: '27.5"' },
    { value: '29', label: '29"' },
];
const bench = ref('front');
const benches: SegmentedOption[] = [
    { value: 'front', label: 'Front bench' },
    { value: 'back', label: 'Back bench' },
];
/** One thumb and a range, the second a pair from the start. */
const tubes = ref(6);
const days = ref<[number, number]>([10, 40]);
function kept(count: number): void {
    tubes.value = count;
}

/** What a consumer reads off the exported component: the model's type with nothing bound. */
type InputProps = Parameters<typeof Input>[0];
const readText: InputProps['modelValue'] = 'Spoke & Chain';
const readNumber: InputProps['modelValue'] = 32;
type TextareaProps = InstanceType<typeof Textarea>['$props'];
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
    <Textarea v-model="either" aria-label="Either" />
    <Textarea v-model="note" aria-label="Note" />
    <Textarea aria-label="Unbound" />

    <LimitedTextarea v-model="workshop" :limit="80" aria-label="Workshop name" />
    <LimitedTextarea v-model="note" :limit="80" aria-label="Note" />
    <LimitedTextarea v-model="either" :limit="80" aria-label="Either" />
    <LimitedTextarea :limit="null" aria-label="Unbound" />

    <SegmentedChoice v-model="size" :options="sizes" group-label="Wheel size" />
    <SegmentedChoice
        v-model="size"
        :options="[
            { value: '26', label: '26 inch' },
            { value: '29', label: '29 inch' },
        ]"
        group-label="Wheel size"
    />
    <SegmentedChoice v-model="bench" :options="benches" group-label="Bench" />

    <Slider v-model="tubes" :max="20" aria-label="Spare tubes" @commit="kept" />
    <Slider v-model="days" :max="90" aria-label="Days to keep" />
    <Slider aria-label="Unbound" />
</template>

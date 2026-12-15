<script setup lang="ts">
/**
 * Never mounted: `pnpm typecheck` reads it. Every binding below is one a consumer could write
 * before the components typed the attributes they pass through (ADR 0037), when those attributes
 * were not checked at all, and each must still type-check, strict or not: a handler with a
 * parameter of its own, a number where Vue takes one, `null`, and the string forms of a boolean
 * attribute. Values come from the demo world. It is outside `src`, so it does not ship.
 */
import { ref } from 'vue';
import {
    Badge,
    Button,
    ConfirmDialog,
    Dialog,
    Input,
    Label,
    PopoverPanel,
    Slider,
    TableCell,
    Textarea,
} from '../src/index';
import CheckIcon from '../src/components/icon/CheckIcon.vue';

const shown = ref(true);
const spokes = ref(32);
const note = ref('');
const open = ref(false);
/** A handler with an optional parameter that is not an event. */
function toggle(force?: boolean): void {
    shown.value = force ?? !shown.value;
}
/** A handler with two parameters. */
/** A record whose id is a number or a string, spread onto a component. */
const record: { id: string | number; label: string } = { id: 1042, label: 'Job 1042' };
function log(first: unknown, second?: unknown): void {
    note.value = `${String(first)} ${String(second)}`;
}
</script>

<template>
    <Button
        :id="null"
        :value="spokes"
        :disabled="null"
        :hidden="''"
        :tabindex="'0'"
        @click="toggle"
        @keydown="log"
        @focus="(event) => log(event.type)"
    >
        True the wheel
    </Button>
    <Button disabled="true" type="reset" name="wheel" :form="undefined">Reset</Button>
    <Button disabled="false" :value="['26', '28']">Sizes</Button>
    <Button as="a" href="/jobs/1042" target="_blank" rel="noopener" download type="text/html">
        Job 1042
    </Button>
    <Input
        v-model="note"
        :disabled="null"
        readonly="true"
        required="false"
        :maxlength="spokes"
        minlength="2"
        autocomplete="off"
        spellcheck="false"
        inputmode="numeric"
        @input="toggle"
        @change="log"
    />
    <Textarea v-model="note" :rows="spokes" :readonly="null" @keydown="toggle" />
    <Label :hidden="'until-found'" title="Spoke count" @click="toggle">Spokes</Label>
    <Badge :hidden="null" role="status" @click="toggle">32</Badge>
    <table>
        <tbody>
            <tr>
                <TableCell :colspan="spokes" rowspan="2" :headers="null" @click="toggle">
                    Rim
                </TableCell>
            </tr>
        </tbody>
    </table>
    <CheckIcon :stroke-width="2" focusable="false" :fill="null" stroke-linecap="round" />
    <CheckIcon :focusable="0" @click="toggle" />
    <PopoverPanel
        :avoid-collisions="null"
        :collision-padding="8"
        @open-auto-focus="toggle"
        @escape-key-down="(event: Event) => log(event)"
    >
        <template #trigger
            ><Button>Wheel sizes</Button> <Button :id="1042">A numeric id</Button>
            <Button v-bind="record">A spread record</Button>
        </template>
        <template #panel
            ><p>26, 28 and 29 inch wheels are in stock.</p>
            <Button :id="1042">A numeric id</Button>
            <Button v-bind="record">A spread record</Button>
        </template>
    </PopoverPanel>
    <ConfirmDialog v-model:open="open" title="Cancel job 1042?" @escape-key-down="toggle" />
    <Dialog v-model:open="open" title="Job 1042" :hidden="null" @click="toggle">Rim</Dialog>
    <Slider
        id="spoke-count"
        v-model="spokes"
        aria-label="Spoke count"
        title="Spoke count"
        :tabindex="null"
        :min="24"
        :max="36"
        @focus="toggle"
        @keydown="log"
        @pointerdown="(event: PointerEvent) => log(event.pointerType)"
    />
    <Button :id="1042">A numeric id</Button>
    <Button v-bind="record">A spread record</Button>
</template>

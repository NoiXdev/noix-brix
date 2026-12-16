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
    Card,
    ConfirmDialog,
    Dialog,
    Input,
    Label,
    NavItem,
    PinField,
    PopoverPanel,
    Slider,
    StatTile,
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
/** A record whose id is a number or a string, spread onto a component. */
const record: { id: string | number; label: string } = { id: 1042, label: 'Job 1042' };
/** A listener that is there only while the wheel is shown, else `null`. */
const whileShown = (): (() => void) | null => (shown.value ? () => toggle(false) : null);
/** A handler with two parameters. */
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
        <template #trigger><Button>Wheel sizes</Button></template>
        <template #panel><p>26, 28 and 29 inch wheels are in stock.</p></template>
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
    <Card :title="spokes" :on-click="whileShown()">A numeric title and a null listener</Card>
    <Card v-bind="{ title: 5 }">A spread numeric title</Card>
    <Badge :on-focus="null">A null listener</Badge>
    <NavItem to="/jobs/1042" target="_blank" rel="noopener" :download="null" ping="/seen">
        Job 1042
    </NavItem>
    <NavItem to="/parts" :disabled="null" @click="toggle">Parts on the shelf</NavItem>
    <PinField v-model="note" variant="single" name="pickup-code" form="pickup" @input="toggle" />
    <StatTile label="Open jobs" :value="12" to="/jobs" target="_blank" download rel="noopener" />
</template>

<script setup lang="ts">
import {
    Button,
    ContextMenu,
    Dropdown,
    providePortalTarget,
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
    TimePicker,
    type DropdownItem,
    type PortalRotation,
} from '@noix-dev/brix-vue';
import { DatePicker } from '@noix-dev/brix-vue/date-picker';
import { ref } from 'vue';

/**
 * The booking screen of a kiosk mounted on its side, as a box turned by a quarter turn. Its
 * overlays go to `#turned-kiosk-target`, a frame inside the turned box, and the provider says how
 * far that frame is turned, so the select list, the date and time pickers' panels, the menu and
 * the context menu open beside their controls as the box sees them. Private to the playground.
 */
const TURNS: PortalRotation[] = [0, 90, 180, 270];
const turn = ref<PortalRotation>(90);

providePortalTarget('#turned-kiosk-target', { rotation: turn });

const bench = ref('2');
const day = ref('');
const time = ref('');
const status = ref('Not booked');
const items: DropdownItem[] = [
    { kind: 'action', label: 'Book the slot', handler: () => (status.value = 'Booked') },
    { kind: 'action', label: 'Clear the form', handler: () => (status.value = 'Not booked') },
];
const cardMenu = [
    { label: 'Call the mechanic', handler: () => (status.value = 'Mechanic called') },
    { label: 'Print a ticket', handler: () => (status.value = 'Ticket printed') },
];
</script>

<template>
    <div class="grid gap-3">
        <div class="flex flex-wrap items-center gap-2" role="group" aria-label="Turn the kiosk">
            <Button
                v-for="value in TURNS"
                :key="value"
                size="sm"
                :variant="turn === value ? 'default' : 'outline'"
                :aria-pressed="turn === value"
                :data-testid="`turned-kiosk-${value}`"
                @click="turn = value"
                >{{ value }}°</Button
            >
        </div>
        <div class="flex min-h-[34rem] items-center justify-center">
            <div
                data-testid="turned-kiosk"
                class="border-border bg-card grid w-[26rem] gap-3 rounded-lg border p-4"
                :style="{ transform: `rotate(${turn}deg)` }"
            >
                <p class="text-sm font-medium">Book a repair slot</p>
                <div class="flex flex-wrap items-center gap-2">
                    <Select v-model="bench">
                        <SelectTrigger aria-label="Bench" class="w-32">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="1">Bench 1</SelectItem>
                            <SelectItem value="2">Bench 2</SelectItem>
                            <SelectItem value="3">Bench 3</SelectItem>
                        </SelectContent>
                    </Select>
                    <Dropdown label="Booking" :items="items" />
                </div>
                <DatePicker v-model="day" aria-label="Day" />
                <TimePicker v-model="time" label="Time" />
                <ContextMenu :actions="cardMenu">
                    <div
                        data-testid="turned-kiosk-card"
                        tabindex="0"
                        class="border-border focus-visible:ring-ring focus-visible:ring-offset-background rounded-md border border-dashed p-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
                    >
                        Right-click for the bench tools. Status:
                        <b class="text-foreground">{{ status }}</b>
                    </div>
                </ContextMenu>
                <div id="turned-kiosk-target" data-testid="turned-kiosk-target" />
            </div>
        </div>
    </div>
</template>

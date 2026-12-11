<script setup lang="ts">
import { subscribeAppearance } from '@noix-dev/brix-core';
import {
    Badge,
    Button,
    Checkbox,
    Label,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@noix-dev/brix-vue';
import { applyAccent, clearAccent, type AccentReport } from '@noix-dev/brix-tokens/accent';
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';

/**
 * A runtime accent from one colour, tried on a preview box of its own and never on the document
 * root: `applyAccent` derives the twelve roles for both modes over the current theme's grounds and
 * adopts one stylesheet for the box, and the report below is the current mode's half of what it
 * returned. It is applied again whenever the theme or the mode changes, because the grounds the
 * figures are read on are the theme's, and the mode picks which half is shown.
 */

const colour = ref('#3d6b8e');
const applied = ref(false);
const preview = ref<HTMLElement | null>(null);
const reports = ref<{ light: AccentReport; dark: AccentReport } | null>(null);
const problem = ref('');
const dark = ref(false);
const ticked = ref(true);

const report = computed(() =>
    reports.value === null ? null : dark.value ? reports.value.dark : reports.value.light,
);

function readMode(): void {
    dark.value = document.documentElement.classList.contains('dark');
}

function apply(): void {
    if (preview.value === null) {
        return;
    }
    try {
        reports.value = applyAccent(preview.value, colour.value) ?? null;
        problem.value = '';
        applied.value = true;
    } catch (error) {
        // `applyAccent` throws before it writes, so the sheet of the last colour would stay on
        // the box under a theme it was not derived for.
        clearAccent(preview.value);
        applied.value = false;
        reports.value = null;
        problem.value = error instanceof Error ? error.message : String(error);
    }
}

function onColour(event: Event): void {
    colour.value = (event.target as HTMLInputElement).value;
    apply();
}

function clear(): void {
    if (preview.value !== null) {
        clearAccent(preview.value);
    }
    applied.value = false;
    reports.value = null;
    problem.value = '';
}

function refresh(): void {
    readMode();
    if (applied.value) {
        apply();
    }
}

const ratio = (value: number | null): string =>
    value === null ? 'not measured' : value.toFixed(2);
const verdict = (passes: boolean | null): string =>
    passes === null ? 'not measured' : passes ? 'yes' : 'no';

let unsubscribe: (() => void) | null = null;

onMounted(() => {
    readMode();
    unsubscribe = subscribeAppearance(refresh);
});

// Before the unmount, not after: by `onUnmounted` the template ref is already null, and the
// sheet would stay on the document with nothing left to take it off.
onBeforeUnmount(() => {
    unsubscribe?.();
    unsubscribe = null;
    if (preview.value !== null) {
        clearAccent(preview.value);
    }
});
</script>

<template>
    <div class="grid gap-4">
        <div class="flex flex-wrap items-center gap-3">
            <Label for="accent-colour">Accent colour</Label>
            <input
                id="accent-colour"
                type="color"
                :value="colour"
                data-testid="accent-colour"
                @input="onColour"
            />
            <span class="font-mono text-xs">{{ colour }}</span>
            <Button size="sm" variant="outline" :disabled="!applied" @click="clear">Clear</Button>
        </div>

        <div
            id="accent-preview"
            ref="preview"
            data-testid="accent-preview"
            class="grid gap-3 rounded-lg border p-4"
        >
            <div class="flex flex-wrap items-center gap-3">
                <Button>Book the service</Button>
                <Badge tone="info">Waiting for a part</Badge>
                <a class="text-primary underline" href="#accent-preview" @click.prevent
                    >The job card</a
                >
                <Label>
                    <Checkbox v-model="ticked" />
                    Call before pick-up
                </Label>
            </div>
        </div>

        <p v-if="problem" class="text-destructive text-sm" role="alert">{{ problem }}</p>
        <p v-else-if="!applied" class="text-muted-foreground text-sm">
            No accent applied: the preview draws the theme's own primary.
        </p>

        <template v-if="report">
            <p class="text-sm" data-testid="accent-verdict">
                {{ dark ? 'Dark' : 'Light' }} mode:
                {{
                    report.ok
                        ? 'every reading and every enforced entry passes.'
                        : 'a reading or an enforced entry fails. The colour is applied as given.'
                }}
            </p>
            <Table data-testid="accent-roles">
                <TableHeader>
                    <TableRow>
                        <TableHead>Role</TableHead>
                        <TableHead>Value</TableHead>
                        <TableHead>Adjusted</TableHead>
                        <TableHead>Readings</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    <TableRow v-for="role in report.roles" :key="role.token">
                        <TableCell class="font-mono text-xs">{{ role.token }}</TableCell>
                        <TableCell class="font-mono text-xs">{{ role.value }}</TableCell>
                        <TableCell>{{ role.adjusted ? 'yes' : 'no' }}</TableCell>
                        <TableCell class="text-xs">
                            <span v-if="role.readings.length === 0">none</span>
                            <span v-for="each in role.readings" :key="each.against" class="block"
                                >{{ each.ratio.toFixed(2) }} against {{ each.against }} (at least
                                {{ each.min }}, {{ each.passes ? 'passes' : 'fails' }})</span
                            >
                        </TableCell>
                    </TableRow>
                </TableBody>
            </Table>
            <Table data-testid="accent-entries">
                <TableHeader>
                    <TableRow>
                        <TableHead>Entry</TableHead>
                        <TableHead>Site</TableHead>
                        <TableHead>Ratio</TableHead>
                        <TableHead>Min</TableHead>
                        <TableHead>Enforced</TableHead>
                        <TableHead>Passes</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    <TableRow v-for="entry in report.entries" :key="`${entry.kind}-${entry.index}`">
                        <TableCell class="font-mono text-xs"
                            >{{ entry.ink }} on {{ entry.ground }}</TableCell
                        >
                        <TableCell class="text-xs">{{ entry.site ?? '' }}</TableCell>
                        <TableCell>{{ ratio(entry.ratio) }}</TableCell>
                        <TableCell>{{ entry.min }}</TableCell>
                        <TableCell>{{ entry.enforced ? 'yes' : 'no' }}</TableCell>
                        <TableCell>{{ verdict(entry.passes) }}</TableCell>
                    </TableRow>
                </TableBody>
            </Table>
        </template>
    </div>
</template>

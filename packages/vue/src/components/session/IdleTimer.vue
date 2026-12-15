<script setup lang="ts">
import type { ElementPassThrough } from '../../lib/passThrough';
import { SESSION_LABELS } from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { computed } from 'vue';
import { IDLE_TIMER_ORANGE_MS, formatIdleRemaining } from '../../lib/sessionMonitor';

/**
 * A small chip that counts down to the sign-out after inactivity. It takes the time left as a
 * prop and draws it; the monitor that owns the clock is the application's (state enters by
 * props, leaves by events), so there is no timer, no injection and no event here.
 *
 * The ownership rule is ADR 0017.
 *
 * The number is whole minutes while a minute or more is left and seconds in the last one
 * (`formatIdleRemaining` decides, this only draws it). From `IDLE_TIMER_ORANGE_MS` (five
 * minutes, inclusive) the chip turns to the warning tone. `collapsed` stacks the unit under the
 * number, for a narrow rail.
 *
 * COLOUR. Roles only, no `dark:` branch:
 * - resting: a 40% `--muted` wash inside a `--border` hairline with `--muted-foreground` ink,
 *   the shape the pager's hint already ships;
 * - warning: a 10% `--warning` wash, a 40% `--warning` edge and `--warning-on-wash` ink. The
 *   wash is an sRGB alpha, never a `color-mix`, because the gate measures an sRGB composite.
 *
 * GROUND. The chip does not know what it sits on, so it promises a measured floor instead of
 * naming a ground. Measured with the tokens package's own `wash` and `contrastRatio`, in house
 * order (kingfisher light, kingfisher dark, graphite light, graphite dark, noix light, noix
 * dark):
 * - warning ink over `--background`: 6.94 10.25 6.96 9.05 6.96 9.52; over `--card`: 6.94 8.89
 *   6.96 8.25 6.96 8.54. Both are gated pairs in the contract (4.5:1), so the warning chip
 *   may sit on the page or on a card.
 * - resting ink over `--background`: 4.57 7.04 5.41 7.20 5.34 7.69; over `--card`: 4.57 6.50
 *   5.41 6.80 5.34 7.21; over `--sidebar`: 4.46 6.50 5.22 6.80 5.19 7.21. The sidebar's 4.46
 *   (kingfisher light) is the one reading under 4.5:1. It is inherited from the pager's hint
 *   and recorded in the contract as an unenforced pair, a palette decision left to the
 *   decision that owns it; the resting chip is within AA on the page and on a card.
 */
const props = defineProps<
    {
        /** Milliseconds until the client deadline. */
        remainingMs: number;
        /** Puts the unit under the number instead of beside it. */
        collapsed?: boolean;
        /** The warning look from this many milliseconds on. `IDLE_TIMER_ORANGE_MS` when absent. */
        warnFromMs?: number;
    } & /* @vue-ignore */ ElementPassThrough
>();

const labels = useFamilyLabels(SESSION_LABELS);

const warn = computed(() => props.remainingMs <= (props.warnFromMs ?? IDLE_TIMER_ORANGE_MS));
const shown = computed(() => formatIdleRemaining(props.remainingMs));
const unit = computed(() =>
    shown.value.unit === 'minutes' ? labels.value.idleTimerMinutes : labels.value.idleTimerSeconds,
);
</script>

<template>
    <div
        data-slot="idle-timer"
        data-testid="idle-timer"
        role="timer"
        :title="labels.idleTimerTitle"
        :data-tone="warn ? 'warning' : 'resting'"
        :data-collapsed="props.collapsed ? 'true' : 'false'"
        :class="[
            'inline-flex items-center justify-center rounded-md border px-2 py-1 text-xs tabular-nums',
            props.collapsed ? 'flex-col gap-0 leading-tight' : 'gap-1',
            warn
                ? 'border-warning/40 bg-warning/10 text-warning-on-wash'
                : 'border-border bg-muted/40 text-muted-foreground',
        ]"
    >
        <span class="sr-only">{{ labels.idleTimerPrefix }}</span>
        <span data-testid="idle-timer-value" class="font-semibold">{{ shown.value }}</span>
        <span data-testid="idle-timer-unit">{{ unit }}</span>
    </div>
</template>

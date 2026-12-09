<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import {
    computed,
    nextTick,
    getCurrentInstance,
    onBeforeUnmount,
    onMounted,
    ref,
    useAttrs,
    watch,
} from 'vue';
import { formatLabel, formatTimerElapsed, timerElapsedMs } from '@noix-dev/brix-core';
import { cn } from '../../lib/cn';
import { useLinkDoor } from '../../lib/routerLink';
import { useUiLabels } from '../../labels';
import { stateToneClasses, stateToneEdgeClasses } from '../badge';
import { PauseIcon, PlayIcon, SquareIcon } from '../icon';
import type { TimerChipState } from './types';

/**
 * A chip with a running clock for a piece of work, and pause and stop. It is the session
 * family's idle-timer chip's sibling and shares its look and nothing else: that one counts down
 * to a sign-out from a monitor, this one counts up from a start time the caller owns. State,
 * start time and earlier time all enter by props and leave by events; the chip never changes
 * `state` itself, so the time survives a reload and a second tab.
 *
 * CLOCK. While `state` is `running` and the tab is visible, a one-second interval re-reads
 * `Date.now()`. The shown time is always `timerElapsedMs` over that reading (timestamps, never
 * counted ticks), so a throttled or sleeping tab cannot make it drift. The interval stops while
 * the tab is hidden, on leaving `running` and on unmount; on return the chip shows the true time
 * at once.
 *
 * STATES. Running is the info tone: a pulsing dot (still under reduced motion), the time, the
 * label and the controls. Paused is the resting ground: a pause glyph in place of the dot, the
 * time, the word "Paused", the label and the controls. Idle is the start button. A control is
 * drawn only when its listener is given: `pause` while running, `resume` while paused, `stop`
 * while running or paused, `start` while idle; idle with no `start` listener draws nothing
 * visible.
 *
 * ANNOUNCEMENTS. The chip is a `role="timer"`, which is not live, so a tick is never read. A
 * persistent polite status region beside it says "Timer running", "Timer paused" or "Timer
 * stopped" once per change of `state` after the mount, and stays mounted when the chip turns into
 * the start button, so the last of those is heard.
 *
 * The attributes you pass and `class` land on the root.
 */
defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<{
        /** What the timer is doing. The caller owns it. */
        state?: TimerChipState;
        /** When the current running span began, as a `Date` or epoch milliseconds. */
        startedAt?: Date | number;
        /** Milliseconds from earlier running spans. */
        elapsed?: number;
        /** What is tracked, in the chip and in its name: "Job #1042". */
        label?: string;
        /** Makes the label a link to this destination. */
        to?: string;
        /** `seconds` prints `h:mm:ss`, `minutes` prints `h:mm`. */
        precision?: 'seconds' | 'minutes';
        class?: HTMLAttributes['class'];
    }>(),
    { state: 'idle', elapsed: 0, precision: 'seconds' },
);

const emit = defineEmits<{
    /** The start button was pressed (the chip is idle). */
    start: [];
    /** The pause button was pressed (the chip is running). */
    pause: [];
    /** The resume button was pressed (the chip is paused). */
    resume: [];
    /** The stop button was pressed (the chip is running or paused). */
    stop: [];
}>();

const labels = useUiLabels();
const door = useLinkDoor();
const attrs = useAttrs();
const instance = getCurrentInstance();

/** A listener is read from the vnode: `defineEmits` alone cannot say whether one was given. */
function listened(name: 'onStart' | 'onPause' | 'onResume' | 'onStop'): boolean {
    const given = instance?.vnode.props;
    return Boolean(given && (given[name] || given[`${name}Once`]));
}

const now = ref(Date.now());
let interval: ReturnType<typeof setInterval> | undefined;

function halt(): void {
    if (interval !== undefined) clearInterval(interval);
    interval = undefined;
}

/** Re-reads the clock and (re)starts the interval when the chip runs in a visible tab. */
function sync(): void {
    halt();
    if (props.state !== 'running') return;
    now.value = Date.now();
    if (document.visibilityState !== 'visible') return;
    interval = setInterval(() => {
        now.value = Date.now();
    }, 1000);
}

onMounted(() => {
    document.addEventListener('visibilitychange', sync);
    sync();
});
onBeforeUnmount(() => {
    document.removeEventListener('visibilitychange', sync);
    halt();
});
const startedMs = computed(() =>
    props.startedAt instanceof Date ? props.startedAt.getTime() : props.startedAt,
);
watch(() => [props.state, startedMs.value], sync);

const root = ref<HTMLElement | null>(null);
// The control the keyboard last rested on, so a swap that removes it can hand the focus on. It
// is cleared when focus leaves the chip; removing a focused element fires no such event.
let focused: 'stop' | 'start' | null = null;
function noteFocus(event: FocusEvent): void {
    const slot = (event.target as HTMLElement).getAttribute('data-slot');
    focused = slot === 'timer-chip-stop' ? 'stop' : slot === 'timer-chip-start' ? 'start' : null;
}
const clearFocus = () => {
    focused = null;
};
watch(
    () => props.state,
    async () => {
        const had = focused;
        focused = null;
        await nextTick();
        const active = document.activeElement;
        if (!had || (active && active !== document.body)) return;
        const find = (slot: string) =>
            root.value?.querySelector<HTMLElement>(`[data-slot="timer-chip-${slot}"]`);
        const next =
            had === 'stop' ? find('start') : (find('pause') ?? find('resume') ?? find('stop'));
        next?.focus();
    },
    { flush: 'pre' },
);

const status = ref('');
watch(
    () => props.state,
    (state) => {
        status.value =
            state === 'running'
                ? labels.value.timerChipAnnounceRunning
                : state === 'paused'
                  ? labels.value.timerChipAnnouncePaused
                  : labels.value.timerChipAnnounceStopped;
    },
);

const time = computed(() =>
    formatTimerElapsed(
        timerElapsedMs({
            state: props.state,
            startedAt: props.startedAt,
            elapsed: props.elapsed,
            now: now.value,
        }),
        props.precision,
    ),
);

/** The hour and minute the running span began, in the page's language. */
function startedTime(): string {
    const at = props.startedAt === undefined ? now.value : props.startedAt;
    const date = new Date(at);
    const when = Number.isFinite(date.getTime()) ? date : new Date(now.value);
    const options: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit' };
    try {
        return new Intl.DateTimeFormat(document.documentElement.lang || undefined, options).format(
            when,
        );
    } catch {
        return new Intl.DateTimeFormat(undefined, options).format(when);
    }
}

const name = computed(() => {
    const l = labels.value;
    if (props.state === 'running') {
        return props.label
            ? formatLabel(l.timerChipRunning, { label: props.label, time: startedTime() })
            : formatLabel(l.timerChipRunningUnnamed, { time: startedTime() });
    }
    return props.label
        ? formatLabel(l.timerChipPausedName, { label: props.label })
        : l.timerChipPausedUnnamed;
});

/** Read per render: a listener is no reactive source, so nothing may cache these. */
const controls = () => ({
    toggle:
        (props.state === 'running' && listened('onPause')) ||
        (props.state === 'paused' && listened('onResume')),
    stop: props.state !== 'idle' && listened('onStop'),
});
const hasControls = () => controls().toggle || controls().stop;

const labelTag = () => (props.to ? door(props.to).is : 'span');
const labelBind = () => (props.to ? door(props.to).bind : {});

const ROOT = 'inline-flex max-w-full';
const CHIP =
    'inline-flex h-[26px] max-w-full items-center gap-1.5 rounded-md border text-xs leading-4 tabular-nums';
const RESTING = 'border-border bg-muted/40 text-muted-foreground';
const START =
    'ps-[7px] pe-[9px] border-border bg-background font-medium text-foreground cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
const TIME = 'font-semibold';
const DOT = 'size-[7px] shrink-0 rounded-full bg-primary motion-safe:animate-pulse';
const LABEL = 'max-w-[16ch] truncate rounded-[3px] text-inherit';
const LINK =
    'underline underline-offset-2 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
const CONTROLS = 'inline-flex gap-px';
const CONTROL =
    'grid size-5 place-items-center rounded-sm bg-transparent text-current hover:bg-foreground/10 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-50';
const ICON = 'size-3';
</script>

<template>
    <div
        ref="root"
        v-bind="attrs"
        data-slot="timer-chip"
        :data-state="props.state"
        :class="cn(ROOT, props.class)"
        @focusin="noteFocus"
        @focusout="clearFocus"
    >
        <span
            v-if="props.state !== 'idle'"
            role="timer"
            :aria-label="name"
            :class="
                cn(
                    CHIP,
                    'ps-2',
                    hasControls() ? 'pe-[3px]' : 'pe-2',
                    props.state === 'running'
                        ? [stateToneEdgeClasses.info, stateToneClasses.info]
                        : RESTING,
                )
            "
        >
            <span
                v-if="props.state === 'running'"
                data-slot="timer-chip-dot"
                aria-hidden="true"
                :class="DOT"
            />
            <PauseIcon v-else :class="cn(ICON, 'shrink-0')" />
            <span
                data-slot="timer-chip-time"
                :class="cn(TIME, props.state === 'paused' && 'text-foreground')"
                >{{ time }}</span
            >
            <span v-if="props.state === 'paused'">{{ labels.timerChipPausedWord }}</span>
            <component
                :is="labelTag()"
                v-if="props.label"
                v-bind="labelBind()"
                data-slot="timer-chip-label"
                :class="cn(LABEL, props.to ? LINK : undefined)"
                >{{ props.label }}</component
            >
            <span v-if="hasControls()" data-slot="timer-chip-controls" :class="CONTROLS">
                <button
                    v-if="controls().toggle"
                    type="button"
                    :data-slot="
                        props.state === 'running' ? 'timer-chip-pause' : 'timer-chip-resume'
                    "
                    :aria-label="
                        props.state === 'running' ? labels.timerChipPause : labels.timerChipResume
                    "
                    :class="CONTROL"
                    @click="props.state === 'running' ? emit('pause') : emit('resume')"
                >
                    <PauseIcon v-if="props.state === 'running'" :class="ICON" />
                    <PlayIcon v-else :class="ICON" />
                </button>
                <button
                    v-if="controls().stop"
                    type="button"
                    data-slot="timer-chip-stop"
                    :aria-label="labels.timerChipStop"
                    :class="CONTROL"
                    @click="emit('stop')"
                >
                    <SquareIcon :class="ICON" />
                </button>
            </span>
        </span>
        <button
            v-else-if="listened('onStart')"
            type="button"
            data-slot="timer-chip-start"
            :class="cn(CHIP, START)"
            @click="emit('start')"
        >
            <PlayIcon :class="cn(ICON, 'shrink-0')" />{{ labels.timerChipStart }}
        </button>
        <span data-slot="timer-chip-status" role="status" aria-live="polite" class="sr-only">{{
            status
        }}</span>
    </div>
</template>

<script setup lang="ts">
import type { ElementPassThrough, PlainButtonPassThrough } from '../../lib/passThrough';
import type { FunctionalComponent } from 'vue';
import {
    computed,
    h,
    mergeProps,
    nextTick,
    onBeforeUnmount,
    onMounted,
    ref,
    useAttrs,
    useId,
    watch,
} from 'vue';
import {
    TIMER_CHIP_LABELS,
    formatLabel,
    formatTimerElapsed,
    timerElapsedMs,
} from '@noix-dev/brix-core';
import { cn } from '../../lib/cn';
import { useListened } from '../../lib/listened';
import { useLinkDoor } from '../../lib/routerLink';
import { useFamilyLabels } from '../../lib/familyLabels';
import { usePageLanguage } from '../../lib/pageLanguage';
import { stateToneClasses, stateToneEdgeClasses } from '../badge';
import { refuseKey, refusePointer, refusePress } from '../button/busy';
import { PauseIcon, PlayIcon, SquareIcon } from '../icon';
import { Spinner } from '../spinner';
import { Tooltip } from '../tooltip';
import { timerControlOf, timerSuccessor, trackPointer } from './focusHandoff';
import type { TimerControl } from './focusHandoff';
import type { TimerChipProps } from './props';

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
 * stopped" once per change of `state` after the mount, and "Stopping…" when `stopping` turns on. It
 * stays mounted when the chip turns into the start button, so "Timer stopped" is heard. A chip its
 * caller takes off the page says nothing: it cannot tell a stop from a page left meanwhile. So
 * after a stop keep it mounted with `state="idle"`, which draws nothing visible without a `start` listener,
 * or say it yourself.
 *
 * FOCUS. Pause and resume are one button whose name and glyph switch, so focus stays on it. When
 * a change of `state` removes the control the keyboard rested on, and focus fell to the page
 * body, the chip hands it on: stop to start or the toggle, start to the toggle or stop, the
 * toggle (a `pause` given without `resume`, or the reverse) to stop or start, and the label, linked
 * or cut, to start. Focus elsewhere on the page is left alone, and a control that stays keeps being
 * tracked.
 *
 * NAME. The running chip names its label and the time its current span began, in the
 * page's language: the provided one (`createUiLanguage`), else `<html lang>` once mounted
 * (German when it is empty or a tag `Intl` refuses, as the sparkline's number format and the date
 * components do). After a resume that is when the last span began.
 *
 * CONTROL NAMES. On a chip with a `label` the pause, resume and stop buttons name it, in their name
 * and their tooltip ("Stop the timer for Job #1042", the `timerChip…For` labels); without one they
 * keep the plain words (`timerChipStop` and its siblings). An application that worded a plain one
 * and left its `…For` at the default keeps its own words on a labelled chip too, one button at a
 * time, until it words the `…For`; one that lays its own plain word over a whole catalogue gets the
 * catalogue's `…For`, and words that as well.
 *
 * LABEL. It is cut at 16 characters' width. While it is cut, and only then, a tooltip shows all of
 * it on hover and on keyboard focus: a plain label is then a tab stop and a tap opens the tooltip,
 * while a link keeps its own press and its tap follows it. The label finds its own direction
 * (`dir="auto"`), so a name in another script than the page's keeps its beginning.
 *
 * STOPPING. The caller turns `stopping` on with its request and off with the answer. The stop
 * button then holds a spinner at full strength, is `aria-busy` and `aria-disabled`, keeps its name
 * and its focus and refuses every press; pause and resume are refused as well, their glyph faded
 * and their focus ring whole, because a pause that arrives after a stop is a race. The clock keeps
 * running, which is true until the stop has happened. Under reduced motion the still spinner is
 * joined by the word "Stopping…", in place of "Paused" on a paused chip. `stopping` turned off
 * with the timer still there is a stop that failed: the square returns, the focus stays and the
 * status says "Timer running" or "Timer paused" again; the reason is the caller's to say. Keep
 * `stopping` on until the new `state` is there, or the chip says so just before "Timer stopped".
 *
 * TOOLTIPS. Pause, resume and stop each show their name in a tooltip, and stop shows `stopHint` on
 * a second line. While stopping, stop's first line reads "Stopping…". The tooltips are for the
 * eye: each button keeps its `aria-label`, and the hint reaches assistive technology through a
 * hidden element the stop button's `aria-describedby` names whether or not the tooltip is open, so
 * the open tooltip is not added and the name and the hint are each heard once. They open on hover
 * and on keyboard focus only: a tap opens none, on a refused control either, and nor does a focus
 * the chip hands on after a pointer press.
 *
 * LISTENERS. They are read at render, and Vue does not render a component again for a change
 * in its listeners alone: one that appears or goes away with no other prop changing shows at the
 * chip's next render.
 *
 * The attributes you pass and `class` land on the root.
 */
defineOptions({ inheritAttrs: false });

const props = withDefaults(defineProps<TimerChipProps & /* @vue-ignore */ ElementPassThrough>(), {
    state: 'idle',
    elapsed: 0,
    precision: 'seconds',
    stopping: false,
});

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

const labels = useFamilyLabels(TIMER_CHIP_LABELS);
const door = useLinkDoor();
const attrs = useAttrs();
const listened = useListened();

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
let focused: TimerControl | null = null;
const pointer = trackPointer();
function noteFocus(event: FocusEvent): void {
    focused = timerControlOf(event.target as Element);
}
const clearFocus = () => {
    focused = null;
};
watch(
    () => props.state,
    async () => {
        const had = focused;
        await nextTick();
        const el = root.value;
        const active = document.activeElement;
        // The control stayed (the toggle, or stop through an outside pause): keep tracking it.
        if (el && active && el.contains(active)) {
            focused = timerControlOf(active);
            return;
        }
        focused = null;
        if (!had || !el || (active && active !== document.body)) return;
        pointer.hand(timerSuccessor(el, had));
    },
    { flush: 'pre' },
);

/** Whether a stop is under way: `stopping` means nothing on an idle chip. */
const stoppingNow = computed(() => props.stopping && props.state !== 'idle');
/** The hint's words, or `null` for none: a blank hint is no hint. */
const hint = computed(() => (props.stopHint?.trim() ? props.stopHint : null));
const hintId = useId();

const status = ref('');
// One key for what is said, so a stop that ends says the state it ended in, once: stopped, or
// running or paused again.
watch(
    () => (stoppingNow.value ? 'stopping' : props.state),
    (now) => {
        status.value = {
            running: labels.value.timerChipAnnounceRunning,
            paused: labels.value.timerChipAnnouncePaused,
            idle: labels.value.timerChipAnnounceStopped,
            stopping: labels.value.timerChipStopping,
        }[now];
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

// The provided language, else the document's once the chip has mounted.
const pageLanguage = usePageLanguage();

/** The hour and minute the running span began, in the page's language. */
function startedTime(): string {
    const at = props.startedAt === undefined ? now.value : props.startedAt;
    const date = new Date(at);
    const when = Number.isFinite(date.getTime()) ? date : new Date(now.value);
    const options: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit' };
    // German when the page language is empty or a tag `Intl` refuses, as the sparkline's number
    // format and the date components do.
    try {
        return new Intl.DateTimeFormat(pageLanguage.value || 'de', options).format(when);
    } catch {
        return new Intl.DateTimeFormat('de', options).format(when);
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

/** The plain name of a control; `…For` beside it is the one that takes the label. */
type ControlLabel = 'timerChipPause' | 'timerChipResume' | 'timerChipStop';
/**
 * What a control is called: with a `label` the words that name it, unless the application worded
 * only the plain ones, whose wording is then kept.
 */
function controlName(plain: ControlLabel): string {
    const l = labels.value;
    const named = `${plain}For` as const;
    const plainOnly =
        l[plain] !== TIMER_CHIP_LABELS[plain] && l[named] === TIMER_CHIP_LABELS[named];
    return props.label && !plainOnly ? formatLabel(l[named], { label: props.label }) : l[plain];
}

/** What pause and resume are called, in their name and their tooltip. */
const toggleName = computed(() =>
    controlName(props.state === 'running' ? 'timerChipPause' : 'timerChipResume'),
);
const stopName = computed(() => controlName('timerChipStop'));
/** The first line of stop's tooltip. */
const stopTip = computed(() =>
    stoppingNow.value ? labels.value.timerChipStopping : stopName.value,
);

/** Read per render: a listener is no reactive source, so nothing may cache these. */
const controls = () => ({
    toggle:
        (props.state === 'running' && listened('onPause')) ||
        (props.state === 'paused' && listened('onResume')),
    stop: props.state !== 'idle' && listened('onStop'),
});
const hasControls = () => controls().toggle || controls().stop;

/** The label's link, or `null` for plain text. */
const labelLink = () => door(props.to);
const labelTag = () => labelLink()?.is ?? 'span';
const labelBind = () => {
    const link = labelLink();
    return link === null ? {} : { ...link.bind, ...link.on };
};

const ROOT = 'inline-flex max-w-full';
const CHIP =
    'inline-flex h-[26px] max-w-full items-center gap-1.5 rounded-md border text-xs leading-4 tabular-nums';
const RESTING = 'border-border bg-muted/40 text-muted-foreground';
const START =
    'ps-[7px] pe-[9px] border-border bg-background font-medium text-foreground cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
const TIME = 'font-semibold';
const DOT = 'size-[7px] shrink-0 rounded-full bg-info motion-safe:animate-pulse';
const LABEL = 'max-w-[16ch] truncate rounded-[3px] text-inherit';
const LINK =
    'underline underline-offset-2 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
const LABEL_FOCUS =
    'outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
const CONTROLS = 'inline-flex gap-px';
const CONTROL =
    'grid size-5 place-items-center rounded-sm bg-transparent text-current hover:bg-foreground/10 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:opacity-50';
const CONTROL_BUSY = 'cursor-progress hover:bg-transparent';
// Refused while stopping. The fade is on the glyph, never on the button, whose ring it would halve.
const CONTROL_REFUSED = 'cursor-not-allowed hover:bg-transparent';
const GLYPH_REFUSED = 'opacity-50';
const ICON = 'size-3';
// The words never wrap; in a narrow box the label gives way. Not on the chip, whose tooltips would
// inherit it when they are drawn in place.
const WORD = 'whitespace-nowrap';
const STOPPING_WORD = 'hidden motion-reduce:inline';
const PAUSED_WORD_STOPPING = 'motion-reduce:hidden';
const TIP_NAME = 'block font-bold';
const TIP_HINT = 'block font-normal';

/** The busy button's guard: a refused press ends at the button, ahead of every listener on it. */
const GUARD = {
    onClickCapture: refusePress,
    onAuxclickCapture: refusePress,
    onKeydownCapture: refuseKey,
    onPointerdownCapture: refusePointer,
};

/** What was last behind a control's press, ahead of the guard. */
const TRACK = {
    onPointerdownCapture: pointer.down,
    onMousedownCapture: pointer.down,
    onKeydownCapture: pointer.key,
};

/**
 * A control inside its tooltip. The tooltip hears its focus only when no pointer is behind it. The tooltip adds its own id to the `aria-describedby` of its
 * trigger while it is open; the button leaves that out, because the tooltip repeats the button's
 * name and the hint, and writes the hint's own hidden element instead.
 */
const ControlButton: FunctionalComponent<
    PlainButtonPassThrough & {
        dataSlot: string;
        label: string;
        describedBy?: string;
        refused: boolean;
        busy?: boolean;
    }
> = (own, { attrs: given, slots }) => {
    const { onFocus, ...others } = given;
    return h(
        'button',
        mergeProps(others, TRACK, {
            type: 'button',
            'aria-label': own.label,
            'aria-describedby': own.describedBy,
            'aria-disabled': own.refused ? 'true' : undefined,
            'aria-busy': own.busy ? 'true' : undefined,
            ...(own.refused ? GUARD : {}),
            onFocus: (event: FocusEvent) => {
                if (pointer.focused()) return;
                for (const listener of [onFocus].flat() as (
                    ((e: FocusEvent) => void) | undefined
                )[])
                    listener?.(event);
            },
        }),
        slots.default?.(),
    );
};
ControlButton.inheritAttrs = false;
ControlButton.props = ['label', 'describedBy', 'refused', 'busy'];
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
            <span
                v-if="stoppingNow"
                data-slot="timer-chip-stopping"
                :class="cn(WORD, STOPPING_WORD)"
                >{{ labels.timerChipStopping }}</span
            >
            <span
                v-if="props.state === 'paused'"
                :class="cn(WORD, stoppingNow && PAUSED_WORD_STOPPING)"
                >{{ labels.timerChipPausedWord }}</span
            >
            <Tooltip
                v-if="props.label"
                as="label"
                only-when-truncated
                :open-on-press="labelLink() === null"
            >
                <template #trigger>
                    <component
                        :is="labelTag()"
                        v-bind="labelBind()"
                        data-slot="timer-chip-label"
                        dir="auto"
                        :class="cn(LABEL, labelLink() ? LINK : LABEL_FOCUS)"
                        >{{ props.label }}</component
                    >
                </template>
                <template #content>{{ props.label }}</template>
            </Tooltip>
            <span v-if="hasControls()" data-slot="timer-chip-controls" :class="CONTROLS">
                <Tooltip v-if="controls().toggle">
                    <template #trigger>
                        <ControlButton
                            :data-slot="
                                props.state === 'running' ? 'timer-chip-pause' : 'timer-chip-resume'
                            "
                            :label="toggleName"
                            :refused="stoppingNow"
                            :class="cn(CONTROL, stoppingNow && CONTROL_REFUSED)"
                            @click="props.state === 'running' ? emit('pause') : emit('resume')"
                        >
                            <PauseIcon
                                v-if="props.state === 'running'"
                                :class="cn(ICON, stoppingNow && GLYPH_REFUSED)"
                            />
                            <PlayIcon v-else :class="cn(ICON, stoppingNow && GLYPH_REFUSED)" />
                        </ControlButton>
                    </template>
                    <template #content>{{ toggleName }}</template>
                </Tooltip>
                <template v-if="controls().stop">
                    <Tooltip>
                        <template #trigger>
                            <ControlButton
                                data-slot="timer-chip-stop"
                                :label="stopName"
                                :described-by="hint === null ? undefined : hintId"
                                :refused="stoppingNow"
                                :busy="stoppingNow"
                                :class="cn(CONTROL, stoppingNow && CONTROL_BUSY)"
                                @click="emit('stop')"
                            >
                                <Spinner v-if="stoppingNow" :class="ICON" />
                                <SquareIcon v-else :class="ICON" />
                            </ControlButton>
                        </template>
                        <template #content>
                            <template v-if="hint === null">{{ stopTip }}</template>
                            <template v-else>
                                <span :class="TIP_NAME">{{ stopTip }}</span>{{ ' '
                                }}<span :class="TIP_HINT">{{ hint }}</span>
                            </template>
                        </template>
                    </Tooltip>
                    <span
                        v-if="hint !== null"
                        :id="hintId"
                        hidden
                        data-slot="timer-chip-stop-hint"
                        >{{ hint }}</span
                    >
                </template>
            </span>
        </span>
        <button
            v-else-if="listened('onStart')"
            type="button"
            data-slot="timer-chip-start"
            :class="cn(CHIP, START)"
            v-bind="TRACK"
            @focus="pointer.focused()"
            @click="emit('start')"
        >
            <PlayIcon :class="cn(ICON, 'shrink-0')" />{{ labels.timerChipStart }}
        </button>
        <span data-slot="timer-chip-status" role="status" aria-live="polite" class="sr-only">{{
            status
        }}</span>
    </div>
</template>

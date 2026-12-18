<script setup lang="ts">
import {
    NUMERIC_KEYPAD_LABELS,
    claimHardwareKeys,
    formatLabel,
    keypadKeyOf,
} from '@noix-dev/brix-core';
import type { NumericKeypadLabels } from '@noix-dev/brix-core';
import {
    computed,
    onActivated,
    onBeforeUnmount,
    onDeactivated,
    onMounted,
    reactive,
    ref,
    useAttrs,
    useId,
    useSlots,
    watch,
} from 'vue';
import type { HTMLAttributes } from 'vue';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import type { ElementPassThrough } from '../../lib/passThrough';
import { buttonVariants } from '../button';
import { reasonButtonClass, refuseKey, refusePointer, refusePress } from '../button/busy';
import Spinner from '../spinner/Spinner.vue';
import {
    NUMERIC_KEYPAD,
    NUMERIC_KEYPAD_ACTION,
    NUMERIC_KEYPAD_GLYPH,
    NUMERIC_KEYPAD_KEY,
    NUMERIC_KEYPAD_PRESSED,
    NUMERIC_KEYPAD_SPINNER,
    NUMERIC_KEYPAD_STATUS,
    NUMERIC_KEYPAD_SUBMIT,
} from './numericKeypadClasses';

/**
 * An on-screen number pad: twelve keys in a 3 x 4 grid, 1 to 9, then backspace, 0 and OK, that
 * type a string of digits, for a touch screen with no keyboard. It has no display of its own:
 * pair it with an `Input` (with `inputmode="none"`) or a `PinField` with `interactive` off on the
 * same model.
 *
 * THE VALUE. A digit key appends its digit to the model as it stands, letters and all (the caller
 * validates), and backspace takes the last character; nothing else rewrites the model. With
 * `maxLength`, a digit that would make the value longer is refused: the key still flashes
 * pressed and nothing is emitted. A value longer than `maxLength` given from outside is left
 * alone. OK emits `submit` with the value; below `minLength` (1 by default) it is unavailable:
 * `aria-disabled`, focusable and in the arrow order, faded as a button disabled with a reason is,
 * its ring whole, and described by a hidden `numericKeypadMinimum` (no tooltip: the caller's
 * visible copy says it for sight).
 *
 * THE PRESS. A key under a primary pointer, or the focused key under Enter or Space, takes
 * `data-pressed`: it inverts (`--background` on `--foreground`) and settles 2% smaller where
 * motion is allowed, for as long as it is held and for at least 120ms, so a quick tap still shows.
 * It acts on the click. A held Enter presses once; backspace does not repeat.
 *
 * KEYBOARD. The pad is one tab stop: the key focused last, `1` at first. The arrows move between
 * the keys in the drawn grid and clamp at its edges; Home and End go to the first and the last key
 * of the row, with Ctrl to `1` and to the last key. An arrow, Home or End with Alt or Meta is left
 * to the browser. The grid is drawn left to right in every reading direction (`dir="ltr"`).
 *
 * BUSY AND DISABLED. `busy` keeps every key at full strength and focusable with `aria-disabled`,
 * refuses every press (a click, a middle click, Enter, Space, the pointer going down) and draws a
 * `Spinner` on OK, which carries `aria-busy` as the group does. `disabled` disables every key
 * natively (the recipe's fade, out of the tab order) and wins over `busy`.
 *
 * NAME AND ANNOUNCEMENT. The group is named `numericKeypadGroup` unless the caller gives an
 * `aria-label` or an `aria-labelledby` (name it after the field it fills). A polite live region
 * inside it says `numericKeypadCount` after every change of the value, never the digit, and
 * nothing at mount.
 *
 * HARDWARE KEYS. With `hardwareKeys` (on by default) the pad takes a keyboard's keys while it is
 * mounted, enabled and not busy, by core's `keypadKeyOf`: a digit (a separate number pad's with
 * Num Lock on) appends and flashes its key, Backspace takes the last digit and flashes backspace,
 * Delete clears the value, and Enter presses OK when it is available. A key pressed in a field, on
 * a button or a link elsewhere, on a focused widget elsewhere (a tree's row, a grid's cell, an
 * option, a menu's row, anything in the tab order by its `tabindex`), with Ctrl, Meta or Alt,
 * while a modal the pad is not in is open, or already prevented is left alone, and so is every key
 * while nobody can see the pad (`hidden`, `display: none`, or out of the document); a key the pad
 * acts on, a refused digit included, is prevented. Of several pads on a page, the one that began
 * to take keys last takes them: mounted, switched on, enabled, no longer busy or brought back
 * from a `<KeepAlive>` cache, last. A disabled or busy pad holds no claim and gives the keys back
 * to the pad before it.
 *
 * THE ACTION SLOT. `#action` is drawn in OK's cell instead of OK, given `{ value, ready }`
 * (`ready` once the value reaches `minLength`); the pad then emits no `submit`.
 *
 * Attributes and listeners land on the group, before its own `role`, `dir`, `aria-busy` and
 * `data-slot`; the keys' own listeners are on the keys.
 *
 * @slot action { value: string; ready: boolean } - Drawn in OK's cell instead of OK: the caller's
 * own control, which then owns the submit.
 */

defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<
        {
            /** The digits typed so far. `''` by default. */
            modelValue?: string;
            /** Digits that would make the value longer than this are refused. No limit when left out. */
            maxLength?: number;
            /** OK stays unavailable while the value is shorter than this. 1 by default. */
            minLength?: number;
            /** Disables every key: faded, out of the tab order, taking nothing. Wins over `busy`. */
            disabled?: boolean;
            /** The caller is working: every press refused, keys at full strength, OK a spinner. */
            busy?: boolean;
            /**
             * Take digits, Backspace, Delete and Enter from a hardware keyboard while the pad is
             * mounted (the last pad mounted takes them). On by default.
             */
            hardwareKeys?: boolean;
            /** Overrides the five phrases member by member; the rest keep the contract's. */
            labels?: Partial<NumericKeypadLabels>;
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ Omit<ElementPassThrough, 'role' | 'dir'>
    >(),
    {
        modelValue: '',
        maxLength: undefined,
        minLength: 1,
        disabled: false,
        busy: false,
        hardwareKeys: true,
        labels: undefined,
        class: undefined,
    },
);

const emit = defineEmits<{
    /** Called with the value after a digit key or backspace changed it. */
    (e: 'update:modelValue', value: string): void;
    /** OK was pressed at `minLength` digits or more: called with the value. */
    (e: 'submit', value: string): void;
}>();

defineSlots<{
    action?(props: { value: string; ready: boolean }): unknown;
}>();

/** The keys in their drawn order: three to a row. */
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'backspace', '0', 'submit'] as const;
type Key = (typeof KEYS)[number];

/** How long a pressed key keeps its look at the least, so a quick tap still shows. */
const PRESS_MS = 120;

const attrs = useAttrs();
const slots = useSlots();
const contract = useFamilyLabels(NUMERIC_KEYPAD_LABELS);
const text = computed<NumericKeypadLabels>(() => ({
    ...contract.value,
    ...Object.fromEntries(Object.entries(props.labels ?? {}).filter(([, v]) => v !== undefined)),
}));

const value = computed(() => props.modelValue ?? '');
const ready = computed(() => value.value.length >= props.minLength);
const busyNow = computed(() => props.busy && !props.disabled);
const below = computed(() => !ready.value && !props.disabled);

/**
 * Whether the caller fills OK's cell. Read where it is used, never cached: the slots object is
 * not reactive outside a development build, so a computed over it would keep the first answer
 * after an `#action` slot appears or goes.
 */
function hasAction(): boolean {
    return Boolean(slots.action);
}

/** The keys the pad draws, in order: without OK when the action slot takes its cell. */
function ownKeys(): Key[] {
    return hasAction() ? KEYS.filter((key) => key !== 'submit') : [...KEYS];
}

/**
 * The group's attributes: the caller's, with the contract's name when the caller gives none. Read
 * in the render, never cached: the attributes object tracks a read of one name, not the list of
 * names, so a computed would miss an attribute given after mount.
 */
function groupAttrs(): Record<string, unknown> {
    const rest = Object.fromEntries(Object.entries(attrs).filter(([name]) => name !== 'class'));
    const named = given(rest['aria-label']) || given(rest['aria-labelledby']);
    return named ? rest : { ...rest, 'aria-label': text.value.numericKeypadGroup };
}

function given(name: unknown): boolean {
    return typeof name === 'string' && name.trim() !== '';
}

const reasonId = useId();

// THE TAB STOP. One key is in the tab order: the one focused last, `1` at first.
const tabStop = ref<Key>('1');
function stop(): Key {
    return ownKeys().includes(tabStop.value) ? tabStop.value : '1';
}

function tabIndexOf(key: Key): number {
    return !props.disabled && key === stop() ? 0 : -1;
}

// THE PRESS. A key's look while held, kept until PRESS_MS after it was set even when it is let go
// sooner. `held` is what is down now; a key's timer runs for the first PRESS_MS.
const pressed = reactive(new Set<Key>());
const held = new Set<Key>();
const timers = new Map<Key, ReturnType<typeof setTimeout>>();

function mayPress(key: Key): boolean {
    if (props.disabled || busyNow.value) return false;
    return !(key === 'submit' && !ready.value);
}

function setPressed(key: Key): void {
    if (!mayPress(key)) return;
    const timer = timers.get(key);
    if (timer !== undefined) clearTimeout(timer);
    pressed.add(key);
    held.add(key);
    timers.set(
        key,
        setTimeout(() => {
            timers.delete(key);
            if (!held.has(key)) pressed.delete(key);
        }, PRESS_MS),
    );
}

function release(key: Key): void {
    held.delete(key);
    if (!timers.has(key)) pressed.delete(key);
}

/** Shows a key pressed for PRESS_MS, as a forwarded key does. */
function flash(key: Key): void {
    setPressed(key);
    release(key);
}

/** Lets every key go at once: the look, what is held and the timers. */
function releaseAll(): void {
    for (const timer of timers.values()) clearTimeout(timer);
    timers.clear();
    held.clear();
    pressed.clear();
}

// A press showing when the pad turns disabled or busy is let go: the pad takes no press then, and
// a key whose keyup went elsewhere would otherwise keep its look after the pad is enabled again.
watch(
    () => props.disabled || busyNow.value,
    (blocked) => {
        if (blocked) releaseAll();
    },
);

onBeforeUnmount(releaseAll);

// THE VALUE.
function act(key: Key): void {
    if (props.disabled || busyNow.value) return;
    if (key === 'submit') {
        if (ready.value && !hasAction()) emit('submit', value.value);
        return;
    }
    if (key === 'backspace') {
        if (value.value !== '') emit('update:modelValue', value.value.slice(0, -1));
        return;
    }
    if (props.maxLength !== undefined && value.value.length >= props.maxLength) return;
    emit('update:modelValue', value.value + key);
}

/** Whether a key refuses its presses now: every key while busy, OK below the minimum. */
function refusing(key: Key): boolean {
    return busyNow.value || (key === 'submit' && below.value);
}

function onClickCapture(key: Key, event: Event): void {
    if (refusing(key)) refusePress(event);
}

function onKeydownCapture(key: Key, event: KeyboardEvent): void {
    // Enter and Space only: the arrows still move between the keys while the pad is busy.
    if (refusing(key) && (event.key === 'Enter' || event.key === ' ')) refuseKey(event);
}

function onPointerdownCapture(key: Key, event: Event): void {
    if (refusing(key)) refusePointer(event);
}

function onPointerdown(key: Key, event: PointerEvent): void {
    // A primary press only: a secondary or middle button presses nothing.
    if ((event.button ?? 0) !== 0) return;
    tabStop.value = key;
    setPressed(key);
}

// THE ARROWS. The grid as drawn, clamped at its edges.
function target(key: Key, event: KeyboardEvent): Key | null {
    const keys = ownKeys();
    const at = KEYS.indexOf(key);
    const row = Math.floor(at / 3);
    const own = (index: number): Key | null => {
        const found = KEYS[index];
        return found !== undefined && keys.includes(found) ? found : null;
    };
    switch (event.key) {
        case 'ArrowLeft':
            return at % 3 === 0 ? key : (own(at - 1) ?? key);
        case 'ArrowRight':
            return at % 3 === 2 ? key : (own(at + 1) ?? key);
        case 'ArrowUp':
            return own(at - 3) ?? key;
        case 'ArrowDown':
            return own(at + 3) ?? key;
        case 'Home':
            return event.ctrlKey ? '1' : (own(row * 3) ?? key);
        case 'End':
            if (event.ctrlKey) return keys[keys.length - 1] ?? key;
            return own(row * 3 + 2) ?? own(row * 3 + 1) ?? key;
        default:
            return null;
    }
}

function focusKey(key: Key, from: HTMLElement): void {
    const group = from.closest('[data-slot="numeric-keypad"]');
    group
        ?.querySelector<HTMLElement>(`[data-slot="numeric-keypad-key"][data-key="${key}"]`)
        ?.focus();
    tabStop.value = key;
}

function onKeydown(key: Key, event: KeyboardEvent): void {
    if (event.key === 'Enter' || event.key === ' ') {
        // A held Enter presses once.
        if (event.key === 'Enter' && event.repeat) {
            event.preventDefault();
            return;
        }
        if (!event.repeat) setPressed(key);
        return;
    }
    if (event.altKey || event.metaKey) return;
    const next = target(key, event);
    if (next === null) return;
    event.preventDefault();
    focusKey(next, event.currentTarget as HTMLElement);
}

function onKeyup(key: Key, event: KeyboardEvent): void {
    if (event.key === 'Enter' || event.key === ' ') release(key);
}

// THE ANNOUNCEMENT. Empty at mount; the count after every change of the value.
const status = ref('');
watch(value, (next) => {
    status.value = formatLabel(text.value.numericKeypadCount, { count: next.length });
});

const minimum = computed(() =>
    formatLabel(text.value.numericKeypadMinimum, { min: props.minLength }),
);

function keyClass(key: Key): string {
    if (key === 'submit') {
        return cn(
            buttonVariants({ variant: 'default' }),
            NUMERIC_KEYPAD_KEY,
            NUMERIC_KEYPAD_SUBMIT,
            NUMERIC_KEYPAD_PRESSED,
            below.value && reasonButtonClass('default'),
        );
    }
    return cn(buttonVariants({ variant: 'outline' }), NUMERIC_KEYPAD_KEY, NUMERIC_KEYPAD_PRESSED);
}

const root = ref<HTMLElement | null>(null);

// HARDWARE KEYS. A claim and a window listener in the bubble phase, so a field's own handlers run
// first, held while the pad can act on a key (below).
function onWindowKeydown(event: KeyboardEvent): void {
    const pad = root.value;
    if (pad === null || props.disabled || busyNow.value) return;
    const taken = keypadKeyOf(event, pad);
    if (taken === null) return;
    if (taken.kind === 'submit') {
        if (hasAction() || !ready.value) return;
        event.preventDefault();
        flash('submit');
        emit('submit', value.value);
        return;
    }
    event.preventDefault();
    if (taken.kind === 'clear') {
        if (value.value !== '') emit('update:modelValue', '');
        return;
    }
    if (taken.kind === 'backspace') {
        flash('backspace');
        act('backspace');
        return;
    }
    flash(taken.digit as Key);
    act(taken.digit as Key);
}

let releaseClaim: (() => void) | null = null;

function takeKeys(): void {
    if (releaseClaim !== null || root.value === null) return;
    const unclaim = claimHardwareKeys(root.value);
    window.addEventListener('keydown', onWindowKeydown);
    releaseClaim = () => {
        unclaim();
        window.removeEventListener('keydown', onWindowKeydown);
    };
}

function giveKeysBack(): void {
    releaseClaim?.();
    releaseClaim = null;
}

// The claim is held only while the pad can act on a key: mounted with `hardwareKeys` on, enabled,
// not busy, and not in a `<KeepAlive>` cache. A pad that leaves any of those gives the keys back
// to the pad claimed before it, and claims them again, on top, when it returns.
const mounted = ref(false);
const active = ref(true);
const wantsKeys = computed(
    () => mounted.value && active.value && props.hardwareKeys && !props.disabled && !busyNow.value,
);

onMounted(() => {
    mounted.value = true;
    if (wantsKeys.value) takeKeys();
});
watch(wantsKeys, (on) => (on ? takeKeys() : giveKeysBack()));
onActivated(() => {
    active.value = true;
});
onDeactivated(() => {
    active.value = false;
    giveKeysBack();
});
onBeforeUnmount(() => {
    mounted.value = false;
    giveKeysBack();
});

/** Focuses the pad's tab stop. Does nothing while the pad is disabled. */
function focus(): void {
    if (props.disabled) return;
    root.value
        ?.querySelector<HTMLElement>(`[data-slot="numeric-keypad-key"][data-key="${stop()}"]`)
        ?.focus();
}

defineExpose({ focus });
</script>

<template>
    <div
        v-bind="groupAttrs()"
        ref="root"
        role="group"
        dir="ltr"
        :aria-busy="busyNow ? 'true' : undefined"
        data-slot="numeric-keypad"
        :class="cn(NUMERIC_KEYPAD, props.class)"
    >
        <template v-for="key in KEYS" :key="key">
            <div
                v-if="key === 'submit' && hasAction()"
                data-slot="numeric-keypad-action"
                :class="NUMERIC_KEYPAD_ACTION"
            >
                <slot name="action" :value="value" :ready="ready" />
            </div>
            <button
                v-else
                type="button"
                data-slot="numeric-keypad-key"
                :data-key="key"
                :class="keyClass(key)"
                :disabled="props.disabled || undefined"
                :tabindex="tabIndexOf(key)"
                :aria-label="key === 'backspace' ? text.numericKeypadBackspace : undefined"
                :aria-disabled="!props.disabled && refusing(key) ? 'true' : undefined"
                :aria-busy="key === 'submit' && busyNow ? 'true' : undefined"
                :aria-describedby="key === 'submit' && below ? reasonId : undefined"
                :data-disabled-reason="key === 'submit' && below ? '' : undefined"
                :data-pressed="pressed.has(key) ? '' : undefined"
                @click.capture="onClickCapture(key, $event)"
                @auxclick.capture="onClickCapture(key, $event)"
                @keydown.capture="onKeydownCapture(key, $event)"
                @pointerdown.capture="onPointerdownCapture(key, $event)"
                @click="act(key)"
                @pointerdown="onPointerdown(key, $event)"
                @pointerup="release(key)"
                @pointercancel="release(key)"
                @pointerleave="release(key)"
                @lostpointercapture="release(key)"
                @blur="release(key)"
                @keydown="onKeydown(key, $event)"
                @keyup="onKeyup(key, $event)"
                @focus="tabStop = key"
            >
                <svg
                    v-if="key === 'backspace'"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    stroke-width="2"
                    stroke-linecap="round"
                    stroke-linejoin="round"
                    aria-hidden="true"
                    :class="NUMERIC_KEYPAD_GLYPH"
                >
                    <path d="M21 5H9l-6 7 6 7h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1z" />
                    <path d="M17 9l-6 6M11 9l6 6" />
                </svg>
                <template v-else-if="key === 'submit'">
                    <Spinner v-if="busyNow" :class="NUMERIC_KEYPAD_SPINNER" />
                    {{ text.numericKeypadSubmit }}
                    <span v-if="below" :id="reasonId" hidden data-slot="numeric-keypad-reason">{{
                        minimum
                    }}</span>
                </template>
                <template v-else>{{ key }}</template>
            </button>
        </template>
        <span data-slot="numeric-keypad-status" role="status" :class="NUMERIC_KEYPAD_STATUS">{{
            status
        }}</span>
    </div>
</template>

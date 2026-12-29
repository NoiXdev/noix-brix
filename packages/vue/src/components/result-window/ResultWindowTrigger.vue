<script setup lang="ts">
import { computed, h, mergeProps, ref, useAttrs, watch } from 'vue';
import type { FunctionalComponent } from 'vue';
import { cn } from '../../lib/cn';
import { SearchIcon } from '../icon';
import { Keycap } from '../keycap';
import { Tooltip } from '../tooltip';
import {
    RESULT_WINDOW_TRIGGER,
    RESULT_WINDOW_TRIGGER_CAP,
    RESULT_WINDOW_TRIGGER_COMPACT,
    RESULT_WINDOW_TRIGGER_TIP,
    RESULT_WINDOW_TRIGGER_TIP_KEYS,
    resultWindowTriggerBelow,
    resultWindowTriggerCapBelow,
    resultWindowTriggerFloor,
    resultWindowTriggerLabelBelow,
} from './resultWindowTriggerClasses';
import type { ElementPassThrough } from '../../lib/passThrough';
import type { ResultWindowTriggerProps } from './props';

/**
 * The button a result window opens from: drawn like the outline button, in the placeholder ink,
 * with a search glyph, its `label` and the keycaps of the caller's shortcut. Under the pointer it
 * takes a muted fill and the full ink. Its name is its label; the glyph and the keycaps are hidden
 * from assistive technology.
 *
 * It opens nothing itself and binds no key: the caller sets the window's `open` from its own
 * `click` listener, which lands on the native button, and wires the shortcut it shows (the
 * window's docblock has a recipe for Ctrl/Cmd+K). To have the shortcut announced as well, pass
 * `aria-keyshortcuts="Control+K"`, which lands on the button: the attribute takes fixed words, so
 * the component does not guess it from `keys`.
 *
 * ITS WIDTH. 240px where there is room; in a flex row it gives way down to 160px, cutting the
 * label. A width class of the caller's (`w-`, `size-` or `max-w-`, at any breakpoint) is taken as it
 * is, with no floor.
 *
 * IN A NARROW BAR. `compact-below` names a breakpoint of the window under which the trigger is a
 * 32px square with the glyph, and `compact` makes it one at every width. The square is the same
 * button in the same colours, and a caller's class sizes the full form only. The breakpoint
 * is decided in CSS, so a server's first paint is right; it follows the window, not the bar, so a
 * bar beside a navigation column names the next breakpoint up. The label stays the button's text,
 * hidden from sight.
 *
 * WHAT THE SQUARE DROPPED comes back in a tooltip under it, the label and the keycaps, on hover
 * and on keyboard focus, and only while the button really is the square. It is for the eye: it is
 * no part of the button's name or description, so the label is read once. It is the shipped
 * `Tooltip`, so it also opens when a window that closes hands the focus back to the square, and
 * closes as the focus moves on, on Escape and on a press. Where the main pointer is a finger it
 * stays shut then: after a press on the square no focus opens it, until Tab leaves the square.
 *
 * ITS ROOT. Given `compact` or `compact-below` the component's root is the tooltip around the
 * button, not the button: `v-show` on it, a template ref's `$el` and a parent's scoped style do not
 * reach the button, where they do without the two. Hide it with `v-if` or a class, which lands on
 * the button, and find it by an `id` of your own.
 *
 * DISABLED. Natively disabled it fades by half and answers no pointer, as a `Button` does.
 *
 * ON A TOUCH SCREEN. The touch control size draws the square 48 by 48 with a 20px glyph and the
 * full form 48px high. The keycaps are dropped there and wherever the main pointer is a finger, in
 * the button and in the tooltip.
 */
defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<ResultWindowTriggerProps & /* @vue-ignore */ ElementPassThrough>(),
    { compact: undefined },
);

const attrs = useAttrs();

/**
 * Whether the trigger can ever be the square. A trigger given neither prop is the bare button; one
 * given `compact`, true or false, stays inside its tooltip, so turning it does not draw the button
 * anew and take the focus from it.
 */
const canCompact = computed(() => props.compact !== undefined || props.compactBelow !== undefined);
/** The breakpoint that decides, while `compact` does not. */
const below = computed(() => (props.compact ? undefined : props.compactBelow));

const labelEl = ref<HTMLElement | null>(null);

/**
 * Whether the button is the square now. Under a breakpoint the stylesheet decides, so the drawn
 * label is asked rather than the window's width: it is out of the flow exactly while it is hidden
 * from sight, whatever the application's breakpoints or the reader's font size are.
 */
function isSquare(): boolean {
    if (props.compact) return true;
    const el = labelEl.value;
    return Boolean(below.value && el && getComputedStyle(el).position === 'absolute');
}

/**
 * Whether the main pointer is a finger, as the keycaps' own media query asks it. Asked as the
 * tooltip opens, never while rendering.
 */
function isFinger(): boolean {
    return (
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(hover: none) and (pointer: coarse)').matches
    );
}

/** A press opened the window, and Tab has not left the square since: a focus is its return. */
let pressed = false;
const watchPresses = {
    onClick: () => {
        pressed = true;
    },
    onKeydown: (event: KeyboardEvent) => {
        if (event.key === 'Tab') pressed = false;
    },
};

const open = ref(false);
function onOpen(next: boolean): void {
    open.value = next && isSquare() && !(pressed && isFinger());
}
/** An open tooltip goes as the button turns into the full form, which says all of it itself. */
function ask(): void {
    if (!isSquare()) open.value = false;
}
watch(
    [open, () => props.compact, below],
    ([now], _was, onCleanup) => {
        if (!now) return;
        ask();
        window.addEventListener('resize', ask);
        onCleanup(() => window.removeEventListener('resize', ask));
    },
    { flush: 'post' },
);

/**
 * The button, with the caller's attributes after its own (where fallthrough put them) and, inside
 * the tooltip, the tooltip's wiring last. The description the wiring would add stays behind: the
 * tooltip repeats the name, which is read once.
 */
const Drawn: FunctionalComponent = (_own, { attrs: wiring }) => {
    // Vue tracks the caller's attributes by a read of a name, not by a walk over them, so without
    // one an attribute that arrives on a trigger mounted with none would never be drawn.
    void attrs.id;
    // The tooltip's trigger writes a `type` of `undefined`; a name given no value takes nothing away.
    const given = Object.fromEntries(
        Object.entries(wiring).filter(
            ([name, value]) => value !== undefined && name !== 'aria-describedby',
        ),
    );
    return h(
        'button',
        mergeProps(
            {
                type: 'button',
                'data-slot': 'result-window-trigger',
                'data-compact': props.compact ? '' : undefined,
                'data-compact-below': below.value,
                class: cn(
                    RESULT_WINDOW_TRIGGER,
                    resultWindowTriggerFloor(cn(props.class)),
                    // The label hidden from sight is placed against the button, or it could widen
                    // the page from inside a header that clips.
                    canCompact.value && 'relative',
                    props.compact && RESULT_WINDOW_TRIGGER_COMPACT,
                    resultWindowTriggerBelow({ compactBelow: below.value }),
                    props.class,
                ),
            },
            attrs,
            given,
            canCompact.value ? watchPresses : {},
        ),
        [
            h(SearchIcon, { 'aria-hidden': 'true', class: 'size-4 shrink-0' }),
            h(
                'span',
                {
                    ref: labelEl,
                    'data-slot': 'result-window-trigger-label',
                    class: cn(
                        'truncate',
                        props.compact && 'sr-only',
                        resultWindowTriggerLabelBelow({ compactBelow: below.value }),
                    ),
                },
                props.label,
            ),
            ...(props.keys ?? []).map((key, index) =>
                h(Keycap, {
                    key: index,
                    keys: [key],
                    'aria-hidden': 'true',
                    class: cn(
                        index === 0 ? 'ms-auto' : 'ms-0.5',
                        RESULT_WINDOW_TRIGGER_CAP,
                        props.compact && 'hidden',
                        resultWindowTriggerCapBelow({ compactBelow: below.value }),
                    ),
                }),
            ),
        ],
    );
};
Drawn.inheritAttrs = false;
</script>

<template>
    <Tooltip v-if="canCompact" side="bottom" :open="open" aria-hidden="true" @update:open="onOpen">
        <template #trigger><Drawn /></template>
        <template #content>
            <span data-slot="result-window-trigger-tip" :class="RESULT_WINDOW_TRIGGER_TIP">
                <span>{{ label }}</span>
                <span
                    v-if="keys?.length"
                    data-slot="result-window-trigger-keys"
                    :class="RESULT_WINDOW_TRIGGER_TIP_KEYS"
                >
                    <Keycap v-for="(key, index) in keys" :key="index" :keys="[key]" />
                </span>
            </span>
        </template>
    </Tooltip>
    <Drawn v-else />
</template>

<script setup lang="ts">
import { formatLabel } from '@noix-dev/brix-core';
import { h, nextTick, ref, useId, watch, type FunctionalComponent } from 'vue';
import { cn } from '../../lib/cn';
import { Button } from '../button';
import { ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon, EllipsisIcon } from '../icon';
import {
    MenuContent,
    MenuItem,
    MenuRoot,
    MenuSub,
    MenuSubContent,
    MenuSubTrigger,
    MenuTrigger,
    menuItemHintClass,
} from '../menu';
import {
    MESSAGE_HEADER_ACTIONS,
    MESSAGE_HEADER_ACTIONS_BELOW,
    MESSAGE_HEADER_CARET,
    MESSAGE_HEADER_MENU_FADED,
    MESSAGE_HEADER_MENU_ICON,
    MESSAGE_HEADER_MENU_LABEL,
} from './messageReaderClasses';
import { createPressOrigin } from './pressOrigin';
import type { MessageAction } from './types';

/**
 * The message header's actions, private to it: drawn once, after the recipients, and placed by
 * layout alone, beside the subject on a wide header and under the recipients on a narrow one
 * (`below`), so crossing the width remounts nothing. A row in "More" that is unavailable with a
 * reason stays focusable, is described by its reason, draws its glyph and words faded and chooses
 * nothing (the menu part writes the row's `aria-disabled` itself, from `disabled`, so the row
 * carries `data-disabled-reason` instead); one that is unavailable without a reason is disabled,
 * and skipped. A row's glyph and label are one group at the row's start, the glyph at 14px
 * (`size-3.5`), so a reason still goes to the row's end.
 *
 * An action with `children` opens them. As a button it opens a menu on that button, and draws a
 * trailing caret (`ChevronDownIcon`, owner decision of 2026-12-26). In "More" on a wide header it
 * is the menu family's sub-panel (`MenuSub`); on a narrow one (`below`, under 480px of the
 * header's own width, which is where a phone puts it) its row replaces the panel's rows in place
 * with its children, under a back row that shows the parent's label and is named by
 * `messageReaderBack` (owner decision of 2026-12-26): Enter, Space, a press or the forward arrow
 * enters, and the focus moves to the first child; the back row, or the backward arrow, returns,
 * and the focus moves to the parent's row. Escape closes "More" from either view. Both follow the
 * reading direction, read from the actions' own element as "More" opens, because the menu engine
 * reads only a direction provider of its own; the visible button's menu takes none, because it
 * has no level to enter (a nested level would have to take it).
 *
 * The header crossing 480px while a menu here is open never leaves the focus on the page: a
 * shown parent whose menu was open and that folds into "More" hands it to "More", and a row of
 * "More" that is drawn again hands it to its new row, else to the panel's first row.
 *
 * The emphasised action (`emphasis`, the header's choice) is the primary button at size `sm`, on
 * the row and narrow alike; in "More" it is an ordinary row.
 */
const props = defineProps<{
    /** The actions, split into the row and "More". */
    split: { shown: MessageAction[]; more: MessageAction[] };
    /** Whether the header is narrow and the actions are drawn under the recipients. */
    below: boolean;
    /** The "More actions" button's name. */
    moreLabel: string;
    /** The key of the one emphasised action, drawn as the primary button while it is a button. */
    emphasis?: string;
    /** The back row's name on a narrow header; takes `{label}`, the parent's label. */
    backLabel: string;
}>();

const emit = defineEmits<{
    /** An action was pressed, from the row or from "More": its key, and the event that did it. */
    (e: 'action', key: string, event: MouseEvent | KeyboardEvent): void;
}>();

const uid = useId();
const reasonId = (place: string) => `message-header-${uid}-reason-i:${place}`;
// A row in "More" that gives a reason is named by its label alone (`aria-labelledby`), so the
// reason beside it is its description and not also part of its name.
const labelId = (place: string) => `message-header-${uid}-label-i:${place}`;

/** A button's look: ghost with no words, primary for the emphasised action, outline otherwise. */
const variantOf = (action: MessageAction): 'ghost' | 'default' | 'outline' =>
    action.iconOnly ? 'ghost' : action.key === props.emphasis ? 'default' : 'outline';
/** Whether an action opens its children rather than reporting its own key. */
const opens = (action: MessageAction): boolean =>
    action.children !== undefined && !action.disabledReason;
/** Whether an action that opens its children is disabled, or has none to open. */
const shut = (action: MessageAction): boolean =>
    action.disabled === true || action.children?.length === 0;

const block = ref<HTMLElement | null>(null);
/** The reading direction, read from the page as "More" opens. */
const dir = ref<'ltr' | 'rtl'>('ltr');
/** Whether "More" is open. */
const moreOpen = ref(false);
/** The key of the parent a narrow "More" shows the children of, in place. */
const entered = ref<string | null>(null);
/** The key of the shown parent whose menu is open. */
let openParent: string | null = null;
/** The key of the "More" row the focus was last on, and the panel it is in. */
let moreFocus: string | null = null;
let panel: HTMLElement | null = null;

function onMoreOpen(open: boolean): void {
    moreOpen.value = open;
    entered.value = null;
    if (!open || block.value === null) return;
    const read =
        getComputedStyle(block.value).direction ||
        block.value.closest('[dir]')?.getAttribute('dir');
    dir.value = read === 'rtl' ? 'rtl' : 'ltr';
}
function onParentOpen(key: string, open: boolean): void {
    openParent = open ? key : openParent === key ? null : openParent;
}
function onPanelFocus(event: FocusEvent): void {
    const target = event.target as HTMLElement;
    panel = target.closest<HTMLElement>('[role="menu"]');
    moreFocus = target.closest<HTMLElement>('[data-action]')?.dataset.action ?? moreFocus;
}

/** The first row of the panel that takes the focus, after the back row where there is one. */
function firstRow(within: HTMLElement): HTMLElement | null {
    const rows = [...within.querySelectorAll<HTMLElement>('[role="menuitem"]')];
    const open = rows.filter((row) => !row.hasAttribute('data-disabled'));
    return open.find((row) => !row.hasAttribute('data-message-header-back')) ?? open[0] ?? null;
}
const byKey = (within: HTMLElement | null, key: string | null): HTMLElement | null =>
    within === null || key === null
        ? null
        : ([...within.querySelectorAll<HTMLElement>('[data-action]')].find(
              (element) => element.dataset.action === key,
          ) ?? null);
/** The open "More" panel, which its button names. */
function morePanel(): HTMLElement | null {
    const id = byKey(block.value, 'more')?.getAttribute('aria-controls');
    return id ? document.getElementById(id) : null;
}

/** Show a parent's children in place of the panel's rows, and move the focus to the first. */
function enter(action: MessageAction, event: Event): void {
    event.preventDefault();
    panel = morePanel() ?? panel;
    entered.value = action.key;
    void nextTick(() => (panel !== null ? firstRow(panel)?.focus() : undefined));
}
/** Show the panel's rows again, and move the focus to the parent's row. */
function leave(event?: Event): void {
    event?.preventDefault();
    panel = morePanel() ?? panel;
    const key = entered.value;
    entered.value = null;
    void nextTick(() => byKey(panel, key)?.focus());
}
function onPanelKey(event: KeyboardEvent): void {
    if (!props.below || event.altKey || event.ctrlKey || event.metaKey) return;
    const forward = dir.value === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
    const backward = dir.value === 'rtl' ? 'ArrowRight' : 'ArrowLeft';
    if (entered.value !== null && event.key === backward) {
        leave(event);
        return;
    }
    if (entered.value !== null || event.key !== forward) return;
    const key = (event.target as HTMLElement).closest<HTMLElement>('[data-action]')?.dataset.action;
    const action = props.split.more.find((each) => each.key === key);
    if (action !== undefined && opens(action) && !shut(action)) enter(action, event);
}

// The header crossing 480px redraws the rows a menu here may hold the focus on. Once the engine
// has handed the focus on (its own return runs on a timer), a focus left on the page goes to the
// row or the button that now stands for the one it was on.
watch(
    () => props.below,
    (below) => {
        if (!below && entered.value !== null) {
            moreFocus = entered.value;
            entered.value = null;
        }
    },
);
watch(
    () => [props.split, props.below],
    () => {
        if (openParent === null && !moreOpen.value) return;
        setTimeout(() => {
            const lost =
                document.activeElement === null || document.activeElement === document.body;
            if (!lost || block.value === null) return;
            panel = morePanel() ?? panel;
            const inPanel = moreOpen.value && panel !== null && panel.isConnected;
            const target = inPanel
                ? (byKey(panel, moreFocus) ?? firstRow(panel as HTMLElement))
                : (byKey(block.value, openParent) ??
                  byKey(block.value, 'more') ??
                  block.value.querySelector<HTMLElement>('button'));
            openParent = null;
            target?.focus();
        }, 0);
    },
    { flush: 'post' },
);

const press = createPressOrigin();
/** What the click that chose a row was made of; the engine's own `select` event does not say. */
let chosenBy: MouseEvent | KeyboardEvent | null = null;

function onKey(event: KeyboardEvent): void {
    if (event.key === 'Enter' || event.key === ' ') press.from(event);
}
/** Whether a middle press is this action's to report: asked for, and the action available. */
const takesMiddle = (action: MessageAction, event: MouseEvent): boolean =>
    event.button === 1 &&
    action.middlePress === true &&
    action.disabled !== true &&
    !action.disabledReason;
/** Keeps the browser from scrolling with the wheel on a middle press the action takes. */
function onMiddleDown(action: MessageAction, event: MouseEvent): void {
    if (takesMiddle(action, event)) event.preventDefault();
}
/** The listeners of a row: they run before the engine's, which clicks the row for most of them. */
const rowPress = (action: MessageAction) => ({
    onKeydown: onKey,
    onPointerup: (event: PointerEvent) => press.from(event),
    onClick: (event: MouseEvent) => {
        chosenBy = press.of(event);
    },
    onMousedown: (event: MouseEvent) => onMiddleDown(action, event),
    // Clicked as the engine clicks it, so the menu chooses once, closes and returns the focus.
    onAuxclick: (event: MouseEvent) => {
        if (!takesMiddle(action, event)) return;
        press.from(event);
        (event.currentTarget as HTMLElement).click();
    },
});

function choose(action: MessageAction, event: Event): void {
    const by = chosenBy;
    chosenBy = null;
    if (action.disabledReason) {
        event.preventDefault();
        return;
    }
    if (by !== null) emit('action', action.key, by);
}
function onButtonMiddle(action: MessageAction, event: MouseEvent): void {
    if (takesMiddle(action, event)) emit('action', action.key, event);
}

/** A row's glyph and label, one group at the row's start; faded where the row gives a reason. */
const ActionLabel: FunctionalComponent<{ action: MessageAction; id?: string }> = ({
    action,
    id,
}) => {
    const faded = action.disabledReason ? MESSAGE_HEADER_MENU_FADED : undefined;
    return h('span', { id, class: action.icon ? MESSAGE_HEADER_MENU_LABEL : undefined }, [
        action.icon
            ? h(action.icon, {
                  'aria-hidden': 'true',
                  class: cn(MESSAGE_HEADER_MENU_ICON, faded),
              })
            : null,
        h('span', { class: faded }, action.label),
    ]);
};
ActionLabel.props = ['action', 'id'];

/** One command row, in "More", in a sub-panel or in a button's menu; `place` makes its ids. */
const ActionRow: FunctionalComponent<{ action: MessageAction; place: string }> = ({
    action,
    place,
}) => {
    const reason = action.disabledReason;
    return h(
        MenuItem,
        {
            disabled: action.disabled === true && !reason,
            'data-disabled-reason': reason || undefined,
            'aria-labelledby': reason ? labelId(place) : undefined,
            'aria-describedby': reason ? reasonId(place) : undefined,
            'data-action': action.key,
            ...rowPress(action),
            onSelect: (event: Event) => choose(action, event),
        },
        () => [
            h(ActionLabel, { action, id: reason ? labelId(place) : undefined }),
            reason ? h('span', { id: reasonId(place), class: menuItemHintClass }, reason) : null,
        ],
    );
};
ActionRow.props = ['action', 'place'];
</script>

<template>
    <div
        ref="block"
        data-slot="message-header-actions"
        :class="cn(MESSAGE_HEADER_ACTIONS, props.below && MESSAGE_HEADER_ACTIONS_BELOW)"
    >
        <template v-for="(action, index) in props.split.shown" :key="action.key">
            <MenuRoot
                v-if="opens(action) && !shut(action)"
                @update:open="onParentOpen(action.key, $event)"
            >
                <MenuTrigger as-child>
                    <Button
                        type="button"
                        :variant="variantOf(action)"
                        :size="action.iconOnly ? 'icon-sm' : 'sm'"
                        :aria-label="action.iconOnly ? action.label : undefined"
                        :data-action="action.key"
                    >
                        <component :is="action.icon" v-if="action.icon" aria-hidden="true" />
                        <template v-if="!action.iconOnly">{{ action.label }}</template>
                        <ChevronDownIcon :class="MESSAGE_HEADER_CARET" aria-hidden="true" />
                    </Button>
                </MenuTrigger>
                <MenuContent>
                    <template v-for="(child, at) in action.children" :key="child.key">
                        <ActionRow :action="child" :place="`b${index}-${at}`" />
                    </template>
                </MenuContent>
            </MenuRoot>
            <!-- A plain button; one whose children are disabled or none is disabled itself. -->
            <Button
                v-else
                type="button"
                :variant="variantOf(action)"
                :size="action.iconOnly ? 'icon-sm' : 'sm'"
                :aria-label="action.iconOnly ? action.label : undefined"
                :disabled="(action.disabled || opens(action)) && !action.disabledReason"
                :disabled-reason="action.disabledReason || undefined"
                :data-action="action.key"
                @keydown="onKey"
                @keyup="onKey"
                @click="emit('action', action.key, press.of($event))"
                @mousedown="onMiddleDown(action, $event)"
                @auxclick="onButtonMiddle(action, $event)"
            >
                <component :is="action.icon" v-if="action.icon" aria-hidden="true" />
                <template v-if="!action.iconOnly">{{ action.label }}</template>
            </Button>
        </template>
        <MenuRoot v-if="props.split.more.length > 0" :dir="dir" @update:open="onMoreOpen">
            <MenuTrigger as-child>
                <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    data-action="more"
                    :aria-label="props.moreLabel"
                >
                    <EllipsisIcon />
                </Button>
            </MenuTrigger>
            <MenuContent @focusin="onPanelFocus" @keydown="onPanelKey">
                <!-- A narrow header's sub-panel, in place of the rows: a back row, then the children. -->
                <template v-if="props.below && entered !== null">
                    <template v-for="(action, index) in props.split.more" :key="action.key">
                        <template v-if="action.key === entered">
                            <MenuItem
                                data-message-header-back=""
                                :aria-label="formatLabel(props.backLabel, { label: action.label })"
                                @select="leave"
                            >
                                <span :class="MESSAGE_HEADER_MENU_LABEL">
                                    <ChevronRightIcon
                                        v-if="dir === 'rtl'"
                                        aria-hidden="true"
                                        :class="MESSAGE_HEADER_MENU_ICON"
                                    />
                                    <ChevronLeftIcon
                                        v-else
                                        aria-hidden="true"
                                        :class="MESSAGE_HEADER_MENU_ICON"
                                    />
                                    <span>{{ action.label }}</span>
                                </span>
                            </MenuItem>
                            <template v-for="(child, at) in action.children" :key="child.key">
                                <ActionRow :action="child" :place="`${index}-${at}`" />
                            </template>
                        </template>
                    </template>
                </template>
                <template v-else>
                    <template v-for="(action, index) in props.split.more" :key="action.key">
                        <!-- On a narrow header a parent's row shows its children in place. -->
                        <MenuItem
                            v-if="props.below && opens(action)"
                            :disabled="shut(action)"
                            :data-action="action.key"
                            @select="enter(action, $event)"
                        >
                            <ActionLabel :action="action" />
                            <!-- The forward glyph follows the reading direction, as the back row's does. -->
                            <ChevronLeftIcon v-if="dir === 'rtl'" aria-hidden="true" />
                            <ChevronRightIcon v-else aria-hidden="true" />
                        </MenuItem>
                        <MenuSub v-else-if="opens(action)">
                            <MenuSubTrigger :disabled="shut(action)" :data-action="action.key">
                                <ActionLabel :action="action" />
                            </MenuSubTrigger>
                            <MenuSubContent>
                                <template v-for="(child, at) in action.children" :key="child.key">
                                    <ActionRow :action="child" :place="`${index}-${at}`" />
                                </template>
                            </MenuSubContent>
                        </MenuSub>
                        <ActionRow v-else :action="action" :place="String(index)" />
                    </template>
                </template>
            </MenuContent>
        </MenuRoot>
    </div>
</template>

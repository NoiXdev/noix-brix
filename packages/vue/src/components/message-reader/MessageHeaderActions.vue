<script setup lang="ts">
import { h, ref, useId, type FunctionalComponent } from 'vue';
import { cn } from '../../lib/cn';
import { Button } from '../button';
import { EllipsisIcon } from '../icon';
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
    MESSAGE_HEADER_MENU_FADED,
    MESSAGE_HEADER_MENU_ICON,
    MESSAGE_HEADER_MENU_LABEL,
} from './messageReaderClasses';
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
 * An action with `children` opens them: in "More" as the menu family's sub-panel (`MenuSub`), and
 * as a button as a menu on that button, in the look the `Dropdown` family's trigger has (the
 * button alone, no caret). The sub-panel follows the reading direction, read from the actions'
 * own element as "More" opens, because the menu engine reads only a direction provider of its own.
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
}>();

const emit = defineEmits<{
    /** An action was pressed, from the row or from "More". */
    (e: 'action', key: string): void;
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
function onMoreOpen(open: boolean): void {
    if (!open || block.value === null) return;
    const read =
        getComputedStyle(block.value).direction ||
        block.value.closest('[dir]')?.getAttribute('dir');
    dir.value = read === 'rtl' ? 'rtl' : 'ltr';
}

function choose(action: MessageAction, event: Event): void {
    if (action.disabledReason) {
        event.preventDefault();
        return;
    }
    emit('action', action.key);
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
            <MenuRoot v-if="opens(action) && !shut(action)">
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
                @click="emit('action', action.key)"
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
            <MenuContent>
                <template v-for="(action, index) in props.split.more" :key="action.key">
                    <MenuSub v-if="opens(action)">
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
            </MenuContent>
        </MenuRoot>
    </div>
</template>

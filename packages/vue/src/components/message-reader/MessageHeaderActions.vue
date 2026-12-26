<script setup lang="ts">
import { useId } from 'vue';
import { cn } from '../../lib/cn';
import { Button } from '../button';
import { EllipsisIcon } from '../icon';
import { MenuContent, MenuItem, MenuRoot, MenuTrigger, menuItemHintClass } from '../menu';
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
 */
const props = defineProps<{
    /** The actions, split into the row and "More". */
    split: { shown: MessageAction[]; more: MessageAction[] };
    /** Whether the header is narrow and the actions are drawn under the recipients. */
    below: boolean;
    /** The "More actions" button's name. */
    moreLabel: string;
}>();

const emit = defineEmits<{
    /** An action was pressed, from the row or from "More". */
    (e: 'action', key: string): void;
}>();

const uid = useId();
const reasonId = (index: number) => `message-header-${uid}-reason-i:${index}`;
// A row in "More" that gives a reason is named by its label alone (`aria-labelledby`), so the
// reason beside it is its description and not also part of its name.
const labelId = (index: number) => `message-header-${uid}-label-i:${index}`;

function choose(action: MessageAction, event: Event): void {
    if (action.disabledReason) {
        event.preventDefault();
        return;
    }
    emit('action', action.key);
}
</script>

<template>
    <div
        data-slot="message-header-actions"
        :class="cn(MESSAGE_HEADER_ACTIONS, props.below && MESSAGE_HEADER_ACTIONS_BELOW)"
    >
        <Button
            v-for="action in props.split.shown"
            :key="action.key"
            type="button"
            :variant="action.iconOnly ? 'ghost' : 'outline'"
            :size="action.iconOnly ? 'icon-sm' : 'sm'"
            :aria-label="action.iconOnly ? action.label : undefined"
            :disabled="action.disabled && !action.disabledReason"
            :disabled-reason="action.disabledReason || undefined"
            :data-action="action.key"
            @click="emit('action', action.key)"
        >
            <component :is="action.icon" v-if="action.icon" aria-hidden="true" />
            <template v-if="!action.iconOnly">{{ action.label }}</template>
        </Button>
        <MenuRoot v-if="props.split.more.length > 0">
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
                <MenuItem
                    v-for="(action, index) in props.split.more"
                    :key="action.key"
                    :disabled="action.disabled && !action.disabledReason"
                    :data-disabled-reason="action.disabledReason || undefined"
                    :aria-labelledby="action.disabledReason ? labelId(index) : undefined"
                    :aria-describedby="action.disabledReason ? reasonId(index) : undefined"
                    :data-action="action.key"
                    @select="choose(action, $event)"
                >
                    <span
                        :id="action.disabledReason ? labelId(index) : undefined"
                        :class="action.icon ? MESSAGE_HEADER_MENU_LABEL : undefined"
                    >
                        <component
                            :is="action.icon"
                            v-if="action.icon"
                            aria-hidden="true"
                            :class="
                                cn(
                                    MESSAGE_HEADER_MENU_ICON,
                                    action.disabledReason && MESSAGE_HEADER_MENU_FADED,
                                )
                            "
                        />
                        <span :class="action.disabledReason && MESSAGE_HEADER_MENU_FADED">{{
                            action.label
                        }}</span>
                    </span>
                    <span
                        v-if="action.disabledReason"
                        :id="reasonId(index)"
                        :class="menuItemHintClass"
                    >
                        {{ action.disabledReason }}
                    </span>
                </MenuItem>
            </MenuContent>
        </MenuRoot>
    </div>
</template>

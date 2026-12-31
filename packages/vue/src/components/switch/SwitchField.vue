<script setup lang="ts">
import type { PlainButtonPassThrough } from '../../lib/passThrough';
import { computed, useAttrs, useId, watchEffect } from 'vue';
import type { HTMLAttributes } from 'vue';
import { aroundLabel } from '../../lib/aroundLabel';
import { cn } from '../../lib/cn';
import { consumerFirst } from '../../lib/consumerFirst';
import type { Listener } from '../../lib/consumerFirst';
import { latchedModel } from '../../lib/latchedModel';
import Switch from './Switch.vue';
import {
    SWITCH_FIELD_BARE,
    SWITCH_FIELD_CONTROL_END,
    SWITCH_FIELD_DESCRIPTION,
    SWITCH_FIELD_DESCRIPTION_END,
    SWITCH_FIELD_FADED,
    SWITCH_FIELD_LABEL,
    SWITCH_FIELD_LABEL_DISABLED,
    SWITCH_FIELD_LABEL_END,
    SWITCH_FIELD_REASON,
    SWITCH_FIELD_REASON_END,
    SWITCH_FIELD_ROW,
    SWITCH_FIELD_ROW_DISABLED,
    SWITCH_FIELD_ROW_END,
    SWITCH_FIELD_ROW_PRESS,
    SWITCH_FIELD_SMALL,
} from './switchClasses';
import type { SwitchFieldProps } from './props';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

defineOptions({ inheritAttrs: false });

/**
 * A switch in a row with its label and an optional description. `side` says where the switch
 * sits: `end`, the default, is the settings row (label and description first, the switch at the
 * row's end, where a stack of rows lines its switches up); `start` is the radio option row's
 * shape, with the switch in the leading column. The row draws no horizontal padding and no hover
 * fill; a stack of rows in a card is the caller's (`divide-y divide-border` and the card's
 * padding). The label is a `<label for>` the switch, so a press on it toggles, and the switch
 * names it by `aria-labelledby` (`getByRole('switch', { name: label })`), so a label that changes
 * while the row is drawn renames the switch: the switch library copies the text of a `<label for>`
 * into `aria-label` once, as it mounts, and `aria-labelledby` outranks that copy. A consumer's
 * `aria-label` or non-empty `aria-labelledby` names the switch; otherwise the label does, by
 * reference (an empty one is not given). The description is named by the switch's
 * `aria-describedby`, joined after one a consumer passes, and a press on it toggles too.
 * Disabled, nothing toggles and the label fades. The keyboard is the switch's.
 *
 * The row forwards a press to the switch only when it lands on the row itself or on the
 * description, which is text: a press there toggles. With `side="end"` the whole row is the
 * target, as its pointer says; with `side="start"` only the switch, the words and the row's room
 * around the switch and the label are, and a press beside short words does nothing, as on
 * `CheckboxField`. A press on the reason does nothing, because
 * the reason is drawn only with `disabledReason`, and then every press is ignored.
 *
 * `disabledReason` disables the row and says why, and wins over `disabled` given beside it: the
 * switch is not natively `disabled` but `aria-disabled="true"`, so it stays focusable and its
 * description, which carries the reason, is still read; every press and key is ignored, the label
 * fades (`opacity-50`) and the switch fades by its track's colour and its thumb, never by the
 * button's own opacity, so its focus ring stays at full strength. The reason is drawn as a line
 * after the description at full strength and joined to `aria-describedby`. `disabled` alone is
 * the native, unfocusable state. In a form, `disabled` with a reason posts nothing, as `disabled`
 * alone does; a reason alone posts the switch's value.
 *
 * `label` is optional for a switch named another way: with `aria-label` or `aria-labelledby`
 * (both land on the switch) the row draws no label and has no row press, so only the switch
 * toggles; with no description and no reason either, it is the switch alone (`inline-flex`, no
 * grid, no padding), for a card header's trailing slot. A development build logs an error for a row with no name at all, and a warning for
 * one with both `label` and `aria-label`, which are exclusive.
 *
 * Without `modelValue` the row keeps its own state, starting off. `class` and `style` land on
 * the row; every other attribute (`id`, `aria-*`, `data-*`, listeners) on the switch, so a
 * `FormField` that hands out an `id` and an `aria-describedby` reaches it. It is meant for a row
 * with no field label of its own above it; inside a `FormField` the field's label names a group
 * of rows (a `div role="group"` bound to its `attrs`), not each switch.
 */
const props = withDefaults(
    defineProps<
        SwitchFieldProps & /* @vue-ignore */ Omit<PlainButtonPassThrough, 'id' | 'disabled'>
    >(),
    {
        modelValue: undefined,
        label: undefined,
        description: undefined,
        disabled: false,
        disabledReason: undefined,
        side: 'end',
        size: 'default',
        id: undefined,
        class: undefined,
    },
);
const emit = defineEmits<{
    /** Called with the new state after a press on the switch, its label or its description. */
    (e: 'update:modelValue', value: boolean): void;
}>();

const attrs = useAttrs();
const fallbackId = useId();
const descriptionId = useId();
const reasonId = useId();
const labelId = useId();
const switchId = computed(() => props.id ?? fallbackId);
const end = computed(() => props.side !== 'start');
/** A switch named another way, with nothing beside it: drawn as the switch alone. */
const bare = computed(() => !props.label && !props.description && !props.disabledReason);

const rowClass = computed(() => {
    if (bare.value) return cn(SWITCH_FIELD_BARE, props.class);
    if (!end.value) return cn(SWITCH_FIELD_ROW, props.class);
    const off = props.disabled || Boolean(props.disabledReason);
    return cn(
        SWITCH_FIELD_ROW_END,
        props.label && !off && SWITCH_FIELD_ROW_PRESS,
        off && SWITCH_FIELD_ROW_DISABLED,
        props.class,
    );
});

/**
 * The row holds the value and hands it to the switch controlled, so that a press on a row
 * disabled with a reason can be dropped: the switch then shows the value it had.
 */
const model = latchedModel(() => props.modelValue, false);

function onSwitchChange(value: boolean): void {
    if (props.disabledReason) return;
    model.set(value);
    emit('update:modelValue', value);
}

let warned = false;
watchEffect(() => {
    if (warned || process.env.NODE_ENV === 'production') return;
    const named = Boolean(attrs['aria-label'] || attrs['aria-labelledby']);
    if (!props.label && !named) {
        warned = true;
        console.error(
            'Error: a `SwitchField` has no name.\n\n' +
                'Give it `label`, or `aria-label` or `aria-labelledby` for a switch with no visible label.',
        );
    } else if (props.label && attrs['aria-label']) {
        warned = true;
        console.warn(
            'Warning: a `SwitchField` has both `label` and `aria-label`.\n\n' +
                'The two are exclusive; give it one of them.',
        );
    }
});

const switchAttrs = computed(() => {
    // Disabled and given a reason, the switch posts nothing, as a natively disabled one does.
    const unposted = props.disabled && Boolean(props.disabledReason);
    const rest = Object.fromEntries(
        Object.entries(attrs).filter(
            ([key]) => key !== 'class' && key !== 'style' && !(unposted && key === 'name'),
        ),
    );
    const describedBy =
        [
            rest['aria-describedby'],
            props.description ? descriptionId : undefined,
            props.disabledReason ? reasonId : undefined,
        ]
            .filter(Boolean)
            .join(' ') || undefined;
    const inert = props.disabledReason ? { 'aria-disabled': 'true' } : {};
    // The label names the switch by reference, so that its current words are the name.
    // A consumer's own name wins, as the browser ranks it: `aria-labelledby` is left as given and
    // no reference to the label is written beside an `aria-label`.
    const filled = (value: unknown) => typeof value === 'string' && value.trim() !== '';
    const own = rest['aria-labelledby'];
    const labelledBy = filled(own)
        ? own
        : props.label && !filled(rest['aria-label'])
          ? labelId
          : undefined;
    return { ...rest, 'aria-labelledby': labelledBy, 'aria-describedby': describedBy, ...inert };
});

/**
 * A press on the description or on the row between the parts toggles through the switch, once.
 * A press on the reason does nothing: the reason is drawn only with `disabledReason`, which
 * returns before anything is forwarded. Nothing else is forwarded: the switch acts by itself, and
 * the label hands its press to the switch natively. Inside a form the switch library dispatches
 * `input` and `change` on a hidden input of its own, not `click`, so nothing of it reaches this
 * handler today; the rule is the React family's all the same, whose library does click its input.
 */
function onRowClick(event: MouseEvent): void {
    // A press that ends a text selection in the description is a selection, not a toggle.
    if (
        props.disabled ||
        props.disabledReason ||
        !props.label ||
        window.getSelection()?.toString()
    ) {
        return;
    }
    const row = event.currentTarget as HTMLElement;
    const target = event.target as Node;
    const control = row.querySelector<HTMLButtonElement>('[role="switch"]');
    const description = row.querySelector('[data-slot="switch-field-description"]');
    const words = row.querySelector('label');
    if (!control || !words) return;
    if (
        !(target === row
            ? end.value || aroundLabel(event, control, words)
            : description?.contains(target))
    ) {
        return;
    }
    control.click();
}

/** The row's own `click` runs after a consumer's; a consumer's listeners land on the switch. */
const rowAttrs = () => consumerFirst({}, { onClick: onRowClick as Listener });
</script>

<template>
    <div
        v-bind="rowAttrs()"
        data-slot="switch-field"
        :data-side="end ? 'end' : 'start'"
        :class="rowClass"
        :style="attrs.style as HTMLAttributes['style']"
    >
        <Switch
            v-if="!end"
            v-bind="switchAttrs"
            :id="switchId"
            :model-value="model.current.value"
            :disabled="props.disabled && !props.disabledReason"
            :size="props.size"
            :class="
                cn(
                    props.size === 'sm' && SWITCH_FIELD_SMALL,
                    props.disabledReason && SWITCH_FIELD_FADED,
                ) || undefined
            "
            @update:model-value="onSwitchChange"
        />
        <label
            v-if="props.label"
            :id="labelId"
            :for="switchId"
            :class="
                cn(
                    end ? SWITCH_FIELD_LABEL_END : SWITCH_FIELD_LABEL,
                    (props.disabled || props.disabledReason) && SWITCH_FIELD_LABEL_DISABLED,
                )
            "
            >{{ props.label }}</label
        >
        <p
            v-if="props.description"
            :id="descriptionId"
            data-slot="switch-field-description"
            :class="end ? SWITCH_FIELD_DESCRIPTION_END : SWITCH_FIELD_DESCRIPTION"
        >
            {{ props.description }}
        </p>
        <p
            v-if="props.disabledReason"
            :id="reasonId"
            data-slot="switch-field-reason"
            :class="end ? SWITCH_FIELD_REASON_END : SWITCH_FIELD_REASON"
        >
            {{ props.disabledReason }}
        </p>
        <Switch
            v-if="end"
            v-bind="switchAttrs"
            :id="switchId"
            :model-value="model.current.value"
            :disabled="props.disabled && !props.disabledReason"
            :size="props.size"
            :class="
                cn(
                    !bare && SWITCH_FIELD_CONTROL_END,
                    props.size === 'sm' && SWITCH_FIELD_SMALL,
                    props.disabledReason && SWITCH_FIELD_FADED,
                )
            "
            @update:model-value="onSwitchChange"
        />
    </div>
</template>

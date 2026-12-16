<script setup lang="ts">
import { COPY_LABELS } from '@noix-dev/brix-core';
import { computed, ref, useAttrs } from 'vue';
import { cn } from '../../lib/cn';
import { consumerFirst, type Listener } from '../../lib/consumerFirst';
import { useFamilyLabels } from '../../lib/familyLabels';
import { Button } from '../button';
import { CheckIcon, CopyIcon } from '../icon';
import { Tooltip } from '../tooltip';
import { COPY_SR_ONLY, COPY_SURFACE_CODE, COPY_TICK } from './copyClasses';
import { useCopy } from './useCopy';
import type { PlainButtonPassThrough } from '../../lib/passThrough';

// The attributes are bound by hand: the button's own click goes behind a consumer's.
defineOptions({ inheritAttrs: false });

/**
 * A button that copies a value to the clipboard and says so for two seconds. Its name never
 * changes ("Copy job link"): the confirmation is a polite announcement in a live region, the
 * glyph turning into a tick, and, on the icon-only form, a tooltip reading "Copied" that the
 * button holds open for the window. `getValue` wins over `value` and may be asynchronous; a throw
 * or a rejection is a failure, like a clipboard that refuses.
 *
 * A failure copies nothing and claims nothing: the live region, the tooltip and the labelled form's
 * text say only that copying did not work, and `copy-failed` is emitted. They name no keys, because
 * a lone button has selected nothing and pressing them would copy nothing. There is no fallback
 * through `execCommand`. The field and the snippet of this family select their text and name the
 * keys through `failedLabel`.
 *
 * The icon-only button is named through `Tooltip as="label"`, so its name is the tooltip's hidden
 * copy of the label. During the copied window the tooltip's content is `Copied` drawn as
 * `aria-hidden` beside the label as screen-reader-only text, meant to keep the name what it was:
 * the suites' name helper computes it so, and no browser or screen reader has confirmed that an
 * `aria-hidden` child of a hidden naming target is left out (`docs/residuals.md`). The
 * labelled form draws the label as text, names itself with `aria-label` and has no tooltip: its
 * visible text reads "Copied" for the window while the name stays (a label-in-name mismatch for
 * two seconds, recorded in `docs/residuals.md`).
 *
 * `surface="code"` re-inks the button for `--code-surface`: its ink, its hover wash and its focus
 * ring are `--code-foreground`, the tick keeps that ink (no `--success` reading exists there).
 *
 * A listener given to the button runs before the copy, and `class` lands on the button. The
 * component has two roots, the button (or its tooltip) and the live region beside it, so `$el`, a
 * `v-show` and a `<Transition>` around it do not work, and the live region is a second child in a
 * `space-x-*` or `divide-*` row.
 */
const props = withDefaults(
    defineProps<
        {
            /** What is copied. */
            value?: string;
            /** Where the text comes from instead of `value`: awaited; a throw or rejection is a failure. */
            getValue?: () => string | Promise<string>;
            /** The button's name. It never changes. */
            label?: string;
            /** Draws the label as text beside the glyph, in an outlined small button. */
            labelled?: boolean;
            /** The icon-only button's size. A labelled button is always small. */
            size?: 'default' | 'sm' | 'xs';
            /** `code` re-inks the button for the code surface. */
            surface?: 'default' | 'code';
            /**
             * The wording of a failure in place of "Copying did not work.", with `{keys}` where the
             * shortcut goes. Give it only where the caller has selected the text for the user, as the
             * field and the snippet do. It is what is announced and what a sighted user is shown for
             * two seconds.
             */
            failedLabel?: string;
            /** Takes the button out of use. */
            disabled?: boolean;
        } & /* @vue-ignore */ Omit<PlainButtonPassThrough, 'value' | 'disabled' | 'type'>
    >(),
    {
        value: undefined,
        getValue: undefined,
        label: undefined,
        labelled: false,
        size: 'default',
        surface: 'default',
        failedLabel: undefined,
        disabled: false,
    },
);

const emit = defineEmits<{
    /** The text is on the clipboard: what was copied. */
    (e: 'copied', value: string): void;
    /** The text could not be copied. */
    (e: 'copy-failed'): void;
}>();

const attrs = useAttrs();
const labels = useFamilyLabels(COPY_LABELS);
const name = computed(() => props.label ?? labels.value.copy);

const { copied, failed, status, copy } = useCopy({
    failedLabel: () => props.failedLabel,
    value: () => props.value,
    getValue: () => props.getValue,
    copied: (value) => emit('copied', value),
    failed: () => emit('copy-failed'),
});

/** What the user asked of the tooltip by pointing at the button or leaving it. */
const asked = ref(false);

const SIZES = { default: 'icon', sm: 'icon-sm', xs: 'icon-xs' } as const;

// A function and not a computed: spreading the attributes reads no key while there are none, so
// a computed would not see the first one arrive. The render calls it again on every update.
function rootAttrs(): Record<string, unknown> {
    const rest = { ...attrs };
    delete rest.class;
    // The tooltip names the icon-only button; a consumer's name would replace it.
    if (!props.labelled) {
        delete rest['aria-label'];
        delete rest.ariaLabel;
    }
    return consumerFirst(rest, { onClick: (() => void copy()) as Listener });
}

const buttonClass = computed(() =>
    cn(props.surface === 'code' && COPY_SURFACE_CODE, attrs.class as string | undefined),
);
</script>

<template>
    <Button
        v-if="props.labelled"
        v-bind="rootAttrs()"
        data-slot="copy-button"
        type="button"
        variant="outline"
        size="sm"
        :disabled="props.disabled"
        :aria-label="name"
        :class="buttonClass"
    >
        <CheckIcon v-if="copied" :class="props.surface === 'code' ? undefined : COPY_TICK" />
        <CopyIcon v-else />
        {{ failed ? status : copied ? labels.copied : name }}
    </Button>
    <Tooltip v-else as="label" :open="copied || failed || asked" @update:open="asked = $event">
        <template #trigger>
            <Button
                v-bind="rootAttrs()"
                data-slot="copy-button"
                type="button"
                variant="ghost"
                :size="SIZES[props.size]"
                :disabled="props.disabled"
                :class="buttonClass"
            >
                <CheckIcon
                    v-if="copied"
                    :class="props.surface === 'code' ? undefined : COPY_TICK"
                />
                <CopyIcon v-else />
            </Button>
        </template>
        <template #content>
            <template v-if="copied || failed">
                <span aria-hidden="true">{{ copied ? labels.copied : status }}</span>{{ ' '
                }}<span :class="COPY_SR_ONLY">{{ name }}</span>
            </template>
            <template v-else>{{ name }}</template>
        </template>
    </Tooltip>
    <span role="status" data-slot="copy-status" :class="COPY_SR_ONLY">{{ status }}</span>
</template>

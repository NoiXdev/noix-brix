<script setup lang="ts">
import { COMMENTS_LABELS } from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import type { ElementPassThrough } from '../../lib/passThrough';

/**
 * The attachments of one message, as a list of `CommentAttachment` boxes that wrap. It goes into a
 * message's `attachments` slot, which places what it is given; the list is named by the label
 * contract's `commentAttachments`, or by `label`.
 *
 * @slot default - - The `CommentAttachment` items.
 */
const props = defineProps<
    {
        /** The list's accessible name; the contract's `commentAttachments` when not given. */
        label?: string;
        class?: string;
    } & /* @vue-ignore */ ElementPassThrough
>();

const labels = useFamilyLabels(COMMENTS_LABELS);
</script>

<template>
    <ul
        data-slot="comment-attachment-list"
        :aria-label="props.label ?? labels.commentAttachments"
        :class="cn('m-0 flex list-none flex-wrap gap-2.5 p-0', props.class)"
    >
        <slot />
    </ul>
</template>

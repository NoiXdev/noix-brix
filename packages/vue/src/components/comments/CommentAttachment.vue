<script setup lang="ts">
import {
    COMMENTS_LABELS,
    formatBytes,
    formatLabel,
    safeHref as coreSafeHref,
} from '@noix-dev/brix-core';
import { computed, watchEffect } from 'vue';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { FileTextIcon } from '../icon';
import type { ElementPassThrough } from '../../lib/passThrough';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

/**
 * One file a message carries, as a box: a 1px `--border` edge, a 28px picture (`previewUrl`) or a
 * 16px file glyph in `--muted-foreground`, the name as a link in `--primary-on-wash`, cut when it
 * is long, and the size in 11px muted. An item of `CommentAttachments`.
 *
 * **The link is named with the size**, by the label contract's `commentAttachmentName` ("{name},
 * {size}"), so a reader hears how large a file is before opening it. The size is formatted in
 * decimal units (`formatBytes`).
 *
 * **Only a safe address is drawn.** `href` is drawn as a link when it is `http:`, `https:` or a
 * relative path, and `previewUrl` as a picture when it is one of those, `blob:` or a
 * `data:image/` value; anything else is not drawn (the name stays as text, the glyph replaces the
 * picture) and a development warning names it.
 *
 * **Opening it elsewhere.** `target` opens the link in another browsing context and always carries
 * `rel="noopener noreferrer"` with it; `download` marks it as a download, with the file name to
 * save under (`''` keeps the address's own). Neither is set by default, so a press opens the file
 * in the same tab.
 */
const props = defineProps<
    {
        /** The file's name, shown and read. */
        name: string;
        /** Where the file is opened or downloaded. */
        href: string;
        /** The file's size in bytes; `null` (an unknown size in a JSON payload) draws none. */
        size?: number | null;
        /** A picture of the file, drawn at 28px; null or not given draws the file glyph. */
        previewUrl?: string | null;
        /** The file's media type, given to the link as its `type`. */
        type?: string;
        /** Where the link opens (`_blank`, a frame's name); drawn with `rel="noopener noreferrer"`. */
        target?: string;
        /** Marks the link as a download, with the name to save under; `''` keeps the address's. */
        download?: string;
        class?: string;
    } & /* @vue-ignore */ ElementPassThrough
>();

/**
 * The address rule is core's `safeHref`, read as a link for `href` (so `blob:` is never a link,
 * `download` or not) and as a picture for `previewUrl`, with one reading of the family's own: an
 * empty or blank address, which core refuses, is drawn as it always was here. A value that is not
 * a string is not drawn.
 */
function isBlank(value: unknown): boolean {
    // eslint-disable-next-line no-control-regex
    return typeof value === 'string' && /^[\u0000- ]*$/.test(value);
}
function isAttachmentHref(href: unknown): boolean {
    return isBlank(href) || coreSafeHref(href as string, 'link') !== null;
}
function isAttachmentPreview(url: unknown): boolean {
    return isBlank(url) || coreSafeHref(url as string, 'picture') !== null;
}

const labels = useFamilyLabels(COMMENTS_LABELS);

const safeHref = computed(() => isAttachmentHref(props.href));
const preview = computed(() =>
    props.previewUrl !== undefined &&
    props.previewUrl !== null &&
    props.previewUrl !== '' &&
    isAttachmentPreview(props.previewUrl)
        ? props.previewUrl
        : undefined,
);
const sizeText = computed(() =>
    props.size === undefined || props.size === null ? undefined : formatBytes(props.size),
);
const linkName = computed(() =>
    sizeText.value === undefined
        ? props.name
        : formatLabel(labels.value.commentAttachmentName, {
              name: props.name,
              size: sizeText.value,
          }),
);

if (process.env.NODE_ENV !== 'production') {
    watchEffect(() => {
        if (!safeHref.value) {
            console.warn(`[brix] CommentAttachment: "${props.href}" is not drawn as a link.`);
        }
        const url = props.previewUrl;
        if (url !== undefined && url !== null && url !== '' && preview.value === undefined) {
            console.warn(`[brix] CommentAttachment: "${url}" is not drawn as a picture.`);
        }
    });
}

const NAME_CLASS = 'min-w-0 truncate font-semibold';
</script>

<template>
    <li
        data-slot="comment-attachment"
        :class="
            cn(
                'border-border flex max-w-[280px] items-center gap-2 rounded-lg border py-1.5 ps-2 pe-2.5 text-[12.5px]',
                props.class,
            )
        "
    >
        <img
            v-if="preview !== undefined"
            :src="preview"
            alt=""
            class="bg-muted -my-0.5 size-7 shrink-0 rounded object-cover"
        />
        <FileTextIcon v-else class="text-muted-foreground size-4 shrink-0" aria-hidden="true" />
        <a
            v-if="safeHref"
            :href="props.href"
            :type="props.type"
            :target="props.target"
            :rel="props.target === undefined ? undefined : 'noopener noreferrer'"
            :download="props.download"
            :aria-label="linkName"
            :class="
                cn(
                    NAME_CLASS,
                    'text-primary-on-wash focus-visible:ring-ring focus-visible:ring-offset-background rounded-[3px] underline underline-offset-3 outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
                )
            "
            >{{ props.name }}</a
        >
        <span v-else :class="cn(NAME_CLASS, 'text-foreground')">{{ props.name }}</span>
        <!-- The link's name already says the size, so the drawn one is not read twice. -->
        <span
            v-if="sizeText !== undefined"
            :aria-hidden="safeHref ? 'true' : undefined"
            class="text-muted-foreground shrink-0 text-[11px] tabular-nums"
            >{{ sizeText }}</span
        >
    </li>
</template>

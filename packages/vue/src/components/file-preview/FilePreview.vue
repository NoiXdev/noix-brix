<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { cn } from '../../lib/cn';
import { FileTextIcon } from '../icon';
import {
    FRAME_SIZE,
    PENDING_SM,
    ROUND_SIZE,
    TYPE_GLYPH,
    TYPE_LABEL,
    TYPE_SIZE,
    typeMark,
} from './frame';
import type { FilePreviewSize } from './frame';
import type { ElementPassThrough } from '../../lib/passThrough';

/**
 * The thumbnail of an uploaded file, or a frame saying it is on its way. Presentational:
 * it takes no focus and no input.
 *
 * It renders nothing without a file. With a file and no picture, or a picture that fails to
 * load, it shows the pending frame; a fresh `previewUrl` gets a fresh chance.
 *
 * `file` is the file just picked, before the stored picture exists. When it is an image the
 * thumbnail shows it at once, from an object URL the component makes; `previewUrl` replaces it
 * as soon as it is given, and while the stored picture fails to load the local one is shown
 * again rather than the pending frame. A `file` that is no image draws the pending frame. The
 * object URL is revoked when `file` changes, when it becomes `null` and on unmount, never while
 * it is shown. Setting `file` counts as having a file, whatever `hasFile` says. A `previewUrl`
 * that is set wins over `file`: a new pick over a stored picture shows the stored one until the
 * caller sets `previewUrl` to `null`.
 *
 * `size` is `md` by default, today's 120 × 160 (round 80); `sm` is 40 × 40 (round 32) and `lg`
 * 180 × 240 (round 120). At `sm` there is no room for words: the pending frame draws the spinner
 * alone and `label` becomes its name (`role="img"`).
 *
 * `name` and `type` say what the file is. When no picture is shown because there is none (no
 * `previewUrl`, no local picture) and the file is no image, the frame draws its type in capitals,
 * from the name's extension or else the MIME subtype, in place of the pending spinner: a document
 * has no picture on its way. At `md` and `lg` a file glyph stands above the word; at `sm` the word
 * stands alone at 12px while it has at most four letters, and the glyph alone stands for a longer
 * one, as for a file no short word names. Without either, or for an image, the pending frame is
 * today's.
 *
 * `settled` says no picture is coming: a frame that shows none, because none was given or the one
 * given failed to load (its `error` event), draws the type, or the glyph, at once. Without it a
 * failed picture draws the pending frame, as it always has.
 *
 * Every colour is a role, the picture's well included: the well is what shows through a
 * transparent image, and it is a surface (`muted`) rather than a chequerboard because this
 * component never promised to show transparency, only to hold a place.
 */
const props = withDefaults(
    defineProps<
        {
            /** The picture's address, or `null` while there is none yet. */
            previewUrl: string | null;
            /** Whether there is a file at all; without one nothing is drawn. */
            hasFile?: boolean;
            /**
             * The file just picked. An image is shown at once from an object URL, until
             * `previewUrl` arrives; any file counts as having one.
             */
            file?: File | null;
            /** Circular avatar-style preview (e.g. profile images) instead of the default rectangular thumbnail. */
            round?: boolean;
            /** The picture's alternative text; empty when not given, which marks it decorative. */
            alt?: string;
            /** The words in the pending frame; at `sm`, the frame's name instead. */
            label?: string;
            /** The frame's size: `sm` 40 × 40, `md` 120 × 160 (today's), `lg` 180 × 240. */
            size?: FilePreviewSize;
            /** The file's name; its extension is the type drawn for a file with no picture. */
            name?: string;
            /** The file's MIME type; a type that is no image draws its label when there is no picture. */
            type?: string;
            /**
             * No picture is on its way: with none shown (none given, or one that failed to load) the
             * frame draws the file's type, or a file glyph, at once and never the pending frame.
             */
            settled?: boolean;
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ ElementPassThrough
    >(),
    {
        hasFile: false,
        round: false,
        alt: '',
        label: 'Preview is being created…',
        size: 'md',
        name: undefined,
        type: undefined,
        settled: false,
    },
);

// A freshly-signed preview URL can 404 until the async thumbnail job writes
// it, so an image load failure falls back to the same pending placeholder.
const errored = ref(false);
watch(
    () => props.previewUrl,
    () => {
        errored.value = false;
    },
);

// One object URL per image file, revoked when the file moves on and on unmount.
const localUrl = ref<string | null>(null);
const localErrored = ref(false);
function revokeLocal(): void {
    if (localUrl.value !== null) URL.revokeObjectURL(localUrl.value);
    localUrl.value = null;
}
watch(
    () => props.file,
    (file) => {
        revokeLocal();
        localErrored.value = false;
        if (file && file.type.startsWith('image/')) localUrl.value = URL.createObjectURL(file);
    },
    { immediate: true },
);
onBeforeUnmount(revokeLocal);

const present = computed(() => props.hasFile || props.file != null);
const storedShown = computed(() => props.previewUrl !== null && !errored.value);
const shownUrl = computed<string | null>(() => {
    if (storedShown.value) return props.previewUrl;
    if (localUrl.value !== null && !localErrored.value) return localUrl.value;
    return null;
});
const showImage = computed(() => shownUrl.value !== null);
const noPicture = computed(() => props.previewUrl === null && localUrl.value === null);
const shownType = computed(() =>
    present.value && !showImage.value && (props.settled || noPicture.value)
        ? typeMark(props.name, props.type, props.settled, props.size)
        : null,
);
const showPending = computed(() => present.value && !showImage.value && shownType.value === null);

function onImageError(): void {
    if (storedShown.value) errored.value = true;
    else localErrored.value = true;
}
</script>

<template>
    <div
        v-if="present"
        :class="
            cn(
                'bg-muted relative shrink-0 overflow-hidden',
                round ? ROUND_SIZE[size] : FRAME_SIZE[size],
                props.class,
            )
        "
    >
        <img
            v-if="showImage"
            :src="shownUrl!"
            :alt="alt"
            class="h-full w-full object-cover"
            @error="onImageError"
        />
        <div v-else-if="shownType !== null" :class="cn(TYPE_LABEL, TYPE_SIZE[size])">
            <FileTextIcon
                v-if="size !== 'sm' || shownType.word === null"
                :class="TYPE_GLYPH[size]"
            />
            {{ shownType.word }}
        </div>
        <div
            v-else-if="showPending && size === 'sm'"
            role="img"
            :aria-label="label"
            :class="PENDING_SM"
        >
            <span
                class="border-border border-t-primary h-4 w-4 animate-spin rounded-full border-2 motion-reduce:animate-none"
            />
        </div>
        <div
            v-else-if="showPending"
            class="text-foreground border-muted-foreground flex h-full w-full flex-col items-center justify-center gap-2.5 border border-dashed px-2 text-center text-[11px]"
        >
            <span
                class="border-border border-t-primary h-6 w-6 animate-spin rounded-full border-2 motion-reduce:animate-none"
            />
            <span>{{ label }}</span>
        </div>
    </div>
</template>

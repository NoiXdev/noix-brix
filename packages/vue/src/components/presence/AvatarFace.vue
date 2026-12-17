<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { type ClassValue, cn } from '../../lib/cn';
import { AVATAR_FACE, AVATAR_PICTURE } from './presenceClasses';

/**
 * The round face the presence family draws in three places: an `Avatar`, a face of an
 * `AvatarGroup` and the face form of a `PresenceChip`. Private: not exported, and it carries no
 * name of its own, because each of the three says who it is in its own way.
 *
 * The initials are always drawn and the picture is laid over them, so a picture that fails to load
 * is taken away and leaves the initials, never a broken frame. A failure that happened before the
 * component was mounted (a server render whose picture failed before hydration) is read on mount
 * from the image itself. A new `src` tries again.
 */
const props = defineProps<{
    /** The letters drawn when there is no picture, or when it fails. */
    initials: string;
    /** The picture. Null, undefined or empty all mean "no picture". */
    src?: string | null;
    /** The size, a cut-out or the overlap, laid over the face's own classes. */
    class?: ClassValue;
}>();

const failed = ref(false);
const image = ref<HTMLImageElement | null>(null);
const picture = (): string | null =>
    typeof props.src === 'string' && props.src !== '' && !failed.value ? props.src : null;

watch(
    () => props.src,
    () => {
        failed.value = false;
    },
);
onMounted(() => {
    const element = image.value;
    if (element && element.complete && element.naturalWidth === 0 && element.currentSrc !== '') {
        failed.value = true;
    }
});
</script>

<template>
    <span data-slot="avatar-face" :class="cn(AVATAR_FACE, props.class)"
        ><span data-slot="avatar-initials" aria-hidden="true">{{ props.initials }}</span
        ><img
            v-if="picture()"
            ref="image"
            data-slot="avatar-picture"
            :src="picture()!"
            alt=""
            :class="AVATAR_PICTURE"
            @error="failed = true"
    /></span>
</template>

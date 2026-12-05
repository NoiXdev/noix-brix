import { subscribeAppearance } from '@noix-dev/brix-core';
import { onBeforeUnmount, onMounted, ref, type Ref } from 'vue';

/**
 * A counter that goes up whenever the appearance changes, for a computed to read so that it
 * is evaluated again. Colours read for a canvas are not reactive, so nothing else would tell
 * the chart that the theme moved.
 *
 * It follows `subscribeAppearance` and not the document, as that module's own documentation
 * asks. The limit is the module's too: a host that writes `data-brix-theme` itself notifies nobody.
 */
export function useAppearanceRevision(): Ref<number> {
    const revision = ref(0);
    let stop: (() => void) | undefined;
    onMounted(() => {
        stop = subscribeAppearance(() => {
            revision.value += 1;
        });
    });
    onBeforeUnmount(() => stop?.());
    return revision;
}

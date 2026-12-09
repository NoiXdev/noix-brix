import { copyShortcutKeys, formatLabel, writeToClipboard } from '@noix-dev/brix-core';
import { onBeforeUnmount, ref, type Ref } from 'vue';
import { useUiLabels } from '../../labels';

/** How long a copy says so, in milliseconds. */
export const COPIED_MS = 2000;

/** What `useCopy` reads and reports. Each is read at the press, so a prop may change. */
export interface CopyOptions {
    /** The text to copy, when `getValue` is not given. */
    value: () => string | undefined;
    /** Where the text comes from instead: awaited, and a throw or rejection is a failure. */
    getValue: () => (() => string | Promise<string>) | undefined;
    /** Called once the text is on the clipboard. */
    copied: (value: string) => void;
    /** Called when it could not be copied. */
    failed: () => void;
}

/**
 * The press of a copy button, shared by the three families: read the text, write it, hold the
 * `copied` state for two seconds and say what happened in the live region's text. A second press
 * restarts the window; the timer goes with the component. Private to the family.
 */
export function useCopy(options: CopyOptions): {
    copied: Ref<boolean>;
    status: Ref<string>;
    copy: () => Promise<boolean>;
} {
    const labels = useUiLabels();
    const copied = ref(false);
    const status = ref('');
    let timer: ReturnType<typeof setTimeout> | undefined;
    let gone = false;

    function window_(): void {
        clearTimeout(timer);
        timer = setTimeout(() => {
            copied.value = false;
            status.value = '';
        }, COPIED_MS);
    }

    function fail(): false {
        if (gone) return false;
        copied.value = false;
        status.value = formatLabel(labels.value.copyFailed, {
            keys: copyShortcutKeys().join('+'),
        });
        window_();
        options.failed();
        return false;
    }

    async function copy(): Promise<boolean> {
        let text: string;
        try {
            const read = options.getValue();
            text = read ? await read() : (options.value() ?? '');
        } catch {
            return fail();
        }
        const written = await writeToClipboard(text);
        if (gone) return written;
        if (!written) return fail();
        copied.value = true;
        status.value = labels.value.copied;
        window_();
        options.copied(text);
        return true;
    }

    onBeforeUnmount(() => {
        gone = true;
        clearTimeout(timer);
    });

    return { copied, status, copy };
}

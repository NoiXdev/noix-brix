import { COPY_LABELS, copyShortcutKeys, formatLabel, writeToClipboard } from '@noix-dev/brix-core';
import { onBeforeUnmount, ref, type Ref } from 'vue';
import { useFamilyLabels } from '../../lib/familyLabels';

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
    /**
     * The wording of the failure in place of "Copying did not work.", with `{keys}` where the
     * shortcut goes: for a caller that has selected the text, and no other.
     */
    failedLabel?: () => string | undefined;
}

/**
 * The press of a copy button, shared by the three families: read the text, write it, hold the
 * `copied` state for two seconds and say what happened in the live region's text. A second press
 * restarts the window; the timer goes with the component. Private to the family.
 */
export function useCopy(options: CopyOptions): {
    copied: Ref<boolean>;
    failed: Ref<boolean>;
    status: Ref<string>;
    copy: () => Promise<boolean>;
} {
    const labels = useFamilyLabels(COPY_LABELS);
    const copied = ref(false);
    const failed = ref(false);
    const status = ref('');
    let timer: ReturnType<typeof setTimeout> | undefined;
    let gone = false;

    /**
     * Says `text` in the live region. A message equal to the last one changes nothing in the
     * document and so is not announced again: it takes or loses a zero-width mark, which a reader
     * ignores, so that the text always differs from what it replaces.
     */
    function say(text: string): void {
        const now = status.value;
        status.value = now === text ? text + '\u200B' : text;
    }

    function window_(): void {
        clearTimeout(timer);
        timer = setTimeout(() => {
            copied.value = false;
            failed.value = false;
            status.value = '';
        }, COPIED_MS);
    }

    function fail(): false {
        if (gone) return false;
        copied.value = false;
        failed.value = true;
        say(
            formatLabel(options.failedLabel?.() ?? labels.value.copyFailed, {
                keys: copyShortcutKeys().join('+'),
            }),
        );
        window_();
        options.failed();
        return false;
    }

    async function copy(): Promise<boolean> {
        let text: unknown;
        try {
            const read = options.getValue();
            text = read ? await read() : options.value();
        } catch {
            return fail();
        }
        if (gone) return false;
        // Only text is written: anything else would reach the clipboard as its string form.
        if (typeof text !== 'string' || text === '') return fail();
        const written = await writeToClipboard(text);
        if (gone) return written;
        if (!written) return fail();
        copied.value = true;
        failed.value = false;
        say(labels.value.copied);
        window_();
        options.copied(text);
        return true;
    }

    onBeforeUnmount(() => {
        gone = true;
        clearTimeout(timer);
    });

    return { copied, failed, status, copy };
}

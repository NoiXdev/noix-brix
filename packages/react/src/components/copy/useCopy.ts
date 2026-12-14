import { COPY_LABELS, copyShortcutKeys, formatLabel, writeToClipboard } from '@noix-dev/brix-core';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';

/** How long a copy says so, in milliseconds. */
export const COPIED_MS = 2000;

/** What `useCopy` reads and reports. Each is read at the press, so a prop may change. */
export interface CopyOptions {
    /** The text to copy, when `getValue` is not given. */
    value?: string;
    /** Where the text comes from instead: awaited, and a throw or rejection is a failure. */
    getValue?: () => string | Promise<string>;
    /** Called once the text is on the clipboard. */
    onCopied?: (value: string) => void;
    /** Called when it could not be copied. */
    onCopyFailed?: () => void;
    /**
     * The wording of the failure in place of "Copying did not work.", with `{keys}` where the
     * shortcut goes: for a caller that has selected the text, and no other.
     */
    failedLabel?: string;
}

/**
 * The press of a copy button, shared by the three families: read the text, write it, hold the
 * `copied` state for two seconds and say what happened in the live region's text. A second press
 * restarts the window; the timer goes with the component. Private to the family.
 */
export function useCopy(options: CopyOptions): {
    copied: boolean;
    failed: boolean;
    status: string;
    copy: () => Promise<boolean>;
} {
    const labels = useFamilyLabels(COPY_LABELS);
    const [copied, setCopied] = useState(false);
    const [failed, setFailed] = useState(false);
    const [status, setStatus] = useState('');
    const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const gone = useRef(false);
    // Read at the press, so the callback stays stable and never closes over a stale prop.
    const latest = useRef({ options, labels });
    useEffect(() => {
        latest.current = { options, labels };
    });

    useEffect(() => {
        gone.current = false;
        return () => {
            gone.current = true;
            clearTimeout(timer.current);
        };
    }, []);

    // A message equal to the last one changes nothing in the document and so is not announced
    // again: it takes or loses a zero-width mark, which a reader ignores.
    const say = useCallback((text: string): void => {
        setStatus((now) => (now === text ? text + '\u200B' : text));
    }, []);

    const copy = useCallback(async (): Promise<boolean> => {
        const hold = (): void => {
            clearTimeout(timer.current);
            timer.current = setTimeout(() => {
                setCopied(false);
                setFailed(false);
                setStatus('');
            }, COPIED_MS);
        };
        const fail = (): false => {
            if (gone.current) return false;
            setCopied(false);
            setFailed(true);
            say(
                formatLabel(
                    latest.current.options.failedLabel ?? latest.current.labels.copyFailed,
                    { keys: copyShortcutKeys().join('+') },
                ),
            );
            hold();
            latest.current.options.onCopyFailed?.();
            return false;
        };
        let text: unknown;
        try {
            const { getValue, value } = latest.current.options;
            text = getValue ? await getValue() : value;
        } catch {
            return fail();
        }
        if (gone.current) return false;
        // Only text is written: anything else would reach the clipboard as its string form.
        if (typeof text !== 'string' || text === '') return fail();
        const written = await writeToClipboard(text);
        if (gone.current) return written;
        if (!written) return fail();
        setCopied(true);
        setFailed(false);
        say(latest.current.labels.copied);
        hold();
        latest.current.options.onCopied?.(text);
        return true;
    }, [say]);

    return { copied, failed, status, copy };
}

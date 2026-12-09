import { copyShortcutKeys, formatLabel, writeToClipboard } from '@noix-dev/brix-core';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useUiLabels } from '../../labels';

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
}

/**
 * The press of a copy button, shared by the three families: read the text, write it, hold the
 * `copied` state for two seconds and say what happened in the live region's text. A second press
 * restarts the window; the timer goes with the component. Private to the family.
 */
export function useCopy(options: CopyOptions): {
    copied: boolean;
    status: string;
    copy: () => Promise<boolean>;
} {
    const labels = useUiLabels();
    const [copied, setCopied] = useState(false);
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

    const copy = useCallback(async (): Promise<boolean> => {
        const hold = (): void => {
            clearTimeout(timer.current);
            timer.current = setTimeout(() => {
                setCopied(false);
                setStatus('');
            }, COPIED_MS);
        };
        const fail = (): false => {
            if (gone.current) return false;
            setCopied(false);
            setStatus(
                formatLabel(latest.current.labels.copyFailed, {
                    keys: copyShortcutKeys().join('+'),
                }),
            );
            hold();
            latest.current.options.onCopyFailed?.();
            return false;
        };
        let text: string;
        try {
            const { getValue, value } = latest.current.options;
            text = getValue ? await getValue() : (value ?? '');
        } catch {
            return fail();
        }
        const written = await writeToClipboard(text);
        if (gone.current) return written;
        if (!written) return fail();
        setCopied(true);
        setStatus(latest.current.labels.copied);
        hold();
        latest.current.options.onCopied?.(text);
        return true;
    }, []);

    return { copied, status, copy };
}

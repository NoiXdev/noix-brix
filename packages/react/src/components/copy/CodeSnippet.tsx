import { COPY_LABELS, copyShortcutKeys, selectElementText } from '@noix-dev/brix-core';
import { useEffect, useRef, useState } from 'react';
import type { ComponentPropsWithRef } from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { CopyButton } from './CopyButton';
import { CopyHint } from './CopyHint';
import { CODE_SNIPPET, CODE_SNIPPET_BUTTON, CODE_SNIPPET_CODE } from './copyClasses';

export type CodeSnippetProps = Omit<ComponentPropsWithRef<'div'>, 'children'> & {
    /** The code, as it is drawn and copied. */
    code: string;
    /** The copy button's name. */
    label?: string;
    /** The code is on the clipboard: what was copied. */
    onCopied?: (value: string) => void;
    /** The code could not be copied. */
    onCopyFailed?: () => void;
};

/**
 * A block of code to read and copy, on the code surface (`--code-foreground` on `--code-surface`,
 * the editor's roles; the surface does not follow the mode). It draws the text as it is, with no
 * syntax colouring and no wrapping: a long line scrolls, and the code is a tab stop so that it
 * can be scrolled from the keyboard, with the ordinary focus ring (on the page, where the code
 * ink would vanish in a light mode).
 *
 * The copy button sits at the top right, in the root and outside the scroller, so it never
 * scrolls away or clips. When the clipboard refuses, the code is selected and a hint names the
 * keys to press.
 */
export function CodeSnippet({
    code,
    label,
    onCopied,
    onCopyFailed,
    className,
    ...rest
}: CodeSnippetProps) {
    const labels = useFamilyLabels(COPY_LABELS);
    const codeEl = useRef<HTMLPreElement | null>(null);
    // The code a failed copy was for: the hint goes when the code changes.
    const [failedFor, setFailedFor] = useState<string | null>(null);
    const failed = failedFor === code;
    const [keys, setKeys] = useState<string[]>([]);
    // Whether the code is wider or taller than its box: only then does it need the keyboard. A
    // resize observer reports once when it starts, so no reading is taken in the effect itself.
    const [scrolls, setScrolls] = useState(false);
    useEffect(() => {
        const el = codeEl.current;
        if (!el || typeof ResizeObserver === 'undefined') return;
        const observer = new ResizeObserver(() => {
            setScrolls(el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight);
        });
        observer.observe(el);
        return () => observer.disconnect();
    }, [code]);

    return (
        <div {...rest} data-slot="code-snippet" className={cn(CODE_SNIPPET, className)}>
            <pre
                ref={codeEl}
                data-slot="code-snippet-code"
                tabIndex={scrolls ? 0 : undefined}
                role={scrolls ? 'region' : undefined}
                aria-label={scrolls ? labels.codeSnippet : undefined}
                className={CODE_SNIPPET_CODE}
            >
                {code}
            </pre>
            <CopyButton
                value={code}
                label={label ?? labels.copyCode}
                surface="code"
                failedLabel={labels.copyPressKeys}
                size="sm"
                className={CODE_SNIPPET_BUTTON}
                onCopied={(copied) => {
                    setFailedFor(null);
                    onCopied?.(copied);
                }}
                onCopyFailed={() => {
                    setKeys(copyShortcutKeys());
                    setFailedFor(code);
                    if (codeEl.current) selectElementText(codeEl.current);
                    onCopyFailed?.();
                }}
            />
            {failed ? <CopyHint template={labels.copyPressKeys} keys={keys} /> : null}
        </div>
    );
}

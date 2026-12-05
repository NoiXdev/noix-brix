import { copyRuns } from '../../../playground/src/lib/copy';

/**
 * Page copy with its backtick runs drawn as `<code>`, through the Vue playground's own
 * splitter. No raw HTML anywhere: the runs are ordinary nodes, so nothing in the copy can
 * become markup.
 */
export function CopyText({ text }: { text: string }) {
    return copyRuns(text).map((run, index) =>
        run.code ? (
            <code
                key={index}
                className="bg-muted text-foreground rounded px-1 py-0.5 font-mono text-[0.95em]"
            >
                {run.text}
            </code>
        ) : (
            run.text
        ),
    );
}

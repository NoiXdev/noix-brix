import type { EditorView } from '@codemirror/view';

/**
 * One problem in the document, for `diagnostics`: a range in document offsets (`from`, `to`), or
 * a 1-based `line` with an optional 1-based `column`. Values out of range are clamped; an entry
 * with neither a range nor a line is dropped.
 */
export interface CodeDiagnostic {
    from?: number;
    to?: number;
    line?: number;
    column?: number;
    severity: 'error' | 'warning' | 'hint';
    message: string;
}

/** A diagnostic placed in a document: offsets, and the line and column the list prints. */
export interface PlacedDiagnostic {
    from: number;
    to: number;
    line: number;
    column: number;
    severity: CodeDiagnostic['severity'];
    message: string;
}

const SEVERITIES = new Set(['error', 'warning', 'hint']);

function clamp(value: number, low: number, high: number): number {
    return Math.min(Math.max(Math.floor(value), low), high);
}

/**
 * Places every diagnostic in `text`, in document order. A `line` with no `column` marks the
 * whole line; a column marks the word that starts there (one character when none does).
 */
export function placeDiagnostics(
    text: string,
    diagnostics: readonly CodeDiagnostic[] | undefined,
): PlacedDiagnostic[] {
    if (diagnostics === undefined) return [];
    const lines = text.split('\n');
    const starts: number[] = [];
    let offset = 0;
    for (const line of lines) {
        starts.push(offset);
        offset += line.length + 1;
    }
    const lineAt = (position: number): number => {
        let index = 0;
        while (index + 1 < starts.length && starts[index + 1]! <= position) index += 1;
        return index;
    };
    const placed: PlacedDiagnostic[] = [];
    for (const entry of diagnostics) {
        if (!SEVERITIES.has(entry.severity) || typeof entry.message !== 'string') continue;
        let from: number;
        let to: number;
        if (Number.isFinite(entry.from)) {
            from = clamp(entry.from!, 0, text.length);
            to = Number.isFinite(entry.to) ? clamp(entry.to!, from, text.length) : from;
        } else if (Number.isFinite(entry.line)) {
            const index = clamp(entry.line!, 1, lines.length) - 1;
            const lineText = lines[index]!;
            const start = starts[index]!;
            if (Number.isFinite(entry.column)) {
                const column = clamp(entry.column!, 1, lineText.length + 1) - 1;
                const word = /^\S+/.exec(lineText.slice(column))?.[0].length ?? 0;
                from = start + column;
                to = start + Math.min(column + Math.max(word, 1), lineText.length);
            } else {
                from = start;
                to = start + lineText.length;
            }
        } else {
            continue;
        }
        const index = lineAt(from);
        placed.push({
            from,
            to: Math.max(to, from),
            line: index + 1,
            column: from - starts[index]! + 1,
            severity: entry.severity,
            message: entry.message,
        });
    }
    return placed.sort((a, b) => a.from - b.from);
}

/** A shape drawn in a role: the mask is the glyph, the role is the paint. */
function mark(svg: string, role: string): Record<string, string> {
    const url = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
    return {
        content: 'none',
        width: '10px',
        height: '10px',
        backgroundColor: `var(${role})`,
        maskImage: url,
        maskRepeat: 'no-repeat',
        maskSize: 'contain',
        WebkitMaskImage: url,
        WebkitMaskRepeat: 'no-repeat',
        WebkitMaskSize: 'contain',
    };
}

const SVG = (body: string) =>
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10">${body}</svg>`;

/** Which syntax role each severity is drawn in, and its glyph. */
const SEVERITY_LOOK = {
    error: {
        role: '--syntax-invalid',
        glyph: SVG('<path d="M2 2l6 6M8 2l-6 6" stroke="#000" stroke-width="2" fill="none"/>'),
    },
    warning: { role: '--syntax-attribute', glyph: SVG('<path d="M5 1l4.5 8h-9z"/>') },
    info: { role: '--syntax-meta', glyph: SVG('<circle cx="5" cy="5" r="4"/>') },
} as const;

/**
 * The look of the lint library's marks on the code surface: a cross, a triangle and a circle in
 * `--syntax-invalid`, `--syntax-attribute` and `--syntax-meta` in a 16px column, a 1px wavy
 * underline under the span in the same role, no line wash, and the hover message in the shipped
 * tooltip's colours (`--background` on `--foreground`). The library calls a hint `info`.
 */
function lintThemeSpec(): Record<string, Record<string, string>> {
    const spec: Record<string, Record<string, string>> = {
        '.cm-gutter-lint': { width: '16px' },
        '.cm-gutter-lint .cm-gutterElement': {
            padding: '0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
        },
        '.cm-tooltip.cm-tooltip-lint': {
            backgroundColor: 'var(--foreground)',
            color: 'var(--background)',
            border: 'none',
            borderRadius: '6px',
            fontSize: '12px',
            padding: '0',
        },
        '.cm-tooltip-lint .cm-diagnostic': {
            padding: '4px 8px',
            borderLeft: 'none',
            whiteSpace: 'pre-wrap',
        },
        '.cm-lintPoint:after': { display: 'none' },
    };
    for (const [severity, look] of Object.entries(SEVERITY_LOOK)) {
        spec[`.cm-lint-marker-${severity}`] = mark(look.glyph, look.role);
        spec[`.cm-lintRange-${severity}`] = {
            backgroundImage: 'none',
            textDecorationLine: 'underline',
            textDecorationStyle: 'wavy',
            textDecorationThickness: '1px',
            textDecorationColor: `var(${look.role})`,
            textUnderlineOffset: '3px',
        };
    }
    return spec;
}

/**
 * Hands the placed diagnostics to a running view, loading `@codemirror/lint` the first time it is
 * needed and never before: a view whose caller gives no diagnostics never imports it. The first
 * call adds the lint column (before the line numbers) and the look above to the view.
 */
export function createDiagnosticsSync(onLoadError: (error: unknown) => void): {
    sync: (view: EditorView, diagnostics: readonly PlacedDiagnostic[] | undefined) => void;
    /** Says the view is destroyed, so a load that settles later draws nothing on it. */
    forget: (view: EditorView) => void;
} {
    let loading: Promise<typeof import('@codemirror/lint')> | null = null;
    const installed = new WeakSet<EditorView>();
    const gone = new WeakSet<EditorView>();
    let latest = 0;
    return {
        sync(view, diagnostics) {
            if (diagnostics === undefined && loading === null) return;
            const turn = (latest += 1);
            loading ??= import('@codemirror/lint');
            void Promise.all([loading, import('@codemirror/state'), import('@codemirror/view')])
                .then(([lint, { Prec, StateEffect }, { EditorView: View }]) => {
                    // A newer call wins, and a view destroyed while the library loaded is left alone.
                    if (turn !== latest || gone.has(view)) return;
                    if (!installed.has(view)) {
                        installed.add(view);
                        view.dispatch({
                            effects: StateEffect.appendConfig.of([
                                Prec.highest(lint.lintGutter()),
                                View.theme(lintThemeSpec(), { dark: true }),
                            ]),
                        });
                    }
                    const length = view.state.doc.length;
                    view.dispatch(
                        lint.setDiagnostics(
                            view.state,
                            (diagnostics ?? []).map((entry) => ({
                                from: Math.min(entry.from, length),
                                to: Math.min(entry.to, length),
                                severity: entry.severity === 'hint' ? 'info' : entry.severity,
                                message: entry.message,
                            })),
                        ),
                    );
                })
                .catch((error: unknown) => onLoadError(error));
        },
        forget(view) {
            gone.add(view);
        },
    };
}

/** The Tab hint's words, split around its two keys, so each key can be drawn as a chip. */
export function hintParts(
    template: string,
    keys: { tab: string; esc: string },
): { text: string; key: boolean }[] {
    return template
        .split(/(\{tab\}|\{esc\})/)
        .filter((part) => part !== '')
        .map((part) =>
            part === '{tab}'
                ? { text: keys.tab, key: true }
                : part === '{esc}'
                  ? { text: keys.esc, key: true }
                  : { text: part, key: false },
        );
}

/** Names a severity with the label contract's word for it. */
export function severityWord(
    severity: CodeDiagnostic['severity'],
    labels: { codeEditorError: string; codeEditorWarning: string; codeEditorHint: string },
): string {
    return severity === 'error'
        ? labels.codeEditorError
        : severity === 'warning'
          ? labels.codeEditorWarning
          : labels.codeEditorHint;
}

/** The problem list's look, shared by both packages' markup. */
export const problemListClass =
    'bg-(--code-surface) border-(--code-foreground)/15 m-0 grid shrink-0 list-none gap-0.5 border-t p-1 font-mono text-[12px]';
export const problemButtonClass =
    'text-(--code-foreground) focus-visible:ring-(color:--code-foreground) focus-visible:ring-offset-(--code-surface) flex w-full items-baseline gap-2 rounded-sm px-2 py-1 text-left outline-none hover:bg-(--code-foreground)/10 focus-visible:ring-2 focus-visible:ring-offset-2';
export const problemPlaceClass = 'shrink-0 text-(--code-foreground)/55 tabular-nums';
export const tabHintClass =
    'text-(--code-foreground)/55 pointer-events-none absolute right-3 bottom-1.5 flex items-center gap-1 font-sans text-[11px]';
export const keyChipClass =
    'bg-(--code-foreground)/10 text-(--code-foreground) rounded-[4px] px-1 font-mono text-[10.5px] leading-[16px]';

/** Each severity's ink, for the mark the problem list draws before an entry. */
export const severityInkClass = {
    error: 'text-(--syntax-invalid)',
    warning: 'text-(--syntax-attribute)',
    hint: 'text-(--syntax-meta)',
} as const;

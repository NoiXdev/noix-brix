import { createContext, createElement, useContext, type ReactNode } from 'react';
import { CopyText } from './CopyText';

type Level = 'h2' | 'h3';

/**
 * Under a page that has its own `h2` sections (`FamilyPage`) a block is a level lower; on a
 * page that has none it is the `h2`. The page says which by providing this.
 */
export const DemoBlockLevel = createContext<Level>('h2');

/**
 * One group of states, side by side. The heading says which states, the note says what to
 * look at, and the content sits on the page background rather than in a card so the
 * components are judged against the surface they are most often used on.
 *
 * The note may name classes and props in `backticks`; they are rendered as `<code>`.
 */
export function DemoBlock({
    title,
    note = '',
    level,
    children,
}: {
    title: string;
    note?: string;
    level?: Level;
    children: ReactNode;
}) {
    const inherited = useContext(DemoBlockLevel);
    // A tag name chosen at render, not a component: `createElement` says so to the linter,
    // which reads a capitalised local as a component created during render.
    const heading = createElement(
        level ?? inherited,
        { className: 'font-heading text-sm font-semibold tracking-wide uppercase' },
        title,
    );

    return (
        <section className="grid min-w-0 gap-3">
            <div className="grid gap-0.5">
                {heading}
                {note ? (
                    <p className="text-muted-foreground max-w-3xl text-xs">
                        <CopyText text={note} />
                    </p>
                ) : null}
            </div>
            <div className="border-border min-w-0 rounded-xl border border-dashed p-4">
                {children}
            </div>
        </section>
    );
}

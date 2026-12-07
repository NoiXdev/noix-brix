import { Fragment, type ComponentProps } from 'react';
import { cn } from '../../lib/cn';

export type KeycapProps = Omit<ComponentProps<'span'>, 'children'> & {
    /** The keys of the shortcut, in order, each drawn as one cap: `['Ctrl', 'K']`. */
    keys: string[];
};

/**
 * A keyboard shortcut drawn as keys: `['Ctrl', 'K']` is two caps with a `+` between them.
 *
 * **The keys are a prop, and there is no slot for a glyph.** A key's text _is_ its name, so
 * `keys` is a list of strings and each one lands in a `<kbd>`, which is what a screen reader
 * announces as a key. A named slot would invite an icon where a character belongs, and an
 * icon has no text for that announcement to read. Write the character itself (`⌘`, `↵`, `⇧`)
 * when the key is drawn as one. Icons are slots elsewhere in this package (ADR 0013) because
 * an icon is a drawing the caller owns; a key name is not.
 *
 * **Why this is not the menu's hint class.** `menuItemHintClass` is quiet text at the end of a
 * row: it takes the row's highlighted ink and draws no key face, no border and no separate
 * keys, and it is a class on a caller's own element rather than an element. This is the
 * thing that class is not: one element per key, with a face. Any component that shows a
 * keyboard hint can use it, which is why it has its own directory rather than living inside
 * the first family that wanted one.
 *
 * Every colour is a role token or the surrounding ink. The face is `--muted` under
 * `--foreground` rather than `--muted-foreground`: role on role is not a gated pair, and
 * `--muted-foreground` over `--muted` is below AA in one theme (see the note in
 * `../badge/index.ts`). Each face carries its own background, so a keycap can sit on any
 * surface. The separator is the one part that does not: it names no colour and inherits the
 * ink around it (`currentColor`), so it matches the text it sits among on a page, a card or
 * a primary button alike, with no pairing of its own. The edge is `--border`, which is below
 * 3:1 and recorded as decoration in `contract.json`; the cue is the key's name.
 *
 * An empty `keys` renders no keys, no separator and an empty wrapper.
 */
export function Keycap({ keys, className, ...rest }: KeycapProps) {
    return (
        <span
            {...rest}
            data-slot="keycap"
            className={cn('inline-flex items-center gap-1 whitespace-nowrap', className)}
        >
            {keys.map((key, index) => (
                <Fragment key={index}>
                    {index > 0 && (
                        <span data-slot="keycap-separator" className="text-[10.5px]">
                            +
                        </span>
                    )}
                    <kbd className="border-border bg-muted text-foreground inline-flex min-w-[1.5em] items-center justify-center rounded-md border border-b-2 px-1.5 py-px font-sans text-[10.5px] leading-4 font-semibold">
                        {key}
                    </kbd>
                </Fragment>
            ))}
        </span>
    );
}

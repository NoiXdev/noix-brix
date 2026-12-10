import type { ComponentProps } from 'react';
import { cn } from '../../lib/cn';
import { SearchIcon } from '../icon';
import { Keycap } from '../keycap';

export type ResultWindowTriggerProps = Omit<ComponentProps<'button'>, 'children' | 'type'> & {
    /** The button's text and its accessible name ("Search"). */
    label: string;
    /** The shortcut to show, one cap per key (`['⌘', 'K']`). None by default. */
    keys?: string[];
};

/**
 * The button a result window opens from: drawn like the outline button, in the placeholder ink,
 * with a search glyph, its `label` and the keycaps of the caller's shortcut. Its name is its
 * label; the glyph and the keycaps are hidden from assistive technology. A consumer's `ref` and
 * DOM props land on the native button.
 *
 * Restated from the Vue family (`ResultWindowTrigger.vue`). It opens nothing itself and binds no
 * key: the caller sets the window's `open` from its own `onClick`, and wires the shortcut it shows
 * (the window's docblock has a recipe for Ctrl/Cmd+K).
 */
export function ResultWindowTrigger({ label, keys, className, ...rest }: ResultWindowTriggerProps) {
    return (
        <button
            {...rest}
            type="button"
            className={cn(
                'bg-background border-border text-muted-foreground inline-flex h-8 w-60 items-center gap-2 rounded-lg border ps-2.5 pe-1.5 text-[13px]',
                'focus-visible:ring-ring focus-visible:ring-offset-background outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
                className,
            )}
        >
            <SearchIcon aria-hidden="true" className="size-4 shrink-0" />
            <span className="truncate">{label}</span>
            {(keys ?? []).map((key, index) => (
                <Keycap
                    // The caps are positions in one shortcut; a key may repeat.
                    key={index}
                    keys={[key]}
                    aria-hidden="true"
                    className={index === 0 ? 'ms-auto' : 'ms-0.5'}
                />
            ))}
        </button>
    );
}

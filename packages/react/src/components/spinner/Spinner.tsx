import { Children, type ComponentProps, type ReactNode } from 'react';
import { cn } from '../../lib/cn';

export type SpinnerProps = Omit<ComponentProps<'svg'>, 'children'> & {
    /** `sm` (14px) or `default` (16px, alone). */
    size?: 'sm' | 'default';
    /** The words beside the spinner. Given, they make the spinner a status line. */
    children?: ReactNode;
};

/**
 * A small turning arc that says work is under way, alone or beside a few words.
 *
 * The drawing is a track and an arc on a 16 grid, both in the surrounding ink
 * (`stroke="currentColor"`): the track at 25% is decoration, the arc is whatever ink the spinner
 * sits in, so on a button it is that button's label ink and on a status line it is the line's
 * `--muted-foreground`. It names no colour of its own and adds no pairing to the contract. An arc
 * owes the 3:1 of a non-text indicator, and on every ground the shipped parts draw it it clears
 * that: 3.58 at the thinnest, a destructive button hovered on a panel in graphite dark (whose
 * label ink is a recorded, not an enforced, pairing), 4.73 on a status line.
 *
 * **The drawing is always hidden** (`aria-hidden`): a turning arc has nothing to say to a screen
 * reader. Alone it announces nothing; the caller that wants something said gives it words.
 *
 * **With words** (`children`) the arc and the words are wrapped in a `status` region
 * (`data-slot="spinner-status"`), a polite live region: "Saving…", "Loading more jobs…". The
 * wrapper is quiet secondary text at 12.5px. A region that is put on the page together with its
 * words is announced by some screen readers and not by others; what is announced reliably is a
 * change inside a region that was already there. So keep the spinner mounted and let the words
 * arrive: `children` that render nothing (`false`, `null`, `undefined` or an empty string, as
 * `{saving && 'Saving…'}` gives) draw the region alone, empty, with no arc, and the arc is drawn
 * beside the words once there are words. With no `children` at all it is the drawing alone.
 *
 * **Reduced motion.** The arc turns only where motion is allowed
 * (`motion-reduce:animate-none`); under reduced motion it stays drawn and still, and the words or
 * the busy control beside it carry the state.
 *
 * `size` is `sm` (14px) or `default` (16px); inside a busy `Button` the spinner takes the box
 * the button draws an unsized glyph at, whatever `size` says, and draws its arc 1px inside it. The
 * class and any other prop land on the outermost element: the drawing alone, or the wrapper with
 * words.
 */
export function Spinner({ size = 'default', className, ...props }: SpinnerProps) {
    const { children, ...rest } = props;
    // `children` given at all, even as nothing, keeps the region; words in it bring the arc.
    if ('children' in props) {
        const hasWords = Children.toArray(children).some(
            (child) => !(typeof child === 'string' && child.trim() === ''),
        );
        return (
            <span
                {...(rest as ComponentProps<'span'>)}
                data-slot="spinner-status"
                role="status"
                className={cn(
                    'text-muted-foreground inline-flex items-center gap-1.5 text-[12.5px]',
                    className,
                )}
            >
                {hasWords && (
                    <svg
                        data-slot="spinner"
                        viewBox="0 0 16 16"
                        fill="none"
                        aria-hidden="true"
                        className={cn(
                            'shrink-0 animate-[spin_0.8s_linear_infinite] motion-reduce:animate-none',
                            size === 'sm' ? 'size-3.5' : 'size-4',
                        )}
                    >
                        <circle
                            className="opacity-25"
                            cx="8"
                            cy="8"
                            r="6"
                            stroke="currentColor"
                            strokeWidth="2.5"
                        />
                        <circle
                            className="[stroke-dasharray:15_100]"
                            cx="8"
                            cy="8"
                            r="6"
                            stroke="currentColor"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                        />
                    </svg>
                )}
                {children}
            </span>
        );
    }

    return (
        <svg
            {...rest}
            data-slot="spinner"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
            className={cn(
                'shrink-0 animate-[spin_0.8s_linear_infinite] motion-reduce:animate-none',
                size === 'sm' ? 'size-3.5' : 'size-4',
                className,
            )}
        >
            <circle
                className="opacity-25"
                cx="8"
                cy="8"
                r="6"
                stroke="currentColor"
                strokeWidth="2.5"
            />
            <circle
                className="[stroke-dasharray:15_100]"
                cx="8"
                cy="8"
                r="6"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
            />
        </svg>
    );
}

import {
    type ComponentProps,
    type ReactNode,
    useCallback,
    useId,
    useLayoutEffect,
    useRef,
} from 'react';
import { CaretGlyph } from '../../lib/CaretGlyph';
import { cn } from '../../lib/cn';
import { hasContent } from '../../lib/slotContent';
import { useControllableState } from '../../lib/useControllableState';

export type DisclosureProps = Omit<ComponentProps<'div'>, 'children'> & {
    /** Whether the panel is open. With it the caller owns the state. */
    open?: boolean;
    /** The starting state while `open` is not given. */
    defaultOpen?: boolean;
    /** The reader asked for the panel to open or shut. */
    onOpenChange?: (open: boolean) => void;
    /** The row's label. */
    summary?: ReactNode;
    /** A count or a badge at the end of the row. */
    end?: ReactNode;
    /** The element that wraps the button. */
    titleAs?: 'div' | 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
    /** Disable the button. An open panel stays open. */
    disabled?: boolean;
    /** The panel, drawn only while open. */
    children?: ReactNode;
};

/**
 * A row that opens a panel below it. The row is a `button` with `aria-expanded`, the panel is
 * drawn by this family and exists only while it is open: nothing in a shut panel is a tab stop,
 * and find-in-page does not reach it. It is not a `details` element, because the open state has
 * to be controlled. No engine is behind it.
 *
 * The caret leads the row, the navigation group's chevron (the shared `CaretGlyph`) at half
 * opacity, pointing down when open and turned a quarter back while shut; the turn is a
 * `motion-safe:` transition. `end` is for a count or a badge at the row's other end; it is drawn
 * inside the button, so it takes no control of its own (no link, no button: a press on it is a
 * press on the row). The row's words are `summary` and are the caller's own.
 *
 * `open` given makes the state the caller's: without `onOpenChange` the panel holds as it is (the
 * Vue family's `open` with no listener is a starting value instead).
 *
 * `titleAs` names the element that wraps the button: a `div` by default, a heading level when the
 * disclosure titles a section, so the button is inside the heading and not the other way round.
 *
 * `aria-controls` names the panel only while it is open, as the navigation chain's triggers do.
 * When the panel closes around the focus, whatever the cause (the row, a button inside the panel,
 * the caller setting `open`), the focus goes to the row; a close while the focus is elsewhere
 * moves nothing. `disabled` disables the button and leaves an open panel open.
 *
 * `className` and the other props go to the root. A row rule between disclosures in a list is the
 * page's.
 */
export function Disclosure({
    open: openProp,
    defaultOpen = false,
    onOpenChange,
    summary,
    end,
    titleAs: Heading = 'div',
    disabled = false,
    className,
    children,
    ...rest
}: DisclosureProps) {
    const [open, setOpen] = useControllableState<boolean>({
        value: openProp,
        defaultValue: defaultOpen,
        onChange: onOpenChange,
    });
    const panelId = useId();
    const button = useRef<HTMLButtonElement>(null);
    const focusInPanel = useRef(false);
    const state = open ? 'open' : 'closed';

    // The ref callback's cleanup runs when the panel leaves, before its node is removed, which is
    // the last moment `document.activeElement` can still be inside it. The callback is stable, so
    // a re-render of an open panel never runs the cleanup.
    const panelRef = useCallback((node: HTMLDivElement | null) => {
        if (!node) return;
        return () => {
            focusInPanel.current = node.contains(document.activeElement);
        };
    }, []);

    useLayoutEffect(() => {
        if (open) return;
        if (focusInPanel.current) button.current?.focus();
        focusInPanel.current = false;
    }, [open]);

    return (
        <div {...rest} data-slot="disclosure" data-state={state} className={cn(className)}>
            <Heading data-slot="disclosure-heading">
                <button
                    ref={button}
                    type="button"
                    data-slot="disclosure-trigger"
                    data-state={state}
                    aria-expanded={open}
                    aria-controls={open ? panelId : undefined}
                    disabled={disabled}
                    className="text-foreground hover:bg-muted focus-visible:ring-ring focus-visible:ring-offset-background flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-start text-[13.5px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                    onClick={() => setOpen(!open)}
                >
                    <CaretGlyph
                        direction="down"
                        data-slot="disclosure-caret"
                        strokeWidth={2.5}
                        className={cn(
                            'size-[15px] shrink-0 opacity-50 motion-safe:transition-transform motion-safe:duration-150',
                            !open && '-rotate-90',
                        )}
                    />
                    <span
                        data-slot="disclosure-summary"
                        className="min-w-0 [overflow-wrap:anywhere]"
                    >
                        {summary}
                    </span>
                    {hasContent(end) && (
                        <span
                            data-slot="disclosure-end"
                            className="ms-auto inline-flex shrink-0 items-center gap-2"
                        >
                            {end}
                        </span>
                    )}
                </button>
            </Heading>
            {open && (
                <div
                    ref={panelRef}
                    id={panelId}
                    data-slot="disclosure-panel"
                    className="text-muted-foreground pe-2.5 ps-[33px] pb-3 pt-0.5 text-[13px]"
                >
                    {children}
                </div>
            )}
        </div>
    );
}

import { useEffect, type ComponentProps, type MouseEvent, type ReactNode } from 'react';
import { CaretGlyph } from '../../lib/CaretGlyph';
import { cn } from '../../lib/cn';
import { followsInPlace, type LinkNavigate } from '../../lib/linkPress';

export type PageHeaderProps = Omit<ComponentProps<'div'>, 'title'> & {
    /** The page's name: words, or a node where the name needs markup. */
    title?: ReactNode;
    /** The heading's element. */
    titleAs?: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
    /** A line under the heading. */
    description?: string;
    /** The back link's destination. */
    backTo?: string;
    /** The back link's words. Needed with `backTo`. */
    backLabel?: string;
    /**
     * Called with `backTo` and the press for a primary press without modifier keys on the back
     * link, so the application can route it: cancel the event and navigate.
     */
    onNavigate?: LinkNavigate;
    /** A back link of your own, in place of the one `backTo` draws. */
    back?: ReactNode;
    /** Badges beside the heading, outside the heading element. */
    badges?: ReactNode;
    /** The page's actions. */
    actions?: ReactNode;
    /** The page's tabs, under the head. */
    tabs?: ReactNode;
};

const ROOT = 'flex flex-col';
const HEAD = 'flex flex-wrap items-start gap-x-4 gap-y-3 px-[18px] py-4';
const IDENTITY = 'min-w-0 flex-[1_1_280px]';
const BACK =
    'text-muted-foreground hover:text-foreground mb-1.5 inline-flex items-center gap-1 rounded text-[12.5px] no-underline hover:underline outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
const BACK_CARET = 'size-3.5';
const HEADING_LINE = 'flex flex-wrap items-center gap-x-2.5 gap-y-1.5';
const HEADING = 'text-foreground font-heading text-[22px] leading-tight font-bold';
const DESCRIPTION = 'text-muted-foreground mt-1 max-w-[70ch] text-[13.5px]';
const ACTIONS = 'flex flex-wrap items-center gap-2';
const TABS = 'px-[18px]';

const given = (node: ReactNode) => node !== undefined && node !== null && node !== false;

/**
 * The head of a record or settings page: a back link, the page's heading with badges beside it, a
 * description line, the page's actions, and its tabs under it.
 *
 * **The heading** is a real `h1` (`titleAs` for another level), 22px in the heading font at weight
 * 700 in `--foreground`: a page's name is not drawn in the brand colour, because it sits beside
 * badges and would compete with the info tone. `badges` are in the heading's line but outside the
 * heading element, so the page's name is the title alone.
 *
 * **The back link** goes to `backTo` with the words `backLabel` ("Jobs"), which it needs: a link
 * with no words has no name. It is a plain anchor; `onNavigate(backTo, event)` is called for a
 * primary press without modifier keys, after the anchor's own `onClick` would run and not when the
 * press was already prevented, and the application cancels the event and routes. `back` replaces
 * it with a link of your own. Without either there is no back link.
 *
 * **The actions** wrap under the identity on a narrow screen, in DOM order, so put the primary
 * one first. **`tabs`** renders under the head: pass the shipped `Tabs` with the active value.
 *
 * **Page density.** The root of the head is `data-slot="page-head"`, holding the identity
 * (`data-slot="page-identity"`) and the actions in a `div` with no `data-slot`, so the page rules
 * in `density.css` take the header inside a `data-brix-page-shape` marker unchanged. It draws no
 * layer.
 *
 * The other props and `className` land on the outer wrapper, which holds the head and the tabs.
 */
export function PageHeader({
    title,
    titleAs: Heading = 'h1',
    description,
    backTo,
    backLabel,
    onNavigate,
    back,
    badges,
    actions,
    tabs,
    className,
    ...rest
}: PageHeaderProps) {
    useEffect(() => {
        if (process.env.NODE_ENV === 'production') return;
        if (backTo !== undefined && !given(back) && !backLabel) {
            console.warn(
                'Warning: `PageHeader` was given `backTo` without `backLabel`.\n\n' +
                    'A back link with no words has no name. Give it `backLabel`.',
            );
        }
    }, [backTo, back, backLabel]);

    const onBack = (event: MouseEvent<HTMLAnchorElement>) => {
        if (!onNavigate || backTo === undefined || event.defaultPrevented) return;
        if (!followsInPlace(event)) return;
        onNavigate(backTo, event);
    };

    return (
        <div {...rest} data-slot="page-header" className={cn(ROOT, className)}>
            <div data-slot="page-head" className={HEAD}>
                <div data-slot="page-identity" className={IDENTITY}>
                    {given(back)
                        ? back
                        : backTo !== undefined && (
                              <a
                                  href={backTo}
                                  data-slot="page-header-back"
                                  className={BACK}
                                  onClick={onBack}
                              >
                                  <CaretGlyph direction="left" className={BACK_CARET} />
                                  {backLabel}
                              </a>
                          )}
                    <div className={HEADING_LINE}>
                        <Heading className={HEADING}>{title}</Heading>
                        {badges}
                    </div>
                    {description ? <p className={DESCRIPTION}>{description}</p> : null}
                </div>
                {given(actions) ? <div className={ACTIONS}>{actions}</div> : null}
            </div>
            {given(tabs) ? (
                <div data-slot="page-header-tabs" className={TABS}>
                    {tabs}
                </div>
            ) : null}
        </div>
    );
}

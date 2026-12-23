import type { LinkTarget } from '@noix-dev/brix-core';
import { useEffect, type ComponentProps, type MouseEvent, type ReactNode } from 'react';
import { CaretGlyph } from '../../lib/CaretGlyph';
import { cn } from '../../lib/cn';
import { useLinkDoor } from '../../lib/linkDoor';
import type { LinkNavigate } from '../../lib/linkPress';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

export type PageHeaderProps = Omit<ComponentProps<'div'>, 'title'> & {
    /** The page's name: words, or a node where the name needs markup. */
    title?: ReactNode;
    /** The heading's element. */
    titleAs?: 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
    /**
     * Under the heading: a string or a number is the sentence, in the muted ink and capped at 70
     * characters; any other node is drawn in a plain block, without the sentence's look. A list
     * with nothing to draw in it (empty, or only `null`, `undefined`, booleans and `''`, nested
     * lists included) draws no block; an empty fragment cannot be told apart from a node that
     * draws something and gets its block.
     */
    description?: ReactNode;
    /** The back link's destination, a path or a route object, through the link door. */
    backTo?: LinkTarget;
    /** The back link's words. Needed with `backTo`. */
    backLabel?: string;
    /**
     * Called with a string `backTo` and the press for a primary press without modifier keys on the
     * back link, so the application can route it: cancel the event and navigate. It overrides the
     * application's link door for the back link.
     */
    onNavigate?: LinkNavigate;
    /**
     * A visual before the title block: an avatar, an initials disc, a logo or an icon, drawn
     * outside the heading element. Decorative content carries `aria-hidden` (or an empty `alt`); a
     * meaningful image carries its own name. The heading's accessible name stays the title.
     */
    leading?: ReactNode;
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
const HEAD = 'flex flex-wrap items-start gap-x-4 gap-y-3 p-3.5 sm:px-[18px] sm:py-4';
const IDENTITY = 'min-w-0 grow shrink basis-full sm:basis-[280px]';
const BACK =
    'text-muted-foreground hover:text-foreground mb-1.5 inline-flex items-center gap-1 rounded text-[12.5px] no-underline hover:underline outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
const BACK_CARET = 'size-3.5';
const LEADING_ROW = 'flex items-center gap-x-2.5';
const LEADING = 'shrink-0';
const TITLE_BLOCK = 'min-w-0 grow';
const HEADING_LINE = 'flex flex-wrap items-center gap-x-2.5 gap-y-1.5';
const HEADING =
    'text-foreground font-heading text-[19px] leading-tight font-bold [overflow-wrap:anywhere] sm:text-[22px] [[data-brix-page-density=compact]_[data-brix-page-shape]_&]:mt-px [[data-brix-page-density=compact]_[data-brix-page-shape]_&]:text-base [[data-brix-page-density=dense]_[data-brix-page-shape]_&]:mt-0 [[data-brix-page-density=dense]_[data-brix-page-shape]_&]:text-[0.9375rem]';
const DESCRIPTION = 'text-muted-foreground mt-1 max-w-[70ch] text-[13.5px]';
const DESCRIPTION_BLOCK = 'mt-1';
const ACTIONS = 'flex flex-wrap items-center gap-2';
const TABS =
    'px-3.5 sm:px-[18px] [[data-brix-page-density=compact]_[data-brix-page-shape]_&]:px-3.5 [[data-brix-page-density=dense]_[data-brix-page-shape]_&]:px-3';

const given = (node: ReactNode) => node !== undefined && node !== null && node !== false;
// Words are the sentence under the heading; any other node is the caller's markup.
const isSentence = (node: ReactNode): node is string | number =>
    typeof node === 'string' || typeof node === 'number';

/**
 * Whether a description draws anything: a list does when one of its entries does, read through
 * nested lists, so a `map` over nothing draws no block. An empty fragment is an element and does.
 */
const drawable = (node: ReactNode): boolean =>
    Array.isArray(node)
        ? node.some((entry: ReactNode) => drawable(entry))
        : given(node) && node !== true && node !== '';

/**
 * The head of a record or settings page: a back link, the page's heading with badges beside it, a
 * description line, the page's actions, and its tabs under it.
 *
 * **The heading** is a real `h1` (`titleAs` for another level), 19px on a phone and 22px from
 * `sm`, in the heading font at weight 700 in `--foreground`: a page's name is not drawn in the
 * brand colour, because it sits beside badges and would compete with the info tone. A long
 * unbroken title (a file name, a reference) wraps anywhere, and the title is isolated in a `bdi`,
 * so a name in another direction does not reorder the line. `badges` are in the heading's line but outside the
 * heading element, so the page's name is the title alone.
 *
 * **The description** is a sentence under the heading when `description` is a string or a
 * number, in the muted ink and capped at 70 characters. Any other node (a line of facts, a link,
 * a badge row) is drawn in a plain block, `data-slot="page-description"`, without the sentence's
 * ink and width cap. `null`, `undefined`, a boolean and `''` draw nothing, and so does a list
 * holding nothing else (a `map` over no entries), read through nested lists. An empty fragment
 * cannot be told apart from a node that draws something, and gets its empty block.
 *
 * **The back link** goes to `backTo` with the words `backLabel` ("Jobs"), which it needs: a link
 * with no words has no name. It is drawn through the application's link door
 * (`LinkDoorProvider`), else as a plain anchor; `backTo` may be a route object, and one no link
 * can be drawn for draws no back link. `onNavigate(backTo, event)` is called for a primary press
 * without modifier keys on a string `backTo`, and the application cancels the event and routes;
 * it overrides the door. The anchor takes no props of its own: an `onClick` you pass lands on the
 * outer wrapper and runs after `onNavigate`. `back` replaces
 * it with a link of your own. Without either there is no back link.
 *
 * **The actions** go under the identity on a phone (the identity takes the whole row below
 * `sm`) and wrap under it on a narrow screen, in DOM order, so put the primary one first.
 * **`tabs`** renders under the head: pass the shipped `Tabs` with `kind="links"` and the active
 * value, so each tab is a link to its own page and no tab panel is left inside the header.
 * Actions that follow the active tab need nothing of the header: the page holds the tab's value,
 * gives it to the tabs and draws the actions from it.
 *
 * **Page density.** The root of the head is `data-slot="page-head"`, holding the identity
 * (`data-slot="page-identity"`) and the actions in a `div` with no `data-slot`, so the page rules
 * in `density.css` take the header inside a `data-brix-page-shape` marker unchanged. The heading
 * takes the same sizes at any `titleAs`, and the tabs' inline padding follows the head's. With no
 * back link the heading's line is the identity's first child and takes the rule meant for the back
 * link's 11px: a `Badge` sizes itself, plain text in `badges` shrinks. It draws no layer.
 *
 * **`leading`** puts a visual before the title block: an avatar, an initials disc, a logo or an
 * icon. It is drawn outside the heading element, beside the heading's line and the description
 * (below the back link, which stays on top of the identity), vertically centred against them, with
 * the heading line's own 10px gap. In dense page density the row takes its own line under the back link. On a narrow screen it keeps its size and the text beside it
 * wraps; the actions still wrap under the identity. Its content is yours to name: decorative
 * content carries `aria-hidden` (or an empty `alt`), a meaningful image carries its own name. The
 * heading's accessible name stays the title alone. Without it the markup is unchanged.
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
    leading,
    badges,
    actions,
    tabs,
    className,
    ...rest
}: PageHeaderProps) {
    const linkDoor = useLinkDoor();
    useEffect(() => {
        if (process.env.NODE_ENV === 'production') return;
        if (!given(title) || title === '') {
            console.warn(
                'Warning: `PageHeader` was given no `title`.\n\n' +
                    'An empty heading names nothing. Give it `title`.',
            );
        }
        if (backTo !== undefined && !given(back) && !backLabel) {
            console.warn(
                'Warning: `PageHeader` was given `backTo` without `backLabel`.\n\n' +
                    'A back link with no words has no name. Give it `backLabel`.',
            );
        }
    }, [title, backTo, back, backLabel]);

    // An empty `backTo` was always drawn as an anchor with an empty `href`; the door draws nothing
    // for it, so that case is kept as it was.
    const backLink =
        backTo === ''
            ? { as: 'a' as const, props: { href: '' }, follow: () => false }
            : linkDoor(backTo, { onNavigate, addressOnly: true });
    const BackLink = backLink?.as ?? 'a';
    const onBack = (event: MouseEvent<HTMLAnchorElement>) => {
        backLink?.follow(event);
    };

    return (
        <div {...rest} data-slot="page-header" className={cn(ROOT, className)}>
            <div data-slot="page-head" className={HEAD}>
                <div data-slot="page-identity" className={IDENTITY}>
                    {given(back)
                        ? back
                        : backLink !== null && (
                              <BackLink
                                  {...backLink.props}
                                  data-slot="page-header-back"
                                  className={BACK}
                                  onClick={onBack}
                              >
                                  <CaretGlyph direction="left" className={BACK_CARET} />
                                  {backLabel}
                              </BackLink>
                          )}
                    {given(leading) ? (
                        <div data-slot="page-header-leading-row" className={LEADING_ROW}>
                            <div data-slot="page-header-leading" className={LEADING}>
                                {leading}
                            </div>
                            <div className={TITLE_BLOCK}>
                                <div className={HEADING_LINE}>
                                    <Heading className={HEADING}>
                                        <bdi>{title}</bdi>
                                    </Heading>
                                    {badges}
                                </div>
                                {isSentence(description) ? (
                                    description === '' ? null : (
                                        <p className={DESCRIPTION}>{description}</p>
                                    )
                                ) : drawable(description) ? (
                                    <div data-slot="page-description" className={DESCRIPTION_BLOCK}>
                                        {description}
                                    </div>
                                ) : null}
                            </div>
                        </div>
                    ) : (
                        <>
                            <div className={HEADING_LINE}>
                                <Heading className={HEADING}>
                                    <bdi>{title}</bdi>
                                </Heading>
                                {badges}
                            </div>
                            {isSentence(description) ? (
                                description === '' ? null : (
                                    <p className={DESCRIPTION}>{description}</p>
                                )
                            ) : drawable(description) ? (
                                <div data-slot="page-description" className={DESCRIPTION_BLOCK}>
                                    {description}
                                </div>
                            ) : null}
                        </>
                    )}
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

import { Fragment, createElement, useEffect, useId, useRef, useState } from 'react';
import type { ComponentProps, FocusEvent, KeyboardEvent, MouseEvent, ReactNode } from 'react';
import {
    MESSAGE_HEADER_COLLAPSE_AFTER,
    MESSAGE_HEADER_NARROW,
    MESSAGE_HEADER_VISIBLE_ACTIONS,
    MESSAGE_READER_LABELS,
    foldRecipients,
    formatLabel,
    formatMessageHeaderDate,
    isSelfAddress,
    splitMessageActions,
    type MessageAddress,
    type MessageReaderLabels,
    type MessageRecipientList,
} from '@noix-dev/brix-core';
import { useUiLanguage } from '../../language';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useControllableState } from '../../lib/useControllableState';
import { Button } from '../button';
import { ChevronDownIcon, ChevronLeftIcon, ChevronRightIcon, EllipsisIcon } from '../icon';
import {
    MenuContent,
    MenuItem,
    MenuRoot,
    MenuSub,
    MenuSubContent,
    MenuSubTrigger,
    MenuTrigger,
    menuItemHintClass,
} from '../menu';
import { Avatar } from '../presence';
import {
    MESSAGE_HEADER,
    MESSAGE_HEADER_ACTIONS,
    MESSAGE_HEADER_ACTIONS_BELOW,
    MESSAGE_HEADER_CARET,
    MESSAGE_HEADER_ADDRESS,
    MESSAGE_HEADER_DATE,
    MESSAGE_HEADER_FROM,
    MESSAGE_HEADER_LIST,
    MESSAGE_HEADER_META,
    MESSAGE_HEADER_MENU_FADED,
    MESSAGE_HEADER_MENU_ICON,
    MESSAGE_HEADER_MENU_LABEL,
    MESSAGE_HEADER_META_ITEM,
    MESSAGE_HEADER_MORE,
    MESSAGE_HEADER_NAME,
    MESSAGE_HEADER_RECIPIENT_ADDRESS,
    MESSAGE_HEADER_RECIPIENTS,
    MESSAGE_HEADER_SELF,
    MESSAGE_HEADER_SUBJECT,
    MESSAGE_HEADER_SUBJECT_EMPTY,
    MESSAGE_HEADER_TERM,
    MESSAGE_HEADER_WHO,
    MESSAGE_READER_HIDDEN,
} from './messageReaderClasses';
import { createPressOrigin, type PressEvent } from './pressOrigin';
import type { MessageAction } from './types';

export type MessageHeaderProps = Omit<ComponentProps<'div'>, 'children'> & {
    /** The subject. Empty draws "(no subject)". */
    subject?: string;
    /** The subject's heading level, 1 to 6. The look is the same at every level. */
    headingLevel?: 1 | 2 | 3 | 4 | 5 | 6;
    /** The sender. */
    from: MessageAddress;
    /** A picture address for the sender's face; without it, the initials. */
    face?: string | null;
    /** The To list, drawn when given and not empty. */
    to?: MessageAddress[];
    /** The Cc list, drawn when given and not empty. */
    cc?: MessageAddress[];
    /** The Bcc list. The caller gives it only where the reader may see it. */
    bcc?: MessageAddress[];
    /** The reader's own address or addresses, drawn as "me". */
    self?: string | string[];
    /** How many names each list shows while folded. */
    collapseAfter?: number;
    /** Whether every recipient list is open. */
    expanded?: boolean;
    /** Called with the next value when the toggle is pressed. */
    onExpandedChange?: (expanded: boolean) => void;
    /** The first value while `expanded` is not given. */
    defaultExpanded?: boolean;
    /** When the message arrived, as a `Date`, epoch milliseconds or an ISO string. */
    date?: Date | number | string;
    /** The present, which decides what "today" is. Read from the clock when left out. */
    now?: Date | number | string;
    /** BCP 47 tag for the date. Left out: the provider's language, else the page's. */
    locale?: string;
    /** IANA zone the calendar day is read in. Left out: the runtime's. */
    timeZone?: string;
    /** Replaces the date's text; the `dateTime` stays the ISO time. */
    formatDate?: (date: Date, context: { now: Date; locale: string; timeZone?: string }) => string;
    /** The number of attachments, for the meta line; 0 draws none. */
    attachments?: number;
    /** The actions, in order. */
    actions?: MessageAction[];
    /** How many actions are buttons before "More", icon-only ones counted. */
    visibleActions?: number;
    /**
     * How many actions are buttons before "More" while the header is narrower than 480px,
     * icon-only ones counted; at least 1, and a value that is not a finite number is 1.
     */
    narrowVisibleActions?: number;
    /**
     * Called when an action is pressed, from the row or from "More", with its key and the event
     * that did it: a `KeyboardEvent` for Enter and Space, else a `MouseEvent` (an `auxclick` for a
     * middle press).
     */
    onAction?: (key: string, event: MouseEvent<HTMLElement> | KeyboardEvent<HTMLElement>) => void;
    /** Extra items for the meta line: a label, a folder name, the body's blocked state. */
    meta?: ReactNode;
};

const EMPTY: MessageAction[] = [];

/** Whether an action opens its children rather than reporting its own key. */
const opens = (action: MessageAction): boolean =>
    action.children !== undefined && !action.disabledReason;
/** Whether an action that opens its children is disabled, or has none to open. */
const shut = (action: MessageAction): boolean =>
    action.disabled === true || action.children?.length === 0;
const readClock = (): number => Date.now();
const toMs = (value: Date | number | string): number =>
    value instanceof Date ? value.getTime() : new Date(value).getTime();

/** One recipient as drawn: its separator, its words and their look, and its address when open. */
function names(
    shown: readonly MessageAddress[],
    self: string | string[] | undefined,
    expanded: boolean,
    labels: MessageReaderLabels,
) {
    return shown.map((recipient, index) => {
        const name = recipient.name?.trim() ?? '';
        const isSelf = isSelfAddress(recipient.address, self);
        const label = isSelf ? labels.messageReaderSelf : name || recipient.address;
        const className = isSelf
            ? MESSAGE_HEADER_SELF
            : name === ''
              ? MESSAGE_HEADER_RECIPIENT_ADDRESS
              : undefined;
        const named = isSelf || name !== '';
        return {
            key: `${index}-${recipient.address}`,
            separator: index > 0 ? ', ' : '',
            label,
            className,
            address: expanded && named ? `<${recipient.address}>` : null,
        };
    });
}

/**
 * What is known about one received message, drawn above its body: the subject as the heading, the
 * sender with a face, the date, the To, Cc and Bcc lists, an attachment count, and the caller's
 * actions.
 *
 * THE SUBJECT is a heading, `h2` by default (`headingLevel` 1 to 6), drawn the same at every level
 * and never cut. An empty one is the label contract's "(no subject)", muted and italic.
 *
 * THE SENDER is the presence family's `Avatar` at `md` (`sm` when the header is narrow), with no
 * presence badge and `aria-hidden`, the name at weight 600 and the address under it. A sender with
 * no name is its address alone, and its face is a "?". `face` is a picture address for the face.
 *
 * THE DATE is a `<time dateTime>` in full ("Wed 18 Dec 2026, 09:42"), or the time and the
 * runtime's word for today on the day of `now`, in the language of `locale`, the provider or the
 * page; `formatDate` replaces its text.
 *
 * THE RECIPIENTS are a `<dl>` of To, Cc and Bcc, each drawn only when given and not empty. Folded
 * (`expanded`, `onExpandedChange`, `defaultExpanded`; `false`), each list shows its first
 * `collapseAfter` names (3) and one link-styled toggle, "and N more" with the hidden count over
 * every list, opens all of them, with each address beside its name; "Show fewer" folds them again.
 * The toggle sits at the end of the last list that folds and keeps its focus as its words change;
 * it names the lists it opens with `aria-controls`. Every other folded list ends in a visually
 * hidden ", and N more", so it is not read as complete. An address in `self` is drawn as "me".
 * Addresses are text, not links.
 *
 * THE META LINE holds the attachment count ("Attachments: 3", with a clip glyph) and `meta`; with
 * neither it is not drawn.
 *
 * THE ACTIONS are data, `{ key, label, icon?, disabled?, disabledReason?, iconOnly?, children?,
 * primary? }`: the first `visibleActions` (5, icon-only ones counted) are outline buttons at size
 * `sm`, or ghost icon buttons with `iconOnly`, and the rest go in a ghost "More actions" menu,
 * which opens on the pointer going down. They are drawn once, after the recipients, and the layout
 * puts them beside the subject on a wide header. Below 480px of the header's own width they fold to
 * the first `narrowVisibleActions` (1) and "More", wrapping rather than overflowing when those do
 * not fit, and stay under the recipients, aligned to the start, where they are read; the face drops
 * to `sm` and the indent goes. Crossing 480px moves them and remounts nothing, so a focused action
 * and an open "More" stay. Pressing one calls `onAction` with its key and the event that pressed it,
 * once, so a caller reads the keys held with it (a reply in a new window with Shift, say). A middle
 * press calls it only for an action with `middlePress`. One worded action may carry
 * emphasis (`primary`, the first that sets it): it is the primary button at size `sm` while it is a
 * button, narrow too, and an ordinary row in "More". There is no destructive look: a delete is a
 * ghost icon button. A disabled action with a reason stays focusable and says why: a button by the
 * shipped `disabledReason`, a row in "More" by being described by its reason, faded, and choosing
 * nothing (the menu part writes the row's `aria-disabled` itself, so the row carries
 * `data-disabled-reason` instead). A row's glyph and label are one group at the row's start, the
 * glyph at 14px (`size-3.5`), so a reason still goes to the row's end. An action with `children`
 * opens them, one level deep, and a child's choice calls `onAction` with the child's key, so keys
 * are unique across the header, children included. In "More" on a wide header it is a row with the
 * menu family's chevron that opens a sub-panel: Enter, Space and the arrow into it in the reading
 * direction (ArrowRight, or ArrowLeft right to left) open it, and the other arrow closes it and
 * puts the focus back on its row. On a narrow header (under 480px, where a phone puts it) the row
 * replaces the panel's rows in place with its children, under a back row that shows the parent's
 * label and is named by `messageReaderBack`: the same keys and a press enter, the focus moves to
 * the first child, and the back row or the other arrow returns to the parent's row. Escape closes
 * "More" from either view, and the direction is read from the page as "More" opens. As a button
 * it opens a menu of its children on the pointer going down, with a trailing caret, and takes the
 * focus back after a choice or Escape; that menu takes no direction, deliberately, because it has
 * no level to enter (a nested level would have to take it). An empty `children` draws it disabled; with a
 * `disabledReason` it opens nothing. The header crossing 480px with a menu open never leaves the
 * focus on the page: a parent that folds into "More" hands it to "More", and a redrawn row of
 * "More" to its new row, else to the panel's first row.
 *
 * Other props and `className` land on the root. The width is read after mount.
 */
export function MessageHeader({
    subject = '',
    headingLevel = 2,
    from,
    face = null,
    to,
    cc,
    bcc,
    self,
    collapseAfter = MESSAGE_HEADER_COLLAPSE_AFTER,
    expanded: expandedProp,
    onExpandedChange,
    defaultExpanded,
    date: dateProp,
    now,
    locale: localeProp,
    timeZone,
    formatDate,
    attachments = 0,
    actions = EMPTY,
    visibleActions = MESSAGE_HEADER_VISIBLE_ACTIONS,
    narrowVisibleActions = 1,
    onAction,
    meta,
    className,
    ...rest
}: MessageHeaderProps) {
    const labels = useFamilyLabels(MESSAGE_READER_LABELS);
    const provided = useUiLanguage();
    // The prop, the provided language, the page's `<html lang>`, the runtime's. Read while
    // rendering, as the package promises no server.
    const locale =
        localeProp ||
        provided ||
        (typeof document !== 'undefined' ? document.documentElement.lang : '') ||
        new Intl.DateTimeFormat().resolvedOptions().locale;
    const uid = useId();
    const listId = (list: MessageRecipientList) => `message-header-${uid}-${list}`;
    const reasonId = `message-header-${uid}-reason`;
    const labelId = `message-header-${uid}-label`;

    const [expanded, setExpanded] = useControllableState<boolean>({
        value: expandedProp,
        defaultValue: defaultExpanded ?? false,
        onChange: onExpandedChange,
    });

    const root = useRef<HTMLDivElement>(null);
    const block = useRef<HTMLDivElement>(null);
    const [narrow, setNarrow] = useState(false);
    // The reading direction, read from the page as "More" opens: the menu engine reads only a
    // direction provider of its own, and would take a right-to-left page as left to right.
    const [dir, setDir] = useState<'ltr' | 'rtl'>('ltr');
    // Whether "More" is open, and the key of the parent a narrow "More" shows in place.
    const [moreOpen, setMoreOpen] = useState(false);
    const [entered, setEntered] = useState<string | null>(null);
    // The key of the shown parent whose menu is open, and of the "More" row last focused.
    const openParent = useRef<string | null>(null);
    const moreFocus = useRef<string | null>(null);
    // Where the focus goes once a change of view is drawn: the first child, or a row by its key.
    const focusAfter = useRef<{ first: true } | { key: string } | null>(null);
    // Set while the header crossing 480px is being drawn, so the rows the engine focuses on the
    // way (it hands a lost focus to the panel's first row) are not taken for the reader's.
    const crossing = useRef(false);
    const onMoreOpen = (open: boolean) => {
        setMoreOpen(open);
        setEntered(null);
        const element = block.current;
        if (!open || element === null) return;
        const read =
            getComputedStyle(element).direction || element.closest('[dir]')?.getAttribute('dir');
        setDir(read === 'rtl' ? 'rtl' : 'ltr');
    };
    useEffect(() => {
        const element = root.current;
        if (typeof ResizeObserver === 'undefined' || !element) return;
        let was = false;
        const observer = new ResizeObserver((entries) => {
            const width = entries[0]?.contentRect.width ?? 0;
            const next = width > 0 && width < MESSAGE_HEADER_NARROW;
            if (next !== was) crossing.current = true;
            was = next;
            setNarrow(next);
            // The header widening leaves the in-place view of a narrow "More", whose parent's
            // row then stands for the focus it held.
            if (!next)
                setEntered((from) => {
                    if (from !== null) moreFocus.current = from;
                    return null;
                });
        });
        observer.observe(element);
        return () => observer.disconnect();
    }, []);

    // The present: the given `now`, else the clock read at the first render.
    const [clock] = useState(readClock);
    const givenNow = now === undefined ? Number.NaN : toMs(now);
    const nowMs = Number.isFinite(givenNow) ? givenNow : clock;

    const hasSubject = subject.trim() !== '';
    const senderName = from.name?.trim() ?? '';

    let date: { text: string; iso: string } | null = null;
    if (dateProp !== undefined) {
        const formatted = formatMessageHeaderDate(dateProp, { now: nowMs, locale, timeZone });
        if (formatted !== null) {
            const text = formatDate
                ? formatDate(new Date(formatted.iso), { now: new Date(nowMs), locale, timeZone })
                : formatted.text;
            date = { text, iso: formatted.iso };
        }
    }

    const folded = foldRecipients({ to, cc, bcc }, collapseAfter, expanded);
    const terms: Record<MessageRecipientList, string> = {
        to: labels.messageReaderTo,
        cc: labels.messageReaderCc,
        bcc: labels.messageReaderBcc,
    };
    const listIds = folded.lists.map((list) => listId(list.list)).join(' ');
    const toggleText = expanded
        ? labels.messageReaderShowFewer
        : formatLabel(labels.messageReaderMore, { count: folded.hidden });

    // The narrow count, where a value that is not a finite number is 1 rather than the wide default.
    const narrowCount = Number.isFinite(narrowVisibleActions) ? narrowVisibleActions : 1;
    const split = splitMessageActions(actions, narrow ? narrowCount : visibleActions);
    const inPlace = narrow ? entered : null;
    const shownKeys = split.shown.map((action) => action.key).join('\n');

    const byKey = (within: HTMLElement | null, key: string | null): HTMLElement | null =>
        within === null || key === null
            ? null
            : ([...within.querySelectorAll<HTMLElement>('[data-action]')].find(
                  (element) => element.dataset.action === key,
              ) ?? null);
    /** The open "More" panel, which its button names. */
    const morePanel = (): HTMLElement | null => {
        const id = byKey(block.current, 'more')?.getAttribute('aria-controls');
        return id ? document.getElementById(id) : null;
    };
    /** The first row of a panel that takes the focus, after the back row where there is one. */
    const firstRow = (within: HTMLElement): HTMLElement | null => {
        const rows = [...within.querySelectorAll<HTMLElement>('[role="menuitem"]')];
        const open = rows.filter((row) => !row.hasAttribute('data-disabled'));
        return open.find((row) => !row.hasAttribute('data-message-header-back')) ?? open[0] ?? null;
    };
    /** Show a parent's children in place of the panel's rows; the focus goes to the first. */
    const enter = (action: MessageAction, event: Event | { preventDefault(): void }) => {
        event.preventDefault();
        focusAfter.current = { first: true };
        setEntered(action.key);
    };
    /** Show the panel's rows again; the focus goes to the parent's row. */
    const leave = (event: Event | { preventDefault(): void }) => {
        event.preventDefault();
        if (entered !== null) focusAfter.current = { key: entered };
        setEntered(null);
    };
    useEffect(() => {
        const after = focusAfter.current;
        focusAfter.current = null;
        const panel = after === null ? null : morePanel();
        if (after === null || panel === null) return;
        ('first' in after ? firstRow(panel) : byKey(panel, after.key))?.focus();
        // Runs once the view a press asked for is drawn, and reads only refs and the page.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [inPlace]);
    const onPanelKey = (event: KeyboardEvent<HTMLElement>) => {
        if (!narrow || event.altKey || event.ctrlKey || event.metaKey) return;
        const forward = dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
        const backward = dir === 'rtl' ? 'ArrowRight' : 'ArrowLeft';
        if (inPlace !== null && event.key === backward) {
            leave(event);
            return;
        }
        if (inPlace !== null || event.key !== forward) return;
        const key = (event.target as HTMLElement).closest<HTMLElement>('[data-action]')?.dataset
            .action;
        const action = split.more.find((each) => each.key === key);
        if (action !== undefined && opens(action) && !shut(action)) enter(action, event);
    };
    const onPanelFocus = (event: FocusEvent<HTMLElement>) => {
        // Only a row of the panel's own list is recorded, so the parent's row stands for the
        // in-place view and for its sub-panel, whose focus events reach here through the portal.
        if (inPlace !== null || crossing.current) return;
        const target = event.target as HTMLElement;
        if (target.closest('[role="menu"]') !== event.currentTarget) return;
        const key = target.closest<HTMLElement>('[data-action]')?.dataset.action;
        if (key !== undefined) moreFocus.current = key;
    };
    // The header crossing 480px redraws the rows a menu here may hold the focus on. Once the
    // engine has handed the focus on (its own return runs on a timer), a focus left on the page
    // goes to the row or the button that now stands for the one it was on.
    useEffect(() => {
        if (openParent.current === null && !moreOpen) {
            crossing.current = false;
            return;
        }
        const timer = setTimeout(() => {
            crossing.current = false;
            const active = document.activeElement;
            const element = block.current;
            const panel = moreOpen ? morePanel() : null;
            // A focus the engine moved inside "More" on the way counts as lost, as one on the page.
            const lost =
                active === null ||
                active === document.body ||
                (panel !== null && panel.contains(active));
            if (!lost || element === null) return;
            const target =
                panel !== null
                    ? (byKey(panel, moreFocus.current) ?? firstRow(panel))
                    : (byKey(element, openParent.current) ??
                      byKey(element, 'more') ??
                      element.querySelector<HTMLElement>('button'));
            openParent.current = null;
            target?.focus();
        }, 0);
        return () => clearTimeout(timer);
        // Runs when the width or the split changes, not on every open or close.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [narrow, shownKeys]);
    const hasMeta = attachments > 0 || (meta !== undefined && meta !== null && meta !== false);

    /** A row's glyph and label, one group at the row's start; faded where it gives a reason. */
    function labelOf(action: MessageAction, id?: string): ReactNode {
        const Icon = action.icon;
        const faded = action.disabledReason ? MESSAGE_HEADER_MENU_FADED : undefined;
        return (
            <span id={id} className={Icon ? MESSAGE_HEADER_MENU_LABEL : undefined}>
                {Icon && (
                    <Icon aria-hidden="true" className={cn(MESSAGE_HEADER_MENU_ICON, faded)} />
                )}
                <span className={faded}>{action.label}</span>
            </span>
        );
    }

    const [press] = useState(createPressOrigin);
    // What the click that chose a row was made of; the engine's own select event does not say.
    const chosenBy = useRef<PressEvent | null>(null);
    const onKey = (event: KeyboardEvent<HTMLElement>) => {
        if (event.key === 'Enter' || event.key === ' ') press.from(event);
    };
    /** Whether a middle press is this action's to report: asked for, and the action available. */
    const takesMiddle = (action: MessageAction, event: MouseEvent): boolean =>
        event.button === 1 &&
        action.middlePress === true &&
        action.disabled !== true &&
        !action.disabledReason;
    /** Keeps the browser from scrolling with the wheel on a middle press the action takes. */
    const onMiddleDown = (action: MessageAction, event: MouseEvent) => {
        if (takesMiddle(action, event)) event.preventDefault();
    };

    /** One command row, in "More", in a sub-panel or in a button's menu; `place` makes its ids. */
    function menuRow(action: MessageAction, place: string): ReactNode {
        const reason = action.disabledReason;
        return (
            <MenuItem
                key={action.key}
                disabled={action.disabled === true && !reason}
                data-disabled-reason={reason || undefined}
                // Named by its label alone, so the reason beside it is its description and not
                // also part of its name.
                aria-labelledby={reason ? `${labelId}-i:${place}` : undefined}
                aria-describedby={reason ? `${reasonId}-i:${place}` : undefined}
                data-action={action.key}
                // These run before the engine's, which clicks the row for most of them.
                onKeyDown={onKey}
                onPointerUp={press.from}
                onClick={(event) => {
                    chosenBy.current = press.of(event);
                }}
                onMouseDown={(event) => onMiddleDown(action, event)}
                // Clicked as the engine clicks it, so the menu chooses once, closes and returns
                // the focus.
                onAuxClick={(event) => {
                    if (!takesMiddle(action, event)) return;
                    press.from(event);
                    event.currentTarget.click();
                }}
                onSelect={(event) => {
                    const by = chosenBy.current;
                    chosenBy.current = null;
                    if (reason) event.preventDefault();
                    else if (by !== null) onAction?.(action.key, by);
                }}
            >
                {labelOf(action, reason ? `${labelId}-i:${place}` : undefined)}
                {reason && (
                    <span id={`${reasonId}-i:${place}`} className={menuItemHintClass}>
                        {reason}
                    </span>
                )}
            </MenuItem>
        );
    }

    // The one emphasised action: the first worded action that asks for it.
    const emphasis = actions.find((action) => action.primary === true && !action.iconOnly)?.key;
    /** A button's look: ghost with no words, primary for the emphasised action, else outline. */
    const variantOf = (action: MessageAction): 'ghost' | 'default' | 'outline' =>
        action.iconOnly ? 'ghost' : action.key === emphasis ? 'default' : 'outline';

    /** One of the row's buttons; `trigger` draws it as the trigger of its children's menu. */
    function actionButton(action: MessageAction, trigger: boolean): ReactNode {
        const Icon = action.icon;
        const own = {
            type: 'button' as const,
            variant: variantOf(action),
            size: action.iconOnly ? ('icon-sm' as const) : ('sm' as const),
            'aria-label': action.iconOnly ? action.label : undefined,
            'data-action': action.key,
        };
        const content = (
            <>
                {Icon && <Icon aria-hidden="true" />}
                {!action.iconOnly && action.label}
            </>
        );
        if (trigger)
            return (
                <Button {...own}>
                    {content}
                    <ChevronDownIcon className={MESSAGE_HEADER_CARET} aria-hidden="true" />
                </Button>
            );
        return (
            <Button
                {...own}
                // A plain button; one whose children are disabled or none is disabled itself.
                disabled={(action.disabled || opens(action)) && !action.disabledReason}
                disabledReason={action.disabledReason || undefined}
                onKeyDown={onKey}
                onKeyUp={onKey}
                onClick={(event) => onAction?.(action.key, press.of(event))}
                onMouseDown={(event) => onMiddleDown(action, event)}
                onAuxClick={(event) => {
                    if (takesMiddle(action, event)) onAction?.(action.key, event);
                }}
            >
                {content}
            </Button>
        );
    }

    // Drawn once, after the recipients; the layout puts it beside the subject when the header is
    // wide, so crossing 480px moves it and remounts nothing.
    const actionsBlock = actions.length > 0 && (
        <div
            ref={block}
            data-slot="message-header-actions"
            className={cn(MESSAGE_HEADER_ACTIONS, narrow && MESSAGE_HEADER_ACTIONS_BELOW)}
        >
            {split.shown.map((action, index) =>
                opens(action) && !shut(action) ? (
                    <MenuRoot
                        key={action.key}
                        onOpenChange={(open) => {
                            if (open) openParent.current = action.key;
                            else if (openParent.current === action.key) openParent.current = null;
                        }}
                    >
                        <MenuTrigger asChild>{actionButton(action, true)}</MenuTrigger>
                        <MenuContent>
                            {action.children!.map((child, at) => menuRow(child, `b${index}-${at}`))}
                        </MenuContent>
                    </MenuRoot>
                ) : (
                    <Fragment key={action.key}>{actionButton(action, false)}</Fragment>
                ),
            )}
            {split.more.length > 0 && (
                <MenuRoot dir={dir} onOpenChange={onMoreOpen}>
                    <MenuTrigger asChild>
                        <Button
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            data-action="more"
                            aria-label={labels.moreActions}
                        >
                            <EllipsisIcon />
                        </Button>
                    </MenuTrigger>
                    <MenuContent onKeyDown={onPanelKey} onFocus={onPanelFocus}>
                        {inPlace !== null
                            ? split.more.map((action, index) =>
                                  action.key !== inPlace ? null : (
                                      // A narrow header's sub-panel, in place of the rows.
                                      <Fragment key={action.key}>
                                          <MenuItem
                                              data-message-header-back=""
                                              aria-label={formatLabel(labels.messageReaderBack, {
                                                  label: action.label,
                                              })}
                                              onSelect={leave}
                                          >
                                              <span className={MESSAGE_HEADER_MENU_LABEL}>
                                                  {dir === 'rtl' ? (
                                                      <ChevronRightIcon
                                                          aria-hidden="true"
                                                          className={MESSAGE_HEADER_MENU_ICON}
                                                      />
                                                  ) : (
                                                      <ChevronLeftIcon
                                                          aria-hidden="true"
                                                          className={MESSAGE_HEADER_MENU_ICON}
                                                      />
                                                  )}
                                                  <span>{action.label}</span>
                                              </span>
                                          </MenuItem>
                                          {action.children!.map((child, at) =>
                                              menuRow(child, `${index}-${at}`),
                                          )}
                                      </Fragment>
                                  ),
                              )
                            : split.more.map((action, index) =>
                                  narrow && opens(action) ? (
                                      // On a narrow header a parent's row shows its children in place.
                                      <MenuItem
                                          key={action.key}
                                          disabled={shut(action)}
                                          data-action={action.key}
                                          onSelect={(event) => enter(action, event)}
                                      >
                                          {labelOf(action)}
                                          {/* The forward glyph follows the reading direction, as the back row's does. */}
                                          {dir === 'rtl' ? (
                                              <ChevronLeftIcon aria-hidden="true" />
                                          ) : (
                                              <ChevronRightIcon aria-hidden="true" />
                                          )}
                                      </MenuItem>
                                  ) : opens(action) ? (
                                      <MenuSub key={action.key}>
                                          <MenuSubTrigger
                                              disabled={shut(action)}
                                              data-action={action.key}
                                          >
                                              {labelOf(action)}
                                          </MenuSubTrigger>
                                          <MenuSubContent>
                                              {action.children!.map((child, at) =>
                                                  menuRow(child, `${index}-${at}`),
                                              )}
                                          </MenuSubContent>
                                      </MenuSub>
                                  ) : (
                                      menuRow(action, String(index))
                                  ),
                              )}
                    </MenuContent>
                </MenuRoot>
            )}
        </div>
    );

    return (
        <div
            {...rest}
            ref={root}
            data-slot="message-header"
            data-narrow={narrow ? '' : undefined}
            className={cn(MESSAGE_HEADER, className)}
        >
            {createElement(
                `h${headingLevel}`,
                {
                    'data-slot': 'message-header-subject',
                    className: cn(
                        MESSAGE_HEADER_SUBJECT,
                        !hasSubject && MESSAGE_HEADER_SUBJECT_EMPTY,
                    ),
                },
                hasSubject ? subject : labels.messageReaderNoSubject,
            )}
            <div className={MESSAGE_HEADER_FROM}>
                <Avatar
                    name={senderName || from.address}
                    src={face}
                    initials={senderName === '' ? '?' : undefined}
                    size={narrow ? 'sm' : 'md'}
                    decorative
                />
                <span className={MESSAGE_HEADER_WHO}>
                    <span className={MESSAGE_HEADER_NAME}>{senderName || from.address}</span>
                    {senderName !== '' && (
                        <span className={MESSAGE_HEADER_ADDRESS}>{from.address}</span>
                    )}
                </span>
                {date && (
                    <time dateTime={date.iso} className={MESSAGE_HEADER_DATE}>
                        {date.text}
                    </time>
                )}
            </div>
            {folded.lists.length > 0 && (
                <dl data-slot="message-header-recipients" className={MESSAGE_HEADER_RECIPIENTS}>
                    {folded.lists.map((entry) => (
                        <Fragment key={entry.list}>
                            <dt className={MESSAGE_HEADER_TERM}>{terms[entry.list]}</dt>
                            <dd id={listId(entry.list)} className={MESSAGE_HEADER_LIST}>
                                {names(entry.shown, self, expanded, labels).map((item) => (
                                    <span key={item.key}>
                                        {item.separator}
                                        <span className={item.className}>{item.label}</span>
                                        {item.address && (
                                            <>
                                                {' '}
                                                <span className={MESSAGE_HEADER_RECIPIENT_ADDRESS}>
                                                    {item.address}
                                                </span>
                                            </>
                                        )}
                                    </span>
                                ))}
                                {entry.hidden > 0 && entry.list !== folded.toggle && (
                                    <span className={MESSAGE_READER_HIDDEN}>
                                        {`, ${formatLabel(labels.messageReaderMore, { count: entry.hidden })}`}
                                    </span>
                                )}
                                {entry.list === folded.toggle && (
                                    <>
                                        {' '}
                                        <button
                                            type="button"
                                            data-slot="message-header-more"
                                            aria-expanded={expanded ? 'true' : 'false'}
                                            aria-controls={listIds}
                                            className={MESSAGE_HEADER_MORE}
                                            onClick={() => setExpanded(!expanded)}
                                        >
                                            {toggleText}
                                        </button>
                                    </>
                                )}
                            </dd>
                        </Fragment>
                    ))}
                </dl>
            )}
            {actionsBlock}
            {hasMeta && (
                <div data-slot="message-header-meta" className={MESSAGE_HEADER_META}>
                    {attachments > 0 && (
                        <span className={MESSAGE_HEADER_META_ITEM}>
                            <svg
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                aria-hidden="true"
                                focusable="false"
                            >
                                <path d="m20 11.5-8.2 8.2a5 5 0 0 1-7.1-7.1l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4l7.8-7.8" />
                            </svg>
                            {formatLabel(labels.messageReaderAttachments, { count: attachments })}
                        </span>
                    )}
                    {meta}
                </div>
            )}
        </div>
    );
}

import { initialsOf, panelTabTarget, safeHref, USER_MENU_LABELS } from '@noix-dev/brix-core';
import {
    useId,
    useRef,
    useState,
    type ComponentPropsWithRef,
    type FocusEvent,
    type KeyboardEvent,
    type MouseEvent,
    type ReactNode,
} from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { endReactDispatch } from '../../lib/portalBoundary';
import { cn } from '../../lib/cn';
import { useLinkDoor } from '../../lib/linkDoor';
import type { LinkNavigate } from '../../lib/linkPress';
import {
    MenuContent,
    MenuItem,
    MenuLabel,
    MenuRadioGroup,
    MenuRadioItem,
    MenuRoot,
    MenuSeparator,
    MenuTrigger,
    menuItemHintClass,
    menuLabelClass,
} from '../menu';
import { PanelDialog } from '../menu/menuContext';
import { ChevronRightIcon, ChevronsUpDownIcon, ExternalLinkIcon } from '../icon';
import { RecordAvatar } from '../record-avatar';
import { leavesSite, opensNewTab } from './outsideLink';
import type { UserMenuItem } from './userMenuItem';

export type UserMenuProps = Omit<
    ComponentPropsWithRef<'button'>,
    'children' | 'content' | 'name' | 'onSelect' | 'type'
> & {
    /**
     * The person's name: it names the trigger, heads the menu and gives the initials without an
     * image.
     */
    name: string;
    /** The quiet line under the name: a role, an address, a tenant. */
    secondary?: string;
    /** An image for the identity; initials are drawn from `name` when absent. */
    image?: string;
    /**
     * The menu's rows, in order: each an `id`, a `label`, and optionally a hint or disabled. A row
     * may also be a `link` or a `radio` row, or say what it opens (`opens`) (see `UserMenuItem`).
     */
    items: UserMenuItem[];
    /** The row for leaving, drawn apart and in the destructive ink. */
    leave?: { id: string; label: string };
    /** The side of the trigger the panel opens on. Below it when absent. */
    side?: 'top' | 'right' | 'bottom' | 'left';
    /** How the panel lines up with the trigger along that side. Its end when absent. */
    align?: 'start' | 'center' | 'end';
    /**
     * The trigger's shape: `avatar` (today's round avatar) or `row`, the full-width row of a
     * navigation column's footer, which opens upward when `side` is absent.
     */
    trigger?: 'avatar' | 'row';
    /**
     * Controls under the identity that are not rows, such as an appearance segment; the panel is
     * then a dialog. `null`, `undefined`, `false` and `''` draw nothing.
     */
    content?: ReactNode;
    /**
     * The person's availability, on a line of its own under the quiet line in the open panel's
     * head, such as a `PresenceChip`; it describes the panel and is never drawn in a trigger.
     * `null`, `undefined`, `false` and `''` draw nothing.
     */
    status?: ReactNode;
    /** A quiet line of text under the leaving row. `null`, `undefined`, `false` and `''` draw nothing. */
    footer?: ReactNode;
    /** Called with the id of the row chosen, the leaving row's included. */
    onSelect?: (id: string) => void;
    /** Called with a `radio` row's id and the value of the option chosen in it. */
    onChoose?: (id: string, value: string) => void;
    /**
     * Called for a primary press without modifier keys on a link row with a string `to`, no
     * `download` and no `target` other than `_self`, as the press reaches the row; cancel the
     * event and route. A row it cancels still calls `onSelect` with its id, after `onNavigate`,
     * and closes the menu, as a row the library chooses does, and so does a row the link door's
     * `navigate` routes. It overrides the door for a string `to`. Given neither, the row is a
     * plain anchor. A row with `href` is never handed to it. React-only.
     */
    onNavigate?: LinkNavigate;
    /** Called with what the menu asks for as it opens and closes. The menu keeps its own state. */
    onOpenChange?: (open: boolean) => void;
};

const ROW_TRIGGER_CLASS =
    'group/user text-sidebar-foreground hover:bg-sidebar-accent data-[state=open]:bg-sidebar-accent flex w-full items-center gap-[9px] rounded-lg px-2 py-1.5 text-start outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring';
const AVATAR_TRIGGER_CLASS =
    'focus-visible:ring-ring focus-visible:ring-offset-background rounded-full outline-none focus-visible:ring-2 focus-visible:ring-offset-2';

/**
 * The end of a row that opens something and also draws a hint: the hint and the chevron kept
 * together, because the row's `justify-between` would otherwise centre the hint between the label
 * and the chevron. Layout only; a row with no hint draws the chevron bare, as a sub-menu trigger.
 */
const END_CLASS = 'flex items-center gap-2';

/**
 * The quiet text beside a label. On a disabled row it is the row's own ink at the row's own fade
 * and nothing more: muted ink under `opacity-50` is the pairing `RowActions` measured and
 * rejected.
 */
function hintClass(disabled: boolean | undefined): string {
    return disabled === true ? 'text-[11px]' : menuItemHintClass;
}

const SLOT_CLASS = 'px-2.5 pt-1 pb-2';
const STATUS_CLASS =
    'text-muted-foreground mt-1 flex min-w-0 max-w-full items-center gap-1.5 text-[11px]';
const FOOTER_CLASS = 'text-muted-foreground px-2.5 pt-1.5 pb-1 text-[11px] leading-[1.4]';
/** Every kind of row the menu draws, which is what Tab's row stop is chosen from. */
const ROW = '[role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"]';

/** Whether a node prop draws anything: `null`, `undefined`, `false` and `''` do not. */
function given(node: ReactNode): boolean {
    return node !== null && node !== undefined && node !== false && node !== '';
}

/**
 * Every key pressed inside the slot is its controls' own, so the engine's panel handler (the
 * arrows, Home, End and type-ahead) never hears it; Escape goes on to close the menu. Only React's
 * dispatch ends here: the native key still reaches the document. A key from an overlay a slot
 * control portals elsewhere is not the slot's, and is left alone.
 */
function stopAtSlot(event: KeyboardEvent<HTMLDivElement>): void {
    if (event.key === 'Escape' || !event.currentTarget.contains(event.target as Node)) return;
    endReactDispatch(event);
}

type LinkRow = Extract<UserMenuItem, { kind: 'link' }>;

/** A target other than `_self` opens another browsing context, which gets no opener. */
function relOf(target: string | undefined): string | undefined {
    return target !== undefined && target !== '' && target.toLowerCase() !== '_self'
        ? 'noopener noreferrer'
        : undefined;
}

/**
 * A disabled link row draws no destination at all, so nothing can follow it. An `href` goes
 * through core's `safeHref`: a refused address (`javascript:`, `mailto:`, `tel:`) draws none. A
 * row that saves a file may also name a `blob:` address.
 */
function hrefOf(item: LinkRow): string | undefined {
    if (item.disabled === true) return undefined;
    return safeHref(item.href, saves(item) ? 'download' : 'link') ?? undefined;
}

/** Whether a link row saves a file: it is then a plain anchor, never handed to `onNavigate`. */
function saves(item: LinkRow): boolean {
    return item.download !== undefined && item.download !== false;
}

/**
 * The person's account at the edge of the shell: a round avatar that opens a panel with who
 * they are, a few rows, and, set apart at the bottom, the row for leaving.
 *
 * **It composes the package's `menu/` family.** The root, trigger, panel, rows and separator are
 * the published parts (with `content`, the family's private dialog context, below), so the keyboard contract a menu promises to
 * assistive technology (ArrowDown opens it with focus on the first enabled row, the arrow keys
 * move and stop at the ends, Home and End jump, Enter chooses, Escape closes and hands focus
 * back) is supplied by them and not rebuilt here. There is no close helper of our own, on
 * purpose: one that returns focus to the trigger unconditionally yanks focus back from whatever
 * the person clicked elsewhere on the page. The root is `modal={false}`, so a press outside
 * lands on what it hit and that control keeps the focus it took; what it costs is that the body
 * keeps scrolling behind the open panel and the press is not spent on closing the menu.
 *
 * THE TRIGGER OPENS ON THE POINTER GOING DOWN, not on the click that follows it, and on Enter,
 * Space and ArrowDown: that is how the menu engine this package is built on opens a menu
 * (ADR 0023), and the Vue family's trigger opens on the click. A bare click opens nothing.
 * ArrowDown on the trigger opens onto the first enabled row.
 *
 * **The avatar is round here, and this is the one case `RecordAvatar`'s own docblock makes
 * room for**: it stands for a person's account, so it takes `shape="round"`, in the trigger and
 * in the identity alike. The identity is the picture, the name and the quiet line under it.
 * Initials are drawn from the name (the first letter of its first two words) when there is no
 * image, or when `image` is empty. The trigger shows the avatar only and is named for the
 * person.
 *
 * Application state enters by props and leaves by callbacks: it knows no store, route or sign-out
 * call. `onSelect` carries the id of the row chosen, the leaving row's included. A disabled row
 * reports nothing by the pointer or by a key, and the arrow keys skip it. The leaving row is
 * `MenuItem`'s `tone="destructive"`: the destructive ink at rest, and while highlighted the menu's
 * ordinary highlighted ink. A hint on a disabled row drops the quiet ink and keeps the size. A row
 * that draws a hint carries `aria-describedby` pointing at it, as the rows of `RowActions` and
 * `Dropdown` do, whether or not the row is disabled: the arrow keys skip a disabled row, so the
 * reason it gives would otherwise reach only a pointer. The id is built from `useId` and the row's
 * position, never from the row's own `id`, so two menus on a page never share one. The row is named
 * by its label (and on a link that opens a new tab, the words that say so) through
 * `aria-labelledby`, so the hint is its description and not read a second time in its name. A row
 * with `opens` (`'dialog'` or `'menu'`) writes `aria-haspopup` with that value and draws, at its
 * end, the chevron a sub-menu's trigger draws (`aria-hidden`, the row's own ink, the same in either
 * reading direction as that trigger's), after the hint when there is one. Choosing it still calls
 * `onSelect`; the caller opens what it opens. `'menu'` means the caller opens a `role="menu"` panel
 * on select: the row is not a sub-menu (compose `MenuSub` for that) and ArrowRight does not open
 * it. A link row takes no `opens`. `onOpenChange` reports opening and closing; the menu keeps its
 * own state and takes no `open`.
 *
 * EMPTY AND MISSING. With no `items` the panel holds the identity and, if given, the leaving row
 * behind its one separator; with neither there is no separator and no row, and the panel is the
 * identity alone. An empty `name` draws an avatar with no letters and a trigger with an empty
 * accessible name, as the Vue family does; nothing throws.
 *
 * ATTRIBUTES. `id`, `className`, `aria-*` and `data-*` land on the trigger, the only element
 * this family owns on the page (the root draws none). The trigger is a plain `<button>`, not a
 * `Button`: it carries no variant, only the round focus ring below, and `data-slot` is
 * `user-menu-trigger`, with `data-trigger` naming which of the two is drawn (`row` or `avatar`).
 * Its `type`, `data-slot`, `data-trigger` and accessible name stay the family's, a
 * consumer's `aria-label` included, and so do the state attributes the menu engine writes
 * (`MenuTrigger` drops a consumer's value for them); an `undefined` value erases none of them.
 * The panel is not reachable from outside, the same call `Dropdown` makes. The rows are plain
 * `MenuItem`s: a consumer's `preventDefault()` has no way in, so `onSelect` runs whenever an
 * enabled row is chosen, and a chosen row closes the menu.
 *
 * THE ROW TRIGGER (`trigger="row"`) is for a navigation column's footer: a full-width button of a
 * 28px avatar, the name, the quiet line and an up-down chevron, on `--sidebar` with
 * `--sidebar-accent` under the pointer and while the menu is open, and the navigation row's inset
 * focus ring (the button sits flush in the column, where an outset ring would clip). It is named
 * by `name` alone and described by `secondary`, after a consumer's own `aria-describedby` ids,
 * which are kept. Without `side` it opens upward. A column that
 * collapses to its rail passes `trigger="avatar"` while it is collapsed. The default is `avatar`.
 *
 * OUTSIDE LINKS. A link row whose `href` leaves the page's site (an `http` or `https` address on
 * another origin) draws the external glyph after its label, hidden from assistive technology; a
 * link row whose `target` is `_blank` adds ", opens in a new tab" (`menuLinkNewTab`) to its name
 * in a visually hidden span. A `to` row, a row on the page's own origin and a malformed address
 * draw neither.
 *
 * THE APPEARANCE SWITCH is a recipe, not a prop: a `radio` row "Appearance" of light, dark and
 * system, whose value the application reads from core and applies in `onChoose`. A radio row
 * keeps the menu open. With `content` the same switch can be `AppearancePicker layout="segment"`
 * instead.
 *
 * THE SLOTS. `content` is drawn under the identity, behind a separator and with the rows' own
 * inset (`data-slot="user-menu-content"`): a control that is not a row, such as an appearance
 * segment and the line a caller draws when a choice was not saved (`role="alert"`, the
 * caller's). It is not a menu item: the arrows, Home, End and type-ahead skip it, and a press
 * inside it keeps the menu open. Every key pressed inside it but Escape stops at its edge for
 * React's dispatch alone, so the engine's panel never hears it while the native key still reaches
 * the document, where the Vue family's does not. With it the panel is a dialog named by `name`
 * alone, holding the identity, the slot and a `role="menu"` of the rows named by `name` too
 * (`data-slot="user-menu-rows"`), and the trigger says `aria-haspopup="dialog"`. Tab moves
 * between the slot's controls and the rows, which are one stop (the row that last held the focus,
 * else the first enabled row), looping both ways (core's `panelTabTarget`); the family takes every
 * Tab pressed in the panel, so Tab never reaches a slot control (one that accepts a suggestion on
 * Tab never sees it), but a Tab in an overlay a slot control opens elsewhere is that overlay's.
 * Escape closes from anywhere and returns the focus to the trigger. While the focus is inside the
 * slot, a pointer leaving a row does not take it to the panel, but the pointer moving onto a row
 * takes the focus out of the slot onto that row, as it does for any row. `footer` is a
 * quiet line under the leaving row, behind a separator (`data-slot="user-menu-footer"`), text
 * only: it takes no focus, and anything to act on belongs in `content`. `null`, `undefined`,
 * `false` and an empty string draw nothing, the separator included, and without `content` the
 * panel is the menu it always was. `content` is left out of the trigger's attributes, where
 * React's own `content` (an RDFa string) would otherwise land.
 *
 * THE STATUS. `status` is drawn in the identity under the quiet line, on a line of its own in the
 * quiet line's ink and size (`data-slot="user-menu-status"`): the person's availability, such as
 * the presence family's `PresenceChip`, which sits in it as it ships. It never replaces `secondary`
 * and is never drawn in either trigger, so the row trigger stays the name and `secondary`; a caller
 * who wants the name alone there leaves `secondary` unset and puts the line in `status`. While it
 * is drawn the panel (the menu, or the dialog with `content`) is described by it
 * (`aria-describedby`), so the availability is heard when the panel opens: the head is no row, and
 * a screen reader in its menu mode would otherwise skip it. It is **not** a live region: a status
 * that changes while the panel is open is not announced, and is read on the next opening. `null`,
 * `undefined`, `false` and an empty string draw nothing and describe nothing. No HTML attribute
 * owns `status`, so it is no attribute of the trigger's either.
 */
export function UserMenu({
    name,
    secondary,
    image,
    items,
    leave,
    side,
    align,
    trigger,
    content,
    status,
    footer,
    onSelect,
    onChoose,
    onNavigate,
    onOpenChange,
    className,
    ...rest
}: UserMenuProps) {
    const initials = initialsOf(name);
    const uid = useId();
    // Held here only so a routed row can close the menu: the library skips its own select on a
    // click `onNavigate` cancelled (the breadcrumbs' folded rows do the same).
    const [open, setOpen] = useState(false);
    const change = (next: boolean): void => {
        setOpen(next);
        onOpenChange?.(next);
    };
    const hintId = (index: number): string => `${uid}-hint-i:${index}`;
    // What names a hinted row (`aria-labelledby`): the span that holds its label, and on a link
    // row that opens a new tab the hidden words that say so, inside the same span, so the name
    // reads as the row's content did. The hint beside it is its description, not also its name.
    const labelId = (index: number): string => `${uid}-label-i:${index}`;
    const namedBy = (hint: string | undefined, index: number) =>
        hint ? labelId(index) : undefined;
    const labels = useFamilyLabels(USER_MENU_LABELS);
    const linkDoor = useLinkDoor();
    const row = trigger === 'row';
    /** The quiet line's id, which a row trigger is described by. */
    const secondaryId = `${uid}-secondary`;
    const hasContent = given(content);
    const hasStatus = given(status);
    /** The status line's id, which the panel is described by while it is drawn. */
    const statusId = `${uid}-status`;
    const region = useRef<HTMLDivElement>(null);
    const rowList = useRef<HTMLDivElement>(null);
    /** The row that last held the focus, which Tab comes back to. */
    const lastRow = useRef<HTMLElement | null>(null);

    /**
     * Tab inside a panel with `content`: the family draws the loop itself (core's
     * `panelTabTarget`), in the capture phase so that neither the engine nor the slot's controls
     * see the key. A Tab with Alt, Ctrl or Meta is the browser's, and so is a Tab pressed in an
     * overlay a slot control opened: React hands its key along the component tree to this panel,
     * although the overlay is portalled outside it, so only a key the panel holds in the DOM is
     * taken.
     */
    const onPanelKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
        if (event.key !== 'Tab' || event.altKey || event.ctrlKey || event.metaKey) return;
        if (region.current === null) return;
        if (!event.currentTarget.contains(event.target as Node)) return;
        event.preventDefault();
        event.stopPropagation();
        const rows = Array.from(rowList.current?.querySelectorAll<HTMLElement>(ROW) ?? []).filter(
            (element) => !element.hasAttribute('data-disabled'),
        );
        panelTabTarget({
            region: region.current,
            rows,
            lastRow: lastRow.current,
            from: document.activeElement,
            backwards: event.shiftKey,
        })?.focus();
    };
    /**
     * The engine focuses its panel when the pointer leaves a row. While the focus was inside the
     * slot it goes back there, so a person who tabbed into the slot keeps their place.
     */
    const onPanelFocus = (event: FocusEvent<HTMLDivElement>): void => {
        if (region.current === null || event.target !== event.currentTarget) return;
        const from = event.relatedTarget;
        if (!(from instanceof HTMLElement) || !region.current.contains(from)) return;
        // Cancelled, so the engine's roving focus does not send the focus on to a row after it.
        event.preventDefault();
        from.focus();
    };
    /** Remembers the row that took the focus, for Tab's row stop. */
    const onRowFocus = (event: FocusEvent<HTMLDivElement>): void => {
        const element = (event.target as Element).closest<HTMLElement>(ROW);
        if (element) lastRow.current = element;
    };

    return (
        <PanelDialog value={hasContent ? name : undefined}>
            <MenuRoot modal={false} open={open} onOpenChange={change}>
                <MenuTrigger asChild>
                    <button
                        {...rest}
                        type="button"
                        data-slot="user-menu-trigger"
                        data-trigger={row ? 'row' : 'avatar'}
                        aria-label={name}
                        // The consumer's description, then the secondary line, as on the Vue trigger.
                        aria-describedby={
                            [
                                rest['aria-describedby']?.trim() ?? '',
                                row && secondary ? secondaryId : '',
                            ]
                                .filter(Boolean)
                                .join(' ') || undefined
                        }
                        className={cn(row ? ROW_TRIGGER_CLASS : AVATAR_TRIGGER_CLASS, className)}
                    >
                        {row ? (
                            <>
                                <RecordAvatar
                                    shape="round"
                                    src={image}
                                    initials={initials}
                                    className="size-7 text-[11px]"
                                />
                                <span className="grid min-w-0 flex-1">
                                    <span className="truncate text-[13px] font-semibold">
                                        {name}
                                    </span>
                                    {secondary ? (
                                        <span
                                            id={secondaryId}
                                            className="text-muted-foreground group-hover/user:text-sidebar-accent-foreground group-data-[state=open]/user:text-sidebar-accent-foreground truncate text-[11px]"
                                        >
                                            {secondary}
                                        </span>
                                    ) : null}
                                </span>
                                <ChevronsUpDownIcon className="text-muted-foreground size-[15px]" />
                            </>
                        ) : (
                            <RecordAvatar
                                shape="round"
                                src={image}
                                initials={initials}
                                className="size-8 text-xs"
                            />
                        )}
                    </button>
                </MenuTrigger>
                <MenuContent
                    side={side ?? (row ? 'top' : 'bottom')}
                    align={align ?? 'end'}
                    aria-describedby={hasStatus ? statusId : undefined}
                    onKeyDownCapture={onPanelKeyDown}
                    onFocus={onPanelFocus}
                >
                    <div
                        data-slot="user-menu-identity"
                        className="flex items-center gap-3 px-2.5 py-2"
                    >
                        <RecordAvatar
                            shape="round"
                            src={image}
                            initials={initials}
                            className="size-10"
                        />
                        <div className="min-w-0">
                            <div className="text-popover-foreground truncate text-[13px] font-semibold">
                                {name}
                            </div>
                            {secondary ? (
                                <div
                                    data-slot="user-menu-secondary"
                                    className="text-muted-foreground truncate text-[11px]"
                                >
                                    {secondary}
                                </div>
                            ) : null}
                            {hasStatus ? (
                                <div
                                    id={statusId}
                                    data-slot="user-menu-status"
                                    className={STATUS_CLASS}
                                >
                                    {/* A menu the caller puts here is a menu again. */}
                                    <PanelDialog value={undefined}>{status}</PanelDialog>
                                </div>
                            ) : null}
                        </div>
                    </div>
                    {hasContent ? (
                        <>
                            <MenuSeparator />
                            <div
                                ref={region}
                                data-slot="user-menu-content"
                                className={SLOT_CLASS}
                                onKeyDown={stopAtSlot}
                            >
                                {/* A menu the caller puts here is a menu again. */}
                                <PanelDialog value={undefined}>{content}</PanelDialog>
                            </div>
                        </>
                    ) : null}
                    <RowList
                        wrap={
                            hasContent
                                ? {
                                      ref: rowList,
                                      role: 'menu',
                                      'aria-label': name,
                                      'data-slot': 'user-menu-rows',
                                      onFocus: onRowFocus,
                                  }
                                : null
                        }
                    >
                        {items.length > 0 && <MenuSeparator />}
                        {items.map((item, index) => {
                            if (item.kind === 'radio') {
                                return (
                                    <MenuRadioGroup
                                        key={item.id}
                                        data-slot="user-menu-radio"
                                        data-testid={`user-menu-${item.id}`}
                                        value={item.value}
                                        onValueChange={(value) =>
                                            onChoose?.(item.id, String(value))
                                        }
                                    >
                                        <MenuLabel className={menuLabelClass}>
                                            {item.label}
                                        </MenuLabel>
                                        {item.options.map((option) => (
                                            <MenuRadioItem
                                                key={option.value}
                                                value={option.value}
                                                disabled={option.disabled}
                                            >
                                                {option.label}
                                            </MenuRadioItem>
                                        ))}
                                    </MenuRadioGroup>
                                );
                            }
                            if (item.kind === 'link') {
                                // A `to` row through the door; a row that saves a file is never routed.
                                const link =
                                    item.disabled === true || item.to === undefined
                                        ? null
                                        : linkDoor(item.to, {
                                              onNavigate: saves(item) ? undefined : onNavigate,
                                              target: item.target,
                                              download: saves(item)
                                                  ? (item.download as true | string)
                                                  : undefined,
                                              addressOnly: true,
                                          });
                                const Row = link?.as ?? 'a';
                                const destination =
                                    item.to !== undefined && item.disabled !== true
                                        ? (link?.props ?? {})
                                        : { href: hrefOf(item) };
                                return (
                                    <MenuItem
                                        key={item.id}
                                        asChild
                                        disabled={item.disabled}
                                        aria-labelledby={namedBy(item.hint, index)}
                                        aria-describedby={item.hint ? hintId(index) : undefined}
                                        onSelect={() => onSelect?.(item.id)}
                                    >
                                        <Row
                                            {...destination}
                                            data-testid={`user-menu-${item.id}`}
                                            target={item.target}
                                            rel={relOf(item.target)}
                                            download={
                                                item.disabled === true || !saves(item)
                                                    ? undefined
                                                    : item.download === true
                                                      ? ''
                                                      : String(item.download)
                                            }
                                            onClick={(event: MouseEvent<HTMLAnchorElement>) => {
                                                if (link === null || !link.follow(event)) return;
                                                if (!event.defaultPrevented) return;
                                                onSelect?.(item.id);
                                                change(false);
                                            }}
                                        >
                                            <span id={item.hint ? labelId(index) : undefined}>
                                                {item.label}
                                                {opensNewTab(item.target) ? (
                                                    <span className="sr-only">
                                                        , {labels.menuLinkNewTab}
                                                    </span>
                                                ) : null}
                                            </span>
                                            {item.to === undefined &&
                                            leavesSite(safeHref(item.href) ?? undefined) ? (
                                                <ExternalLinkIcon
                                                    aria-hidden="true"
                                                    className="size-3.5 opacity-80"
                                                />
                                            ) : null}
                                            {item.hint ? (
                                                <span
                                                    id={hintId(index)}
                                                    data-slot="user-menu-hint"
                                                    className={hintClass(item.disabled)}
                                                >
                                                    {item.hint}
                                                </span>
                                            ) : null}
                                        </Row>
                                    </MenuItem>
                                );
                            }
                            const hintEnd = item.hint ? (
                                <span
                                    id={hintId(index)}
                                    data-slot="user-menu-hint"
                                    className={hintClass(item.disabled)}
                                >
                                    {item.hint}
                                </span>
                            ) : null;
                            return (
                                <MenuItem
                                    key={item.id}
                                    data-testid={`user-menu-${item.id}`}
                                    disabled={item.disabled}
                                    aria-labelledby={namedBy(item.hint, index)}
                                    aria-describedby={item.hint ? hintId(index) : undefined}
                                    aria-haspopup={item.opens}
                                    onSelect={() => onSelect?.(item.id)}
                                >
                                    <span id={item.hint ? labelId(index) : undefined}>
                                        {item.label}
                                    </span>
                                    {item.opens && item.hint ? (
                                        <span className={END_CLASS}>
                                            {hintEnd}
                                            <ChevronRightIcon />
                                        </span>
                                    ) : (
                                        <>
                                            {hintEnd}
                                            {item.opens ? <ChevronRightIcon /> : null}
                                        </>
                                    )}
                                </MenuItem>
                            );
                        })}
                        {leave && (
                            <>
                                <MenuSeparator />
                                <MenuItem
                                    data-testid={`user-menu-${leave.id}`}
                                    tone="destructive"
                                    onSelect={() => onSelect?.(leave.id)}
                                >
                                    <span>{leave.label}</span>
                                </MenuItem>
                            </>
                        )}
                    </RowList>
                    {given(footer) ? (
                        <>
                            <MenuSeparator />
                            <div data-slot="user-menu-footer" className={FOOTER_CLASS}>
                                <PanelDialog value={undefined}>{footer}</PanelDialog>
                            </div>
                        </>
                    ) : null}
                </MenuContent>
            </MenuRoot>
        </PanelDialog>
    );
}

/**
 * The rows, drawn bare in the menu panel, or inside `wrap`'s element when the panel is a dialog,
 * so one tree holds them in both structures.
 */
function RowList({
    wrap,
    children,
}: {
    wrap: (ComponentPropsWithRef<'div'> & { 'data-slot': string }) | null;
    children: ReactNode;
}) {
    return wrap === null ? children : <div {...wrap}>{children}</div>;
}

import { safeHref, USER_MENU_LABELS } from '@noix-dev/brix-core';
import { useId, useState, type ComponentPropsWithRef, type MouseEvent } from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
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
import { ChevronsUpDownIcon, ExternalLinkIcon } from '../icon';
import { RecordAvatar } from '../record-avatar';
import { leavesSite, opensNewTab } from './outsideLink';
import type { UserMenuItem } from './userMenuItem';

export type UserMenuProps = Omit<
    ComponentPropsWithRef<'button'>,
    'children' | 'name' | 'onSelect' | 'type'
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
     * may also be a `link` or a `radio` row (see `UserMenuItem`).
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
 * The quiet text beside a label. On a disabled row it is the row's own ink at the row's own fade
 * and nothing more: muted ink under `opacity-50` is the pairing `RowActions` measured and
 * rejected.
 */
function hintClass(disabled: boolean | undefined): string {
    return disabled === true ? 'text-[11px]' : menuItemHintClass;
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

function initialsOf(name: string): string {
    return name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((word) => Array.from(word)[0]?.toUpperCase() ?? '')
        .join('');
}

/**
 * The person's account at the edge of the shell: a round avatar that opens a panel with who
 * they are, a few rows, and, set apart at the bottom, the row for leaving.
 *
 * **It composes the package's `menu/` family and nothing private.** The root, trigger, panel,
 * rows and separator are the published parts, so the keyboard contract a menu promises to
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
 * Application state enters by props and leaves by callbacks: it knows no store, route or
 * sign-out call. `onSelect` carries the id of the row chosen, the leaving row's included. A
 * disabled row reports nothing by the pointer or by a key, and the arrow keys skip it. The
 * leaving row is the destructive ink at rest, and while highlighted it takes the menu's
 * ordinary highlighted ink. A hint on a disabled row drops the quiet ink and keeps the size.
 * A row that draws a hint carries `aria-describedby` pointing at it, as the rows of `RowActions`
 * and `Dropdown` do, whether or not the row is disabled: the arrow keys skip a disabled row, so
 * the reason it gives would otherwise reach only a pointer. The id is built from `useId` and the
 * row's position, never from the row's own `id`, so two menus on a page never share one.
 * `onOpenChange` reports opening and closing; the menu keeps its own state and takes no `open`.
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
 * keeps the menu open.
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
    const labels = useFamilyLabels(USER_MENU_LABELS);
    const linkDoor = useLinkDoor();
    const row = trigger === 'row';
    /** The quiet line's id, which a row trigger is described by. */
    const secondaryId = `${uid}-secondary`;

    return (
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
                                <span className="truncate text-[13px] font-semibold">{name}</span>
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
            <MenuContent side={side ?? (row ? 'top' : 'bottom')} align={align ?? 'end'}>
                <div data-slot="user-menu-identity" className="flex items-center gap-3 px-2.5 py-2">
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
                    </div>
                </div>
                {items.length > 0 && <MenuSeparator />}
                {items.map((item, index) => {
                    if (item.kind === 'radio') {
                        return (
                            <MenuRadioGroup
                                key={item.id}
                                data-slot="user-menu-radio"
                                data-testid={`user-menu-${item.id}`}
                                value={item.value}
                                onValueChange={(value) => onChoose?.(item.id, String(value))}
                            >
                                <MenuLabel className={menuLabelClass}>{item.label}</MenuLabel>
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
                                    <span>{item.label}</span>
                                    {item.to === undefined &&
                                    leavesSite(safeHref(item.href) ?? undefined) ? (
                                        <ExternalLinkIcon
                                            aria-hidden="true"
                                            className="size-3.5 opacity-80"
                                        />
                                    ) : null}
                                    {opensNewTab(item.target) ? (
                                        <span className="sr-only">, {labels.menuLinkNewTab}</span>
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
                    return (
                        <MenuItem
                            key={item.id}
                            data-testid={`user-menu-${item.id}`}
                            disabled={item.disabled}
                            aria-describedby={item.hint ? hintId(index) : undefined}
                            onSelect={() => onSelect?.(item.id)}
                        >
                            <span>{item.label}</span>
                            {item.hint ? (
                                <span
                                    id={hintId(index)}
                                    data-slot="user-menu-hint"
                                    className={hintClass(item.disabled)}
                                >
                                    {item.hint}
                                </span>
                            ) : null}
                        </MenuItem>
                    );
                })}
                {leave && (
                    <>
                        <MenuSeparator />
                        <MenuItem
                            data-testid={`user-menu-${leave.id}`}
                            className="text-destructive"
                            onSelect={() => onSelect?.(leave.id)}
                        >
                            <span>{leave.label}</span>
                        </MenuItem>
                    </>
                )}
            </MenuContent>
        </MenuRoot>
    );
}

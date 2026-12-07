import { useId, type ComponentPropsWithRef } from 'react';
import { cn } from '../../lib/cn';
import {
    MenuContent,
    MenuItem,
    MenuRoot,
    MenuSeparator,
    MenuTrigger,
    menuItemHintClass,
} from '../menu';
import { RecordAvatar } from '../record-avatar';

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
    /** The menu's rows, in order: each an `id`, a `label`, and optionally a hint or disabled. */
    items: { id: string; label: string; hint?: string; disabled?: boolean }[];
    /** The row for leaving, drawn apart and in the destructive ink. */
    leave?: { id: string; label: string };
    /** Called with the id of the row chosen, the leaving row's included. */
    onSelect?: (id: string) => void;
    /** Called with what the menu asks for as it opens and closes. The menu keeps its own state. */
    onOpenChange?: (open: boolean) => void;
};

/**
 * The quiet text beside a label. On a disabled row it is the row's own ink at the row's own fade
 * and nothing more: muted ink under `opacity-50` is the pairing `RowActions` measured and
 * rejected.
 */
function hintClass(disabled: boolean | undefined): string {
    return disabled === true ? 'text-[11px]' : menuItemHintClass;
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
 * `user-menu-trigger`. Its `type`, `data-slot` and accessible name stay the family's, a
 * consumer's `aria-label` included, and so do the state attributes the menu engine writes
 * (`MenuTrigger` drops a consumer's value for them); an `undefined` value erases none of them.
 * The panel is not reachable from outside, the same call `Dropdown` makes. The rows are plain
 * `MenuItem`s: a consumer's `preventDefault()` has no way in, so `onSelect` runs whenever an
 * enabled row is chosen, and a chosen row closes the menu.
 */
export function UserMenu({
    name,
    secondary,
    image,
    items,
    leave,
    onSelect,
    onOpenChange,
    className,
    ...rest
}: UserMenuProps) {
    const initials = initialsOf(name);
    const uid = useId();
    const hintId = (index: number): string => `${uid}-hint-i:${index}`;

    return (
        <MenuRoot modal={false} onOpenChange={onOpenChange}>
            <MenuTrigger asChild>
                <button
                    {...rest}
                    type="button"
                    data-slot="user-menu-trigger"
                    aria-label={name}
                    className={cn(
                        'focus-visible:ring-ring focus-visible:ring-offset-background rounded-full outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
                        className,
                    )}
                >
                    <RecordAvatar
                        shape="round"
                        src={image}
                        initials={initials}
                        className="size-8 text-xs"
                    />
                </button>
            </MenuTrigger>
            <MenuContent>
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
                {items.map((item, index) => (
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
                ))}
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

import { menuHref } from '@noix-dev/brix-core';
import { Fragment, useId, type MouseEvent } from 'react';
import { useLinkDoor, type DrawnLink } from '../../lib/linkDoor';
import type { LinkNavigate } from '../../lib/linkPress';
import {
    MenuCheckboxItem,
    MenuGroup,
    MenuItem,
    MenuLabel,
    MenuRadioGroup,
    MenuRadioItem,
    MenuSeparator,
    MenuSub,
    MenuSubContent,
    MenuSubTrigger,
    menuItemHintClass,
    menuLabelClass,
} from '../menu';
import type { DropdownItem } from './dropdownItem';

/** A new `DropdownItem` kind that is not drawn below is a type error here, not a blank row. */
function unreachable(item: never): never {
    throw new Error(`a dropdown item of an unknown kind: ${JSON.stringify(item)}`);
}

/** The render key: the `testid` where there is one, the position otherwise. */
function keyOf(item: DropdownItem, index: number): string {
    return 'testid' in item && item.testid !== undefined ? `t:${item.testid}` : `i:${index}`;
}

/**
 * The quiet text beside a label. On a disabled row it drops the quiet ink and keeps the size:
 * the row is already at `opacity-50`, and muted ink under that fade is the pairing `RowActions`
 * measured and avoided (see `hintClass` in `row-actions/RowActions.tsx` for the figures, which
 * are not restated here).
 */
function hintClass(disabled: boolean | undefined): string {
    return disabled === true ? 'text-[11px]' : menuItemHintClass;
}

/**
 * One list of a `Dropdown`'s items, drawn from the `menu/` parts and nothing else. It is its own
 * component because a `heading` wraps a list and a `sub` holds one, so drawing a list means
 * drawing lists: it renders itself for each nested `items` array, and `Dropdown.tsx` is left
 * with the trigger and the panel. It is not exported from the barrel; the family's public
 * surface is `Dropdown` and the `DropdownItem` type.
 *
 * KEYS. A row with a `testid` is keyed on it, and every other entry on its position. A label
 * would collide (two "Delete" rows in two groups are ordinary), and a position alone lets React
 * move one row's danger ink, disabled state and focus onto a neighbour when the list changes,
 * which is the reason `RowAction.testid` doubles as a key.
 *
 * A TICKABLE ROW KEEPS THE PANEL OPEN unless its `closeOnSelect` is set: the engine closes a menu
 * after any `select` that is not default-prevented, and the canonical tickable menu is a column
 * or filter list where several rows are ticked in a row. The check row's `onSelect` prevents the
 * default, and the engine still reports the new state after a prevented select. A radio list is
 * left to close, since picking the one option ends the choice.
 *
 * A DISABLED ROW emits nothing. An action's `handler` is on the row's `onSelect`, which the
 * engine does not call for a disabled row by a pointer or by a key, and a disabled `check`,
 * `radio` option or `sub` is handed the same `disabled`.
 *
 * LINK ROWS. A `link` item is the menu row drawn over an anchor (`asChild`), as `RowActions` draws
 * its link rows. A plain press on an in-app path is handed to `onNavigate(href, event)`
 * (`routesInApp`), which cancels it; the engine skips its own select on a cancelled click, so a
 * routed row calls `close`, and the dropdown closes its panel or asks its parent to. Anything else
 * (an absolute address, a new tab, a download, a modified press) is the browser's, and `_blank`
 * adds `rel="noopener"`. A disabled row, and one whose `href` is empty or can run script
 * (`@noix-dev/brix-core`'s `menuHref`), is drawn disabled with no `href`, because a browser follows
 * a disabled anchor that has one.
 *
 * COLOUR. A `danger` row is `text-destructive`, the ink `RowActions` uses, and only while it is
 * enabled: the shared disabled form is `opacity-50` over the ordinary ink, and a tinted disabled
 * row would read as a different kind of unavailable. The highlighted ink wins over it by the
 * row's own `data-highlighted:text-accent-foreground`, which is what keeps the label legible on
 * the accent wash.
 */
export function DropdownItems({
    items,
    onNavigate,
    close,
}: {
    items: DropdownItem[];
    /** Called with the destination of a plain press on an in-app link row, which it cancels. */
    onNavigate?: LinkNavigate;
    /** Closes the whole menu, for a link row whose press `onNavigate` cancelled. */
    close?: () => void;
}) {
    // This list's own prefix for hint ids. Every nested list is another instance and so takes
    // another prefix: a key is only unique within its list, and one prefix shared down the tree
    // gave a hinted row at index 0 of a sub-menu the id of the one at index 0 above it, so its
    // `aria-describedby` named the wrong row's hint. (`useId` is also unique across dropdowns.)
    const uid = useId();

    // A hint's own id, so the row can point `aria-describedby` at it. It is built from the
    // position and never from the `testid`: `aria-describedby` is a list of ids separated by
    // spaces, and a consumer string interpolated into one (`'delete job'`) names two ids that
    // do not exist and unlinks the hint without a sound. The `testid` stays the render key only.
    const hintId = (index: number): string => `${uid}-hint-i:${index}`;
    // A hinted row's label id, built the same way. The row is named by its label alone
    // (`aria-labelledby`), so the hint beside it is its description and not also part of its name.
    const labelId = (index: number, hint: string | undefined): string | undefined =>
        hint === undefined ? undefined : `${uid}-label-i:${index}`;

    const linkDoor = useLinkDoor();
    /**
     * A link row's press: a routed one is cancelled by `onNavigate` or the link door's
     * `navigate`, and the menu closes.
     */
    const linkPress = (link: DrawnLink) => (event: MouseEvent<HTMLAnchorElement>) => {
        if (link.follow(event) && event.defaultPrevented) close?.();
    };

    return (
        <>
            {items.map((item, index) => {
                const key = keyOf(item, index);
                switch (item.kind) {
                    case 'action':
                        return (
                            <MenuItem
                                key={key}
                                data-testid={item.testid}
                                disabled={item.disabled}
                                className={
                                    item.danger === true && item.disabled !== true
                                        ? 'text-destructive'
                                        : undefined
                                }
                                aria-labelledby={labelId(index, item.hint)}
                                aria-describedby={
                                    item.hint === undefined ? undefined : hintId(index)
                                }
                                onSelect={() => item.handler()}
                            >
                                <span id={labelId(index, item.hint)}>{item.label}</span>
                                {item.hint !== undefined && (
                                    <span id={hintId(index)} className={hintClass(item.disabled)}>
                                        {item.hint}
                                    </span>
                                )}
                            </MenuItem>
                        );
                    case 'link': {
                        const live = item.disabled !== true && menuHref(item.href) !== null;
                        const target = live ? item.target : undefined;
                        // A record's address: only an in-app path is routed, by `onNavigate` or
                        // the link door; a row that cannot be followed draws no destination.
                        const link = live
                            ? linkDoor(item.href, {
                                  onNavigate,
                                  pathOnly: true,
                                  target,
                                  download: item.download,
                                  addressOnly: true,
                              })
                            : null;
                        const Row = link?.as ?? 'a';
                        return (
                            <MenuItem
                                key={key}
                                asChild
                                data-testid={item.testid}
                                disabled={!live}
                                className={
                                    item.danger === true && live ? 'text-destructive' : undefined
                                }
                                aria-labelledby={labelId(index, item.hint)}
                                aria-describedby={
                                    item.hint === undefined ? undefined : hintId(index)
                                }
                            >
                                <Row
                                    {...link?.props}
                                    target={target}
                                    rel={
                                        target?.toLowerCase() === '_blank' ? 'noopener' : undefined
                                    }
                                    download={live ? item.download : undefined}
                                    onClick={link ? linkPress(link) : undefined}
                                >
                                    <span id={labelId(index, item.hint)}>{item.label}</span>
                                    {item.hint !== undefined && (
                                        <span id={hintId(index)} className={hintClass(!live)}>
                                            {item.hint}
                                        </span>
                                    )}
                                </Row>
                            </MenuItem>
                        );
                    }
                    case 'separator':
                        return <MenuSeparator key={key} />;
                    case 'heading':
                        return (
                            <MenuGroup key={key}>
                                <MenuLabel className={menuLabelClass}>{item.label}</MenuLabel>
                                <DropdownItems
                                    items={item.items}
                                    onNavigate={onNavigate}
                                    close={close}
                                />
                            </MenuGroup>
                        );
                    case 'radio':
                        return (
                            <MenuRadioGroup
                                key={key}
                                value={item.value}
                                onValueChange={(value) => item.onSelect(String(value))}
                            >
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
                    case 'check':
                        return (
                            <MenuCheckboxItem
                                key={key}
                                value={item.checked}
                                data-testid={item.testid}
                                disabled={item.disabled}
                                onSelect={(event: Event) => {
                                    if (item.closeOnSelect !== true) event.preventDefault();
                                }}
                                onValueChange={(next) => item.onChange(next === true)}
                            >
                                {item.label}
                            </MenuCheckboxItem>
                        );
                    case 'sub':
                        return (
                            <MenuSub key={key}>
                                <MenuSubTrigger disabled={item.disabled}>
                                    {item.label}
                                </MenuSubTrigger>
                                <MenuSubContent>
                                    <DropdownItems
                                        items={item.items}
                                        onNavigate={onNavigate}
                                        close={close}
                                    />
                                </MenuSubContent>
                            </MenuSub>
                        );
                    default:
                        return <Fragment key={key}>{unreachable(item)}</Fragment>;
                }
            })}
        </>
    );
}

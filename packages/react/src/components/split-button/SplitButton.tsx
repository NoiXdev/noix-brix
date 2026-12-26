import {
    useId,
    useLayoutEffect,
    useState,
    type ComponentPropsWithRef,
    type ReactNode,
} from 'react';
import { SPLIT_BUTTON_LABELS } from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { nodeOr } from '../../lib/slotContent';
import { Button, buttonVariants } from '../button';
import { reasonButtonClass, reasonOf } from '../button/busy';
import { ChevronDownIcon } from '../icon';
import { MenuContent, MenuItem, MenuRoot, MenuTrigger, menuItemHintClass } from '../menu';
import type { SplitButtonItem } from './splitButtonItem';

export type SplitButtonProps = Omit<ComponentPropsWithRef<'div'>, 'children' | 'onSelect'> & {
    /** What the main part of the button runs: a `value` and a `label`. */
    primary: SplitButtonItem;
    /**
     * The alternatives the arrow's menu offers, each a `value` and a `label`, optionally with a
     * hint or `danger`. With none it is one plain button.
     */
    items: SplitButtonItem[];
    /** Greys both parts out; nothing can be chosen. */
    disabled?: boolean;
    /**
     * A request the main part started is running: the main part is busy and ignores presses,
     * and the arrow fades and opens nothing.
     */
    loading?: boolean;
    /**
     * Disables both parts and says why: focusable, presses refused, faded at half strength, the
     * reason a description. Wins over `disabled` and `loading`.
     */
    disabledReason?: string;
    /** Prefix of the test ids: `{testid}`, `{testid}-menu`, `{testid}-item-{value}`. */
    testid: string;
    /** Accessible name of the arrow, which has no text of its own. Defaults to the contract's `moreActions`. */
    menuLabel?: string;
    /** The glyph on the arrow. Defaults to the package's own chevron. */
    triggerIcon?: ReactNode;
    /** Called with the value of what was chosen: the primary's when the main part is pressed. */
    onSelect?: (value: string) => void;
};

/**
 * A filled primary pill with an arrow joined to it: the main part runs `primary`, the arrow
 * opens a menu of the alternatives. With no `items` it is one plain button.
 *
 * It only reports what was chosen (`onSelect` with the entry's value); what each value does is
 * the caller's business.
 *
 * **This is the menu composition the package's other menus copy**: the menu family's `MenuRoot`
 * around a `MenuTrigger` (`asChild`, so the trigger is the arrow's own `<button>`) and the
 * `../menu` family's `MenuContent` and `MenuItem`. Those carry the portal (to `document.body`,
 * the only place the playground's contrast walk can see it), the alignment, the offset, the look
 * and the `data-slot` names; this file only decides what the rows say.
 *
 * KEYBOARD, which `SplitButton.test.tsx` drives rather than assumes. The arrow is a tab stop;
 * ArrowDown, Enter or Space opens the menu with focus on the first item; ArrowDown and ArrowUp
 * move between items and **stop at the ends** (the listbox shape in CLAUDE.md's "Keyboard
 * ends", not the radio-group one); Enter or Space chooses; Escape closes and returns focus to
 * the arrow. No item is a tab stop and Tab is held inside the open menu, so the arrows are the
 * only way between rows.
 *
 * THE ARROW OPENS ON THE POINTER GOING DOWN, not on the click that follows it: that is how the
 * menu engine this package is built on opens a menu (ADR 0023), and the Vue family's arrow
 * opens on the click. A bare click opens nothing; a press does. The keys above are the same.
 *
 * DISABLED AND EMPTY. `disabled` disables both parts at once (the arrow's button and the menu
 * engine's trigger both hear it, because a pointer event still reaches a disabled button in a
 * test document): the main part emits nothing and the arrow opens nothing, by the pointer or by
 * a key. A menu that is open when `disabled` turns on closes at once and the change itself
 * emits nothing, because the engine would leave the panel drawn and its rows live. Focus is then
 * handed back to the arrow, which is disabled by then, so it ends up where a disabled control
 * leaves it (probed: the document body, with the arrow focused before the menu opened). An item
 * carries no `disabled` of its own. With no `items` there is no arrow and no menu, only the main
 * part, which still emits the primary value; nothing throws.
 *
 * LOADING. `loading` busies the main part as `Button`'s own `loading` does: `aria-busy`, a
 * leading spinner, presses ignored, focus and full strength kept, so it calls nothing. The arrow
 * is `aria-disabled` and drawn at `opacity-50` while busy, and its menu does not open, from a
 * press or from Enter, Space or ArrowDown: it would offer the same request again. It stays a tab
 * stop. A menu that is open when `loading` turns on closes at once, as for `disabled`.
 *
 * DISABLED WITH A REASON. `disabledReason` disables both parts and says why, and wins over
 * `disabled` and `loading` beside it. The main part is `Button` with the same reason: focusable,
 * presses refused, faded at half strength, described by the reason, which its tooltip shows. The
 * arrow is the same at rest: `aria-disabled`, `data-disabled-reason`, still a tab stop, the
 * default variant at half strength (never `opacity-50`, so its ring stays whole), and described by
 * a hidden copy of the reason after it (`hidden`, `data-slot="split-button-reason"`); its menu does
 * not open, from a press or from Enter, Space or ArrowDown, and a menu that is open when the reason
 * arrives closes. The arrow draws no tooltip of its own: the main part's shows the reason.
 *
 * THE JOIN. Both parts draw `Button`'s look: the main part is a `Button` and the arrow a plain
 * `<button>` in `buttonVariants()` (see ATTRIBUTES). The main part drops its right corners and the
 * arrow its left ones, and the arrow carries a light divider on its left edge. That look clips its
 * background to the padding box (`bg-clip-padding`, so a transparent border shows the page),
 * which would leave that divider painted over the page and not over the fill, and would
 * inset the fill by the border's 1px on every side; both parts take `bg-clip-border`, so the
 * fills meet and are the same height. The focused part is lifted (`relative
 * focus-visible:z-10`) so its ring is not painted under its neighbour. The ring is `Button`'s
 * own recipe, not restated.
 *
 * The divider is `primary-foreground/35` over `--primary`, a halved edge, and it is
 * decoration: **1.74-2.63** against the fill across the six theme/mode pairs, under the 3:1 an
 * edge something depends on needs (graphite 2.63 / 1.80, noix 1.98 / 1.74, kingfisher 2.54 /
 * 1.93, light then dark). Nothing depends on it: each part is named by its own text or label,
 * and each draws its own focus ring. A full-strength line would measure 5.79-9.65 and read as
 * a hard rule down the middle of a pill.
 *
 * COLOUR. The fill and ink are `Button`'s `default` variant, so nothing here names a ramp
 * rung. The panel is `--popover` (see `menu/menuClasses.ts`).
 *
 * ATTRIBUTES. `id`, `className`, `aria-*` and `data-*` land on the root element, which is
 * always `data-slot="split-button"`. The main part is a `Button` (`data-slot="button"`). The
 * arrow is a plain `<button>` dressed in `buttonVariants()` and named `split-button-trigger`,
 * because a `Button` draws its slot name after whatever it is given and so could not carry
 * the name the Vue arrow does; the look is the same string the `Button` writes. The arrow's
 * accessible name is `menuLabel`,
 * falling back to the contract's `moreActions`, and its glyph is `triggerIcon`; an empty one
 * (`null`, `false`, an empty string) falls back to the chevron.
 */
export function SplitButton({
    primary,
    items,
    disabled = false,
    loading = false,
    disabledReason,
    testid,
    menuLabel,
    triggerIcon,
    onSelect,
    className,
    ...rest
}: SplitButtonProps) {
    const labels = useFamilyLabels(SPLIT_BUTTON_LABELS);
    const hasItems = items.length > 0;
    /** The reason both parts are disabled, or `null`; it wins over `disabled` and `loading`. */
    const reason = reasonOf(disabledReason);
    // The id of the arrow's reason element, which that element's own component takes while a reason
    // is there, so a split button without one takes no id and every other id stays what it was.
    const [reasonId, setReasonId] = useState<string | null>(null);

    // The menu engine does not close a panel that is already open when its trigger is disabled,
    // so the family holds the open state and shuts the menu when `disabled` turns on.
    const [menuOpen, setMenuOpen] = useState(false);
    if ((disabled || loading || reason !== null) && menuOpen) setMenuOpen(false);
    // While busy the menu engine is still asked to open (a press, Enter, Space, ArrowDown); the
    // family refuses, so the arrow stays focusable and its menu stays shut.
    const onMenuOpenChange = (open: boolean) => {
        if (open && (loading || reason !== null)) return;
        setMenuOpen(open);
    };

    return (
        <div {...rest} data-slot="split-button" className={cn('inline-flex', className)}>
            <Button
                type="button"
                data-testid={testid}
                disabled={disabled}
                loading={loading}
                disabledReason={reason ?? undefined}
                className={cn(
                    'relative bg-clip-border px-3 text-xs font-semibold focus-visible:z-10',
                    hasItems && 'rounded-r-none',
                )}
                onClick={() => onSelect?.(primary.value)}
            >
                {primary.label}
            </Button>
            {hasItems && (
                <MenuRoot open={menuOpen} onOpenChange={onMenuOpenChange}>
                    <MenuTrigger asChild disabled={disabled && reason === null}>
                        <button
                            type="button"
                            data-slot="split-button-trigger"
                            data-testid={`${testid}-menu`}
                            disabled={disabled && reason === null}
                            aria-label={menuLabel ?? labels.moreActions}
                            aria-disabled={loading || reason !== null ? true : undefined}
                            data-disabled-reason={reason !== null ? '' : undefined}
                            aria-describedby={reason !== null ? (reasonId ?? undefined) : undefined}
                            className={cn(
                                buttonVariants(),
                                'border-l-primary-foreground/35 relative rounded-l-none bg-clip-border px-2 focus-visible:z-10',
                                reason !== null
                                    ? reasonButtonClass('default')
                                    : loading && 'opacity-50',
                            )}
                        >
                            {nodeOr(triggerIcon, <ChevronDownIcon className="size-3.5" />)}
                        </button>
                    </MenuTrigger>
                    <MenuContent>
                        {items.map((item) => (
                            <MenuItem
                                key={item.value}
                                data-testid={`${testid}-item-${item.value}`}
                                tone={item.danger === true ? 'destructive' : undefined}
                                onSelect={() => onSelect?.(item.value)}
                            >
                                <span>{item.label}</span>
                                {item.hint && (
                                    <span className={menuItemHintClass}>{item.hint}</span>
                                )}
                            </MenuItem>
                        ))}
                    </MenuContent>
                </MenuRoot>
            )}
            {hasItems && reason !== null && <ReasonNote reason={reason} onId={setReasonId} />}
        </div>
    );
}

/**
 * The arrow's reason: a hidden element after the group, which the arrow names. `hidden`, never
 * `sr-only`, so that a screen reader in browse mode does not read it as page text as well.
 */
function ReasonNote({ reason, onId }: { reason: string; onId: (id: string | null) => void }) {
    const id = useId();
    useLayoutEffect(() => {
        onId(id);
        return () => onId(null);
    }, [id, onId]);
    return (
        <span id={id} hidden data-slot="split-button-reason">
            {reason}
        </span>
    );
}

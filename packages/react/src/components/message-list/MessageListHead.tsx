import { useContext, useRef } from 'react';
import type { ComponentProps, MouseEvent, ReactNode } from 'react';
import {
    MESSAGE_LIST_LABELS,
    labelParts,
    messageSelectionBar,
    withPageSelected,
    type MessageListItem,
    type SelectionKey,
} from '@noix-dev/brix-core';
import { useUiLanguage } from '../../language';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useControllableState } from '../../lib/useControllableState';
import { Button } from '../button';
import { Checkbox } from '../checkbox';
import { XIcon } from '../icon';
import { MessageListFocus } from './context';
import {
    MESSAGE_LIST_COUNT,
    MESSAGE_LIST_COUNT_NUMBER,
    MESSAGE_LIST_HEAD,
    MESSAGE_LIST_HEAD_ACTIONS,
    MESSAGE_LIST_HEAD_LEAD,
    MESSAGE_LIST_NOTE,
    MESSAGE_LIST_SELECTION,
} from './messageListClasses';

/** The bulk actions: a node, or a function given the checked keys and whether the list is narrow. */
export type MessageListSelectionActions =
    ReactNode | ((scope: { selected: SelectionKey[]; narrow: boolean }) => ReactNode);

export type MessageListHeadProps = Omit<ComponentProps<'div'>, 'children'> & {
    /** The loaded messages, as the list has them. */
    messages: MessageListItem[];
    /** The checked keys, in the order they were checked; keys not loaded are kept. */
    selected?: SelectionKey[];
    /** The checked keys the head starts with while it keeps its own. */
    defaultSelected?: SelectionKey[];
    /** Every change of the checked keys. */
    onSelectedChange?: (keys: SelectionKey[]) => void;
    /** Whether more messages exist than are loaded. */
    hasMore?: boolean;
    /** The folder's size, when the caller knows it. */
    total?: number;
    /** The first load or a reload: the box is disabled. */
    loading?: boolean;
    /** Whether the list is narrow (under 400px of its own width); handed to `selectionActions`. */
    narrow?: boolean;
    /**
     * BCP 47 tag for the count. Left out: the provided language, else the page's `<html lang>`,
     * else the runtime's.
     */
    locale?: string;
    /** The caller's head: a filter, a count, a sort. Hidden while rows are checked. */
    head?: ReactNode;
    /** The caller's bulk actions, drawn in the selection bar. */
    selectionActions?: MessageListSelectionActions;
    /** The note under the bar, drawn while every loaded row is checked and more exist. */
    selectionNote?: ReactNode;
};

const EMPTY: SelectionKey[] = [];

/**
 * The message list's head: a box that checks every loaded row, then the caller's head (a filter,
 * a count, a sort), which a selection bar replaces in place while one row or more is checked: the
 * count ("3 selected"), the caller's actions and a button that clears the selection. The box
 * stays where it is through the swap, so a press on it keeps its focus. Under the bar the caller's
 * note is drawn only while every loaded row is checked and more exist than are loaded.
 *
 * `MessageList` draws it itself. With the list's `externalHead` the caller draws it where it
 * wants (the list–detail frame's `listHead`), with the same `messages`, `selected` and end props
 * as the list. A press on the box checks every loaded row, or with every one checked, none; it
 * never reaches a row that is not loaded. While `loading`, or with no rows, the box is disabled.
 * Clearing from the button moves focus to the list's listbox when the head is inside a
 * `MessageList`, else to the box, so it never falls to the page. `className` and every other
 * prop land on the root.
 */
export function MessageListHead({
    messages,
    selected: selectedProp,
    defaultSelected,
    onSelectedChange,
    hasMore = false,
    total,
    loading = false,
    narrow = false,
    locale,
    head,
    selectionActions,
    selectionNote,
    className,
    ...rest
}: MessageListHeadProps) {
    const labels = useFamilyLabels(MESSAGE_LIST_LABELS);
    const provided = useUiLanguage();
    const [selected, setSelected] = useControllableState<SelectionKey[]>({
        value: selectedProp,
        defaultValue: defaultSelected ?? EMPTY,
        onChange: onSelectedChange,
    });
    const focusList = useContext(MessageListFocus);
    const lead = useRef<HTMLSpanElement>(null);

    const loaded = messages.map((message) => message.key);
    const bar = messageSelectionBar(loaded, selected, { hasMore, total });
    const count = labelParts(
        labels.messageListSelected,
        'count',
        new Intl.NumberFormat(
            locale ||
                provided ||
                (typeof document !== 'undefined' ? document.documentElement.lang : '') ||
                undefined,
        ).format(bar.count),
    );
    const showNote =
        bar.note &&
        selectionNote !== undefined &&
        selectionNote !== null &&
        selectionNote !== false;

    function clear(event: MouseEvent<HTMLButtonElement>): void {
        const held = event.currentTarget.contains(document.activeElement);
        setSelected([]);
        if (!held) return;
        if (focusList) {
            focusList();
            return;
        }
        lead.current?.querySelector<HTMLElement>('[data-slot="checkbox"]')?.focus();
    }

    return (
        <div
            {...rest}
            data-slot="message-list-head"
            data-state={bar.open ? 'selection' : 'head'}
            className={cn(MESSAGE_LIST_HEAD, className)}
        >
            <span ref={lead} className={MESSAGE_LIST_HEAD_LEAD}>
                <Checkbox
                    value={bar.head.checked}
                    disabled={bar.head.disabled || loading}
                    aria-label={labels.messageListSelectAll}
                    onValueChange={(on) => setSelected(withPageSelected(selected, loaded, on))}
                />
            </span>
            {bar.open ? (
                <div data-slot="message-list-selection" className={MESSAGE_LIST_SELECTION}>
                    <span className={MESSAGE_LIST_COUNT}>
                        {count.before}
                        <span className={MESSAGE_LIST_COUNT_NUMBER}>{count.value}</span>
                        {count.after}
                    </span>
                    <span className={MESSAGE_LIST_HEAD_ACTIONS}>
                        {typeof selectionActions === 'function'
                            ? selectionActions({ selected, narrow })
                            : selectionActions}
                        <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={labels.messageListClearSelection}
                            onClick={clear}
                        >
                            <XIcon />
                        </Button>
                    </span>
                    {showNote ? <div className={MESSAGE_LIST_NOTE}>{selectionNote}</div> : null}
                </div>
            ) : (
                head
            )}
        </div>
    );
}

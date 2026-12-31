import {
    RECIPIENT_FIELD_LABELS,
    dragCopyOf,
    formatLabel,
    recipientDropIndex,
    recipientKey,
    recipientLabel,
    stepRecipientField,
    type DragState,
} from '@noix-dev/brix-core';
import { useId, useLayoutEffect, useRef, useState } from 'react';
import type { ComponentPropsWithRef, ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import { usePointerDrag } from '../../lib/usePointerDrag';
import { RECIPIENT_COPY, RECIPIENT_GROUP_DRAGGING, RECIPIENT_SR } from './recipientFieldClasses';
import {
    RecipientFieldGroupContextValue,
    type RecipientFieldGroupContext,
    type RecipientFieldGroupEntry,
} from './recipientFieldGroupContext';

export type RecipientFieldGroupProps = ComponentPropsWithRef<'div'> & {
    /** The fields, laid out in elements of your own. */
    children?: ReactNode;
};

/** An item id for the engine: a field and a key, since one address may sit in two fields. */
const SEP = '\u0000';
const itemId = (field: string, key: string) => `${field}${SEP}${key}`;
function parse(id: string): { field: string; key: string } {
    const at = id.indexOf(SEP);
    return { field: id.slice(0, at), key: id.slice(at + 1) };
}

/**
 * Joins recipient fields (To, Cc and Bcc), so that a recipient moves from one to another by a
 * pointer and by the keys. A `RecipientField` inside it joins it; give each one a `listLabel`,
 * which names it when a move is said ("Jonas Brecht moved to Cc"). The group has no value: each
 * field keeps calling its own `onValueChange`, and a move is an addition to the field it goes to,
 * then a removal from the field it left, each through that field's `commit`. A refused addition
 * leaves both as they were; a refused removal leaves the recipient in both.
 *
 * A chip dragged by a pointer stays where it was as a dashed outline, a copy with a 2px
 * `--primary` edge follows the pointer, the field it would land in takes a `--primary` edge, and
 * a 2px bar marks the place among its chips. Released over no field, or over the field it came
 * from, it goes back; over a field that is disabled, read only or full it lands nowhere; over a
 * field that already holds the address, that field keeps its own and marks it, and nothing moves.
 *
 * An address typed, pasted or picked in one field while another field of the group holds it is not
 * added, and the status line names that other field ("Jonas Brecht is already in To."). A typed
 * text stays in the input; a pasted part is dropped and not counted as refused. A value the caller
 * gives is drawn as given.
 *
 * On a chip's remove button, Alt+ArrowUp and Alt+ArrowDown move the recipient to the end of the
 * previous or next field that takes it, in document order; the move is said by the field it went
 * to and focus follows the chip. At the first and the last such field nothing happens.
 */
export function RecipientFieldGroup({
    className,
    children,
    ref,
    ...rest
}: RecipientFieldGroupProps) {
    const labels = useFamilyLabels(RECIPIENT_FIELD_LABELS);
    const uid = useId();
    const root = useRef<HTMLDivElement | null>(null);
    const entries = useRef<readonly RecipientFieldGroupEntry[]>([]);
    const labelsRef = useRef(labels);
    useLayoutEffect(() => {
        labelsRef.current = labels;
    });

    /** The fields in document order, read each time, never in the order they joined. */
    const ordered = (): RecipientFieldGroupEntry[] =>
        entries.current.slice().sort((a, b) => {
            const one = a.box();
            const two = b.box();
            if (one === null || two === null || one === two) return 0;
            return one.compareDocumentPosition(two) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
        });
    const entryOf = (field: string) => entries.current.find((entry) => entry.id === field);
    /** Whether a field of the group is busy: its commit, or a removal after a move, waits. */
    const settling = () => entries.current.some((entry) => entry.busy());

    /**
     * Moves the recipient at `index` of `from` into `to`, at `at` or the end: the addition first,
     * then, once it is reported, the removal. Answers whether a move was asked for.
     */
    const move = (
        from: RecipientFieldGroupEntry,
        index: number,
        to: RecipientFieldGroupEntry,
        at: number | undefined,
        follow: boolean,
    ): boolean => {
        const recipient = from.value()[index];
        // One move at a time: while a field waits for its commit, a second move of the same chip
        // could land it in two fields.
        if (recipient === undefined || settling() || !from.gives() || !to.takes()) return false;
        const key = recipientKey(recipient);
        const said = formatLabel(labelsRef.current.recipientFieldMoved, {
            name: recipientLabel(recipient),
            field: to.label(),
        });
        // Focus follows only from where the move left it, as a removal's does: the remove button, or
        // nowhere, once the target's commit has waited.
        const was = document.activeElement;
        const result = to.take(recipient, at, said, () => {
            const active = document.activeElement;
            const keep = follow && (active === was || active === null || active === document.body);
            const now = from.value().findIndex((each) => recipientKey(each) === key);
            if (now >= 0) from.give(now);
            if (keep) to.focusChip(key);
        });
        return result !== false;
    };

    /** The chip a pointer drags, where it came from. */
    const [dragged, setDragged] = useState<{ field: string; key: string } | null>(null);
    /** Where the drop bar is drawn: a field and the index among its chips it lands before. */
    const [bar, setBar] = useState<{ field: string; index: number } | null>(null);
    const barRef = useRef(bar);

    const placeBar = (next: { field: string; index: number } | null) => {
        barRef.current = next;
        setBar(next);
    };

    /** The place among the target's chips under the pointer. */
    const barFor = (state: DragState): { field: string; index: number } | null => {
        const target = state.target;
        const entry = target === null ? undefined : entryOf(target.container);
        if (target === null || entry === undefined || state.point === null) return null;
        const box = entry.box();
        const dir = box !== null && getComputedStyle(box).direction === 'rtl' ? 'rtl' : 'ltr';
        const rects = entry.chips().map((chip) => chip.getBoundingClientRect());
        return { field: entry.id, index: recipientDropIndex(state.point, rects, dir) };
    };

    const drag = usePointerDrag(root, {
        axis: 'both',
        // Over no field, a release goes back: only a pointer over a box, or within a few pixels
        // of one, reaches it.
        reach: 8,
        containers: () =>
            ordered().flatMap((entry) => {
                const box = entry.box();
                if (box === null) return [];
                const chips = entry.chips();
                const items = entry.value().flatMap((recipient, index) => {
                    const element = chips[index];
                    return element === undefined
                        ? []
                        : [{ id: itemId(entry.id, recipientKey(recipient)), element }];
                });
                return [{ id: entry.id, element: box, items, flow: 'horizontal' as const }];
            }),
        // The field it came from and a field that takes nothing are no target.
        constrain: (target, _id, from) => {
            if (target.container === from.container) return null;
            return entryOf(target.container)?.takes() ? target : null;
        },
        onChange: (state, previous) => {
            // The drop and the cancel clear the bar: the drop reads it after this change.
            if (state.phase !== 'dragging' || state.id === null) return;
            if (previous.phase !== 'dragging') setDragged(parse(state.id));
            placeBar(barFor(state));
        },
        onDrop: ({ id, to }) => {
            const { field, key } = parse(id);
            const now = barRef.current;
            const at = now?.field === to.container ? now.index : undefined;
            setDragged(null);
            placeBar(null);
            const from = entryOf(field);
            const target = entryOf(to.container);
            if (from === undefined || target === undefined) return;
            const index = from.value().findIndex((each) => recipientKey(each) === key);
            if (index >= 0) move(from, index, target, at, false);
        },
        onCancel: () => {
            setDragged(null);
            placeBar(null);
        },
    });

    const pointerDragging = dragged !== null && drag.state.phase === 'dragging';

    // The copy under the pointer, placed against the group's root: the chip at the press, moved.
    const copy = useRef<HTMLSpanElement | null>(null);
    const dragState = drag.state;
    useLayoutEffect(() => {
        const { origin, translate } = dragState;
        const element = copy.current;
        const anchor = root.current;
        if (element === null || anchor === null || origin === null) return;
        // `absolute` places from the padding box, inside the root's own border.
        const box = anchor.getBoundingClientRect();
        element.style.left = `${origin.left - box.left - anchor.clientLeft + translate.x}px`;
        element.style.top = `${origin.top - box.top - anchor.clientTop + translate.y}px`;
    }, [dragState, pointerDragging]);
    // The copy's content: a picture of the dragged chip (core's `dragCopyOf`), built once.
    useLayoutEffect(() => {
        const host = copy.current;
        const entry = dragged === null ? undefined : entryOf(dragged.field);
        if (host === null || dragged === null || entry === undefined) return;
        const index = entry.value().findIndex((each) => recipientKey(each) === dragged.key);
        const source = entry.chips()[index]?.querySelector('[data-slot="recipient-field-chip"]');
        if (source != null) host.replaceChildren(dragCopyOf(source));
        // Only when a new drag starts: the copy is a picture taken at the press.
    }, [dragged, pointerDragging]);

    // One function for the group's whole life, so that a field joins once, not on every render
    // of the group (a pointer drag renders it on every move).
    const [register] = useState(() => (entry: RecipientFieldGroupEntry) => {
        entries.current = [...entries.current, entry];
        return () => {
            entries.current = entries.current.filter((each) => each !== entry);
        };
    });
    const context: RecipientFieldGroupContext = {
        register,
        press(event, field, key) {
            // A press on a chip's button is the button's.
            if ((event.target as Element | null)?.closest('button') != null) return;
            if (settling() || !entryOf(field)?.gives()) return;
            drag.press(event, itemId(field, key));
        },
        moveBy(field, index, direction) {
            const fields = ordered();
            const from = fields.findIndex((entry) => entry.id === field);
            if (from < 0 || !fields[from]!.gives()) return false;
            const to = stepRecipientField(fields.length, from, direction, (at) =>
                fields[at]!.takes(),
            );
            if (to < 0) return false;
            return move(fields[from]!, index, fields[to]!, undefined, true);
        },
        ghostIn: (field, key) => pointerDragging && dragged?.field === field && dragged.key === key,
        targeted: (field) => pointerDragging && bar?.field === field,
        barIn: (field) => (pointerDragging && bar?.field === field ? bar.index : null),
        heldElsewhere: (field) =>
            entries.current
                .filter((entry) => entry.id !== field)
                .flatMap((entry) => entry.value().map((recipient) => recipient.address)),
        holderOf(field, recipient) {
            const key = recipientKey(recipient);
            for (const entry of ordered()) {
                if (entry.id === field) continue;
                const held = entry.value().find((each) => recipientKey(each) === key);
                if (held !== undefined) return { recipient: held, label: entry.label() };
            }
            return undefined;
        },
        instructionsId: `${uid}-instructions`,
    };

    return (
        <div
            {...rest}
            ref={(node) => {
                root.current = node;
                if (typeof ref === 'function') ref(node);
                else if (ref) ref.current = node;
            }}
            data-slot="recipient-field-group"
            className={cn(pointerDragging ? RECIPIENT_GROUP_DRAGGING : undefined, className)}
        >
            <RecipientFieldGroupContextValue value={context}>
                {children}
            </RecipientFieldGroupContextValue>
            <span id={`${uid}-instructions`} className={RECIPIENT_SR}>
                {labels.recipientFieldMoveHint}
            </span>
            {/* Last, so that it paints over the fields it is dragged across. */}
            {pointerDragging ? (
                <span
                    ref={copy}
                    data-slot="recipient-field-copy"
                    aria-hidden="true"
                    inert
                    className={RECIPIENT_COPY}
                />
            ) : null}
        </div>
    );
}

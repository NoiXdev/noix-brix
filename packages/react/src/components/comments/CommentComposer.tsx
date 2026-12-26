import { COMMENTS_LABELS, formatLabel } from '@noix-dev/brix-core';
import { type ComponentProps, type ReactNode, useEffect, useRef } from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { hasContent } from '../../lib/slotContent';
import { useControllableState } from '../../lib/useControllableState';
import { Button } from '../button';
import { RichEditor } from '../rich-editor';
import { SegmentedChoice } from '../segmented-choice';
import { TextLimitCounter, textLength } from '../textarea';
import { isBlankBody } from './commentBody';
import {
    levelByKey,
    levelOptions,
    levelTone,
    narrowestLevel,
    toneInk,
    type CommentLevel,
} from './commentLevels';

export type CommentComposerProps = Omit<
    ComponentProps<'div'>,
    'children' | 'defaultValue' | 'onSubmit'
> & {
    /**
     * The body as HTML: `''` while it is empty, as the editor reports it (and a caller clearing it
     * writes `''`). Give it and the caller owns it; leave it out and the composer keeps its own. A
     * parent that stops giving it leaves the draft as it is. A composer that keeps its own draft is
     * cleared by remounting it with a `key`.
     */
    value?: string;
    /** The body as HTML, on every edit of the editor's own. */
    onValueChange?: (html: string) => void;
    /** The starting body while the composer keeps its own. */
    defaultValue?: string;
    /** The levels a comment can be posted at; a choice is drawn when there are two or more. */
    levels?: readonly CommentLevel[];
    /**
     * The chosen level's key. Give it and the caller owns it; without it, or `defaultLevel`, the
     * composer names the narrowest.
     */
    level?: string;
    /** The level the writer chose, by key. */
    onLevelChange?: (key: string) => void;
    /** The level the composer starts on while it keeps its own. */
    defaultLevel?: string;
    /**
     * The level of the comment being answered. `undefined` is a new comment, so nothing
     * constrains the choice; a key that is not in `levels` is an unknown parent, and then only
     * the narrowest level stays enabled.
     */
    parentLevel?: string;
    /** The consumer's own in-flight flag. Falling true to false releases the re-entry latch. */
    busy?: boolean;
    /**
     * Disables the level choice and the send button, and makes the editor read-only: the text can
     * be selected and copied, not changed, and its toolbar is disabled.
     */
    disabled?: boolean;
    /** Characters of the HTML string, as the server measures it. With it, a counter is drawn. */
    limit?: number;
    /** The send button's text; the contract's `commentsSend` when not given. */
    sendLabel?: string;
    /** The send button's text while `busy`; the contract's `commentsSending` when not given. */
    sendingLabel?: string;
    /** The level choice's accessible name; the contract's `commentsLevelName` when not given. */
    levelName?: string;
    /** The writing area's accessible name; the contract's `commentsBody` when not given. */
    bodyLabel?: string;
    /**
     * The writer pressed send, or Ctrl+Enter or Cmd+Enter in the editor: the body and the level
     * that applies. Sent once until the body changes or `busy` falls back to false, and never
     * while `busy` is true.
     */
    onSubmit?: (payload: { body: string; level: string | undefined }) => void;
    /** A strip above the editor, inside the box. */
    header?: ReactNode;
    /** Beside the level choice in the footer, before the send button. */
    hint?: ReactNode;
};

/**
 * The box a comment is written in: the editor, a footer carrying who will be able to read it, and
 * the one button that posts it.
 *
 * **It ships behind its own door, `@noix-dev/brix-react/comment-composer`, and the message and the
 * thread do not.** It renders `RichEditor`, which carries three tiptap packages as optional peers,
 * and the root barrel must not reach that family (ADR 0014). So this is a gate, not a preference.
 * The alternative — taking the editor through a node prop — was weighed and rejected in the Vue
 * family: the approved record draws ONE box with the footer inside it, `RichEditor` already draws
 * that box including the focus ring with the offset the control-state recipe wants, and an editor
 * handed in either draws a second box inside this one or pushes the footer out of it. The
 * precedent is exact: `ImageUpload` is behind a door because it statically imports the crop
 * dialog, while `FileUpload`, its library-free sibling, stays in the barrel.
 *
 * **The re-entry guard latches here and releases on evidence.** `onSubmit` is called once; a
 * second press does nothing until either the body changes — any edit, and a successful post
 * clears the draft — or `busy` falls from true to false, which is a failure the consumer
 * reported. A guard that waited only on `busy` would be the original defect again, because the
 * implementation that has that defect never passed one. A guard that never released would be
 * worse. So both. The latch is a ref rather than state, so a second press that arrives before a
 * render is refused as well. While `busy` is true nothing is sent at all, whatever the latch says:
 * an edit made meanwhile may open the latch, but the send is refused until the flag falls, and a
 * refused press latches nothing.
 *
 * **It neither clears nor refocuses anything after a send**, as the Vue family does not (probed):
 * the draft stays in the editor until the consumer clears it, which it does by setting `value` to
 * `''` — the editor then re-seeds without reporting the empty document back — and the focus stays
 * where the press left it. A composer that keeps its own draft (`defaultValue`) is cleared by
 * remounting it with a `key`. After a failure the draft is simply still there.
 *
 * **Ctrl+Enter or Cmd+Enter in the editor sends**, through `onSend`, the Send button's own
 * guard: the latch, `busy`, `disabled` and a blank body refuse it exactly as they refuse a press.
 *
 * **Four behaviours belong to this family, not to the consumer's vocabulary.** No silent
 * escalation: an answer cannot reach further than the comment it answers, and a parent level this
 * list no longer declares means the ceiling is UNKNOWN, which keeps only the narrowest level —
 * never "no ceiling". The warning comes from a level's `external` flag and never from its name.
 * The default is the narrowest level. One level list serves both writing and filtering.
 *
 * **It owns no submission.** No request, no optimistic row, no error state: `onSubmit` is an
 * instruction and `busy` is the consumer's answer (ADR 0017).
 *
 * Attributes and `className` land on the box.
 */
export function CommentComposer({
    value,
    onValueChange,
    defaultValue,
    levels,
    level,
    onLevelChange,
    defaultLevel,
    parentLevel,
    busy,
    disabled,
    limit,
    sendLabel,
    sendingLabel,
    levelName,
    bodyLabel,
    onSubmit,
    header,
    hint,
    className,
    ...rest
}: CommentComposerProps) {
    const labels = useFamilyLabels(COMMENTS_LABELS);
    const [body, setBody] = useControllableState<string>({
        value,
        defaultValue: defaultValue ?? '',
        onChange: onValueChange,
        keepOnRelease: true,
    });
    const [asked, setAsked] = useControllableState<string | undefined>({
        value: level,
        defaultValue: defaultLevel,
        // The switch only ever asks for a key; `undefined` is the state of "none named yet".
        onChange: (next) => {
            if (next !== undefined) onLevelChange?.(next);
        },
    });

    const list = levels ?? [];

    /**
     * The reach a reply may not exceed. `undefined` is a new comment; a **number** is the reach of
     * the comment being answered; `null` is a parent whose level this list no longer declares,
     * where the ceiling is unknown. `levelOptions` keeps only the narrowest level for `null`,
     * because unknown must not quietly mean unconstrained.
     */
    let ceiling: number | null | undefined;
    if (parentLevel !== undefined) {
        const parent = levelByKey(list, parentLevel);
        ceiling = parent === undefined ? null : parent.reach;
    }

    /**
     * The level that will actually be sent, which is not always the one the consumer named.
     *
     * **The ceiling constrains the PAYLOAD, not only the control.** Disabling the wider options is
     * an affordance; it stops a reader choosing one, and it does nothing about a `level` prop that
     * already names one. A consumer that keeps `level` across a reply to a narrower comment
     * arrives here with exactly that — and `SegmentedChoice` draws `aria-checked` from its value
     * whether or not the option is disabled, so without this the composer would draw the disabled
     * widest option as SELECTED, print "an answer cannot reach further than the comment it
     * answers" underneath it, and submit the wider level anyway.
     *
     * So a level that fails the ceiling is not the chosen level; the narrowest is. Where the
     * ceiling is unknown only the narrowest is available at all. Where a named level cannot be
     * resolved against `levels`, it cannot be shown to clear the ceiling either, so under a
     * ceiling the narrowest wins — with no ceiling the consumer's key passes through untouched.
     *
     * It does **not** call `onLevelChange` for a clamp. The prop is the consumer's and the family
     * does not rewrite it; it simply never acts on a value it cannot honour, which is the same rule
     * `CommentThread` follows for a filter whose control it cannot draw.
     */
    const narrowest = narrowestLevel(list)?.key;
    const wanted = asked ?? narrowest;
    let chosenKey: string | undefined;
    if (ceiling === undefined) {
        chosenKey = wanted;
    } else if (ceiling === null) {
        chosenKey = narrowest;
    } else {
        const named = levelByKey(list, wanted);
        chosenKey = named !== undefined && named.reach <= ceiling ? wanted : narrowest;
    }

    const chosenLevel = levelByKey(list, chosenKey);
    const options = levelOptions(list, ceiling);

    /** One option fewer than two is a control that cannot be used (Review Focus 2). */
    const showLevels = list.length > 1;

    /**
     * Whether the ceiling actually takes something away. The line explaining why is drawn only
     * then — on a new comment, or where the parent already sits at the widest level, it would be
     * noise, and a line a reader learns to skip is worse than no line.
     */
    const constrained = options.some((option) => option.disabled === true);

    const external = chosenLevel?.external === true;
    // `list` is non-empty whenever `chosenLevel` resolves, since that is where it was resolved
    // from, so there is no fallback list to supply here.
    const externalTone = chosenLevel === undefined ? undefined : levelTone(list, chosenLevel);

    const sendText = sendLabel ?? labels.commentsSend;
    const sendingText = sendingLabel ?? labels.commentsSending;

    /**
     * The re-entry latch. Set when `onSubmit` goes out, cleared only on evidence that the last one
     * was dealt with: an edit, or a `busy` flag falling back down.
     *
     * The body it was set on is kept beside it, and the body's effect releases it only for a body
     * that differs from that one. An effect can run late: a `value` that moved outside an event
     * (a parent writing an edit back from a timer) leaves its effect pending, a press then
     * latches, and the render the consumer's `setBusy(true)` starts runs the pending effect first.
     * That effect is about the body that was just sent, so it is no evidence of anything. Vue's
     * `watch` has no such window: it runs before any later event.
     */
    const latched = useRef(false);
    const latchedBody = useRef<string | null>(null);

    useEffect(() => {
        if (body !== latchedBody.current) {
            latched.current = false;
        }
    }, [body]);

    const busyBefore = useRef(busy);
    useEffect(() => {
        // Falling only. A flag going UP is the consumer acknowledging the submit, not finishing it.
        if (busyBefore.current === true && busy !== true) {
            latched.current = false;
        }
        busyBefore.current = busy;
    }, [busy]);

    function onSend(): void {
        if (busy === true || latched.current || disabled === true || isBlankBody(body)) {
            return;
        }

        latched.current = true;
        latchedBody.current = body;
        onSubmit?.({ body, level: chosenKey });
    }

    return (
        <div
            {...rest}
            data-slot="comment-composer"
            className={cn(
                // The box, once, with the footer inside it. The resting edge is
                // `--muted-foreground`, which is the rule for any active text field; the record
                // draws `--border` there and `docs/design/README.md` carries both figures and the
                // reason. `RichEditor` gives up its own identical box below.
                'border-muted-foreground focus-within:border-ring focus-within:ring-ring focus-within:ring-offset-background bg-background overflow-hidden rounded-lg border outline-none focus-within:ring-2 focus-within:ring-offset-2',
                className,
            )}
        >
            {hasContent(header) ? (
                <div
                    data-slot="comment-composer-header"
                    className="border-input bg-muted/40 border-b px-2.5 py-2"
                >
                    {header}
                </div>
            ) : null}

            {/* The editor drops its box and this one keeps it: `cn` is tailwind-merge, so
                `rounded-none border-0 focus-within:ring-0 focus-within:ring-offset-0` removes
                `rounded-lg`, `border`, `focus-within:ring-2` and `focus-within:ring-offset-2` from
                what it would otherwise draw. Measured in the suite against the MERGED class list,
                because a concatenated one would measure nothing. */}
            <RichEditor
                value={body}
                onValueChange={setBody}
                contentAttributes={{
                    role: 'textbox',
                    'aria-multiline': 'true',
                    'aria-label': bodyLabel ?? labels.commentsBody,
                }}
                readonly={disabled}
                onSubmit={onSend}
                className="rounded-none border-0 focus-within:ring-0 focus-within:ring-offset-0"
            />

            <div
                data-slot="comment-footer"
                className="border-input bg-muted/40 border-t px-2.5 py-2"
            >
                <div className="flex flex-wrap items-center gap-2.5">
                    {showLevels ? (
                        <SegmentedChoice
                            data-testid="comment-levels"
                            value={chosenKey ?? ''}
                            options={options}
                            groupLabel={levelName ?? labels.commentsLevelName}
                            disabled={disabled}
                            testidPrefix="comment-level"
                            onValueChange={setAsked}
                        />
                    ) : null}

                    {hint}

                    {/* The count and the send sit in ONE right-hand group, and the auto margin is
                        the group's. Two `ms-auto` in one flex row do not both push right: the first
                        takes the free space before the counter and the second takes what is left
                        before the button, so the pair ends up split by a measured 112px hole where
                        this row's declared gap is 10px. And the margin cannot simply move to the
                        counter, because the counter is not always there — `TextLimitCounter` draws
                        nothing when `limit` is null, which would leave the send button with no auto
                        margin at all and put it back beside the level switch. */}
                    <div className="ms-auto flex items-center gap-2.5">
                        <TextLimitCounter count={textLength(body)} limit={limit ?? null} />

                        <Button
                            data-testid="comment-send"
                            type="button"
                            size="sm"
                            disabled={disabled}
                            onClick={onSend}
                        >
                            {busy === true ? sendingText : sendText}
                        </Button>
                    </div>
                </div>

                {/* The record's `.leaves` row: the same 3px bar in the same ink the message draws
                    for that level, so the two surfaces read as one system. The warning follows the
                    `external` FLAG, never a name or a key. */}
                {external && externalTone !== undefined ? (
                    <p
                        data-slot="comment-external"
                        className={cn(
                            'mt-[9px] flex items-center gap-[7px] text-[12px]',
                            toneInk(externalTone),
                        )}
                    >
                        <span
                            data-slot="comment-external-mark"
                            aria-hidden="true"
                            className="w-[3px] self-stretch rounded-sm bg-current"
                        />
                        {formatLabel(labels.commentsExternalWarning, {
                            label: chosenLevel?.label ?? '',
                        })}
                    </p>
                ) : null}

                {constrained ? (
                    <p
                        data-slot="comment-no-escalation"
                        className="text-muted-foreground mt-[9px] text-[12px]"
                    >
                        {labels.commentsNoEscalation}
                    </p>
                ) : null}
            </div>
        </div>
    );
}

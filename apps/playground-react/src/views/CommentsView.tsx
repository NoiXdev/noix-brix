import { useEffect, useRef, useState } from 'react';
import { CommentMessage, CommentThread, FilePreview, type CommentNode } from '@noix-dev/brix-react';
import { CommentComposer } from '@noix-dev/brix-react/comment-composer';
import {
    commentLevels,
    fiveCommentLevels,
    jobComments,
} from '../../../playground/src/fixtures/workshop';
import { portrait, transparentSticker } from '../../../playground/src/lib/sampleImages';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';

const single: CommentNode[] = [jobComments[0]!];

const emptyThread: CommentNode[] = [];

/** A thread whose first comment carries a photo and whose answer carries nothing. The Vue page's. */
const attachedThread: CommentNode[] = [
    {
        id: 'photo',
        author: 'Sam Okafor',
        timestamp: 'today, 11:40',
        body: '<p>The rear chain is stretched, see the photo.</p>',
        answers: [{ id: 'answer', author: 'Mara Linden', body: '<p>Order a cassette too.</p>' }],
    },
];
/** The photos per comment id: a comment that is not in it carries none. */
const photos: Record<string, string[]> = { photo: ['A photo of the worn chain'] };

/**
 * The fields of a node that a message draws. The Vue page binds the whole node, so its answers,
 * its level key and its id land on the message as attributes; here the answers would be a child
 * React cannot draw, and the id would be the same on both messages.
 */
const first = jobComments[0]!;
const firstComment = {
    author: first.author,
    initials: first.initials,
    avatarSrc: first.avatarSrc,
    body: first.body,
    timestamp: first.timestamp,
    datetime: first.datetime,
    role: first.role,
    roleTone: first.roleTone,
    unread: first.unread,
};

/**
 * The Vue page, block for block, with the same fixtures and the same log line.
 *
 * **No declared open states, deliberately**, for the Vue page's reason: every state this family
 * has is on the page at rest — the three empty lines, the escalation guard, the external warning,
 * the five-level switch and the disabled composer are each drawn as their own block. Nothing here
 * has to be opened to be measured, and a state declared for the filter would be refused by the
 * walk, because the thread's status line is one node that stays put and changing the filter adds
 * no element.
 */
export function CommentsView() {
    /** The thread's filter is the page's state: the family reports the choice and draws it. */
    const [filterLevel, setFilterLevel] = useState('');

    /** The composer's draft, its level, and the log the demo writes instead of posting. */
    const [draft, setDraft] = useState('<p>The bearings arrived — fitting them after lunch.</p>');
    const [level, setLevel] = useState('internal');
    const [busy, setBusy] = useState(false);
    const submits = useRef(0);
    const [log, setLog] = useState('nothing yet');

    const [fiveLevel, setFiveLevel] = useState('me');
    const [answerDraft, setAnswerDraft] = useState('<p>Thanks — Friday works.</p>');

    const timer = useRef<number | undefined>(undefined);
    useEffect(() => () => window.clearTimeout(timer.current), []);

    /**
     * The submit the demo does instead of posting: it reports, then clears the draft, which is
     * what releases the composer's re-entry latch. A second press before that does nothing.
     *
     * **The count is in the line because the rest of it is not evidence.** Without it a second
     * submit overwrites the line with a byte-identical string, so a page test comparing the line
     * before and after a double press passes whether the latch holds or not.
     */
    function onSubmit(payload: { body: string; level: string | undefined }): void {
        submits.current += 1;
        setLog(
            `submit ${submits.current} · level ${payload.level ?? '(none)'} · ${payload.body.length} characters`,
        );
        setBusy(true);
        timer.current = window.setTimeout(() => {
            setBusy(false);
            setDraft('');
        }, 400);
    }

    return (
        <FamilyPage
            family="comments"
            crumb="Application · Comments"
            title="Comments"
            lead="A conversation on a record: one comment, a thread of them with a single level of
              answers, and the box they are written in. Who may read a comment is the consumer's
              own vocabulary — the family only draws the marker, keeps an answer from reaching
              further than what it answers, warns when a level leaves the house, and defaults to
              the narrowest. The composer ships from its own door because it reaches the rich
              editor; the message and the thread are in the barrel."
            variants={
                <>
                    <DemoBlock
                        title="Both densities, on the same comment"
                        note="Two surfaces, one atom. `card` is for reading, `row` for a dense list, and
                      a forced middle fits neither — which is why both ship as a prop. The answer
                      role is a separate axis: an answer takes the smaller avatar at either
                      density."
                    >
                        <div className="grid gap-6 md:grid-cols-2">
                            <div className="grid gap-2">
                                <p className="text-muted-foreground text-[11px] font-semibold">
                                    card
                                </p>
                                <CommentMessage
                                    {...firstComment}
                                    level={commentLevels[0]}
                                    levels={commentLevels}
                                    density="card"
                                />
                            </div>
                            <div className="grid gap-2">
                                <p className="text-muted-foreground text-[11px] font-semibold">
                                    row
                                </p>
                                <CommentMessage
                                    {...firstComment}
                                    level={commentLevels[0]}
                                    levels={commentLevels}
                                    density="row"
                                />
                            </div>
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="A thread, with answers, an unread comment and marked levels"
                        note="The level is a 3px edge in its tone plus a badge — never a wash of the whole
                      message. Four grounds were tried for a wash over three themes and both
                      modes, 24 readings, and none exceeded 1.29 against the card. The unread dot
                      is `--primary`, because `--brand-alt` measured 2.82 in noix dark against the
                      3:1 a non-text mark needs. The thread draws no card of its own."
                    >
                        <CommentThread
                            filterLevel={filterLevel}
                            onFilterLevelChange={setFilterLevel}
                            comments={jobComments}
                            levels={commentLevels}
                        />
                    </DemoBlock>

                    <DemoBlock
                        title="The same thread at the row density"
                        note="The thread gap follows the density, 14px at card and 10px at row, and every
                      answer keeps its own smaller avatar."
                    >
                        <CommentThread
                            comments={jobComments}
                            levels={commentLevels}
                            density="row"
                        />
                    </DemoBlock>

                    <DemoBlock
                        title="A message with attachments"
                        note="The `attachments` slot sits between the body and the actions and draws no look
                      of its own: spacing and wrapping, the actions row's shape. What goes in it is
                      the consumer's; here two `FilePreview`s, the page's sample pictures standing
                      in for the photo and the scanned quote. A thread hands the same slot on with
                      the comment and whether it is an answer."
                    >
                        <CommentMessage
                            author="Sam Okafor"
                            role="Workshop"
                            timestamp="today, 11:40"
                            body="<p>The chain is past 0.75 % wear and has hooked two cogs. Photo attached, with the quote for the parts.</p>"
                            attachments={
                                <>
                                    <FilePreview
                                        previewUrl={portrait}
                                        hasFile
                                        alt="A photo of the worn chain"
                                    />
                                    <FilePreview
                                        previewUrl={transparentSticker}
                                        hasFile
                                        alt="The parts quote"
                                    />
                                </>
                            }
                        />
                    </DemoBlock>

                    <DemoBlock
                        title="Attachments in a thread"
                        note="A thread hands its `attachments` slot to every comment, and a comment the slot
                      draws nothing for gets no row: here only the first carries a photo, and the
                      answer under it carries nothing."
                    >
                        <CommentThread
                            comments={attachedThread}
                            attachments={({ comment }) =>
                                (photos[String(comment.id)] ?? []).map((alt) => (
                                    <FilePreview
                                        key={alt}
                                        previewUrl={portrait}
                                        hasFile
                                        alt={alt}
                                    />
                                ))
                            }
                        />
                    </DemoBlock>
                </>
            }
            states={
                <>
                    <DemoBlock
                        title="Three empty states, which are three different facts"
                        note='Loading, nothing at all, and nothing at this level. The third is the one
                      that matters: a reader whose filter is hiding the conversation needs to be
                      told that rather than that there is nothing to see. It is one
                      `role="status"` node that stays put and changes its text, so a
                      screen reader hears the change.'
                    >
                        <div className="grid gap-4">
                            <CommentThread comments={emptyThread} loading />
                            <CommentThread comments={emptyThread} />
                            <CommentThread
                                comments={single}
                                levels={commentLevels}
                                filterLevel="shared"
                            />
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="No silent escalation"
                        note="Answering a comment that only the team can read: every wider level is
                      disabled and the reason is in words, not in a strike-through. A parent whose
                      level the consumer no longer declares is the same picture — unknown must not
                      quietly mean unconstrained."
                    >
                        <div className="grid gap-4">
                            <CommentComposer
                                value={answerDraft}
                                onValueChange={setAnswerDraft}
                                levels={commentLevels}
                                level="internal"
                                parentLevel="internal"
                            />
                            <CommentComposer
                                value={answerDraft}
                                onValueChange={setAnswerDraft}
                                levels={commentLevels}
                                level="internal"
                                parentLevel="a-level-since-removed"
                            />
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="The warning comes from the flag, never from the name"
                        note="`Everyone involved` carries `external: true`, so the composer says what it
                      costs, with the same 3px bar in the same ink the message draws for that
                      level. Rename the level and the warning follows the flag; clear the flag and
                      it goes, whatever the level is called."
                    >
                        <CommentComposer
                            value={answerDraft}
                            onValueChange={setAnswerDraft}
                            levels={commentLevels}
                            level="everyone"
                        />
                    </DemoBlock>

                    <DemoBlock
                        title="Five levels, past what the switch was drawn for"
                        note="`SegmentedChoice`'s own docblock stops at three or four — “past that the
                      row stops being readable and a select is the better tool”. The level
                      model is unbounded, so here is what five actually looks like, to be looked
                      at rather than assumed. The row wraps; at five the labels are what carries
                      it, and a consumer with more levels than this wants a select."
                    >
                        <CommentComposer
                            value={answerDraft}
                            onValueChange={setAnswerDraft}
                            levels={fiveCommentLevels}
                            level={fiveLevel}
                            onLevelChange={setFiveLevel}
                        />
                    </DemoBlock>
                </>
            }
            form={
                <>
                    <DemoBlock
                        title="The composer, which is the family's one form control"
                        note="One box: the editor gives up its own border, radius and ring, and this box
                      draws them around the editor and the footer together. The resting edge is
                      `--muted-foreground`, the rule for an active text field, rather than the
                      record's `--border` — 1.26 to 1.57 against the page versus 4.73 to 8.32.
                      Pressing Send twice does one submit: the latch releases on an edit or on
                      `busy` falling, never on a second press."
                    >
                        <div className="grid gap-3">
                            <CommentComposer
                                value={draft}
                                onValueChange={setDraft}
                                levels={commentLevels}
                                level={level}
                                busy={busy}
                                limit={2000}
                                onLevelChange={setLevel}
                                onSubmit={onSubmit}
                            />
                            <p
                                className="text-muted-foreground text-[11.5px]"
                                data-testid="comments-log"
                            >
                                {log}
                            </p>
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="Disabled, and with a header band"
                        note="`disabled` is `opacity-50` and nothing else, every family, no exceptions.
                      The header band collapses when nothing fills it, so a composer without one
                      has no empty strip above the editor."
                    >
                        <CommentComposer
                            value={answerDraft}
                            onValueChange={setAnswerDraft}
                            levels={commentLevels}
                            disabled
                            header={
                                <p className="text-muted-foreground text-[11.5px]">
                                    Answering Mara Linden · job 2041
                                </p>
                            }
                        />
                    </DemoBlock>
                </>
            }
            usage={
                <DemoBlock
                    title="What the consumer owns"
                    note="Props in, callbacks out. The body arrives as HTML and the consumer sanitises
                      it; loading, paging, read state, permissions and masking stay outside. The
                      level vocabulary is the consumer's — key, label, reach, and optionally
                      `external` and `tone` — and four behaviours are the family's: no silent
                      escalation, the warning from the flag, the narrowest level as the default,
                      and one level list serving both writing and filtering."
                >
                    <pre className="bg-muted text-foreground overflow-x-auto rounded-lg p-3 text-[11.5px]">
                        <code>{`import { CommentThread, type CommentLevel } from '@noix-dev/brix-react';
import { CommentComposer } from '@noix-dev/brix-react/comment-composer';

const levels: CommentLevel[] = [
    { key: 'internal', label: 'My team only', reach: 0 },
    { key: 'shared', label: 'Shared inside', reach: 1 },
    { key: 'everyone', label: 'Everyone involved', reach: 2, external: true },
];`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}

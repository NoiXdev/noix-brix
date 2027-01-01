import type { Editor } from '@tiptap/core';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { type ComponentProps, StrictMode, useLayoutEffect, useRef, useState } from 'react';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi, onTestFinished } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { installDomShims } from '../../test/dom';
import { CommentComposer } from './CommentComposer';
import { toneInk, type CommentLevel } from './commentLevels';

/**
 * The Vue suite's cases, case for case, with the real `RichEditor` inside: `value` and
 * `onValueChange` for the model, `level`, `onLevelChange` and `defaultLevel` for the level,
 * `onSubmit` for the event and `header` and `hint` for the slots. Then what this port owes on top
 * (Review Focus 5): a double press inside one task, a draft cleared or kept as the Vue family
 * does (probed: it neither clears the editor nor moves the focus itself), the composer that keeps
 * its own draft, and the lifetime under StrictMode.
 */

installDomShims();
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// jsdom lays nothing out, so a `Range` has no rectangles. The editor asks one for them when it
// scrolls a caret into view, which a typed edit does; a range that answers with none is what a
// page that draws nothing would report. Installed for this file only, and taken off after it.
const rangePrototype = Range.prototype as Partial<Range>;
const ownRects = rangePrototype.getClientRects;
const ownBounds = rangePrototype.getBoundingClientRect;
beforeAll(() => {
    if (typeof ownRects !== 'function') {
        rangePrototype.getClientRects = () => [] as unknown as DOMRectList;
    }
    if (typeof ownBounds !== 'function') {
        rangePrototype.getBoundingClientRect = () => new DOMRect();
    }
});
afterAll(() => {
    if (typeof ownRects !== 'function') delete rangePrototype.getClientRects;
    if (typeof ownBounds !== 'function') delete rangePrototype.getBoundingClientRect;
});

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
});

const LEVELS: CommentLevel[] = [
    { key: 'private', label: 'My team only', reach: 0 },
    { key: 'shared', label: 'Shared inside', reach: 1 },
    { key: 'public', label: 'Everyone involved', reach: 2, external: true },
];

type Props = Partial<ComponentProps<typeof CommentComposer>>;

const DRAFT = '<p>the chain was slipping</p>';

function at(props: Props = {}) {
    const onSubmit = vi.fn();
    const view = render(<CommentComposer value={DRAFT} onSubmit={onSubmit} {...props} />);
    return {
        ...view,
        onSubmit,
        rerender: (next: Props) =>
            view.rerender(<CommentComposer value={DRAFT} onSubmit={onSubmit} {...next} />),
    };
}

const get = (root: ParentNode, selector: string): HTMLElement => {
    const found = root.querySelector<HTMLElement>(selector);
    if (found === null) throw new Error(`nothing matches ${selector}`);
    return found;
};

const classesOf = (element: Element): string[] => [...element.classList];

const send = (root: ParentNode) => get(root, '[data-testid="comment-send"]');

const area = (root: ParentNode) => get(root, '[contenteditable="true"]');

/** The running editor, which the library hangs on its editable area. */
const editorIn = (root: ParentNode): Editor => {
    const editor = (area(root) as HTMLElement & { editor?: Editor }).editor;
    if (!editor) throw new Error('the editable area carries no editor');
    return editor;
};

/** Waits on a real timer until the check holds, a few times at most. */
async function until(check: () => boolean): Promise<void> {
    for (let tries = 0; tries < 20 && !check(); tries += 1) {
        await act(() => new Promise<void>((resolve) => setTimeout(resolve, 5)));
    }
}

/** Lets the half second of the double-click guard pass. */
function later(): void {
    const now = performance.now() + 600;
    const clock = vi.spyOn(performance, 'now').mockImplementation(() => now);
    onTestFinished(() => clock.mockRestore());
}

describe('CommentComposer', () => {
    describe('the writing area', () => {
        const field = (root: ParentNode) => get(root, '[role="textbox"]');

        // Fails if: the editable element loses its role, or its name.
        it('is a textbox named Comment', () => {
            const element = field(at().container);

            expect(element.getAttribute('aria-label')).toBe('Comment');
            expect(element.getAttribute('aria-multiline')).toBe('true');
        });

        // Fails if: the prop stops overriding the contract.
        it('takes bodyLabel over the contract', () => {
            expect(field(at({ bodyLabel: 'Note' }).container).getAttribute('aria-label')).toBe(
                'Note',
            );
        });

        // Fails if: the name is a literal.
        it('takes its name from the label contract', () => {
            const { container } = render(
                <UiLabelsProvider labels={{ commentsBody: 'Kommentar' }}>
                    <CommentComposer value="<p>hallo</p>" />
                </UiLabelsProvider>,
            );

            expect(field(container).getAttribute('aria-label')).toBe('Kommentar');
        });
    });

    describe('a send while busy', () => {
        // Fails if: a changed draft opens the latch and the send goes out under a busy flag.
        it('is refused, and goes out once busy falls', () => {
            const { container, onSubmit, rerender } = at({ busy: true });

            rerender({ busy: true, value: '<p>the chain was slipping badly</p>' });
            fireEvent.click(send(container));

            expect(onSubmit).not.toHaveBeenCalled();

            rerender({ busy: false, value: '<p>the chain was slipping badly</p>' });
            fireEvent.click(send(container));

            expect(onSubmit).toHaveBeenCalledTimes(1);
        });
    });

    describe('the re-entry guard', () => {
        // Fails if: the latch goes. One of the two implementations this family replaces has no
        // guard at all and posts twice on a double click.
        it('submits once for a double press, and sends again after an edit', () => {
            const { container, onSubmit, rerender } = at();

            fireEvent.click(send(container));
            fireEvent.click(send(container));

            expect(onSubmit).toHaveBeenCalledTimes(1);

            // Any edit is evidence the last one went somewhere: a successful post clears the draft.
            rerender({ value: '<p>the chain was slipping badly</p>' });
            fireEvent.click(send(container));

            expect(onSubmit).toHaveBeenCalledTimes(2);
        });

        // Fails if: a reported failure leaves the latch shut, so a retry is impossible.
        it('releases the latch when the consumer’s busy flag falls', () => {
            const { container, onSubmit, rerender } = at({ busy: false });

            fireEvent.click(send(container));
            rerender({ busy: true });
            rerender({ busy: false });
            fireEvent.click(send(container));

            expect(onSubmit).toHaveBeenCalledTimes(2);
        });

        // Fails if: a request that fails before `busy` was rendered leaves the latch shut (issue
        // #359): a batched flag goes up and down between two renders, and no render shows it.
        it('sends the same body again once the promise a send returned has settled', async () => {
            const answers: { resolve: () => void; reject: (reason: Error) => void }[] = [];
            const onSubmit = vi.fn(
                () =>
                    new Promise<void>((resolve, reject) => {
                        answers.push({ resolve, reject });
                    }),
            );
            const { container } = at({ onSubmit });
            fireEvent.click(send(container));
            fireEvent.click(send(container));
            expect(onSubmit).toHaveBeenCalledTimes(1);

            await act(async () => answers[0]!.resolve());
            // The second of a double click is dropped, however fast the answer was.
            fireEvent.click(send(container));
            expect(onSubmit).toHaveBeenCalledTimes(1);
            later();
            fireEvent.click(send(container));
            expect(onSubmit).toHaveBeenCalledTimes(2);
        });

        it('reads a rejection as an answer, and leaves the error to be reported', async () => {
            const unhandled = vi.fn();
            process.on('unhandledRejection', unhandled);
            const onSubmit = vi.fn().mockRejectedValueOnce(new Error('offline'));
            const { container } = at({ onSubmit });
            fireEvent.click(send(container));
            await act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));
            process.off('unhandledRejection', unhandled);
            later();
            fireEvent.click(send(container));
            expect(onSubmit).toHaveBeenCalledTimes(2);
            expect(unhandled).toHaveBeenCalledTimes(1);
        });

        // Fails if: an older send's answer opens the latch of a newer one.
        it('keeps a newer send latched when an older one settles', async () => {
            let settle!: () => void;
            const onSubmit = vi
                .fn()
                .mockReturnValueOnce(new Promise<void>((resolve) => (settle = resolve)))
                .mockReturnValue(new Promise<void>(() => {}));
            const { container, rerender } = at({ onSubmit });
            fireEvent.click(send(container));
            rerender({ onSubmit, value: '<p>the chain was slipping badly</p>' });
            fireEvent.click(send(container));
            await act(async () => settle());
            later();
            fireEvent.click(send(container));
            expect(onSubmit).toHaveBeenCalledTimes(2);
        });

        // Fails if: the latch releases on a busy flag that only went up, or on an unrelated prop.
        it('does not release on busy rising, or on another prop changing', () => {
            const { container, onSubmit, rerender } = at({ busy: false });

            fireEvent.click(send(container));
            rerender({ busy: true });
            fireEvent.click(send(container));
            rerender({ busy: true, limit: 500 });
            fireEvent.click(send(container));

            expect(onSubmit).toHaveBeenCalledTimes(1);
        });

        // Added by the port (Review Focus 5). Fails if: the latch is state rather than a ref, so
        // a second press that lands before React renders again finds it still open. Both clicks
        // are dispatched inside one task, with no render between them.
        it('submits once for two presses that arrive before a render', () => {
            const { container, onSubmit } = at();
            const button = send(container);

            act(() => {
                button.click();
                button.click();
            });

            expect(onSubmit).toHaveBeenCalledTimes(1);
        });

        // Added by the port (fix round 1). Fails if: the latch is released by the body's effect
        // whatever the body is. A parent that writes an edit back late (a debounce, a store)
        // moves `value` outside an event, to what the editor already holds, so nothing is
        // re-seeded and the commit, at default priority, leaves the body's effect pending. A
        // press in that window latches; the consumer's `setBusy(true)` starts a sync render, React
        // runs the pending effect first, and a release that does not compare the body with the
        // one sent opens the latch for the second press. The first press is made in a microtask the
        // parent queues from its layout effect, which is after that commit and before the effect.
        it('holds the latch over an effect still pending from a late write-back', async () => {
            const onSubmit = vi.fn();
            let writeBack: () => void = () => {};
            function Host() {
                const [draft, setDraft] = useState(DRAFT);
                const [busy, setBusy] = useState(false);
                const typed = useRef(DRAFT);
                writeBack = () => setDraft(typed.current);
                useLayoutEffect(() => {
                    if (draft === DRAFT) return;
                    const button = (): HTMLButtonElement =>
                        document.querySelector<HTMLButtonElement>('[data-testid="comment-send"]')!;
                    // The first press before the effect; the second in a task of its own, as a
                    // double click's second press is, after the render that press started.
                    queueMicrotask(() => {
                        button().click();
                        setTimeout(() => button().click(), 0);
                    });
                }, [draft]);
                return (
                    <CommentComposer
                        value={draft}
                        busy={busy}
                        // Held, not written back: the parent writes it later.
                        onValueChange={(html) => {
                            typed.current = html;
                        }}
                        onSubmit={(payload) => {
                            onSubmit(payload);
                            setBusy(true);
                        }}
                    />
                );
            }
            const { container } = render(<Host />);
            act(() => {
                editorIn(container).commands.insertContent('Late: ');
            });
            const typed = area(container).innerHTML;

            const flag = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
            flag.IS_REACT_ACT_ENVIRONMENT = false;
            try {
                setTimeout(() => writeBack(), 0);
                for (let tries = 0; tries < 20 && onSubmit.mock.calls.length === 0; tries += 1) {
                    await new Promise<void>((resolve) => setTimeout(resolve, 5));
                }
                await new Promise<void>((resolve) => setTimeout(resolve, 20));

                expect(onSubmit.mock.calls).toEqual([[{ body: typed, level: undefined }]]);
            } finally {
                flag.IS_REACT_ACT_ENVIRONMENT = true;
            }
        });
    });

    // Fails if: the blank check goes back to `trim()`, which posts an empty body — a stored body
    // or another editor's can be `<p></p>`.
    it('refuses to submit a body that is blank HTML', () => {
        for (const body of ['<p></p>', '<p><br></p>', '<p>&nbsp;</p>', '', '   ', '<p>  \n</p>']) {
            const { container, onSubmit } = at({ value: body });

            fireEvent.click(send(container));

            expect(onSubmit, JSON.stringify(body)).not.toHaveBeenCalled();
            cleanup();
        }

        // And one that carries no text but is not blank: an image is a comment.
        const pictured = at({ value: '<p><img src="x" alt="the worn sprocket" /></p>' });

        fireEvent.click(send(pictured.container));

        expect(pictured.onSubmit).toHaveBeenCalledTimes(1);
    });

    // Added by the port (Review Focus 5). Fails if: the blank check reads the prop rather than
    // the draft the editor reports, so an editor emptied by the writer still posts.
    it('refuses to submit after the writer empties the editor', async () => {
        function Host({ onSubmit }: { onSubmit: () => void }) {
            const [draft, setDraft] = useState(DRAFT);
            return <CommentComposer value={draft} onValueChange={setDraft} onSubmit={onSubmit} />;
        }
        const onSubmit = vi.fn();
        const { container } = render(<Host onSubmit={onSubmit} />);

        act(() => {
            editorIn(container).commands.clearContent(true);
        });
        await until(() => area(container).textContent === '');
        fireEvent.click(send(container));

        expect(onSubmit).not.toHaveBeenCalled();
    });

    describe('the level and its payload', () => {
        // Fails if: the payload stops carrying the level, which is the whole point of the switch.
        it('submits the body with the chosen level', () => {
            const { container, onSubmit } = at({ levels: LEVELS, level: 'shared' });

            fireEvent.click(send(container));

            expect(onSubmit.mock.calls).toEqual([[{ body: DRAFT, level: 'shared' }]]);
        });

        // Fails if: the default stops being the narrowest level.
        it('names the narrowest level when the consumer names none, and submits it', () => {
            const { container, onSubmit } = at({ levels: LEVELS });

            expect(
                get(container, '[data-testid="comment-level-private"]').getAttribute(
                    'aria-checked',
                ),
            ).toBe('true');

            fireEvent.click(send(container));

            expect(onSubmit.mock.calls[0]![0]).toMatchObject({ level: 'private' });
        });

        // Fails if: the switch stops being controlled, so it moves on its own instead of asking.
        it('reports the level rather than keeping it', () => {
            const onLevelChange = vi.fn();
            const { container } = at({ levels: LEVELS, level: 'private', onLevelChange });

            fireEvent.click(get(container, '[data-testid="comment-level-shared"]'));

            expect(onLevelChange.mock.calls).toEqual([['shared']]);
            // Still showing what it was given, not what was pressed.
            expect(
                get(container, '[data-testid="comment-level-private"]').getAttribute(
                    'aria-checked',
                ),
            ).toBe('true');
        });

        // Added by the port: without `level` the composer keeps the choice, from `defaultLevel`
        // or the narrowest, and still reports it.
        it('keeps its own level when none is given, and submits it', () => {
            const onLevelChange = vi.fn();
            const { container, onSubmit } = at({
                levels: LEVELS,
                defaultLevel: 'shared',
                onLevelChange,
            });

            expect(
                get(container, '[data-testid="comment-level-shared"]').getAttribute('aria-checked'),
            ).toBe('true');

            fireEvent.click(get(container, '[data-testid="comment-level-public"]'));
            fireEvent.click(send(container));

            expect(onLevelChange.mock.calls).toEqual([['public']]);
            expect(onSubmit.mock.calls[0]![0]).toMatchObject({ level: 'public' });
        });

        // Fails if: a single-level or level-less consumer gets a switch it cannot use, or loses
        // the ability to post at all.
        it('draws no switch below two levels and still submits', () => {
            for (const levels of [[], [LEVELS[0]!]]) {
                const { container, onSubmit } = at({ levels });

                expect(container.querySelector('[data-testid="comment-levels"]')).toBeNull();

                fireEvent.click(send(container));

                expect(onSubmit.mock.calls[0]![0]).toMatchObject({
                    level: levels.length === 1 ? 'private' : undefined,
                });
                cleanup();
            }
        });
    });

    describe('the escalation guard', () => {
        // Fails if: the guard goes — a reply reaching further than the comment it answers.
        it('disables every level wider than the comment it answers, and says why', () => {
            const { container } = at({ levels: LEVELS, parentLevel: 'private' });

            expect(
                get(container, '[data-testid="comment-level-private"]').hasAttribute('disabled'),
            ).toBe(false);
            expect(
                get(container, '[data-testid="comment-level-shared"]').hasAttribute('disabled'),
            ).toBe(true);
            expect(
                get(container, '[data-testid="comment-level-public"]').hasAttribute('disabled'),
            ).toBe(true);
            expect(get(container, '[data-slot="comment-no-escalation"]').textContent).toBe(
                'An answer cannot reach further than the comment it answers.',
            );
        });

        // Fails if: a parent level the consumer no longer declares starts meaning "no ceiling".
        it('treats a parent level it cannot find as unknown and keeps only the narrowest', () => {
            const { container } = at({ levels: LEVELS, parentLevel: 'a-level-since-removed' });

            expect(
                get(container, '[data-testid="comment-level-private"]').hasAttribute('disabled'),
            ).toBe(false);
            expect(
                get(container, '[data-testid="comment-level-shared"]').hasAttribute('disabled'),
            ).toBe(true);
            expect(
                get(container, '[data-testid="comment-level-public"]').hasAttribute('disabled'),
            ).toBe(true);
        });

        // Fails if: the ceiling stops reaching the PAYLOAD.
        it('never submits a level wider than the comment it answers', () => {
            const { container, onSubmit } = at({
                levels: LEVELS,
                level: 'public',
                parentLevel: 'private',
            });

            expect(
                get(container, '[data-testid="comment-level-private"]').getAttribute(
                    'aria-checked',
                ),
            ).toBe('true');
            expect(
                get(container, '[data-testid="comment-level-public"]').getAttribute('aria-checked'),
            ).toBe('false');

            fireEvent.click(send(container));

            expect(onSubmit.mock.calls[0]![0]).toMatchObject({ level: 'private' });
        });

        // Fails if: a level that CLEARS the ceiling stops being honoured.
        it('keeps a named level that clears the ceiling', () => {
            const { container, onSubmit } = at({
                levels: LEVELS,
                level: 'shared',
                parentLevel: 'shared',
            });

            expect(
                get(container, '[data-testid="comment-level-shared"]').getAttribute('aria-checked'),
            ).toBe('true');

            fireEvent.click(send(container));

            expect(onSubmit.mock.calls[0]![0]).toMatchObject({ level: 'shared' });
        });

        // Fails if: an unknown ceiling stops meaning "narrowest only" at the payload too.
        it('submits only the narrowest when the parent level is unknown', () => {
            const { container, onSubmit } = at({
                levels: LEVELS,
                level: 'public',
                parentLevel: 'a-level-since-removed',
            });

            fireEvent.click(send(container));

            expect(onSubmit.mock.calls[0]![0]).toMatchObject({ level: 'private' });
        });

        // Fails if: a key the list does not hold is treated as clearing a ceiling it cannot be
        // measured against.
        it('passes an unresolvable key through without a ceiling, and not under one', () => {
            const loose = at({ levels: LEVELS, level: 'not-a-level' });

            fireEvent.click(send(loose.container));

            expect(loose.onSubmit.mock.calls[0]![0]).toMatchObject({ level: 'not-a-level' });
            cleanup();

            const bounded = at({ levels: LEVELS, level: 'not-a-level', parentLevel: 'shared' });

            fireEvent.click(send(bounded.container));

            expect(bounded.onSubmit.mock.calls[0]![0]).toMatchObject({ level: 'private' });
        });

        // Fails if: the line appears where nothing is constrained.
        it('says nothing about escalation on a new comment', () => {
            const fresh = at({ levels: LEVELS }).container;

            expect(fresh.querySelector('[data-testid="comment-levels"]')).not.toBeNull();
            expect(fresh.querySelector('[data-slot="comment-no-escalation"]')).toBeNull();
            cleanup();
            // A parent at the widest level constrains nothing either.
            expect(
                at({ levels: LEVELS, parentLevel: 'public' }).container.querySelector(
                    '[data-slot="comment-no-escalation"]',
                ),
            ).toBeNull();
        });
    });

    describe('the external warning', () => {
        // Fails if: the warning starts coming from a name or a key instead of the flag.
        it('warns from the external flag and never from a name', () => {
            const { container, rerender } = at({ levels: LEVELS, level: 'public' });

            expect(get(container, '[data-slot="comment-external"]').textContent).toBe(
                'Leaves the house. Everyone involved sees this comment.',
            );

            const renamed = [
                LEVELS[0]!,
                LEVELS[1]!,
                { key: 'public', label: 'Everyone involved', reach: 2 },
            ];
            rerender({ levels: renamed, level: 'public' });

            expect(container.querySelector('[data-slot="comment-external"]')).toBeNull();

            rerender({ levels: [{ ...LEVELS[0]!, external: true }], level: 'private' });

            expect(container.querySelector('[data-slot="comment-external"]')).not.toBeNull();
        });

        // Fails if: the warning stops drawing the level's own ink, or the bar stops taking it.
        it('draws the level’s own ink on the row, and the bar takes it', () => {
            const { container } = at({ levels: LEVELS, level: 'public' });

            expect(classesOf(get(container, '[data-slot="comment-external"]'))).toEqual(
                expect.arrayContaining(toneInk('green').split(/\s+/)),
            );
            expect(classesOf(get(container, '[data-slot="comment-external-mark"]'))).toEqual(
                expect.arrayContaining(['w-[3px]', 'bg-current']),
            );
            cleanup();

            // A narrower level takes its own ink, so the row is not painted one fixed colour.
            expect(
                classesOf(
                    get(
                        at({ levels: [{ ...LEVELS[0]!, external: true }], level: 'private' })
                            .container,
                        '[data-slot="comment-external"]',
                    ),
                ),
            ).toEqual(expect.arrayContaining(toneInk('purple').split(/\s+/)));
        });
    });

    describe('the box', () => {
        // Fails if: the editor keeps its own box, so the family draws two borders and two rings.
        it('draws one box: the composer rings and the editor inside it draws no edge of its own', () => {
            const { container } = at();

            expect(classesOf(get(container, '[data-slot="comment-composer"]'))).toEqual(
                expect.arrayContaining([
                    'border',
                    'border-muted-foreground',
                    'focus-within:ring-2',
                    'focus-within:ring-offset-2',
                ]),
            );

            // The MERGED list is what the editor renders.
            const editor = classesOf(get(container, '[data-slot="rich-editor"]'));

            expect(editor).toContain('border-0');
            expect(editor).not.toContain('border');
            expect(editor).not.toContain('rounded-lg');
            expect(editor).not.toContain('focus-within:ring-2');
            expect(editor).not.toContain('focus-within:ring-offset-2');
        });

        // Fails if: the header band stops collapsing, leaving an empty strip above every editor.
        it('collapses the header band when nothing fills it', () => {
            expect(
                at().container.querySelector('[data-slot="comment-composer-header"]'),
            ).toBeNull();
            cleanup();
            expect(
                get(
                    at({ header: <span data-testid="band" /> }).container,
                    '[data-slot="comment-composer-header"]',
                ).querySelector('[data-testid="band"]'),
            ).not.toBeNull();
        });

        // Fails if: the hint stops being drawn, or leaves the footer.
        it('draws the hint inside the footer', () => {
            const { container } = at({ hint: <span data-testid="hint" /> });

            expect(
                get(container, '[data-testid="hint"]').closest('[data-slot="comment-footer"]'),
            ).not.toBeNull();
        });

        // Fails if: a second auto margin returns to this row.
        it('pushes the count and the send right with ONE auto margin, limit or no limit', () => {
            for (const props of [{ levels: LEVELS, limit: 2000 }, { levels: LEVELS }]) {
                const { container } = at(props);
                const autos = get(container, '[data-slot="comment-footer"]').querySelectorAll(
                    '.ms-auto',
                );

                expect(autos, JSON.stringify(props)).toHaveLength(1);
                expect(classesOf(send(container))).not.toContain('ms-auto');
                expect(autos[0]?.contains(send(container)), JSON.stringify(props)).toBe(true);
                cleanup();
            }
        });

        // Fails if: a composed component's own `data-slot` is overwritten by this family's handle.
        it('leaves the button, the editor and the switch their own data-slot', () => {
            const { container } = at({ levels: LEVELS });

            expect(send(container).getAttribute('data-slot')).toBe('button');
            expect(container.querySelector('[data-slot="rich-editor"]')).not.toBeNull();
            expect(get(container, '[data-testid="comment-levels"]').getAttribute('role')).toBe(
                'radiogroup',
            );
        });
    });

    describe('counting and disabling', () => {
        // Fails if: the counter stops following the limit, or appears without one.
        it('counts the HTML string against the limit, as the server does', () => {
            expect(at().container.querySelector('[data-testid="text-limit-counter"]')).toBeNull();
            cleanup();

            const { container } = at({ limit: 10, value: '<p>hi</p>' });

            expect(get(container, '[data-testid="text-limit-counter"]').textContent).toContain(
                '9 / 10',
            );
        });

        // Fails if: `disabled` stops reaching the controls, or a press while disabled spends the
        // latch. React dispatches no click to a disabled button at all, so the composer's own
        // `disabled` arm in its handler is a second refusal no event can reach here; the Vue suite
        // reaches its twin with a raw dispatch, which React does not deliver.
        it('disables the send button and the switch together, and the refusal spends nothing', () => {
            const { container, onSubmit, rerender } = at({ levels: LEVELS, disabled: true });

            expect(send(container).hasAttribute('disabled')).toBe(true);
            expect(
                get(container, '[data-testid="comment-level-private"]').hasAttribute('disabled'),
            ).toBe(true);

            send(container).dispatchEvent(new MouseEvent('click', { bubbles: true }));

            expect(onSubmit).not.toHaveBeenCalled();

            rerender({ levels: LEVELS, disabled: false });
            fireEvent.click(send(container));

            expect(onSubmit).toHaveBeenCalledTimes(1);
        });

        // Fails if: the button stops saying it is working.
        it('says it is sending while the consumer reports busy', () => {
            expect(send(at().container).textContent).toBe('Send');
            cleanup();
            expect(send(at({ busy: true }).container).textContent).toBe('Sending…');
        });
    });

    // Fails if: a registry read is replaced by a literal, or a prop override is dropped.
    it('takes its copy from the registry, and lets props override it', () => {
        const german = (props: Props = {}) =>
            render(
                <UiLabelsProvider
                    labels={{
                        commentsSend: 'Senden',
                        commentsSending: 'Wird gesendet…',
                        commentsLevelName: 'Wer das lesen darf',
                        commentsExternalWarning:
                            'Verlässt das Haus. {label} sieht diesen Kommentar.',
                        commentsNoEscalation:
                            'Eine Antwort kann nicht weiter reichen als der Kommentar, auf den sie antwortet.',
                    }}
                >
                    <CommentComposer value="<p>hallo</p>" {...props} />
                </UiLabelsProvider>,
            ).container;
        const read = (props: Props, selector: string, attribute?: string): string | null => {
            const element = get(german(props), selector);
            const value = attribute ? element.getAttribute(attribute) : element.textContent;
            cleanup();
            return value;
        };

        expect(read({}, '[data-testid="comment-send"]')).toBe('Senden');
        expect(read({ busy: true }, '[data-testid="comment-send"]')).toBe('Wird gesendet…');
        expect(read({ levels: LEVELS }, '[data-testid="comment-levels"]', 'aria-label')).toBe(
            'Wer das lesen darf',
        );
        expect(read({ levels: LEVELS, level: 'public' }, '[data-slot="comment-external"]')).toBe(
            'Verlässt das Haus. Everyone involved sieht diesen Kommentar.',
        );
        expect(
            read({ levels: LEVELS, parentLevel: 'private' }, '[data-slot="comment-no-escalation"]'),
        ).toBe('Eine Antwort kann nicht weiter reichen als der Kommentar, auf den sie antwortet.');

        expect(read({ sendLabel: 'Abschicken' }, '[data-testid="comment-send"]')).toBe(
            'Abschicken',
        );
        expect(read({ busy: true, sendingLabel: 'Läuft' }, '[data-testid="comment-send"]')).toBe(
            'Läuft',
        );
        expect(
            read(
                { levels: LEVELS, levelName: 'Sichtbarkeit' },
                '[data-testid="comment-levels"]',
                'aria-label',
            ),
        ).toBe('Sichtbarkeit');
    });

    // Fails if: an emptied draft is reported as markup rather than as an untouched one's ''.
    it('reports a typed draft cleared again as an empty string', () => {
        const onValueChange = vi.fn();
        const { container } = at({ value: '', onValueChange });
        act(() => {
            editorIn(container).commands.insertContent('Spoke');
        });
        act(() => {
            editorIn(container).commands.selectAll();
            editorIn(container).commands.deleteSelection();
        });

        expect(onValueChange.mock.calls.at(-1)).toEqual(['']);
    });

    // Fails if: the editor's edits stop reaching the consumer, so nothing a reader types is kept.
    it('forwards the editor’s own edits', () => {
        const onValueChange = vi.fn();
        const { container } = at({ value: '<p></p>', onValueChange });

        act(() => {
            editorIn(container).commands.insertContent('typed');
        });

        expect(onValueChange.mock.calls).toEqual([['<p>typed</p>']]);
    });

    // Fails if: a consumer's class stops reaching the root, or stops winning the merge.
    it('merges a consumer’s className onto the root', () => {
        const root = get(
            at({ className: 'rounded-none' }).container,
            '[data-slot="comment-composer"]',
        );

        expect(classesOf(root)).toContain('rounded-none');
        expect(classesOf(root)).not.toContain('rounded-lg');
    });

    describe('after a send (Review Focus 5)', () => {
        /**
         * A parent that does what the playground's does: it reports, raises `busy`, and then
         * either clears the draft (a post that went) or only lowers `busy` (one that failed).
         */
        function Host({
            outcome,
            onSubmit,
            onValueChange,
        }: {
            outcome: 'posted' | 'failed';
            onSubmit: (payload: { body: string; level: string | undefined }) => void;
            onValueChange?: (html: string) => void;
        }) {
            const [draft, setDraft] = useState(DRAFT);
            const [busy, setBusy] = useState(false);
            return (
                <>
                    <CommentComposer
                        value={draft}
                        busy={busy}
                        onValueChange={(html) => {
                            onValueChange?.(html);
                            setDraft(html);
                        }}
                        onSubmit={(payload) => {
                            onSubmit(payload);
                            setBusy(true);
                        }}
                    />
                    <button
                        type="button"
                        data-testid="answer"
                        onClick={() => {
                            setBusy(false);
                            if (outcome === 'posted') setDraft('');
                        }}
                    />
                </>
            );
        }

        // Fails if: the composer starts clearing the draft or moving the focus itself. The Vue
        // composer does neither (probed): the draft stays until the consumer clears it, the
        // editor re-seeds to empty without reporting the empty document back, and the focus
        // stays where the press left it. The latch then opens on the changed value.
        it('leaves the clearing to the consumer, keeps the focus, and opens the latch', async () => {
            const onSubmit = vi.fn();
            const onValueChange = vi.fn();
            const { container } = render(
                <Host outcome="posted" onSubmit={onSubmit} onValueChange={onValueChange} />,
            );
            const button = send(container);

            button.focus();
            fireEvent.click(button);
            fireEvent.click(button);

            expect(onSubmit).toHaveBeenCalledTimes(1);
            expect(area(container).textContent).toBe('the chain was slipping');
            expect(document.activeElement).toBe(button);

            fireEvent.click(get(container, '[data-testid="answer"]'));
            await until(() => area(container).textContent === '');

            expect(area(container).textContent).toBe('');
            expect(onValueChange).not.toHaveBeenCalled();
            expect(document.activeElement).toBe(button);

            // An empty draft does not post, however the latch stands.
            fireEvent.click(button);
            expect(onSubmit).toHaveBeenCalledTimes(1);

            // The writer types again, and the next press goes out.
            act(() => {
                editorIn(container).commands.insertContent('the bearings arrived');
            });
            fireEvent.click(button);

            expect(onSubmit).toHaveBeenCalledTimes(2);
            expect(onSubmit.mock.calls[1]![0]).toMatchObject({
                body: '<p>the bearings arrived</p>',
            });
        });

        // Fails if: a failed post loses the draft, or leaves the latch shut so the retry is
        // refused.
        it('keeps the draft after a failure and sends it again once busy falls', () => {
            const onSubmit = vi.fn();
            const { container } = render(<Host outcome="failed" onSubmit={onSubmit} />);

            fireEvent.click(send(container));
            fireEvent.click(send(container));

            expect(onSubmit).toHaveBeenCalledTimes(1);
            expect(send(container).textContent).toBe('Sending…');

            fireEvent.click(get(container, '[data-testid="answer"]'));

            expect(area(container).textContent).toBe('the chain was slipping');

            fireEvent.click(send(container));

            expect(onSubmit).toHaveBeenCalledTimes(2);
            expect(onSubmit.mock.calls[1]![0]).toEqual(onSubmit.mock.calls[0]![0]);
        });
    });

    // Added by the port: the composer that keeps its own draft, from `defaultValue`, reports the
    // writer's edits and posts what was typed.
    it('keeps its own draft when no value is given', () => {
        const onSubmit = vi.fn();
        const onValueChange = vi.fn();
        const { container } = render(
            <CommentComposer
                defaultValue="<p>bench 3</p>"
                onValueChange={onValueChange}
                onSubmit={onSubmit}
                limit={100}
            />,
        );

        expect(area(container).textContent).toBe('bench 3');

        act(() => {
            editorIn(container).commands.setContent('<p>bench 4</p>', { emitUpdate: true });
        });

        expect(onValueChange.mock.calls).toEqual([['<p>bench 4</p>']]);
        expect(get(container, '[data-testid="text-limit-counter"]').textContent).toContain(
            '14 / 100',
        );

        fireEvent.click(send(container));

        expect(onSubmit.mock.calls).toEqual([[{ body: '<p>bench 4</p>', level: undefined }]]);
    });

    // Added by the port: a composer that keeps its own draft is cleared the React way, by a
    // remount. A fresh `key` builds a fresh composer from `defaultValue`, with its latch open.
    it('starts a fresh draft from defaultValue when it is remounted with a new key', () => {
        const onSubmit = vi.fn();
        const view = render(<CommentComposer key="first" defaultValue="" onSubmit={onSubmit} />);
        act(() => {
            editorIn(view.container).commands.setContent('<p>bench 4</p>', { emitUpdate: true });
        });
        fireEvent.click(send(view.container));
        expect(onSubmit).toHaveBeenCalledTimes(1);

        view.rerender(<CommentComposer key="second" defaultValue="" onSubmit={onSubmit} />);

        expect(area(view.container).textContent).toBe('');
        fireEvent.click(send(view.container));
        expect(onSubmit).toHaveBeenCalledTimes(1);

        act(() => {
            editorIn(view.container).commands.setContent('<p>bench 5</p>', { emitUpdate: true });
        });
        fireEvent.click(send(view.container));
        expect(onSubmit.mock.calls[1]![0]).toEqual({ body: '<p>bench 5</p>', level: undefined });
    });

    /*
     * Decided, not inherited: the Vue `modelValue` is required, so the Vue family has no such
     * case. A parent that stops giving a value hands the draft to the composer as it is, as
     * `RichEditor` does on its own: nothing is re-seeded and nothing is reported, and the counter,
     * the blank check and the payload keep reading that draft until the next edit. Each case
     * fails if the composer falls back to `defaultValue`.
     */
    describe('a value that is withdrawn', () => {
        const counter = (root: ParentNode) =>
            get(root, '[data-testid="text-limit-counter"]').textContent;

        it('keeps the draft, the counter and the payload as they were', () => {
            const onValueChange = vi.fn();
            const { container, onSubmit, rerender } = at({ limit: 100, onValueChange });
            const html = area(container).innerHTML;
            const count = counter(container);

            rerender({ value: undefined, limit: 100, onValueChange });

            expect(area(container).innerHTML).toBe(html);
            expect(counter(container)).toBe(count);
            expect(onValueChange).not.toHaveBeenCalled();
            fireEvent.click(send(container));
            expect(onSubmit.mock.calls).toEqual([[{ body: DRAFT, level: undefined }]]);
        });

        // The edit is typed onto the end of the kept draft, so it reads what the draft was.
        it('counts and sends an edit made after it', () => {
            const { container, onSubmit, rerender } = at({ limit: 100 });
            rerender({ value: undefined, limit: 100 });

            act(() => {
                const editor = editorIn(container);
                editor.commands.insertContentAt(editor.state.doc.content.size - 1, ' again');
            });

            expect(counter(container)).toContain('35 / 100');
            fireEvent.click(send(container));
            expect(onSubmit.mock.calls).toEqual([
                [{ body: '<p>the chain was slipping again</p>', level: undefined }],
            ]);
        });

        // A sent draft must not come back: the composer's own copy followed the cleared value.
        it('stays empty when the value was cleared before it was withdrawn', () => {
            const { container, onSubmit, rerender } = at({ defaultValue: DRAFT });
            rerender({ value: '', defaultValue: DRAFT });

            rerender({ value: undefined, defaultValue: DRAFT });

            expect(area(container).textContent).toBe('');
            fireEvent.click(send(container));
            expect(onSubmit).not.toHaveBeenCalled();
        });

        it('takes a later string as a value from outside, without reporting it', () => {
            const onValueChange = vi.fn();
            const { container, rerender } = at({ limit: 100, onValueChange });
            rerender({ value: undefined, limit: 100, onValueChange });
            expect(area(container).textContent).toBe('the chain was slipping');

            rerender({ value: '<p>bench 3</p>', limit: 100, onValueChange });

            expect(area(container).textContent).toBe('bench 3');
            expect(counter(container)).toContain('14 / 100');
            expect(onValueChange).not.toHaveBeenCalled();
        });
    });

    // Added by the port: StrictMode leaves one editor in the box and one submit per press.
    it('draws one editor and submits once under StrictMode', () => {
        const onSubmit = vi.fn();
        const { container } = render(
            <StrictMode>
                <CommentComposer value={DRAFT} onSubmit={onSubmit} />
            </StrictMode>,
        );

        expect(container.querySelectorAll('[contenteditable="true"]')).toHaveLength(1);

        fireEvent.click(send(container));
        fireEvent.click(send(container));

        expect(onSubmit).toHaveBeenCalledTimes(1);
    });
});

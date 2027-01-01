import { provideUiLabels } from '../../labels';
import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it, vi, onTestFinished } from 'vitest';
import { defineComponent, h } from 'vue';
import CommentComposer from './CommentComposer.vue';
import { toneInk, type CommentLevel } from './commentLevels';

const LEVELS: CommentLevel[] = [
    { key: 'private', label: 'My team only', reach: 0 },
    { key: 'shared', label: 'Shared inside', reach: 1 },
    { key: 'public', label: 'Everyone involved', reach: 2, external: true },
];

const at = (props: Record<string, unknown> = {}, slots: Record<string, string> = {}) =>
    mount(CommentComposer, {
        attachTo: document.body,
        props: { modelValue: '<p>the chain was slipping</p>', ...props },
        slots,
    });

const send = (wrapper: ReturnType<typeof at>) => wrapper.get('[data-testid="comment-send"]');

/** Lets the half second of the double-click guard pass. */
function later(): void {
    const now = performance.now() + 600;
    const clock = vi.spyOn(performance, 'now').mockImplementation(() => now);
    onTestFinished(() => clock.mockRestore());
}

describe('CommentComposer', () => {
    describe('the writing area', () => {
        const field = (wrapper: ReturnType<typeof at>) =>
            wrapper.get('[role="textbox"]').element as HTMLElement;

        // Fails if: the editable element loses its role, or its name. Without both, a screen
        // reader announces an unnamed edit field in the middle of the page.
        it('is a textbox named Comment', async () => {
            const wrapper = at();
            await flushPromises();
            const element = field(wrapper);

            expect(element.getAttribute('aria-label')).toBe('Comment');
            expect(element.getAttribute('aria-multiline')).toBe('true');
        });

        // Fails if: the prop stops overriding the contract.
        it('takes bodyLabel over the contract', async () => {
            const wrapper = at({ bodyLabel: 'Note' });
            await flushPromises();

            expect(field(wrapper).getAttribute('aria-label')).toBe('Note');
        });

        // Fails if: the name is a literal. German cannot agree with the default by coincidence.
        it('takes its name from the label contract', async () => {
            const wrapper = mount(
                defineComponent({
                    setup() {
                        provideUiLabels({ commentsBody: 'Kommentar' });
                        return () => h(CommentComposer, { modelValue: '<p>hallo</p>' });
                    },
                }),
                { attachTo: document.body },
            );

            await flushPromises();

            expect(wrapper.get('[role="textbox"]').attributes('aria-label')).toBe('Kommentar');
        });
    });

    describe('a send while busy', () => {
        // Fails if: a changed draft opens the latch and the send goes out under a busy flag. The
        // button's look does not change, so only the component can refuse.
        it('is refused, and goes out once busy falls', async () => {
            const wrapper = at({ busy: true });

            await wrapper.setProps({ modelValue: '<p>the chain was slipping badly</p>' });
            await send(wrapper).trigger('click');

            expect(wrapper.emitted('submit')).toBeUndefined();

            await wrapper.setProps({ busy: false });
            await send(wrapper).trigger('click');

            expect(wrapper.emitted('submit')).toHaveLength(1);
        });
    });

    describe('the re-entry guard', () => {
        // Fails if: the latch goes. One of the two implementations this family replaces has no
        // guard at all and posts twice on a double click — the defect this component exists to
        // not inherit.
        it('emits one submit for a double press, and sends again after an edit', async () => {
            const wrapper = at();

            await send(wrapper).trigger('click');
            await send(wrapper).trigger('click');

            expect(wrapper.emitted('submit')).toHaveLength(1);

            // Any edit is evidence the last one went somewhere: a successful post clears the draft.
            await wrapper.setProps({ modelValue: '<p>the chain was slipping badly</p>' });
            await send(wrapper).trigger('click');

            expect(wrapper.emitted('submit')).toHaveLength(2);
        });

        // Fails if: a reported failure leaves the latch shut, so a retry is impossible. A guard
        // that waits ONLY on `busy` is the defect again, because the source that has the defect
        // never passed one — so both releases exist.
        it('releases the latch when the consumer’s busy flag falls', async () => {
            const wrapper = at({ busy: false });

            await send(wrapper).trigger('click');
            await wrapper.setProps({ busy: true });
            await wrapper.setProps({ busy: false });
            await send(wrapper).trigger('click');

            expect(wrapper.emitted('submit')).toHaveLength(2);
        });

        // Fails if: a request that fails before `busy` was rendered leaves the latch shut (issue
        // #359): a flag that goes up and down between two renders is never seen to fall.
        it('sends the same body again once the promise a send returned has settled', async () => {
            let settle!: () => void;
            const onSubmit = vi.fn(() => new Promise<void>((resolve) => (settle = resolve)));
            const wrapper = at({ onSubmit });
            await send(wrapper).trigger('click');
            await send(wrapper).trigger('click');
            expect(onSubmit).toHaveBeenCalledTimes(1);
            settle();
            await flushPromises();
            await send(wrapper).trigger('click');
            expect(onSubmit).toHaveBeenCalledTimes(1);
            later();
            await send(wrapper).trigger('click');
            expect(onSubmit).toHaveBeenCalledTimes(2);
            // The event is still one, for a listener and for a test that reads it.
            expect(wrapper.emitted('submit')).toHaveLength(2);
        });

        it('reads a rejection as an answer, and leaves the error to the application', async () => {
            const onSubmit = vi.fn().mockRejectedValueOnce(new Error('offline'));
            const errorHandler = vi.fn();
            const wrapper = mount(CommentComposer, {
                props: { modelValue: '<p>the chain was slipping</p>', onSubmit } as never,
                global: { config: { errorHandler } },
            });
            await send(wrapper as never).trigger('click');
            await flushPromises();
            later();
            await send(wrapper as never).trigger('click');
            expect(onSubmit).toHaveBeenCalledTimes(2);
            expect(errorHandler).toHaveBeenCalledTimes(1);
        });

        // Fails if: an older send's answer opens the latch of a newer one.
        it('keeps a newer send latched when an older one settles', async () => {
            let settle!: () => void;
            const onSubmit = vi
                .fn()
                .mockReturnValueOnce(new Promise<void>((resolve) => (settle = resolve)))
                .mockReturnValue(new Promise<void>(() => {}));
            const wrapper = at({ onSubmit });
            await send(wrapper).trigger('click');
            await wrapper.setProps({ modelValue: '<p>the chain was slipping badly</p>' });
            await send(wrapper).trigger('click');
            settle();
            await flushPromises();
            await send(wrapper).trigger('click');
            expect(onSubmit).toHaveBeenCalledTimes(2);
            later();
            await send(wrapper).trigger('click');
            expect(onSubmit).toHaveBeenCalledTimes(2);
        });

        // Fails if: the latch releases on a busy flag that only went up, or on an unrelated prop.
        it('does not release on busy rising, or on another prop changing', async () => {
            const wrapper = at({ busy: false });

            await send(wrapper).trigger('click');
            await wrapper.setProps({ busy: true });
            await send(wrapper).trigger('click');
            await wrapper.setProps({ limit: 500 });
            await send(wrapper).trigger('click');

            expect(wrapper.emitted('submit')).toHaveLength(1);
        });
    });

    // Fails if: the blank check goes back to `trim()`, which posts an empty body — a stored body
    // or another editor's can be `<p></p>`, and one of the two sources posts exactly that today.
    it('refuses to submit a body that is blank HTML', async () => {
        for (const body of ['<p></p>', '<p><br></p>', '<p>&nbsp;</p>', '']) {
            const wrapper = at({ modelValue: body });

            await send(wrapper).trigger('click');

            expect(wrapper.emitted('submit'), body).toBeUndefined();
        }

        // And one that carries no text but is not blank: an image is a comment.
        const pictured = at({ modelValue: '<p><img src="x" alt="the worn sprocket" /></p>' });

        await send(pictured).trigger('click');

        expect(pictured.emitted('submit')).toHaveLength(1);
    });

    describe('the level and its payload', () => {
        // Fails if: the payload stops carrying the level, which is the whole point of the switch.
        it('submits the body with the chosen level', async () => {
            const wrapper = at({ levels: LEVELS, level: 'shared' });

            await send(wrapper).trigger('click');

            expect(wrapper.emitted('submit')![0]).toEqual([
                { body: '<p>the chain was slipping</p>', level: 'shared' },
            ]);
        });

        // Fails if: the default stops being the narrowest level — the third of the four
        // behaviours the owner settled, and the one that decides what an unattended press does.
        it('names the narrowest level when the consumer names none, and submits it', async () => {
            const wrapper = at({ levels: LEVELS });

            expect(
                wrapper.get('[data-testid="comment-level-private"]').attributes('aria-checked'),
            ).toBe('true');

            await send(wrapper).trigger('click');

            expect(wrapper.emitted('submit')![0]![0]).toMatchObject({ level: 'private' });
        });

        // Fails if: the switch stops being controlled, so it moves on its own instead of asking.
        it('emits the level rather than keeping it', async () => {
            const wrapper = at({ levels: LEVELS, level: 'private' });

            await wrapper.get('[data-testid="comment-level-shared"]').trigger('click');

            expect(wrapper.emitted('update:level')).toEqual([['shared']]);
            // Still showing what it was given, not what was pressed.
            expect(
                wrapper.get('[data-testid="comment-level-private"]').attributes('aria-checked'),
            ).toBe('true');
        });

        // Fails if: a single-level or level-less consumer gets a switch it cannot use (Review
        // Focus 2), or loses the ability to post at all.
        it('draws no switch below two levels and still submits', async () => {
            for (const levels of [[], [LEVELS[0]!]]) {
                const wrapper = at({ levels });

                expect(wrapper.find('[data-testid="comment-levels"]').exists()).toBe(false);

                await send(wrapper).trigger('click');

                expect(wrapper.emitted('submit')![0]![0]).toMatchObject({
                    level: levels.length === 1 ? 'private' : undefined,
                });
            }
        });
    });

    describe('the escalation guard', () => {
        // Fails if: the guard goes — a reply reaching further than the comment it answers, which
        // is the first of the four behaviours and the one with a privacy consequence.
        it('disables every level wider than the comment it answers, and says why', () => {
            const wrapper = at({ levels: LEVELS, parentLevel: 'private' });

            expect(
                wrapper.get('[data-testid="comment-level-private"]').attributes('disabled'),
            ).toBeUndefined();
            expect(
                wrapper.get('[data-testid="comment-level-shared"]').attributes('disabled'),
            ).toBeDefined();
            expect(
                wrapper.get('[data-testid="comment-level-public"]').attributes('disabled'),
            ).toBeDefined();
            expect(wrapper.get('[data-slot="comment-no-escalation"]').text()).toBe(
                'An answer cannot reach further than the comment it answers.',
            );
        });

        // Fails if: a parent level the consumer no longer declares starts meaning "no ceiling"
        // (Review Focus 3). Unknown must not quietly mean unconstrained — that is precisely the
        // silent escalation the guard exists to stop.
        it('treats a parent level it cannot find as unknown and keeps only the narrowest', () => {
            const wrapper = at({ levels: LEVELS, parentLevel: 'a-level-since-removed' });

            expect(
                wrapper.get('[data-testid="comment-level-private"]').attributes('disabled'),
            ).toBeUndefined();
            expect(
                wrapper.get('[data-testid="comment-level-shared"]').attributes('disabled'),
            ).toBeDefined();
            expect(
                wrapper.get('[data-testid="comment-level-public"]').attributes('disabled'),
            ).toBeDefined();
        });

        // Fails if: the ceiling stops reaching the PAYLOAD. Disabling the wider options is an
        // affordance and nothing more: it stops a reader choosing one and does nothing about a
        // `level` prop that already names one. Before this was fixed the composer drew the
        // disabled widest option as SELECTED — `SegmentedChoice` reads `aria-checked` from
        // `modelValue` whatever `disabled` says — printed the no-escalation line beneath it, and
        // submitted the wider level. That is the one failure in this family with a consequence
        // rather than a price, so it is asserted in the control AND in what goes out.
        it('never submits a level wider than the comment it answers', async () => {
            const wrapper = at({ levels: LEVELS, level: 'public', parentLevel: 'private' });

            // What is shown and what will be sent are the same thing.
            expect(
                wrapper.get('[data-testid="comment-level-private"]').attributes('aria-checked'),
            ).toBe('true');
            expect(
                wrapper.get('[data-testid="comment-level-public"]').attributes('aria-checked'),
            ).toBe('false');

            await send(wrapper).trigger('click');

            expect(wrapper.emitted('submit')![0]![0]).toMatchObject({ level: 'private' });
        });

        // Fails if: a level that CLEARS the ceiling stops being honoured — the clamp must not
        // flatten every reply to the narrowest level.
        it('keeps a named level that clears the ceiling', async () => {
            const wrapper = at({ levels: LEVELS, level: 'shared', parentLevel: 'shared' });

            expect(
                wrapper.get('[data-testid="comment-level-shared"]').attributes('aria-checked'),
            ).toBe('true');

            await send(wrapper).trigger('click');

            expect(wrapper.emitted('submit')![0]![0]).toMatchObject({ level: 'shared' });
        });

        // Fails if: an unknown ceiling stops meaning "narrowest only" at the payload too. This is
        // Review Focus 3 carried through to what is actually posted.
        //
        // One honest limit, found by controlling this case: deleting the `ceiling === null` branch
        // in the component does NOT redden it, because `reach <= null` coerces to `reach <= 0` and
        // only the narrowest passes anyway. That accidental agreement is not what holds the
        // branch — `pnpm typecheck` is, with TS18047 "'ceiling.value' is possibly 'null'", so the
        // mutation cannot compile. Recorded rather than papered over with a negative-reach
        // fixture nobody would write.
        it('submits only the narrowest when the parent level is unknown', async () => {
            const wrapper = at({
                levels: LEVELS,
                level: 'public',
                parentLevel: 'a-level-since-removed',
            });

            await send(wrapper).trigger('click');

            expect(wrapper.emitted('submit')![0]![0]).toMatchObject({ level: 'private' });
        });

        // Fails if: a key the list does not hold is treated as clearing a ceiling it cannot be
        // measured against. With no ceiling the consumer's key is its own business and passes
        // through; under one, a level that cannot be shown to clear it does not.
        it('passes an unresolvable key through without a ceiling, and not under one', async () => {
            const loose = at({ levels: LEVELS, level: 'not-a-level' });

            await send(loose).trigger('click');

            expect(loose.emitted('submit')![0]![0]).toMatchObject({ level: 'not-a-level' });

            const bounded = at({ levels: LEVELS, level: 'not-a-level', parentLevel: 'shared' });

            await send(bounded).trigger('click');

            expect(bounded.emitted('submit')![0]![0]).toMatchObject({ level: 'private' });
        });

        // Fails if: the line appears where nothing is constrained, which would make it noise and
        // teach a reader to stop reading it.
        it('says nothing about escalation on a new comment', () => {
            const fresh = at({ levels: LEVELS });

            // Asserted alongside, or this case passes for a composer that drew nothing at all —
            // which is how it passed against an empty stub.
            expect(fresh.find('[data-testid="comment-levels"]').exists()).toBe(true);
            expect(fresh.find('[data-slot="comment-no-escalation"]').exists()).toBe(false);
            // A parent at the widest level constrains nothing either.
            expect(
                at({ levels: LEVELS, parentLevel: 'public' })
                    .find('[data-slot="comment-no-escalation"]')
                    .exists(),
            ).toBe(false);
        });
    });

    describe('the external warning', () => {
        // Fails if: the warning starts coming from a name or a key instead of the flag — the
        // second behaviour. A level called "public" that stays inside the house must not warn,
        // and a narrow level that leaves it must.
        it('warns from the external flag and never from a name', async () => {
            const wrapper = at({ levels: LEVELS, level: 'public' });

            expect(wrapper.get('[data-slot="comment-external"]').text()).toBe(
                'Leaves the house. Everyone involved sees this comment.',
            );

            const renamed = [
                LEVELS[0]!,
                LEVELS[1]!,
                { key: 'public', label: 'Everyone involved', reach: 2 },
            ];
            await wrapper.setProps({ levels: renamed });

            expect(wrapper.find('[data-slot="comment-external"]').exists()).toBe(false);

            await wrapper.setProps({
                levels: [{ ...LEVELS[0]!, external: true }],
                level: 'private',
            });

            expect(wrapper.find('[data-slot="comment-external"]').exists()).toBe(true);
        });

        // Fails if: the warning stops drawing the level's own ink, or the bar stops taking it.
        // The record's `.leaves` row tones the TEXT and the bar together, so the ink sits on the
        // row and the 3px bar inherits it through `bg-current` — the same bar and the same ink the
        // message draws for that level, which is what ties the two surfaces into one system.
        // Derived from the shipped map, not restated: a copy of the palette here would pass a
        // test that named `text-green-700` itself.
        it('draws the level’s own ink on the row, and the bar takes it', () => {
            const wrapper = at({ levels: LEVELS, level: 'public' });
            const row = wrapper.get('[data-slot="comment-external"]');

            expect(row.classes()).toEqual(expect.arrayContaining(toneInk('green').split(/\s+/)));
            expect(wrapper.get('[data-slot="comment-external-mark"]').classes()).toEqual(
                expect.arrayContaining(['w-[3px]', 'bg-current']),
            );

            // A narrower level takes its own ink, so the row is not painted one fixed colour.
            expect(
                at({ levels: [{ ...LEVELS[0]!, external: true }], level: 'private' })
                    .get('[data-slot="comment-external"]')
                    .classes(),
            ).toEqual(expect.arrayContaining(toneInk('purple').split(/\s+/)));
        });
    });

    describe('the box', () => {
        // Fails if: the editor keeps its own box, so the family draws two borders and two rings.
        // The record draws ONE box with the footer inside it, and `RichEditor` already draws that
        // box — so the composer takes it over and the editor gives it up through tailwind-merge.
        it('draws one box: the composer rings and the editor inside it draws no edge of its own', () => {
            const wrapper = at();

            expect(wrapper.get('[data-slot="comment-composer"]').classes()).toEqual(
                expect.arrayContaining([
                    'border',
                    // The resting edge of an active text field, which is the house rule. The
                    // record draws `--border` there; `docs/design/README.md` carries the figures.
                    'border-muted-foreground',
                    'focus-within:ring-2',
                    'focus-within:ring-offset-2',
                ]),
            );

            // The MERGED list is what the editor renders; a concatenated one would measure
            // nothing, because `cn()` is tailwind-merge and drops the loser.
            const editor = wrapper.get('[data-slot="rich-editor"]').classes();

            expect(editor).toContain('border-0');
            expect(editor).not.toContain('border');
            expect(editor).not.toContain('rounded-lg');
            expect(editor).not.toContain('focus-within:ring-2');
            // The fourth removal the comment on the template claims. It was the one left
            // unasserted, so the docblock named four merges while three were measured.
            expect(editor).not.toContain('focus-within:ring-offset-2');
        });

        // Fails if: the header band stops collapsing, leaving an empty strip above every editor.
        it('collapses the header band when nothing fills it', () => {
            expect(at().find('[data-slot="comment-composer-header"]').exists()).toBe(false);
            expect(
                at({}, { header: '<span data-testid="band" />' })
                    .get('[data-slot="comment-composer-header"]')
                    .isVisible(),
            ).toBe(true);
        });

        // Fails if: the hint slot stops being drawn, or leaves the footer.
        it('draws the hint slot inside the footer', () => {
            const wrapper = at({}, { hint: '<span data-testid="hint" />' });

            expect(
                wrapper.get('[data-testid="hint"]').element.closest('[data-slot="comment-footer"]'),
            ).not.toBeNull();
        });

        // Fails if: a second auto margin returns to this row. Two `ms-auto` among siblings of one
        // flex row do not both push right — the first takes the free space before the counter and
        // the second takes what is left before the button, which measured as a 112px hole where
        // this row's declared gap is 10px. jsdom lays nothing out, so the rule is asserted by
        // counting the auto margins the row renders and by where the send button sits inside
        // them, not by a geometry this environment cannot report. Both are taken with a limit and
        // without one, because the counter is the sibling the margin would most naturally sit on
        // and it draws nothing when there is no limit.
        it('pushes the count and the send right with ONE auto margin, limit or no limit', () => {
            for (const props of [{ levels: LEVELS, limit: 2000 }, { levels: LEVELS }]) {
                const wrapper = at(props);
                const footer = wrapper.get('[data-slot="comment-footer"]');
                const autos = footer.element.querySelectorAll('.ms-auto');

                expect(autos, JSON.stringify(props)).toHaveLength(1);
                expect(send(wrapper).classes()).not.toContain('ms-auto');
                expect(autos[0]?.contains(send(wrapper).element), JSON.stringify(props)).toBe(true);
            }
        });

        // Fails if: a composed component's own `data-slot` is overwritten by this family's
        // handle. `Button` ships `data-slot="button"` and `RichEditor` ships
        // `data-slot="rich-editor"`; both are styling hooks, not only test hooks. The three named
        // here are the three that ship one — `TextLimitCounter` has no `data-slot` of its own, so
        // there is nothing it could lose, and the title says three rather than "every composed
        // component", which is what it used to claim while checking these three.
        it('leaves the button, the editor and the switch their own data-slot', () => {
            const wrapper = at({ levels: LEVELS });

            expect(send(wrapper).attributes('data-slot')).toBe('button');
            expect(wrapper.find('[data-slot="rich-editor"]').exists()).toBe(true);
            expect(wrapper.get('[data-testid="comment-levels"]').attributes('role')).toBe(
                'radiogroup',
            );
        });
    });

    describe('counting and disabling', () => {
        // Fails if: the counter stops following the limit, or appears without one. The count is of
        // the HTML string, as the server measures it, so `<p>hi</p>` is nine characters.
        it('counts the HTML string against the limit, as the server does', () => {
            expect(at().find('[data-testid="text-limit-counter"]').exists()).toBe(false);

            const wrapper = at({ limit: 10, modelValue: '<p>hi</p>' });

            expect(wrapper.get('[data-testid="text-limit-counter"]').text()).toContain('9 / 10');
        });

        // Fails if: `disabled` stops reaching the controls, or `onSend` stops refusing while it
        // holds — which is a different claim from the attribute, and the only one that survives a
        // consumer who re-enables the button from a stylesheet or a browser extension.
        //
        // **The press is dispatched raw, not through `trigger`.** `trigger('click')` does nothing
        // at all on a disabled element, so a refusal measured through it is the DOM refusing, not
        // this component: the `props.disabled` arm of `onSend` would never run and removing it
        // would leave the case green. `dispatchEvent` goes straight to the listener Vue bound.
        //
        // There is no `opacity-50` assertion here. `Button`'s own base carries
        // `disabled:opacity-50` unconditionally, so reading it off a joined class list passes
        // whether this composer disables anything or not — and the place where it means
        // something is `Button.test.ts`, which asserts that exact class as a list member.
        it('disables the send button and the switch together, and refuses the press itself', async () => {
            const wrapper = at({ levels: LEVELS, disabled: true });

            expect(send(wrapper).attributes('disabled')).toBeDefined();
            expect(
                wrapper.get('[data-testid="comment-level-private"]').attributes('disabled'),
            ).toBeDefined();

            send(wrapper).element.dispatchEvent(new Event('click'));
            await wrapper.vm.$nextTick();

            expect(wrapper.emitted('submit')).toBeUndefined();

            // And the refusal does not spend the latch. `onSend` returns BEFORE latching, so a
            // composer that was pressed while disabled still sends on the first press after it
            // is enabled again; nothing else would release it here, because the draft never
            // changed and `busy` was never raised.
            await wrapper.setProps({ disabled: false });
            await send(wrapper).trigger('click');

            expect(wrapper.emitted('submit')).toHaveLength(1);
        });

        // Fails if: the button stops saying it is working, which is the only feedback a consumer
        // that passes `busy` gets for free.
        it('says it is sending while the consumer reports busy', () => {
            expect(send(at()).text()).toBe('Send');
            expect(send(at({ busy: true })).text()).toBe('Sending…');
        });
    });

    // Fails if: a registry read is replaced by a literal, or a prop override is dropped. The
    // English default is exactly the literal anyone would hard-code, so German is the only value
    // that cannot agree by coincidence — and the warning carries its level's label inside it.
    it('takes its copy from the registry, and lets props override it', async () => {
        const german = (props: Record<string, unknown> = {}) =>
            mount(
                defineComponent({
                    setup() {
                        provideUiLabels({
                            commentsSend: 'Senden',
                            commentsSending: 'Wird gesendet…',
                            commentsLevelName: 'Wer das lesen darf',
                            commentsExternalWarning:
                                'Verlässt das Haus. {label} sieht diesen Kommentar.',
                            commentsNoEscalation:
                                'Eine Antwort kann nicht weiter reichen als der Kommentar, auf den sie antwortet.',
                        });
                        return () => h(CommentComposer, { modelValue: '<p>hallo</p>', ...props });
                    },
                }),
                { attachTo: document.body },
            );

        expect(german().get('[data-testid="comment-send"]').text()).toBe('Senden');
        expect(german({ busy: true }).get('[data-testid="comment-send"]').text()).toBe(
            'Wird gesendet…',
        );
        expect(
            german({ levels: LEVELS })
                .get('[data-testid="comment-levels"]')
                .attributes('aria-label'),
        ).toBe('Wer das lesen darf');
        expect(
            german({ levels: LEVELS, level: 'public' })
                .get('[data-slot="comment-external"]')
                .text(),
        ).toBe('Verlässt das Haus. Everyone involved sieht diesen Kommentar.');
        expect(
            german({ levels: LEVELS, parentLevel: 'private' })
                .get('[data-slot="comment-no-escalation"]')
                .text(),
        ).toBe('Eine Antwort kann nicht weiter reichen als der Kommentar, auf den sie antwortet.');

        expect(german({ sendLabel: 'Abschicken' }).get('[data-testid="comment-send"]').text()).toBe(
            'Abschicken',
        );
        expect(
            german({ busy: true, sendingLabel: 'Läuft' })
                .get('[data-testid="comment-send"]')
                .text(),
        ).toBe('Läuft');
        expect(
            german({ levels: LEVELS, levelName: 'Sichtbarkeit' })
                .get('[data-testid="comment-levels"]')
                .attributes('aria-label'),
        ).toBe('Sichtbarkeit');
    });

    // Fails if: the editor's edits stop reaching the consumer, so nothing a reader types is kept.
    it('forwards the editor’s own edits', () => {
        const wrapper = at();

        wrapper.getComponent({ name: 'RichEditor' }).vm.$emit('update:modelValue', '<p>typed</p>');

        expect(wrapper.emitted('update:modelValue')).toEqual([['<p>typed</p>']]);
    });

    // Fails if: a consumer's class stops reaching the root, or stops winning the merge.
    it('merges a consumer’s class onto the root', () => {
        const root = at({ class: 'rounded-none' }).get('[data-slot="comment-composer"]');

        expect(root.classes()).toContain('rounded-none');
        expect(root.classes()).not.toContain('rounded-lg');
    });
});

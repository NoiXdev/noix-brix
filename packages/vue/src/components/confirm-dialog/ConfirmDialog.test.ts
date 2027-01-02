import { provideUiLabels } from '../../labels';
import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createCommentVNode, defineComponent, h, nextTick } from 'vue';
// The package barrel, not `./ConfirmDialog.vue`: this has to be the component a consumer mounts.
import { Button, ConfirmDialog } from '../../index';

/** reka teleports the content to the body, so assertions read the document. */
async function open(props: Record<string, unknown> = {}, attrs: Record<string, unknown> = {}) {
    const wrapper = mount(ConfirmDialog, {
        props: { open: true, title: 'Delete the repair job?', ...props },
        attrs,
        attachTo: document.body,
    });
    await flushPromises();

    return wrapper;
}

const confirmButton = () =>
    document.querySelector('[data-testid="confirm-dialog-confirm"]') as HTMLButtonElement;
const cancelButton = () =>
    document.querySelector('[data-testid="confirm-dialog-cancel"]') as HTMLButtonElement;

function pressEscape(): void {
    document.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
    );
}

describe('ConfirmDialog', () => {
    afterEach(() => {
        vi.restoreAllMocks();
        document.body.innerHTML = '';
    });

    // The width moved from a `class` override onto the `md` step; this pins that it is the same
    // width the dialog has always had.
    it('draws at the md step, narrower than a plain dialog', async () => {
        const wrapper = await open();

        const tokens = document
            .querySelector('[role="alertdialog"], [role="dialog"]')!
            .className.split(/\s+/);
        expect(tokens).toContain('max-w-md');
        expect(tokens).not.toContain('max-w-2xl');
        wrapper.unmount();
    });

    it('names what is about to happen, and to what', async () => {
        const wrapper = await open({
            subject: 'Job W-1042 · rear brake service · logged on 02.03.2026',
            description: 'This cannot be undone.',
        });

        expect(document.body.textContent).toContain('Delete the repair job?');
        expect(document.body.textContent).toContain('Job W-1042');
        expect(document.body.textContent).toContain('This cannot be undone.');
        wrapper.unmount();
    });

    /** A consequence the title cannot carry: what else goes with the record. */
    it('shows the warning band only when there is a warning', async () => {
        const without = await open();
        expect(document.querySelector('[data-testid="confirm-dialog-warning"]')).toBeNull();
        without.unmount();
        document.body.innerHTML = '';

        const withWarning = await open({ warning: 'The job notes are deleted with it.' });
        expect(
            document.querySelector('[data-testid="confirm-dialog-warning"]')?.textContent,
        ).toContain('The job notes are deleted with it.');
        withWarning.unmount();
    });

    /**
     * The caller closes it, not the dialog: a server refusal has to be able to keep it open and
     * say why, with the reader's decision still on screen.
     */
    it('asks the caller to act and leaves the closing to them', async () => {
        const wrapper = await open();

        confirmButton().click();
        await flushPromises();

        expect(wrapper.emitted('confirm')).toHaveLength(1);
        expect(wrapper.emitted('update:open')).toBeUndefined();
        wrapper.unmount();
    });

    // Two bare `.click()` calls in one tick: Vue re-renders on the next flush, so the caller's
    // `busy` cannot lock a button between them. A press that reports shuts out the next one for
    // 500 ms, or until the dialog closes or is opened again. Only the clock is faked, so the
    // flushes still run.
    describe('a double press', () => {
        beforeEach(() => {
            vi.useFakeTimers({ toFake: ['performance'] });
        });
        afterEach(() => {
            vi.useRealTimers();
        });

        it('reports the confirmation once', async () => {
            const wrapper = await open();

            confirmButton().click();
            confirmButton().click();
            await flushPromises();

            expect(wrapper.emitted('confirm')).toHaveLength(1);
            wrapper.unmount();
        });

        it('holds through a redraw of the dialog inside the window', async () => {
            const wrapper = await open();
            confirmButton().click();
            await flushPromises();

            // The parent draws something that reaches the dialog; a redraw does not end the window.
            await wrapper.setProps({ error: 'A job with parts on order cannot be deleted.' });
            vi.advanceTimersByTime(150);
            confirmButton().click();
            await flushPromises();

            expect(wrapper.emitted('confirm')).toHaveLength(1);
            wrapper.unmount();
        });

        it('reports again after the window, with the dialog open and nothing changed', async () => {
            const wrapper = await open();
            confirmButton().click();
            await flushPromises();

            vi.advanceTimersByTime(499);
            confirmButton().click();
            expect(wrapper.emitted('confirm')).toHaveLength(1);
            vi.advanceTimersByTime(600);
            confirmButton().click();
            await flushPromises();

            expect(wrapper.emitted('confirm')).toHaveLength(2);
            wrapper.unmount();
        });

        it('reports on the first press after the dialog is closed and opened again inside the window', async () => {
            const wrapper = await open();
            confirmButton().click();
            confirmButton().click();
            await flushPromises();

            await wrapper.setProps({ open: false });
            await flushPromises();
            await wrapper.setProps({ open: true });
            await flushPromises();
            confirmButton().click();
            await flushPromises();

            expect(wrapper.emitted('confirm')).toHaveLength(2);
            wrapper.unmount();
        });

        // Under `cancelWhileBusy`, Cancel abandons the request the Confirm started, so the window
        // that Confirm opened does not swallow it; a second Cancel is still one report.
        it('hears a Cancel inside the window under cancelWhileBusy while busy', async () => {
            const wrapper = await open({ cancelWhileBusy: true });
            confirmButton().click();
            await wrapper.setProps({ busy: true });
            await flushPromises();

            cancelButton().click();
            cancelButton().click();
            await flushPromises();

            expect(wrapper.emitted('confirm')).toHaveLength(1);
            expect(wrapper.emitted('update:open')).toEqual([[false]]);
            wrapper.unmount();
        });

        it('asks to close once for a double press on Cancel, and a confirm after it is not heard', async () => {
            const wrapper = await open();

            cancelButton().click();
            cancelButton().click();
            confirmButton().click();
            await flushPromises();

            expect(wrapper.emitted('update:open')).toEqual([[false]]);
            expect(wrapper.emitted('confirm')).toBeUndefined();
            wrapper.unmount();
        });
    });

    it('closes on cancel without acting', async () => {
        const wrapper = await open();

        cancelButton().click();
        await flushPromises();

        expect(wrapper.emitted('update:open')).toEqual([[false]]);
        expect(wrapper.emitted('confirm')).toBeUndefined();
        wrapper.unmount();
    });

    it('says why the server refused, and stays open', async () => {
        const wrapper = await open({
            error: 'A job with parts on order cannot be deleted.',
        });

        const error = document.querySelector('[data-testid="confirm-dialog-error"]');
        expect(error?.textContent).toContain('cannot be deleted');
        // A refusal that appears while the dialog is open has to be announced, not just drawn.
        expect(error?.getAttribute('role')).toBe('alert');
        expect(wrapper.emitted('update:open')).toBeUndefined();
        wrapper.unmount();
    });

    /**
     * Both, so a second click cannot send a second delete. The confirm button is busy, not
     * natively disabled, so the focus of the reader who pressed it stays on it.
     */
    it('locks both buttons while the action runs, the confirm one busy and focusable', async () => {
        const wrapper = await open({ busy: true, error: null });

        expect(confirmButton().disabled).toBe(false);
        expect(confirmButton().getAttribute('aria-disabled')).toBe('true');
        expect(confirmButton().getAttribute('aria-busy')).toBe('true');
        expect(confirmButton().hasAttribute('data-loading')).toBe(true);
        expect(confirmButton().querySelector('[data-slot="spinner"]')).not.toBeNull();
        expect(cancelButton().disabled).toBe(true);

        confirmButton().click();
        confirmButton().dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
        );
        await flushPromises();
        expect(wrapper.emitted('confirm')).toBeUndefined();
        wrapper.unmount();
    });

    describe('the focus after a refusal', () => {
        it('keeps it on the confirm button the reader pressed', async () => {
            const wrapper = await open();
            confirmButton().focus();
            await wrapper.setProps({ busy: true });
            await flushPromises();
            expect(document.activeElement).toBe(confirmButton());

            await wrapper.setProps({ busy: false, error: 'The server refused.' });
            await flushPromises();

            expect(document.activeElement).toBe(confirmButton());
            wrapper.unmount();
        });

        it('moves it back to the confirm button when it fell to the body', async () => {
            const wrapper = await open({ busy: true });
            (document.activeElement as HTMLElement | null)?.blur();
            expect(document.activeElement).toBe(document.body);

            await wrapper.setProps({ busy: false, error: 'The server refused.' });
            await flushPromises();

            expect(document.activeElement).toBe(confirmButton());
            wrapper.unmount();
        });

        it('leaves it where it moved inside the dialog', async () => {
            const wrapper = await open({ busy: true, cancelWhileBusy: true });
            cancelButton().focus();

            await wrapper.setProps({ busy: false, error: 'The server refused.' });
            await flushPromises();

            expect(document.activeElement).toBe(cancelButton());
            wrapper.unmount();
        });

        it('moves nothing when the work ends without a refusal', async () => {
            const wrapper = await open({ busy: true });
            (document.activeElement as HTMLElement | null)?.blur();

            await wrapper.setProps({ busy: false });
            await flushPromises();

            expect(document.activeElement).not.toBe(confirmButton());
            wrapper.unmount();
        });

        it('moves it to the confirm button from the panel itself', async () => {
            const wrapper = await open({ busy: true });
            const panel = document.querySelector<HTMLElement>('[role="dialog"]')!;
            panel.focus();
            expect(document.activeElement).toBe(panel);

            await wrapper.setProps({ busy: false, error: 'The server refused.' });
            await flushPromises();

            expect(document.activeElement).toBe(confirmButton());
            wrapper.unmount();
        });

        it('moves it back when the refusal arrives a tick after busy ends', async () => {
            const wrapper = await open({ busy: true });
            (document.activeElement as HTMLElement | null)?.blur();

            await wrapper.setProps({ busy: false });
            await flushPromises();
            expect(document.activeElement).not.toBe(confirmButton());
            await wrapper.setProps({ error: 'The server refused.' });
            await flushPromises();

            expect(document.activeElement).toBe(confirmButton());
            wrapper.unmount();
        });

        it('moves nothing for a busy that ends and starts again in one tick', async () => {
            const wrapper = await open({ busy: true });
            (document.activeElement as HTMLElement | null)?.blur();

            void wrapper.setProps({ busy: false, error: 'The server refused.' });
            await wrapper.setProps({ busy: true });
            await flushPromises();

            expect(document.activeElement).not.toBe(confirmButton());
            wrapper.unmount();
        });

        it('forgets a refusal that arrives after the dialog closed', async () => {
            const wrapper = await open({ busy: true, cancelWhileBusy: true });

            await wrapper.setProps({ open: false });
            await flushPromises();
            await wrapper.setProps({ busy: false, error: 'The server refused.' });
            await flushPromises();
            await wrapper.setProps({ open: true });
            await flushPromises();

            expect(document.activeElement).toBe(cancelButton());
            wrapper.unmount();
        });
    });

    describe('cancelWhileBusy', () => {
        it('keeps Cancel live while busy, and it asks to close', async () => {
            const wrapper = await open({ busy: true, cancelWhileBusy: true });

            expect(cancelButton().disabled).toBe(false);
            cancelButton().click();
            await flushPromises();

            expect(wrapper.emitted('update:open')).toEqual([[false]]);
            expect(wrapper.emitted('confirm')).toBeUndefined();
            wrapper.unmount();
        });

        it('lets Escape close it while busy', async () => {
            const wrapper = await open({ busy: true, cancelWhileBusy: true });

            pressEscape();
            await flushPromises();

            expect(wrapper.emitted('update:open')).toEqual([[false]]);
            wrapper.unmount();
        });

        it('lets a press outside close it while busy', async () => {
            const wrapper = await open({ busy: true, cancelWhileBusy: true });

            document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
            await flushPromises();

            expect(wrapper.emitted('update:open')).toEqual([[false]]);
            wrapper.unmount();
        });

        it('keeps the confirm button busy', async () => {
            const wrapper = await open({ busy: true, cancelWhileBusy: true });

            expect(confirmButton().getAttribute('aria-busy')).toBe('true');
            confirmButton().click();
            await flushPromises();

            expect(wrapper.emitted('confirm')).toBeUndefined();
            wrapper.unmount();
        });

        it('changes nothing while nothing runs', async () => {
            const wrapper = await open({ cancelWhileBusy: true });

            expect(cancelButton().disabled).toBe(false);
            expect(confirmButton().hasAttribute('aria-busy')).toBe(false);
            pressEscape();
            await flushPromises();

            expect(wrapper.emitted('update:open')).toEqual([[false]]);
            wrapper.unmount();
        });
    });

    it('does not let Escape or a press outside dismiss it while the action runs', async () => {
        const wrapper = await open({ busy: true });

        pressEscape();
        document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
        await flushPromises();

        expect(wrapper.emitted('update:open')).toBeUndefined();
        wrapper.unmount();
    });

    it('lets Escape dismiss it when nothing is running', async () => {
        const wrapper = await open();

        pressEscape();
        await flushPromises();

        expect(wrapper.emitted('update:open')).toEqual([[false]]);
        wrapper.unmount();
    });

    /**
     * The one that matters: Enter must not delete. reka focuses the first focusable element of
     * the content on its own, so the focus is placed explicitly and does not depend on where in
     * the markup the buttons happen to sit.
     */
    it('starts with the focus on Cancel, never on the destructive button', async () => {
        const wrapper = await open({ tone: 'danger', confirmLabel: 'Delete' });

        expect(document.activeElement).toBe(cancelButton());
        expect(document.activeElement).not.toBe(confirmButton());
        wrapper.unmount();
    });

    it('does not make the destructive action the default focus', async () => {
        // Both tones, with and without a description, and with the labels swapped for each
        // other's wording: nothing about the content may move the focus onto the confirm button.
        for (const props of [
            { tone: 'danger' },
            { tone: 'default' },
            { tone: 'danger', description: 'Parts on order are released.', subject: 'Job W-1042' },
            { tone: 'danger', confirmLabel: 'Cancel', cancelLabel: 'Delete' },
        ]) {
            const wrapper = await open(props);
            expect(document.activeElement, JSON.stringify(props)).not.toBe(confirmButton());
            expect(document.activeElement, JSON.stringify(props)).toBe(cancelButton());
            wrapper.unmount();
            document.body.innerHTML = '';
        }
    });

    /**
     * With no close cross, Cancel happens to be the first focusable element, so reka's own default
     * would land there too, and the focus assertions above cannot tell the difference. This one
     * can: the dialog has to take the opening focus itself, so that reordering the footer cannot
     * hand it to the destructive button.
     */
    it('takes the opening focus itself instead of leaving it to the first focusable element', async () => {
        let opening: Event | undefined;
        const wrapper = await open(
            { tone: 'danger' },
            {
                onOpenAutoFocus: (event: Event) => {
                    opening = event;
                },
            },
        );

        expect(opening).toBeDefined();
        expect(opening?.defaultPrevented).toBe(true);
        wrapper.unmount();
    });

    it('does not draw the close cross: the dialog is answered with its own buttons', async () => {
        const wrapper = await open();

        expect(document.querySelector('[data-testid="dialog-close"]')).toBeNull();
        expect(document.querySelectorAll('[data-testid="dialog-footer"] button')).toHaveLength(2);
        wrapper.unmount();
    });

    /** The house's own destructive variant, not a colour invented here. */
    it('marks the destructive button as destructive, and the neutral one not', async () => {
        const danger = await open({ tone: 'danger' });
        expect(confirmButton().getAttribute('data-variant')).toBe('destructive-solid');
        danger.unmount();
        document.body.innerHTML = '';

        const neutral = await open();
        expect(confirmButton().getAttribute('data-variant')).toBe('default');
        neutral.unmount();
    });

    /**
     * A destructive button that looks one way in a dialog and another on a page is what the
     * control-state recipe exists to prevent, so the confirm button is the house variant with
     * nothing added to it: its classes are exactly a bare solid destructive `Button`'s (stage 18,
     * F3-4).
     */
    it('draws the destructive button exactly as the variant does, with no colour of its own', async () => {
        const bare = mount(Button, { props: { variant: 'destructive-solid' }, attrs: {} });
        const danger = await open({ tone: 'danger' });
        const sorted = (list: string[]) => [...list].sort();
        expect(sorted(confirmButton().className.split(/\s+/).filter(Boolean))).toEqual(
            sorted(bare.classes()),
        );
        danger.unmount();
    });

    it('is an alert dialog when it is destructive, and a plain dialog when it is not', async () => {
        const danger = await open({ tone: 'danger' });
        expect(document.querySelector('[role="alertdialog"]')).not.toBeNull();
        danger.unmount();
        document.body.innerHTML = '';

        const neutral = await open();
        expect(document.querySelector('[role="alertdialog"]')).toBeNull();
        expect(document.querySelector('[role="dialog"]')).not.toBeNull();
        neutral.unmount();
    });

    it('is named by its title', async () => {
        const wrapper = await open({ tone: 'danger' });

        const dialog = document.querySelector('[role="alertdialog"]') as HTMLElement;
        const titleId = dialog.getAttribute('aria-labelledby') as string;
        expect(document.getElementById(titleId)?.textContent).toContain('Delete the repair job?');
        wrapper.unmount();
    });

    it('lets the caller word both buttons', async () => {
        const wrapper = await open({ confirmLabel: 'Switch', cancelLabel: 'Go back' });

        expect(confirmButton().textContent).toContain('Switch');
        expect(cancelButton().textContent).toContain('Go back');
        wrapper.unmount();
    });

    it('words both buttons from the label contract when the caller does not', async () => {
        const wrapper = await open();
        expect(confirmButton().textContent?.trim()).toBe('Confirm');
        expect(cancelButton().textContent?.trim()).toBe('Cancel');
        wrapper.unmount();
        document.body.innerHTML = '';

        // An application that supplies its own wording gets it without passing a prop.
        const Host = defineComponent({
            setup() {
                provideUiLabels({ confirm: 'Yes, delete it', cancel: 'Keep it' });
                return () => h(ConfirmDialog, { open: true, title: 'Delete?' });
            },
        });
        const hosted = mount(Host, { attachTo: document.body });
        await flushPromises();
        expect(confirmButton().textContent?.trim()).toBe('Yes, delete it');
        expect(cancelButton().textContent?.trim()).toBe('Keep it');
        hosted.unmount();
    });

    describe('progress while busy', () => {
        const bar = () =>
            document.querySelector('[data-slot="confirm-progress"]') as HTMLElement | null;
        const label = () => document.querySelector('[data-testid="confirm-progress-label"]');

        it('draws no line when the dialog is not busy', async () => {
            await open({ progress: 0.5, progressLabel: '19 of 38' });
            expect(bar()).toBeNull();
        });

        it('draws no line when busy without a progress', async () => {
            await open({ busy: true, progressLabel: '19 of 38' });
            expect(bar()).toBeNull();
        });

        it('draws an indeterminate bar for null and for NaN, with no value', async () => {
            for (const progress of [null, Number.NaN]) {
                document.body.innerHTML = '';
                await open({ busy: true, progress });
                expect(bar()?.getAttribute('role')).toBe('progressbar');
                expect(bar()?.hasAttribute('aria-valuenow')).toBe(false);
                expect(bar()?.innerHTML).toContain('animate-table-progress');
                expect(bar()?.innerHTML).toContain('motion-reduce:animate-none');
                expect(label()).toBeNull();
            }
        });

        it('draws a measured bar with its label, named by the title', async () => {
            await open({ busy: true, progress: 0.316, progressLabel: '12 of 38' });
            expect(bar()?.getAttribute('aria-valuenow')).toBe('32');
            expect(bar()?.getAttribute('aria-valuemin')).toBe('0');
            expect(bar()?.getAttribute('aria-valuemax')).toBe('100');
            expect(bar()?.getAttribute('aria-valuetext')).toBe('12 of 38');
            expect(bar()?.getAttribute('aria-label')).toBe('Delete the repair job?');
            expect(label()?.textContent?.trim()).toBe('12 of 38');
            // Tabular figures, so the count does not shift as it runs.
            expect(label()?.classList.contains('tabular-nums')).toBe(true);
            expect((bar()?.firstElementChild as HTMLElement).style.width).toBe('32%');
        });

        it('clamps a fraction outside 0 to 1', async () => {
            await open({ busy: true, progress: -2 });
            expect(bar()?.getAttribute('aria-valuenow')).toBe('0');
            document.body.innerHTML = '';
            await open({ busy: true, progress: 7 });
            expect(bar()?.getAttribute('aria-valuenow')).toBe('100');
        });

        it('sits after the refusal and before the footer', async () => {
            await open({ busy: true, progress: 0.5, error: 'No' });
            const err = document.querySelector('[data-testid="confirm-dialog-error"]') as Node;
            expect(err.compareDocumentPosition(bar() as Node)).toBe(
                Node.DOCUMENT_POSITION_FOLLOWING,
            );
            expect((bar() as Node).compareDocumentPosition(cancelButton())).toBe(
                Node.DOCUMENT_POSITION_FOLLOWING,
            );
        });
    });
    describe('a description with markup', () => {
        const describedText = () =>
            document.getElementById(
                document
                    .querySelector('[role="alertdialog"], [role="dialog"]')!
                    .getAttribute('aria-describedby') as string,
            )?.textContent;

        function openWithSlot(props: Record<string, unknown> = {}) {
            const wrapper = mount(ConfirmDialog, {
                props: { open: true, title: 'End this session?', ...props },
                slots: {
                    default: () => [h('strong', 'Front desk tablet'), ' is signed out right away.'],
                },
                attachTo: document.body,
            });
            return flushPromises().then(() => wrapper);
        }

        it("draws the slot in the description's box, in place of the description", async () => {
            const wrapper = await openWithSlot({ description: 'The tablet is signed out.' });
            const strong = document.querySelector('p.text-muted-foreground > strong')!;
            const box = strong.closest('p')!;

            expect(box.className).toBe('text-muted-foreground text-sm');
            expect(box.textContent?.trim()).toBe('Front desk tablet is signed out right away.');
            expect(document.body.textContent).not.toContain('The tablet is signed out.');
            wrapper.unmount();
        });

        it('reads the slot, the warning and the note as the description', async () => {
            const wrapper = await openWithSlot({
                warning: 'Unsaved notes on it are lost.',
                note: 'Change your password if you do not know it.',
            });

            expect(describedText()?.replace(/\s+/g, ' ').trim()).toBe(
                'Front desk tablet is signed out right away. Unsaved notes on it are lost. ' +
                    'Change your password if you do not know it.',
            );
            wrapper.unmount();
        });

        it('keeps the note in its own place below the slot', async () => {
            const wrapper = await openWithSlot({ note: 'Change your password.' });
            const box = document.querySelector('p.text-muted-foreground > strong')!.closest('p')!;
            const note = document.querySelector('[data-slot="confirm-dialog-note"]')!;

            expect(box.compareDocumentPosition(note)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
            wrapper.unmount();
        });

        it('draws no description box with neither the slot nor a description', async () => {
            const wrapper = await open();

            expect(document.querySelector('p.text-sm.text-muted-foreground')).toBeNull();
            wrapper.unmount();
        });

        // A `v-if` that is false leaves a comment in the slot; it is no description.
        it('counts a slot that draws nothing as absent', async () => {
            const wrapper = mount(ConfirmDialog, {
                props: { open: true, title: 'End this session?' },
                slots: { default: () => [createCommentVNode('v-if', true)] },
                attachTo: document.body,
            });
            await flushPromises();

            expect(document.querySelector('p.text-sm.text-muted-foreground')).toBeNull();
            expect(describedText()).toBe('End this session?');
            wrapper.unmount();
        });

        it('falls back to the description when the slot draws nothing', async () => {
            const wrapper = mount(ConfirmDialog, {
                props: {
                    open: true,
                    title: 'End this session?',
                    description: 'The tablet is signed out.',
                },
                slots: { default: () => [createCommentVNode('v-if', true)] },
                attachTo: document.body,
            });
            await flushPromises();

            expect(
                document.querySelector('p.text-sm.text-muted-foreground')?.textContent?.trim(),
            ).toBe('The tablet is signed out.');
            expect(describedText()).toBe('The tablet is signed out.');
            wrapper.unmount();
        });
    });

    describe('note', () => {
        // Fails if: the note is read twice on opening, or its change while open is not said.
        it('says a note that changes while the dialog is open, only when asked to', async () => {
            const live = () =>
                document.querySelector(
                    '[role="dialog"] [role="status"], [role="alertdialog"] [role="status"]',
                );
            const wrapper = mount(ConfirmDialog, {
                props: {
                    open: true,
                    title: 'Delete the jobs?',
                    note: 'Twelve jobs.',
                    announceNote: true,
                },
                attachTo: document.body,
            });
            await nextTick();
            const region = live();
            expect(region!.textContent).toBe('');
            await wrapper.setProps({ note: 'Nine jobs.' });
            expect(live()).toBe(region);
            expect(region!.textContent).toBe('Nine jobs.');
            await wrapper.setProps({ open: false });
            await wrapper.setProps({ open: true });
            await nextTick();
            expect(live()!.textContent).toBe('');
            await wrapper.setProps({ note: 'Eight jobs.', announceNote: false });
            expect(live()).toBeNull();
            wrapper.unmount();
        });

        const noteEl = () =>
            document.querySelector('[data-slot="confirm-dialog-note"]') as HTMLElement | null;
        const described = () =>
            document.getElementById(
                document
                    .querySelector('[role="alertdialog"], [role="dialog"]')!
                    .getAttribute('aria-describedby') as string,
            )?.textContent;

        it('draws a string as one paragraph behind a hidden info glyph', async () => {
            const wrapper = await open({ note: 'Change your password.' });
            const note = noteEl()!;
            expect(note.querySelectorAll('p')).toHaveLength(1);
            expect(note.querySelector('p')!.textContent?.trim()).toBe('Change your password.');
            const glyph = note.querySelector('svg')!;
            expect(glyph.getAttribute('aria-hidden')).toBe('true');
            expect(glyph.getAttribute('class')).toContain('size-3.5');
            expect(note.className).toContain('text-muted-foreground');
            expect(note.className).toContain('text-xs');
            wrapper.unmount();
        });

        it('draws a list as one paragraph per string', async () => {
            const wrapper = await open({ note: ['First.', 'Second.'] });
            const lines = [...noteEl()!.querySelectorAll('p')].map((p) => p.textContent?.trim());
            expect(lines).toEqual(['First.', 'Second.']);
            wrapper.unmount();
        });

        it('draws nothing for an empty string or an empty list', async () => {
            const a = await open({ note: '' });
            expect(noteEl()).toBeNull();
            a.unmount();
            document.body.innerHTML = '';
            const b = await open({ note: [] });
            expect(noteEl()).toBeNull();
            b.unmount();
        });

        it('sits after the warning and before the refusal, and is neutral in every tone', async () => {
            const wrapper = await open({
                tone: 'danger',
                warning: 'Parts are cancelled.',
                note: 'Tell the customer.',
                error: 'Refused.',
            });
            const order = [
                'confirm-dialog-warning',
                'confirm-dialog-note',
                'confirm-dialog-error',
            ].map((id) => document.querySelector(`[data-testid="${id}"], [data-slot="${id}"]`)!);
            expect(order[0]!.compareDocumentPosition(order[1]!)).toBe(
                Node.DOCUMENT_POSITION_FOLLOWING,
            );
            expect(order[1]!.compareDocumentPosition(order[2]!)).toBe(
                Node.DOCUMENT_POSITION_FOLLOWING,
            );
            expect(noteEl()!.className).not.toContain('destructive');
            wrapper.unmount();
        });

        it('is part of the dialog description, with the warning, in the order drawn', async () => {
            const wrapper = await open({
                description: 'Signs the tablet out.',
                warning: 'Parts are cancelled.',
                note: ['Tell the customer.', 'Check the bench.'],
            });
            expect(described()).toBe(
                'Signs the tablet out. Parts are cancelled. Tell the customer. Check the bench.',
            );
            wrapper.unmount();
            document.body.innerHTML = '';
            const bare = await open({ note: 'Only a note.' });
            expect(described()).toBe('Only a note.');
            bare.unmount();
            document.body.innerHTML = '';
            const none = await open({ note: '' });
            expect(described()).toBe('Delete the repair job?');
            none.unmount();
        });
    });
});

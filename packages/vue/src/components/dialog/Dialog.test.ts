import { provideUiLabels } from '../../labels';
import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';
// The package barrel, not `./Dialog.vue`: the slot test below has to mount what a consumer
// mounts. A slot that is tested through an inner file and never reaches the public export is
// the one Critical the previous slice shipped.
import {
    Button,
    DEFAULT_DIALOG_EDGE,
    DEFAULT_DIALOG_SIZE,
    Dialog,
    DIALOG_EDGES,
    DIALOG_SIZES,
    edgeTakesWidth,
    MenuContent,
    MenuItem,
    MenuRoot,
    MenuSub,
    MenuSubContent,
    MenuSubTrigger,
    MenuTrigger,
    DialogSurface as PublishedSurface,
    TOAST_HOST_ATTRIBUTE,
    type DialogEdge,
    type DialogSize,
} from '../../index';
import { DIALOG_EDGE_TRANSITION } from './dialogEdges';
import DialogSurface from './DialogSurface.vue';
import { DialogDescription, DialogTitle } from 'reka-ui';

/**
 * The tokens `DialogSurface` draws whatever the edge: the base every panel shares. One list, read
 * by the whole-class-set guard, the no-edge case and the edge-forwarding case, so none can drift.
 */
const BASE_SURFACE = [
    'fixed',
    'z-50',
    'max-h-[90vh]',
    'w-[95vw]',
    'bg-popover',
    'text-popover-foreground',
    'ring-foreground/10',
    'rounded-2xl',
    'shadow-xl',
    'ring-1',
    'focus:outline-none',
];
/** The centring a surface with no edge draws. */
const CENTRING = ['left-1/2', 'top-1/2', '-translate-x-1/2', '-translate-y-1/2'];
/** The default size step's width, the one a centred dialog carries. */
const DEFAULT_STEP = ['max-w-2xl'];
/** What a centred dialog carries: no edge, so no transition either. */
const CENTRED_SURFACE = [...BASE_SURFACE, ...CENTRING, ...DEFAULT_STEP];

// reka-ui's DialogContent emits this dev/test warning when its auto-generated
// `aria-describedby` references an element that was never rendered.
const MISSING_DESCRIPTION = 'Missing `Description`';

/** Reka moves focus back on a zero-delay timer once the content is gone. */
const afterFocusReturn = async (): Promise<void> => {
    await flushPromises();
    await new Promise((resolve) => setTimeout(resolve, 10));
    await flushPromises();
};

function pressEscape(): void {
    document.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
    );
}

describe('Dialog', () => {
    afterEach(() => {
        vi.restoreAllMocks();
        document.body.innerHTML = '';
    });

    it('puts fallthrough attributes on the content element', async () => {
        const wrapper = mount(Dialog, {
            props: { open: true, title: 'Job summary' },
            attrs: { 'data-testid': 'my-dialog' },
            slots: { default: '<p>Body</p>' },
            attachTo: document.body,
        });
        await flushPromises();
        const content = document.querySelector('[data-testid="my-dialog"]');
        expect(content?.getAttribute('role')).toBe('dialog');
        wrapper.unmount();
    });

    it('renders title, body and footer when open and hides them when closed', async () => {
        const wrapper = mount(Dialog, {
            props: { open: true, title: 'Job summary' },
            slots: { default: '<p>Body</p>', footer: '<button>Save</button>' },
            attachTo: document.body,
        });
        // reka-ui's DialogContent mounts via a Presence/Teleport pair that only
        // resolves after a reactivity flush, not synchronously with mount().
        await flushPromises();
        // reka-ui teleports to body — assert against document, not the wrapper.
        expect(document.body.textContent).toContain('Job summary');
        expect(document.body.textContent).toContain('Body');
        expect(document.body.textContent).toContain('Save');

        await wrapper.setProps({ open: false });
        // usePresence's internal watcher awaits its own nextTick before unmounting.
        await flushPromises();
        expect(document.body.textContent).not.toContain('Body');
        wrapper.unmount();
    });

    it('draws no footer row when the footer slot is empty', async () => {
        const wrapper = mount(Dialog, {
            props: { open: true, title: 'No footer' },
            slots: { default: '<p>Body</p>' },
            attachTo: document.body,
        });
        await flushPromises();
        expect(document.querySelector('[data-testid="dialog-footer"]')).toBeNull();
        wrapper.unmount();
    });

    it('forwards closeAutoFocus, so a caller can choose where the focus lands', async () => {
        const opener = document.createElement('button');
        document.body.appendChild(opener);
        opener.focus();
        const wrapper = mount(Dialog, {
            props: { open: true, title: 'Job summary' },
            slots: { default: '<p>Body</p>' },
            attachTo: document.body,
        });
        await flushPromises();

        await wrapper.setProps({ open: false });
        await afterFocusReturn();

        expect(wrapper.emitted('closeAutoFocus')).toHaveLength(1);
        wrapper.unmount();
    });

    it('forwards openAutoFocus, so a caller can put the focus on the way out', async () => {
        const wrapper = mount(Dialog, {
            props: { open: true, title: 'Delete the job?' },
            slots: { default: '<p>Body</p>' },
            attachTo: document.body,
        });
        await flushPromises();
        expect(wrapper.emitted('openAutoFocus')).toHaveLength(1);
        wrapper.unmount();
    });

    it('does not log reka’s "Missing Description" warning when no description is given', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const wrapper = mount(Dialog, {
            props: { open: true, title: 'No description' },
            slots: { default: '<p>Body</p>' },
            attachTo: document.body,
        });
        await flushPromises();

        const content = document.querySelector('[role="dialog"]');
        // aria-describedby is cleared so reka's warning never fires and nothing dangles.
        expect(content?.hasAttribute('aria-describedby')).toBe(false);
        expect(warn.mock.calls.some((args) => String(args[0]).includes(MISSING_DESCRIPTION))).toBe(
            false,
        );

        wrapper.unmount();
    });

    it('wires an accessible description from the `description` prop and stays warning-free', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const wrapper = mount(Dialog, {
            props: { open: true, title: 'Described', description: 'A short description.' },
            slots: { default: '<p>Body</p>' },
            attachTo: document.body,
        });
        await flushPromises();

        const content = document.querySelector('[role="dialog"]');
        const describedBy = content?.getAttribute('aria-describedby');
        expect(describedBy).toBeTruthy();

        const description = describedBy ? document.getElementById(describedBy) : null;
        expect(description?.textContent).toContain('A short description.');
        expect(warn.mock.calls.some((args) => String(args[0]).includes(MISSING_DESCRIPTION))).toBe(
            false,
        );

        wrapper.unmount();
    });

    it('renders a custom description via the `description` slot', async () => {
        const wrapper = mount(Dialog, {
            props: { open: true, title: 'Slotted' },
            slots: {
                default: '<p>Body</p>',
                description: '<span>Description from the slot</span>',
            },
            attachTo: document.body,
        });
        await flushPromises();

        const content = document.querySelector('[role="dialog"]');
        const describedBy = content?.getAttribute('aria-describedby');
        const description = describedBy ? document.getElementById(describedBy) : null;
        expect(description?.textContent).toContain('Description from the slot');

        wrapper.unmount();
    });

    describe('the close button', () => {
        it('is named from the label contract when no closeLabel is given', async () => {
            const wrapper = mount(Dialog, {
                props: { open: true, title: 'Default' },
                slots: { default: '<p>Body</p>' },
                attachTo: document.body,
            });
            await flushPromises();

            const close = document.querySelector('[data-testid="dialog-close"]');
            expect(close?.getAttribute('aria-label')).toBe('Close');

            wrapper.unmount();
        });

        it('takes its name from a host that provides the contract', async () => {
            const host = defineComponent({
                setup() {
                    provideUiLabels({ close: 'Shut this window' });
                    return () =>
                        h(Dialog, { open: true, title: 'Provided' }, { default: () => 'Body' });
                },
            });
            const wrapper = mount(host, { attachTo: document.body });
            await flushPromises();

            const close = document.querySelector('[data-testid="dialog-close"]');
            expect(close?.getAttribute('aria-label')).toBe('Shut this window');

            wrapper.unmount();
        });

        it('renders a caller-supplied closeLabel as the aria-label', async () => {
            const wrapper = mount(Dialog, {
                props: { open: true, title: 'Custom', closeLabel: 'Dismiss' },
                slots: { default: '<p>Body</p>' },
                attachTo: document.body,
            });
            await flushPromises();

            const close = document.querySelector('[data-testid="dialog-close"]');
            expect(close?.getAttribute('aria-label')).toBe('Dismiss');

            wrapper.unmount();
        });

        it('draws its own cross, and lets a consumer replace it through `close-icon`', async () => {
            const plain = mount(Dialog, {
                props: { open: true, title: 'Plain' },
                slots: { default: '<p>Body</p>' },
                attachTo: document.body,
            });
            await flushPromises();
            const drawn = document.querySelector('[data-testid="dialog-close"]');
            expect(drawn?.querySelector('svg')).not.toBeNull();
            plain.unmount();
            await flushPromises();

            const custom = mount(Dialog, {
                props: { open: true, title: 'Custom' },
                slots: {
                    default: '<p>Body</p>',
                    'close-icon': '<b data-testid="mine">x</b>',
                },
                attachTo: document.body,
            });
            await flushPromises();
            const replaced = document.querySelector('[data-testid="dialog-close"]');
            expect(replaced?.querySelector('[data-testid="mine"]')).not.toBeNull();
            expect(replaced?.querySelector('svg')).toBeNull();
            custom.unmount();
        });

        it('carries the control-state recipe: a full-strength ring on a background gap', async () => {
            const wrapper = mount(Dialog, {
                props: { open: true, title: 'Recipe' },
                slots: { default: '<p>Body</p>' },
                attachTo: document.body,
            });
            await flushPromises();
            const classes = [
                ...(document.querySelector('[data-testid="dialog-close"]')?.classList ?? []),
            ];
            expect(classes).toContain('focus-visible:ring-2');
            expect(classes).toContain('focus-visible:ring-ring');
            expect(classes).toContain('focus-visible:ring-offset-2');
            expect(classes).toContain('focus-visible:ring-offset-background');
            expect(classes.some((token) => /ring-ring\/\d/.test(token))).toBe(false);
            wrapper.unmount();
        });

        // CLAUDE.md, "Focus": the gap costs 4px of room and a clipping ancestor takes it away,
        // so a family that puts a focusable control inside anything scrollable owes the same 4px
        // the scrolling tab list pays. The body is `overflow-y-auto`, and a scrolling axis makes
        // the other clip too. Measured on the playground, on a field at the top of the long-body
        // demo: before this was paid the halo was cut **4px on the left and 4px on the right** —
        // the whole ring, gap included — and after it the halo reaches the clip exactly, with the
        // field itself in the same place to the pixel (188 to 812 either way).
        it('pays the focus ring the 4px its scrolling body clips, and moves nothing', async () => {
            const wrapper = mount(Dialog, {
                props: { open: true, title: 'Scrolling' },
                slots: { default: '<input data-testid="field" />' },
                attachTo: document.body,
            });
            await flushPromises();

            const field = document.querySelector('[data-testid="field"]')!;
            const body = field.parentElement!;
            const classes = [...body.classList];
            expect(classes).toContain('overflow-y-auto');
            expect(classes).toContain('p-1');
            expect(classes).toContain('-m-1');
            wrapper.unmount();
        });
    });

    describe('colour', () => {
        it('names roles for the panel, and keeps the scrim a recorded fixed swatch', async () => {
            const wrapper = mount(Dialog, {
                props: { open: true, title: 'Colour' },
                slots: { default: '<p>Body</p>', footer: '<button>Save</button>' },
                attachTo: document.body,
            });
            await flushPromises();

            const panel = document.querySelector('[role="dialog"]')!;
            expect([...panel.classList]).toEqual(
                expect.arrayContaining(['bg-popover', 'text-popover-foreground']),
            );
            const scrim = document.querySelector('[data-testid="dialog-overlay"]')!;
            expect([...scrim.classList]).toContain('bg-black/40');

            // Everything else the dialog draws is a role: no ramp rung and no fixed hue
            // outside the scrim. The close button is inside this check, `Button` recipe and
            // glyph included.
            const full = document.body.innerHTML;
            const rest = full.replace(scrim.outerHTML, '');
            // A `replace` that matches nothing is a silent no-op, so say it removed something.
            expect(rest.length).toBeLessThan(full.length);
            expect(rest).not.toContain('bg-black');
            expect(rest).not.toMatch(
                /\b(?:bg|text|ring|border)-(?:white|black|gray|slate|zinc|teal|emerald)/,
            );

            // No `dark:` restatement. The close button is `Button`, which owns its own `dark:`
            // variants, so it is held to a bare `Button` of the same variant and size rather
            // than excluded: whatever the dialog adds on top must carry none.
            const tokens = (el: Element): string[] => [...el.classList];
            const darkOf = (el: Element): string[] => tokens(el).filter((t) => t.includes('dark:'));
            const close = document.querySelector('[data-testid="dialog-close"]')!;
            const bare = mount(Button, { props: { variant: 'ghost', size: 'icon-sm' } });
            const baseline = darkOf(bare.element);
            bare.unmount();
            expect(baseline.length).toBeGreaterThan(0);
            for (const token of darkOf(close)) {
                expect(baseline, `close button: ${token}`).toContain(token);
            }
            const panelEls = [panel, ...panel.querySelectorAll('*')].filter(
                (el) => el !== close && !close.contains(el),
            );
            for (const el of panelEls) {
                expect(darkOf(el), el.tagName).toEqual([]);
            }
            // The default glyph is not a Button recipe: nothing in it may carry a `dark:`.
            for (const el of close.querySelectorAll('*')) {
                expect(darkOf(el), el.tagName).toEqual([]);
            }
            wrapper.unmount();
        });
    });

    describe('the accessible name', () => {
        const warnings = () => vi.spyOn(console, 'warn').mockImplementation(() => {});
        const titleWarnings = (spy: ReturnType<typeof warnings>) =>
            spy.mock.calls.filter((args) => String(args[0]).includes('requires a title'));

        it('takes it from the title prop', async () => {
            const wrapper = mount(Dialog, {
                props: { open: true, title: 'Job summary' },
                attachTo: document.body,
            });
            await flushPromises();
            const dialog = document.querySelector('[role="dialog"]')!;
            const labelledBy = dialog.getAttribute('aria-labelledby')!;
            expect(document.getElementById(labelledBy)?.textContent).toContain('Job summary');
            wrapper.unmount();
        });

        it('takes it from a title slot, which can hold a glyph', async () => {
            const wrapper = mount(Dialog, {
                props: { open: true },
                slots: { title: '<b data-testid="glyph">!</b> Delete the job' },
                attachTo: document.body,
            });
            await flushPromises();
            const dialog = document.querySelector('[role="dialog"]')!;
            const named = document.getElementById(dialog.getAttribute('aria-labelledby')!);
            expect(named?.querySelector('[data-testid="glyph"]')).not.toBeNull();
            expect(named?.textContent).toContain('Delete the job');
            wrapper.unmount();
        });

        it('takes it from an aria-label attribute, without either warning', async () => {
            const spy = warnings();
            const wrapper = mount(Dialog, {
                props: { open: true },
                attrs: { 'aria-label': 'Quick view' },
                attachTo: document.body,
            });
            await flushPromises();
            const dialog = document.querySelector('[role="dialog"]')!;
            const named = document.getElementById(dialog.getAttribute('aria-labelledby')!);
            expect(named?.textContent).toBe('Quick view');
            expect(titleWarnings(spy)).toHaveLength(0);
            expect(spy.mock.calls.some((args) => String(args[0]).includes('DialogTitle'))).toBe(
                false,
            );
            wrapper.unmount();
        });

        // The warning waits a grace period and looks again, so a title that arrives after the
        // dialog opens (loaded from an API) does not provoke a false alarm.
        const GRACE = 1500;
        const fake = () => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });

        it('warns once when none of the three resolves', async () => {
            fake();
            const spy = warnings();
            const wrapper = mount(Dialog, {
                props: { open: true },
                slots: { default: '<p>Body</p>' },
                attachTo: document.body,
            });
            await vi.advanceTimersByTimeAsync(GRACE);
            expect(titleWarnings(spy)).toHaveLength(1);
            expect(String(titleWarnings(spy)[0]?.[0])).toContain('aria-label');
            await vi.advanceTimersByTimeAsync(GRACE * 3);
            expect(titleWarnings(spy)).toHaveLength(1);
            wrapper.unmount();
            vi.useRealTimers();
        });

        it('does not warn about a title that arrives after the dialog opened', async () => {
            fake();
            const spy = warnings();
            const wrapper = mount(Dialog, { props: { open: true }, attachTo: document.body });
            await vi.advanceTimersByTimeAsync(100);
            await wrapper.setProps({ title: 'Loaded later' });
            await vi.advanceTimersByTimeAsync(GRACE * 2);
            expect(titleWarnings(spy)).toHaveLength(0);
            wrapper.unmount();
            vi.useRealTimers();
        });

        it('does not warn when it closes before the grace is up', async () => {
            fake();
            const spy = warnings();
            const wrapper = mount(Dialog, { props: { open: false }, attachTo: document.body });
            await wrapper.setProps({ open: true });
            await wrapper.setProps({ open: false });
            await vi.advanceTimersByTimeAsync(GRACE * 2);
            expect(titleWarnings(spy)).toHaveLength(0);
            wrapper.unmount();
            vi.useRealTimers();
        });

        it('warns when it opens without a name, not while closed', async () => {
            fake();
            const spy = warnings();
            const wrapper = mount(Dialog, { props: { open: false }, attachTo: document.body });
            await vi.advanceTimersByTimeAsync(GRACE * 2);
            expect(titleWarnings(spy)).toHaveLength(0);
            await wrapper.setProps({ open: true });
            await vi.advanceTimersByTimeAsync(GRACE);
            expect(titleWarnings(spy)).toHaveLength(1);
            wrapper.unmount();
            vi.useRealTimers();
        });

        it('lets the title prop win over an aria-label passed with it', async () => {
            const wrapper = mount(Dialog, {
                props: { open: true, title: 'The title' },
                attrs: { 'aria-label': 'The label' },
                attachTo: document.body,
            });
            await flushPromises();
            const dialog = document.querySelector('[role="dialog"]')!;
            const named = document.getElementById(dialog.getAttribute('aria-labelledby')!);
            expect(named?.textContent).toContain('The title');
            expect(document.body.textContent).not.toContain('The label');
            wrapper.unmount();
        });
    });

    describe('the confirm-dialog needs', () => {
        it('keeps a consumer role="alertdialog" over reka’s own role', async () => {
            const wrapper = mount(Dialog, {
                props: { open: true, title: 'Delete the job?' },
                attrs: { role: 'alertdialog' },
                attachTo: document.body,
            });
            await flushPromises();
            expect(document.querySelector('[role="alertdialog"]')).not.toBeNull();
            expect(document.querySelector('[role="dialog"]')).toBeNull();
            wrapper.unmount();
        });

        it('still closes on a press outside with hideClose, so a confirm pairs it with persistent', async () => {
            const wrapper = mount(Dialog, {
                props: { open: true, title: 'Delete the job?', hideClose: true },
                attachTo: document.body,
            });
            await flushPromises();
            document.body.dispatchEvent(
                new MouseEvent('pointerdown', { bubbles: true, button: 0 }),
            );
            await flushPromises();
            expect(wrapper.emitted('update:open')).toEqual([[false]]);
            wrapper.unmount();

            const held = mount(Dialog, {
                props: { open: true, title: 'Delete the job?', hideClose: true, persistent: true },
                attachTo: document.body,
            });
            await flushPromises();
            document.body.dispatchEvent(
                new MouseEvent('pointerdown', { bubbles: true, button: 0 }),
            );
            pressEscape();
            await flushPromises();
            expect(held.emitted('update:open')).toBeUndefined();
            held.unmount();
        });

        it('draws no close button with hideClose, and Escape still closes', async () => {
            const wrapper = mount(Dialog, {
                props: { open: true, title: 'Delete the job?', hideClose: true },
                attachTo: document.body,
            });
            await flushPromises();
            expect(document.querySelector('[data-testid="dialog-close"]')).toBeNull();
            pressEscape();
            await flushPromises();
            expect(wrapper.emitted('update:open')).toEqual([[false]]);
            wrapper.unmount();
        });
    });

    describe('aria-describedby', () => {
        it('keeps a consumer’s own aria-describedby when there is no description, at the cost of reka’s warning', async () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            const note = document.createElement('p');
            note.id = 'my-note';
            document.body.appendChild(note);
            const wrapper = mount(Dialog, {
                props: { open: true, title: 'Own' },
                attrs: { 'aria-describedby': 'my-note' },
                attachTo: document.body,
            });
            await flushPromises();
            expect(
                document.querySelector('[role="dialog"]')?.getAttribute('aria-describedby'),
            ).toBe('my-note');
            // Documented consequence: reka reads that attribute off the content element and
            // looks for its own description, which is not there.
            expect(
                warn.mock.calls.some((args) => String(args[0]).includes(MISSING_DESCRIPTION)),
            ).toBe(true);
            wrapper.unmount();
        });

        it('wires a description slot that appears after the first render', async () => {
            const withDescription = ref(false);
            const host = defineComponent({
                setup() {
                    return () =>
                        h(
                            Dialog,
                            { open: true, title: 'Late' },
                            withDescription.value
                                ? { default: () => 'Body', description: () => 'Added later' }
                                : { default: () => 'Body' },
                        );
                },
            });
            const wrapper = mount(host, { attachTo: document.body });
            await flushPromises();
            expect(
                document.querySelector('[role="dialog"]')?.hasAttribute('aria-describedby'),
            ).toBe(false);
            withDescription.value = true;
            await flushPromises();
            const id = document.querySelector('[role="dialog"]')?.getAttribute('aria-describedby');
            expect(id ? document.getElementById(id)?.textContent : null).toContain('Added later');
            wrapper.unmount();
        });
    });

    it('exports the toast host attribute for the toast to import', () => {
        expect(TOAST_HOST_ATTRIBUTE).toBe('data-toast-host');
    });

    describe('outside interaction', () => {
        function pointerDown(target: Element): void {
            // jsdom has no PointerEvent; reka only reads type, target and button.
            target.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0 }));
        }

        it('closes on a pointer-down outside', async () => {
            const outside = document.createElement('div');
            document.body.appendChild(outside);
            const wrapper = mount(Dialog, {
                props: { open: true, title: 'Outside' },
                slots: { default: '<p>Body</p>' },
                attachTo: document.body,
            });
            await flushPromises();

            pointerDown(outside);
            await flushPromises();

            expect(wrapper.emitted('update:open')).toEqual([[false]]);
            wrapper.unmount();
        });

        it('stays open when the pointer goes down inside a toast host', async () => {
            const host = document.createElement('div');
            host.setAttribute(TOAST_HOST_ATTRIBUTE, '');
            const close = document.createElement('button');
            host.appendChild(close);
            document.body.appendChild(host);
            const wrapper = mount(Dialog, {
                props: { open: true, title: 'With a toast' },
                slots: { default: '<p>Body</p>' },
                attachTo: document.body,
            });
            await flushPromises();

            pointerDown(close);
            await flushPromises();

            expect(wrapper.emitted('update:open')).toBeUndefined();
            expect(document.body.textContent).toContain('Body');
            wrapper.unmount();
        });

        describe('persistent', () => {
            it('closes on Escape without it', async () => {
                const wrapper = mount(Dialog, {
                    props: { open: true, title: 'Normal' },
                    attachTo: document.body,
                });
                await flushPromises();

                pressEscape();
                await flushPromises();

                expect(wrapper.emitted('update:open')).toEqual([[false]]);
                wrapper.unmount();
            });

            it('stays open on a pointer-down outside and on Escape', async () => {
                const outside = document.createElement('div');
                document.body.appendChild(outside);
                const wrapper = mount(Dialog, {
                    props: { open: true, title: 'Stays', persistent: true },
                    attachTo: document.body,
                });
                await flushPromises();

                outside.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0 }));
                pressEscape();
                await flushPromises();

                expect(wrapper.emitted('update:open')).toBeUndefined();
                wrapper.unmount();
            });

            it('still closes with the X', async () => {
                const wrapper = mount(Dialog, {
                    props: { open: true, title: 'Stays', persistent: true },
                    attachTo: document.body,
                });
                await flushPromises();

                (document.querySelector('[data-testid="dialog-close"]') as HTMLElement).click();
                await flushPromises();

                expect(wrapper.emitted('update:open')).toEqual([[false]]);
                wrapper.unmount();
            });
        });
    });

    // Two dialogs open at once, the second opened from a button inside the first. No upstream
    // suite drives this and a person meets it: a confirm on top of an edit form. The things
    // that can go wrong are two, and different — Escape reaching both layers, and the focus
    // being handed to the wrong opener on the way out.
    it('closes only the innermost dialog on Escape, and returns focus to its own trigger', async () => {
        const host = defineComponent({
            setup() {
                const outer = ref(false);
                const inner = ref(false);
                return () =>
                    h('div', [
                        h(
                            'button',
                            { 'data-testid': 'outer-trigger', onClick: () => (outer.value = true) },
                            'Open outer',
                        ),
                        h(
                            Dialog,
                            {
                                open: outer.value,
                                title: 'Outer',
                                'onUpdate:open': (v: boolean) => (outer.value = v),
                                'data-testid': 'outer',
                            },
                            {
                                default: () => [
                                    h(
                                        'button',
                                        {
                                            'data-testid': 'inner-trigger',
                                            onClick: () => (inner.value = true),
                                        },
                                        'Open inner',
                                    ),
                                    h(
                                        Dialog,
                                        {
                                            open: inner.value,
                                            title: 'Inner',
                                            'onUpdate:open': (v: boolean) => (inner.value = v),
                                            'data-testid': 'inner',
                                        },
                                        { default: () => 'Inner body' },
                                    ),
                                ],
                            },
                        ),
                    ]);
            },
        });
        const wrapper = mount(host, { attachTo: document.body });
        const byId = (id: string): HTMLElement | null =>
            document.querySelector(`[data-testid="${id}"]`);

        const outerTrigger = byId('outer-trigger')!;
        outerTrigger.focus();
        outerTrigger.click();
        await afterFocusReturn();
        expect(byId('outer')).not.toBeNull();

        const innerTrigger = byId('inner-trigger')!;
        innerTrigger.focus();
        innerTrigger.click();
        await afterFocusReturn();
        expect(byId('inner')).not.toBeNull();
        expect(byId('outer')).not.toBeNull();

        // Escape once: the inner one goes, the outer one stays, and the focus goes back to
        // the button that opened the inner one — not to the outer dialog's own opener.
        pressEscape();
        await afterFocusReturn();
        expect(byId('inner')).toBeNull();
        expect(byId('outer')).not.toBeNull();
        expect(document.activeElement).toBe(innerTrigger);
        expect(document.activeElement).not.toBe(outerTrigger);

        // Escape again: now the outer one goes, and the focus returns to its own opener.
        pressEscape();
        await afterFocusReturn();
        expect(byId('outer')).toBeNull();
        expect(document.activeElement).toBe(outerTrigger);

        wrapper.unmount();
    });
});

describe('DialogSurface', () => {
    afterEach(() => {
        vi.restoreAllMocks();
        document.body.innerHTML = '';
    });

    const content = (): HTMLElement => document.querySelector<HTMLElement>('[role="dialog"]')!;
    const titled = defineComponent({
        components: { DialogSurface, DialogTitle },
        props: { extra: { type: Object, default: () => ({}) } },
        template:
            '<DialogSurface :open="true" v-bind="extra"><DialogTitle>Named</DialogTitle><p data-testid="slot-child">Hi</p></DialogSurface>',
    });

    it('is published from the package barrel, and is the component the dialog composes', () => {
        expect(PublishedSurface).toBe(DialogSurface);
    });

    it('draws the panel and the scrim, and nothing else', async () => {
        const wrapper = mount(titled, { attachTo: document.body });
        await flushPromises();
        expect(document.querySelector('[data-testid="dialog-overlay"]')).not.toBeNull();
        const classes = content().className.split(/\s+/);
        expect(classes.filter((c) => /^(p|px|py|pt|pb|pl|pr)-/.test(c))).toEqual([]);
        expect(classes).not.toContain('grid');
        expect(classes.filter((c) => /^(gap|grid-rows)/.test(c))).toEqual([]);
        expect(document.querySelector('[data-testid="slot-child"]')?.parentElement).toBe(content());
        wrapper.unmount();
    });

    it('names itself from `label` as a visually hidden title', async () => {
        const wrapper = mount(DialogSurface, {
            props: { open: true, label: 'Search' },
            slots: { default: '<p>Body</p>' },
            attachTo: document.body,
        });
        await flushPromises();
        const labelledby = content().getAttribute('aria-labelledby');
        const title = labelledby ? document.getElementById(labelledby) : null;
        expect(title?.textContent).toBe('Search');
        expect(title?.classList.contains('sr-only')).toBe(true);
        wrapper.unmount();
    });

    it('keeps a persistent surface open against Escape and a press outside', async () => {
        const outside = document.createElement('div');
        document.body.appendChild(outside);
        const wrapper = mount(DialogSurface, {
            props: { open: true, label: 'Stays', persistent: true },
            attachTo: document.body,
        });
        await flushPromises();
        outside.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0 }));
        pressEscape();
        await flushPromises();
        expect(wrapper.emitted('update:open')).toBeUndefined();
        wrapper.unmount();
    });

    it('closes on Escape when not persistent', async () => {
        const wrapper = mount(DialogSurface, {
            props: { open: true, label: 'Goes' },
            attachTo: document.body,
        });
        await flushPromises();
        pressEscape();
        await flushPromises();
        expect(wrapper.emitted('update:open')).toEqual([[false]]);
        wrapper.unmount();
    });

    // The positive control for the two cases around it: a press outside, driven the way the
    // `Dialog` cases drive it, does close a plain surface. Without it a surface that never
    // listened would pass both the persistent case and the toast-host case.
    it('closes on a press outside when not persistent', async () => {
        const outside = document.createElement('div');
        document.body.appendChild(outside);
        const wrapper = mount(DialogSurface, {
            props: { open: true, label: 'Goes' },
            attachTo: document.body,
        });
        await flushPromises();
        outside.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0 }));
        await flushPromises();
        expect(wrapper.emitted('update:open')).toEqual([[false]]);
        wrapper.unmount();
    });

    it('does not close when the press lands inside the toast host', async () => {
        const host = document.createElement('div');
        host.setAttribute(TOAST_HOST_ATTRIBUTE, '');
        const close = document.createElement('button');
        host.appendChild(close);
        document.body.appendChild(host);
        const wrapper = mount(DialogSurface, {
            props: { open: true, label: 'With a toast' },
            attachTo: document.body,
        });
        await flushPromises();
        close.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0 }));
        await flushPromises();
        expect(wrapper.emitted('update:open')).toBeUndefined();
        wrapper.unmount();
    });

    it('lets a caller class win over the surface width', async () => {
        const wrapper = mount(DialogSurface, {
            props: { open: true, label: 'Narrow', class: 'max-w-sm' },
            attachTo: document.body,
        });
        await flushPromises();
        const classes = content().className.split(/\s+/);
        expect(classes).toContain('max-w-sm');
        expect(classes).not.toContain('max-w-2xl');
        wrapper.unmount();
    });

    it('keeps reka’s description link by default and clears it when `described` is false', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const described = mount(DialogSurface, {
            props: { open: true, label: 'Described' },
            slots: { default: '<DialogDescription>About</DialogDescription>' },
            global: { components: { DialogDescription } },
            attachTo: document.body,
        });
        await flushPromises();
        const id = content().getAttribute('aria-describedby');
        expect(id ? document.getElementById(id)?.textContent : null).toBe('About');
        described.unmount();
        document.body.innerHTML = '';

        const bare = mount(DialogSurface, {
            props: { open: true, label: 'Bare', described: false },
            attachTo: document.body,
        });
        await flushPromises();
        expect(content().hasAttribute('aria-describedby')).toBe(false);
        expect(warn.mock.calls.flat().join('\n')).not.toContain(MISSING_DESCRIPTION);
        bare.unmount();
    });

    it('warns, rather than unlinking in silence, when a surface forgets `described`', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const wrapper = mount(DialogSurface, {
            props: { open: true, label: 'Forgot' },
            attachTo: document.body,
        });
        await flushPromises();
        expect(content().hasAttribute('aria-describedby')).toBe(true);
        expect(warn.mock.calls.flat().join('\n')).toContain(MISSING_DESCRIPTION);
        wrapper.unmount();
    });

    // The one path where the two conditions in `contentAttrs()` meet: `described` is false (clear
    // reka's id) and the caller has an `aria-describedby` of its own (keep it). Reddened by
    // clearing the attribute on `described` alone, dropping the `'aria-describedby' in attrs`
    // half: the caller's value is then replaced with nothing.
    it('keeps a caller’s own aria-describedby even when `described` is false', async () => {
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        const wrapper = mount(DialogSurface, {
            props: { open: true, label: 'Mine', described: false },
            attrs: { 'aria-describedby': 'caller-note' },
            attachTo: document.body,
        });
        await flushPromises();
        expect(content().getAttribute('aria-describedby')).toBe('caller-note');
        wrapper.unmount();
    });

    it('keeps a consumer role="alertdialog" over reka’s own role', async () => {
        const wrapper = mount(DialogSurface, {
            props: { open: true, label: 'Alert', described: false },
            attrs: { role: 'alertdialog' },
            attachTo: document.body,
        });
        await flushPromises();
        expect(document.querySelector('[role="alertdialog"]')).not.toBeNull();
        expect(document.querySelector('[role="dialog"]')).toBeNull();
        wrapper.unmount();
    });
});

describe('the dialog size scale', () => {
    afterEach(() => {
        vi.restoreAllMocks();
        document.body.innerHTML = '';
    });

    const content = (): HTMLElement => document.querySelector<HTMLElement>('[role="dialog"]')!;
    const tokens = (): string[] => content().className.split(/\s+/);
    const steps = Object.keys(DIALOG_SIZES) as DialogSize[];

    it('draws the dialog at its documented width when no size is given', async () => {
        const wrapper = mount(Dialog, {
            props: { open: true, title: 'Default width' },
            attachTo: document.body,
        });
        await flushPromises();
        expect(tokens()).toContain(DIALOG_SIZES[DEFAULT_DIALOG_SIZE]);
        // The literal is the point: the default is the width the dialog shipped with, and a
        // consumer who never heard of `size` must not see their dialogs change.
        expect(DEFAULT_DIALOG_SIZE).toBe('lg');
        expect(tokens()).toContain('max-w-2xl');
        wrapper.unmount();
    });

    it.each(steps)('draws the %s step on the dialog and on the surface', async (size) => {
        const others = steps.filter((s) => s !== size).map((s) => DIALOG_SIZES[s]);
        const dialog = mount(Dialog, {
            props: { open: true, title: 'Sized', size },
            attachTo: document.body,
        });
        await flushPromises();
        expect(tokens()).toContain(DIALOG_SIZES[size]);
        for (const other of others) {
            expect(tokens()).not.toContain(other);
        }
        dialog.unmount();
        document.body.innerHTML = '';

        const surface = mount(DialogSurface, {
            props: { open: true, label: 'Sized', size },
            attachTo: document.body,
        });
        await flushPromises();
        expect(tokens()).toContain(DIALOG_SIZES[size]);
        for (const other of others) {
            expect(tokens()).not.toContain(other);
        }
        surface.unmount();
    });

    // The split's compatibility promise, in one place. `Dialog` contributes its structure through
    // the surface's `class`, so an edit on either side of that seam moves this set. Reddened from
    // the surface side by any token added to or removed from its base classes (`rounded-2xl` to
    // `rounded-xl`, a `p-4` on the surface), and from the dialog side by any change to
    // `grid gap-4 p-6` or to the row template (`gap-4` to `gap-3`, dropping `grid`).
    it('draws the default dialog’s content element as exactly this set of classes', async () => {
        const wrapper = mount(Dialog, {
            props: { open: true, title: 'Whole set' },
            attachTo: document.body,
        });
        await flushPromises();
        const expected = [
            ...CENTRED_SURFACE,
            'grid',
            'gap-4',
            'p-6',
            'grid-rows-[auto_minmax(0,1fr)_auto]',
        ];
        expect(tokens().filter(Boolean).sort()).toEqual([...expected].sort());
        wrapper.unmount();
    });

    it('lets a caller class win over a named step', async () => {
        const wrapper = mount(Dialog, {
            props: { open: true, title: 'Wider', size: 'sm', class: 'max-w-3xl' },
            attachTo: document.body,
        });
        await flushPromises();
        expect(tokens()).toContain('max-w-3xl');
        expect(tokens()).not.toContain('max-w-sm');
        wrapper.unmount();
    });

    it('sets a width and nothing else: no step moves the height', () => {
        for (const size of steps) {
            // One token, and it is a maximum width: a height or a second utility would fail this.
            expect(DIALOG_SIZES[size]).toMatch(/^max-w-\S+$/);
        }
    });

    it('keeps the full step off the viewport edge: constrained, never bare max-w-full', () => {
        const full = DIALOG_SIZES.full;
        expect(full).not.toBe('max-w-full');
        // A margin is taken off the viewport width; `max-w-[100vw]` and `max-w-full` would not.
        expect(full).toMatch(/^max-w-\[calc\(100vw-[\d.]+rem\)\]$/);
        // And it is the only step that is not one of Tailwind's named widths.
        const unnamed = steps.filter(
            (s) => !/^max-w-(xs|sm|md|lg|xl|[2-7]xl)$/.test(DIALOG_SIZES[s]),
        );
        expect(unnamed).toEqual(['full']);
    });
});

describe('Dialog without a header row', () => {
    afterEach(() => {
        vi.restoreAllMocks();
        document.body.innerHTML = '';
    });

    const content = (): HTMLElement => document.querySelector<HTMLElement>('[role="dialog"]')!;
    const inFlow = (): Element[] =>
        Array.from(content().children).filter((c) => !c.classList.contains('sr-only'));

    it('draws no header row when it has neither a heading nor a close control', async () => {
        const wrapper = mount(Dialog, {
            props: { open: true, hideClose: true },
            attrs: { 'aria-label': 'Quiet' },
            slots: { default: '<p>Body</p>' },
            attachTo: document.body,
        });
        await flushPromises();
        expect(inFlow()).toHaveLength(1);
        expect(content().className).toContain('grid-rows-[minmax(0,1fr)_auto]');
        expect(content().className).not.toContain('grid-rows-[auto_');
        wrapper.unmount();
    });

    it('caps the body when the header is gone', async () => {
        const wrapper = mount(Dialog, {
            props: { open: true, hideClose: true },
            attrs: { 'aria-label': 'Quiet' },
            slots: { default: '<p>Body</p>' },
            attachTo: document.body,
        });
        await flushPromises();
        const body = inFlow()[0]!;
        expect(body.classList.contains('min-h-0')).toBe(true);
        expect(body.classList.contains('overflow-y-auto')).toBe(true);
        expect(content().className).toContain('grid-rows-[minmax(0,1fr)_auto]');
        wrapper.unmount();
    });

    it('keeps the description and the label title out of flow', async () => {
        const wrapper = mount(Dialog, {
            props: { open: true, hideClose: true, description: 'About it' },
            attrs: { 'aria-label': 'Quiet' },
            slots: { default: '<p>Body</p>' },
            attachTo: document.body,
        });
        await flushPromises();
        const hidden = Array.from(content().children).filter((c) =>
            c.classList.contains('sr-only'),
        );
        expect(hidden.map((c) => c.textContent).sort()).toEqual(['About it', 'Quiet']);
        // Nothing else is in flow but the body: the header row is not drawn.
        expect(inFlow()).toHaveLength(1);
        wrapper.unmount();
    });

    it('keeps the three-row template, and the header, when there is a heading', async () => {
        const wrapper = mount(Dialog, {
            props: { open: true, title: 'Titled', hideClose: true },
            slots: { default: '<p>Body</p>' },
            attachTo: document.body,
        });
        await flushPromises();
        expect(content().className).toContain('grid-rows-[auto_minmax(0,1fr)_auto]');
        expect(inFlow()).toHaveLength(2);
        wrapper.unmount();
    });
});

describe('DialogSurface: from an edge', () => {
    afterEach(() => {
        vi.restoreAllMocks();
        document.body.innerHTML = '';
    });

    const mountSurface = async (props: Record<string, unknown> = {}) => {
        const wrapper = mount(PublishedSurface, {
            props: { open: true, label: 'Edge', described: false, ...props },
            attachTo: document.body,
        });
        await flushPromises();
        const el = document.querySelector<HTMLElement>('[role="dialog"]')!;
        return { wrapper, tokens: el.className.split(/\s+/).filter(Boolean) };
    };

    // Reddened by `edge` defaulting to `DEFAULT_DIALOG_EDGE` instead of staying absent, or by
    // dropping the centring tokens from the no-edge branch.
    it('stays centred when no edge is given', async () => {
        const { wrapper, tokens } = await mountSurface();
        expect([...tokens].sort()).toEqual([...CENTRED_SURFACE].sort());
        wrapper.unmount();
    });

    // Reddened by an edge that keeps `left-1/2` or the translate, by a side map without its
    // inset, or by a side panel losing its size step (`edgeTakesWidth` returning false).
    it.each(['start', 'end'] as const)('pins a %s panel to its edge, full height', async (edge) => {
        const { wrapper, tokens } = await mountSurface({ edge, size: 'sm' });
        const inset = edge === 'start' ? 'start-0' : 'end-0';
        expect(tokens).toContain('inset-y-0');
        expect(tokens).toContain(inset);
        // No `h-full`: see the resting-height case below.
        expect(tokens).not.toContain('h-full');
        expect(tokens).toContain('max-h-none');
        expect(tokens).not.toContain('max-h-[90vh]');
        expect(tokens).not.toContain('left-1/2');
        expect(tokens).not.toContain('top-1/2');
        expect(tokens).not.toContain('-translate-x-1/2');
        expect(tokens).not.toContain('-translate-y-1/2');
        expect(tokens).toContain(DIALOG_SIZES.sm);
        wrapper.unmount();
    });

    // Reddened by a top/bottom map that leaves `w-[95vw]` in place, or by applying the size
    // step to these edges.
    it.each(['top', 'bottom'] as const)('pins a %s panel full width', async (edge) => {
        const { wrapper, tokens } = await mountSurface({ edge, size: 'sm' });
        expect(tokens).toContain('inset-x-0');
        expect(tokens).toContain(`${edge}-0`);
        expect(tokens).toContain('w-full');
        expect(tokens).not.toContain('w-[95vw]');
        expect(tokens.filter((t) => t.startsWith('max-w-'))).toEqual([]);
        expect(tokens).not.toContain('left-1/2');
        expect(tokens).not.toContain('-translate-x-1/2');
        expect(tokens).toContain('max-h-[90vh]');
        expect(tokens).toContain(edge === 'top' ? 'rounded-t-none' : 'rounded-b-none');
        expect(tokens).toContain('mx-auto');
        wrapper.unmount();
    });

    // Reddened by moving `props.class` ahead of the edge map in the composition, which would let
    // the edge's `inset-y-0` and `w-[95vw]` beat a caller's own.
    it('lets a caller class win over the edge geometry', async () => {
        const { wrapper, tokens } = await mountSurface({
            edge: 'end',
            class: 'inset-y-4 w-[40vw]',
        });
        expect(tokens).toContain('inset-y-4');
        expect(tokens).not.toContain('inset-y-0');
        expect(tokens).toContain('w-[40vw]');
        expect(tokens).not.toContain('w-[95vw]');
        wrapper.unmount();
    });

    // Reddened by an `opacity-*` or `transition-opacity` token anywhere in an edge's map or the
    // base, which the contrast walk would read as a half-faded surface (see menuClasses.ts).
    it('animates with a transform and never with opacity', async () => {
        for (const edge of Object.keys(DIALOG_EDGES) as DialogEdge[]) {
            const { wrapper, tokens } = await mountSurface({ edge });
            expect(tokens.filter((t) => /opacity/.test(t))).toEqual([]);
            expect(tokens).toContain('transition-transform');
            expect(tokens.some((t) => /translate/.test(t))).toBe(true);
            wrapper.unmount();
            document.body.innerHTML = '';
        }
    });

    // Reddened by any one of the six entry offsets flipping its sign or axis (top using the
    // positive form, bottom the negative, end `-translate-x-full`, start's own base offset
    // flipped, either rtl mirror dropped or un-mirrored), or by a `left-`/`right-` inset, in any
    // variant spelling (`rtl:left-0`, `ltr:right-0`), replacing the logical `start-0`/`end-0`.
    it.each([
        ['start', 'start-0', ['starting:-translate-x-full', 'rtl:starting:translate-x-full']],
        ['end', 'end-0', ['starting:translate-x-full', 'rtl:starting:-translate-x-full']],
        ['top', 'top-0', ['starting:-translate-y-full']],
        ['bottom', 'bottom-0', ['starting:translate-y-full']],
    ] as const)('pins the %s edge’s inset and entry offsets exactly', (edge, inset, offsets) => {
        const set = DIALOG_EDGES[edge].split(/\s+/);
        expect(set.filter((t) => /(^|:)-?translate-/.test(t)).sort()).toEqual([...offsets].sort());
        expect(set).toContain(inset);
        expect(set.filter((t) => /(^|:)(left|right)-/.test(t))).toEqual([]);
    });

    // Reddened by `h-full` returning to a side map. A caller's `top-16` is a different merge group,
    // so `h-full` would survive it, drop `bottom` and run the footer off-screen. The panel must
    // still fill its axis without it: both insets, no height of its own, and a lifted max height.
    it.each(['start', 'end'] as const)(
        'fills a %s panel’s axis with insets, not a height',
        async (edge) => {
            const { wrapper, tokens } = await mountSurface({ edge });
            expect(tokens).toContain('inset-y-0');
            expect(tokens).toContain('max-h-none');
            expect(tokens.filter((t) => /^(h|min-h)-/.test(t))).toEqual([]);
            wrapper.unmount();
        },
    );

    // Reddened by `mx-auto` leaving a top or bottom map: a caller's `max-w-md` would then hug the
    // leading edge under `inset-x-0` instead of centring.
    it('lets a capped top or bottom sheet centre', async () => {
        for (const edge of ['top', 'bottom'] as const) {
            const { wrapper, tokens } = await mountSurface({ edge, class: 'max-w-md' });
            expect(tokens).toContain('max-w-md');
            expect(tokens).toContain('mx-auto');
            expect(tokens).toContain('inset-x-0');
            wrapper.unmount();
            document.body.innerHTML = '';
        }
    });

    // Reddened by the transition tokens returning to the unconditional base (a centred dialog
    // would carry them again), or by an edge losing them.
    it('transitions only an edge panel', async () => {
        const centred = await mountSurface();
        expect(centred.tokens.filter((t) => /transition|duration|ease-/.test(t))).toEqual([]);
        centred.wrapper.unmount();
        document.body.innerHTML = '';
        const edged = await mountSurface({ edge: 'end' });
        for (const t of DIALOG_EDGE_TRANSITION.split(/\s+/)) {
            expect(edged.tokens).toContain(t);
        }
        edged.wrapper.unmount();
    });

    // Reddened by `DIALOG_EDGES[edge]` without the centred fallback: `edge="right"` would leave a
    // `fixed` box with no insets and no width bound.
    it('draws an unknown edge as the centred dialog', async () => {
        const { wrapper, tokens } = await mountSurface({ edge: 'right' });
        expect([...tokens].sort()).toEqual([...CENTRED_SURFACE].sort());
        wrapper.unmount();
    });

    // Reddened by dropping the warning, by warning on a side edge, or by warning when no size was
    // passed (the default must not count as passed).
    it('warns in development when a size is passed with a top or bottom edge', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const sizeWarnings = () =>
            warn.mock.calls.filter((a) => String(a[0]).includes('`size` has no effect'));
        for (const props of [{ edge: 'end', size: 'sm' }, { edge: 'top' }, { size: 'sm' }]) {
            const { wrapper } = await mountSurface(props);
            wrapper.unmount();
            document.body.innerHTML = '';
        }
        expect(sizeWarnings()).toHaveLength(0);
        const { wrapper } = await mountSurface({ edge: 'bottom', size: 'sm' });
        expect(sizeWarnings()).toHaveLength(1);
        wrapper.unmount();
    });

    it('stays silent about a size in production', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        vi.stubEnv('NODE_ENV', 'production');
        const { wrapper } = await mountSurface({ edge: 'top', size: 'sm' });
        expect(warn.mock.calls.filter((a) => String(a[0]).includes('`size`'))).toHaveLength(0);
        wrapper.unmount();
        vi.unstubAllEnvs();
    });

    // Reddened by changing the default away from the trailing edge, or by edgeTakesWidth
    // answering true for a top or bottom edge.
    it('defaults an asked-for edge to the trailing one, and only sides take a width', () => {
        expect(DEFAULT_DIALOG_EDGE).toBe('end');
        expect(edgeTakesWidth('start')).toBe(true);
        expect(edgeTakesWidth('end')).toBe(true);
        expect(edgeTakesWidth('top')).toBe(false);
        expect(edgeTakesWidth('bottom')).toBe(false);
    });
});

describe('Dialog: from an edge', () => {
    afterEach(() => {
        vi.restoreAllMocks();
        document.body.innerHTML = '';
    });

    const content = (): HTMLElement => document.querySelector<HTMLElement>('[role="dialog"]')!;
    const tokens = (): string[] => content().className.split(/\s+/).filter(Boolean);
    const outsidePress = (): void => {
        const outside = document.createElement('div');
        document.body.appendChild(outside);
        outside.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, button: 0 }));
    };

    // Reddened by removing `edge` from `Dialog`'s props. Without the declaration the value still
    // reaches the surface as a fallthrough attribute, so the behaviour cases below stay green;
    // this one is what notices that the published prop, and its type, are gone.
    it('declares `edge` as a prop of its own', () => {
        expect(Object.keys(Dialog.props ?? {})).toContain('edge');
    });

    // Reddened by `Dialog` not passing `edge` on (the panel stays centred and keeps `left-1/2`),
    // by it adding geometry of its own (the end edge's set would no longer be a subset of the
    // tokens with the size step on top), or by dropping the header, body or footer for an edge.
    it('forwards its edge to the surface and keeps its own chrome', async () => {
        const wrapper = mount(Dialog, {
            props: { open: true, title: 'Slide-over', edge: 'end', size: 'sm' },
            slots: {
                default: '<p data-testid="body">Body</p>',
                footer: '<button data-testid="own-button">Save</button>',
            },
            attachTo: document.body,
        });
        await flushPromises();

        const expected = [
            ...BASE_SURFACE,
            ...DIALOG_EDGES.end.split(/\s+/),
            ...DIALOG_EDGE_TRANSITION.split(/\s+/),
            ...DIALOG_SIZES.sm.split(/\s+/),
            'grid',
            'gap-4',
            'p-6',
            'grid-rows-[auto_minmax(0,1fr)_auto]',
        ];
        // `w-[95vw]` and `max-h-none` are named by the edge map and by the base: the later one
        // wins in the merge, so each is asserted by value rather than by count.
        expect(tokens()).toContain('end-0');
        expect(tokens()).toContain('max-h-none');
        expect(tokens()).not.toContain('left-1/2');
        expect(tokens()).not.toContain('max-h-[90vh]');
        expect(tokens().filter((t) => !expected.includes(t))).toEqual([]);
        expect(content().querySelector('h2')?.textContent).toBe('Slide-over');
        expect(content().querySelector('[data-testid="dialog-close"]')).not.toBeNull();
        expect(content().querySelector('[data-testid="body"]')).not.toBeNull();
        expect(content().querySelector('[data-testid="dialog-footer"]')).not.toBeNull();
        wrapper.unmount();
    });

    // Reddened by `Dialog` forwarding `persistent` differently for an edge (a pass-through that
    // is only made when no edge is given), or by the surface treating an edge panel as outside
    // its own dismiss layer. The close control is the positive control: a persistent panel that
    // also lost its close button would pass the first two assertions for the wrong reason.
    it('keeps a persistent edge panel open against Escape and a press outside', async () => {
        const wrapper = mount(Dialog, {
            props: { open: true, title: 'Held', edge: 'end', persistent: true },
            attachTo: document.body,
        });
        await flushPromises();
        // The panel must be an edge panel, or this proves nothing about an edge.
        expect(tokens()).toContain('end-0');
        expect(tokens()).not.toContain('left-1/2');
        outsidePress();
        pressEscape();
        await flushPromises();
        expect(wrapper.emitted('update:open')).toBeUndefined();

        document.querySelector<HTMLElement>('[data-testid="dialog-close"]')!.click();
        await flushPromises();
        expect(wrapper.emitted('update:open')).toEqual([[false]]);
        wrapper.unmount();
    });

    // Reddened by `hideClose` being tied to the edge (an edge panel always drawing the control,
    // or never), or by Escape no longer reaching a non-persistent edge panel.
    it('draws no close control for `hideClose`, and Escape still closes an edge panel', async () => {
        const wrapper = mount(Dialog, {
            props: { open: true, edge: 'bottom', hideClose: true },
            attrs: { 'aria-label': 'Quiet sheet' },
            attachTo: document.body,
        });
        await flushPromises();
        expect(tokens()).toContain('bottom-0');
        expect(tokens()).not.toContain('left-1/2');
        expect(content().querySelector('[data-testid="dialog-close"]')).toBeNull();
        pressEscape();
        await flushPromises();
        expect(wrapper.emitted('update:open')).toEqual([[false]]);
        wrapper.unmount();
    });

    // Reddened by `edge` defaulting inside `Dialog` (`edge = DEFAULT_DIALOG_EDGE`, which would
    // move the seven in-package dialogs to the trailing edge), or by `Dialog` forwarding a
    // `null`/empty string that the surface reads as an edge.
    it('is a centred dialog when no edge is given', async () => {
        const wrapper = mount(Dialog, {
            props: { open: true, title: 'Centred' },
            attachTo: document.body,
        });
        await flushPromises();
        expect(tokens().sort()).toEqual(
            [
                ...CENTRED_SURFACE,
                'grid',
                'gap-4',
                'p-6',
                'grid-rows-[auto_minmax(0,1fr)_auto]',
            ].sort(),
        );
        wrapper.unmount();
    });
});

// A row of a menu that opens a dialog is the ordinary edit-or-delete flow. Reka records the
// element that held the focus as the dialog opens, which is the row, and the menu then closes
// and takes the row with it; on close reka skips an element that has left the document and the
// surface has no trigger of its own, so nothing took the focus and it fell to `body`. The menu
// now leaves its trigger where the surface reads it, and the surface falls back to it.
describe('a dialog opened from a menu row', () => {
    afterEach(() => {
        vi.restoreAllMocks();
        document.body.innerHTML = '';
    });

    interface FlowOptions {
        /** The caller's own closeAutoFocus handler. */
        onCloseAutoFocus?: (event: Event) => void;
        /** The row's action also removes the menu, trigger and all. */
        removesMenu?: boolean;
        /** The row's action opens no dialog. */
        opensNothing?: boolean;
        /** The plain button takes itself away as it opens the dialog. */
        plainRemovesItself?: boolean;
    }

    function mountFlow(options: FlowOptions = {}) {
        const host = defineComponent({
            setup() {
                const open = ref(false);
                const menuShown = ref(true);
                const plainShown = ref(true);
                return () =>
                    h('div', [
                        menuShown.value
                            ? h(MenuRoot, null, () => [
                                  h(
                                      MenuTrigger,
                                      { 'data-testid': 'menu-trigger' },
                                      () => 'Actions',
                                  ),
                                  h(MenuContent, null, () => [
                                      h(
                                          MenuItem,
                                          {
                                              'data-testid': 'row',
                                              onSelect: () => {
                                                  if (options.removesMenu) menuShown.value = false;
                                                  if (!options.opensNothing) open.value = true;
                                              },
                                          },
                                          () => 'Edit',
                                      ),
                                  ]),
                              ])
                            : null,
                        plainShown.value
                            ? h(
                                  'button',
                                  {
                                      'data-testid': 'plain',
                                      onClick: () => {
                                          if (options.plainRemovesItself) plainShown.value = false;
                                          open.value = true;
                                      },
                                  },
                                  'Plain',
                              )
                            : null,
                        h('button', { 'data-testid': 'elsewhere' }, 'Elsewhere'),
                        h(
                            Dialog,
                            {
                                open: open.value,
                                title: 'Edit job',
                                'onUpdate:open': (v: boolean) => (open.value = v),
                                onCloseAutoFocus: options.onCloseAutoFocus,
                                'data-testid': 'dialog',
                            },
                            { default: () => 'Body' },
                        ),
                    ]);
            },
        });
        return mount(host, { attachTo: document.body });
    }

    const byTestid = (id: string): HTMLElement | null =>
        document.querySelector<HTMLElement>(`[data-testid="${id}"]`);

    async function key(target: Element | null, name: string): Promise<void> {
        target?.dispatchEvent(
            new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }),
        );
        await flushPromises();
    }

    /** Opens the menu from the keyboard and chooses its row with Enter. */
    async function chooseRow(): Promise<void> {
        const trigger = byTestid('menu-trigger')!;
        trigger.focus();
        await key(trigger, 'ArrowDown');
        expect(document.activeElement).toBe(byTestid('row'));
        await key(document.activeElement, 'Enter');
        await afterFocusReturn();
    }

    it('returns the focus to the menu trigger when the row has gone', async () => {
        const wrapper = mountFlow();
        await chooseRow();
        expect(byTestid('dialog')).not.toBeNull();
        expect(byTestid('row')).toBeNull();

        pressEscape();
        await afterFocusReturn();
        expect(byTestid('dialog')).toBeNull();
        expect(document.activeElement).toBe(byTestid('menu-trigger'));
        wrapper.unmount();
    });

    // The row holds the trigger of the menu's root context, so a row in a sub-menu, whose own
    // trigger goes with the sub-menu, hands back the root trigger (the React suite pins the same).
    it('returns the focus to the root trigger from a row in a sub-menu', async () => {
        const host = defineComponent({
            setup() {
                const open = ref(false);
                return () =>
                    h('div', [
                        h(MenuRoot, null, () => [
                            h(MenuTrigger, { 'data-testid': 'menu-trigger' }, () => 'Actions'),
                            h(MenuContent, null, () => [
                                h(MenuSub, null, () => [
                                    h(MenuSubTrigger, { 'data-testid': 'more' }, () => 'More'),
                                    h(MenuSubContent, null, () => [
                                        h(
                                            MenuItem,
                                            {
                                                'data-testid': 'row',
                                                onSelect: () => (open.value = true),
                                            },
                                            () => 'Edit',
                                        ),
                                    ]),
                                ]),
                            ]),
                        ]),
                        h(
                            Dialog,
                            {
                                open: open.value,
                                title: 'Edit job',
                                'onUpdate:open': (v: boolean) => (open.value = v),
                                'data-testid': 'dialog',
                            },
                            { default: () => 'Body' },
                        ),
                    ]);
            },
        });
        const wrapper = mount(host, { attachTo: document.body });
        const trigger = byTestid('menu-trigger')!;
        trigger.focus();
        await key(trigger, 'ArrowDown');
        expect(document.activeElement).toBe(byTestid('more'));
        await key(document.activeElement, 'ArrowRight');
        await afterFocusReturn();
        expect(document.activeElement).toBe(byTestid('row'));
        await key(document.activeElement, 'Enter');
        await afterFocusReturn();
        expect(byTestid('dialog')).not.toBeNull();
        expect(byTestid('row')).toBeNull();

        pressEscape();
        await afterFocusReturn();
        expect(byTestid('dialog')).toBeNull();
        expect(document.activeElement).toBe(byTestid('menu-trigger'));
        wrapper.unmount();
    });

    // A dialog that mounts already open takes the hold in its watcher's immediate run, which Vue
    // makes once per mount (it has no StrictMode double run; the React suite pins that case).
    it('keeps the fallback when the dialog mounts open', async () => {
        const host = defineComponent({
            setup() {
                const open = ref(false);
                return () =>
                    h('div', [
                        h(MenuRoot, null, () => [
                            h(MenuTrigger, { 'data-testid': 'menu-trigger' }, () => 'Actions'),
                            h(MenuContent, null, () => [
                                h(
                                    MenuItem,
                                    { 'data-testid': 'row', onSelect: () => (open.value = true) },
                                    () => 'Edit',
                                ),
                            ]),
                        ]),
                        open.value
                            ? h(
                                  Dialog,
                                  {
                                      open: true,
                                      title: 'Edit job',
                                      'onUpdate:open': (v: boolean) => (open.value = v),
                                      'data-testid': 'dialog',
                                  },
                                  { default: () => 'Body' },
                              )
                            : null,
                    ]);
            },
        });
        const wrapper = mount(host, { attachTo: document.body });
        await chooseRow();
        expect(byTestid('dialog')).not.toBeNull();

        pressEscape();
        await afterFocusReturn();
        expect(byTestid('dialog')).toBeNull();
        expect(document.activeElement).toBe(byTestid('menu-trigger'));
        wrapper.unmount();
    });

    it('leaves the focus to a caller’s closeAutoFocus that prevents the default', async () => {
        const wrapper = mountFlow({
            onCloseAutoFocus: (event: Event) => {
                event.preventDefault();
                byTestid('elsewhere')!.focus();
            },
        });
        await chooseRow();
        pressEscape();
        await afterFocusReturn();
        expect(document.activeElement).toBe(byTestid('elsewhere'));
        wrapper.unmount();
    });

    it('tries no fallback when the caller prevents the default and focuses nothing', async () => {
        const wrapper = mountFlow({ onCloseAutoFocus: (event: Event) => event.preventDefault() });
        await chooseRow();
        pressEscape();
        await afterFocusReturn();
        expect(document.activeElement).not.toBe(byTestid('menu-trigger'));
        wrapper.unmount();
    });

    // The action took the menu away with the row (a delete that removes the line holding the
    // menu). Nothing is left to return to: the close must not throw, must not focus a node that
    // has left the document, and leaves the focus on `body`.
    it('ends on body, and throws nothing, when the trigger has gone too', async () => {
        const wrapper = mountFlow({ removesMenu: true });
        await chooseRow();
        expect(byTestid('menu-trigger')).toBeNull();

        pressEscape();
        await afterFocusReturn();
        expect(byTestid('dialog')).toBeNull();
        expect(document.activeElement).toBe(document.body);
        wrapper.unmount();
    });

    it('still returns to an ordinary button that opened it', async () => {
        const wrapper = mountFlow();
        const plain = byTestid('plain')!;
        plain.focus();
        plain.click();
        await afterFocusReturn();
        expect(byTestid('dialog')).not.toBeNull();

        pressEscape();
        await afterFocusReturn();
        expect(document.activeElement).toBe(plain);
        wrapper.unmount();
    });

    // A menu row chosen earlier, with no dialog, held its trigger; that hold is over by the time
    // a button opens a dialog. Reddened by never dropping a hold nobody took: the trigger then
    // takes the focus from the dialog whose opener has gone.
    it('gives an earlier menu’s trigger nothing from a later dialog', async () => {
        const wrapper = mountFlow({ opensNothing: true, plainRemovesItself: true });
        await chooseRow();
        expect(document.activeElement).toBe(byTestid('menu-trigger'));

        const plain = byTestid('plain')!;
        plain.focus();
        plain.click();
        await afterFocusReturn();
        expect(byTestid('plain')).toBeNull();

        pressEscape();
        await afterFocusReturn();
        expect(document.activeElement).toBe(document.body);
        wrapper.unmount();
    });
});

/**
 * The content's six events, each fired through to a consumer's listener given to `Dialog` and to
 * `DialogSurface`. `openAutoFocus` and `closeAutoFocus` are declared and forwarded; the other four
 * reach the engine's content as fallthrough listeners. Written before the content was drawn over
 * an element of brix's own, to hold that none of them is lost on the way.
 */
describe('the content events a consumer listens to', () => {
    afterEach(() => {
        vi.restoreAllMocks();
        document.body.innerHTML = '';
    });

    const wait = (ms = 20) => new Promise<void>((resolve) => setTimeout(resolve, ms));
    const outsideElement = (): HTMLElement => {
        const outside = document.createElement('button');
        outside.id = 'outside';
        document.body.appendChild(outside);
        return outside;
    };
    const EMITS: [string, (wrapper: ReturnType<typeof mount>) => Promise<void>][] = [
        ['openAutoFocus', async () => {}],
        ['closeAutoFocus', async (wrapper) => void (await wrapper.setProps({ open: false }))],
        ['escapeKeyDown', async () => pressEscape()],
        [
            'pointerDownOutside',
            async () =>
                void outsideElement().dispatchEvent(
                    new MouseEvent('pointerdown', { bubbles: true, button: 0 }),
                ),
        ],
        [
            'interactOutside',
            async () =>
                void outsideElement().dispatchEvent(
                    new MouseEvent('pointerdown', { bubbles: true, button: 0 }),
                ),
        ],
        [
            'focusOutside',
            // The layer counts a focus outside only once the focus has left it, so the blur comes
            // first. A real move would not do: the modal trap takes the focus straight back, and
            // the layer then reads it as inside again before it looks.
            async () => {
                document.activeElement?.dispatchEvent(new FocusEvent('blur'));
                outsideElement().dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
            },
        ],
    ];
    const PARTS = [
        ['Dialog', Dialog, { title: 'Events' }],
        ['DialogSurface', DialogSurface, { label: 'Events' }],
    ] as const;

    for (const [name, part, props] of PARTS) {
        it.each(EMITS)(`${name} fires %s to a consumer's listener`, async (emit, cause) => {
            const heard: string[] = [];
            const key = `on${emit[0]!.toUpperCase()}${emit.slice(1)}`;
            const wrapper = mount(part as never, {
                props: { open: true, ...props } as never,
                attrs: { [key]: () => heard.push(emit) },
                slots: { default: '<button>Inside</button>' },
                attachTo: document.body,
            });
            await flushPromises();
            await wait();
            await cause(wrapper as never);
            await afterFocusReturn();
            expect(heard).toEqual([emit]);
            wrapper.unmount();
        });
    }
});

/**
 * The three events of the layers the content passes its attributes down through: the focus
 * scope's `mountAutoFocus` and `unmountAutoFocus` and the dismissable layer's `dismiss`. They are
 * not the content's own, but a consumer's listener reached them by fallthrough before the content
 * was drawn over brix's element, and lost them after it until `splitForContent` kept them on the
 * engine's route. `dismiss` reaches the listener twice on one Escape, as it did before.
 */
describe("the content's inner layers' events a consumer listens to", () => {
    afterEach(() => {
        vi.restoreAllMocks();
        document.body.innerHTML = '';
    });

    const wait = (ms = 20) => new Promise<void>((resolve) => setTimeout(resolve, ms));
    const EMITS: [string, (wrapper: ReturnType<typeof mount>) => Promise<void>][] = [
        ['mountAutoFocus', async () => {}],
        ['unmountAutoFocus', async (wrapper) => void (await wrapper.setProps({ open: false }))],
        ['dismiss', async () => pressEscape()],
    ];
    const PARTS = [
        ['Dialog', Dialog, { title: 'Events' }],
        ['DialogSurface', DialogSurface, { label: 'Events' }],
    ] as const;

    for (const [name, part, props] of PARTS) {
        it.each(EMITS)(`${name} fires %s to a consumer's listener`, async (emit, cause) => {
            const heard: string[] = [];
            const key = `on${emit[0]!.toUpperCase()}${emit.slice(1)}`;
            const wrapper = mount(part as never, {
                props: { open: true, ...props } as never,
                attrs: { [key]: () => heard.push(emit) },
                slots: { default: '<button>Inside</button>' },
                attachTo: document.body,
            });
            await flushPromises();
            await wait();
            await cause(wrapper as never);
            await afterFocusReturn();
            expect(heard.length).toBeGreaterThan(0);
            expect(new Set(heard)).toEqual(new Set([emit]));
            wrapper.unmount();
        });
    }

    it('takes a listener the consumer adds after the mount', async () => {
        const heard: string[] = [];
        const wrapper = mount(DialogSurface, {
            props: { open: true, label: 'Events' },
            slots: { default: '<button>Inside</button>' },
            attachTo: document.body,
        });
        await flushPromises();
        await wait();
        await wrapper.setProps({ onKeydown: () => heard.push('keydown') } as never);
        await wait();
        document
            .querySelector('[role="dialog"] button')!
            .dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }));
        expect(heard).toEqual(['keydown']);
        wrapper.unmount();
    });

    // A parent's compiled template hands its slots over marked stable, so a change to the
    // attributes alone re-renders the part but not the engine's layers that forward those slots:
    // the content only follows it when what it reads from the split is tracked. The listener is
    // bound as a prop (`:onKeydown`), which a compiled template does not cache.
    it.each([
        ['DialogSurface', DialogSurface],
        ['Dialog', Dialog],
    ] as const)(
        '%s follows a change to its attributes alone while open, from stable slots',
        async (_name, part) => {
            const heard: string[] = [];
            const name = ref('First');
            const listener = ref<(event: Event) => void>(() => heard.push('first'));
            const Parent = defineComponent({
                components: { Part: part },
                setup: () => ({ name, listener }),
                template: `
                    <Part open label="Events" :aria-label="name" :onKeydown="listener">
                        <button>Inside</button>
                    </Part>`,
            });
            const wrapper = mount(Parent, { attachTo: document.body });
            await flushPromises();
            await wait();
            const dialog = () => document.querySelector('[role="dialog"]')!;
            const press = () =>
                dialog()
                    .querySelector('button')!
                    .dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }));
            expect(dialog().getAttribute('aria-label')).toBe('First');
            // The listener alone first, then the attribute alone: each a change of one kind.
            listener.value = () => heard.push('second');
            await flushPromises();
            await wait();
            press();
            expect(heard).toEqual(['second']);
            name.value = 'Second';
            await flushPromises();
            await wait();
            expect(dialog().getAttribute('aria-label')).toBe('Second');
            wrapper.unmount();
        },
    );
});

/**
 * A consumer's keydown on the content, which is drawn `as-child` over brix's own element so that
 * the consumer's listener runs before the engine's focus scope on the same element. Each case was
 * written before the change; the order cases failed on it (the scope ran first).
 */
describe("a consumer's listeners on the content", () => {
    afterEach(() => {
        vi.restoreAllMocks();
        document.body.innerHTML = '';
    });

    const wait = (ms = 20) => new Promise<void>((resolve) => setTimeout(resolve, ms));
    const content = (): HTMLElement => document.querySelector<HTMLElement>('[role="dialog"]')!;
    const buttons = (): HTMLButtonElement[] => [...content().querySelectorAll('button')];
    const tab = (from: Element): KeyboardEvent => {
        const event = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
        from.dispatchEvent(event);
        return event;
    };

    async function open(attrs: Record<string, unknown>, part: 'Dialog' | 'DialogSurface') {
        const wrapper = mount((part === 'Dialog' ? Dialog : DialogSurface) as never, {
            props: (part === 'Dialog'
                ? { open: true, title: 'Order' }
                : { open: true, label: 'Order' }) as never,
            attrs,
            slots: { default: '<button>One</button><button>Two</button>' },
            attachTo: document.body,
        });
        await flushPromises();
        await wait();
        return wrapper;
    }

    it.each(['Dialog', 'DialogSurface'] as const)(
        "%s: runs a consumer's keydown before the focus loop, which still loops after a veto",
        async (part) => {
            const seen: string[] = [];
            const wrapper = await open(
                {
                    onKeydown: (event: KeyboardEvent) => {
                        seen.push(document.activeElement === buttons().at(-1) ? 'last' : 'moved');
                        event.preventDefault();
                    },
                },
                part,
            );
            buttons().at(-1)!.focus();
            tab(buttons().at(-1)!);
            // The consumer saw the focus still on the last stop; the loop then took it round,
            // although the consumer prevented the default: the scope reads no veto.
            expect(seen).toEqual(['last']);
            expect(document.activeElement).toBe(buttons()[0]);
            wrapper.unmount();
        },
    );

    it("runs the consumer's keydown once, with the event the loop then takes", async () => {
        const events: Event[] = [];
        const wrapper = await open({ onKeydown: (event: Event) => events.push(event) }, 'Dialog');
        buttons().at(-1)!.focus();
        const made = tab(buttons().at(-1)!);
        expect(events).toEqual([made]);
        expect(made.defaultPrevented).toBe(true);
        wrapper.unmount();
    });

    it('skips the loop when the consumer stops the event immediately', async () => {
        const wrapper = await open(
            { onKeydown: (event: Event) => event.stopImmediatePropagation() },
            'Dialog',
        );
        buttons().at(-1)!.focus();
        const made = tab(buttons().at(-1)!);
        expect(made.defaultPrevented).toBe(false);
        expect(document.activeElement).toBe(buttons().at(-1));
        wrapper.unmount();
    });

    it("still lets a consumer's preventDefault on Escape keep the dialog open", async () => {
        const wrapper = await open(
            { onKeydown: (event: Event) => event.preventDefault() },
            'Dialog',
        );
        buttons()[0]!.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
        );
        await flushPromises();
        expect(wrapper.emitted('update:open')).toBeUndefined();
        wrapper.unmount();
    });

    // A capture listener is not brought under the rule: the dismissable layer's flag setter still
    // runs first, as it did, and the consumer's after it.
    it("keeps the layer's capture pointerdown ahead of a consumer's", async () => {
        const wrapper = await open({ onPointerdownCapture: () => undefined }, 'Dialog');
        const symbol = Object.getOwnPropertySymbols(content()).find(
            (s) => s.description === '_vei',
        )!;
        const invokers = (
            content() as unknown as Record<symbol, Record<string, { value: unknown }>>
        )[symbol]!;
        const capture = invokers.onPointerdownCapture!.value as { name: string }[];
        expect(capture.map((fn) => fn.name)).toEqual([
            'onPointerDownCapture',
            'onPointerdownCapture',
        ]);
        wrapper.unmount();
    });

    // Measured before the change: every one of these names was the consumer's, with the style
    // merged after the engine's own, and it stays so.
    it("lets the consumer's attributes win on the content as they did", async () => {
        const wrapper = await open(
            {
                id: 'mine',
                role: 'region',
                'aria-labelledby': 'lab',
                'aria-describedby': 'desc',
                'data-state': 'mine',
                tabindex: '3',
                'data-dismissable-layer': 'mine',
                'data-slot': 'mine',
                style: 'color: red',
            },
            'DialogSurface',
        );
        const el = document.querySelector<HTMLElement>('[data-slot="mine"]')!;
        expect(el.id).toBe('mine');
        expect(el.getAttribute('role')).toBe('region');
        expect(el.getAttribute('aria-labelledby')).toBe('lab');
        expect(el.getAttribute('aria-describedby')).toBe('desc');
        expect(el.getAttribute('data-state')).toBe('mine');
        expect(el.getAttribute('tabindex')).toBe('3');
        expect(el.getAttribute('data-dismissable-layer')).toBe('mine');
        expect(el.getAttribute('style')).toBe(
            'color: red; --nested-dialogs: 0; pointer-events: auto;',
        );
        wrapper.unmount();
    });
});

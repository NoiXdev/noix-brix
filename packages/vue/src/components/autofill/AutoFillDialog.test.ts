import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AutoFillDialog from './AutoFillDialog.vue';
import type { AutoFillDialogHandle } from '.';

const ENTRIES = [
    { value: '1', label: 'Patience' },
    { value: '2', label: 'Curiosity' },
    { value: '3', label: 'Teamwork' },
    { value: '4', label: 'Reliability' },
];

const LABELS = {
    title: 'Take skills over from the profile',
    searchPlaceholder: 'Search …',
    cancelLabel: 'Cancel',
    confirmLabel: (n: number) => `Take over ${n}`,
    alreadyLabel: 'already listed',
    emptyLabel: 'No entries.',
};

/** reka teleports the content to the body, so assertions read the document. */
async function open(props: Record<string, unknown> = {}, slots: Record<string, string> = {}) {
    const wrapper = mount(AutoFillDialog, {
        props: { open: true, entries: ENTRIES, ...LABELS, ...props },
        slots,
        attachTo: document.body,
    });
    await flushPromises();

    return wrapper;
}

const byId = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null;
const entry = (value: string) => byId(`autofill-entry-${value}`) as HTMLElement;
const visibleEntries = () =>
    [...document.querySelectorAll('[data-testid^="autofill-entry-"]')].map((el) =>
        el.getAttribute('data-testid')?.replace('autofill-entry-', ''),
    );

async function typeSearch(text: string) {
    const input = byId('autofill-search') as HTMLInputElement;
    input.value = text;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await flushPromises();
}

async function click(el: HTMLElement | null) {
    el?.click();
    await flushPromises();
}

describe('AutoFillDialog', () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });

    it('filters by search, case-insensitively', async () => {
        const wrapper = await open();
        expect(visibleEntries()).toEqual(['1', '2', '3', '4']);

        await typeSearch('  TEAM');
        expect(visibleEntries()).toEqual(['3']);

        await typeSearch('zzz');
        expect(visibleEntries()).toEqual([]);
        expect(byId('autofill-empty')?.textContent).toBe('No entries.');
        wrapper.unmount();
    });

    it('a single click emits pick and asks to close', async () => {
        const wrapper = await open();

        await click(entry('2'));

        expect(wrapper.emitted('pick')).toEqual([['Curiosity']]);
        expect(wrapper.emitted('update:open')).toEqual([[false]]);
        expect(wrapper.emitted('confirm')).toBeUndefined();
        // A single-use dialog has nothing to confirm.
        expect(byId('autofill-confirm')).toBeNull();
        wrapper.unmount();
    });

    // Two bare `.click()` calls in one tick: Vue draws on the next flush, so the caller's `busy`
    // cannot lock a button between them. The first press that reports is the only one heard until
    // the dialog is drawn again.
    describe('a double press', () => {
        beforeEach(() => {
            vi.useFakeTimers({ toFake: ['performance'] });
        });
        afterEach(() => {
            vi.useRealTimers();
        });

        it('on a single-mode entry picks once and asks to close once', async () => {
            const wrapper = await open();

            entry('1').click();
            entry('1').click();
            await flushPromises();

            expect(wrapper.emitted('pick')).toEqual([['Patience']]);
            expect(wrapper.emitted('update:open')).toEqual([[false]]);
            wrapper.unmount();
        });

        it('on confirm reports the ticked labels once', async () => {
            const wrapper = await open({ multiple: true });
            await click(entry('1'));

            byId('autofill-confirm')!.click();
            byId('autofill-confirm')!.click();
            await flushPromises();

            expect(wrapper.emitted('confirm')).toEqual([[['Patience']]]);
            wrapper.unmount();
        });

        it('on Cancel asks to close once, and a confirm after it is not heard', async () => {
            const wrapper = await open({ multiple: true });
            await click(entry('1'));

            byId('autofill-cancel')!.click();
            byId('autofill-cancel')!.click();
            byId('autofill-confirm')!.click();
            await flushPromises();

            expect(wrapper.emitted('update:open')).toEqual([[false]]);
            expect(wrapper.emitted('confirm')).toBeUndefined();
            wrapper.unmount();
        });

        it('reports on the first press after the dialog is closed and opened again inside the window', async () => {
            const wrapper = await open();
            entry('1').click();
            entry('1').click();
            await flushPromises();

            await wrapper.setProps({ open: false });
            await flushPromises();
            await wrapper.setProps({ open: true });
            await flushPromises();
            await click(entry('2'));

            expect(wrapper.emitted('pick')).toEqual([['Patience'], ['Curiosity']]);
            wrapper.unmount();
        });

        it('holds through a redraw of the dialog inside the window', async () => {
            const wrapper = await open({ multiple: true });
            await click(entry('1'));
            await click(byId('autofill-confirm'));
            expect(wrapper.emitted('confirm')).toHaveLength(1);

            await wrapper.setProps({ error: 'The profile could not be read.' });
            vi.advanceTimersByTime(150);
            byId('autofill-confirm')!.click();
            await flushPromises();

            expect(wrapper.emitted('confirm')).toHaveLength(1);
            wrapper.unmount();
        });

        it('reports again after the window, with the dialog open and nothing changed', async () => {
            const wrapper = await open({ multiple: true });
            await click(entry('1'));
            await click(byId('autofill-confirm'));

            vi.advanceTimersByTime(600);
            await click(byId('autofill-confirm'));

            expect(wrapper.emitted('confirm')).toHaveLength(2);
            wrapper.unmount();
        });
    });

    it('multiple emits the ticked labels on confirm', async () => {
        const wrapper = await open({ multiple: true });

        await click(entry('3'));
        await click(entry('1'));
        expect(byId('autofill-confirm')?.textContent?.trim()).toBe('Take over 2');
        await click(byId('autofill-confirm'));

        // In the list's order, not the order of the ticks.
        expect(wrapper.emitted('confirm')).toEqual([[['Patience', 'Teamwork']]]);
        // The caller closes it once the labels are taken over.
        expect(wrapper.emitted('update:open')).toBeUndefined();
        expect(wrapper.emitted('pick')).toBeUndefined();
        wrapper.unmount();
    });

    it('disabled labels cannot be ticked and say so', async () => {
        const wrapper = await open({
            multiple: true,
            // Trimmed and case-insensitive, like the section's own titles.
            disabledLabels: ['  teamwork '],
        });

        expect(entry('3').hasAttribute('disabled')).toBe(true);
        expect(document.body.textContent).toContain('already listed');
        expect(document.body.textContent?.match(/already listed/g)).toHaveLength(1);

        await click(entry('3'));
        expect(byId('autofill-confirm')?.hasAttribute('disabled')).toBe(true);
        wrapper.unmount();
    });

    it("draws the single-mode row's disabled and focus states as the control-state recipe says", async () => {
        const wrapper = await open({ disabledLabels: ['Teamwork'] });
        const row = entry('3');
        expect(row.tagName).toBe('BUTTON');
        expect(row.hasAttribute('disabled')).toBe(true);

        // Whole tokens, so `ring-ring/50` or `disabled:opacity-5` cannot satisfy a check.
        const tokens = row.className.split(/\s+/);
        for (const token of [
            'disabled:opacity-50',
            'disabled:cursor-not-allowed',
            'outline-none',
            'focus-visible:ring-2',
            'focus-visible:ring-inset',
            'focus-visible:ring-ring',
        ]) {
            expect(tokens, token).toContain(token);
        }
        // Inside a scrolling list the ring is inset and takes no offset; the row fades, it is
        // not recoloured (the multiple mode's checkbox fades the same way).
        expect(tokens.filter((t) => /ring-offset/.test(t))).toEqual([]);
        expect(tokens).not.toContain('disabled:text-muted-foreground');
        wrapper.unmount();
    });

    it('no more than limitLeft can be ticked', async () => {
        const wrapper = await open({ multiple: true, limitLeft: 2 });

        await click(entry('1'));
        await click(entry('2'));
        expect(entry('3').hasAttribute('disabled')).toBe(true);
        expect(entry('4').hasAttribute('disabled')).toBe(true);
        // The ticked ones stay reachable, so one can be swapped.
        expect(entry('1').hasAttribute('disabled')).toBe(false);

        await click(entry('3'));
        await click(byId('autofill-confirm'));
        expect(wrapper.emitted('confirm')).toEqual([[['Patience', 'Curiosity']]]);

        await click(entry('1'));
        expect(entry('3').hasAttribute('disabled')).toBe(false);
        wrapper.unmount();
    });

    it('confirm is disabled with nothing ticked', async () => {
        const wrapper = await open({ multiple: true });

        expect(byId('autofill-confirm')?.hasAttribute('disabled')).toBe(true);
        expect(byId('autofill-confirm')?.textContent?.trim()).toBe('Take over 0');
        await click(byId('autofill-confirm'));
        expect(wrapper.emitted('confirm')).toBeUndefined();

        await click(entry('1'));
        expect(byId('autofill-confirm')?.hasAttribute('disabled')).toBe(false);
        await click(entry('1'));
        expect(byId('autofill-confirm')?.hasAttribute('disabled')).toBe(true);
        wrapper.unmount();
    });

    it('confirm waits for the caller when it says so', async () => {
        const wrapper = await open({ multiple: true, confirmDisabled: true });

        await click(entry('1'));
        expect(byId('autofill-confirm')?.hasAttribute('disabled')).toBe(true);
        await click(byId('autofill-confirm'));
        expect(wrapper.emitted('confirm')).toBeUndefined();

        await wrapper.setProps({ confirmDisabled: false });
        await click(byId('autofill-confirm'));
        expect(wrapper.emitted('confirm')).toEqual([[['Patience']]]);
        wrapper.unmount();
    });

    it('shows the error and stays open', async () => {
        const wrapper = await open({ multiple: true, error: 'Not taken over: Curiosity' });

        expect(byId('autofill-error')?.textContent).toBe('Not taken over: Curiosity');
        expect(wrapper.emitted('update:open')).toBeUndefined();
        expect(byId('autofill-search')).not.toBeNull();
        wrapper.unmount();
    });

    it('drops a tick when its label becomes disabled, so a retry sends only what is left', async () => {
        const wrapper = await open({ multiple: true });

        await click(entry('1'));
        await click(entry('2'));
        // The first one was saved meanwhile and now shows up among the section's titles.
        await wrapper.setProps({ disabledLabels: ['Patience'] });
        await flushPromises();
        await click(byId('autofill-confirm'));

        expect(wrapper.emitted('confirm')).toEqual([[['Curiosity']]]);
        wrapper.unmount();
    });

    it('lets the caller tick exactly the labels that failed', async () => {
        const wrapper = await open({ multiple: true });

        await click(entry('1'));
        await click(entry('2'));
        (wrapper.vm as unknown as AutoFillDialogHandle).setTicked(['Curiosity']);
        await flushPromises();
        expect(byId('autofill-confirm')?.textContent?.trim()).toBe('Take over 1');
        await click(byId('autofill-confirm'));

        expect(wrapper.emitted('confirm')).toEqual([[['Curiosity']]]);
        wrapper.unmount();
    });

    it('starts empty every time it opens', async () => {
        const wrapper = await open({ multiple: true });
        await click(entry('1'));
        await typeSearch('neu');

        await wrapper.setProps({ open: false });
        await flushPromises();
        await wrapper.setProps({ open: true });
        await flushPromises();

        expect((byId('autofill-search') as HTMLInputElement).value).toBe('');
        expect(visibleEntries()).toEqual(['1', '2', '3', '4']);
        expect(byId('autofill-confirm')?.textContent?.trim()).toBe('Take over 0');
        wrapper.unmount();
    });

    it('cancels without acting, and locks while busy', async () => {
        const wrapper = await open({ multiple: true });
        await click(entry('1'));
        await click(byId('autofill-cancel'));
        expect(wrapper.emitted('update:open')).toEqual([[false]]);
        expect(wrapper.emitted('confirm')).toBeUndefined();

        await wrapper.setProps({ busy: true });
        expect(byId('autofill-confirm')?.hasAttribute('disabled')).toBe(true);
        expect(byId('autofill-cancel')?.hasAttribute('disabled')).toBe(true);
        wrapper.unmount();
    });

    it('locks every entry of a multiple dialog while busy, and keeps what was ticked', async () => {
        const wrapper = await open({ multiple: true });
        await click(entry('1'));

        await wrapper.setProps({ busy: true });
        expect(['1', '2', '3', '4'].every((v) => entry(v).hasAttribute('disabled'))).toBe(true);
        await click(entry('2'));
        await click(entry('1'));
        expect(byId('autofill-confirm')?.textContent?.trim()).toBe('Take over 1');

        await wrapper.setProps({ busy: false });
        expect(entry('2').hasAttribute('disabled')).toBe(false);
        await click(entry('2'));
        expect(byId('autofill-confirm')?.textContent?.trim()).toBe('Take over 2');
        wrapper.unmount();
    });

    it('renders the hint and both slots, and the default slot replaces the list', async () => {
        const wrapper = await open(
            { multiple: true, hint: 'Several can be picked · 2 of 3 left' },
            {
                'header-action': '<button type="button" data-testid="edit">Edit</button>',
                extra: '<div data-testid="rating">Rating</div>',
            },
        );
        expect(document.body.textContent).toContain('Several can be picked · 2 of 3 left');
        expect(byId('edit')).not.toBeNull();
        expect(byId('rating')).not.toBeNull();
        wrapper.unmount();
        document.body.innerHTML = '';

        const replaced = await open({}, { default: '<div data-testid="editor">Editor</div>' });
        expect(byId('editor')).not.toBeNull();
        expect(byId('autofill-search')).toBeNull();
        expect(visibleEntries()).toEqual([]);
        replaced.unmount();
    });

    it('puts the extra slot between the search and the list', async () => {
        const wrapper = await open(
            { multiple: true },
            { extra: '<div data-testid="rating">Rating</div>' },
        );
        const follows = (a: Element, b: Element) =>
            (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
        expect(follows(byId('autofill-search')!, byId('rating')!)).toBe(true);
        expect(follows(byId('rating')!, entry('1'))).toBe(true);
        wrapper.unmount();
    });

    it('shows the entry slot beside each ticked entry only, without ticking through it', async () => {
        const wrapper = mount(AutoFillDialog, {
            props: { open: true, entries: ENTRIES, ...LABELS, multiple: true },
            slots: {
                entry: `<template #entry="{ label, value }">
                    <button type="button" :data-testid="'stars-' + value">{{ label }}</button>
                </template>`,
            },
            attachTo: document.body,
        });
        await flushPromises();
        expect(byId('stars-1')).toBeNull();

        await click(entry('1'));
        await click(entry('3'));
        expect(byId('stars-1')?.textContent).toBe('Patience');
        expect(byId('stars-3')?.textContent).toBe('Teamwork');
        expect(byId('stars-2')).toBeNull();

        // A click on the slot's control leaves the tick alone.
        await click(byId('stars-1'));
        expect(entry('1').getAttribute('aria-checked')).toBe('true');
        wrapper.unmount();
    });

    it('ignores a request to close while busy, so a failure report is not swallowed', async () => {
        const wrapper = await open({ multiple: true, busy: true });

        await click(byId('dialog-close'));
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await flushPromises();
        expect(wrapper.emitted('update:open')).toBeUndefined();

        await wrapper.setProps({ busy: false });
        await click(byId('dialog-close'));
        expect(wrapper.emitted('update:open')).toEqual([[false]]);
        wrapper.unmount();
    });

    it('forwards closeAutoFocus so the caller can return the focus to its button', async () => {
        const wrapper = await open();

        await wrapper.setProps({ open: false });
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 10));

        expect(wrapper.emitted('closeAutoFocus')).toHaveLength(1);
        wrapper.unmount();
    });

    it('is announced with the hint once: the visible hint is hidden from assistive tech', async () => {
        const wrapper = await open({ multiple: true, hint: 'Several can be picked' });

        const dialog = document.querySelector('[role="dialog"]') as HTMLElement;
        const described = document.getElementById(dialog.getAttribute('aria-describedby')!);
        expect(described?.textContent).toBe('Several can be picked');
        expect(byId('autofill-hint')?.getAttribute('aria-hidden')).toBe('true');
        wrapper.unmount();
        document.body.innerHTML = '';

        // Without a hint there is no second reading of the title either.
        const plain = await open({ multiple: true });
        expect(
            (document.querySelector('[role="dialog"]') as HTMLElement).hasAttribute(
                'aria-describedby',
            ),
        ).toBe(false);
        plain.unmount();
    });

    it('never submits a surrounding form from its buttons', async () => {
        const wrapper = await open({ multiple: true });
        const buttons = [...document.querySelectorAll('[role="dialog"] button')];

        expect(buttons.length).toBeGreaterThan(0);
        expect(buttons.every((b) => b.getAttribute('type') === 'button')).toBe(true);
        wrapper.unmount();
    });

    it('keeps the default close label unless the caller passes its own', async () => {
        const plain = await open();
        expect(byId('dialog-close')?.getAttribute('aria-label')).toBe('Close');
        plain.unmount();
        document.body.innerHTML = '';

        const translated = await open({ closeLabel: 'Dismiss' });
        expect(byId('dialog-close')?.getAttribute('aria-label')).toBe('Dismiss');
        translated.unmount();
    });

    it('draws its refusal in --destructive, not a palette red', async () => {
        const wrapper = await open({ multiple: true, error: 'Not taken over: Curiosity' });

        // Compared as a token: `text-destructive/50` and `text-red-600` are different tokens
        // that a substring match over the markup would let through.
        const tokens = byId('autofill-error')?.className.split(/\s+/) ?? [];
        expect(tokens).toContain('text-destructive');
        expect(tokens.filter((token) => /^text-red-/.test(token))).toEqual([]);
        expect(tokens).not.toContain('text-destructive/50');
        wrapper.unmount();
    });

    it('opens the focus in the search field, not on the close control', async () => {
        const wrapper = await open();
        await new Promise((resolve) => setTimeout(resolve, 10));

        expect(document.activeElement).toBe(byId('autofill-search'));
        wrapper.unmount();
    });
});

describe('AutoFillDialog search without accents', () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });

    // Skills of the demo workshop's mechanics, one written with accents and one without.
    const SKILLS = [
        { value: '1', label: 'Wheel truing' },
        { value: '2', label: 'Rétro frame repair' },
        { value: '3', label: 'Cafe racer builds' },
    ];

    it('finds an accented label by its plain spelling, and a plain one by an accented spelling', async () => {
        const wrapper = await open({ entries: SKILLS });
        await typeSearch('retro');
        expect(visibleEntries()).toEqual(['2']);
        await typeSearch('CAFÉ');
        expect(visibleEntries()).toEqual(['3']);
        wrapper.unmount();
    });
});

import { DEFAULT_UI_LABELS, type UiLabels } from '@noix-dev/brix-core';
import { provideUiLabels } from '../../labels';
import { flushPromises, mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h } from 'vue';
import RichEditorLinkDialog from './RichEditorLinkDialog.vue';

/**
 * The dialog that replaced `window.prompt`. The prompt it replaces answered `null` for a cancel
 * AND for an empty field, so one branch covered two gestures; here they are two cases, and the
 * difference between them is what the dialog does with itself — a cancel closes, an empty
 * confirmation stays open with the caret still in the field.
 */

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

/** reka portals the panel to the body, so nothing below reads through the wrapper. */
const panel = () => document.querySelector<HTMLElement>('[role="dialog"]');
const field = () => document.querySelector<HTMLInputElement>('[role="dialog"] input');
const buttonNamed = (text: string) =>
    [...document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')].find(
        (button) => button.textContent?.trim() === text,
    );

/** A hand-dispatched event in the render's own tick is dropped by Vue; everything waits a tick. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 15));

async function mountDialog(
    accept: (url: string) => boolean = () => true,
    target?: string,
): Promise<VueWrapper> {
    const wrapper = mount(RichEditorLinkDialog, {
        props: { open: true, accept, target },
        attachTo: document.body,
    });
    mounted.push(wrapper);
    await flushPromises();
    await settle();
    return wrapper;
}

async function typeInto(value: string): Promise<void> {
    const input = field();
    if (!input) throw new Error('the dialog rendered no field');
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await flushPromises();
}

async function press(text: string): Promise<void> {
    const button = buttonNamed(text);
    if (!button) throw new Error(`the dialog has no button reading ${JSON.stringify(text)}`);
    button.click();
    await flushPromises();
    await settle();
}

describe('RichEditorLinkDialog', () => {
    it('hands back the URL that was typed, and closes', async () => {
        const accept = vi.fn(() => true);
        const wrapper = await mountDialog(accept);

        await typeInto('https://example.com/rim-tape');
        await press(DEFAULT_UI_LABELS.editorLinkConfirm);

        expect(accept.mock.calls).toEqual([['https://example.com/rim-tape']]);
        expect(wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
    });

    it('hands nothing back when it is cancelled, and closes', async () => {
        const accept = vi.fn(() => true);
        const wrapper = await mountDialog(accept);

        // Typed first, so the case measures the cancel rather than an untouched field.
        await typeInto('https://example.com/rim-tape');
        await press(DEFAULT_UI_LABELS.editorLinkCancel);

        expect(accept).not.toHaveBeenCalled();
        expect(wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
    });

    it('hands nothing back and stays open when the field holds nothing', async () => {
        const accept = vi.fn(() => true);
        const wrapper = await mountDialog(accept);

        // Whitespace rather than the empty string: both are "nothing typed", and a confirmation
        // that trimmed one but not the other would leave a link whose href is a space.
        await typeInto('   ');
        await press(DEFAULT_UI_LABELS.editorLinkConfirm);

        expect(accept).not.toHaveBeenCalled();
        // Not merely "closed with nothing": the dialog must not close at all, or the words the
        // reader selected are gone and they start again from the toolbar.
        expect(wrapper.emitted('update:open')).toBeUndefined();
        expect(panel()).not.toBeNull();
    });

    it('confirms on Enter in the field, which is where the focus already is', async () => {
        const accept = vi.fn(() => true);
        const wrapper = await mountDialog(accept);

        await typeInto('https://example.com/rim-tape');
        field()?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        await flushPromises();

        expect(accept.mock.calls).toEqual([['https://example.com/rim-tape']]);
        expect(wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
    });

    it('labels the field with the contract’s string, and ties the label to it', async () => {
        await mountDialog();

        const input = field();
        const label = document.querySelector<HTMLLabelElement>(
            `[role="dialog"] label[for="${input?.id ?? ''}"]`,
        );

        expect(input?.id).toBeTruthy();
        expect(label?.textContent?.trim()).toBe(DEFAULT_UI_LABELS.editorLinkField);
    });

    it('takes its heading, its hint and both buttons from the contract', async () => {
        // Deliberately none of the defaults: a hard-coded string anywhere in the component passes
        // the case above and fails this one.
        const words: Partial<UiLabels> = {
            editorLinkTitle: 'Attach a reference',
            editorLinkHint: 'Reaches the chosen words.',
            editorLinkField: 'Reference target',
            editorLinkCancel: 'Leave it',
            editorLinkConfirm: 'Attach',
        };
        const Host = defineComponent({
            setup() {
                provideUiLabels(words);
                return () => h(RichEditorLinkDialog, { open: true, accept: () => true });
            },
        });
        const wrapper = mount(Host, { attachTo: document.body });
        mounted.push(wrapper);
        await flushPromises();
        await settle();

        const text = panel()?.textContent ?? '';
        expect(text).toContain('Attach a reference');
        expect(text).toContain('Reaches the chosen words.');
        expect(text).toContain('Reference target');
        expect(buttonNamed('Leave it')).toBeDefined();
        expect(buttonNamed('Attach')).toBeDefined();
    });

    it('puts the focus in the field rather than on the way out', async () => {
        await mountDialog();

        // reka hands the focus to the first focusable element of the panel, which is the close
        // cross. A dialog holding one field is a dialog whose field is the reason it opened.
        expect(document.activeElement).toBe(field());
    });

    it('starts from the scheme again, not from what was typed and dropped', async () => {
        const wrapper = await mountDialog();

        await typeInto('https://example.com/rim-tape');
        await press(DEFAULT_UI_LABELS.editorLinkCancel);
        await wrapper.setProps({ open: false });
        await settle();
        await wrapper.setProps({ open: true });
        await settle();

        expect(field()?.value).toBe('https://');
    });

    describe('when the owner refuses the target', () => {
        const alertText = () =>
            document.querySelector('[role="dialog"] [role="alert"]')?.textContent?.trim();

        async function refuse(): Promise<{
            wrapper: VueWrapper;
            accept: ReturnType<typeof vi.fn>;
        }> {
            const accept = vi.fn(() => false);
            const wrapper = await mountDialog(accept);
            await typeInto('javascript:alert(1)');
            // A real press moves the focus to the button before the click lands; jsdom's click
            // does not, so the case does it, or "the focus is back in the field" proves nothing.
            buttonNamed(DEFAULT_UI_LABELS.editorLinkConfirm)?.focus();
            expect(document.activeElement).toBe(buttonNamed(DEFAULT_UI_LABELS.editorLinkConfirm));
            await press(DEFAULT_UI_LABELS.editorLinkConfirm);
            return { wrapper, accept };
        }

        it('stays open, marks the field invalid, says why and keeps the focus in the field', async () => {
            const { wrapper, accept } = await refuse();

            expect(accept.mock.calls).toEqual([['javascript:alert(1)']]);
            expect(wrapper.emitted('update:open')).toBeUndefined();
            expect(panel()).not.toBeNull();
            expect(field()?.getAttribute('aria-invalid')).toBe('true');
            expect(alertText()).toBe(DEFAULT_UI_LABELS.editorLinkInvalid);
            expect(document.activeElement).toBe(field());
        });

        it('says it in the application’s own wording', async () => {
            const Host = defineComponent({
                setup() {
                    provideUiLabels({ editorLinkInvalid: 'Not that one' });
                    return () => h(RichEditorLinkDialog, { open: true, accept: () => false });
                },
            });
            mounted.push(mount(Host, { attachTo: document.body }));
            await flushPromises();
            await settle();
            await typeInto('javascript:alert(1)');
            await press(DEFAULT_UI_LABELS.editorLinkConfirm);

            expect(alertText()).toBe('Not that one');
        });

        it('clears the message as soon as the field is edited', async () => {
            await refuse();

            await typeInto('https://example.test');

            expect(field()?.getAttribute('aria-invalid')).not.toBe('true');
            expect(alertText()).toBeUndefined();
        });

        it('shows no message the next time it opens', async () => {
            const { wrapper } = await refuse();

            await wrapper.setProps({ open: false });
            await settle();
            await wrapper.setProps({ open: true });
            await settle();

            expect(alertText()).toBeUndefined();
            expect(field()?.getAttribute('aria-invalid')).not.toBe('true');
        });

        it('shows no message on reopening when the field was left at the scheme', async () => {
            // The field never changes here, so the `url` watch cannot clear the message: only
            // the reset on opening does.
            const wrapper = await mountDialog(() => false);
            await press(DEFAULT_UI_LABELS.editorLinkConfirm);
            expect(alertText()).toBe(DEFAULT_UI_LABELS.editorLinkInvalid);

            await wrapper.setProps({ open: false });
            await settle();
            await wrapper.setProps({ open: true });
            await settle();

            expect(alertText()).toBeUndefined();
        });
    });

    describe('with the target of a link', () => {
        it('asks to remove it, and closes', async () => {
            const accept = vi.fn(() => true);
            const wrapper = await mountDialog(accept, 'https://example.com');
            await press('Remove link');
            expect(wrapper.emitted('remove')).toHaveLength(1);
            expect(accept).not.toHaveBeenCalled();
            expect(wrapper.emitted('update:open')?.at(-1)).toEqual([false]);
        });

        it('keeps its words while it is open, and reads the target again at the next opening', async () => {
            const wrapper = await mountDialog(() => true, 'https://example.com');
            await wrapper.setProps({ target: undefined });
            expect(document.querySelector('[role="dialog"]')?.textContent).toContain('Edit link');
            expect(field()?.value).toBe('https://example.com');
            await wrapper.setProps({ open: false });
            await settle();
            await wrapper.setProps({ open: true });
            await settle();
            expect(document.querySelector('[role="dialog"]')?.textContent).toContain('Add a link');
            expect(field()?.value).toBe('https://');
        });
    });

    it('keeps a file dropped on it, field and buttons alike, from the browser', async () => {
        await mountDialog();
        await settle();
        for (const target of [panel()!, field()!, buttonNamed(DEFAULT_UI_LABELS.editorLinkCancel)!])
            for (const type of ['dragenter', 'dragover', 'drop']) {
                const event = new Event(type, { bubbles: true, cancelable: true });
                Object.defineProperty(event, 'dataTransfer', { value: { types: ['Files'] } });
                target.dispatchEvent(event);
                expect(event.defaultPrevented, type).toBe(true);
            }
    });
});

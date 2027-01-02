import { DEFAULT_UI_LABELS, type UiLabels } from '@noix-dev/brix-core';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { type ComponentProps, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { installDomShims } from '../../test/dom';
import { RichEditorLinkDialog } from './RichEditorLinkDialog';

/**
 * The Vue suite's cases, case for case. A cancel and an empty field are two gestures here, and
 * the difference between them is what the dialog does with itself: a cancel closes, an empty
 * confirmation stays open with the caret still in the field.
 */

installDomShims();
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
});

/** The panel is portaled to the body, so nothing below reads through the container. */
const panel = () => document.querySelector<HTMLElement>('[role="dialog"]');
const field = () => document.querySelector<HTMLInputElement>('[role="dialog"] input');
const buttonNamed = (text: string) =>
    [...document.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')].find(
        (button) => button.textContent?.trim() === text,
    );

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 15)));

type Props = ComponentProps<typeof RichEditorLinkDialog>;

/**
 * The dialog as `RichEditor` holds it: the parent owns `open` and takes the dialog's requests.
 * The spies record what the dialog asked for, which is the Vue suite's `emitted`.
 */
function mountDialog(
    answer = true,
    target?: string,
): {
    onRemove: ReturnType<typeof vi.fn<() => void>>;
    setTarget: (target: string | undefined) => void;
    onConfirm: ReturnType<typeof vi.fn<(url: string) => boolean>>;
    onOpenChange: ReturnType<typeof vi.fn<(open: boolean) => void>>;
    setOpen: (open: boolean) => void;
} {
    const onConfirm = vi.fn<(url: string) => boolean>(() => answer);
    const onOpenChange = vi.fn<(open: boolean) => void>();
    const onRemove = vi.fn<() => void>();
    const control: {
        setOpen?: (open: boolean) => void;
        setTarget?: (target: string | undefined) => void;
    } = {};
    function Host() {
        const [open, setOpen] = useState(true);
        const [link, setLink] = useState(target);
        control.setOpen = setOpen;
        control.setTarget = setLink;
        const props: Props = {
            open,
            target: link,
            onOpenChange: (next) => {
                onOpenChange(next);
                setOpen(next);
            },
            accept: onConfirm,
            onRemove,
            onCloseAutoFocus: () => {},
        };
        return <RichEditorLinkDialog {...props} />;
    }
    render(<Host />);
    return {
        onConfirm,
        onOpenChange,
        onRemove,
        setOpen: (open) => act(() => control.setOpen?.(open)),
        setTarget: (next) => act(() => control.setTarget?.(next)),
    };
}

function typeInto(value: string): void {
    const input = field();
    if (!input) throw new Error('the dialog rendered no field');
    fireEvent.change(input, { target: { value } });
}

async function press(text: string): Promise<void> {
    const button = buttonNamed(text);
    if (!button) throw new Error(`the dialog has no button reading ${JSON.stringify(text)}`);
    act(() => button.click());
    await settle();
}

describe('RichEditorLinkDialog', () => {
    it('hands back the URL that was typed, and closes', async () => {
        const { onConfirm, onOpenChange } = mountDialog();

        typeInto('https://example.com/rim-tape');
        await press(DEFAULT_UI_LABELS.editorLinkConfirm);

        expect(onConfirm.mock.calls).toEqual([['https://example.com/rim-tape']]);
        expect(onOpenChange.mock.calls.at(-1)).toEqual([false]);
    });

    it('hands nothing back when it is cancelled, and closes', async () => {
        const { onConfirm, onOpenChange } = mountDialog();

        // Typed first, so the case measures the cancel rather than an untouched field.
        typeInto('https://example.com/rim-tape');
        await press(DEFAULT_UI_LABELS.editorLinkCancel);

        expect(onConfirm).not.toHaveBeenCalled();
        expect(onOpenChange.mock.calls.at(-1)).toEqual([false]);
    });

    it('hands nothing back and stays open when the field holds nothing', async () => {
        const { onConfirm, onOpenChange } = mountDialog();

        // Whitespace rather than the empty string: both are "nothing typed", and a confirmation
        // that trimmed one but not the other would leave a link whose href is a space.
        typeInto('   ');
        await press(DEFAULT_UI_LABELS.editorLinkConfirm);

        expect(onConfirm).not.toHaveBeenCalled();
        expect(onOpenChange).not.toHaveBeenCalled();
        expect(panel()).not.toBeNull();
    });

    it('confirms on Enter in the field, which is where the focus already is', () => {
        const { onConfirm, onOpenChange } = mountDialog();

        typeInto('https://example.com/rim-tape');
        fireEvent.keyDown(field()!, { key: 'Enter' });

        expect(onConfirm.mock.calls).toEqual([['https://example.com/rim-tape']]);
        expect(onOpenChange.mock.calls.at(-1)).toEqual([false]);
    });

    it('does not confirm on an Enter that settles an input-method choice', () => {
        const { onConfirm, onOpenChange } = mountDialog();

        typeInto('https://example.com/rim-tape');
        fireEvent.keyDown(field()!, { key: 'Enter', isComposing: true });

        expect(onConfirm).not.toHaveBeenCalled();
        expect(onOpenChange).not.toHaveBeenCalled();
    });

    it('labels the field with the contract’s string, and ties the label to it', () => {
        mountDialog();

        const input = field();
        const label = document.querySelector<HTMLLabelElement>(
            `[role="dialog"] label[for="${input?.id ?? ''}"]`,
        );

        expect(input?.id).toBeTruthy();
        expect(label?.textContent?.trim()).toBe(DEFAULT_UI_LABELS.editorLinkField);
    });

    it('takes its heading, its hint and both buttons from the contract', () => {
        // Deliberately none of the defaults: a hard-coded string anywhere in the component passes
        // the case above and fails this one.
        const words: Partial<UiLabels> = {
            editorLinkTitle: 'Attach a reference',
            editorLinkHint: 'Reaches the chosen words.',
            editorLinkField: 'Reference target',
            editorLinkCancel: 'Leave it',
            editorLinkConfirm: 'Attach',
        };
        render(
            <UiLabelsProvider labels={words}>
                <RichEditorLinkDialog
                    open
                    onOpenChange={() => {}}
                    accept={() => true}
                    onRemove={() => {}}
                    onCloseAutoFocus={() => {}}
                />
            </UiLabelsProvider>,
        );

        const text = panel()?.textContent ?? '';
        expect(text).toContain('Attach a reference');
        expect(text).toContain('Reaches the chosen words.');
        expect(text).toContain('Reference target');
        expect(buttonNamed('Leave it')).toBeDefined();
        expect(buttonNamed('Attach')).toBeDefined();
    });

    it('puts the focus in the field rather than on the way out', async () => {
        mountDialog();
        await settle();

        // With no close cross in front of it, the field is the panel's first focusable element.
        expect(document.activeElement).toBe(field());
    });

    it('draws the shipped dialog at its small size, with no close cross', () => {
        mountDialog();

        expect(panel()?.classList.contains('max-w-sm')).toBe(true);
        expect(document.querySelector('[data-testid="dialog-close"]')).toBeNull();
        expect(field()?.getAttribute('type')).toBe('url');
        expect(field()?.getAttribute('spellcheck')).toBe('false');
    });

    it('starts from the scheme again, not from what was typed and dropped', async () => {
        const { setOpen } = mountDialog();

        typeInto('https://example.com/rim-tape');
        await press(DEFAULT_UI_LABELS.editorLinkCancel);
        setOpen(false);
        await settle();
        setOpen(true);
        await settle();

        expect(field()?.value).toBe('https://');
    });

    describe('when the owner refuses the target', () => {
        const alertText = () =>
            document.querySelector('[role="dialog"] [role="alert"]')?.textContent?.trim();

        async function refuse() {
            const dialog = mountDialog(false);
            typeInto('javascript:alert(1)');
            // A real press moves the focus to the button before the click lands; jsdom's click
            // does not, so the case does it, or "the focus is back in the field" proves nothing.
            const confirm = buttonNamed(DEFAULT_UI_LABELS.editorLinkConfirm);
            act(() => confirm?.focus());
            expect(document.activeElement).toBe(confirm);
            await press(DEFAULT_UI_LABELS.editorLinkConfirm);
            return dialog;
        }

        it('stays open, marks the field invalid, says why and keeps the focus in the field', async () => {
            const { onConfirm, onOpenChange } = await refuse();

            expect(onConfirm.mock.calls).toEqual([['javascript:alert(1)']]);
            expect(onOpenChange).not.toHaveBeenCalled();
            expect(panel()).not.toBeNull();
            expect(field()?.getAttribute('aria-invalid')).toBe('true');
            expect(alertText()).toBe(DEFAULT_UI_LABELS.editorLinkInvalid);
            expect(document.activeElement).toBe(field());
        });

        it('says it in the application’s own wording', async () => {
            render(
                <UiLabelsProvider labels={{ editorLinkInvalid: 'Not that one' }}>
                    <RichEditorLinkDialog
                        open
                        onOpenChange={() => {}}
                        accept={() => false}
                        onRemove={() => {}}
                        onCloseAutoFocus={() => {}}
                    />
                </UiLabelsProvider>,
            );
            await settle();
            typeInto('javascript:alert(1)');
            await press(DEFAULT_UI_LABELS.editorLinkConfirm);

            expect(alertText()).toBe('Not that one');
        });

        it('clears the message as soon as the field is edited', async () => {
            await refuse();

            typeInto('https://example.test');
            await settle();

            expect(field()?.getAttribute('aria-invalid')).not.toBe('true');
            expect(alertText()).toBeUndefined();
        });

        it('shows no message the next time it opens', async () => {
            const { setOpen } = await refuse();

            setOpen(false);
            await settle();
            setOpen(true);
            await settle();

            expect(alertText()).toBeUndefined();
            expect(field()?.getAttribute('aria-invalid')).not.toBe('true');
        });
    });

    describe('with the target of a link', () => {
        it('asks to remove it, and closes', async () => {
            const { onConfirm, onOpenChange, onRemove } = mountDialog(true, 'https://example.com');
            await press('Remove link');
            expect(onRemove).toHaveBeenCalledTimes(1);
            expect(onConfirm).not.toHaveBeenCalled();
            expect(onOpenChange).toHaveBeenLastCalledWith(false);
        });

        it('keeps its words while it is open, and reads the target again at the next opening', async () => {
            const { setOpen, setTarget } = mountDialog(true, 'https://example.com');
            setTarget(undefined);
            expect(panel()?.textContent).toContain('Edit link');
            expect(field()?.value).toBe('https://example.com');
            setOpen(false);
            await settle();
            setOpen(true);
            await settle();
            expect(panel()?.textContent).toContain('Add a link');
            expect(field()?.value).toBe('https://');
        });
    });

    it('keeps a file dropped on it, field and buttons alike, from the browser', async () => {
        mountDialog();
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

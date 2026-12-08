import { type KeyboardEvent, useState } from 'react';
import { useUiLabels } from '../../labels';
import { Button } from '../button';
import { Dialog } from '../dialog';
import { FormField } from '../form-field';
import { Input } from '../input';

interface RichEditorLinkDialogProps {
    /** Whether the dialog is open. */
    open: boolean;
    /** Every request to open or close: a cancel, Escape, a press outside, a confirmation. */
    onOpenChange: (open: boolean) => void;
    /** The trimmed URL. Never the empty string: an empty field does not confirm. */
    onConfirm: (url: string) => void;
    /**
     * `Dialog`'s own, forwarded: this dialog has no trigger to hand the focus back to, and the
     * editor is where the reader was. The one holding the editor is the one that can focus it, so
     * the event goes up rather than the editor coming down as a prop.
     */
    onCloseAutoFocus: (event: Event) => void;
}

/**
 * The scheme the field opens with, as the approved design draws it. It is a starting point and
 * not a value the dialog insists on: a reader who clears the field cannot confirm, and one who
 * pastes a whole URL over it replaces it.
 */
const SCHEME = 'https://';

/**
 * Where the rich editor asks for a link's target. It is the shipped `Dialog`, `FormField` and
 * `Input` and nothing else, so the one colour utility it draws is the hint's
 * `text-muted-foreground`. Private to the family: the door does not export it.
 *
 * A cancel closes and hands nothing back; an empty confirmation **stays open** with the caret
 * still in the field, because closing it would lose the words the reader selected.
 *
 * It does not own the editor and never touches it. It hands a URL out through `onConfirm` and
 * leaves the selection, the link command and the focus to `RichEditor`.
 *
 * `hideClose` for the reason `ConfirmDialog` has it: the dialog is answered with its own two
 * buttons. With no cross in front of it, the field is the panel's first focusable element and
 * takes the focus as the dialog opens. Escape and a press outside still close it, which is a
 * cancel.
 */
export function RichEditorLinkDialog({
    open,
    onOpenChange,
    onConfirm,
    onCloseAutoFocus,
}: RichEditorLinkDialogProps) {
    const labels = useUiLabels();
    const [url, setUrl] = useState(SCHEME);

    // Every opening starts from the scheme, so a URL that was typed and dropped does not come back
    // the next time the dialog is asked for. Derived during render, which React allows for state
    // that follows a prop: it renders again at once, before anything is committed.
    const [shownOpen, setShownOpen] = useState(open);
    if (shownOpen !== open) {
        setShownOpen(open);
        if (open) setUrl(SCHEME);
    }

    function confirm(): void {
        const target = url.trim();
        if (target === '') {
            return;
        }
        onConfirm(target);
        onOpenChange(false);
    }

    function onEnter(event: KeyboardEvent<HTMLInputElement>): void {
        // Enter that confirms an input-method choice is not a request to add the link.
        if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
            event.preventDefault();
            confirm();
        }
    }

    return (
        <Dialog
            open={open}
            title={labels.editorLinkTitle}
            description={labels.editorLinkHint}
            size="sm"
            hideClose
            onOpenChange={onOpenChange}
            onCloseAutoFocus={onCloseAutoFocus}
            footer={
                <>
                    <Button
                        type="button"
                        variant="outline"
                        data-testid="rich-editor-link-cancel"
                        onClick={() => onOpenChange(false)}
                    >
                        {labels.editorLinkCancel}
                    </Button>
                    <Button type="button" data-testid="rich-editor-link-confirm" onClick={confirm}>
                        {labels.editorLinkConfirm}
                    </Button>
                </>
            }
        >
            <div className="grid gap-3">
                {/* Visible here and, through `description` above, announced with the dialog's
                    name: the focus goes straight to the field, so a reader who never reads the
                    body would otherwise not be told what the link attaches to. A screen reader
                    that walks the body therefore hears it twice, as in the Vue family. */}
                <p className="text-muted-foreground text-xs">{labels.editorLinkHint}</p>
                <FormField label={labels.editorLinkField}>
                    {({ id, describedBy }) => (
                        <Input
                            id={id}
                            value={url}
                            onValueChange={setUrl}
                            type="url"
                            spellCheck={false}
                            aria-describedby={describedBy}
                            onKeyDown={onEnter}
                        />
                    )}
                </FormField>
            </div>
        </Dialog>
    );
}

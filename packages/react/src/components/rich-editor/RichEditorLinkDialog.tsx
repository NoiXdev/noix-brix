import { RICH_EDITOR_LABELS, takeFileDrag } from '@noix-dev/brix-core';
import { type DragEvent, type KeyboardEvent, useRef, useState } from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { Button } from '../button';
import { Dialog } from '../dialog';
import { FormField } from '../form-field';
import { Input } from '../input';

interface RichEditorLinkDialogProps {
    /** Whether the dialog is open. */
    open: boolean;
    /**
     * The target of the link being edited, or nothing for a new one. Read as the dialog opens, and
     * kept until the next opening, so the words do not change while it closes.
     */
    target?: string;
    /** "Remove link" was pressed, which is drawn while one is edited. The dialog then closes. */
    onRemove: () => void;
    /** Every request to open or close: a cancel, Escape, a press outside, a confirmation. */
    onOpenChange: (open: boolean) => void;
    /**
     * Asked with the trimmed URL, never the empty string. `true` means the target was taken and
     * the dialog closes; `false` means it was refused and the dialog stays open.
     */
    accept: (url: string) => boolean;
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
 * With a `target` it edits that link: its own title, hint and confirming word, the target in the
 * field, and "Remove link" at the start of the footer. The field's text is selected as the dialog
 * opens, which the dialog library does.
 *
 * A cancel closes and hands nothing back; an empty confirmation **stays open** with the caret
 * still in the field, because closing it would lose the words the reader selected.
 *
 * It does not own the editor and never touches it. It hands a URL to `accept` and leaves the
 * selection, the link command and the focus to `RichEditor`. The editor's own link command is
 * the one judge of the target: this file holds no list of allowed schemes. A refused target
 * **keeps the dialog open**, marks the field invalid and says so with `editorLinkInvalid`; the
 * attempt moves no focus, and the field takes it back from the button that was pressed. Editing
 * the field, or opening the dialog again, clears the message.
 *
 * `hideClose` for the reason `ConfirmDialog` has it: the dialog is answered with its own two
 * buttons. With no cross in front of it, the field is the panel's first focusable element and
 * takes the focus as the dialog opens. Escape and a press outside still close it, which is a
 * cancel.
 */
export function RichEditorLinkDialog({
    open,
    target: given,
    onRemove,
    onOpenChange,
    accept,
    onCloseAutoFocus,
}: RichEditorLinkDialogProps) {
    const labels = useFamilyLabels(RICH_EDITOR_LABELS);
    const [editing, setEditing] = useState(given !== undefined);
    const [url, setUrl] = useState(given ?? SCHEME);
    const [refused, setRefused] = useState(false);
    const body = useRef<HTMLDivElement>(null);

    // Every opening starts from the scheme, or the edited link's target, so a URL that was typed and dropped does not come back
    // the next time the dialog is asked for. Derived during render, which React allows for state
    // that follows a prop: it renders again at once, before anything is committed.
    const [shownOpen, setShownOpen] = useState(open);
    if (shownOpen !== open) {
        setShownOpen(open);
        if (open) {
            setEditing(given !== undefined);
            setUrl(given ?? SCHEME);
            setRefused(false);
        }
    }

    function confirm(): void {
        const target = url.trim();
        if (target === '') {
            return;
        }
        if (accept(target)) {
            onOpenChange(false);
            return;
        }
        setRefused(true);
        // The press moved the focus to the button; the field is where the reader corrects it.
        body.current?.querySelector('input')?.focus();
    }

    // Editing the field withdraws the message: it was about the text that is no longer there.
    function edit(next: string): void {
        setUrl(next);
        setRefused(false);
    }

    function onEnter(event: KeyboardEvent<HTMLInputElement>): void {
        // Enter that confirms an input-method choice is not a request to add the link.
        if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
            event.preventDefault();
            confirm();
        }
    }

    // A file dropped on the dialog is for no field of it, and would open in place of the page.
    const keepFiles = (event: DragEvent<HTMLElement>): void => takeFileDrag(event.nativeEvent);

    const hint = editing ? labels.editorLinkEditHint : labels.editorLinkHint;

    return (
        <Dialog
            open={open}
            title={editing ? labels.editorLinkEditTitle : labels.editorLinkTitle}
            description={hint}
            size="sm"
            hideClose
            onDragEnter={keepFiles}
            onDragOver={keepFiles}
            onDrop={keepFiles}
            onOpenChange={onOpenChange}
            onCloseAutoFocus={onCloseAutoFocus}
            footer={
                <>
                    {editing ? (
                        <Button
                            type="button"
                            variant="outline"
                            className="me-auto"
                            data-testid="rich-editor-link-remove"
                            onClick={() => {
                                onRemove();
                                onOpenChange(false);
                            }}
                        >
                            {labels.editorLinkRemove}
                        </Button>
                    ) : null}
                    <Button
                        type="button"
                        variant="outline"
                        data-testid="rich-editor-link-cancel"
                        onClick={() => onOpenChange(false)}
                    >
                        {labels.editorLinkCancel}
                    </Button>
                    <Button type="button" data-testid="rich-editor-link-confirm" onClick={confirm}>
                        {editing ? labels.editorLinkSave : labels.editorLinkConfirm}
                    </Button>
                </>
            }
        >
            <div ref={body} className="grid gap-3">
                {/* Visible here and, through `description` above, announced with the dialog's
                    name: the focus goes straight to the field, so a reader who never reads the
                    body would otherwise not be told what the link attaches to. A screen reader
                    that walks the body therefore hears it twice, as in the Vue family. */}
                <p className="text-muted-foreground text-xs">{hint}</p>
                <FormField
                    label={labels.editorLinkField}
                    error={refused ? labels.editorLinkInvalid : undefined}
                >
                    {({ id, describedBy }) => (
                        <Input
                            id={id}
                            value={url}
                            onValueChange={edit}
                            type="url"
                            spellCheck={false}
                            aria-describedby={describedBy}
                            aria-invalid={refused ? true : undefined}
                            onKeyDown={onEnter}
                        />
                    )}
                </FormField>
            </div>
        </Dialog>
    );
}

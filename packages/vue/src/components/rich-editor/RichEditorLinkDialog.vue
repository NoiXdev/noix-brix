<script setup lang="ts">
import { RICH_EDITOR_LABELS, takeFileDrag } from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { computed, ref, useTemplateRef, watch } from 'vue';
import { Button } from '../button';
import { Dialog } from '../dialog';
import { FormField } from '../form-field';
import { Input } from '../input';

/**
 * Where the rich editor asks for a link's target. It is the shipped `Dialog`, `FormField` and
 * `Input` and nothing else — the panel, the label, the field edge and both buttons are already
 * roles one layer down, so the one colour utility it draws is the hint's `text-muted-foreground`,
 * which the approved mockup sets muted and at the extra-small size.
 *
 * **It replaces `window.prompt`**, which the ported source used. A native prompt cannot be
 * themed, cannot be reached by a test without a stub, and blocks the page — and it answered
 * `null` both for a cancel and for an empty field, so one branch stood for two gestures. Here
 * they are two: a cancel closes and hands nothing back, an empty confirmation **stays open**
 * with the caret still in the field, because closing it would lose the words the reader
 * selected and send them back to the toolbar.
 *
 * With a `target` it edits that link: its own title, hint and confirming word, the target in the
 * field, and "Remove link" at the start of the footer. The field's text is selected as the dialog
 * opens, which the dialog library does.
 *
 * It does not own the editor and never touches it. It hands a URL to `accept` and leaves the
 * selection, the link command and the focus to `RichEditor`, which is the one holding the
 * editor — a dialog that ran the command itself would need the editor as a prop and would be
 * untestable without one. `accept` answers whether the target was taken, and the editor's own
 * link command is the one judge: this file holds no list of allowed schemes. An accepted target
 * closes the dialog; a refused one **keeps it open**, marks the field invalid and says so with
 * `editorLinkInvalid`, because closing silently would lose the words the reader selected and
 * give them no hint why nothing happened. The attempt moves no focus, and the field takes it
 * back from the button that was pressed. Editing the field, or opening the dialog again, clears
 * the message.
 *
 * `hide-close` for the reason `ConfirmDialog` has it: the dialog is answered with its own two
 * buttons. That also settles where the focus lands — with no cross in front of it, the field is
 * the panel's first focusable element and reka puts the focus there itself, which is what a
 * dialog holding one field wants. Escape and a press outside still close it, which is a cancel.
 */

const props = defineProps<{
    open: boolean;
    /**
     * The target of the link being edited, or nothing for a new one. Read as the dialog opens, and
     * kept until the next opening, so the words do not change while it closes.
     */
    target?: string;
    /**
     * Asked with the trimmed URL, never the empty string. `true` means the target was taken and
     * the dialog closes; `false` means it was refused and the dialog stays open.
     */
    accept: (url: string) => boolean;
}>();

const emit = defineEmits<{
    (e: 'update:open', value: boolean): void;
    /** "Remove link" was pressed, which is drawn while one is edited. The dialog then closes. */
    (e: 'remove'): void;
    /**
     * `Dialog`'s own, forwarded: this dialog has no trigger for reka to hand the focus back to,
     * and the editor is where the reader was. The one holding the editor is the one that can
     * focus it, so the event goes up rather than the editor coming down as a prop.
     */
    (e: 'closeAutoFocus', event: Event): void;
}>();

const labels = useFamilyLabels(RICH_EDITOR_LABELS);

/**
 * The scheme the field opens with, as the approved design draws it. It is a starting point and
 * not a value the dialog insists on: a reader who clears the field cannot confirm, and one who
 * pastes a whole URL over it replaces it.
 */
const SCHEME = 'https://';

const editing = ref(props.target !== undefined);
const url = ref(props.target ?? SCHEME);
const refused = ref(false);
const body = useTemplateRef<HTMLElement>('body');

// Every opening starts from the scheme, or the edited link's target, so a URL that was typed and dropped does not come back
// the next time the dialog is asked for.
watch(
    () => props.open,
    (open) => {
        if (open) {
            editing.value = props.target !== undefined;
            url.value = props.target ?? SCHEME;
            refused.value = false;
        }
    },
);

// Editing the field withdraws the message: it was about the text that is no longer there.
watch(url, () => {
    refused.value = false;
});

const hint = computed(() =>
    editing.value ? labels.value.editorLinkEditHint : labels.value.editorLinkHint,
);

/** A file dropped on the dialog is for no field of it, and would open in place of the page. */
function keepFiles(event: DragEvent): void {
    takeFileDrag(event);
}

function remove(): void {
    emit('remove');
    emit('update:open', false);
}

function confirm(): void {
    const target = url.value.trim();
    if (target === '') {
        return;
    }
    if (props.accept(target)) {
        emit('update:open', false);
        return;
    }
    refused.value = true;
    // The press moved the focus to the button; the field is where the reader corrects it.
    body.value?.querySelector('input')?.focus();
}

function onEnter(event: KeyboardEvent): void {
    // Enter that confirms an input-method choice is not a request to add the link.
    if (!event.isComposing) {
        event.preventDefault();
        confirm();
    }
}
</script>

<template>
    <Dialog
        :open="props.open"
        :title="editing ? labels.editorLinkEditTitle : labels.editorLinkTitle"
        :description="hint"
        size="sm"
        hide-close
        v-on="{ dragenter: keepFiles, dragover: keepFiles, drop: keepFiles }"
        @update:open="(value: boolean) => emit('update:open', value)"
        @close-auto-focus="(event: Event) => emit('closeAutoFocus', event)"
    >
        <div ref="body" class="grid gap-3">
            <!-- Visible here and, through `description` above, announced with the dialog's name:
                 the focus goes straight to the field, so a reader who never reads the body would
                 otherwise not be told what the link attaches to. A screen reader that walks the
                 body therefore hears it twice. `Dialog` renders its description as a separate
                 screen-reader-only element; pointing it at this one would mean a consumer
                 `aria-describedby`, which makes reka log its "Missing Description" warning, so
                 the duplicate is accepted until `Dialog` changes. -->
            <p class="text-muted-foreground text-xs">{{ hint }}</p>
            <FormField
                :label="labels.editorLinkField"
                :error="refused ? labels.editorLinkInvalid : undefined"
            >
                <template #default="{ id, describedBy }">
                    <Input
                        :id="id"
                        v-model="url"
                        type="url"
                        spellcheck="false"
                        :aria-describedby="describedBy"
                        :aria-invalid="refused ? 'true' : undefined"
                        @keydown.enter="onEnter"
                    />
                </template>
            </FormField>
        </div>
        <template #footer>
            <Button
                v-if="editing"
                type="button"
                variant="outline"
                class="me-auto"
                data-testid="rich-editor-link-remove"
                @click="remove"
            >
                {{ labels.editorLinkRemove }}
            </Button>
            <Button
                type="button"
                variant="outline"
                data-testid="rich-editor-link-cancel"
                @click="emit('update:open', false)"
            >
                {{ labels.editorLinkCancel }}
            </Button>
            <Button type="button" data-testid="rich-editor-link-confirm" @click="confirm">
                {{ editing ? labels.editorLinkSave : labels.editorLinkConfirm }}
            </Button>
        </template>
    </Dialog>
</template>

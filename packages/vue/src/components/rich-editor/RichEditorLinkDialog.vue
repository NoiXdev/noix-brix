<script setup lang="ts">
import { useUiLabels } from '@noix-dev/brix-core';
import { ref, watch } from 'vue';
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
 * It does not own the editor and never touches it. It hands a URL out on `confirm` and leaves
 * the selection, the link command and the focus to `RichEditor`, which is the one holding the
 * editor — a dialog that ran the command itself would need the editor as a prop and would be
 * untestable without one.
 *
 * `hide-close` for the reason `ConfirmDialog` has it: the dialog is answered with its own two
 * buttons. That also settles where the focus lands — with no cross in front of it, the field is
 * the panel's first focusable element and reka puts the focus there itself, which is what a
 * dialog holding one field wants. Escape and a press outside still close it, which is a cancel.
 */

const props = defineProps<{ open: boolean }>();

const emit = defineEmits<{
    (e: 'update:open', value: boolean): void;
    /** The trimmed URL. Never the empty string: an empty field does not confirm. */
    (e: 'confirm', url: string): void;
    /**
     * `Dialog`'s own, forwarded: this dialog has no trigger for reka to hand the focus back to,
     * and the editor is where the reader was. The one holding the editor is the one that can
     * focus it, so the event goes up rather than the editor coming down as a prop.
     */
    (e: 'closeAutoFocus', event: Event): void;
}>();

const labels = useUiLabels();

/**
 * The scheme the field opens with, as the approved design draws it. It is a starting point and
 * not a value the dialog insists on: a reader who clears the field cannot confirm, and one who
 * pastes a whole URL over it replaces it.
 */
const SCHEME = 'https://';

const url = ref(SCHEME);

// Every opening starts from the scheme, so a URL that was typed and dropped does not come back
// the next time the dialog is asked for.
watch(
    () => props.open,
    (open) => {
        if (open) {
            url.value = SCHEME;
        }
    },
);

function confirm(): void {
    const target = url.value.trim();
    if (target === '') {
        return;
    }
    emit('confirm', target);
    emit('update:open', false);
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
        :title="labels.editorLinkTitle"
        :description="labels.editorLinkHint"
        size="sm"
        hide-close
        @update:open="(value: boolean) => emit('update:open', value)"
        @close-auto-focus="(event: Event) => emit('closeAutoFocus', event)"
    >
        <div class="grid gap-3">
            <!-- Visible here and, through `description` above, announced with the dialog's name:
                 the focus goes straight to the field, so a reader who never reads the body would
                 otherwise not be told what the link attaches to. A screen reader that walks the
                 body therefore hears it twice. `Dialog` renders its description as a separate
                 screen-reader-only element; pointing it at this one would mean a consumer
                 `aria-describedby`, which makes reka log its "Missing Description" warning, so
                 the duplicate is accepted until `Dialog` changes. -->
            <p class="text-muted-foreground text-xs">{{ labels.editorLinkHint }}</p>
            <FormField :label="labels.editorLinkField">
                <template #default="{ id, describedBy }">
                    <Input
                        :id="id"
                        v-model="url"
                        type="url"
                        spellcheck="false"
                        :aria-describedby="describedBy"
                        @keydown.enter="onEnter"
                    />
                </template>
            </FormField>
        </div>
        <template #footer>
            <Button
                type="button"
                variant="outline"
                data-testid="rich-editor-link-cancel"
                @click="emit('update:open', false)"
            >
                {{ labels.editorLinkCancel }}
            </Button>
            <Button type="button" data-testid="rich-editor-link-confirm" @click="confirm">
                {{ labels.editorLinkConfirm }}
            </Button>
        </template>
    </Dialog>
</template>

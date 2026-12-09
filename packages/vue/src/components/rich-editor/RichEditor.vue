<script setup lang="ts">
import { useUiLabels } from '../../labels';
import Link from '@tiptap/extension-link';
import StarterKit from '@tiptap/starter-kit';
import { Editor, EditorContent } from '@tiptap/vue-3';
import type { HTMLAttributes } from 'vue';
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { cn } from '../../lib/cn';
import { Button } from '../button';
import { BoldIcon, ItalicIcon, LinkIcon, ListIcon, ListOrderedIcon, UnderlineIcon } from '../icon';
import RichEditorLinkDialog from './RichEditorLinkDialog.vue';

/**
 * A rich text editor: six actions on a toolbar over an editable area, two-way bound to
 * `modelValue` as HTML.
 *
 * **THE DOOR.** This family carries the editor library as optional peer dependencies, so it is
 * not on the root barrel (ADR 0014): import it from `@noix-dev/brix-vue/rich-editor`, and install
 * `@tiptap/vue-3`, `@tiptap/starter-kit` and `@tiptap/extension-link` beside it. A consumer who
 * never renders an editor installs none of them.
 *
 * **THE SCHEMA IS THE KIT'S**, with its bundled link turned off in favour of the configured one
 * below (`rel="noreferrer noopener"`, `target="_blank"`). The toolbar reaches six of what the
 * kit brings; the rest of the schema — headings, quotes, inline code, rules — arrives by paste
 * and by stored HTML, which is why the content styles below cover more than six.
 *
 * **COLOUR.** Every colour here is a role or a share of one, and the content styles are brix's
 * own: the ported source named a typography plugin that was installed nowhere, so its lists had
 * no markers and its headings were the size of body text. They are written as descendant
 * variants on the editable area, the way `table/Table.vue` styles the elements it does not
 * render itself, because the element that will carry them is created by the library.
 *
 * **Known limit: the editor is built on mount, so a server renders the box and the toolbar and
 * no editable area.** That is the guard the chart and the code editor keep, here in the
 * library's own idiom (`useEditor` builds in `onMounted` for the same reason): nothing
 * constructs an editor where there is no DOM to own. The library would refuse to MOUNT one
 * anyway — measured, it checks for a document itself — so the markup cannot show whether this
 * guard holds, and the suite counts constructions instead. A server-rendered page will log
 * a hydration mismatch when the client adds the editable area, and a consumer who minds should
 * wrap this in a client-only boundary. Server rendering is not otherwise supported.
 *
 * **`update:modelValue` is the editor's own edits only.** A value arriving from outside re-seeds
 * the document with `emitUpdate: false`, so a parent that resets the field is not told what it
 * just wrote. `editor` is exposed for a consumer that needs a command this toolbar does not
 * carry.
 *
 * @slot bold-icon - - The bold button's glyph.
 * @slot italic-icon - - The italic button's glyph.
 * @slot underline-icon - - The underline button's glyph.
 * @slot bullet-list-icon - - The bullet-list button's glyph.
 * @slot ordered-list-icon - - The numbered-list button's glyph.
 * @slot link-icon - - The link button's glyph.
 */

const props = defineProps<{
    /** The document as HTML. */
    modelValue: string;
    /**
     * Attributes for the editable area itself — the element the library creates, which no
     * template here can reach. It is how a field names the control: `id`, `aria-label`,
     * `aria-describedby`. Live: a change is applied to the running editor.
     *
     * `class` is merged into the content styles rather than replacing them, through `cn`, so
     * a consumer can override one utility without losing the rest.
     */
    contentAttributes?: Record<string, string>;
    class?: HTMLAttributes['class'];
}>();

const emit = defineEmits<{
    /** Called with the document as HTML after every edit. */
    (e: 'update:modelValue', html: string): void;
}>();

const labels = useUiLabels();

/**
 * What the editable area draws, from roles, as descendant variants.
 *
 * Tailwind's reset strips the markers off a list and the size off a heading, so every one of
 * these rules is load-bearing rather than decorative: without them a typed list has no bullets
 * and a pasted heading reads as a paragraph, which is exactly the state the ported source
 * shipped in. The figures are the approved design's: headings at the step above body text, both
 * lists indented by one step with the marker in the muted ink, links in `--primary`, inline
 * code on a `--muted` chip, a quote behind a `--border` rule.
 *
 * It is one string on one element because that element is the library's, handed over through
 * `editorProps`: there is no component here to put a class on, and a `<style>` block would need
 * `:deep()` and would lose the role utilities' own dark-mode flip.
 */
const CONTENT_CLASS = [
    // The area itself. No outline of its own: the box below rings for the whole family.
    'min-h-14 px-3 py-2 text-base outline-none md:text-sm',
    // The first and last blocks sit against the padding rather than adding to it.
    '[&>:first-child]:mt-0 [&>:last-child]:mb-0',
    '[&_:is(h1,h2,h3,h4,h5,h6)]:font-bold',
    '[&_h1]:mt-5 [&_h1]:mb-2 [&_h1]:text-xl',
    '[&_h2]:mt-5 [&_h2]:mb-2 [&_h2]:text-lg',
    '[&_h3]:mt-4 [&_h3]:mb-1 [&_h3]:text-base',
    '[&_p]:my-3',
    '[&_:is(ul,ol)]:my-3 [&_:is(ul,ol)]:pl-5 [&_ul]:list-disc [&_ol]:list-decimal',
    '[&_li]:my-0.5 [&_li::marker]:text-muted-foreground',
    '[&_a]:text-primary [&_a]:underline [&_a]:underline-offset-2',
    '[&_code]:bg-muted [&_code]:text-foreground [&_code]:rounded-sm [&_code]:px-1.5 [&_code]:py-px [&_code]:font-mono [&_code]:text-[0.9em]',
    '[&_blockquote]:border-border [&_blockquote]:text-muted-foreground [&_blockquote]:my-3 [&_blockquote]:border-l-2 [&_blockquote]:pl-3',
    '[&_hr]:border-border [&_hr]:my-4 [&_hr]:border-t',
].join(' ');

/**
 * One toolbar button: the ghost button's own hover and focus, with the resting ink and the
 * active state of the approved design on top. `data-active` is the hook, so the look follows
 * the same attribute a reader's `aria-pressed` does.
 */
const TOOL_CLASS =
    'text-muted-foreground data-[active=true]:bg-muted data-[active=true]:text-foreground';

// Shallow on purpose: the editor is a large object that drives its own view, and a deep ref
// would make Vue walk it on every transaction.
const editor = shallowRef<Editor | undefined>();

// Bumped on every transaction so the toolbar's active state re-renders: the editor instance is
// not reactive, and `isActive` is a reading of its current state rather than a value.
const transactions = ref(0);

const linkOpen = ref(false);

/**
 * What the editable area carries: the family's content styles, and whatever the consumer needs
 * on the control itself. Their `class` is merged in rather than over, so the two cannot be
 * traded for one another by accident.
 */
function editableAttributes(): Record<string, string> {
    const { class: consumerClass, ...rest } = props.contentAttributes ?? {};
    return { ...rest, class: cn(CONTENT_CLASS, consumerClass) };
}

onMounted(() => {
    editor.value = new Editor({
        // Read here rather than at setup, so a value that arrived in between is the one seeded.
        content: props.modelValue,
        extensions: [
            // The kit bundles a link of its own; this one carries the attributes below.
            StarterKit.configure({ link: false }),
            Link.configure({
                // The editor is for writing, so a click inside it places the caret rather than
                // leaving the page.
                openOnClick: false,
                HTMLAttributes: { rel: 'noreferrer noopener', target: '_blank' },
            }),
        ],
        editorProps: { attributes: editableAttributes() },
        onUpdate: ({ editor: changed }) => emit('update:modelValue', changed.getHTML()),
        onTransaction: () => {
            transactions.value += 1;
        },
    });
});

const active = computed(() => {
    // Read so the computed is invalidated by a transaction, and by the editor arriving.
    void transactions.value;
    const current = editor.value;
    const canLink = current?.can().setMark('link') ?? false;
    return {
        bold: current?.isActive('bold') ?? false,
        italic: current?.isActive('italic') ?? false,
        underline: current?.isActive('underline') ?? false,
        bulletList: current?.isActive('bulletList') ?? false,
        orderedList: current?.isActive('orderedList') ?? false,
        link: current?.isActive('link') ?? false,
        // False where the mark cannot go at all: a code block, or a selection inside inline code.
        // A link there is refused whatever the target, so the button is not offered.
        canLink,
        // The editor exists but cannot set a link here: the button's accessible description says
        // why (a pointer user sees nothing, a disabled button takes no pointer events). Not while
        // the editor is merely not built yet, and never when the button is enabled.
        linkUnavailable: current !== undefined && !canLink,
    };
});

/**
 * A value from outside — a document loaded, a parent resetting the field after posting —
 * re-seeds the document. `emitUpdate: false`, because the parent already knows what it wrote.
 * `CodeEditor` chose the opposite: its re-seed is a document change like any other and is echoed
 * back out through its update listener. Each is a decision, not an oversight.
 *
 * **The comparison is the whole of the loop guard, and it has three outcomes rather than two.**
 * `update:modelValue` fires on every keystroke, and a `v-model` writes back what it heard:
 *
 * - an **identical** echo stops here, and this comparison is the whole of what stops it. It is
 *   the ordinary case — every keystroke under a plain `v-model` — and it is not harmless to let
 *   through: `setContent` replaces the document even when the new content equals the old, and
 *   ProseMirror then maps the selection to the END of the replacement, so the caret jumps out of
 *   the middle of a word (measured, and `RichEditor.test.ts` holds it). No flag of the kind the
 *   code editor keeps is needed for it: there the value is plain text and the comparison has the
 *   same shape, here the HTML the editor produced is the HTML it is handed back;
 * - a **changed** echo — a parent that trims, sanitises or normalises — wins, deliberately. It
 *   re-seeds the document and moves the caret, which is visible and is the honest outcome: the
 *   alternative is an editor and a model that disagree about what was written. `CodeEditor`
 *   takes that alternative on purpose and suppresses a changed write-back for the length of a
 *   keystroke, so the caret stays where it was; the two files weigh the same trade differently;
 * - a **late** echo loses an edit, and nothing here can tell: a parent that debounces, or round
 *   trips through a store, can write value N back after the editor has reached N+1, and the
 *   re-seed then discards the newer keystroke. A flag would not catch it either — by then the
 *   emit it would have guarded is long over. A consumer whose write-back is asynchronous should
 *   hold the value in the parent and write it back synchronously, or not at all.
 */
watch(
    () => props.modelValue,
    (value) => {
        const current = editor.value;
        if (!current || value === current.getHTML()) {
            return;
        }
        current.commands.setContent(value, { emitUpdate: false });
    },
);

// Live, so a field that renames its control mid-life is obeyed. The getter is the serialised
// attributes rather than the object: a parent that rebuilds the literal on every render — which
// is what `FormField`'s slot does on every keystroke — would otherwise reconfigure the running
// editor on each one.
watch(
    () => JSON.stringify(props.contentAttributes ?? {}),
    () => editor.value?.setOptions({ editorProps: { attributes: editableAttributes() } }),
);

onBeforeUnmount(() => {
    editor.value?.destroy();
    editor.value = undefined;
});

function toggleBold(): void {
    editor.value?.chain().focus().toggleBold().run();
}
function toggleItalic(): void {
    editor.value?.chain().focus().toggleItalic().run();
}
function toggleUnderline(): void {
    editor.value?.chain().focus().toggleUnderline().run();
}
function toggleBulletList(): void {
    editor.value?.chain().focus().toggleBulletList().run();
}
function toggleOrderedList(): void {
    editor.value?.chain().focus().toggleOrderedList().run();
}

/**
 * The link flow, and the one thing about it that is not obvious: the chain runs when the dialog
 * RETURNS, never before it opens. The selection is the editor's own state and survives the
 * focus moving into the dialog, so the words the reader chose are still chosen while they type
 * the URL — and a cancel leaves the document and the selection exactly as they were. A command
 * run on the way out instead would have to put the selection back.
 */
function setLink(url: string): boolean {
    // No `.focus()` in the chain: a refused target leaves the dialog open and the focus in its
    // field. An accepted one closes the dialog, and `returnFocus` below puts the caret back.
    // `run()` is false for two reasons: the link extension refuses the target (a script URL,
    // say), or the selection is where no link can go (a code block, inline code). The second
    // cannot happen from the toolbar, whose button is disabled there; the dialog itself holds
    // no list of schemes of its own.
    return editor.value?.chain().setLink({ href: url }).run() ?? false;
}

/**
 * The dialog has no trigger of its own for reka to hand the focus back to, so without this it
 * would fall to the page. It goes back into the editor, caret and all, which is where the reader
 * was — and `Dialog`'s own event is the place to do it, before reka moves anything.
 */
function returnFocus(event: Event): void {
    event.preventDefault();
    editor.value?.commands.focus();
}

defineExpose({ editor });
</script>

<template>
    <div
        data-slot="rich-editor"
        :class="
            cn(
                // The box, and the focus recipe for the whole family: what takes focus is the
                // library's own editable area inside it, so the ring is drawn on `focus-within`.
                // The resting edge is `--muted-foreground`, which is CLAUDE.md's rule for an
                // active text field, rather than the approved mockup's `--input`: that edge is a
                // contrast ratio of at most 1.82 over the ground it is drawn on, under the 3:1
                // an indicator needs, where this one is at least 4.73. `docs/design/README.md`
                // records the deviation and carries every figure, in one place.
                'border-muted-foreground focus-within:border-ring focus-within:ring-ring focus-within:ring-offset-background bg-background overflow-hidden rounded-lg border outline-none focus-within:ring-2 focus-within:ring-offset-2',
                props.class,
            )
        "
    >
        <!-- The hairline and the separators stay on `--input`, as the mockup draws them: they
             divide two areas inside one box, which is decoration, while the box's own edge is an
             indicator and is held to 3:1. -->
        <div
            role="group"
            :aria-label="labels.editorToolbar"
            data-testid="rich-editor-toolbar"
            class="border-input bg-muted/50 flex items-center gap-0.5 border-b px-1.5 py-1"
        >
            <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                :class="TOOL_CLASS"
                data-testid="rich-editor-bold"
                :data-active="active.bold"
                :aria-pressed="active.bold"
                :aria-label="labels.editorBold"
                @click="toggleBold"
            >
                <slot name="bold-icon"><BoldIcon /></slot>
            </Button>
            <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                :class="TOOL_CLASS"
                data-testid="rich-editor-italic"
                :data-active="active.italic"
                :aria-pressed="active.italic"
                :aria-label="labels.editorItalic"
                @click="toggleItalic"
            >
                <slot name="italic-icon"><ItalicIcon /></slot>
            </Button>
            <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                :class="TOOL_CLASS"
                data-testid="rich-editor-underline"
                :data-active="active.underline"
                :aria-pressed="active.underline"
                :aria-label="labels.editorUnderline"
                @click="toggleUnderline"
            >
                <slot name="underline-icon"><UnderlineIcon /></slot>
            </Button>
            <span aria-hidden="true" class="bg-input mx-1 h-4 w-px" />
            <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                :class="TOOL_CLASS"
                data-testid="rich-editor-bullet-list"
                :data-active="active.bulletList"
                :aria-pressed="active.bulletList"
                :aria-label="labels.editorBulletList"
                @click="toggleBulletList"
            >
                <slot name="bullet-list-icon"><ListIcon /></slot>
            </Button>
            <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                :class="TOOL_CLASS"
                data-testid="rich-editor-ordered-list"
                :data-active="active.orderedList"
                :aria-pressed="active.orderedList"
                :aria-label="labels.editorOrderedList"
                @click="toggleOrderedList"
            >
                <slot name="ordered-list-icon"><ListOrderedIcon /></slot>
            </Button>
            <span aria-hidden="true" class="bg-input mx-1 h-4 w-px" />
            <!-- The sixth opens a dialog rather than toggling a mark, so it says so and carries
                 no pressed state; `data-active` here means the caret is inside a link. -->
            <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                :class="TOOL_CLASS"
                data-testid="rich-editor-link"
                aria-haspopup="dialog"
                :data-active="active.link"
                :disabled="!active.canLink"
                :aria-label="labels.editorLink"
                :title="active.linkUnavailable ? labels.editorLinkUnavailable : undefined"
                @click="linkOpen = true"
            >
                <slot name="link-icon"><LinkIcon /></slot>
            </Button>
        </div>
        <EditorContent data-testid="rich-editor-content" :editor="editor" />
        <RichEditorLinkDialog
            v-model:open="linkOpen"
            :accept="setLink"
            @close-auto-focus="returnFocus"
        />
    </div>
</template>

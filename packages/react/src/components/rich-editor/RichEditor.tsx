import type { Editor } from '@tiptap/core';
import {
    type ComponentProps,
    type ReactNode,
    type Ref,
    useImperativeHandle,
    useMemo,
    useState,
} from 'react';
import { useUiLabels } from '../../labels';
import { cn } from '../../lib/cn';
import { nodeOr } from '../../lib/slotContent';
import { Button } from '../button';
import { BoldIcon, ItalicIcon, LinkIcon, ListIcon, ListOrderedIcon, UnderlineIcon } from '../icon';
import { RichEditorLinkDialog } from './RichEditorLinkDialog';
import { useEditorInstance } from './useEditorInstance';

/**
 * What the caller reaches through `ref`: the Vue family's `defineExpose({ editor })`. Not
 * exported, as the Vue family exports no name for it; a caller types its ref with
 * `ComponentProps<typeof RichEditor>['ref']`, and `Editor` is `@tiptap/core`'s, a peer the
 * caller has installed.
 */
interface RichEditorHandle {
    /**
     * The running editor, for a command this toolbar does not carry: `getHTML()`, `isEmpty`,
     * `commands.clearContent()`, `commands.focus()`. Read at call time: `null` until the editor
     * is built in the effect after the mount, and again once it is destroyed.
     */
    readonly editor: Editor | null;
}

type RichEditorProps = Omit<ComponentProps<'div'>, 'children' | 'defaultValue' | 'ref'> & {
    /**
     * The document as HTML. Give it and the caller owns it; leave it out and the editor keeps its
     * own. A parent that stops giving it leaves the document as it is.
     */
    value?: string;
    /**
     * Called with the document as HTML after every edit. The editor's own edits only: a `value`
     * that arrives from outside re-seeds the document without being reported back.
     */
    onValueChange?: (html: string) => void;
    /** The starting document while the editor keeps its own. Read once, when it is built. */
    defaultValue?: string;
    /**
     * Attributes for the editable area itself — the element the library creates, which no markup
     * here can reach. It is how a field names the control: `id`, `aria-label`,
     * `aria-describedby`. Live: a change is applied to the running editor.
     *
     * `class` is merged into the content styles rather than replacing them, through `cn`, so
     * a consumer can override one utility without losing the rest.
     */
    contentAttributes?: Record<string, string>;
    /** The bold button's glyph. */
    boldIcon?: ReactNode;
    /** The italic button's glyph. */
    italicIcon?: ReactNode;
    /** The underline button's glyph. */
    underlineIcon?: ReactNode;
    /** The bullet-list button's glyph. */
    bulletListIcon?: ReactNode;
    /** The numbered-list button's glyph. */
    orderedListIcon?: ReactNode;
    /** The link button's glyph. */
    linkIcon?: ReactNode;
    /** Reaches the running `editor`. */
    ref?: Ref<RichEditorHandle>;
};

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
 * `editorProps`: there is no component here to put a class on.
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

/**
 * What the editable area carries: the family's content styles, and whatever the consumer needs
 * on the control itself. Their `class` is merged in rather than over, so the two cannot be
 * traded for one another by accident.
 */
function editableAttributes(
    contentAttributes: Record<string, string> | undefined,
): Record<string, string> {
    const { class: consumerClass, ...rest } = contentAttributes ?? {};
    return { ...rest, class: cn(CONTENT_CLASS, consumerClass) };
}

/**
 * A rich text editor: six actions on a toolbar over an editable area, two-way bound to `value`
 * as HTML.
 *
 * **THE DOOR.** This family carries the editor library as optional peer dependencies, so it is
 * not on the root barrel (ADR 0014): import it from `@noix-dev/brix-react/rich-editor`, and
 * install `@tiptap/core`, `@tiptap/starter-kit` and `@tiptap/extension-link` beside it. A
 * consumer who never renders an editor installs none of them. There is no wrapping library: the
 * editor is the library's own class, built in an effect on the element below the toolbar.
 *
 * **THE SCHEMA IS THE KIT'S**, with its bundled link turned off in favour of the configured one
 * (`rel="noreferrer noopener"`, `target="_blank"`). The toolbar reaches six of what the kit
 * brings; the rest of the schema — headings, quotes, inline code, rules — arrives by paste and
 * by stored HTML, which is why the content styles cover more than six.
 *
 * **COLOUR.** Every colour here is a role or a share of one, and the content styles are brix's
 * own, written as descendant variants on the editable area, because the element that carries
 * them is created by the library.
 *
 * **Known limit: with no document there is no editor.** It is built in an effect, which never
 * runs on a server, so a server renders the box, the toolbar and an empty host. The client then
 * adds the editable area; a consumer who minds wraps this in a client-only boundary. Server
 * rendering is not otherwise supported.
 *
 * **`onValueChange` is the editor's own edits only.** A value arriving from outside re-seeds the
 * document without being reported, so a parent that resets the field is not told what it just
 * wrote; a value equal to the document changes nothing and leaves the caret where it is. A parent
 * that answers an edit with a CHANGED value (a trim, a sanitiser) re-seeds the document, which
 * moves the caret: the editor and the parent then agree about what was written. A parent that
 * writes back late (debounced, or through a store) can write an older value over a newer edit;
 * write back synchronously or not at all. `ref` reaches the running `editor` for a command this
 * toolbar does not carry.
 *
 * Attributes and `className` land on the box.
 */
export function RichEditor({
    value,
    onValueChange,
    defaultValue,
    contentAttributes,
    boldIcon,
    italicIcon,
    underlineIcon,
    bulletListIcon,
    orderedListIcon,
    linkIcon,
    ref,
    className,
    ...rest
}: RichEditorProps) {
    const labels = useUiLabels();
    const [linkOpen, setLinkOpen] = useState(false);

    const { hostRef, editorRef, editor, transactions } = useEditorInstance({
        value,
        defaultValue,
        attributes: editableAttributes(contentAttributes),
        onUpdate: (html) => onValueChange?.(html),
    });

    // Read at call time, so the handle is stable and never holds a destroyed editor.
    useImperativeHandle(
        ref,
        () => ({
            get editor() {
                return editorRef.current;
            },
        }),
        [editorRef],
    );

    const active = useMemo(() => {
        // Read so the reading is taken again after a transaction, and when the editor arrives.
        void transactions;
        const canLink = editor?.can().setMark('link') ?? false;
        return {
            bold: editor?.isActive('bold') ?? false,
            italic: editor?.isActive('italic') ?? false,
            underline: editor?.isActive('underline') ?? false,
            bulletList: editor?.isActive('bulletList') ?? false,
            orderedList: editor?.isActive('orderedList') ?? false,
            link: editor?.isActive('link') ?? false,
            // False where the mark cannot go at all: a code block, or a selection inside inline
            // code. A link there is refused whatever the target, so the button is not offered.
            canLink,
            // The editor exists but cannot set a link here: the button's accessible description
            // says why (a pointer user sees nothing, a disabled button takes no pointer events).
            // Not while the editor is merely not built yet, and never when enabled.
            linkUnavailable: editor != null && !canLink,
        };
    }, [editor, transactions]);

    function toggleBold(): void {
        editorRef.current?.chain().focus().toggleBold().run();
    }
    function toggleItalic(): void {
        editorRef.current?.chain().focus().toggleItalic().run();
    }
    function toggleUnderline(): void {
        editorRef.current?.chain().focus().toggleUnderline().run();
    }
    function toggleBulletList(): void {
        editorRef.current?.chain().focus().toggleBulletList().run();
    }
    function toggleOrderedList(): void {
        editorRef.current?.chain().focus().toggleOrderedList().run();
    }

    /**
     * The link flow, and the one thing about it that is not obvious: the chain runs when the
     * dialog RETURNS, never before it opens. The selection is the editor's own state and survives
     * the focus moving into the dialog, so the words the reader chose are still chosen while they
     * type the URL — and a cancel leaves the document and the selection exactly as they were.
     */
    function setLink(url: string): boolean {
        // No `.focus()` in the chain: a refused target leaves the dialog open and the focus in
        // its field. An accepted one closes the dialog, and `returnFocus` puts the caret back.
        // `run()` is false for two reasons: the link extension refuses the target, or the
        // selection is where no link can go (a code block, inline code). The second cannot happen
        // from the toolbar, whose button is disabled there.
        return editorRef.current?.chain().setLink({ href: url }).run() ?? false;
    }

    /**
     * The dialog has no trigger of its own to hand the focus back to, so without this it would
     * fall to the element that held it before, or to the page. It goes back into the editor,
     * caret and all, which is where the reader was.
     */
    function returnFocus(event: Event): void {
        event.preventDefault();
        editorRef.current?.commands.focus();
    }

    return (
        <div
            {...rest}
            data-slot="rich-editor"
            className={cn(
                // The box, and the focus recipe for the whole family: what takes focus is the
                // library's own editable area inside it, so the ring is drawn on `focus-within`.
                // The resting edge is `--muted-foreground`, which is CLAUDE.md's rule for an
                // active text field, rather than the approved mockup's `--input`: that edge is a
                // contrast ratio of at most 1.82 over the ground it is drawn on, under the 3:1
                // an indicator needs, where this one is at least 4.73. `docs/design/README.md`
                // records the deviation and carries every figure, in one place.
                'border-muted-foreground focus-within:border-ring focus-within:ring-ring focus-within:ring-offset-background bg-background overflow-hidden rounded-lg border outline-none focus-within:ring-2 focus-within:ring-offset-2',
                className,
            )}
        >
            {/* The hairline and the separators stay on `--input`, as the mockup draws them: they
                divide two areas inside one box, which is decoration, while the box's own edge is
                an indicator and is held to 3:1. */}
            <div
                role="group"
                aria-label={labels.editorToolbar}
                data-testid="rich-editor-toolbar"
                className="border-input bg-muted/50 flex items-center gap-0.5 border-b px-1.5 py-1"
            >
                <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className={TOOL_CLASS}
                    data-testid="rich-editor-bold"
                    data-active={active.bold}
                    aria-pressed={active.bold}
                    aria-label={labels.editorBold}
                    onClick={toggleBold}
                >
                    {nodeOr(boldIcon, <BoldIcon />)}
                </Button>
                <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className={TOOL_CLASS}
                    data-testid="rich-editor-italic"
                    data-active={active.italic}
                    aria-pressed={active.italic}
                    aria-label={labels.editorItalic}
                    onClick={toggleItalic}
                >
                    {nodeOr(italicIcon, <ItalicIcon />)}
                </Button>
                <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className={TOOL_CLASS}
                    data-testid="rich-editor-underline"
                    data-active={active.underline}
                    aria-pressed={active.underline}
                    aria-label={labels.editorUnderline}
                    onClick={toggleUnderline}
                >
                    {nodeOr(underlineIcon, <UnderlineIcon />)}
                </Button>
                <span aria-hidden="true" className="bg-input mx-1 h-4 w-px" />
                <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className={TOOL_CLASS}
                    data-testid="rich-editor-bullet-list"
                    data-active={active.bulletList}
                    aria-pressed={active.bulletList}
                    aria-label={labels.editorBulletList}
                    onClick={toggleBulletList}
                >
                    {nodeOr(bulletListIcon, <ListIcon />)}
                </Button>
                <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className={TOOL_CLASS}
                    data-testid="rich-editor-ordered-list"
                    data-active={active.orderedList}
                    aria-pressed={active.orderedList}
                    aria-label={labels.editorOrderedList}
                    onClick={toggleOrderedList}
                >
                    {nodeOr(orderedListIcon, <ListOrderedIcon />)}
                </Button>
                <span aria-hidden="true" className="bg-input mx-1 h-4 w-px" />
                {/* The sixth opens a dialog rather than toggling a mark, so it says so and
                    carries no pressed state; `data-active` here means the caret is inside a
                    link. */}
                <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className={TOOL_CLASS}
                    data-testid="rich-editor-link"
                    aria-haspopup="dialog"
                    data-active={active.link}
                    disabled={!active.canLink}
                    aria-label={labels.editorLink}
                    title={active.linkUnavailable ? labels.editorLinkUnavailable : undefined}
                    onClick={() => setLinkOpen(true)}
                >
                    {nodeOr(linkIcon, <LinkIcon />)}
                </Button>
            </div>
            {/* The element the library puts its editable area in, as the Vue family's
                `EditorContent` draws it. */}
            <div ref={hostRef} data-testid="rich-editor-content" />
            <RichEditorLinkDialog
                open={linkOpen}
                onOpenChange={setLinkOpen}
                accept={setLink}
                onCloseAutoFocus={returnFocus}
            />
        </div>
    );
}

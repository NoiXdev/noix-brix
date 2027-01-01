import { formatLabel, type RichEditorFeature, type RichEditorLabels } from '@noix-dev/brix-core';
import type { Editor } from '@tiptap/core';
import type { ComponentType, SVGProps } from 'react';
import {
    BoldIcon,
    CodeIcon,
    Heading1Icon,
    Heading2Icon,
    Heading3Icon,
    Heading4Icon,
    Heading5Icon,
    Heading6Icon,
    ItalicIcon,
    LinkIcon,
    ListIcon,
    ListOrderedIcon,
    RemoveFormattingIcon,
    SquareCodeIcon,
    StrikethroughIcon,
    TextQuoteIcon,
    UnderlineIcon,
} from '../icon';

/**
 * One built-in toolbar button, private to the family: what a feature token draws and does. The
 * toolbar's groups and their order come from core's `richEditorToolbar`; this table says, per
 * token, the glyph, the accessible name and the command. `horizontalRule` is schema only and
 * has no entry.
 */
export interface ToolbarTool {
    /** The button's `data-testid`, `rich-editor-<suffix>`. */
    testId: string;
    /** The accessible name, from the label contract. */
    label: (labels: RichEditorLabels) => string;
    /** The library's own shortcut for the command, as core's `shortcutKeys` reads it. */
    shortcut?: string;
    /** The default glyph. */
    icon: ComponentType<SVGProps<SVGSVGElement>>;
    /** The prop whose node replaces the glyph; only today's six have one. */
    iconProp?:
        | 'boldIcon'
        | 'italicIcon'
        | 'underlineIcon'
        | 'bulletListIcon'
        | 'orderedListIcon'
        | 'linkIcon';
    /**
     * Whether the button is a toggle, which carries `aria-pressed`. The link button reads
     * `isActive` for its look and opens a dialog, so it is no toggle; neither is the button that
     * removes formatting, which reads no state at all.
     */
    toggle: boolean;
    /** The state the look follows (`data-active`); none for the button that removes formatting. */
    isActive?: (editor: Editor) => boolean;
    /** The command, on a chain that has focused the editor. None for the link, which asks first. */
    run?: (editor: Editor) => void;
}

function heading(
    level: 1 | 2 | 3 | 4 | 5 | 6,
    icon: ComponentType<SVGProps<SVGSVGElement>>,
): ToolbarTool {
    return {
        testId: `heading-${level}`,
        label: (labels) => formatLabel(labels.editorHeading, { level }),
        shortcut: `Mod-Alt-${level}`,
        icon,
        toggle: true,
        isActive: (editor) => editor.isActive('heading', { level }),
        run: (editor) => editor.chain().focus().toggleHeading({ level }).run(),
    };
}

/** Every token that draws a button. */
export const TOOLBAR_TOOLS: Partial<Record<RichEditorFeature, ToolbarTool>> = {
    bold: {
        testId: 'bold',
        label: (labels) => labels.editorBold,
        shortcut: 'Mod-b',
        icon: BoldIcon,
        iconProp: 'boldIcon',
        toggle: true,
        isActive: (editor) => editor.isActive('bold'),
        run: (editor) => editor.chain().focus().toggleBold().run(),
    },
    italic: {
        testId: 'italic',
        label: (labels) => labels.editorItalic,
        shortcut: 'Mod-i',
        icon: ItalicIcon,
        iconProp: 'italicIcon',
        toggle: true,
        isActive: (editor) => editor.isActive('italic'),
        run: (editor) => editor.chain().focus().toggleItalic().run(),
    },
    underline: {
        testId: 'underline',
        label: (labels) => labels.editorUnderline,
        shortcut: 'Mod-u',
        icon: UnderlineIcon,
        iconProp: 'underlineIcon',
        toggle: true,
        isActive: (editor) => editor.isActive('underline'),
        run: (editor) => editor.chain().focus().toggleUnderline().run(),
    },
    strike: {
        testId: 'strike',
        label: (labels) => labels.editorStrike,
        shortcut: 'Mod-Shift-s',
        icon: StrikethroughIcon,
        toggle: true,
        isActive: (editor) => editor.isActive('strike'),
        run: (editor) => editor.chain().focus().toggleStrike().run(),
    },
    code: {
        testId: 'code',
        label: (labels) => labels.editorCode,
        shortcut: 'Mod-e',
        icon: CodeIcon,
        toggle: true,
        isActive: (editor) => editor.isActive('code'),
        run: (editor) => editor.chain().focus().toggleCode().run(),
    },
    heading1: heading(1, Heading1Icon),
    heading2: heading(2, Heading2Icon),
    heading3: heading(3, Heading3Icon),
    heading4: heading(4, Heading4Icon),
    heading5: heading(5, Heading5Icon),
    heading6: heading(6, Heading6Icon),
    bulletList: {
        testId: 'bullet-list',
        label: (labels) => labels.editorBulletList,
        shortcut: 'Mod-Shift-8',
        icon: ListIcon,
        iconProp: 'bulletListIcon',
        toggle: true,
        isActive: (editor) => editor.isActive('bulletList'),
        run: (editor) => editor.chain().focus().toggleBulletList().run(),
    },
    orderedList: {
        testId: 'ordered-list',
        label: (labels) => labels.editorOrderedList,
        shortcut: 'Mod-Shift-7',
        icon: ListOrderedIcon,
        iconProp: 'orderedListIcon',
        toggle: true,
        isActive: (editor) => editor.isActive('orderedList'),
        run: (editor) => editor.chain().focus().toggleOrderedList().run(),
    },
    blockquote: {
        testId: 'blockquote',
        label: (labels) => labels.editorBlockquote,
        shortcut: 'Mod-Shift-b',
        icon: TextQuoteIcon,
        toggle: true,
        isActive: (editor) => editor.isActive('blockquote'),
        run: (editor) => editor.chain().focus().toggleBlockquote().run(),
    },
    codeBlock: {
        testId: 'code-block',
        label: (labels) => labels.editorCodeBlock,
        shortcut: 'Mod-Alt-c',
        icon: SquareCodeIcon,
        toggle: true,
        isActive: (editor) => editor.isActive('codeBlock'),
        run: (editor) => editor.chain().focus().toggleCodeBlock().run(),
    },
    link: {
        testId: 'link',
        label: (labels) => labels.editorLink,
        icon: LinkIcon,
        iconProp: 'linkIcon',
        toggle: false,
        isActive: (editor) => editor.isActive('link'),
    },
    clearFormatting: {
        testId: 'clear-formatting',
        label: (labels) => labels.editorClearFormatting,
        icon: RemoveFormattingIcon,
        toggle: false,
        // Marks first, then the blocks: a heading or a quote back to a paragraph, a list item
        // out of its list.
        run: (editor) => editor.chain().focus().unsetAllMarks().clearNodes().run(),
    },
};

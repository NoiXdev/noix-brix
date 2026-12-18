import { formatMergeField, type MergeField, RICH_EDITOR_LABELS } from '@noix-dev/brix-core';
import type { Editor } from '@tiptap/core';
import { Fragment } from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { Button } from '../button';
import { BracesIcon, ChevronDownIcon } from '../icon';
import {
    MenuContent,
    MenuGroup,
    MenuItem,
    MenuLabel,
    MenuRoot,
    MenuSeparator,
    MenuTrigger,
    menuItemHintClass,
    menuLabelClass,
} from '../menu';
import { menuItemLayoutClass } from '../menu/menuClasses';
import { groupMergeFields } from './fieldMenu';

/**
 * The rich editor's "Field" menu, private to the family, as the Vue family's
 * `RichEditorFieldMenu` is: one toolbar button, a braces glyph and the word "Field", that opens the
 * shipped `Menu`. The fields without a group come first, under no heading; then each group, under
 * its name, in the order its first field appears, with a separator between them. Each row is a
 * field's label with its `{{token}}` as a monospace hint. The button opens on the pointer down, as
 * every menu trigger of this package does.
 *
 * Choosing a row inserts the field's chip at the caret, over the selection, and says so. The menu
 * returns the focus to the text, caret and all, rather than to its button, as the table menu does.
 */
export function RichEditorFieldMenu({
    editor,
    inCode,
    fields,
    toolClass,
    onInserted,
}: {
    /** The running editor, or nothing before it is built and while it is read-only. */
    editor: Editor | null;
    /** Whether the caret is in a code block, where no chip goes: the button is disabled there. */
    inCode: boolean;
    /** The fields, read live, less those whose token could not be read back. */
    fields: readonly MergeField[];
    /** The toolbar button's look, the family's. */
    toolClass: string;
    /** A field was chosen and its chip inserted. */
    onInserted: (field: MergeField) => void;
}) {
    const labels = useFamilyLabels(RICH_EDITOR_LABELS);
    const groups = groupMergeFields(fields);

    /** Inserts the chosen field's chip, which takes the focus back to the text. */
    function choose(field: MergeField): void {
        if (editor == null || editor.isDestroyed) return;
        editor
            .chain()
            .focus()
            .insertContent({ type: 'mergeField', attrs: { token: field.token } })
            .run();
        onInserted(field);
    }

    return (
        <MenuRoot>
            <MenuTrigger asChild>
                <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className={toolClass}
                    data-testid="rich-editor-fields"
                    aria-label={labels.editorMergeField}
                    disabled={editor == null || inCode || groups.length === 0}
                >
                    <BracesIcon />
                    <span>{labels.editorMergeFieldButton}</span>
                    <ChevronDownIcon className="-ms-px size-3" />
                </Button>
            </MenuTrigger>
            {/* Named by its trigger, as the table menu is: a label of its own would say it twice. */}
            <MenuContent
                align="start"
                data-testid="rich-editor-fields-menu"
                onCloseAutoFocus={(event) => {
                    event.preventDefault();
                    if (editor != null && !editor.isDestroyed) editor.commands.focus();
                }}
            >
                {groups.map((group, index) => (
                    <Fragment key={group.name ?? ''}>
                        {index > 0 ? <MenuSeparator /> : null}
                        <MenuGroup>
                            {group.name !== undefined ? (
                                <MenuLabel className={menuLabelClass}>{group.name}</MenuLabel>
                            ) : null}
                            {group.fields.map((field) => (
                                <MenuItem
                                    key={field.token}
                                    className={menuItemLayoutClass}
                                    onSelect={() => choose(field)}
                                >
                                    <span>{field.label}</span>
                                    <span
                                        className={cn(menuItemHintClass, 'font-mono text-[10.5px]')}
                                    >
                                        {formatMergeField(field.token)}
                                    </span>
                                </MenuItem>
                            ))}
                        </MenuGroup>
                    </Fragment>
                ))}
            </MenuContent>
        </MenuRoot>
    );
}

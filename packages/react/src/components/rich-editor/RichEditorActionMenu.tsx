import type { Editor } from '@tiptap/core';
import { useRef } from 'react';
import { Button } from '../button';
import { MenuContent, MenuItem, MenuRoot, MenuTrigger, menuItemHintClass } from '../menu';
import { menuItemLayoutClass } from '../menu/menuClasses';
import type { RichEditorMenuAction } from './action';

/**
 * A consumer's toolbar menu, private to the family, as the Vue family's `RichEditorActionMenu` is:
 * an action with `items` draws this rather than a button that runs. The trigger has the action
 * button's look (a glyph, named by `label`, no chevron, never pressed) and opens on the pointer
 * down, as every menu trigger of this package does; the shipped `Menu` opens under it, aligned to
 * its end, a row per item with its hint. A row's `isDisabled` refuses it; choosing one calls its
 * `run` with the editor.
 *
 * The editor loads this module by `import()` the first time an action with `items` is given, so an
 * editor without one bundles none of it and none of the menu family.
 *
 * On closing, the focus goes back into the text, caret and all, unless the row's `run` moved it
 * somewhere else (a dialog it opened, a field it focused).
 */
export function RichEditorActionMenu({
    action,
    editor,
    disabled,
    toolClass,
}: {
    action: RichEditorMenuAction;
    /** The running editor, or nothing before it is built and while it is read-only. */
    editor: Editor | null;
    /** Disables the trigger. */
    disabled: boolean;
    /** The toolbar button's look, the family's. */
    toolClass: string;
}) {
    const trigger = useRef<HTMLButtonElement>(null);
    // Where a row's `run` put the focus, when it put it outside the menu; read as the menu closes.
    const movedTo = useRef<HTMLElement | null>(null);

    /**
     * Calls a row's `run` with the running editor, and notes where it put the focus: the open menu
     * pulls a focus that leaves it straight back, so a field the row focused is noted as it takes
     * the focus and given it again as the menu closes.
     */
    function choose(run: (editor: Editor) => void): void {
        movedTo.current = null;
        if (editor == null || editor.isDestroyed) return;
        const note = (event: FocusEvent): void => {
            const target = event.target;
            if (
                target instanceof HTMLElement &&
                target.closest('[data-slot="menu-content"]') === null
            ) {
                movedTo.current = target;
            }
        };
        document.addEventListener('focusin', note, { capture: true });
        try {
            run(editor);
        } finally {
            document.removeEventListener('focusin', note, { capture: true });
        }
    }

    /** Hands the focus back to the text when the menu closes, unless a row's `run` moved it. */
    function returnFocus(event: Event): void {
        event.preventDefault();
        const moved = movedTo.current;
        movedTo.current = null;
        if (moved !== null && moved.isConnected) {
            moved.focus();
            return;
        }
        if (editor == null || editor.isDestroyed) return;
        const active = document.activeElement;
        const stayed =
            active === null ||
            active === document.body ||
            active === trigger.current ||
            active.closest('[data-slot="menu-content"]') !== null;
        if (stayed) editor.commands.focus();
    }

    return (
        <MenuRoot>
            <MenuTrigger asChild>
                <Button
                    ref={trigger}
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    className={toolClass}
                    data-testid="rich-editor-action"
                    data-action={action.key}
                    aria-label={action.label}
                    disabled={disabled || editor == null}
                >
                    {action.icon}
                </Button>
            </MenuTrigger>
            {/* Named by its trigger, as the table menu is: a label of its own would say it twice. */}
            <MenuContent align="end" onCloseAutoFocus={returnFocus}>
                {action.items.map((item) => (
                    <MenuItem
                        key={item.key}
                        className={menuItemLayoutClass}
                        disabled={editor == null || (item.isDisabled?.(editor) ?? false)}
                        onSelect={() => choose(item.run)}
                    >
                        <span>{item.label}</span>
                        {item.hint ? <span className={menuItemHintClass}>{item.hint}</span> : null}
                    </MenuItem>
                ))}
            </MenuContent>
        </MenuRoot>
    );
}

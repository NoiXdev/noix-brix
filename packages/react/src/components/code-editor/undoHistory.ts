import type { Compartment, EditorState, Extension } from '@codemirror/state';
import type { EditorView, keymap } from '@codemirror/view';

/** The parts of the editor library this module needs, handed in by the module that loaded them. */
interface Library {
    basicSetup: Extension;
    Compartment: typeof Compartment;
    EditorState: typeof EditorState;
    keymap: typeof keymap;
}

/** The library's basic setup with its undo history in a slot that can be emptied. */
export interface ClearableSetup {
    /** What the editor is built from, in the order `basicSetup` has it. */
    readonly extension: Extension;
    /** Forgets every undo and redo step of the view, and changes nothing else in it. */
    readonly clear: (view: EditorView) => void;
}

/**
 * `basicSetup` with the one member that keeps the undo history in a compartment of its own.
 *
 * The library has no command that empties the history, and the module that makes one
 * (`@codemirror/commands`) is not a peer of this package. A state field is dropped with the
 * extension that provides it, so taking the member out and putting it back starts it empty. Only
 * that member moves: the folds and the setting that allows several cursors are other members of
 * the same setup, and they stay.
 *
 * The member is found by what it does rather than by its place in the list: the one that lets the
 * setup's own undo command (its `Mod-z`) undo an edit. Where none does, `clear` does nothing.
 *
 * A caller's own `history()` in `extensions` keeps the same field alive, so `clear` cannot empty
 * it there.
 */
export function clearableSetup(library: Library): ClearableSetup {
    const { basicSetup, Compartment: Slot, EditorState: State } = library;
    const members: readonly Extension[] = Array.isArray(basicSetup) ? basicSetup : [basicSetup];
    const undo = State.create({ extensions: basicSetup })
        .facet(library.keymap)
        .flat()
        .find((binding) => binding.key === 'Mod-z')?.run;
    const keepsHistory = (member: Extension): boolean => {
        const state = State.create({ extensions: member }).update({
            changes: { from: 0, insert: 'a' },
        }).state;
        // The command reads these two of a view and nothing else.
        return undo?.({ state, dispatch: () => {} } as unknown as EditorView) === true;
    };
    const kept = members.findIndex(keepsHistory);
    if (kept === -1) return { extension: basicSetup, clear: () => {} };
    const member = members[kept]!;
    const slot = new Slot();
    return {
        extension: members.map((each, index) => (index === kept ? slot.of(each) : each)),
        clear: (view) => {
            // Both in one update, so the view draws once. No filter of the caller's may hold one
            // of the two back, which would leave the editor without a history.
            const out = view.state.update({ effects: slot.reconfigure([]), filter: false });
            const back = out.state.update({ effects: slot.reconfigure(member), filter: false });
            view.update([out, back]);
        },
    };
}

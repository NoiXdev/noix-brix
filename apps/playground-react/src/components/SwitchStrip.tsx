import { Button, SegmentedChoice } from '@noix-dev/brix-react';

/**
 * One row of switches for a prop a page wants the reader to operate: the Vue playground's
 * `SwitchStrip.vue`, restated, so a page ported from it draws the same row.
 *
 * Two shapes, told apart by `action`:
 *
 * - **Picking one of n** (the default). The package's own `SegmentedChoice`: a radiogroup, one
 *   tab stop, arrow keys that choose. Bind it with `value` and `onValueChange`.
 * - **`action`**. Each entry *does* something when pressed (the dialog page's size row opens a
 *   dialog at that step) and none is ever chosen, so there is no pressed or checked state to
 *   draw. Listen to `onPick`.
 *
 * Test ids are `<name>-<id>` in both shapes, so two strips on one page cannot collide as long as
 * their names differ.
 */
export function SwitchStrip({
    name,
    options,
    value,
    onValueChange,
    action,
    label,
    onPick,
}: {
    /** The prop this strip operates, for the label and the test ids. */
    name: string;
    /** One entry per value; `label` is what a reader sees. */
    options: { id: string; label: string }[];
    /** The chosen entry's id, when the strip picks one of n. */
    value?: string;
    onValueChange?: (id: string) => void;
    /** A strip whose entries each do something instead of selecting: no pressed state. */
    action?: boolean;
    /** What a screen reader calls the row; `name` when the prop's own name will do. */
    label?: string;
    onPick?: (id: string) => void;
}) {
    const groupLabel = label ?? name;
    if (action) {
        return (
            <div role="group" aria-label={groupLabel} className="flex flex-wrap gap-3">
                {options.map((option) => (
                    <Button
                        key={option.id}
                        variant="outline"
                        data-testid={`${name}-${option.id}`}
                        onClick={() => onPick?.(option.id)}
                    >
                        {option.label}
                    </Button>
                ))}
            </div>
        );
    }
    return (
        <SegmentedChoice
            value={value ?? ''}
            options={options.map((o) => ({ value: o.id, label: o.label }))}
            groupLabel={groupLabel}
            testidPrefix={name}
            onValueChange={onValueChange}
        />
    );
}

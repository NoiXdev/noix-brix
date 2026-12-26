export { default as AppearancePicker } from './AppearancePicker.vue';
export type { AppearancePickerProps } from './props';

/**
 * Which shape the picker takes: a settings card of rows, one trigger with a panel, or one group
 * drawn alone at its container's full width (`segment`), for a menu or a navigation column.
 */
export type AppearanceLayout = 'rows' | 'popover' | 'segment';

/**
 * Which edge of the trigger the `popover` layout's panel lines up with. `start` is the
 * default and the original behaviour; `end` right-aligns the panel, which is what a
 * trigger at the right-hand end of an application's header needs — pinned to `start`
 * there, a 340px panel hangs off the right of the window and gives the whole document a
 * horizontal scrollbar. Inert in the `rows` layout, which has no panel.
 */
export type AppearanceAlign = 'start' | 'end';

/** The four groups the picker can draw, by the names `groups` and `AppearanceChange` use. */
export type AppearanceGroupName = 'theme' | 'mode' | 'tableDensity' | 'pageDensity';

/** A pick an uncontrolled picker applied, as `persist` and `persist-error` are handed it. */
export interface AppearanceChange {
    /** Which of the four groups was picked in. */
    group: AppearanceGroupName;
    /** The value picked and applied. */
    value: string;
    /** The value in force before the pick, which a rollback re-applies. */
    previous: string;
}

/** One option of a segmented group. */
export interface AppearanceOption {
    /** What gets applied and stored, and the last part of the option's `data-testid`. */
    value: string;
    label: string;
    /** The `d` of each path of a 24×24 stroke glyph shown before the label. */
    glyph?: readonly string[];
    /**
     * A theme option shows a colour swatch instead of a glyph. The swatch carries the
     * theme's own `data-brix-theme`, so it paints itself in the theme it offers rather than in
     * the one currently applied — see `AppearanceSegment.vue`.
     */
    swatch?: boolean;
}

/**
 * One segmented group: the options, which of them is in force, and the writer that applies
 * and persists a pick. The writer travels with the group so that both layouts can render
 * the same group without restating what a pick means.
 */
export interface AppearanceGroup {
    /** Middle part of every option's `data-testid`: `appearance-<name>-<value>`. */
    name: string;
    title: string;
    /** The one-line explanation; the rows layout shows it, the popover does not. */
    text: string;
    options: AppearanceOption[];
    selected: string;
    choose: (value: string) => void;
    /** Every option disabled: the picker's `disabled`. */
    disabled?: boolean;
    /** The id of the reason the group's `aria-describedby` names, while there is one. */
    describedBy?: string;
}

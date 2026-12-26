// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { HTMLAttributes } from 'vue';

export interface SettingsBlockProps {
    class?: HTMLAttributes['class'];
}

export interface SettingsCardProps {
    /** The card's heading. */
    title: string;
    /** The heading's element. */
    titleAs?: 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
    /** A line under the heading. */
    description?: string;
    /**
     * Where a badge goes: `beside` keeps it on the title's line and drops it under a title
     * that wraps; `inline` lets it follow the title's last word. Only read while a badge is
     * given.
     */
    badgeLayout?: 'beside' | 'inline';
    class?: HTMLAttributes['class'];
}

export interface SettingsFigureProps {
    class?: HTMLAttributes['class'];
}

export interface SettingsListProps {
    /** `rows` draws full-width items under rules; `tray` draws them on a tray. */
    variant?: 'rows' | 'tray';
    class?: HTMLAttributes['class'];
}

export interface SettingsListItemProps {
    /** The item's name. The `title` slot wins over it. */
    title: string;
    /** A muted line under the title. The `meta` slot wins over it. */
    meta?: string;
    class?: HTMLAttributes['class'];
}

export interface SettingsRowProps {
    /** The setting's name. */
    label: string;
    /** A line under the label that says what the setting does. The `hint` slot wins over it. */
    hint?: string;
    /** An error under the control. The row is invalid while it is set. */
    error?: string;
    /** `end` puts the control at the row's end. */
    align?: 'fill' | 'end';
    /** The control's id. A generated one by default. */
    id?: string;
    /**
     * The control is a group of controls rather than one labelable element: checkboxes
     * under `role="group"`, a `SegmentedChoice`, a `RadioGroup`. The label is drawn
     * without `for`, and `attrs` still names the group by `aria-labelledby`.
     */
    group?: boolean;
    /**
     * The control names itself, such as a button: the label is a heading for the row.
     * The label is drawn without `for`, and `attrs` carries no `aria-labelledby`;
     * `aria-describedby` stays. Wins over `group`.
     */
    namesItself?: boolean;
    class?: HTMLAttributes['class'];
}

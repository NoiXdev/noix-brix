// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { UserMenuItem } from './userMenuItem';

export interface UserMenuProps {
    /**
     * The person's name: it names the trigger, heads the menu and gives the initials without an
     * image.
     */
    name: string;
    /** The quiet line under the name: a role, an address, a tenant. */
    secondary?: string;
    /** An image for the identity; initials are drawn from `name` when absent. */
    image?: string;
    /**
     * The menu's rows, in order: each an `id`, a `label`, and optionally a hint or disabled. A row
     * may also be a `link` or a `radio` row, or say what it opens (`opens`) (see `UserMenuItem`).
     */
    items: UserMenuItem[];
    /** The row for leaving, drawn apart and in the destructive ink. */
    leave?: { id: string; label: string };
    /** The side of the trigger the panel opens on. Below it when absent. */
    side?: 'top' | 'right' | 'bottom' | 'left';
    /** How the panel lines up with the trigger along that side. Its end when absent. */
    align?: 'start' | 'center' | 'end';
    /**
     * The trigger's shape: `avatar` (today's round avatar) or `row`, the full-width row of a
     * navigation column's footer, which opens upward when `side` is absent.
     */
    trigger?: 'avatar' | 'row';
}

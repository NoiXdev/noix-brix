// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { StateTone } from '../badge';

export interface CalloutProps {
    /** Which of the five states the notice is in. */
    tone?: StateTone;
    /** `inline` is a box; `banner` is a full-width strip with one edge. */
    variant?: 'inline' | 'banner';
    /** The title, as words. The `title` slot wins over it. */
    title?: string;
    /** The element the title is drawn as. The look does not depend on it. */
    titleAs?: 'div' | 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
    /** Draw no glyph, not even a given one. */
    hideIcon?: boolean;
    /** Draw a dismiss control. The family holds no state: it only emits `dismiss`. */
    dismissible?: boolean;
    /**
     * `md` (default), `lg` for a page's lead message, `display` for a screen read from
     * afar. A banner takes no size and is drawn at `md`; `display` draws no actions and
     * no dismiss control.
     */
    size?: 'md' | 'lg' | 'display';
}

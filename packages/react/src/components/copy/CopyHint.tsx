import { Keycap } from '../keycap';
import { COPY_HINT } from './copyClasses';

/**
 * The line under a field or a snippet that says which keys to press when the clipboard refused.
 * The wording is a label with `{keys}` in it; the text around that is drawn as written and the
 * keys are drawn as caps. Private to the copy family.
 */
export function CopyHint({ template, keys }: { template: string; keys: string[] }) {
    const at = template.indexOf('{keys}');
    return (
        <p data-slot="copy-hint" className={COPY_HINT}>
            <span>{at < 0 ? template : template.slice(0, at)}</span>
            {at < 0 ? null : (
                <>
                    <Keycap keys={keys} />
                    <span>{template.slice(at + '{keys}'.length)}</span>
                </>
            )}
        </p>
    );
}

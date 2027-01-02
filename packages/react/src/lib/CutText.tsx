import type { ComponentPropsWithRef } from 'react';

/**
 * The text of a cut value inside its tooltip: a `span` with no role, which may carry no name of its
 * own (`aria-label` and `aria-labelledby` are not allowed there). It needs none, because its whole
 * text is in the document, cut or not. The tooltip adds its own id to the `aria-describedby` of its
 * trigger while it is open, and that is left out as well, so the text is not read twice.
 */
export function CutText(given: ComponentPropsWithRef<'span'>) {
    const rest = { ...given };
    delete rest['aria-describedby'];
    return <span {...rest} />;
}

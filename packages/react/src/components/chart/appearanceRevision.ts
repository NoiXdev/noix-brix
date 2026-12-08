import { subscribeAppearance } from '@noix-dev/brix-core';
import { useEffect, useState } from 'react';

/**
 * A counter that goes up whenever the appearance changes, for a memo to depend on so that it
 * is evaluated again. Colours read for a canvas are not reactive, so nothing else would tell
 * the chart that the theme moved.
 *
 * It follows `subscribeAppearance` and not the document, as that module's own documentation
 * asks. The limit is the module's too: a host that writes `data-brix-theme` itself notifies nobody.
 *
 * The subscription is made in an effect and ended in its cleanup, so a server render subscribes
 * to nothing and an unmounted chart leaves no listener behind.
 */
export function useAppearanceRevision(): number {
    const [revision, setRevision] = useState(0);
    useEffect(
        () =>
            subscribeAppearance(() => {
                setRevision((current) => current + 1);
            }),
        [],
    );
    return revision;
}

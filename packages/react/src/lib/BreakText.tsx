import { breakText } from '@noix-dev/brix-core';
import { Fragment } from 'react';

/** A text whose lines break after `_`, `.`, `-` and `/` first (`breakText`), by `<wbr>`s. */
export function BreakText({ text }: { text: string }) {
    return breakText(text).map((piece, index) => (
        <Fragment key={index}>
            {index > 0 ? <wbr /> : null}
            {piece}
        </Fragment>
    ));
}

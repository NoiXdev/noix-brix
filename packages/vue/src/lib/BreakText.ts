import { breakText } from '@noix-dev/brix-core';
import { type FunctionalComponent, h } from 'vue';

/** A text whose lines break after `_`, `.`, `-` and `/` first (`breakText`), by `<wbr>`s. */
export const BreakText: FunctionalComponent<{ text: string }> = ({ text }) =>
    breakText(text).flatMap((piece, index) => (index > 0 ? [h('wbr'), piece] : [piece]));
BreakText.props = ['text'];

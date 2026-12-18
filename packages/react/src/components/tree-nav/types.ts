import type { TreeNavNode } from '@noix-dev/brix-core';
import type { ReactNode } from 'react';

/** A row of the tree navigation: core's row, with its leading glyph. */
export interface TreeNavRow extends TreeNavNode {
    /** The row's leading glyph, a node drawn at the navigation icon's size. */
    icon?: ReactNode;
}

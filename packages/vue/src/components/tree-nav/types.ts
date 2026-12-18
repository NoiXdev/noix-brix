import type { TreeNavNode } from '@noix-dev/brix-core';
import type { Component } from 'vue';

/** A row of the tree navigation: core's row, with its leading glyph. */
export interface TreeNavRow extends TreeNavNode {
    /** The row's leading glyph, a component drawn at the navigation icon's size. */
    icon?: Component;
}

import type { TreeNavCountTone } from '@noix-dev/brix-core';
import { createContext } from 'react';

/** What a tree tells its section: the sum of every count in it, for the heading of a shut section. */
export interface TreeNavTotal {
    count: number;
    tone: TreeNavCountTone;
}

/** Provided by `TreeNavSection` to the tree inside it. */
export interface TreeNavSectionApi {
    /** The heading's id, which names the tree; `undefined` in the rail, where no heading is drawn. */
    headingId: string | undefined;
    /** The section's title, which names the tree in the rail. */
    title: string;
    /** A tree announces its total; the returned function withdraws it. */
    register(total: TreeNavTotal): () => void;
}

export const TREE_NAV_SECTION = createContext<TreeNavSectionApi | null>(null);

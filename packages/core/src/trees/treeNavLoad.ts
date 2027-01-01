import type { TreeRow } from '../dataTable/tree';
import { formatLabel } from '../labels/format';
import type { TreeNavLabels } from '../labels/tree-nav';
import { treeNavFailedKey, type TreeNavNode } from './treeNav';

/** How long a folder loads before the tree says so: a quicker load is heard by its result alone. */
export const TREE_NAV_LOADING_SAY_MS = 1000;

/** What an open folder whose children are not held yet is doing: waiting for them, or failed. */
export type TreeNavLoadPhase = 'loading' | 'failed';

/**
 * The folders that wait for their children, by key, from the rows a tree draws (`treeNavVisible`):
 * every drawn row that is `unloaded`, open, and has nothing drawn under it. One whose `loadError`
 * is set has `failed`; the rest are `loading`. A key in `answered` waits for nothing: its load was
 * answered in this opening (its children arrived, or none did), so a folder the caller left flagged
 * whose children all leave is not asked again until it is shut and opened again.
 */
export function treeNavLoadPhases(
    visible: readonly TreeRow<TreeNavNode>[],
    answered: ReadonlySet<string> = new Set(),
): Map<string, TreeNavLoadPhase> {
    const phases = new Map<string, TreeNavLoadPhase>();
    visible.forEach((tree, index) => {
        const key = tree.row.key;
        if (tree.row.unloaded !== true || !tree.open || answered.has(key)) return;
        if (visible[index + 1]?.parent === key) return;
        const error = tree.row.loadError;
        phases.set(
            key,
            error !== undefined && error !== false && error !== '' ? 'failed' : 'loading',
        );
    });
    return phases;
}

/** What changed for a waiting folder, in the order the rows are drawn. */
export type TreeNavLoadNews =
    /** The folder opened and wants its children: the tree emits `load-children`. */
    | { kind: 'ask'; key: string }
    /** The folder began to wait: the tree says so if it still waits after `TREE_NAV_LOADING_SAY_MS`. */
    | { kind: 'loading'; key: string }
    /** Its children arrived. */
    | { kind: 'loaded'; key: string; count: number }
    /** It turned out to hold nothing: a row with no children now. */
    | { kind: 'empty'; key: string }
    /** Its load failed; `reason` is the caller's string, when it gave one. */
    | { kind: 'failed'; key: string; reason?: string };

/**
 * What the tree does between two readings of `treeNavLoadPhases`, `before` and `after`, with
 * `visible` the rows drawn now. A folder that starts to wait is asked for its children, once per
 * opening (a failed folder opened again is asked again), and starts its clock when it is loading. A
 * waiting folder whose load fails is said to have failed; one whose error is cleared starts its
 * clock again. A folder that stops waiting while it is still drawn open is said to hold its
 * children, and one that is no longer a folder to hold nothing; one that was shut, or left the
 * rows, says nothing.
 */
export function treeNavLoadNews(
    before: ReadonlyMap<string, TreeNavLoadPhase>,
    after: ReadonlyMap<string, TreeNavLoadPhase>,
    visible: readonly TreeRow<TreeNavNode>[],
): TreeNavLoadNews[] {
    const news: TreeNavLoadNews[] = [];
    visible.forEach((tree, index) => {
        const key = tree.row.key;
        const was = before.get(key);
        const now = after.get(key);
        if (was === undefined && now !== undefined) {
            news.push({ kind: 'ask', key });
            if (now === 'loading') news.push({ kind: 'loading', key });
        } else if (was === 'loading' && now === 'failed') {
            const error = tree.row.loadError;
            news.push(
                typeof error === 'string'
                    ? { kind: 'failed', key, reason: error }
                    : { kind: 'failed', key },
            );
        } else if (was === 'failed' && now === 'loading') {
            news.push({ kind: 'loading', key });
        } else if (was !== undefined && now === undefined) {
            if (tree.open) {
                let count = 0;
                for (
                    let at = index + 1;
                    at < visible.length && visible[at]!.level > tree.level;
                    at += 1
                ) {
                    if (visible[at]!.parent === key) count += 1;
                }
                if (count > 0) news.push({ kind: 'loaded', key, count });
            } else if (!tree.hasChildren) {
                news.push({ kind: 'empty', key });
            }
        }
    });
    return news;
}

/** The words a live region says for a piece of news, or `''` for the news that says nothing. */
export function treeNavLoadWords(
    news: TreeNavLoadNews,
    name: string,
    labels: Pick<
        TreeNavLabels,
        | 'treeNavLoading'
        | 'treeNavLoaded'
        | 'treeNavEmpty'
        | 'treeNavLoadFailed'
        | 'treeNavLoadFailedReason'
    >,
): string {
    switch (news.kind) {
        case 'loading':
            return formatLabel(labels.treeNavLoading, { name });
        case 'loaded':
            return formatLabel(labels.treeNavLoaded, { name, count: news.count });
        case 'empty':
            return formatLabel(labels.treeNavEmpty, { name });
        case 'failed':
            return news.reason === undefined
                ? formatLabel(labels.treeNavLoadFailed, { name })
                : formatLabel(labels.treeNavLoadFailedReason, { name, reason: news.reason });
        default:
            return '';
    }
}

/**
 * The rows the keyboard walks: `visible` with a failed row after every folder whose load failed,
 * one level below it, keyed by `treeNavFailedKey` and named by nothing, so type-ahead skips it.
 */
export function treeNavWithFailed(
    visible: readonly TreeRow<TreeNavNode>[],
    phases: ReadonlyMap<string, TreeNavLoadPhase>,
): TreeRow<TreeNavNode>[] {
    const out: TreeRow<TreeNavNode>[] = [];
    for (const tree of visible) {
        out.push(tree);
        if (phases.get(tree.row.key) !== 'failed') continue;
        const key = treeNavFailedKey(tree.row.key);
        out.push({
            row: { key, parentKey: tree.row.key, label: '' },
            key,
            level: tree.level + 1,
            setSize: 1,
            position: 1,
            hasChildren: false,
            open: false,
            parent: tree.row.key,
        });
    }
    return out;
}

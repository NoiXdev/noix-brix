import { Fragment, isValidElement, type ReactNode } from 'react';

/**
 * True when a node prop is passed and what it holds is something other than nothing or
 * whitespace. It restates `hasContent` of the Vue package (`packages/vue/src/lib/slotContent.ts`),
 * which takes a slot and walks the vnodes it returns; here the region is a value, so it is walked
 * directly.
 *
 * What counts as nothing is what React draws as nothing, plus what the Vue helper skips:
 *
 * - `null`, `undefined`, `true` and `false` draw nothing, so they are nothing. A caller who
 *   writes `bar={show && <Bar />}` therefore gets no bar region while `show` is false.
 * - A string is nothing when it is empty or whitespace only (`trim()`, exactly as the Vue helper
 *   treats a text vnode). One character that is not whitespace makes it content.
 * - A number is content, `0` included: React draws it.
 * - An array or any other iterable (not a string) is content when one of its members is, and
 *   a fragment is content when its children are, however deeply they nest. An empty array, an
 *   empty fragment and a fragment holding only nothing are nothing.
 * - Any other element is content, and so is a portal, a promise or any other object a node can
 *   be. "Content" is judged on the elements the node holds, before any component in them has
 *   rendered, and that is the limit, kept on purpose because it is the Vue helper's: an element
 *   whose own render returns `null` cannot be known without rendering it, so it counts as filled
 *   and the frame draws an empty region. A caller who may have nothing to show decides before
 *   the element exists (`bar={hasBar ? <Bar /> : null}`), not inside the component.
 */
export function hasContent(node: ReactNode): boolean {
    if (node === null || node === undefined || typeof node === 'boolean') return false;
    if (typeof node === 'string') return node.trim() !== '';
    if (typeof node === 'number' || typeof node === 'bigint') return true;
    if (isValidElement<{ children?: ReactNode }>(node)) {
        return node.type === Fragment ? hasContent(node.props.children) : true;
    }
    if (typeof node === 'object' && Symbol.iterator in node) {
        for (const member of node as Iterable<ReactNode>) {
            if (hasContent(member)) return true;
        }
        return false;
    }
    return true;
}

/**
 * The node a node prop draws: what the caller passed when it holds content by `hasContent`,
 * and `fallback` otherwise. A Vue slot that renders nothing falls back to its default, so
 * `null`, `undefined`, `true`, `false`, an empty or whitespace-only string and an empty fragment
 * all draw the fallback here; `0` is content, because React draws it. Private to the package.
 */
export function nodeOr(node: ReactNode, fallback: ReactNode): ReactNode {
    return hasContent(node) ? node : fallback;
}

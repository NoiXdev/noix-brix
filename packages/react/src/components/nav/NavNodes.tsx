import { currentLink, linkKey, type LinkMatch, type LinkTarget } from '@noix-dev/brix-core';
import { NavGroup } from './NavGroup';
import { NavItem } from './NavItem';
import { NavSection } from './NavSection';
import type { NavNode } from './navNode';

/** The `to` of every row (a node with neither `section` nor children) beneath `nodes`. */
function rowTargets(nodes: readonly NavNode[], into: LinkTarget[] = []): LinkTarget[] {
    for (const node of nodes) {
        if ('section' in node) rowTargets(node.children, into);
        else if (node.children?.length) rowTargets(node.children, into);
        else if (node.to !== undefined) into.push(node.to);
    }
    return into;
}

/**
 * The row destination the column marks as the current page, by core's `currentLink` over every
 * row's `to`: at most one destination, which every row with that `to` marks.
 */
export function matchedCurrent(
    nodes: readonly NavNode[],
    current: LinkTarget | undefined,
    match: LinkMatch | undefined,
): LinkTarget | undefined {
    return currentLink(rowTargets(nodes), current, match);
}

/** Whether `current` is the `to` of this node or of anything beneath it. */
function holds(node: NavNode, current: LinkTarget | undefined): boolean {
    if (current === undefined) return false;
    if ('section' in node) return node.children.some((child) => holds(child, current));
    if (node.children?.length) return node.children.some((child) => holds(child, current));
    return node.to !== undefined && linkKey(node.to) === linkKey(current);
}

interface NavNodesProps {
    nodes: NavNode[];
    current?: LinkTarget;
    path?: string;
    /** The object door's groups' open state, keyed by node path. The column owns it. */
    state: Readonly<Record<string, boolean>>;
    onStateChange: (key: string, open: boolean) => void;
}

/**
 * The object door's renderer: one level of `NavNode`s drawn as the same three components the
 * markup door is written in, so the two doors cannot draw two menus. Private to the family.
 *
 * A group's open state lives in `state`, which the column owns and keys by node path, because
 * the node type carries none: a group opens by default when it holds the current page and is
 * shut otherwise, and a press on its trigger overrides that for as long as the column stays
 * mounted. It holds no state of its own.
 */
export function NavNodes({ nodes, current, path, state, onStateChange }: NavNodesProps) {
    return nodes.map((node, index) => {
        const name =
            'section' in node
                ? node.section
                : node.to === undefined
                  ? node.label
                  : linkKey(node.to);
        const key = `${path ?? ''}/${index}:${name}`;
        const below = (children: NavNode[]) => (
            <NavNodes
                nodes={children}
                current={current}
                path={key}
                state={state}
                onStateChange={onStateChange}
            />
        );
        if ('section' in node) {
            return (
                <NavSection key={key} title={node.section} accent={node.accent}>
                    {below(node.children)}
                </NavSection>
            );
        }
        if (node.children?.length) {
            return (
                <NavGroup
                    key={key}
                    label={node.label}
                    open={state[key] ?? holds(node, current)}
                    onOpenChange={(value) => onStateChange(key, value)}
                    icon={node.icon}
                >
                    {below(node.children)}
                </NavGroup>
            );
        }
        return (
            <NavItem
                key={key}
                to={node.to}
                current={
                    node.to !== undefined &&
                    current !== undefined &&
                    linkKey(node.to) === linkKey(current)
                }
                icon={node.icon}
                count={node.count}
                countTone={node.countTone}
                countLabel={node.countLabel}
            >
                {node.label}
            </NavItem>
        );
    });
}

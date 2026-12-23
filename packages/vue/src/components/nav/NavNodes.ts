import { currentLink, linkKey, type LinkMatch, type LinkTarget } from '@noix-dev/brix-core';
import type { FunctionalComponent, VNode } from 'vue';
import { h } from 'vue';
import NavGroup from './NavGroup.vue';
import NavItem from './NavItem.vue';
import NavSection from './NavSection.vue';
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

/**
 * The object door's renderer: one level of `NavNode`s drawn as the same three components the
 * markup door is written in, so the two doors cannot draw two menus. Private to the family.
 *
 * A group's open state lives in `state`, which the column owns and keys by node path, because
 * the node type carries none: a group opens by default when it holds the current page and is
 * shut otherwise, and a press on its trigger overrides that for as long as the column stays
 * mounted. It is a functional component so it holds no state of its own.
 */
interface NavNodesProps {
    nodes: NavNode[];
    current?: LinkTarget;
    path?: string;
    state: Record<string, boolean>;
}

export const NavNodes: FunctionalComponent<NavNodesProps> = (props) =>
    props.nodes.map((node, index): VNode => {
        const name =
            'section' in node
                ? node.section
                : node.to === undefined
                  ? node.label
                  : linkKey(node.to);
        const key = `${props.path ?? ''}/${index}:${name}`;
        const below = (children: NavNode[]) => () =>
            h(NavNodes, { nodes: children, current: props.current, path: key, state: props.state });
        if ('section' in node) {
            return h(
                NavSection,
                { key, title: node.section, accent: node.accent },
                { default: below(node.children) },
            );
        }
        const icon = node.icon ? { icon: () => h(node.icon!) } : {};
        if (node.children?.length) {
            return h(
                NavGroup,
                {
                    key,
                    label: node.label,
                    open: props.state[key] ?? holds(node, props.current),
                    'onUpdate:open': (value: boolean) => {
                        props.state[key] = value;
                    },
                },
                { ...icon, default: below(node.children) },
            );
        }
        return h(
            NavItem,
            {
                key,
                to: node.to,
                current:
                    node.to !== undefined &&
                    props.current !== undefined &&
                    linkKey(node.to) === linkKey(props.current),
                // Passed only when given, so a node without a count renders today's row.
                ...(node.count !== undefined ? { count: node.count } : {}),
                ...(node.countTone !== undefined ? { countTone: node.countTone } : {}),
                ...(node.countLabel !== undefined ? { countLabel: node.countLabel } : {}),
            },
            { ...icon, default: () => node.label },
        );
    });
NavNodes.props = ['nodes', 'current', 'path', 'state'];

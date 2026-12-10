import type { LinkTarget } from '@noix-dev/brix-core';
import type { ReactNode } from 'react';

/**
 * One node of the object door. A `section` node is a band, a node with `children` is a group
 * and any other node is a row. The three are told apart by their keys, so a node can be only
 * one of them: a row cannot also hold children, and a group's own `to` is not read.
 *
 * `icon` is a node (`<WrenchIcon />`), where the Vue node carries a component to render: a React
 * element is a description and can be drawn in as many places as a component can.
 */
export type NavNode =
    | { section: string; accent?: string; children: NavNode[] }
    | {
          label: string;
          /** The row's destination, a path or a route object, drawn through the link door. */
          to?: LinkTarget;
          icon?: ReactNode;
          children?: NavNode[];
          /** What waits behind a row: drawn at its end. A group's own count is not drawn. */
          count?: number;
          /** The count's tone: `neutral` (the default) or `danger`. */
          countTone?: NavCountTone;
          /** What a screen reader hears for the count, in place of the number. */
          countLabel?: string;
      };

/** The two tones a navigation count takes. */
export type NavCountTone = 'neutral' | 'danger';

/**
 * A node prop that was passed: what a Vue slot's presence says. `false` is "not passed". Shared by
 * `NavItem` and `NavGroup`, whose `icon` is such a prop.
 */
export const given = (node: ReactNode): boolean =>
    node !== undefined && node !== null && node !== false;

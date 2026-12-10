import type { LinkTarget } from '@noix-dev/brix-core';
import type { Component } from 'vue';

/**
 * One node of the object door. A `section` node is a band, a node with `children` is a group
 * and any other node is a row. The three are told apart by their keys, so a node can be only
 * one of them: a row cannot also hold children, and a group's own `to` is not read.
 */
export type NavNode =
    | { section: string; accent?: string; children: NavNode[] }
    | {
          label: string;
          /** The row's destination, a path or a route object, drawn through the link door. */
          to?: LinkTarget;
          icon?: Component;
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

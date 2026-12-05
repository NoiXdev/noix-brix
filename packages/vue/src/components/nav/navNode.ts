import type { Component } from 'vue';

/**
 * One node of the object door. A `section` node is a band, a node with `children` is a group
 * and any other node is a row. The three are told apart by their keys, so a node can be only
 * one of them: a row cannot also hold children, and a group's own `to` is not read.
 */
export type NavNode =
    | { section: string; accent?: string; children: NavNode[] }
    | { label: string; to?: string; icon?: Component; children?: NavNode[] };

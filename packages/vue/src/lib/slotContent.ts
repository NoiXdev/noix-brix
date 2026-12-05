import type { Slot, VNode } from 'vue';
import { Comment, Fragment, Text } from 'vue';

/** True when a slot is passed and its render yields something other than comments or whitespace. */
export function hasContent(slot: Slot | undefined): boolean {
    if (!slot) return false;
    const walk = (nodes: VNode[]): boolean =>
        nodes.some((node) => {
            if (node.type === Comment) return false;
            if (node.type === Text)
                return typeof node.children === 'string' && node.children.trim() !== '';
            if (node.type === Fragment)
                return Array.isArray(node.children) && walk(node.children as VNode[]);
            return true;
        });
    return walk(slot());
}

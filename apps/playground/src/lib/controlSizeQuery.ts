import { applyControlSize, type ControlSize } from '@noix-dev/brix-core';

/**
 * The playgrounds' switch for the touch size (ADR 0027). The size is an application's setting
 * for its device, not a person's choice, so neither playground offers it in the appearance
 * picker, which another decision owns. `?touch` on any page applies it and `?touch=off` takes it
 * away; either is stored under `<prefix>.controlSize`, so `initAppearance` keeps it on the next
 * load and across the router links, which carry no query. Framework-free, so the React
 * reference uses the same rule.
 */
export function controlSizeFromQuery(search: string): ControlSize | null {
    const value = new URLSearchParams(search).get('touch');
    if (value === null) return null;
    return value === 'off' ? 'normal' : 'touch';
}

/** Apply what `search` asks for, under the appearance prefix; nothing when it asks nothing. */
export function applyControlSizeQuery(search: string, prefix: string): void {
    const size = controlSizeFromQuery(search);
    if (size !== null) applyControlSize(size, `${prefix}.controlSize`);
}

import type { ReactNode } from 'react';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { installDomShims } from '../../test/dom';
import base from '../../test/tabs-a528cd21.json';
import { Tabs } from './Tabs';
import type { TabItem } from './tabItem';

// The bar a shipped application draws, without any prop the stage-3 slice added, must be the
// bar it drew before that slice. The expected markup is the raw `document.body.innerHTML` of
// these same shapes rendered from a528cd21's sources, in this order, in a fresh file, so the
// library's generated ids line up too: nothing here is normalised. Three additive differences since
// then, all on purpose: `data-slot="tabs-bar"` on the bar's div, `scroll-px-1` on the scrolling
// list (the room the active tab is scrolled in with), and a disabled tab's fade on every trigger,
// keyed on `aria-disabled`, which none of these tabs carries. No role, name, id or structure
// changed.

installDomShims();
afterEach(cleanup);

const items: TabItem[] = [
    { value: 'a', label: 'A', count: 3 },
    { value: 'b', label: 'B', count: 120, countLabel: '120 open' },
    { value: 'c', label: 'C', to: '/c' },
    { value: 'd', label: 'D', count: 0 },
];

const panels: Record<string, ReactNode> = {
    a: (
        <p>
            Frame <input aria-label="Size" />
        </p>
    ),
    b: <p>Wheels</p>,
};

const shapes: Record<keyof typeof base, Parameters<typeof Tabs>[0]> = {
    line: { items, value: 'a', listLabel: 'Sections', panels },
    pill: { items, defaultValue: 'b', listLabel: 'Sections', variant: 'pill', panels },
    pillForceMount: {
        items,
        value: 'b',
        listLabel: 'Sections',
        variant: 'pill',
        forceMount: true,
        panels,
    },
    links: { items, value: 'c', listLabel: 'Sections', kind: 'links' },
};

describe('Tabs without the new props', () => {
    it('renders the markup a528cd21 rendered, byte for byte', () => {
        const drawn: Record<string, string> = {};
        for (const [name, props] of Object.entries(shapes)) {
            render(<Tabs {...props} />);
            drawn[name] = document.body.innerHTML;
            cleanup();
        }
        expect(drawn).toEqual(base);
    });
});

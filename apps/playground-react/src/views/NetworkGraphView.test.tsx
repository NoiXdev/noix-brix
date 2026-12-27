import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { NetworkGraphView } from './NetworkGraphView';

afterEach(cleanup);

const nodeOf = (graph: Element, key: string) =>
    graph.querySelector<HTMLElement>(`[data-graph-key="${key}"]`)!;

describe('the network graph page', () => {
    it('renders its scenes and the family it takes its facts from', () => {
        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const { container } = render(<NetworkGraphView />);
        const text = container.textContent ?? '';
        for (const title of [
            'The parts map',
            'Layered, directed',
            'Editable',
            'Chart or table',
            'Right to left',
            'A path',
            'Filtered',
            'Links that name no node',
            'Loading',
            'Failed',
            'In a card, empty',
            'In a form',
        ])
            expect(text).toContain(title);
        expect(container.querySelectorAll('[data-slot="network-graph"]')).toHaveLength(12);
        const first = container.querySelector('[role="group"][aria-label="Parts map"]')!;
        expect(nodeOf(first, 'tube').getAttribute('aria-pressed')).toBe('true');
        const edit = container
            .querySelector('[role="group"][aria-label="Parts map, editable"]')!
            .closest('[data-slot="network-graph"]')!;
        expect(edit.querySelector('[data-testid="network-graph-add"]')).not.toBeNull();
        const path = container.querySelector('[role="group"][aria-label="Parts map, a path"]')!;
        expect(path.querySelectorAll('[data-slot="network-graph-path"]').length).toBeGreaterThan(0);
        expect(container.querySelector('[data-testid="network-graph-report"]')!.textContent).toBe(
            'Missing ends: clamp, rail; used twice: post',
        );
        expect(text).toContain('No data');
    });

    it('presses a node with Enter', () => {
        const { container } = render(<NetworkGraphView />);
        const first = container.querySelector('[role="group"][aria-label="Parts map"]')!;
        const bell = nodeOf(first, 'bell');
        act(() => bell.focus());
        fireEvent.keyDown(bell, { key: 'Enter' });
        expect(
            container.querySelector('[data-testid="network-graph-last-press"]')!.textContent,
        ).toBe('Pressed Bell');
    });
});

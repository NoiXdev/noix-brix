import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import NetworkGraphView from './NetworkGraphView.vue';

enableAutoUnmount(afterEach);

const nodeOf = (graph: Element, key: string) =>
    graph.querySelector<HTMLElement>(`[data-graph-key="${key}"]`)!;

describe('the network graph page', () => {
    it('renders its scenes and the family it takes its facts from', async () => {
        const page = mount(NetworkGraphView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('network-graph');
        const text = page.text();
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
        expect(page.findAll('[data-slot="network-graph"]')).toHaveLength(12);
        const first = page.get('[role="group"][aria-label="Parts map"]').element;
        expect(nodeOf(first, 'tube').getAttribute('aria-pressed')).toBe('true');
        const edit = page
            .get('[role="group"][aria-label="Parts map, editable"]')
            .element.closest('[data-slot="network-graph"]')!;
        expect(edit.querySelector('[data-testid="network-graph-add"]')).not.toBeNull();
        const path = page.get('[role="group"][aria-label="Parts map, a path"]').element;
        expect(path.querySelectorAll('[data-slot="network-graph-path"]').length).toBeGreaterThan(0);
        expect(page.get('[data-testid="network-graph-report"]').text()).toBe(
            'Missing ends: clamp, rail; used twice: post',
        );
        expect(text).toContain('No data');
    });

    it('presses a node with Enter', async () => {
        const page = mount(NetworkGraphView, { attachTo: document.body });
        await flushPromises();
        const first = page.get('[role="group"][aria-label="Parts map"]').element;
        const bell = nodeOf(first, 'bell');
        bell.focus();
        bell.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
        );
        await flushPromises();
        expect(page.get('[data-testid="network-graph-last-press"]').text()).toBe('Pressed Bell');
    });
});

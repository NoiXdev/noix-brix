import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import facts from '../facts.generated.json';
import { ContainersView } from './ContainersView';

afterEach(cleanup);

const byId = (container: HTMLElement, id: string) =>
    container.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;

describe('the containers page', () => {
    // `FamilyPage` throws for a family with no generated facts, so rendering at all proves the
    // page names a family the facts file knows; the key is asserted as well.
    it('takes its facts from the containers family', () => {
        const { container } = render(<ContainersView />);
        expect(Object.keys(facts)).toContain('containers');
        expect(container.querySelector('h1')?.textContent).toContain('Containers');
    });

    it('draws the action in the section that has one, and no action in the one without', () => {
        const { container } = render(<ContainersView />);

        const full = byId(container, 'section-full');
        expect(full.querySelectorAll('[data-slot="section-action"]')).toHaveLength(1);
        expect(full.querySelectorAll('[data-slot="section-description"]')).toHaveLength(1);
        expect(full.getAttribute('data-brix-accent')).toBeTruthy();

        const plain = byId(container, 'section-plain');
        expect(plain.querySelectorAll('[data-slot="section-title"]')).toHaveLength(1);
        expect(plain.querySelectorAll('[data-slot="section-action"]')).toHaveLength(0);
        expect(plain.querySelectorAll('[data-slot="section-description"]')).toHaveLength(0);
        expect(plain.hasAttribute('data-brix-accent')).toBe(false);
    });

    it('draws a section with no header at all, and a box beside a card', () => {
        const { container } = render(<ContainersView />);

        const headless = byId(container, 'section-headless');
        expect(headless.querySelectorAll('[data-slot="section-header"]')).toHaveLength(0);
        expect(headless.querySelectorAll('[data-slot="section-content"]')).toHaveLength(1);

        const trio = byId(container, 'three-jobs');
        expect(trio.querySelectorAll('[data-slot="section"]')).toHaveLength(1);
        expect(trio.querySelectorAll('[data-slot="box"]')).toHaveLength(1);
        expect(trio.querySelectorAll('[data-slot="card"]')).toHaveLength(1);
    });

    it('says what an accent does and does not do, and where the header has to sit', () => {
        const { container } = render(<ContainersView />);
        const text = (container.textContent ?? '').replace(/\s+/g, ' ');
        expect(text).toContain('Only kingfisher ships accent sets');
        expect(text).toContain('direct child');
    });

    it('shows a primary button inside each accented section, so the reach is seen', () => {
        const { container } = render(<ContainersView />);
        const sections = Array.from(
            byId(container, 'accent-sets').querySelectorAll('[data-slot="section"]'),
        );
        expect(sections.map((section) => section.getAttribute('data-brix-accent'))).toEqual([
            'teal',
            'amber',
            'indigo',
        ]);
        for (const section of sections) {
            expect(section.querySelectorAll('[data-slot="button"]')).toHaveLength(1);
        }
        expect((container.textContent ?? '').replace(/\s+/g, ' ')).toContain('--primary');
    });

    it('names the section on the shelf as a region by its heading', () => {
        const { container } = render(<ContainersView />);
        const section = byId(container, 'section-region');
        expect(section.getAttribute('role')).toBe('region');
        const title = document.getElementById(section.getAttribute('aria-labelledby')!);
        expect(title?.tagName).toBe('H2');
        expect(title?.textContent).toBe('Parts on the shelf');
    });
});

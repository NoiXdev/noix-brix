import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { BuildStamp } from './BuildStamp';

afterEach(cleanup);

const stamp = (container: HTMLElement): HTMLElement =>
    container.querySelector('[data-slot="build-stamp"]') as HTMLElement;

describe('BuildStamp', () => {
    it('shows the version and the commit', () => {
        const { container } = render(<BuildStamp version="1.4.0" commit="9c7faf4" />);
        expect(container.textContent).toContain('1.4.0');
        expect(container.textContent).toContain('9c7faf4');
        expect(container.querySelector('.font-mono')!.textContent).toContain('9c7faf4');
    });

    it('shows the version alone when there is no commit to name', () => {
        const { container } = render(<BuildStamp version="1.4.0" commit={null} />);
        expect(container.textContent).toBe('1.4.0');
        expect(container.textContent).not.toContain('·');
        expect(container.querySelector('.font-mono')).toBeNull();
    });

    it('shows DEV when there is no build', () => {
        const { container } = render(<BuildStamp />);
        expect(container.textContent).toBe('DEV');
        // The share the contrast gate holds, and the ink that goes with it.
        const mark = container.querySelector('span')!;
        expect(mark.classList).toContain('bg-warning/10');
        expect(mark.classList).toContain('text-warning-on-wash');
    });

    it('takes its tooltip from the label contract', () => {
        const german = {
            buildStampTitle: 'Ausgabe {version}',
            buildStampDev: 'Entwicklung',
        };
        const { container, rerender } = render(
            <UiLabelsProvider labels={german}>
                <BuildStamp version="2.0.0" commit="abc1234" />
            </UiLabelsProvider>,
        );
        expect(container.querySelector('p')!.getAttribute('title')).toBe('Ausgabe 2.0.0 · abc1234');
        rerender(
            <UiLabelsProvider labels={german}>
                <BuildStamp commit="abc1234" />
            </UiLabelsProvider>,
        );
        expect(container.querySelector('p')!.getAttribute('title')).toBe('Entwicklung');
    });

    it('names a role for every colour it draws', () => {
        for (const { container } of [
            render(<BuildStamp version="1.4.0" commit="9c7faf4" />),
            render(<BuildStamp />),
        ]) {
            const classes = [container.firstElementChild!, ...container.querySelectorAll('*')]
                .map((el) => el.getAttribute('class') ?? '')
                .join(' ');
            for (const forbidden of [
                'bg-white',
                'text-white',
                'text-gray-',
                'dark:text-white/',
                '#',
            ]) {
                expect(classes, forbidden).not.toContain(forbidden);
            }
            // Invariant 3: a role, never a ramp rung. Any colour utility ending in a ramp number
            // (`text-teal-700`, `bg-gray-100/50`, `dark:border-red-500`) is a rung.
            const rungs = classes
                .split(/\s+/)
                .filter((c) =>
                    /^(?:[\w-]+:)*(?:bg|text|border|ring|fill|stroke|from|via|to|outline|decoration|divide|shadow|accent|caret)-[a-z]+-\d{2,3}(?:\/\d+)?$/.test(
                        c,
                    ),
                );
            expect(rungs).toEqual([]);
            expect(classes).toContain('text-muted-foreground');
        }
    });

    describe('what the Vue family does that a reader might not expect', () => {
        it('treats an empty commit as no commit, and an empty version as a build', () => {
            const { container } = render(<BuildStamp version="1.4.0" commit="" />);
            expect(container.textContent).toBe('1.4.0');
            expect(container.querySelector('.font-mono')).toBeNull();
            cleanup();
            // Only an absent version is DEV: an empty string is a (nameless) build.
            const empty = render(<BuildStamp version="" />);
            expect(empty.container.textContent).toBe('');
            expect(stamp(empty.container).getAttribute('title')).toBe('Build ');
        });

        it('ignores the commit when there is no version, and writes the tooltip from the default words', () => {
            const { container } = render(<BuildStamp commit="9c7faf4" />);
            expect(container.textContent).toBe('DEV');
            expect(container.textContent).not.toContain('9c7faf4');
            expect(stamp(container).getAttribute('title')).toBe('Development build, not a release');
        });

        it('titles a build with the default words and a middle dot before the commit', () => {
            const { container } = render(<BuildStamp version="1.4.0" commit="9c7faf4" />);
            expect(stamp(container).getAttribute('title')).toBe('Build 1.4.0 · 9c7faf4');
            expect(container.querySelector('.font-mono')!.textContent).toBe(' · 9c7faf4');
        });
    });

    describe('what every family has', () => {
        it('is a paragraph with its data-slot and base classes', () => {
            const { container } = render(<BuildStamp version="1.4.0" />);
            const p = stamp(container);
            expect(p.tagName).toBe('P');
            expect(p.className).toBe('text-muted-foreground px-2.5 py-1.5 text-[10px]');
        });

        it('lets a consumer className win through tailwind-merge', () => {
            const { container } = render(<BuildStamp version="1.4.0" className="px-4 mt-2" />);
            const p = stamp(container);
            expect(p.classList).toContain('px-4');
            expect(p.classList).not.toContain('px-2.5');
            expect(p.classList).toContain('mt-2');
            expect(p.classList).toContain('text-muted-foreground');
        });

        it('lands a data attribute on the paragraph', () => {
            const { container } = render(<BuildStamp version="1.4.0" data-testid="stamp" />);
            expect(stamp(container).getAttribute('data-testid')).toBe('stamp');
        });

        // A `data-*` attribute type-checks on any JSX element, so nothing at compile time stops
        // this one: the component's own `data-slot`, written after the spread, is what wins.
        it('cannot have its data-slot overwritten', () => {
            const { container } = render(<BuildStamp version="1.4.0" data-slot="other" />);
            expect(container.querySelector('[data-slot="other"]')).toBeNull();
            expect(stamp(container)).not.toBeNull();
        });

        it('cannot have its title overwritten', () => {
            const { container } = render(
                // @ts-expect-error title is omitted from the public props: it is derived output
                <BuildStamp version="1.4.0" title="mine" />,
            );
            expect(stamp(container).getAttribute('title')).toBe('Build 1.4.0');
        });
    });
});

import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Keycap } from './Keycap';

const row = (container: HTMLElement): HTMLElement =>
    container.querySelector('[data-slot="keycap"]') as HTMLElement;

const separators = (container: HTMLElement): HTMLElement[] =>
    Array.from(container.querySelectorAll<HTMLElement>('[data-slot="keycap-separator"]'));

describe('Keycap', () => {
    it('draws one <kbd> per key, in the order given, each carrying its own name', () => {
        const { container } = render(<Keycap keys={['Ctrl', 'Shift', 'K']} />);
        const caps = Array.from(container.querySelectorAll('kbd'));
        expect(caps.map((cap) => cap.textContent)).toEqual(['Ctrl', 'Shift', 'K']);
    });

    it('puts a separator between keys and none after the last', () => {
        const { container } = render(<Keycap keys={['Ctrl', 'Shift', 'K']} />);
        expect(separators(container)).toHaveLength(2);
        // Between, not trailing: the last child of the row is a key, and so is the first.
        const children = Array.from(row(container).children).map((child) => child.tagName);
        expect(children).toEqual(['KBD', 'SPAN', 'KBD', 'SPAN', 'KBD']);
    });

    it('draws no separator for a single key', () => {
        const { container } = render(<Keycap keys={['Esc']} />);
        expect(container.querySelectorAll('kbd')).toHaveLength(1);
        expect(separators(container)).toHaveLength(0);
    });

    it('draws nothing for an empty list', () => {
        const { container } = render(<Keycap keys={[]} />);
        expect(container.querySelectorAll('kbd')).toHaveLength(0);
        expect(separators(container)).toHaveLength(0);
    });

    it('keeps a repeated key name as two caps', () => {
        const { container } = render(<Keycap keys={['Tab', 'Tab']} />);
        expect(container.querySelectorAll('kbd')).toHaveLength(2);
    });

    it('merges a caller className onto the row and passes DOM props through', () => {
        const { container } = render(
            <Keycap keys={['K']} className="ml-auto" data-testid="hint" />,
        );
        const el = row(container);
        expect(el.tagName).toBe('SPAN');
        expect(el.classList.contains('ml-auto')).toBe(true);
        expect(el.getAttribute('data-testid')).toBe('hint');
    });

    it('colours the key face from role tokens and the separator from the surrounding ink', () => {
        const { container } = render(<Keycap keys={['Ctrl', 'K']} />);
        const fixed = /\b(?:bg|text|border)-(?:gray|slate|zinc|neutral|white|black)\b/;
        const face = (container.querySelector('kbd') as HTMLElement).className;
        const separator = separators(container)[0]!;
        // No fixed-palette utility on either: a grey here would carry no dark mode.
        expect(face).not.toMatch(fixed);
        expect(separator.className).not.toMatch(fixed);
        expect(face).toContain('bg-muted');
        expect(face).toContain('text-foreground');
        // The separator names no ink, so it inherits the surface's: on a primary button a
        // named role would sit straight on `--primary`. The one `text-` class it may carry is
        // its size, so any role nobody has thought of reddens this too.
        const textClasses = Array.from(separator.classList).filter((cls) =>
            cls.startsWith('text-'),
        );
        expect(textClasses).toEqual(['text-[10.5px]']);
    });
});

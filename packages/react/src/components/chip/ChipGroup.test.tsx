import { useState } from 'react';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Chip } from './Chip';
import { ChipGroup } from './ChipGroup';

afterEach(cleanup);

const group = (): HTMLElement => document.querySelector('[data-slot="chip-group"]')!;

describe('ChipGroup', () => {
    it('draws a named group in the chip row', () => {
        render(
            <ChipGroup label="Job type">
                <Chip label="Repairs" />
            </ChipGroup>,
        );
        expect(group().getAttribute('role')).toBe('group');
        expect(group().getAttribute('aria-label')).toBe('Job type');
        expect(group().className.split(/\s+/)).toEqual(
            expect.arrayContaining(['flex', 'flex-wrap', 'items-center', 'gap-2']),
        );
        expect(group().querySelector('[data-slot="chip"]')).not.toBeNull();
    });

    it("writes no aria-label for a blank label, and keeps a consumer's aria-labelledby", () => {
        render(<ChipGroup label="  " aria-labelledby="job-type-heading" />);
        expect(group().hasAttribute('aria-label')).toBe(false);
        expect(group().getAttribute('aria-labelledby')).toBe('job-type-heading');
    });

    it('keeps an aria-label given with no label', () => {
        render(<ChipGroup aria-label="Job type" />);
        expect(group().getAttribute('aria-label')).toBe('Job type');
    });

    it("lets a consumer's aria-label win over label", () => {
        render(<ChipGroup label="Job type" aria-label="Kind of job" />);
        expect(group().getAttribute('aria-label')).toBe('Kind of job');
    });

    it('merges a class over its own', () => {
        render(<ChipGroup className="gap-1" />);
        const classes = group().className.split(/\s+/);
        expect(classes).toContain('gap-1');
        expect(classes).not.toContain('gap-2');
    });

    it('hands focus to the neighbour when a chip inside it is removed', () => {
        function Host() {
            const [parts, setParts] = useState(['Tyres', 'Brakes', 'Chain']);
            return (
                <ChipGroup label="Parts">
                    {parts.map((label) => (
                        <Chip
                            key={label}
                            label={label}
                            kind="removable"
                            onRemove={() => setParts(parts.filter((p) => p !== label))}
                        />
                    ))}
                </ChipGroup>
            );
        }
        render(<Host />);
        const removeOf = (label: string) =>
            document.querySelector<HTMLElement>(`[aria-label="Remove ${label}"]`)!;
        removeOf('Brakes').focus();
        fireEvent.click(removeOf('Brakes'));
        expect(document.activeElement).toBe(removeOf('Chain'));
    });

    it("leaves a toggle chip's pressed state with its owner", () => {
        function Host() {
            const [pressed, setPressed] = useState(false);
            return (
                <ChipGroup label="Job type">
                    <Chip
                        label="Repairs"
                        kind="toggle"
                        pressed={pressed}
                        onPressedChange={setPressed}
                    />
                </ChipGroup>
            );
        }
        render(<Host />);
        const toggle = document.querySelector('button')!;
        expect(toggle.getAttribute('aria-pressed')).toBe('false');
        fireEvent.click(toggle);
        expect(toggle.getAttribute('aria-pressed')).toBe('true');
    });
});

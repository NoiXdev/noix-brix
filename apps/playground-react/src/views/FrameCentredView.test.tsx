import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { repairJobs } from '../../../playground/src/fixtures/workshop';
import { FrameCentredView } from './FrameCentredView';

afterEach(cleanup);

const BAR = '[data-slot="frame-bar"]';
const COLUMN = '[data-slot="frame-content"]';
const FOOTER = '[data-slot="frame-footer"]';

const toggle = (container: HTMLElement, id: string) => {
    act(() => {
        fireEvent.click(container.querySelector(`#${id}`)!);
    });
};

describe('the frame centred page', () => {
    it('draws the real frame with a bar, a column and a footer', () => {
        const { container } = render(<FrameCentredView />);

        expect(container.querySelector('[data-slot="frame-centred"]')).not.toBeNull();
        for (const region of [BAR, COLUMN, FOOTER]) {
            expect(container.querySelector(region), region).not.toBeNull();
        }
        expect(container.querySelector('[data-testid="frame-bar-content"]')).not.toBeNull();
    });

    it('makes the column longer than a window, one card for every job, and ends it', () => {
        const { container } = render(<FrameCentredView />);
        const column = container.querySelector(COLUMN)!;

        expect(column.querySelectorAll('ul > li')).toHaveLength(repairJobs.length);
        expect(column.querySelector('[data-testid="last-line"]')).not.toBeNull();
    });

    it('starts at the default step and moves the column between the three steps', () => {
        const { container } = render(<FrameCentredView />);
        const width = () => container.querySelector(COLUMN)!.className;

        expect(width()).toContain('max-w-[560px]');
        for (const [value, figure] of [
            ['narrow', '480px'],
            ['wide', '672px'],
            ['page', '1024px'],
            ['default', '560px'],
        ]) {
            act(() => {
                fireEvent.click(container.querySelector(`[data-testid="column-width-${value}"]`)!);
            });
            expect(width(), value).toContain(`max-w-[${figure}]`);
        }
    });

    it.each([
        ['show-bar', BAR],
        ['show-footer', FOOTER],
    ])('leaves no element behind when %s is switched off, and brings it back', (id, region) => {
        // Review Focus 2, on a page: a region given `null` draws no element, and the switch
        // that turned it off lives in the column, which is still drawn.
        const { container } = render(<FrameCentredView />);

        toggle(container, id);
        expect(container.querySelector(region)).toBeNull();
        expect(container.querySelector(COLUMN)!.querySelector(`#${id}`)).not.toBeNull();

        toggle(container, id);
        expect(container.querySelector(region)).not.toBeNull();
    });
});

import { afterEach, describe, expect, it, vi } from 'vitest';
import { nextFold, trailWidth } from './trail';

afterEach(() => vi.restoreAllMocks());

type Spec = {
    slot?: string;
    scroll?: number;
    offset?: number;
    maxWidth?: string;
    display?: string;
};

/** An `ol` of `li`s holding the given children, with sizes and computed styles the suite states. */
function build(levels: Spec[][], olScroll = 0, gap = '2px') {
    const styles = new Map<Element, Partial<CSSStyleDeclaration>>();
    const ol = document.createElement('ol');
    Object.defineProperty(ol, 'scrollWidth', { value: olScroll });
    styles.set(ol, { columnGap: gap });
    for (const kids of levels) {
        const li = document.createElement('li');
        styles.set(li, { columnGap: gap });
        for (const spec of kids) {
            const el = document.createElement('span');
            if (spec.slot) el.setAttribute('data-slot', spec.slot);
            Object.defineProperty(el, 'scrollWidth', { value: spec.scroll ?? 0 });
            Object.defineProperty(el, 'offsetWidth', { value: spec.offset ?? 0 });
            styles.set(el, { maxWidth: spec.maxWidth ?? 'none', display: spec.display ?? 'block' });
            li.append(el);
        }
        ol.append(li);
    }
    vi.spyOn(window, 'getComputedStyle').mockImplementation(
        (el) => (styles.get(el) ?? {}) as CSSStyleDeclaration,
    );
    return ol;
}

const link = (scroll: number, maxWidth?: string): Spec => ({
    slot: 'breadcrumbs-link',
    scroll,
    ...(maxWidth ? { maxWidth } : {}),
});

describe('trailWidth', () => {
    // Fails if: the per-level sum stops deciding where the list itself reports less.
    it('is the sum of the levels when the list scrolls less', () => {
        const ol = build(
            [
                [link(100)],
                [link(80), { offset: 13 }],
                [{ slot: 'breadcrumbs-current', scroll: 60 }],
            ],
            50,
        );
        // 100 + (80 + 13 + 2) + 60 + two list gaps
        expect(trailWidth(ol)).toBe(100 + 95 + 60 + 4);
    });

    // Fails if: the list's own scroll width stops counting when it is the larger.
    it('is the list scroll width when that is larger', () => {
        expect(trailWidth(build([[link(10)]], 900))).toBe(900);
    });

    // Fails if: a link's natural width stops being held to its max-width, or the px parse breaks.
    it('holds a link to its max-width and leaves one under it alone', () => {
        const ol = build([[link(400, '128px')], [link(90, '128px')]]);
        expect(trailWidth(ol)).toBe(128 + 90 + 2);
    });

    // Fails if: an unresolved or absent max-width clamps the link.
    it('does not clamp a link whose max-width is not a length', () => {
        expect(trailWidth(build([[link(400, 'none')]]))).toBe(400);
    });

    // Fails if: the hidden tooltip name is counted, or counted in the gap.
    it('skips a child that is not displayed', () => {
        const ol = build([[link(100), { display: 'none', offset: 500 }, { offset: 13 }]]);
        expect(trailWidth(ol)).toBe(100 + 13 + 2);
    });

    // Fails if: the gap is not read from the level and the list.
    it('counts the column gap of a level and of the list', () => {
        const ol = build([[link(10), { offset: 10 }], [link(10)]], 0, '4px');
        expect(trailWidth(ol)).toBe(10 + 10 + 4 + 10 + 4);
    });

    // Fails if: the computed style is read more than once per element.
    it('reads each computed style once', () => {
        const ol = build([[link(10), { offset: 5 }], [link(10)]]);
        trailWidth(ol);
        expect(vi.mocked(window.getComputedStyle)).toHaveBeenCalledTimes(1 + 2 + 3);
    });
});

describe('nextFold', () => {
    const at = (stage: 0 | 1 | 2, needed: number | null, width: number, available: number) =>
        nextFold({ stage, needed, width, available, slack: 5 });

    // Fails if: a trail over its room by no more than the rounding of its parts is folded.
    it('folds nothing that fits within the slack', () => {
        expect(at(0, null, 500, 500)).toEqual({ stage: 0, needed: 495 });
        expect(at(0, null, 500, 495)).toEqual({ stage: 0, needed: 495 });
    });

    // Fails if: a trail past its room and its slack stays whole.
    it('folds the middle past the slack, then the first level', () => {
        expect(at(0, null, 500, 494)).toEqual({ stage: 1, needed: 495 });
        expect(at(1, 495, 236, 230)).toEqual({ stage: 2, needed: 495 });
        expect(at(1, 495, 230, 230)).toEqual({ stage: 1, needed: 495 });
    });

    // Fails if: the trail unfolds before the room the full trail needed, or never does.
    it('unfolds once the room reaches what the full trail needed', () => {
        expect(at(2, 495, 130, 494)).toEqual({ stage: 2, needed: 495 });
        expect(at(2, 495, 130, 495)).toEqual({ stage: 0, needed: 495 });
        expect(at(1, 495, 230, 900)).toEqual({ stage: 0, needed: 495 });
    });

    // Fails if: the slack stops being optional and a caller without one gets a different rule.
    it('takes no slack when none is given', () => {
        expect(nextFold({ stage: 0, needed: null, width: 500, available: 499 })).toEqual({
            stage: 1,
            needed: 500,
        });
    });
});

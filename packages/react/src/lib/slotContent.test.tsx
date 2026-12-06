import { Fragment, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { describe, expect, it } from 'vitest';
import { hasContent, nodeOr } from './slotContent';

describe('hasContent', () => {
    it('is false for a region that was not passed', () => {
        expect(hasContent(undefined)).toBe(false);
    });

    it.each([
        ['null', null],
        ['false', false],
        ['true', true],
    ])('is false for %s, which React draws as nothing', (_name, node) => {
        expect(hasContent(node)).toBe(false);
    });

    it('is false for an empty string', () => {
        expect(hasContent('')).toBe(false);
    });

    it('is false for whitespace-only text', () => {
        expect(hasContent('  ')).toBe(false);
        expect(hasContent('\n\t ')).toBe(false);
        expect(hasContent(['  ', '\n'])).toBe(false);
    });

    it('is true for text with a character in it', () => {
        expect(hasContent('x')).toBe(true);
        expect(hasContent('  x  ')).toBe(true);
    });

    it('is true for a number, zero included, because React draws it', () => {
        expect(hasContent(0)).toBe(true);
        expect(hasContent(42)).toBe(true);
    });

    it('is false for an empty array and for an array of nothing', () => {
        expect(hasContent([])).toBe(false);
        expect(hasContent([null, false, undefined, '', ' '])).toBe(false);
    });

    it('is true for an array with one member that has content', () => {
        expect(hasContent([null, false, 'x'])).toBe(true);
        expect(hasContent([null, <p key="a">x</p>])).toBe(true);
    });

    it('walks an empty fragment and finds nothing', () => {
        expect(hasContent(<></>)).toBe(false);
        expect(hasContent(<Fragment />)).toBe(false);
    });

    it('walks a fragment and finds nothing in what it holds', () => {
        expect(hasContent(<>{null}</>)).toBe(false);
        expect(hasContent(<>{false} </>)).toBe(false);
        expect(hasContent(<>{[null, false]}</>)).toBe(false);
    });

    it('walks a fragment and finds its text', () => {
        expect(hasContent(<>{null}x</>)).toBe(true);
    });

    it('walks a fragment and finds its element', () => {
        expect(
            hasContent(
                <>
                    {null}
                    <p>x</p>
                </>,
            ),
        ).toBe(true);
    });

    it('walks fragments nested in fragments and in arrays', () => {
        expect(
            hasContent(
                <>
                    <>{[<></>, null]}</>
                </>,
            ),
        ).toBe(false);
        expect(
            hasContent(
                <>
                    <>{[<></>, <b key="a">x</b>]}</>
                </>,
            ),
        ).toBe(true);
        expect(
            hasContent([
                <>
                    <>{null}</>
                </>,
                [[false], [' ']],
            ]),
        ).toBe(false);
        expect(
            hasContent([
                <>
                    <>{null}</>
                </>,
                [[false], ['x']],
            ]),
        ).toBe(true);
    });

    it('walks any iterable, not only an array', () => {
        expect(hasContent(new Set<ReactNode>([null, ' ']))).toBe(false);
        expect(hasContent(new Set<ReactNode>([null, 'x']))).toBe(true);
    });

    it('is true for a plain element', () => {
        expect(hasContent(<p>x</p>)).toBe(true);
        expect(hasContent(<p />)).toBe(true);
    });

    it('counts a component element as filled, even one that renders nothing', () => {
        // Pins the documented limitation: presence is judged on elements before any component
        // has rendered, so a component that renders nothing still counts as content. This is
        // what the Vue helper does for a component vnode.
        const Empty = () => null;
        expect(hasContent(<Empty />)).toBe(true);
        expect(hasContent([<Empty key="a" />])).toBe(true);
        expect(
            hasContent(
                <>
                    <Empty />
                </>,
            ),
        ).toBe(true);
    });

    it('counts a portal as filled', () => {
        expect(hasContent(createPortal(<p>x</p>, document.body))).toBe(true);
    });
});

describe('nodeOr', () => {
    const fallback = <i>default</i>;

    it.each([
        ['undefined', undefined],
        ['null', null],
        ['false', false],
        ['true', true],
        ['an empty string', ''],
        ['whitespace', '  \n'],
        ['an empty fragment', <></>],
    ])('draws the fallback for %s, as a Vue slot that renders nothing does', (_name, node) => {
        expect(nodeOr(node, fallback)).toBe(fallback);
    });

    it('draws what the caller passed when it holds content, 0 included', () => {
        const mine = <b>mine</b>;
        expect(nodeOr(mine, fallback)).toBe(mine);
        expect(nodeOr('x', fallback)).toBe('x');
        expect(nodeOr(0, fallback)).toBe(0);
    });
});

import { render } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Slot } from './Slot';

describe('Slot', () => {
    it('merges class names, chains handlers child first, and passes the ref', () => {
        const calls: string[] = [];
        const inner = vi.fn(() => calls.push('inner'));
        const outer = vi.fn(() => calls.push('outer'));
        const ref = createRef<HTMLElement>();

        const { container } = render(
            <Slot className="a" onClick={outer} ref={ref}>
                <a className="b" onClick={inner} href="#x">
                    link
                </a>
            </Slot>,
        );

        const anchor = container.querySelector('a')!;
        expect(anchor.className).toBe('b a');
        anchor.click();
        expect(calls).toEqual(['inner', 'outer']);
        expect(ref.current).toBe(anchor);
    });

    it('lets the slot override the child for every other prop', () => {
        const { container } = render(
            <Slot title="outer" data-x="1">
                <p title="inner">text</p>
            </Slot>,
        );

        const p = container.querySelector('p')!;
        expect(p.getAttribute('title')).toBe('outer');
        expect(p.getAttribute('data-x')).toBe('1');
    });

    it("keeps the child's own ref working beside the slot's", () => {
        const slotRef = createRef<HTMLElement>();
        const childRef = createRef<HTMLParagraphElement>();

        const { container } = render(
            <Slot ref={slotRef}>
                <p ref={childRef}>text</p>
            </Slot>,
        );

        const p = container.querySelector('p');
        expect(slotRef.current).toBe(p);
        expect(childRef.current).toBe(p);
    });
});

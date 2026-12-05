import { act, render } from '@testing-library/react';
import { createRef, useState, type Ref } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Button } from '../components/button/Button';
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
    it('keeps a cleanup-returning ref stable across re-renders and runs its cleanup once', () => {
        const log: string[] = [];
        const cleanupRef = (node: HTMLElement | null) => {
            if (node === null) {
                log.push('null');
                return;
            }
            log.push('attach');
            return () => {
                log.push('cleanup');
            };
        };

        function Harness() {
            const [n, setN] = useState(0);
            return (
                <>
                    <button type="button" onClick={() => setN(n + 1)}>
                        {n}
                    </button>
                    <Slot ref={cleanupRef}>
                        <p>text</p>
                    </Slot>
                </>
            );
        }

        const { container, unmount } = render(<Harness />);
        const button = container.querySelector('button')!;
        act(() => button.click());
        act(() => button.click());
        act(() => button.click());
        expect(log).toEqual(['attach']);
        unmount();
        expect(log).toEqual(['attach', 'cleanup']);
    });

    it('hands the node to object and callback refs on both sides and nulls objects on unmount', () => {
        const slotObject = createRef<HTMLElement>();
        const childObject = createRef<HTMLParagraphElement>();
        const slotNodes: (HTMLElement | null)[] = [];
        const childNodes: (HTMLParagraphElement | null)[] = [];
        const slotCallback: Ref<HTMLElement> = (n) => void slotNodes.push(n);
        const childCallback: Ref<HTMLParagraphElement> = (n) => void childNodes.push(n);

        function Pair({ which }: { which: 'object' | 'callback' }) {
            return which === 'object' ? (
                <Slot ref={slotObject}>
                    <p ref={childObject}>text</p>
                </Slot>
            ) : (
                <Slot ref={slotCallback}>
                    <p ref={childCallback}>text</p>
                </Slot>
            );
        }

        const a = render(<Pair which="object" />);
        const p = a.container.querySelector('p');
        expect(slotObject.current).toBe(p);
        expect(childObject.current).toBe(p);
        a.unmount();
        expect(slotObject.current).toBeNull();
        expect(childObject.current).toBeNull();

        const b = render(<Pair which="callback" />);
        const q = b.container.querySelector('p');
        expect(slotNodes[0]).toBe(q);
        expect(childNodes[0]).toBe(q);
        b.unmount();
        expect(slotNodes.at(-1)).toBeNull();
        expect(childNodes.at(-1)).toBeNull();
    });

    it("merges styles, the slot's value winning a conflicting key", () => {
        const { container } = render(
            <Slot style={{ color: 'red', margin: 4 }}>
                <a style={{ margin: 1, padding: 2 }}>link</a>
            </Slot>,
        );
        const a = container.querySelector('a')!;
        expect(a.style.color).toBe('red');
        expect(a.style.padding).toBe('2px');
        expect(a.style.margin).toBe('4px');
    });

    it('merges styles through Button asChild', () => {
        const { container } = render(
            <Button asChild style={{ color: 'red' }}>
                <a href="#x" style={{ margin: 1 }}>
                    link
                </a>
            </Button>,
        );
        const a = container.querySelector('a')!;
        expect(a.style.color).toBe('red');
        expect(a.style.margin).toBe('1px');
    });

    it("keeps both the child's and the slot's classes, even when they conflict", () => {
        const { container } = render(
            <Button asChild>
                <a href="#x" className="h-12">
                    link
                </a>
            </Button>,
        );
        const classes = container.querySelector('a')!.className.split(/\s+/);
        expect(classes).toContain('h-12');
        expect(classes).toContain('h-8');
        expect(classes.indexOf('h-12')).toBeLessThan(classes.indexOf('h-8'));
    });
});

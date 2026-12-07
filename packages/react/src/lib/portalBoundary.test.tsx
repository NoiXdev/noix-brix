import { createPortal } from 'react-dom';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PORTAL_BOUNDARY_EVENTS, portalBoundaryProps } from './portalBoundary';

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
});

/** A wrapper with a React ancestor's handlers, around a portal whose element takes `props`. */
function Portalled({
    outer,
    props,
}: {
    outer: Record<string, unknown>;
    props: Record<string, unknown>;
}) {
    return (
        <div data-testid="outer" {...outer}>
            {createPortal(
                <div data-testid="inside" {...props}>
                    <button type="button" data-testid="deep">
                        deep
                    </button>
                </div>,
                document.body,
            )}
        </div>
    );
}

const at = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;

describe('portalBoundaryProps', () => {
    it('covers the bubbling event families and no capture-phase name', () => {
        for (const name of [
            'onClick',
            'onDoubleClick',
            'onAuxClick',
            'onContextMenu',
            'onMouseDown',
            'onMouseUp',
            'onPointerDown',
            'onPointerUp',
            'onPointerMove',
            'onKeyDown',
            'onKeyUp',
            'onFocus',
            'onBlur',
            'onInput',
            'onChange',
            'onSubmit',
            'onWheel',
            'onTouchStart',
            'onTouchEnd',
            'onDragStart',
            'onDrop',
            'onKeyPress',
            'onCopy',
            'onCut',
            'onPaste',
            'onCompositionStart',
            'onCompositionUpdate',
            'onCompositionEnd',
            'onSelect',
            'onBeforeInput',
            'onAnimationStart',
            'onAnimationIteration',
            'onAnimationEnd',
            'onTransitionRun',
            'onTransitionStart',
            'onTransitionEnd',
            'onTransitionCancel',
            'onToggle',
            'onBeforeToggle',
            'onLoad',
            'onError',
            'onPlay',
            'onTimeUpdate',
        ]) {
            expect(PORTAL_BOUNDARY_EVENTS, name).toContain(name);
        }
        // React hands these to the target alone, or computes them from the tree outermost first:
        // a boundary cannot stop them, so the list does not pretend to.
        for (const name of [
            'onScroll',
            'onScrollEnd',
            'onMouseEnter',
            'onMouseLeave',
            'onPointerEnter',
            'onPointerLeave',
        ]) {
            expect(PORTAL_BOUNDARY_EVENTS as readonly string[], name).not.toContain(name);
        }
        // `onGotPointerCapture` and `onLostPointerCapture` are events of their own, in the
        // bubble phase; a capture-phase handler is a name with a second `Capture` on the end.
        const capturePhase = PORTAL_BOUNDARY_EVENTS.filter(
            (name) => name.endsWith('Capture') && !/^on(Got|Lost)PointerCapture$/.test(name),
        );
        expect(capturePhase).toEqual([]);
        expect(Object.keys(portalBoundaryProps()).sort()).toEqual(
            [...PORTAL_BOUNDARY_EVENTS].sort(),
        );
    });

    it('keeps a press, a key and a focus inside the portal from a React ancestor', () => {
        const outer = {
            onClick: vi.fn(),
            onKeyDown: vi.fn(),
            onFocus: vi.fn(),
            onPointerDown: vi.fn(),
        };
        render(<Portalled outer={outer} props={portalBoundaryProps()} />);
        fireEvent.pointerDown(at('deep'));
        fireEvent.click(at('deep'));
        fireEvent.keyDown(at('deep'), { key: 'Enter' });
        at('deep').focus();
        expect(outer.onClick).not.toHaveBeenCalled();
        expect(outer.onKeyDown).not.toHaveBeenCalled();
        expect(outer.onFocus).not.toHaveBeenCalled();
        expect(outer.onPointerDown).not.toHaveBeenCalled();
    });

    it('without it, the same ancestor hears them: the control for the case above', () => {
        const outer = { onClick: vi.fn(), onKeyDown: vi.fn() };
        render(<Portalled outer={outer} props={{}} />);
        fireEvent.click(at('deep'));
        fireEvent.keyDown(at('deep'), { key: 'Enter' });
        expect(outer.onClick).toHaveBeenCalledTimes(1);
        expect(outer.onKeyDown).toHaveBeenCalledTimes(1);
    });

    it('runs the consumer handler for the element itself, first', () => {
        const order: string[] = [];
        const outer = { onClick: () => order.push('outer') };
        const consumer = {
            onClick: () => order.push('consumer'),
            onKeyDown: vi.fn(),
            'aria-label': 'not a handler',
        };
        const props = portalBoundaryProps(consumer);
        render(<Portalled outer={outer} props={{ ...props }} />);
        fireEvent.click(at('deep'));
        fireEvent.keyDown(at('inside'), { key: 'a' });
        expect(order).toEqual(['consumer']);
        expect(consumer.onKeyDown).toHaveBeenCalledTimes(1);
        expect('aria-label' in props).toBe(false);
    });

    it('hands the consumer the event, so a consumer preventDefault is seen afterwards', () => {
        let seen: boolean | undefined;
        const consumer = {
            onClick: (event: { preventDefault: () => void }) => event.preventDefault(),
        };
        const after = (event: { defaultPrevented: boolean }) => {
            seen = event.defaultPrevented;
        };
        const props = portalBoundaryProps(consumer);
        render(
            <Portalled
                outer={{}}
                props={{
                    onClick: (event: Parameters<NonNullable<typeof props.onClick>>[0]) => {
                        props.onClick!(event);
                        after(event);
                    },
                }}
            />,
        );
        fireEvent.click(at('deep'));
        expect(seen).toBe(true);
    });

    // A DOM listener on the document, such as the one each dismissable layer uses to tell a
    // press outside from a press inside, has to keep hearing the event: only React's own
    // dispatch to the component tree above the portal stops.
    it('leaves the native event to reach the document', () => {
        const heard: string[] = [];
        const listen = (event: Event) => heard.push(event.type);
        for (const type of ['pointerdown', 'click', 'keydown', 'focusin']) {
            document.addEventListener(type, listen);
        }
        render(<Portalled outer={{}} props={portalBoundaryProps()} />);
        fireEvent.pointerDown(at('deep'));
        fireEvent.click(at('deep'));
        fireEvent.keyDown(at('deep'), { key: 'a' });
        at('deep').focus();
        for (const type of ['pointerdown', 'click', 'keydown', 'focusin']) {
            document.removeEventListener(type, listen);
        }
        expect(heard).toEqual(['pointerdown', 'click', 'keydown', 'focusin']);
    });

    it('stops nothing in the capture phase: an ancestor’s capture handler still runs', () => {
        const onClickCapture = vi.fn();
        render(<Portalled outer={{ onClickCapture }} props={portalBoundaryProps()} />);
        fireEvent.click(at('deep'));
        expect(onClickCapture).toHaveBeenCalledTimes(1);
    });

    it('keeps a consumer handler that stops the event itself working as before', () => {
        const outer = { onClick: vi.fn() };
        const consumer = {
            onClick: (event: { stopPropagation: () => void }) => event.stopPropagation(),
        };
        render(<Portalled outer={outer} props={portalBoundaryProps(consumer)} />);
        fireEvent.click(at('deep'));
        expect(outer.onClick).not.toHaveBeenCalled();
    });

    it('keeps clipboard, legacy key, composition, animation and transition events from an ancestor', () => {
        const names = [
            'onKeyPress',
            'onCopy',
            'onCut',
            'onPaste',
            'onCompositionStart',
            'onCompositionEnd',
            'onAnimationStart',
            'onAnimationEnd',
            'onTransitionEnd',
        ];
        const outer = Object.fromEntries(names.map((name) => [name, vi.fn()]));
        render(<Portalled outer={outer} props={portalBoundaryProps()} />);
        const deep = at('deep');
        fireEvent.keyPress(deep, { key: 'a', charCode: 97 });
        fireEvent.copy(deep);
        fireEvent.cut(deep);
        fireEvent.paste(deep);
        fireEvent.compositionStart(deep);
        fireEvent.compositionEnd(deep);
        fireEvent.animationStart(deep);
        fireEvent.animationEnd(deep);
        fireEvent.transitionEnd(deep);
        for (const name of names) expect(outer[name], name).not.toHaveBeenCalled();
    });

    it('without it, the same ancestor hears them: the control for the case above', () => {
        const outer = { onKeyPress: vi.fn(), onCopy: vi.fn(), onAnimationEnd: vi.fn() };
        render(<Portalled outer={outer} props={{}} />);
        fireEvent.keyPress(at('deep'), { key: 'a', charCode: 97 });
        fireEvent.copy(at('deep'));
        fireEvent.animationEnd(at('deep'));
        expect(outer.onKeyPress).toHaveBeenCalledTimes(1);
        expect(outer.onCopy).toHaveBeenCalledTimes(1);
        expect(outer.onAnimationEnd).toHaveBeenCalledTimes(1);
    });

    it('keeps an image’s load and error and a disclosure’s toggle from an ancestor', () => {
        const outer = { onLoad: vi.fn(), onError: vi.fn(), onToggle: vi.fn() };
        function Media() {
            return (
                <div data-testid="outer" {...outer}>
                    {createPortal(
                        <div {...portalBoundaryProps()}>
                            <img data-testid="img" alt="" />
                            <details data-testid="details">
                                <summary>more</summary>
                            </details>
                        </div>,
                        document.body,
                    )}
                </div>
            );
        }
        render(<Media />);
        fireEvent.load(at('img'));
        fireEvent.error(at('img'));
        fireEvent(at('details'), new Event('toggle'));
        expect(outer.onLoad).not.toHaveBeenCalled();
        expect(outer.onError).not.toHaveBeenCalled();
        expect(outer.onToggle).not.toHaveBeenCalled();
    });

    it('lets the events named in `crossing` through, and returns no handler for them', () => {
        const outer = { onFocus: vi.fn(), onBlur: vi.fn(), onClick: vi.fn() };
        const props = portalBoundaryProps({}, ['onFocus', 'onBlur']);
        expect('onFocus' in props).toBe(false);
        expect('onBlur' in props).toBe(false);
        render(<Portalled outer={outer} props={props} />);
        at('deep').focus();
        at('deep').blur();
        fireEvent.click(at('deep'));
        expect(outer.onFocus).toHaveBeenCalledTimes(1);
        expect(outer.onBlur).toHaveBeenCalledTimes(1);
        expect(outer.onClick).not.toHaveBeenCalled();
    });

    // What a boundary cannot do (ADR 0024). React computes enter and leave from the component
    // tree as the pointer crosses it, and runs them outermost first, each as an event of its own,
    // so the portal still sits inside the ancestor for them: a pointer moving from the page into
    // the panel enters the ancestor, and one moving from the ancestor's own DOM into the panel
    // does not leave it. The Vue family's ancestor sees the DOM: the opposite of both.
    it('cannot stop enter and leave: they follow the component tree across the portal', () => {
        const outer = {
            onMouseEnter: vi.fn(),
            onMouseLeave: vi.fn(),
            onPointerEnter: vi.fn(),
            onPointerLeave: vi.fn(),
        };
        function Tree() {
            return (
                <>
                    <span data-testid="page">page</span>
                    <div {...outer}>
                        <span data-testid="own">own</span>
                        {createPortal(
                            <div data-testid="inside" {...portalBoundaryProps()}>
                                inside
                            </div>,
                            document.body,
                        )}
                    </div>
                </>
            );
        }
        render(<Tree />);
        // From the page into the panel: the ancestor is entered, though its DOM was not.
        fireEvent.mouseOut(at('page'), { relatedTarget: at('inside') });
        fireEvent.mouseOver(at('inside'), { relatedTarget: at('page') });
        fireEvent.pointerOut(at('page'), { relatedTarget: at('inside') });
        fireEvent.pointerOver(at('inside'), { relatedTarget: at('page') });
        expect(outer.onMouseEnter).toHaveBeenCalledTimes(1);
        expect(outer.onPointerEnter).toHaveBeenCalledTimes(1);

        // From the ancestor's own DOM into the panel: no leave, though its DOM was left.
        fireEvent.mouseOut(at('own'), { relatedTarget: at('inside') });
        fireEvent.mouseOver(at('inside'), { relatedTarget: at('own') });
        fireEvent.pointerOut(at('own'), { relatedTarget: at('inside') });
        fireEvent.pointerOver(at('inside'), { relatedTarget: at('own') });
        expect(outer.onMouseLeave).not.toHaveBeenCalled();
        expect(outer.onPointerLeave).not.toHaveBeenCalled();
    });
});

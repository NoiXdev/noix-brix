import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { SectionNav } from './SectionNav';
import type { SectionNavEntry } from './sectionScroll';

installDomShims();

const SECTIONS: SectionNavEntry[] = [
    { id: 'overview', label: 'Overview' },
    { id: 'brakes', label: 'Brakes' },
    {
        id: 'drivetrain',
        label: 'Drivetrain',
        badge: { text: '2', tone: 'warning', label: '2 open questions' },
    },
    { id: 'wheels', label: 'Wheels' },
];

/** `matchMedia` answering the width queries with `wide` and reduced motion with `reduced`. */
function stubMedia(wide: boolean, reduced = false): void {
    vi.stubGlobal(
        'matchMedia',
        vi.fn((media: string) => ({
            matches: media.includes('reduced-motion') ? reduced : wide,
            media,
            onchange: null,
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
            addListener: vi.fn(),
            removeListener: vi.fn(),
            dispatchEvent: vi.fn(),
        })),
    );
}

/** A controllable stand-in for `IntersectionObserver`: `fire()` runs every live callback. */
const observers: { callback: () => void; disconnected: boolean }[] = [];
function stubObserver(): void {
    observers.length = 0;
    vi.stubGlobal(
        'IntersectionObserver',
        class {
            entry: { callback: () => void; disconnected: boolean };
            constructor(callback: () => void) {
                this.entry = { callback, disconnected: false };
                observers.push(this.entry);
            }
            observe() {}
            unobserve() {}
            disconnect() {
                this.entry.disconnected = true;
            }
            takeRecords() {
                return [];
            }
        },
    );
}
function fire(): void {
    act(() => {
        for (const observer of observers) if (!observer.disconnected) observer.callback();
    });
}

/**
 * The page's sections, each with a heading, and their tops in viewport pixels at scroll 0. The
 * window's scroll position moves every top, and `scrollTo` moves it, clamped to the document's
 * height, then fires `scrollend` the way a browser does when a scroll settles.
 */
const tops = new Map<string, number>();
const created: HTMLElement[] = [];
let scrollY = 0;
let documentHeight = 5000;
function page(ids: string[]): Record<string, HTMLElement> {
    const made: Record<string, HTMLElement> = {};
    for (const id of ids) {
        const section = document.createElement('section');
        section.id = id;
        const heading = document.createElement('h2');
        heading.textContent = id;
        section.append(heading);
        section.getBoundingClientRect = () =>
            ({ top: (tops.get(id) ?? 10000) - scrollY }) as DOMRect;
        section.getClientRects = () => [{}] as unknown as DOMRectList;
        document.body.append(section);
        created.push(section);
        made[id] = section;
    }
    return made;
}

const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 20)));

beforeEach(() => {
    tops.clear();
    scrollY = 0;
    documentHeight = 5000;
    stubObserver();
    vi.spyOn(history, 'replaceState');
    Object.defineProperty(window, 'scrollY', { configurable: true, get: () => scrollY });
    Object.defineProperty(document.documentElement, 'scrollHeight', {
        configurable: true,
        get: () => documentHeight,
    });
    vi.stubGlobal(
        'scrollTo',
        vi.fn((options: ScrollToOptions) => {
            scrollY = Math.min(Math.max(0, options.top ?? 0), documentHeight - window.innerHeight);
            window.dispatchEvent(new Event('scrollend'));
        }),
    );
});
afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.useRealTimers();
    for (const element of created.splice(0)) element.remove();
});

const links = (container: HTMLElement) => [...container.querySelectorAll('a')];

describe('SectionNav', () => {
    it('names the nav and draws a heading and a link per section', () => {
        stubMedia(true);
        page(['overview', 'brakes', 'drivetrain', 'wheels']);
        const { container } = render(<SectionNav sections={SECTIONS} />);

        expect(container.querySelector('nav')!.getAttribute('aria-label')).toBe('On this page');
        expect(container.querySelector('[data-slot="section-nav-heading"]')!.textContent).toBe(
            'On this page',
        );
        expect(links(container).map((link) => link.getAttribute('href'))).toEqual([
            '#overview',
            '#brakes',
            '#drivetrain',
            '#wheels',
        ]);
    });

    it('marks the section past the line', () => {
        stubMedia(true);
        page(['overview', 'brakes', 'drivetrain', 'wheels']);
        tops.set('overview', -400).set('brakes', 20).set('drivetrain', 600).set('wheels', 1200);
        const onCurrentChange = vi.fn();
        const { container } = render(
            <SectionNav sections={SECTIONS} offset={72} onCurrentChange={onCurrentChange} />,
        );
        fire();

        expect(links(container)[1]!.getAttribute('aria-current')).toBe('location');
        expect(links(container).filter((link) => link.hasAttribute('aria-current'))).toHaveLength(
            1,
        );
        expect(onCurrentChange).toHaveBeenLastCalledWith('brakes');
    });

    it('marks the first section while none has reached the line', () => {
        stubMedia(true);
        page(['overview', 'brakes', 'drivetrain', 'wheels']);
        tops.set('overview', 300).set('brakes', 900).set('drivetrain', 1500).set('wheels', 2100);
        const { container } = render(<SectionNav sections={SECTIONS} />);
        fire();

        expect(links(container)[0]!.getAttribute('aria-current')).toBe('location');
    });

    it('marks the last section at the page end', () => {
        stubMedia(true);
        page(['overview', 'brakes', 'drivetrain', 'wheels']);
        tops.set('overview', -2000).set('brakes', -1200).set('drivetrain', 40).set('wheels', 500);
        documentHeight = window.innerHeight + 3000;
        scrollY = 2999;
        const { container } = render(<SectionNav sections={SECTIONS} />);
        fire();

        expect(links(container)[3]!.getAttribute('aria-current')).toBe('location');
    });

    it('skips an id with no element', () => {
        stubMedia(true);
        page(['overview', 'drivetrain', 'wheels']);
        tops.set('overview', -900).set('drivetrain', 10).set('wheels', 800);
        const { container } = render(<SectionNav sections={SECTIONS} offset={72} />);
        fire();

        expect(links(container)[2]!.getAttribute('aria-current')).toBe('location');
    });

    it('marks the first section where there is no observer', () => {
        stubMedia(true);
        vi.stubGlobal('IntersectionObserver', undefined);
        page(['overview', 'brakes', 'drivetrain', 'wheels']);
        tops.set('overview', -900).set('brakes', 10);
        const { container } = render(<SectionNav sections={SECTIONS} />);

        expect(links(container)[0]!.getAttribute('aria-current')).toBe('location');
    });

    it('reads the line from the frame bar', () => {
        stubMedia(true);
        page(['overview', 'brakes', 'drivetrain', 'wheels']);
        tops.set('overview', -900).set('brakes', 60).set('drivetrain', 600);
        // The frame writes the property on its root and the nav inherits it; jsdom does not
        // inherit custom properties, so the test writes it where the nav reads it.
        const { container } = render(
            <SectionNav
                sections={SECTIONS}
                style={{ '--brix-frame-bar-height': '56px' } as React.CSSProperties}
            />,
        );
        fire();

        // 60 is under the bare 8px line and above 56 + 8.
        expect(links(container)[1]!.getAttribute('aria-current')).toBe('location');
    });

    it('shows a controlled current and still emits the computed one', () => {
        stubMedia(true);
        page(['overview', 'brakes', 'drivetrain', 'wheels']);
        tops.set('overview', -400).set('brakes', 20).set('drivetrain', 600);
        const onCurrentChange = vi.fn();
        const { container } = render(
            <SectionNav
                sections={SECTIONS}
                current="wheels"
                offset={72}
                onCurrentChange={onCurrentChange}
            />,
        );
        fire();

        expect(links(container)[3]!.getAttribute('aria-current')).toBe('location');
        expect(links(container)[1]!.hasAttribute('aria-current')).toBe(false);
        expect(onCurrentChange).toHaveBeenLastCalledWith('brakes');
    });

    it('shows defaultCurrent until it computes', () => {
        stubMedia(true);
        vi.stubGlobal('IntersectionObserver', undefined);
        const { container } = render(<SectionNav sections={SECTIONS} defaultCurrent="wheels" />);

        // No element exists for any id, so nothing is computed and the default stays.
        expect(links(container)[3]!.getAttribute('aria-current')).toBe('location');
    });

    it('re-creates the observer when the sections change and disconnects it on unmount', () => {
        stubMedia(true);
        page(['overview', 'brakes', 'drivetrain', 'wheels']);
        const { rerender, unmount } = render(<SectionNav sections={SECTIONS} />);
        const before = observers.length;
        expect(before).toBeGreaterThan(0);
        rerender(<SectionNav sections={SECTIONS.slice(0, 2)} />);
        expect(observers.length).toBe(before + 1);
        expect(observers.slice(0, -1).every((observer) => observer.disconnected)).toBe(true);
        unmount();
        expect(observers.every((observer) => observer.disconnected)).toBe(true);
    });

    it('follows a link: replaces the hash, focuses the heading, scrolls smoothly', () => {
        stubMedia(true);
        const sections = page(['overview', 'brakes', 'drivetrain', 'wheels']);
        const { container } = render(<SectionNav sections={SECTIONS} />);

        const click = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
        act(() => {
            links(container)[1]!.dispatchEvent(click);
        });

        const brakesHeading = sections.brakes!.querySelector('h2')!;
        expect(click.defaultPrevented).toBe(true);
        expect(history.replaceState).toHaveBeenCalledWith(history.state, '', '#brakes');
        expect(document.activeElement).toBe(brakesHeading);
        expect(brakesHeading.getAttribute('tabindex')).toBe('-1');
        expect(window.scrollTo).toHaveBeenCalledWith({ top: 10000 - 8, behavior: 'smooth' });
    });

    it('stands down when the click was already prevented', () => {
        stubMedia(true);
        page(['overview', 'brakes', 'drivetrain', 'wheels']);
        const { container } = render(<SectionNav sections={SECTIONS} />);
        container
            .querySelector('nav')!
            .addEventListener('click', (event) => event.preventDefault(), { capture: true });
        fireEvent.click(links(container)[1]!, { button: 0 });

        expect(history.replaceState).not.toHaveBeenCalled();
        expect(window.scrollTo).not.toHaveBeenCalled();
    });

    it("jumps at once under reduced motion, whatever the page's scroll-behavior", () => {
        stubMedia(true, true);
        page(['overview', 'brakes', 'drivetrain', 'wheels']);
        const { container } = render(<SectionNav sections={SECTIONS} />);
        fireEvent.click(links(container)[2]!, { button: 0 });

        expect(window.scrollTo).toHaveBeenCalledWith({ top: 10000 - 8, behavior: 'instant' });
    });

    it('leaves a modified press to the browser', () => {
        stubMedia(true);
        page(['overview', 'brakes', 'drivetrain', 'wheels']);
        const { container } = render(<SectionNav sections={SECTIONS} />);

        for (const modifier of ['ctrlKey', 'metaKey', 'shiftKey', 'altKey']) {
            const click = new MouseEvent('click', {
                bubbles: true,
                cancelable: true,
                button: 0,
                [modifier]: true,
            });
            links(container)[1]!.dispatchEvent(click);
            expect(click.defaultPrevented, modifier).toBe(false);
        }
        expect(history.replaceState).not.toHaveBeenCalled();
        expect(window.scrollTo).not.toHaveBeenCalled();
    });

    it('names a badge from its label', () => {
        stubMedia(true);
        page(['overview', 'brakes', 'drivetrain', 'wheels']);
        const { container } = render(<SectionNav sections={SECTIONS} />);

        const link = links(container)[2]!;
        expect(link.textContent).toContain('2 open questions');
        expect(
            link.querySelector('[data-slot="badge"]')!.closest('[aria-hidden="true"]'),
        ).not.toBeNull();
        expect(link.querySelector('.sr-only')!.textContent).toBe(', 2 open questions');
    });

    it('draws the list with the rule, and the link recipe', () => {
        stubMedia(true);
        page(['overview']);
        const { container } = render(<SectionNav sections={SECTIONS.slice(0, 1)} />);
        const list = container.querySelector('ul')!;
        expect([...list.classList]).toEqual(
            expect.arrayContaining(['border-s-2', 'border-border', 'list-none']),
        );
        expect([...links(container)[0]!.classList]).toEqual(
            expect.arrayContaining([
                'aria-[current=location]:border-primary',
                'focus-visible:ring-2',
                'focus-visible:ring-offset-2',
            ]),
        );
    });

    it('renders one branch', () => {
        stubMedia(false);
        page(['overview', 'brakes', 'drivetrain', 'wheels']);
        const narrow = render(<SectionNav sections={SECTIONS} />);
        expect(narrow.container.querySelectorAll('button')).toHaveLength(1);
        expect(narrow.container.querySelector('ul')).toBeNull();
        const button = narrow.container.querySelector('button')!;
        expect(button.getAttribute('aria-label')).toBe('On this page: Overview');
        expect(button.getAttribute('type')).toBe('button');
        narrow.unmount();

        stubMedia(true);
        const wide = render(<SectionNav sections={SECTIONS} />);
        expect(wide.container.querySelector('ul')).not.toBeNull();
        expect(wide.container.querySelector('button')).toBeNull();
    });

    it('opens the narrow menu with the current section checked and follows a choice', async () => {
        stubMedia(false);
        const sections = page(['overview', 'brakes', 'drivetrain', 'wheels']);
        const { container } = render(<SectionNav sections={SECTIONS} current="brakes" />);
        const button = container.querySelector('button')!;
        expect(button.textContent).toBe('On this page: Brakes');
        fireEvent.pointerDown(button, { button: 0, ctrlKey: false, pointerType: 'mouse' });
        await settle();

        const rows = [...document.querySelectorAll<HTMLElement>('[role="menuitemradio"]')];
        expect(rows.map((row) => row.getAttribute('aria-checked'))).toEqual([
            'false',
            'true',
            'false',
            'false',
        ]);
        fireEvent.click(rows[3]!);
        await settle();

        expect(document.querySelector('[role="menu"]')).toBeNull();
        expect(history.replaceState).toHaveBeenCalledWith(history.state, '', '#wheels');
        expect(document.activeElement).toBe(sections.wheels!.querySelector('h2'));
    });
    it('marks the section it followed, every one of them, the last included', () => {
        stubMedia(true);
        page(['overview', 'brakes', 'drivetrain', 'wheels']);
        tops.set('overview', 0).set('brakes', 1000).set('drivetrain', 2000).set('wheels', 3000);
        documentHeight = 3400;
        const { container } = render(<SectionNav sections={SECTIONS} offset={56} />);

        for (const [index, id] of ['overview', 'brakes', 'drivetrain', 'wheels'].entries()) {
            fireEvent.click(links(container)[index]!, { button: 0 });
            expect(links(container)[index]!.getAttribute('aria-current'), id).toBe('location');
        }
    });

    it('lands a followed section on the line, whatever scroll margin it has', () => {
        stubMedia(true);
        const sections = page(['overview', 'brakes']);
        sections.brakes!.style.scrollMarginTop = '120px';
        tops.set('overview', 0).set('brakes', 1000);
        const { container } = render(<SectionNav sections={SECTIONS.slice(0, 2)} offset={56} />);
        fireEvent.click(links(container)[1]!, { button: 0 });

        expect(sections.brakes!.getBoundingClientRect().top).toBe(56);
        expect(links(container)[1]!.getAttribute('aria-current')).toBe('location');
    });

    it('reads the offset from a custom property it is given the name of', () => {
        stubMedia(true);
        page(['overview', 'brakes']);
        tops.set('overview', -900).set('brakes', 70);
        const { container } = render(
            <SectionNav
                sections={SECTIONS.slice(0, 2)}
                offset="--app-bar"
                style={{ '--app-bar': '72px' } as React.CSSProperties}
            />,
        );
        fire();

        expect(links(container)[1]!.getAttribute('aria-current')).toBe('location');
    });

    it('never marks the last section on a page that does not scroll', () => {
        stubMedia(true);
        page(['overview', 'brakes', 'drivetrain', 'wheels']);
        tops.set('overview', 100).set('brakes', 300).set('drivetrain', 500).set('wheels', 700);
        documentHeight = window.innerHeight;
        const { container } = render(<SectionNav sections={SECTIONS} />);
        fire();

        expect(links(container)[0]!.getAttribute('aria-current')).toBe('location');
    });

    it('watches sections inside a scroller it is given', () => {
        stubMedia(true);
        page(['overview', 'brakes', 'drivetrain', 'wheels']);
        tops.set('overview', 200).set('brakes', 260).set('drivetrain', 900).set('wheels', 1500);
        const scroller = document.createElement('div');
        scroller.getBoundingClientRect = () => ({ top: 250 }) as DOMRect;
        Object.defineProperties(scroller, {
            scrollHeight: { value: 3000, configurable: true },
            clientHeight: { value: 400, configurable: true },
        });
        scroller.scrollTo = vi.fn() as never;
        const listen = vi.spyOn(scroller, 'addEventListener');
        const { container } = render(<SectionNav sections={SECTIONS} scroller={() => scroller} />);
        fire();

        expect(links(container)[1]!.getAttribute('aria-current')).toBe('location');
        expect(listen.mock.calls.map(([type]) => type)).toEqual(
            expect.arrayContaining(['scroll', 'scrollend']),
        );
        fireEvent.click(links(container)[2]!, { button: 0 });
        expect(scroller.scrollTo).toHaveBeenCalledWith({ top: 900 - 250 - 8, behavior: 'smooth' });
        expect(window.scrollTo).not.toHaveBeenCalled();
    });

    it('reads a scroller getter again when it renders', () => {
        stubMedia(true);
        page(['overview', 'brakes']);
        let found: HTMLElement | null = null;
        const { rerender } = render(<SectionNav sections={SECTIONS} scroller={() => found} />);
        const late = document.createElement('div');
        late.getBoundingClientRect = () => ({ top: 0 }) as DOMRect;
        const listen = vi.spyOn(late, 'addEventListener');
        found = late;
        rerender(<SectionNav sections={SECTIONS} scroller={() => found} label="On this job" />);
        expect(listen.mock.calls.map(([type]) => type)).toEqual(
            expect.arrayContaining(['scroll', 'scrollend']),
        );
    });

    it('checks on a scroll as well as on scrollend, and stops on unmount', async () => {
        vi.useFakeTimers();
        vi.spyOn(window, 'addEventListener');
        vi.spyOn(window, 'removeEventListener');
        stubMedia(true);
        page(['overview', 'brakes', 'drivetrain', 'wheels']);
        tops.set('overview', 0).set('brakes', 1000).set('drivetrain', 2000).set('wheels', 3000);
        const { container, unmount } = render(<SectionNav sections={SECTIONS} offset={8} />);
        scrollY = 1100;
        act(() => {
            window.dispatchEvent(new Event('scroll'));
        });
        await act(() => vi.advanceTimersByTimeAsync(100));
        expect(links(container)[1]!.getAttribute('aria-current')).toBe('location');
        scrollY = 2100;
        act(() => {
            window.dispatchEvent(new Event('scrollend'));
        });
        expect(links(container)[2]!.getAttribute('aria-current')).toBe('location');
        const added = vi
            .mocked(window.addEventListener)
            .mock.calls.filter(([type]) => ['scroll', 'scrollend'].includes(type));
        unmount();
        const removed = vi.mocked(window.removeEventListener).mock.calls;
        for (const [type, listener] of added) {
            expect(
                removed.some(([t, l]) => t === type && l === listener),
                type,
            ).toBe(true);
        }
    });

    it('emits nothing while no listed section has an element', () => {
        stubMedia(true);
        const onCurrentChange = vi.fn();
        const { container } = render(
            <SectionNav sections={SECTIONS} onCurrentChange={onCurrentChange} />,
        );
        fire();

        expect(onCurrentChange).not.toHaveBeenCalled();
        expect(links(container)[0]!.getAttribute('aria-current')).toBe('location');
    });

    it('leaves a press on a link whose id has no element to the browser', () => {
        stubMedia(true);
        page(['overview']);
        const { container } = render(<SectionNav sections={SECTIONS} />);
        const click = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
        act(() => {
            links(container)[1]!.dispatchEvent(click);
        });

        expect(click.defaultPrevented).toBe(false);
        expect(history.replaceState).not.toHaveBeenCalled();
    });

    it('leaves a press on a link whose section draws no box to the browser', () => {
        stubMedia(true);
        const sections = page(['overview', 'brakes']);
        sections.brakes!.getClientRects = () => [] as unknown as DOMRectList;
        const { container } = render(<SectionNav sections={SECTIONS} />);
        const click = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
        act(() => {
            links(container)[1]!.dispatchEvent(click);
        });

        expect(click.defaultPrevented).toBe(false);
        expect(window.scrollTo).not.toHaveBeenCalled();
        expect(history.replaceState).not.toHaveBeenCalled();
    });

    it("draws the note glyph before the narrow button's words", () => {
        stubMedia(false);
        page(['overview']);
        const { container } = render(<SectionNav sections={SECTIONS} />);
        const button = container.querySelector('button')!;
        expect(button.firstElementChild?.tagName.toLowerCase()).toBe('svg');
        expect(button.firstElementChild?.getAttribute('aria-hidden')).toBe('true');
    });

    for (const how of ['keyboard', 'pointer'] as const) {
        it(`highlights the current section when the menu opens by ${how}`, async () => {
            stubMedia(false);
            page(['overview', 'brakes', 'drivetrain', 'wheels']);
            const { container } = render(<SectionNav sections={SECTIONS} current="drivetrain" />);
            const button = container.querySelector('button')!;
            if (how === 'keyboard') fireEvent.keyDown(button, { key: 'Enter' });
            else fireEvent.pointerDown(button, { button: 0, ctrlKey: false, pointerType: 'mouse' });
            await settle();

            const rows = [...document.querySelectorAll<HTMLElement>('[role="menuitemradio"]')];
            expect(document.activeElement).toBe(rows[2]);
            expect(rows[2]!.hasAttribute('data-highlighted')).toBe(true);
        });
    }

    it("puts a menu row's badge on the panel's own ground", async () => {
        stubMedia(false);
        page(['overview', 'brakes', 'drivetrain', 'wheels']);
        const { container } = render(<SectionNav sections={SECTIONS} />);
        fireEvent.pointerDown(container.querySelector('button')!, {
            button: 0,
            ctrlKey: false,
            pointerType: 'mouse',
        });
        await settle();

        const row = document.querySelectorAll<HTMLElement>('[role="menuitemradio"]')[2]!;
        const ground = row.querySelector('[data-slot="badge"]')!.parentElement!;
        expect(ground.classList).toContain('bg-popover');
        expect(ground.classList).toContain('rounded-full');
        expect(row.querySelector('.sr-only')!.textContent).toBe(', 2 open questions');
    });

    it("keeps the consumer's ref: an object, a function and one that returns a cleanup", () => {
        stubMedia(true);
        const object = { current: null as HTMLElement | null };
        const fn = vi.fn();
        const cleanupFn = vi.fn();
        const withCleanup = vi.fn(() => cleanupFn);
        const first = render(<SectionNav sections={SECTIONS} ref={object} />);
        expect(object.current?.tagName).toBe('NAV');
        first.unmount();
        expect(object.current).toBeNull();

        const second = render(<SectionNav sections={SECTIONS} ref={fn} />);
        expect(fn).toHaveBeenLastCalledWith(expect.objectContaining({ tagName: 'NAV' }));
        second.unmount();
        expect(fn).toHaveBeenLastCalledWith(null);

        const third = render(<SectionNav sections={SECTIONS} ref={withCleanup} />);
        expect(withCleanup).toHaveBeenCalledWith(expect.objectContaining({ tagName: 'NAV' }));
        third.unmount();
        expect(cleanupFn).toHaveBeenCalledTimes(1);
        expect(withCleanup).not.toHaveBeenCalledWith(null);
    });

    it('leaves one observer alive under StrictMode', () => {
        stubMedia(true);
        page(['overview', 'brakes']);
        render(
            <StrictMode>
                <SectionNav sections={SECTIONS.slice(0, 2)} />
            </StrictMode>,
        );
        expect(observers.filter((observer) => !observer.disconnected)).toHaveLength(1);
    });
});

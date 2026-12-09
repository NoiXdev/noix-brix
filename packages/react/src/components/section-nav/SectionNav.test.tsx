import { act, cleanup, fireEvent, render } from '@testing-library/react';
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

/** The page's sections, each with a heading, and their tops in viewport pixels. */
const tops = new Map<string, number>();
const created: HTMLElement[] = [];
function page(ids: string[]): Record<string, HTMLElement> {
    const made: Record<string, HTMLElement> = {};
    for (const id of ids) {
        const section = document.createElement('section');
        section.id = id;
        const heading = document.createElement('h2');
        heading.textContent = id;
        section.append(heading);
        section.getBoundingClientRect = () => ({ top: tops.get(id) ?? 10000 }) as DOMRect;
        section.scrollIntoView = vi.fn();
        document.body.append(section);
        created.push(section);
        made[id] = section;
    }
    return made;
}

const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 20)));

beforeEach(() => {
    tops.clear();
    stubObserver();
    vi.spyOn(history, 'replaceState');
    Object.defineProperty(document.documentElement, 'scrollHeight', {
        configurable: true,
        value: 5000,
    });
});
afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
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
        Object.defineProperty(document.documentElement, 'scrollHeight', {
            configurable: true,
            value: window.innerHeight + window.scrollY + 1,
        });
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
        expect(history.replaceState).toHaveBeenCalledWith(null, '', '#brakes');
        expect(document.activeElement).toBe(brakesHeading);
        expect(brakesHeading.getAttribute('tabindex')).toBe('-1');
        expect(sections.brakes!.scrollIntoView).toHaveBeenCalledWith({
            behavior: 'smooth',
            block: 'start',
        });
    });

    it('stands down when the click was already prevented', () => {
        stubMedia(true);
        const sections = page(['overview', 'brakes', 'drivetrain', 'wheels']);
        const { container } = render(<SectionNav sections={SECTIONS} />);
        container
            .querySelector('nav')!
            .addEventListener('click', (event) => event.preventDefault(), { capture: true });
        fireEvent.click(links(container)[1]!, { button: 0 });

        expect(history.replaceState).not.toHaveBeenCalled();
        expect(sections.brakes!.scrollIntoView).not.toHaveBeenCalled();
    });

    it('scrolls instantly under reduced motion', () => {
        stubMedia(true, true);
        const sections = page(['overview', 'brakes', 'drivetrain', 'wheels']);
        const { container } = render(<SectionNav sections={SECTIONS} />);
        fireEvent.click(links(container)[2]!, { button: 0 });

        expect(sections.drivetrain!.scrollIntoView).toHaveBeenCalledWith({
            behavior: 'auto',
            block: 'start',
        });
    });

    it('leaves a modified press to the browser', () => {
        stubMedia(true);
        const sections = page(['overview', 'brakes', 'drivetrain', 'wheels']);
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
        expect(sections.brakes!.scrollIntoView).not.toHaveBeenCalled();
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
        expect(link.querySelector('.sr-only')!.textContent).toBe('2 open questions');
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
        expect(history.replaceState).toHaveBeenCalledWith(null, '', '#wheels');
        expect(document.activeElement).toBe(sections.wheels!.querySelector('h2'));
    });
});

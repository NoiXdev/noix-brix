import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';
import SectionNav from './SectionNav.vue';
import type { SectionNavEntry } from './sectionScroll';

enableAutoUnmount(afterEach);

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
    for (const observer of observers) if (!observer.disconnected) observer.callback();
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
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.useRealTimers();
    for (const element of created.splice(0)) element.remove();
});

function links(wrapper: ReturnType<typeof mount>) {
    return wrapper.findAll('a');
}

describe('SectionNav', () => {
    it('names the nav and draws a heading and a link per section', async () => {
        stubMedia(true);
        page(['overview', 'brakes', 'drivetrain', 'wheels']);
        const wrapper = mount(SectionNav, {
            props: { sections: SECTIONS },
            attachTo: document.body,
        });
        await flushPromises();

        expect(wrapper.get('nav').attributes('aria-label')).toBe('On this page');
        expect(wrapper.get('[data-slot="section-nav-heading"]').text()).toBe('On this page');
        expect(links(wrapper).map((link) => link.attributes('href'))).toEqual([
            '#overview',
            '#brakes',
            '#drivetrain',
            '#wheels',
        ]);
    });

    it('marks the section past the line', async () => {
        stubMedia(true);
        page(['overview', 'brakes', 'drivetrain', 'wheels']);
        tops.set('overview', -400).set('brakes', 20).set('drivetrain', 600).set('wheels', 1200);
        const wrapper = mount(SectionNav, {
            props: { sections: SECTIONS, offset: 72 },
            attachTo: document.body,
        });
        await flushPromises();
        fire();
        await nextTick();

        expect(links(wrapper)[1]!.attributes('aria-current')).toBe('location');
        expect(links(wrapper).filter((link) => link.attributes('aria-current'))).toHaveLength(1);
        expect(wrapper.emitted('update:current')?.at(-1)).toEqual(['brakes']);
    });

    it('marks the first section while none has reached the line', async () => {
        stubMedia(true);
        page(['overview', 'brakes', 'drivetrain', 'wheels']);
        tops.set('overview', 300).set('brakes', 900).set('drivetrain', 1500).set('wheels', 2100);
        const wrapper = mount(SectionNav, {
            props: { sections: SECTIONS },
            attachTo: document.body,
        });
        await flushPromises();
        fire();
        await nextTick();

        expect(links(wrapper)[0]!.attributes('aria-current')).toBe('location');
    });

    it('marks the last section at the page end', async () => {
        stubMedia(true);
        page(['overview', 'brakes', 'drivetrain', 'wheels']);
        tops.set('overview', -2000).set('brakes', -1200).set('drivetrain', 40).set('wheels', 500);
        documentHeight = window.innerHeight + 3000;
        scrollY = 2999;
        const wrapper = mount(SectionNav, {
            props: { sections: SECTIONS },
            attachTo: document.body,
        });
        await flushPromises();
        fire();
        await nextTick();

        expect(links(wrapper)[3]!.attributes('aria-current')).toBe('location');
    });

    it('skips an id with no element', async () => {
        stubMedia(true);
        page(['overview', 'drivetrain', 'wheels']);
        tops.set('overview', -900).set('drivetrain', 10).set('wheels', 800);
        const wrapper = mount(SectionNav, {
            props: { sections: SECTIONS, offset: 72 },
            attachTo: document.body,
        });
        await flushPromises();
        fire();
        await nextTick();

        expect(links(wrapper)[2]!.attributes('aria-current')).toBe('location');
    });

    it('marks the first section where there is no observer', async () => {
        stubMedia(true);
        vi.stubGlobal('IntersectionObserver', undefined);
        page(['overview', 'brakes', 'drivetrain', 'wheels']);
        tops.set('overview', -900).set('brakes', 10);
        const wrapper = mount(SectionNav, {
            props: { sections: SECTIONS },
            attachTo: document.body,
        });
        await flushPromises();

        expect(links(wrapper)[0]!.attributes('aria-current')).toBe('location');
    });

    it('reads the line from the frame bar', async () => {
        stubMedia(true);
        page(['overview', 'brakes', 'drivetrain', 'wheels']);
        tops.set('overview', -900).set('brakes', 60).set('drivetrain', 600);
        // The frame writes the property on its root and the nav inherits it; jsdom does not
        // inherit custom properties, so the test writes it where the nav reads it.
        const wrapper = mount(SectionNav, {
            props: { sections: SECTIONS },
            attrs: { style: '--brix-frame-bar-height: 56px' },
            attachTo: document.body,
        });
        await flushPromises();
        fire();
        await nextTick();

        // 60 is under the bare 8px line and above 56 + 8.
        expect(links(wrapper)[1]!.attributes('aria-current')).toBe('location');
    });

    it('shows a controlled current and still emits the computed one', async () => {
        stubMedia(true);
        page(['overview', 'brakes', 'drivetrain', 'wheels']);
        tops.set('overview', -400).set('brakes', 20).set('drivetrain', 600);
        const wrapper = mount(SectionNav, {
            props: { sections: SECTIONS, current: 'wheels', offset: 72 },
            attachTo: document.body,
        });
        await flushPromises();
        fire();
        await nextTick();

        expect(links(wrapper)[3]!.attributes('aria-current')).toBe('location');
        expect(links(wrapper)[1]!.attributes('aria-current')).toBeUndefined();
        expect(wrapper.emitted('update:current')?.at(-1)).toEqual(['brakes']);
    });

    it('re-creates the observer when the sections change and disconnects it on unmount', async () => {
        stubMedia(true);
        page(['overview', 'brakes', 'drivetrain', 'wheels']);
        const wrapper = mount(SectionNav, {
            props: { sections: SECTIONS },
            attachTo: document.body,
        });
        await flushPromises();
        expect(observers).toHaveLength(1);
        await wrapper.setProps({ sections: SECTIONS.slice(0, 2) });
        await flushPromises();
        expect(observers).toHaveLength(2);
        expect(observers[0]!.disconnected).toBe(true);
        wrapper.unmount();
        expect(observers[1]!.disconnected).toBe(true);
    });

    it('follows a link: replaces the hash, focuses the heading, scrolls smoothly', async () => {
        stubMedia(true);
        const sections = page(['overview', 'brakes', 'drivetrain', 'wheels']);
        const wrapper = mount(SectionNav, {
            props: { sections: SECTIONS },
            attachTo: document.body,
        });
        await flushPromises();

        const click = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
        links(wrapper)[1]!.element.dispatchEvent(click);

        const brakesHeading = sections.brakes!.querySelector('h2')!;
        expect(click.defaultPrevented).toBe(true);
        expect(history.replaceState).toHaveBeenCalledWith(history.state, '', '#brakes');
        expect(document.activeElement).toBe(brakesHeading);
        expect(brakesHeading.getAttribute('tabindex')).toBe('-1');
        expect(window.scrollTo).toHaveBeenCalledWith({ top: 10000 - 8, behavior: 'smooth' });
    });

    it('keeps a tabindex the heading already has', async () => {
        stubMedia(true);
        const sections = page(['overview', 'brakes', 'drivetrain', 'wheels']);
        sections.brakes!.querySelector('h2')!.setAttribute('tabindex', '0');
        const wrapper = mount(SectionNav, {
            props: { sections: SECTIONS },
            attachTo: document.body,
        });
        await flushPromises();
        await links(wrapper)[1]!.trigger('click', { button: 0 });

        expect(sections.brakes!.querySelector('h2')!.getAttribute('tabindex')).toBe('0');
    });

    it('stands down when the click was already prevented', async () => {
        stubMedia(true);
        page(['overview', 'brakes', 'drivetrain', 'wheels']);
        const wrapper = mount(SectionNav, {
            props: { sections: SECTIONS },
            attachTo: document.body,
        });
        await flushPromises();
        wrapper.get('nav').element.addEventListener('click', (event) => event.preventDefault(), {
            capture: true,
        });
        await links(wrapper)[1]!.trigger('click', { button: 0 });

        expect(history.replaceState).not.toHaveBeenCalled();
        expect(window.scrollTo).not.toHaveBeenCalled();
    });

    it("jumps at once under reduced motion, whatever the page's scroll-behavior", async () => {
        stubMedia(true, true);
        page(['overview', 'brakes', 'drivetrain', 'wheels']);
        const wrapper = mount(SectionNav, {
            props: { sections: SECTIONS },
            attachTo: document.body,
        });
        await flushPromises();
        await links(wrapper)[2]!.trigger('click', { button: 0 });

        expect(window.scrollTo).toHaveBeenCalledWith({ top: 10000 - 8, behavior: 'instant' });
    });

    it('leaves a modified press to the browser', async () => {
        stubMedia(true);
        page(['overview', 'brakes', 'drivetrain', 'wheels']);
        const wrapper = mount(SectionNav, {
            props: { sections: SECTIONS },
            attachTo: document.body,
        });
        await flushPromises();

        for (const modifier of ['ctrlKey', 'metaKey', 'shiftKey', 'altKey']) {
            const click = new MouseEvent('click', {
                bubbles: true,
                cancelable: true,
                button: 0,
                [modifier]: true,
            });
            links(wrapper)[1]!.element.dispatchEvent(click);
            expect(click.defaultPrevented, modifier).toBe(false);
        }
        expect(history.replaceState).not.toHaveBeenCalled();
        expect(window.scrollTo).not.toHaveBeenCalled();
    });

    it('names a badge from its label', async () => {
        stubMedia(true);
        page(['overview', 'brakes', 'drivetrain', 'wheels']);
        const wrapper = mount(SectionNav, {
            props: { sections: SECTIONS },
            attachTo: document.body,
        });
        await flushPromises();

        const link = links(wrapper)[2]!;
        expect(link.text()).toContain('2 open questions');
        expect(
            link.get('[data-slot="badge"]').element.closest('[aria-hidden="true"]'),
        ).not.toBeNull();
        expect(link.get('.sr-only').element.textContent).toBe(', 2 open questions');
    });

    it('draws the list with the rule, and the link recipe', async () => {
        stubMedia(true);
        page(['overview']);
        const wrapper = mount(SectionNav, {
            props: { sections: SECTIONS.slice(0, 1) },
            attachTo: document.body,
        });
        await flushPromises();
        expect(wrapper.get('ul').classes()).toEqual(
            expect.arrayContaining(['border-s-2', 'border-border', 'list-none']),
        );
        expect(links(wrapper)[0]!.classes()).toEqual(
            expect.arrayContaining([
                'aria-[current=location]:border-primary',
                'focus-visible:ring-2',
                'focus-visible:ring-offset-2',
            ]),
        );
    });

    it('renders one branch', async () => {
        stubMedia(false);
        page(['overview', 'brakes', 'drivetrain', 'wheels']);
        const narrow = mount(SectionNav, {
            props: { sections: SECTIONS },
            attachTo: document.body,
        });
        await flushPromises();
        expect(narrow.findAll('button')).toHaveLength(1);
        expect(narrow.find('ul').exists()).toBe(false);
        expect(narrow.get('button').attributes('aria-label')).toBe('On this page: Overview');
        expect(narrow.get('button').attributes('type')).toBe('button');
        narrow.unmount();

        stubMedia(true);
        const wide = mount(SectionNav, { props: { sections: SECTIONS }, attachTo: document.body });
        await flushPromises();
        expect(wide.find('ul').exists()).toBe(true);
        expect(wide.find('button').exists()).toBe(false);
    });

    it('opens the narrow menu with the current section checked and follows a choice', async () => {
        stubMedia(false);
        const sections = page(['overview', 'brakes', 'drivetrain', 'wheels']);
        const wrapper = mount(SectionNav, {
            props: { sections: SECTIONS, current: 'brakes' },
            attachTo: document.body,
        });
        await flushPromises();
        const button = wrapper.get('button');
        expect(button.text()).toBe('On this page: Brakes');
        await button.trigger('click');
        await flushPromises();

        const rows = [...document.querySelectorAll<HTMLElement>('[role="menuitemradio"]')];
        expect(rows.map((row) => row.getAttribute('aria-checked'))).toEqual([
            'false',
            'true',
            'false',
            'false',
        ]);
        rows[3]!.click();
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 20));
        await flushPromises();

        expect(document.querySelector('[role="menu"]')).toBeNull();
        expect(history.replaceState).toHaveBeenCalledWith(history.state, '', '#wheels');
        expect(document.activeElement).toBe(sections.wheels!.querySelector('h2'));
    });
    it('marks the section it followed, every one of them, the last included', async () => {
        stubMedia(true);
        page(['overview', 'brakes', 'drivetrain', 'wheels']);
        tops.set('overview', 0).set('brakes', 1000).set('drivetrain', 2000).set('wheels', 3000);
        documentHeight = 3400;
        const wrapper = mount(SectionNav, {
            props: { sections: SECTIONS, offset: 56 },
            attachTo: document.body,
        });
        await flushPromises();

        for (const [index, id] of ['overview', 'brakes', 'drivetrain', 'wheels'].entries()) {
            await links(wrapper)[index]!.trigger('click', { button: 0 });
            await nextTick();
            expect(links(wrapper)[index]!.attributes('aria-current'), id).toBe('location');
        }
    });

    it('lands a followed section on the line, whatever scroll margin it has', async () => {
        stubMedia(true);
        const sections = page(['overview', 'brakes']);
        sections.brakes!.style.scrollMarginTop = '120px';
        tops.set('overview', 0).set('brakes', 1000);
        const wrapper = mount(SectionNav, {
            props: { sections: SECTIONS.slice(0, 2), offset: 56 },
            attachTo: document.body,
        });
        await flushPromises();
        await links(wrapper)[1]!.trigger('click', { button: 0 });
        await nextTick();

        expect(sections.brakes!.getBoundingClientRect().top).toBe(56);
        expect(links(wrapper)[1]!.attributes('aria-current')).toBe('location');
    });

    it('reads the offset from a custom property it is given the name of', async () => {
        stubMedia(true);
        page(['overview', 'brakes']);
        tops.set('overview', -900).set('brakes', 70);
        const wrapper = mount(SectionNav, {
            props: { sections: SECTIONS.slice(0, 2), offset: '--app-bar' },
            attrs: { style: '--app-bar: 72px' },
            attachTo: document.body,
        });
        await flushPromises();
        fire();
        await nextTick();

        expect(links(wrapper)[1]!.attributes('aria-current')).toBe('location');
    });

    it('never marks the last section on a page that does not scroll', async () => {
        stubMedia(true);
        page(['overview', 'brakes', 'drivetrain', 'wheels']);
        tops.set('overview', 100).set('brakes', 300).set('drivetrain', 500).set('wheels', 700);
        documentHeight = window.innerHeight;
        const wrapper = mount(SectionNav, {
            props: { sections: SECTIONS },
            attachTo: document.body,
        });
        await flushPromises();
        fire();
        await nextTick();

        expect(links(wrapper)[0]!.attributes('aria-current')).toBe('location');
    });

    it('watches sections inside a scroller it is given', async () => {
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
        const wrapper = mount(SectionNav, {
            props: { sections: SECTIONS, scroller },
            attachTo: document.body,
        });
        await flushPromises();
        fire();
        await nextTick();

        expect(links(wrapper)[1]!.attributes('aria-current')).toBe('location');
        expect(listen.mock.calls.map(([type]) => type)).toEqual(
            expect.arrayContaining(['scroll', 'scrollend']),
        );
        await links(wrapper)[2]!.trigger('click', { button: 0 });
        expect(scroller.scrollTo).toHaveBeenCalledWith({ top: 900 - 250 - 8, behavior: 'smooth' });
        expect(window.scrollTo).not.toHaveBeenCalled();
    });

    it('leaves a press on a link whose section draws no box to the browser', async () => {
        stubMedia(true);
        const sections = page(['overview', 'brakes']);
        sections.brakes!.getClientRects = () => [] as unknown as DOMRectList;
        const wrapper = mount(SectionNav, {
            props: { sections: SECTIONS },
            attachTo: document.body,
        });
        await flushPromises();
        const click = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
        links(wrapper)[1]!.element.dispatchEvent(click);

        expect(click.defaultPrevented).toBe(false);
        expect(window.scrollTo).not.toHaveBeenCalled();
        expect(history.replaceState).not.toHaveBeenCalled();
    });

    it('reads a scroller getter again when a link is followed and when it renders', async () => {
        stubMedia(true);
        page(['overview', 'brakes', 'drivetrain', 'wheels']);
        tops.set('overview', 200).set('brakes', 260).set('drivetrain', 900).set('wheels', 1500);
        const scroller = document.createElement('div');
        scroller.getBoundingClientRect = () => ({ top: 250 }) as DOMRect;
        scroller.scrollTo = vi.fn() as never;
        const listen = vi.spyOn(scroller, 'addEventListener');
        let found: HTMLElement | null = null;
        const wrapper = mount(SectionNav, {
            props: { sections: SECTIONS, scroller: () => found },
            attachTo: document.body,
        });
        await flushPromises();
        expect(listen).not.toHaveBeenCalled();

        found = scroller;
        await links(wrapper)[2]!.trigger('click', { button: 0 });
        expect(scroller.scrollTo).toHaveBeenCalledWith({ top: 900 - 250 - 8, behavior: 'smooth' });
        expect(listen.mock.calls.map(([type]) => type)).toEqual(
            expect.arrayContaining(['scroll', 'scrollend']),
        );

        const late = document.createElement('div');
        late.getBoundingClientRect = () => ({ top: 0 }) as DOMRect;
        const lateListen = vi.spyOn(late, 'addEventListener');
        found = late;
        await wrapper.setProps({ label: 'On this job' });
        await flushPromises();
        expect(lateListen.mock.calls.map(([type]) => type)).toEqual(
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
        const wrapper = mount(SectionNav, {
            props: { sections: SECTIONS, offset: 8 },
            attachTo: document.body,
        });
        await flushPromises();
        scrollY = 1100;
        window.dispatchEvent(new Event('scroll'));
        await vi.advanceTimersByTimeAsync(100);
        expect(links(wrapper)[1]!.attributes('aria-current')).toBe('location');
        scrollY = 2100;
        window.dispatchEvent(new Event('scrollend'));
        await nextTick();
        expect(links(wrapper)[2]!.attributes('aria-current')).toBe('location');
        const added = vi
            .mocked(window.addEventListener)
            .mock.calls.filter(([type]) => ['scroll', 'scrollend'].includes(type));
        wrapper.unmount();
        const removed = vi.mocked(window.removeEventListener).mock.calls;
        for (const [type, listener] of added) {
            expect(
                removed.some(([t, l]) => t === type && l === listener),
                type,
            ).toBe(true);
        }
    });

    it('emits nothing while no listed section has an element', async () => {
        stubMedia(true);
        const wrapper = mount(SectionNav, {
            props: { sections: SECTIONS },
            attachTo: document.body,
        });
        await flushPromises();
        fire();
        await nextTick();

        expect(wrapper.emitted('update:current')).toBeUndefined();
        expect(links(wrapper)[0]!.attributes('aria-current')).toBe('location');
    });

    it('leaves a press on a link whose id has no element to the browser', async () => {
        stubMedia(true);
        page(['overview']);
        const wrapper = mount(SectionNav, {
            props: { sections: SECTIONS },
            attachTo: document.body,
        });
        await flushPromises();
        const click = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
        links(wrapper)[1]!.element.dispatchEvent(click);

        expect(click.defaultPrevented).toBe(false);
        expect(history.replaceState).not.toHaveBeenCalled();
    });

    it("draws the note glyph before the narrow button's words", async () => {
        stubMedia(false);
        page(['overview']);
        const wrapper = mount(SectionNav, {
            props: { sections: SECTIONS },
            attachTo: document.body,
        });
        await flushPromises();
        const button = wrapper.get('button').element;
        expect(button.firstElementChild?.tagName.toLowerCase()).toBe('svg');
        expect(button.firstElementChild?.getAttribute('aria-hidden')).toBe('true');
    });

    for (const how of ['keyboard', 'pointer'] as const) {
        it(`highlights the current section when the menu opens by ${how}`, async () => {
            stubMedia(false);
            page(['overview', 'brakes', 'drivetrain', 'wheels']);
            const wrapper = mount(SectionNav, {
                props: { sections: SECTIONS, current: 'drivetrain' },
                attachTo: document.body,
            });
            await flushPromises();
            const button = wrapper.get('button');
            if (how === 'keyboard') await button.trigger('keydown', { key: 'Enter' });
            else await button.trigger('click');
            await flushPromises();

            const rows = [...document.querySelectorAll<HTMLElement>('[role="menuitemradio"]')];
            expect(document.activeElement).toBe(rows[2]);
            expect(rows[2]!.hasAttribute('data-highlighted')).toBe(true);
        });
    }

    it("puts a menu row's badge on the panel's own ground", async () => {
        stubMedia(false);
        page(['overview', 'brakes', 'drivetrain', 'wheels']);
        const wrapper = mount(SectionNav, {
            props: { sections: SECTIONS },
            attachTo: document.body,
        });
        await flushPromises();
        await wrapper.get('button').trigger('click');
        await flushPromises();

        const row = document.querySelectorAll<HTMLElement>('[role="menuitemradio"]')[2]!;
        const ground = row.querySelector('[data-slot="badge"]')!.parentElement!;
        expect(ground.classList).toContain('bg-popover');
        expect(ground.classList).toContain('rounded-full');
        expect(row.querySelector('.sr-only')!.textContent).toBe(', 2 open questions');
    });
});

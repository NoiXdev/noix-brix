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
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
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
        Object.defineProperty(document.documentElement, 'scrollHeight', {
            configurable: true,
            value: window.innerHeight + window.scrollY + 1,
        });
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
        expect(history.replaceState).toHaveBeenCalledWith(null, '', '#brakes');
        expect(document.activeElement).toBe(brakesHeading);
        expect(brakesHeading.getAttribute('tabindex')).toBe('-1');
        expect(sections.brakes!.scrollIntoView).toHaveBeenCalledWith({
            behavior: 'smooth',
            block: 'start',
        });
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
        const sections = page(['overview', 'brakes', 'drivetrain', 'wheels']);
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
        expect(sections.brakes!.scrollIntoView).not.toHaveBeenCalled();
    });

    it('scrolls instantly under reduced motion', async () => {
        stubMedia(true, true);
        const sections = page(['overview', 'brakes', 'drivetrain', 'wheels']);
        const wrapper = mount(SectionNav, {
            props: { sections: SECTIONS },
            attachTo: document.body,
        });
        await flushPromises();
        await links(wrapper)[2]!.trigger('click', { button: 0 });

        expect(sections.drivetrain!.scrollIntoView).toHaveBeenCalledWith({
            behavior: 'auto',
            block: 'start',
        });
    });

    it('leaves a modified press to the browser', async () => {
        stubMedia(true);
        const sections = page(['overview', 'brakes', 'drivetrain', 'wheels']);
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
        expect(sections.brakes!.scrollIntoView).not.toHaveBeenCalled();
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
        expect(link.get('.sr-only').text()).toBe('2 open questions');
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
        expect(history.replaceState).toHaveBeenCalledWith(null, '', '#wheels');
        expect(document.activeElement).toBe(sections.wheels!.querySelector('h2'));
    });
});

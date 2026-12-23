import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FamilyPageProps } from '../components/FamilyPage';

// What the page hands `FamilyPage` is the only way to read whether it declares open states; the
// real page is rendered around them.
const given: { current: FamilyPageProps | undefined } = { current: undefined };
vi.mock('../components/FamilyPage', async (importOriginal) => {
    const real = await importOriginal<typeof import('../components/FamilyPage')>();
    return {
        ...real,
        FamilyPage: (props: FamilyPageProps) => {
            given.current = props;
            return real.FamilyPage(props);
        },
    };
});

import facts from '../facts.generated.json';
import { routes } from '../routes';
import { FramesView } from './FramesView';

afterEach(cleanup);

function demo(container: HTMLElement, name: string): HTMLElement {
    const box = container.querySelector<HTMLElement>(`[data-demo="${name}"]`);
    expect(box, `the "${name}" demonstration`).not.toBeNull();
    return box!;
}

describe('the frames page', () => {
    it('renders its four sections and the family it takes its facts from', () => {
        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows; the key is asserted as well.
        const { container } = render(<FramesView />);

        expect(Object.keys(facts)).toContain('frames');
        const text = container.textContent ?? '';
        expect(text).toContain('Variants');
        expect(text).toContain('States');
        expect(text).toContain('In a form');
        expect(text).toContain('Usage');
        expect(container.querySelector('h1')?.textContent).toContain('Frames');
    });

    it('declares no open states: every state the frame shows renders inline', () => {
        // Declaring a state the page does not have is the failure `openStates` was built to
        // prevent; a frame opens nothing.
        render(<FramesView />);

        expect(given.current?.family).toBe('frames');
        expect(given.current?.openStates).toBeUndefined();
    });

    it('draws the five form states, each beside a brand region', () => {
        const { container } = render(<FramesView />);

        for (const name of ['sign-in', 'forgot', 'reset', 'setup', 'verify']) {
            const box = demo(container, name);
            expect(box.querySelectorAll('[data-slot="frame-brand"]'), name).toHaveLength(1);
            expect(box.querySelectorAll('[data-slot="frame-form"]'), name).toHaveLength(1);
        }
    });

    it('draws its own screen in each of the five form states', () => {
        // Fails if: one link of the conditional chain in the variants form breaks, e.g. a
        // misspelt form name sends that box to the last branch and draws the verify screen
        // under the reset title.
        const { container } = render(<FramesView />);
        const headings: Record<string, string> = {
            'sign-in': 'Sign in',
            forgot: 'Forgot password',
            reset: 'Set a new password',
            setup: 'Set up two-step sign-in',
            verify: 'Enter your code',
        };

        for (const [name, heading] of Object.entries(headings)) {
            const found = Array.from(
                demo(container, name).querySelectorAll('[data-slot="frame-form"] h4'),
            ).map((node) => node.textContent);
            expect(found, name).toEqual([heading]);
        }
    });

    it('points at the two frames it does not show', () => {
        // The lead is a prop of the page; it is read back off the page's own text.
        const { container } = render(<FramesView />);
        const lead = container.querySelector('h1')!.parentElement!.textContent ?? '';

        expect(lead).toContain('FrameSidebar');
        expect(lead).toContain('FrameCentred');
        // Fails if: the "not built yet" sentence is put back.
        expect(lead).not.toContain('not built yet');
        // Fails if: a pointer is deleted from the lead, or a route it points at is removed. The
        // second half is what keeps the sentence from being true only of itself.
        for (const path of ['/frame-sidebar', '/frame-centred']) {
            expect(lead, path).toContain(path);
            expect(
                routes.map((route) => route.path),
                path,
            ).toContain(path);
        }
    });

    it('gives every demonstration with a submit its own readout, and writes only to its own', () => {
        // Fails if: any form's submit is pointed at another demo's name, or at nothing — the
        // readout that should have filled stays empty, or one that should not have fills.
        const { container } = render(<FramesView />);
        const names = [
            'sign-in',
            'forgot',
            'reset',
            'setup',
            'verify',
            'image',
            'no-brand',
            'stacked',
            'brand-from',
            'overflow',
        ];
        const readout = (name: string) =>
            container.querySelector(`[data-readout="${name}"]`)!.textContent ?? '';

        for (const name of names) {
            expect(readout(name), name).toContain('nothing sent yet');
        }
        // Every form, not one of them: the five variants share one handler, and the image,
        // no-brand, stacked, brand-from and overflow demonstrations each have their own. Submitting a single
        // form would leave the other code paths free to write to the wrong readout or to none.
        const submitted: string[] = [];
        for (const name of names) {
            fireEvent.submit(demo(container, name).querySelector('form')!);
            submitted.push(name);
            for (const other of names) {
                if (submitted.includes(other)) {
                    expect(readout(other), `${other} after submitting ${name}`).not.toContain(
                        'nothing sent yet',
                    );
                } else {
                    expect(readout(other), `${other} after submitting ${name}`).toContain(
                        'nothing sent yet',
                    );
                }
            }
        }
    });

    it('files the stacked demonstration under States', () => {
        // Fails if: the stacked block moves back under Usage.
        const { container } = render(<FramesView />);
        const stacked = demo(container, 'stacked');
        const states = Array.from(container.querySelectorAll('section')).find(
            (node) => node.querySelector('h2')?.textContent === 'States',
        );

        expect(states?.contains(stacked)).toBe(true);
    });

    it('draws a split with no brand prop without a brand element', () => {
        const { container } = render(<FramesView />);
        const box = demo(container, 'no-brand');

        expect(box.querySelector('[data-slot="frame-split"]')).not.toBeNull();
        expect(box.querySelector('[data-slot="frame-brand"]')).toBeNull();
        expect(box.querySelectorAll('[data-slot="frame-form"]')).toHaveLength(1);
        // The record shows a small logo in the form when there is no brand panel.
        expect(box.querySelector('[data-slot="mini-logo"]')).not.toBeNull();
    });

    it('shows the small logo only where the brand region is absent', () => {
        const { container } = render(<FramesView />);

        expect(container.querySelectorAll('[data-slot="mini-logo"]')).toHaveLength(1);
    });

    it('replaces the brand filling with an image panel in the same region', () => {
        const { container } = render(<FramesView />);
        const box = demo(container, 'image');

        expect(box.querySelectorAll('[data-slot="frame-brand"]')).toHaveLength(1);
        expect(box.querySelector('[data-slot="image-panel"]')).not.toBeNull();
        expect(box.querySelector('[data-slot="brand-panel"]')).toBeNull();
    });

    it('carries the muted surface on the frame that has one region', () => {
        const { container } = render(<FramesView />);

        expect(
            demo(container, 'no-brand').querySelector('[data-slot="frame-split"]')!.classList,
        ).toContain('bg-muted');
        expect(
            demo(container, 'sign-in').querySelector('[data-slot="frame-split"]')!.classList,
        ).not.toContain('bg-muted');
    });

    it('puts the stacked column in a box narrower than the 640px breakpoint', () => {
        const { container } = render(<FramesView />);
        const box = demo(container, 'stacked');

        expect(box.getAttribute('style')).toContain('width: 390px');
        // The record hides the brand copy when stacked; the filling carries that rule.
        const copy = box.querySelector('[data-slot="brand-panel"] p')!;
        expect(copy.classList).toContain('@max-[640px]/frame-split:hidden');
    });

    it('drops the brand below 768px of the frame in the brand-from box', () => {
        // Fails if: the demonstration stops passing brandFrom, or passes another breakpoint.
        const { container } = render(<FramesView />);
        const box = demo(container, 'brand-from');

        expect(box.getAttribute('style')).toContain('width: 700px');
        expect(box.querySelector('[data-slot="frame-brand"]')!.classList).toContain(
            '@max-[768px]/frame-split:not-only:hidden',
        );
    });

    it('gives a form taller than its frame a frame to scroll in', () => {
        const { container } = render(<FramesView />);
        const box = demo(container, 'overflow');

        expect(box.querySelector('[data-slot="frame-form"]')).not.toBeNull();
        expect(box.getAttribute('style')).toMatch(/height: \d+px/);
    });

    it('draws the real frame and its real fields, not stand-ins', () => {
        const { container } = render(<FramesView />);
        const box = demo(container, 'sign-in');

        const email = box.querySelector<HTMLInputElement>(
            'input[data-slot="input"][type="email"]',
        )!;
        expect(email.value).toBe('mara@spokeandsprocket.test');
        expect(box.querySelector<HTMLLabelElement>('label[for="sign-in-email"]')).not.toBeNull();
        expect(demo(container, 'verify').querySelector('[data-slot="form-field"]')).not.toBeNull();
    });

    it('draws the inspector: the parts table wide and the chosen part in the panel it opens', () => {
        const { container } = render(<FramesView />);
        const box = demo(container, 'inspector');

        const main = box.querySelector<HTMLElement>('[data-slot="frame-inspector-main"]')!;
        expect(main.querySelector('table')).not.toBeNull();
        // It starts closed, so a narrow page loads behind no sheet.
        expect(box.querySelector('[data-slot="frame-inspector-panel"]')).toBeNull();
        const toggle = [...main.querySelectorAll('button')].find(
            (button) => button.textContent === 'Details',
        )!;
        expect(toggle.getAttribute('aria-controls')).toBe('parts-inspector');
        expect(toggle.getAttribute('aria-expanded')).toBe('false');
        fireEvent.click(toggle);
        const panel = box.querySelector<HTMLElement>('[data-slot="frame-inspector-panel"]')!;
        expect(panel.id).toBe('parts-inspector');
        expect(panel.tagName).toBe('ASIDE');
        expect(panel.querySelector('h2')!.textContent).toBe('Brake pad #00003');
        expect(panel.textContent).toContain('part-00003');
        expect(box.querySelector('[role="separator"]')).not.toBeNull();

        expect(toggle.getAttribute('aria-expanded')).toBe('true');
        fireEvent.click(toggle);
        expect(box.querySelector('[data-slot="frame-inspector-panel"]')).toBeNull();
        expect(toggle.getAttribute('aria-expanded')).toBe('false');
    });

    it('puts the narrow inspector in a box under its breakpoint, closed', () => {
        const { container } = render(<FramesView />);
        const box = demo(container, 'inspector-narrow');

        expect(box.classList).toContain('w-[600px]');
        expect(box.querySelector('[data-slot="frame-inspector-panel"]')).toBeNull();
    });
});

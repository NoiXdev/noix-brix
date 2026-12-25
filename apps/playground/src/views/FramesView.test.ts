import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import { routes } from '../routes';
import FramesView from './FramesView.vue';

enableAutoUnmount(afterEach);

async function mountPage() {
    const page = mount(FramesView, { attachTo: document.body });
    await flushPromises();
    return page;
}

/** The frame a demonstration draws, found by the name its wrapper carries. */
function demo(page: Awaited<ReturnType<typeof mountPage>>, name: string) {
    const box = page.find(`[data-demo="${name}"]`);
    expect(box.exists(), `the "${name}" demonstration`).toBe(true);
    return box;
}

describe('the frames page', () => {
    it('renders its four sections and the family it takes its facts from', async () => {
        const page = await mountPage();

        expect(page.findComponent(FamilyPage).props('family')).toBe('frames');
        const text = page.text();
        expect(text).toContain('Variants');
        expect(text).toContain('States');
        expect(text).toContain('In a form');
        expect(text).toContain('Usage');
    });

    it('declares no open states: every state the frame shows renders inline', async () => {
        const page = await mountPage();

        // Declaring a state the page does not have is the failure `openStates` was built to
        // prevent; a frame opens nothing.
        expect(page.findComponent(FamilyPage).props('openStates')).toBeUndefined();
    });

    it('draws the five form states, each beside a brand region', async () => {
        const page = await mountPage();

        for (const name of ['sign-in', 'forgot', 'reset', 'setup', 'verify']) {
            const box = demo(page, name);
            expect(box.findAll('[data-slot="frame-brand"]'), name).toHaveLength(1);
            expect(box.findAll('[data-slot="frame-form"]'), name).toHaveLength(1);
        }
    });

    it('draws its own screen in each of the five form states', async () => {
        // Reddened by: breaking one link of the v-if / v-else-if chain in the variants form,
        // e.g. renaming demo.form === 'reset' to 'resett', which sends that box to the bare
        // v-else and draws the verify screen under the reset title.
        const page = await mountPage();
        const headings: Record<string, string> = {
            'sign-in': 'Sign in',
            forgot: 'Forgot password',
            reset: 'Set a new password',
            setup: 'Set up two-step sign-in',
            verify: 'Enter your code',
        };

        for (const [name, heading] of Object.entries(headings)) {
            const found = demo(page, name)
                .findAll('[data-slot="frame-form"] h4')
                .map((node) => node.text());
            expect(found, name).toEqual([heading]);
        }
    });

    it('points at the two frames it does not show', async () => {
        // Reddened by: removing the sentence from the lead.
        const page = await mountPage();
        const lead = page.findComponent(FamilyPage).props('lead');

        expect(lead).toContain('FrameSidebar');
        expect(lead).toContain('FrameCentred');
        // Reddened by: putting the "not built yet" sentence back.
        expect(lead).not.toContain('not built yet');
        // Reddened by: deleting a pointer from the lead, or removing a route it points at. The
        // second half is what keeps the sentence from being true only of itself.
        for (const path of ['/frame-sidebar', '/frame-centred']) {
            expect(lead, path).toContain(path);
            expect(
                routes.map((route) => route.path),
                path,
            ).toContain(path);
        }
    });

    it('gives every demonstration with a submit its own readout, and writes only to its own', async () => {
        // Reddened by: pointing any form's @submit at another demo's name, or at nothing —
        // the readout that should have filled stays empty, or one that should not have fills.
        const page = await mountPage();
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

        for (const name of names) {
            expect(page.find(`[data-readout="${name}"]`).text(), name).toContain(
                'nothing sent yet',
            );
        }
        // Every form, not one of them: the five variants share one handler, and the image,
        // no-brand, stacked, brand-from and overflow demonstrations each have their own. Submitting a single
        // form would leave the other code paths free to write to the wrong readout or to none.
        const submitted: string[] = [];
        for (const name of names) {
            await demo(page, name).find('form').trigger('submit');
            submitted.push(name);
            for (const other of names) {
                const text = page.find(`[data-readout="${other}"]`).text();
                if (submitted.includes(other)) {
                    expect(text, `${other} after submitting ${name}`).not.toContain(
                        'nothing sent yet',
                    );
                } else {
                    expect(text, `${other} after submitting ${name}`).toContain('nothing sent yet');
                }
            }
        }
    });

    it('files the stacked demonstration under States', async () => {
        // Reddened by: moving the stacked block back under Usage.
        const page = await mountPage();
        const stacked = demo(page, 'stacked').element;
        const states = page
            .findAll('section')
            .find((node) => node.find('h2').exists() && node.find('h2').text() === 'States');

        expect(states?.element.contains(stacked)).toBe(true);
    });

    it('draws a split with no brand slot without a brand element', async () => {
        const page = await mountPage();
        const box = demo(page, 'no-brand');

        expect(box.find('[data-slot="frame-split"]').exists()).toBe(true);
        expect(box.find('[data-slot="frame-brand"]').exists()).toBe(false);
        expect(box.findAll('[data-slot="frame-form"]')).toHaveLength(1);
        // The record shows a small logo in the form when there is no brand panel.
        expect(box.find('[data-slot="mini-logo"]').exists()).toBe(true);
    });

    it('shows the small logo only where the brand region is absent', async () => {
        const page = await mountPage();

        expect(page.findAll('[data-slot="mini-logo"]')).toHaveLength(1);
    });

    it('replaces the brand filling with an image panel in the same region', async () => {
        const page = await mountPage();
        const box = demo(page, 'image');

        expect(box.findAll('[data-slot="frame-brand"]')).toHaveLength(1);
        expect(box.find('[data-slot="image-panel"]').exists()).toBe(true);
        expect(box.find('[data-slot="brand-panel"]').exists()).toBe(false);
    });

    it('carries the muted surface on the frame that has one region', async () => {
        const page = await mountPage();

        expect(demo(page, 'no-brand').find('[data-slot="frame-split"]').classes()).toContain(
            'bg-muted',
        );
        expect(demo(page, 'sign-in').find('[data-slot="frame-split"]').classes()).not.toContain(
            'bg-muted',
        );
    });

    it('puts the stacked column in a box narrower than the 640px breakpoint', async () => {
        const page = await mountPage();
        const box = demo(page, 'stacked');

        expect(box.attributes('style')).toContain('width: 390px');
        // The record hides the brand copy when stacked; the filling carries that rule.
        const copy = box.find('[data-slot="brand-panel"] p');
        expect(copy.classes()).toContain('@max-[640px]/frame-split:hidden');
    });

    it('drops the brand below 768px of the frame in the brand-from box', async () => {
        // Fails if: the demonstration stops passing brandFrom, or passes another breakpoint.
        const page = await mountPage();
        const box = demo(page, 'brand-from');

        expect(box.attributes('style')).toContain('width: 700px');
        expect(box.find('[data-slot="frame-brand"]').classes()).toContain(
            '@max-[768px]/frame-split:not-only:hidden',
        );
    });

    it('gives a form taller than its frame a frame to scroll in', async () => {
        const page = await mountPage();
        const box = demo(page, 'overflow');

        expect(box.find('[data-slot="frame-form"]').exists()).toBe(true);
        expect(box.attributes('style')).toMatch(/height: \d+px/);
    });

    it('draws the inspector: the parts table wide and the chosen part in the panel it opens', async () => {
        const page = await mountPage();
        const box = demo(page, 'inspector');

        const main = box.find('[data-slot="frame-inspector-main"]');
        expect(main.find('table').exists()).toBe(true);
        // It starts closed, so a narrow page loads behind no sheet.
        expect(box.find('[data-slot="frame-inspector-panel"]').exists()).toBe(false);
        const toggle = main.findAll('button').find((button) => button.text() === 'Details')!;
        expect(toggle.attributes('aria-controls')).toBe('parts-inspector');
        expect(toggle.attributes('aria-expanded')).toBe('false');
        await toggle.trigger('click');
        const panel = box.find('[data-slot="frame-inspector-panel"]');
        expect(panel.attributes('id')).toBe('parts-inspector');
        expect(panel.element.tagName).toBe('ASIDE');
        expect(panel.find('h2').text()).toBe('Brake pad #00003');
        expect(panel.text()).toContain('part-00003');
        expect(box.find('[role="separator"]').exists()).toBe(true);

        expect(toggle.attributes('aria-expanded')).toBe('true');
        await toggle.trigger('click');
        expect(box.find('[data-slot="frame-inspector-panel"]').exists()).toBe(false);
        expect(toggle.attributes('aria-expanded')).toBe('false');
    });

    it('puts the narrow inspector in a box under its breakpoint, closed', async () => {
        const page = await mountPage();
        const box = demo(page, 'inspector-narrow');

        expect(box.classes()).toContain('w-[600px]');
        expect(box.find('[data-slot="frame-inspector-panel"]').exists()).toBe(false);
    });
});

import { mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { PRESENCES } from '@noix-dev/brix-core';
import Avatar from './Avatar.vue';
import {
    AVATAR_BADGE_DANGER,
    AVATAR_BADGE_HOLLOW,
    AVATAR_BADGE_SUCCESS,
    AVATAR_BADGE_WARNING,
    AVATAR_CUT_SM,
    AVATAR_CUT_XS,
} from './presenceClasses';

const mounted: VueWrapper[] = [];
afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

function draw(props: Record<string, unknown>, attrs: Record<string, unknown> = {}) {
    const wrapper = mount(Avatar, {
        props: { name: 'Nadia Kraus', ...props } as never,
        attrs,
        attachTo: document.body,
    });
    mounted.push(wrapper);
    return wrapper;
}
const root = (wrapper: VueWrapper) => wrapper.get('[data-slot="avatar"]');
const badge = (wrapper: VueWrapper) => wrapper.find('[data-slot="avatar-badge"]');
const glyph = (wrapper: VueWrapper) => wrapper.find('[data-slot="avatar-glyph"]');
const face = (wrapper: VueWrapper) => wrapper.get('[data-slot="avatar-face"]');

describe('Avatar', () => {
    it('is an image named by the person, with the initials hidden', () => {
        const wrapper = draw({});
        expect(root(wrapper).attributes('role')).toBe('img');
        expect(root(wrapper).attributes('aria-label')).toBe('Nadia Kraus');
        const initials = wrapper.get('[data-slot="avatar-initials"]');
        expect(initials.text()).toBe('NK');
        expect(initials.attributes('aria-hidden')).toBe('true');
    });

    it.each([
        ['available', 'Available', AVATAR_BADGE_SUCCESS, 'available'],
        ['busy', 'Busy', AVATAR_BADGE_DANGER, undefined],
        ['meeting', 'In a meeting', AVATAR_BADGE_DANGER, 'meeting'],
        ['away', 'Away', AVATAR_BADGE_WARNING, 'away'],
        ['do-not-disturb', 'Do not disturb', AVATAR_BADGE_DANGER, 'do-not-disturb'],
        ['unknown', 'Unknown', AVATAR_BADGE_HOLLOW, undefined],
    ])(
        'draws %s with its tone, its glyph and its word in the name',
        (presence, word, tone, mark) => {
            const wrapper = draw({ presence });
            expect(root(wrapper).attributes('aria-label')).toBe(`Nadia Kraus, ${word}`);
            expect(root(wrapper).attributes('data-presence')).toBe(presence);
            expect(badge(wrapper).classes()).toEqual(expect.arrayContaining(tone.split(' ')));
            expect(badge(wrapper).attributes('aria-hidden')).toBe('true');
            expect(glyph(wrapper).exists()).toBe(mark !== undefined);
            if (mark) expect(glyph(wrapper).attributes('data-glyph')).toBe(mark);
        },
    );

    // Stage 22, D-3 A: the busy badge's glyph is drawn in the solid destructive fill's own ink,
    // an optional role that reads as --background where a theme leaves it unbound.
    it('draws the busy badge in the solid destructive ink', () => {
        const classes = badge(draw({ presence: 'meeting' })).classes();
        expect(classes).toEqual(
            expect.arrayContaining(['bg-destructive', 'text-destructive-foreground']),
        );
        expect(classes).not.toContain('text-background');
    });

    it('cuts the face out round the badge, and only when there is one', () => {
        expect(face(draw({ presence: 'busy' })).classes()).toEqual(
            expect.arrayContaining(AVATAR_CUT_SM.split(' ')),
        );
        expect(face(draw({})).attributes('class')).not.toContain('mask');
    });

    it('draws hidden exactly as no presence: no badge, no word, no attribute', () => {
        const hidden = draw({ presence: 'hidden' });
        const none = draw({});
        expect(badge(hidden).exists()).toBe(false);
        expect(root(hidden).attributes('data-presence')).toBeUndefined();
        expect(root(hidden).html()).toBe(root(none).html());
    });

    it('draws a presence it does not know as unknown', () => {
        const wrapper = draw({ presence: 'lunch' });
        expect(root(wrapper).attributes('data-presence')).toBe('unknown');
        expect(root(wrapper).attributes('aria-label')).toBe('Nadia Kraus, Unknown');
    });

    it("takes the caller's state word", () => {
        const wrapper = draw({ presence: 'busy', state: '  On a call ' });
        expect(root(wrapper).attributes('aria-label')).toBe('Nadia Kraus, On a call');
    });

    it('is hidden from assistive technology when decorative', () => {
        const wrapper = draw({ presence: 'away', decorative: true });
        expect(root(wrapper).attributes('aria-hidden')).toBe('true');
        expect(root(wrapper).attributes('role')).toBeUndefined();
        expect(root(wrapper).attributes('aria-label')).toBeUndefined();
    });

    it('is hidden when it has nothing to say', () => {
        const wrapper = draw({ name: '  ' });
        expect(root(wrapper).attributes('aria-hidden')).toBe('true');
        expect(root(wrapper).attributes('role')).toBeUndefined();
    });

    it('draws no glyph at xs, where fill against hollow is the cue', () => {
        const wrapper = draw({ presence: 'available', size: 'xs' });
        expect(badge(wrapper).classes()).toContain('size-2');
        expect(glyph(wrapper).exists()).toBe(false);
        expect(face(wrapper).classes()).toEqual(expect.arrayContaining(AVATAR_CUT_XS.split(' ')));
    });

    it('takes the four sizes and falls back to sm', () => {
        expect(root(draw({ size: 'xs' })).classes()).toContain('size-[22px]');
        expect(root(draw({ size: 'sm' })).classes()).toContain('size-7');
        expect(root(draw({ size: 'md' })).classes()).toContain('size-[34px]');
        expect(root(draw({ size: 'lg' })).classes()).toContain('size-11');
        expect(root(draw({ size: 'huge' })).attributes('data-size')).toBe('sm');
    });

    it('lays the picture over the initials', () => {
        const wrapper = draw({ src: 'https://pictures.test/nadia.jpg' });
        const picture = wrapper.get('[data-slot="avatar-picture"]');
        expect(picture.attributes('alt')).toBe('');
        expect(wrapper.find('[data-slot="avatar-initials"]').exists()).toBe(true);
    });

    it('leaves the initials when the picture fails, and tries again with a new one', async () => {
        const wrapper = draw({ src: 'https://pictures.test/broken.jpg' });
        await wrapper.get('[data-slot="avatar-picture"]').trigger('error');
        expect(wrapper.find('[data-slot="avatar-picture"]').exists()).toBe(false);
        await wrapper.setProps({ src: 'https://pictures.test/nadia.jpg' } as never);
        expect(wrapper.find('[data-slot="avatar-picture"]').exists()).toBe(true);
    });

    it('draws no picture for an empty or null src', () => {
        expect(draw({ src: '' }).find('[data-slot="avatar-picture"]').exists()).toBe(false);
        expect(draw({ src: null }).find('[data-slot="avatar-picture"]').exists()).toBe(false);
    });

    it('takes initials, and draws long, one-word and non-Latin names', () => {
        expect(draw({ initials: 'NK!' }).get('[data-slot="avatar-initials"]').text()).toBe('NK!');
        expect(draw({ name: 'Finn' }).get('[data-slot="avatar-initials"]').text()).toBe('F');
        expect(draw({ name: 'Ωmega Ärzte' }).get('[data-slot="avatar-initials"]').text()).toBe(
            'ΩÄ',
        );
        const long = 'Maximiliane Theodora von Hohenberg-Ellwangen';
        expect(root(draw({ name: long })).attributes('aria-label')).toBe(long);
    });

    it('lets a consumer class win on the root and passes attributes on', () => {
        const wrapper = draw({}, { class: 'size-16', id: 'lead' });
        expect(root(wrapper).classes()).toContain('size-16');
        expect(root(wrapper).classes()).not.toContain('size-7');
        expect(root(wrapper).attributes('id')).toBe('lead');
    });

    it('covers every presence core names', () => {
        for (const presence of PRESENCES) {
            const wrapper = draw({ presence });
            expect(badge(wrapper).exists()).toBe(presence !== 'hidden');
        }
    });

    it('writes the badge cut with a right-to-left twin at the bottom start', () => {
        const rtl = face(draw({ presence: 'busy' }))
            .classes()
            .filter((name) => name.startsWith('rtl:[mask:'));
        expect(rtl).toEqual([
            'rtl:[mask:radial-gradient(circle_at_5px_calc(100%_-_5px),transparent_7px,black_7.5px)]',
        ]);
        expect(badge(draw({ presence: 'busy' })).classes()).toContain('end-0');
    });

    it('draws hidden exactly as no presence, compared by the whole markup', () => {
        for (const props of [
            {},
            { src: 'https://pictures.test/n.jpg' },
            { size: 'xs' },
            { state: 'X' },
        ]) {
            const hidden = draw({ ...props, presence: 'hidden' });
            const none = draw(props);
            expect(root(hidden).element.outerHTML).toBe(root(none).element.outerHTML);
        }
    });

    it('draws no animation', () => {
        expect(root(draw({ presence: 'busy' })).html()).not.toMatch(/animate-|transition/);
    });
});

describe('Avatar types', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it("takes no role, which it writes over a consumer's", () => {
        const written: Partial<InstanceType<typeof Avatar>['$props']>[] = [
            // @ts-expect-error — the root writes its own `role`, `img` when it is named and none when it is hidden
            { role: 'presentation' },
        ];
        expect(written).toHaveLength(1);
    });
});

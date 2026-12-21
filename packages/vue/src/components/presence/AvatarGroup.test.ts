import { mergeUiLabels } from '@noix-dev/brix-core';
import de from '@noix-dev/brix-core/catalogues/de.json';
import fr from '@noix-dev/brix-core/catalogues/fr.json';
import nl from '@noix-dev/brix-core/catalogues/nl.json';
import pl from '@noix-dev/brix-core/catalogues/pl.json';
import ro from '@noix-dev/brix-core/catalogues/ro.json';
import { mount } from '@vue/test-utils';
import type { VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { defineComponent, h } from 'vue';
import { provideUiLabels } from '../../labels';
import AvatarGroup from './AvatarGroup.vue';
import { AVATAR_GROUP_CUT_SM, AVATAR_GROUP_OVERLAP_SM } from './presenceClasses';

const CREW = [
    { name: 'Nadia Kraus' },
    { name: 'Finn Weber', src: 'https://pictures.test/finn.jpg' },
    { name: 'Lea Brandt' },
    { name: 'Ole Jansen' },
    { name: 'Mira Holm' },
    { name: 'Jonas Peters' },
];

const mounted: VueWrapper[] = [];
afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

function draw(props: Record<string, unknown>) {
    const wrapper = mount(AvatarGroup, { props: props as never, attachTo: document.body });
    mounted.push(wrapper);
    return wrapper;
}
const root = (wrapper: VueWrapper) => wrapper.get('[data-slot="avatar-group"]');
const faces = (wrapper: VueWrapper) => wrapper.findAll('[data-slot="avatar-group-face"]');
const more = (wrapper: VueWrapper) => wrapper.find('[data-slot="avatar-group-more"]');

describe('AvatarGroup', () => {
    it('draws three faces and a counter of the rest', () => {
        const wrapper = draw({ people: CREW });
        expect(faces(wrapper)).toHaveLength(4);
        expect(more(wrapper).text()).toBe('+3');
    });

    it('draws the last face instead of "+1"', () => {
        const wrapper = draw({ people: CREW.slice(0, 4) });
        expect(faces(wrapper)).toHaveLength(4);
        expect(more(wrapper).exists()).toBe(false);
    });

    it('takes max', () => {
        const wrapper = draw({ people: CREW, max: 2 });
        expect(more(wrapper).text()).toBe('+4');
    });

    it('overlaps each face after the first and cuts each but the last round the next', () => {
        const all = faces(draw({ people: CREW.slice(0, 3) }));
        expect(all[0]!.classes()).not.toContain(AVATAR_GROUP_OVERLAP_SM);
        expect(all[1]!.classes()).toContain(AVATAR_GROUP_OVERLAP_SM);
        const cut = AVATAR_GROUP_CUT_SM.split(' ');
        expect(all[0]!.get('[data-slot="avatar-face"]').classes()).toEqual(
            expect.arrayContaining(cut),
        );
        expect(all[2]!.get('[data-slot="avatar-face"]').attributes('class')).not.toContain('mask');
    });

    it('is an image named by everyone in it, the counted ones too', () => {
        const group = root(draw({ people: CREW }));
        expect(group.attributes('role')).toBe('img');
        expect(group.attributes('aria-label')).toBe(
            'Nadia Kraus, Finn Weber, Lea Brandt, Ole Jansen, Mira Holm, Jonas Peters',
        );
    });

    it('with summary prints and reads the sentence and hides the faces', () => {
        const wrapper = draw({ people: CREW, summary: true });
        expect(root(wrapper).attributes('role')).toBeUndefined();
        expect(wrapper.get('[data-slot="avatar-group-stack"]').attributes('aria-hidden')).toBe(
            'true',
        );
        expect(wrapper.get('[data-slot="avatar-group-summary"]').text()).toBe(
            'Nadia, Finn, Lea and 3 more',
        );
    });

    it('with summary and nobody counted prints the first names alone', () => {
        const wrapper = draw({ people: CREW.slice(0, 2), summary: true });
        expect(wrapper.get('[data-slot="avatar-group-summary"]').text()).toBe('Nadia, Finn');
    });

    it('draws one person as one face', () => {
        const wrapper = draw({ people: CREW.slice(0, 1) });
        expect(faces(wrapper)).toHaveLength(1);
        expect(root(wrapper).attributes('aria-label')).toBe('Nadia Kraus');
    });

    it('draws nobody as an empty root with no role', () => {
        const wrapper = draw({ people: [] });
        expect(root(wrapper).attributes('role')).toBeUndefined();
        expect(root(wrapper).element.children).toHaveLength(0);
    });

    it('draws a picture where a person has one, and initials for the rest', () => {
        const wrapper = draw({ people: CREW.slice(0, 2) });
        expect(wrapper.findAll('[data-slot="avatar-picture"]')).toHaveLength(1);
        expect(wrapper.findAll('[data-slot="avatar-initials"]').map((n) => n.text())).toEqual([
            'NK',
            'FW',
        ]);
    });

    it('cuts the last drawn face round the counter that follows it', () => {
        const all = faces(draw({ people: CREW }));
        const cut = AVATAR_GROUP_CUT_SM.split(' ');
        for (const face of all.slice(0, 3)) {
            expect(face.get('[data-slot="avatar-face"]').classes()).toEqual(
                expect.arrayContaining(cut),
            );
        }
        expect(all[3]!.find('[data-slot="avatar-face"]').exists()).toBe(false);
    });

    it('writes each cut with a right-to-left twin', () => {
        const cut = faces(draw({ people: CREW.slice(0, 2) }))[0]!.get('[data-slot="avatar-face"]');
        const rtl = cut.classes().filter((name) => name.startsWith('rtl:[mask:'));
        expect(rtl).toEqual([
            'rtl:[mask:radial-gradient(circle_at_-6.16px_50%,transparent_16px,black_16.5px)]',
        ]);
    });

    it('skips a person whose name is blank: no face, no count, no name', () => {
        const people = [{ name: ' ' }, { name: 'Finn Weber' }, { name: '' }, ...CREW.slice(2)];
        const wrapper = draw({ people });
        expect(faces(wrapper)).toHaveLength(4);
        expect(more(wrapper).text()).toBe('+2');
        expect(root(wrapper).attributes('aria-label')).toBe(
            'Finn Weber, Lea Brandt, Ole Jansen, Mira Holm, Jonas Peters',
        );
        const summary = draw({ people, summary: true });
        expect(summary.get('[data-slot="avatar-group-summary"]').text()).toBe(
            'Finn, Lea, Ole and 2 more',
        );
    });

    it.each([
        ['German', de, 'Nadia, Finn, Lea und weitere: 3'],
        ['Polish', pl, 'Nadia, Finn, Lea i pozostali: 3'],
        ['French', fr, 'Nadia, Finn, Lea et 3 de plus'],
        ['Dutch', nl, 'Nadia, Finn, Lea en nog 3'],
        ['Romanian', ro, 'Nadia, Finn, Lea și încă 3'],
    ])('prints the summary in %s, the names set apart', (_, catalogue, sentence) => {
        const Host = defineComponent({
            setup() {
                provideUiLabels(mergeUiLabels(catalogue));
                return () => h(AvatarGroup, { people: CREW, summary: true });
            },
        });
        const wrapper = mount(Host, { attachTo: document.body });
        mounted.push(wrapper);
        const summary = wrapper.get('[data-slot="avatar-group-summary"]');
        expect(summary.text()).toBe(sentence);
        expect(summary.get('span').text()).toBe('Nadia, Finn, Lea');
    });

    it('draws fifty people as three faces and a counter, named by all fifty', () => {
        const many = Array.from({ length: 50 }, (_, i) => ({ name: `Rider ${i + 1}` }));
        const wrapper = draw({ people: many });
        expect(faces(wrapper)).toHaveLength(4);
        expect(more(wrapper).text()).toBe('+47');
        expect(root(wrapper).attributes('aria-label')!.split(', ')).toHaveLength(50);
    });

    it('draws no badge', () => {
        expect(draw({ people: CREW }).find('[data-slot="avatar-badge"]').exists()).toBe(false);
    });
});

describe('AvatarGroup types', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it("takes no role, which it writes over a consumer's", () => {
        const written: Partial<InstanceType<typeof AvatarGroup>['$props']>[] = [
            // @ts-expect-error — the root writes its own `role`, `img` when it is named by its people and none otherwise
            { role: 'list' },
        ];
        expect(written).toHaveLength(1);
    });
});

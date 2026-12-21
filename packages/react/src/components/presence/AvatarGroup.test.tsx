import { mergeUiLabels } from '@noix-dev/brix-core';
import de from '@noix-dev/brix-core/catalogues/de.json';
import fr from '@noix-dev/brix-core/catalogues/fr.json';
import nl from '@noix-dev/brix-core/catalogues/nl.json';
import pl from '@noix-dev/brix-core/catalogues/pl.json';
import ro from '@noix-dev/brix-core/catalogues/ro.json';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { AvatarGroup, type AvatarGroupProps } from './AvatarGroup';
import { AVATAR_GROUP_CUT_SM, AVATAR_GROUP_OVERLAP_SM } from './presenceClasses';

const CREW = [
    { name: 'Nadia Kraus' },
    { name: 'Finn Weber', src: 'https://pictures.test/finn.jpg' },
    { name: 'Lea Brandt' },
    { name: 'Ole Jansen' },
    { name: 'Mira Holm' },
    { name: 'Jonas Peters' },
];

afterEach(cleanup);

function draw(props: AvatarGroupProps) {
    return render(<AvatarGroup {...props} />).container;
}
const root = (container: Element) =>
    container.querySelector<HTMLElement>('[data-slot="avatar-group"]')!;
const faces = (container: Element) => [
    ...container.querySelectorAll<HTMLElement>('[data-slot="avatar-group-face"]'),
];
const more = (container: Element) =>
    container.querySelector<HTMLElement>('[data-slot="avatar-group-more"]');
const faceOf = (face: Element) => face.querySelector<HTMLElement>('[data-slot="avatar-face"]');
const summary = (container: Element) =>
    container.querySelector<HTMLElement>('[data-slot="avatar-group-summary"]')!;

describe('AvatarGroup', () => {
    it('draws three faces and a counter of the rest', () => {
        const container = draw({ people: CREW });
        expect(faces(container)).toHaveLength(4);
        expect(more(container)!.textContent).toBe('+3');
    });

    it('draws the last face instead of "+1"', () => {
        const container = draw({ people: CREW.slice(0, 4) });
        expect(faces(container)).toHaveLength(4);
        expect(more(container)).toBeNull();
    });

    it('takes max', () => {
        expect(more(draw({ people: CREW, max: 2 }))!.textContent).toBe('+4');
    });

    it('overlaps each face after the first and cuts each but the last round the next', () => {
        const all = faces(draw({ people: CREW.slice(0, 3) }));
        expect(all[0]!.classList).not.toContain(AVATAR_GROUP_OVERLAP_SM);
        expect(all[1]!.classList).toContain(AVATAR_GROUP_OVERLAP_SM);
        for (const name of AVATAR_GROUP_CUT_SM.split(' ')) {
            expect(faceOf(all[0]!)!.classList).toContain(name);
        }
        expect(faceOf(all[2]!)!.className).not.toContain('mask');
    });

    it('is an image named by everyone in it, the counted ones too', () => {
        const group = root(draw({ people: CREW }));
        expect(group.getAttribute('role')).toBe('img');
        expect(group.getAttribute('aria-label')).toBe(
            'Nadia Kraus, Finn Weber, Lea Brandt, Ole Jansen, Mira Holm, Jonas Peters',
        );
    });

    it('with summary prints and reads the sentence and hides the faces', () => {
        const container = draw({ people: CREW, summary: true });
        expect(root(container).hasAttribute('role')).toBe(false);
        expect(
            container
                .querySelector('[data-slot="avatar-group-stack"]')!
                .getAttribute('aria-hidden'),
        ).toBe('true');
        expect(summary(container).textContent).toBe('Nadia, Finn, Lea and 3 more');
    });

    it('with summary and nobody counted prints the first names alone', () => {
        expect(summary(draw({ people: CREW.slice(0, 2), summary: true })).textContent).toBe(
            'Nadia, Finn',
        );
    });

    it('draws one person as one face', () => {
        const container = draw({ people: CREW.slice(0, 1) });
        expect(faces(container)).toHaveLength(1);
        expect(root(container).getAttribute('aria-label')).toBe('Nadia Kraus');
    });

    it('draws nobody as an empty root with no role', () => {
        const container = draw({ people: [] });
        expect(root(container).hasAttribute('role')).toBe(false);
        expect(root(container).children).toHaveLength(0);
    });

    it('draws a picture where a person has one, and initials for the rest', () => {
        const container = draw({ people: CREW.slice(0, 2) });
        expect(container.querySelectorAll('[data-slot="avatar-picture"]')).toHaveLength(1);
        expect(
            [...container.querySelectorAll('[data-slot="avatar-initials"]')].map(
                (node) => node.textContent,
            ),
        ).toEqual(['NK', 'FW']);
    });

    it('cuts the last drawn face round the counter that follows it', () => {
        const all = faces(draw({ people: CREW }));
        for (const face of all.slice(0, 3)) {
            for (const name of AVATAR_GROUP_CUT_SM.split(' ')) {
                expect(faceOf(face)!.classList).toContain(name);
            }
        }
        expect(faceOf(all[3]!)).toBeNull();
    });

    it('writes each cut with a right-to-left twin', () => {
        const cut = faceOf(faces(draw({ people: CREW.slice(0, 2) }))[0]!)!;
        const rtl = [...cut.classList].filter((name) => name.startsWith('rtl:[mask:'));
        expect(rtl).toEqual([
            'rtl:[mask:radial-gradient(circle_at_-6.16px_50%,transparent_16px,black_16.5px)]',
        ]);
    });

    it('skips a person whose name is blank: no face, no count, no name', () => {
        const people = [{ name: ' ' }, { name: 'Finn Weber' }, { name: '' }, ...CREW.slice(2)];
        const container = draw({ people });
        expect(faces(container)).toHaveLength(4);
        expect(more(container)!.textContent).toBe('+2');
        expect(root(container).getAttribute('aria-label')).toBe(
            'Finn Weber, Lea Brandt, Ole Jansen, Mira Holm, Jonas Peters',
        );
        expect(summary(draw({ people, summary: true })).textContent).toBe(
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
        const { container } = render(
            <UiLabelsProvider labels={mergeUiLabels(catalogue)}>
                <AvatarGroup people={CREW} summary />
            </UiLabelsProvider>,
        );
        expect(summary(container).textContent).toBe(sentence);
        expect(summary(container).querySelector('span')!.textContent).toBe('Nadia, Finn, Lea');
    });

    it('draws fifty people as three faces and a counter, named by all fifty', () => {
        const many = Array.from({ length: 50 }, (_, i) => ({ name: `Rider ${i + 1}` }));
        const container = draw({ people: many });
        expect(faces(container)).toHaveLength(4);
        expect(more(container)!.textContent).toBe('+47');
        expect(root(container).getAttribute('aria-label')!.split(', ')).toHaveLength(50);
    });

    it('draws no badge', () => {
        expect(draw({ people: CREW }).querySelector('[data-slot="avatar-badge"]')).toBeNull();
    });
});

describe('AvatarGroup types', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it("takes no role, which it writes over a consumer's", () => {
        const container = render(
            // @ts-expect-error — the root writes its own `role`, `img` when it is named by its people and none otherwise
            <AvatarGroup people={CREW} role="list" />,
        ).container;
        expect(root(container).getAttribute('role')).toBe('img');
    });
});

import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { PRESENCES } from '@noix-dev/brix-core';
import { Avatar, type AvatarProps } from './Avatar';
import {
    AVATAR_BADGE_DANGER,
    AVATAR_BADGE_HOLLOW,
    AVATAR_BADGE_SUCCESS,
    AVATAR_BADGE_WARNING,
    AVATAR_CUT_SM,
    AVATAR_CUT_XS,
} from './presenceClasses';

afterEach(cleanup);

function draw(props: Partial<AvatarProps> = {}) {
    return render(<Avatar name="Nadia Kraus" {...props} />).container;
}
const root = (container: Element) => container.querySelector<HTMLElement>('[data-slot="avatar"]')!;
const badge = (container: Element) =>
    container.querySelector<HTMLElement>('[data-slot="avatar-badge"]');
const glyph = (container: Element) =>
    container.querySelector<SVGElement>('[data-slot="avatar-glyph"]');
const face = (container: Element) =>
    container.querySelector<HTMLElement>('[data-slot="avatar-face"]')!;
const initials = (container: Element) =>
    container.querySelector<HTMLElement>('[data-slot="avatar-initials"]')!;
const picture = (container: Element) =>
    container.querySelector<HTMLImageElement>('[data-slot="avatar-picture"]');

describe('Avatar', () => {
    it('is an image named by the person, with the initials hidden', () => {
        const container = draw();
        expect(root(container).getAttribute('role')).toBe('img');
        expect(root(container).getAttribute('aria-label')).toBe('Nadia Kraus');
        expect(initials(container).textContent).toBe('NK');
        expect(initials(container).getAttribute('aria-hidden')).toBe('true');
    });

    it.each([
        ['available', 'Available', AVATAR_BADGE_SUCCESS, 'available'],
        ['busy', 'Busy', AVATAR_BADGE_DANGER, undefined],
        ['meeting', 'In a meeting', AVATAR_BADGE_DANGER, 'meeting'],
        ['away', 'Away', AVATAR_BADGE_WARNING, 'away'],
        ['do-not-disturb', 'Do not disturb', AVATAR_BADGE_DANGER, 'do-not-disturb'],
        ['unknown', 'Unknown', AVATAR_BADGE_HOLLOW, undefined],
    ] as const)(
        'draws %s with its tone, its glyph and its word in the name',
        (presence, word, tone, mark) => {
            const container = draw({ presence });
            expect(root(container).getAttribute('aria-label')).toBe(`Nadia Kraus, ${word}`);
            expect(root(container).dataset.presence).toBe(presence);
            for (const name of tone.split(' ')) expect(badge(container)!.classList).toContain(name);
            expect(badge(container)!.getAttribute('aria-hidden')).toBe('true');
            expect(glyph(container) !== null).toBe(mark !== undefined);
            if (mark) expect(glyph(container)!.dataset.glyph).toBe(mark);
        },
    );

    // Stage 22, D-3 A: the busy badge's glyph is drawn in the solid destructive fill's own ink,
    // an optional role that reads as --background where a theme leaves it unbound.
    it('draws the busy badge in the solid destructive ink', () => {
        const classes = badge(draw({ presence: 'meeting' }))!.classList;
        expect(classes).toContain('bg-destructive');
        expect(classes).toContain('text-destructive-foreground');
        expect(classes).not.toContain('text-background');
    });

    it('cuts the face out round the badge, and only when there is one', () => {
        for (const name of AVATAR_CUT_SM.split(' ')) {
            expect(face(draw({ presence: 'busy' })).classList).toContain(name);
        }
        expect(face(draw()).className).not.toContain('mask');
    });

    it('draws hidden exactly as no presence: no badge, no word, no attribute', () => {
        const hidden = draw({ presence: 'hidden' });
        const none = draw();
        expect(badge(hidden)).toBeNull();
        expect(root(hidden).hasAttribute('data-presence')).toBe(false);
        expect(root(hidden).innerHTML).toBe(root(none).innerHTML);
    });

    it('draws a presence it does not know as unknown', () => {
        const container = draw({ presence: 'lunch' as never });
        expect(root(container).dataset.presence).toBe('unknown');
        expect(root(container).getAttribute('aria-label')).toBe('Nadia Kraus, Unknown');
    });

    it("takes the caller's state word", () => {
        const container = draw({ presence: 'busy', state: '  On a call ' });
        expect(root(container).getAttribute('aria-label')).toBe('Nadia Kraus, On a call');
    });

    it('is hidden from assistive technology when decorative', () => {
        const container = draw({ presence: 'away', decorative: true });
        expect(root(container).getAttribute('aria-hidden')).toBe('true');
        expect(root(container).hasAttribute('role')).toBe(false);
        expect(root(container).hasAttribute('aria-label')).toBe(false);
    });

    it('is hidden when it has nothing to say', () => {
        const container = draw({ name: '  ' });
        expect(root(container).getAttribute('aria-hidden')).toBe('true');
        expect(root(container).hasAttribute('role')).toBe(false);
    });

    it('draws no glyph at xs, where fill against hollow is the cue', () => {
        const container = draw({ presence: 'available', size: 'xs' });
        expect(badge(container)!.classList).toContain('size-2');
        expect(glyph(container)).toBeNull();
        for (const name of AVATAR_CUT_XS.split(' '))
            expect(face(container).classList).toContain(name);
    });

    it('takes the four sizes and falls back to sm', () => {
        expect(root(draw({ size: 'xs' })).classList).toContain('size-[22px]');
        expect(root(draw({ size: 'sm' })).classList).toContain('size-7');
        expect(root(draw({ size: 'md' })).classList).toContain('size-[34px]');
        expect(root(draw({ size: 'lg' })).classList).toContain('size-11');
        expect(root(draw({ size: 'huge' as never })).dataset.size).toBe('sm');
    });

    it('lays the picture over the initials', () => {
        const container = draw({ src: 'https://pictures.test/nadia.jpg' });
        expect(picture(container)!.getAttribute('alt')).toBe('');
        expect(initials(container)).not.toBeNull();
    });

    it('leaves the initials when the picture fails, and tries again with a new one', () => {
        const drawn = render(<Avatar name="Nadia Kraus" src="https://pictures.test/broken.jpg" />);
        fireEvent.error(picture(drawn.container)!);
        expect(picture(drawn.container)).toBeNull();
        drawn.rerender(<Avatar name="Nadia Kraus" src="https://pictures.test/nadia.jpg" />);
        expect(picture(drawn.container)).not.toBeNull();
    });

    it('draws no picture for an empty or null src', () => {
        expect(picture(draw({ src: '' }))).toBeNull();
        expect(picture(draw({ src: null }))).toBeNull();
    });

    it('takes initials, and draws long, one-word and non-Latin names', () => {
        expect(initials(draw({ initials: 'NK!' })).textContent).toBe('NK!');
        expect(initials(draw({ name: 'Finn' })).textContent).toBe('F');
        expect(initials(draw({ name: 'Ωmega Ärzte' })).textContent).toBe('ΩÄ');
        const long = 'Maximiliane Theodora von Hohenberg-Ellwangen';
        expect(root(draw({ name: long })).getAttribute('aria-label')).toBe(long);
    });

    it('lets a consumer class win on the root and passes attributes on', () => {
        const container = draw({ className: 'size-16', id: 'lead' });
        expect(root(container).classList).toContain('size-16');
        expect(root(container).classList).not.toContain('size-7');
        expect(root(container).id).toBe('lead');
    });

    it('covers every presence core names', () => {
        for (const presence of PRESENCES) {
            expect(badge(draw({ presence })) !== null).toBe(presence !== 'hidden');
        }
    });

    it('writes the badge cut with a right-to-left twin at the bottom start', () => {
        const rtl = [...face(draw({ presence: 'busy' })).classList].filter((name) =>
            name.startsWith('rtl:[mask:'),
        );
        expect(rtl).toEqual([
            'rtl:[mask:radial-gradient(circle_at_5px_calc(100%_-_5px),transparent_7px,black_7.5px)]',
        ]);
        expect(badge(draw({ presence: 'busy' }))!.classList).toContain('end-0');
    });

    it('draws hidden exactly as no presence, compared by the whole markup', () => {
        const cases: Partial<AvatarProps>[] = [
            {},
            { src: 'https://pictures.test/n.jpg' },
            { size: 'xs' },
            { state: 'X' },
        ];
        for (const props of cases) {
            const hidden = draw({ ...props, presence: 'hidden' });
            const none = draw(props);
            expect(root(hidden).outerHTML).toBe(root(none).outerHTML);
        }
    });

    it('draws no animation', () => {
        expect(root(draw({ presence: 'busy' })).outerHTML).not.toMatch(/animate-|transition/);
    });
});

describe('Avatar types', () => {
    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it("takes no role, which it writes over a consumer's", () => {
        const container = render(
            // @ts-expect-error — the root writes its own `role`, `img` when it is named and none when it is hidden
            <Avatar name="Nadia Kraus" role="presentation" />,
        ).container;
        expect(root(container).getAttribute('role')).toBe('img');
    });
});

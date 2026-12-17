import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { AvatarFace } from './AvatarFace';
import { AVATAR_FACE } from './presenceClasses';

afterEach(cleanup);

const face = (container: Element) =>
    container.querySelector<HTMLElement>('[data-slot="avatar-face"]')!;

describe('AvatarFace', () => {
    it('draws the initials hidden and no picture without a src', () => {
        const { container } = render(<AvatarFace initials="NK" />);
        for (const name of AVATAR_FACE.split(' '))
            expect(face(container).classList).toContain(name);
        expect(
            container.querySelector('[data-slot="avatar-initials"]')!.getAttribute('aria-hidden'),
        ).toBe('true');
        expect(container.querySelector('[data-slot="avatar-picture"]')).toBeNull();
    });

    it('lays a picture with no text alternative over the initials, and drops it when it fails', () => {
        const { container } = render(
            <AvatarFace initials="NK" src="https://pictures.test/nadia.jpg" />,
        );
        const picture = container.querySelector('[data-slot="avatar-picture"]')!;
        expect(picture.getAttribute('alt')).toBe('');
        fireEvent.error(picture);
        expect(container.querySelector('[data-slot="avatar-picture"]')).toBeNull();
        expect(container.querySelector('[data-slot="avatar-initials"]')!.textContent).toBe('NK');
    });

    it('tries a source again when it is given again after another one', () => {
        const a = 'https://pictures.test/a.jpg';
        const b = 'https://pictures.test/b.jpg';
        const drawn = render(<AvatarFace initials="NK" src={a} />);
        const picture = () =>
            drawn.container.querySelector<HTMLImageElement>('[data-slot="avatar-picture"]');
        fireEvent.error(picture()!);
        expect(picture()).toBeNull();
        drawn.rerender(<AvatarFace initials="NK" src={b} />);
        expect(picture()!.getAttribute('src')).toBe(b);
        drawn.rerender(<AvatarFace initials="NK" src={a} />);
        expect(picture()!.getAttribute('src')).toBe(a);
    });

    it('lays a class over its own', () => {
        const { container } = render(<AvatarFace initials="NK" className="size-5" />);
        expect(face(container).classList).toContain('size-5');
        expect(face(container).classList).not.toContain('size-full');
    });
});

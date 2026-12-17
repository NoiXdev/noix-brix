import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import AvatarFace from './AvatarFace.vue';
import { AVATAR_FACE } from './presenceClasses';

describe('AvatarFace', () => {
    it('draws the initials hidden and no picture without a src', () => {
        const face = mount(AvatarFace, { props: { initials: 'NK' } });
        expect(face.classes()).toEqual(expect.arrayContaining(AVATAR_FACE.split(' ')));
        expect(face.get('[data-slot="avatar-initials"]').attributes('aria-hidden')).toBe('true');
        expect(face.find('[data-slot="avatar-picture"]').exists()).toBe(false);
    });

    it('lays a picture with no text alternative over the initials, and drops it when it fails', async () => {
        const face = mount(AvatarFace, {
            props: { initials: 'NK', src: 'https://pictures.test/nadia.jpg' },
        });
        const picture = face.get('[data-slot="avatar-picture"]');
        expect(picture.attributes('alt')).toBe('');
        await picture.trigger('error');
        expect(face.find('[data-slot="avatar-picture"]').exists()).toBe(false);
        expect(face.get('[data-slot="avatar-initials"]').text()).toBe('NK');
    });

    it('tries a source again when it is given again after another one', async () => {
        const a = 'https://pictures.test/a.jpg';
        const b = 'https://pictures.test/b.jpg';
        const face = mount(AvatarFace, { props: { initials: 'NK', src: a } });
        await face.get('[data-slot="avatar-picture"]').trigger('error');
        expect(face.find('[data-slot="avatar-picture"]').exists()).toBe(false);
        await face.setProps({ src: b });
        expect(face.get('[data-slot="avatar-picture"]').attributes('src')).toBe(b);
        await face.setProps({ src: a });
        expect(face.get('[data-slot="avatar-picture"]').attributes('src')).toBe(a);
    });

    it('lays a class over its own', () => {
        const face = mount(AvatarFace, { props: { initials: 'NK', class: 'size-5' } });
        expect(face.classes()).toContain('size-5');
        expect(face.classes()).not.toContain('size-full');
    });
});

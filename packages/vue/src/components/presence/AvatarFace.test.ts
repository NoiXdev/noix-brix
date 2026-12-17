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

    it('lays a class over its own', () => {
        const face = mount(AvatarFace, { props: { initials: 'NK', class: 'size-5' } });
        expect(face.classes()).toContain('size-5');
        expect(face.classes()).not.toContain('size-full');
    });
});

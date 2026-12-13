import { flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';
import { AutoFillDialog } from '../autofill';
import { ConfirmDialog } from '../confirm-dialog';
import { ImageCropDialog } from '../image-crop-dialog';
import Dialog from './Dialog.vue';

// The crop dialog draws no cropper while it is shut, but its module imports the library.
vi.mock('cropperjs', () => ({ default: vi.fn() }));

/**
 * The plain dialog's discard question is not a composing family's: the React families leave
 * `confirmDiscard` and `onDiscard` out of their props, and here neither may fall through to the
 * inner `Dialog`, while every other attribute still does.
 */
const families: [string, Component, Record<string, unknown>][] = [
    ['ConfirmDialog', ConfirmDialog, { title: 'Delete the repair job?' }],
    ['AutoFillDialog', AutoFillDialog, { title: 'Take parts over', entries: [] }],
    ['ImageCropDialog', ImageCropDialog, { src: 'blob:wheel-photo' }],
];

describe('a family that composes Dialog', () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });

    it.each(families)('%s keeps confirm-discard off its inner Dialog', async (_, family, props) => {
        const wrapper = mount(family, {
            props: { open: false, ...props },
            attrs: {
                'confirm-discard': true,
                onDiscard: () => undefined,
                'data-testid': 'composite',
            },
            attachTo: document.body,
        });
        await flushPromises();

        const inner = wrapper.findComponent(Dialog);
        expect(inner.props('confirmDiscard')).toBeFalsy();
        expect(inner.exists()).toBe(true);
        expect(inner.vm.$attrs).not.toHaveProperty('onDiscard');
        expect(inner.vm.$attrs['data-testid']).toBe('composite');
        wrapper.unmount();
    });
});

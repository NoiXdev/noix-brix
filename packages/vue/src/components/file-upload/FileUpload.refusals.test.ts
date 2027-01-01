import { mount, type VueWrapper } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import FileUpload from './FileUpload.vue';

function fileOfSize(bytes: number, name: string): File {
    const file = new File(['x'], name);
    Object.defineProperty(file, 'size', { value: bytes });
    return file;
}
const stored = (name: string, url?: string) => ({ name, size: 10, url });
const zone = (wrapper: VueWrapper) => wrapper.get('[role="button"]');
const drop = (wrapper: VueWrapper, files: File[]) =>
    zone(wrapper).trigger('drop', { dataTransfer: { files } });
const lines = (wrapper: VueWrapper) => wrapper.findAll('[data-testid="file-upload-too-large"]');
const described = (wrapper: VueWrapper) =>
    (zone(wrapper).attributes('aria-describedby') ?? '').split(' ').filter(Boolean);

const show = (props: Record<string, unknown>, attrs: Record<string, unknown> = {}) =>
    mount(FileUpload, {
        props: { multiple: true, files: [stored('a.pdf'), stored('b.pdf')], ...props },
        attrs,
    });

describe('FileUpload standing refusals', () => {
    it.each([
        ['number', { maxFiles: 2 }],
        ['total', { maxTotalBytes: 25 }],
    ])('clears a refusal about the %s once a stored file leaves', async (_what, limits) => {
        const wrapper = show(limits);
        await drop(wrapper, [fileOfSize(10, 'c.pdf')]);
        expect(lines(wrapper)).toHaveLength(1);
        expect(zone(wrapper).attributes('aria-invalid')).toBe('true');

        await wrapper.setProps({ files: [stored('b.pdf')] });
        expect(lines(wrapper)).toHaveLength(0);
        expect(zone(wrapper).attributes('aria-invalid')).toBeUndefined();
        expect(zone(wrapper).attributes('aria-describedby')).toBeUndefined();
    });

    it('keeps a refusal about a file itself, in the same element', async () => {
        const wrapper = show({ maxFiles: 2, maxBytes: 20, accept: '.pdf' });
        await drop(wrapper, [
            fileOfSize(10, 'c.pdf'),
            fileOfSize(30, 'big.pdf'),
            fileOfSize(10, 'notes.txt'),
        ]);
        expect(lines(wrapper)).toHaveLength(3);
        const kept = lines(wrapper)
            .slice(1)
            .map((line) => line.element);

        await wrapper.setProps({ files: [stored('b.pdf')] });
        // The same nodes: an alert drawn again would be announced again.
        expect(lines(wrapper).map((line) => line.element)).toEqual(kept);
        expect(lines(wrapper)[0]!.text()).toContain('big.pdf');
        expect(lines(wrapper)[1]!.text()).toContain('notes.txt');
        expect(zone(wrapper).attributes('aria-invalid')).toBe('true');
        expect(described(wrapper)).toEqual(kept.map((line) => line.id));
    });

    it('keeps the refusal while a record only changes or a file arrives', async () => {
        const wrapper = show({ maxFiles: 2 });
        await drop(wrapper, [fileOfSize(10, 'c.pdf')]);
        await wrapper.setProps({ files: [stored('a.pdf', '/files/1'), stored('b.pdf')] });
        expect(lines(wrapper)).toHaveLength(1);
        await wrapper.setProps({ files: [stored('a.pdf'), stored('b.pdf'), stored('d.pdf')] });
        expect(lines(wrapper)).toHaveLength(1);
    });

    it('leaves a mark of the host in place', async () => {
        const wrapper = show({ maxFiles: 2 }, { 'aria-invalid': 'true' });
        await drop(wrapper, [fileOfSize(10, 'c.pdf')]);
        await wrapper.setProps({ files: [] });
        expect(lines(wrapper)).toHaveLength(0);
        expect(zone(wrapper).attributes('aria-invalid')).toBe('true');
    });

    it('names each refusal in the description, after the ids already there', async () => {
        const wrapper = show({ maxFiles: 2, required: true }, { 'aria-describedby': 'hint' });
        const before = described(wrapper);
        expect(before).toHaveLength(2);
        expect(before[0]).toBe('hint');
        await drop(wrapper, [fileOfSize(10, 'c.pdf'), fileOfSize(10, 'd.pdf')]);
        const ids = lines(wrapper).map((line) => line.attributes('id'));
        expect(new Set(ids).size).toBe(2);
        expect(described(wrapper)).toEqual([...before, ...ids]);
    });
});

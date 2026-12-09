import { afterEach, describe, expect, it, vi } from 'vitest';
import { copyShortcutKeys, selectElementText, writeToClipboard } from './clipboard';

afterEach(() => {
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
});

describe('writeToClipboard', () => {
    it('writes through the Clipboard API', async () => {
        const writeText = vi.fn().mockResolvedValue(undefined);
        vi.stubGlobal('navigator', { clipboard: { writeText } });
        await expect(writeToClipboard('job 1042')).resolves.toBe(true);
        expect(writeText).toHaveBeenCalledWith('job 1042');
    });

    it('answers false without the API', async () => {
        vi.stubGlobal('navigator', {});
        await expect(writeToClipboard('x')).resolves.toBe(false);
        vi.stubGlobal('navigator', undefined);
        await expect(writeToClipboard('x')).resolves.toBe(false);
    });

    it('answers false when the write is refused', async () => {
        vi.stubGlobal('navigator', {
            clipboard: { writeText: vi.fn().mockRejectedValue(new Error('denied')) },
        });
        await expect(writeToClipboard('x')).resolves.toBe(false);
        vi.stubGlobal('navigator', {
            clipboard: {
                writeText: () => {
                    throw new Error('sync');
                },
            },
        });
        await expect(writeToClipboard('x')).resolves.toBe(false);
    });
});

describe('copyShortcutKeys', () => {
    it('names the Apple shortcut', () => {
        expect(copyShortcutKeys('MacIntel')).toEqual(['⌘', 'C']);
        expect(copyShortcutKeys('iPhone')).toEqual(['⌘', 'C']);
        vi.stubGlobal('navigator', { platform: 'MacIntel' });
        expect(copyShortcutKeys()).toEqual(['⌘', 'C']);
        vi.stubGlobal('navigator', { userAgentData: { platform: 'macOS' }, platform: 'Win32' });
        expect(copyShortcutKeys()).toEqual(['⌘', 'C']);
    });

    it('names the other shortcut', () => {
        expect(copyShortcutKeys('Win32')).toEqual(['Ctrl', 'C']);
        vi.stubGlobal('navigator', { platform: 'Linux x86_64' });
        expect(copyShortcutKeys()).toEqual(['Ctrl', 'C']);
        vi.stubGlobal('navigator', undefined);
        expect(copyShortcutKeys()).toEqual(['Ctrl', 'C']);
    });
});

describe('selectElementText', () => {
    it("selects an element's text", () => {
        document.body.innerHTML =
            '<p><code id="v">https://workshop.example.test/jobs/1042</code></p>';
        selectElementText(document.getElementById('v')!);
        expect(window.getSelection()?.toString()).toBe('https://workshop.example.test/jobs/1042');
    });
});

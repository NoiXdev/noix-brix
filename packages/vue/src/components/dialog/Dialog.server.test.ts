// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import Dialog from './Dialog.vue';

// A server render runs `setup` and never mounts or unmounts, so whatever `setup` arms outlives
// the render. The name check is armed once the dialog has mounted, and never on a server.

afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.restoreAllMocks();
});

describe('Dialog on a server', () => {
    it('leaves no timer armed after rendering an open dialog, named or not', async () => {
        expect(typeof document).toBe('undefined');
        vi.useFakeTimers();
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        await renderToString(
            createSSRApp(() => [
                h(Dialog, { open: true, title: 'Repair job 1042' }, () => 'New rear tyre.'),
                h(Dialog, { open: true }, () => 'A dialog with no name.'),
            ]),
        );
        expect(vi.getTimerCount()).toBe(0);
        vi.runAllTimers();
        expect(warn).not.toHaveBeenCalled();
    });
});

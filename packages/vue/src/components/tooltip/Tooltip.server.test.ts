// @vitest-environment node
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import Button from '../button/Button.vue';
import Tooltip from './Tooltip.vue';
import { skipWindow } from './skipWindow';

// The skip window is module state, so on a server it would be shared by every request the
// process serves, and its timer would outlive the render. A tooltip rendered open and disabled
// is closed by the client as it mounts; the server only draws it shut.

afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.restoreAllMocks();
});

describe('Tooltip on a server', () => {
    it('draws an open, disabled tooltip shut and closes nothing', async () => {
        expect(typeof document).toBe('undefined');
        vi.useFakeTimers();
        const reported = vi.fn();
        const html = await renderToString(
            createSSRApp(() =>
                h(
                    Tooltip,
                    { open: true, disabled: true, 'onUpdate:open': reported },
                    {
                        trigger: () => h(Button, null, () => 'Delete'),
                        content: () => 'Removes repair job 1042 from the bench',
                    },
                ),
            ),
        );
        expect(html).toContain('Delete');
        expect(html).not.toContain('Removes repair job 1042');
        expect(vi.getTimerCount()).toBe(0);
        expect(skipWindow.skipping.value).toBe(false);
        expect(reported).not.toHaveBeenCalled();
    });
});

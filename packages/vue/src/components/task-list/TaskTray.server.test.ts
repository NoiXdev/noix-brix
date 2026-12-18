// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import TaskTray from './TaskTray.vue';
import type { TaskItem } from './tasks';

// The tray is in the barrel, so the barrel's server promise covers it: it renders with no DOM
// at all, reads no `document` and arms no timer while rendering.
const failed: TaskItem = {
    id: 'invoices',
    name: 'Exporting the March invoices',
    state: 'failed',
};
const running: TaskItem = { id: 'photos', name: 'Uploading photos for job 1042', state: 'running' };

const render = (props: Record<string, unknown>) =>
    renderToString(createSSRApp({ render: () => h(TaskTray, props as never) }));

describe('TaskTray on a server', () => {
    it('renders the trigger with a failure, and a persistent empty one, with no DOM', async () => {
        expect(typeof document).toBe('undefined');
        const timer = vi.spyOn(globalThis, 'setTimeout');
        const html = await render({ items: [running, failed], clearDoneAfter: 5000 });
        expect(html).toContain('data-slot="task-tray-trigger"');
        expect(html).toContain('data-slot="task-tray-failed"');
        expect(await render({ items: [], persistent: true })).toContain('Nothing running.');
        expect(timer).not.toHaveBeenCalled();
        timer.mockRestore();
    });
});

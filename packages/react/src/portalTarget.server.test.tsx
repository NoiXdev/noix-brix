// @vitest-environment node
import { toast } from '@noix-dev/brix-core';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BlockingScreen, PortalTargetProvider, ToastHost } from './index';

// A server render has no element to aim at and looks no selector up: the provider renders without
// touching `document`, an overlay aimed at a selector is drawn once the page is in a browser, and
// an overlay drawn in place is in the page's own markup.

afterEach(() => {
    toast.clear();
    vi.restoreAllMocks();
});

describe('the portal target on the server', () => {
    it('renders the provider and what it holds without a document', () => {
        expect(typeof document).toBe('undefined');
        const html = renderToString(
            <PortalTargetProvider target="#frame">
                <main>Workshop</main>
            </PortalTargetProvider>,
        );
        expect(html).toBe('<main>Workshop</main>');
    });

    it('draws nothing for a selector until the page is in a browser', () => {
        const html = renderToString(
            <PortalTargetProvider target="#frame">
                <BlockingScreen title="Back shortly" mode="overlay" />
            </PortalTargetProvider>,
        );
        expect(html).not.toContain('blocking-screen');
    });

    it('draws an overlay in place in the page’s own markup', () => {
        const html = renderToString(
            <PortalTargetProvider target={null}>
                <main>
                    <BlockingScreen title="Back shortly" mode="overlay" />
                </main>
            </PortalTargetProvider>,
        );
        expect(html).toContain('data-slot="blocking-screen"');
    });

    it('draws no toast stack in place for a toast raised on the server', () => {
        // A toast raised on a server queues nothing (the queue would be every request's).
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        toast.success('Job saved');
        const html = renderToString(
            <PortalTargetProvider target={null}>
                <main>
                    <ToastHost />
                </main>
            </PortalTargetProvider>,
        );
        expect(html).toBe('<main></main>');
    });
});

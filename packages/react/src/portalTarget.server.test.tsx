// @vitest-environment node
import { toast } from '@noix-dev/brix-core';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it } from 'vitest';
import { PortalTargetProvider, ToastHost } from './index';

// A server render has no element to aim at and looks no selector up: the provider renders without
// touching `document`, an overlay aimed at a selector is drawn once the page is in a browser, and
// an overlay drawn in place is in the page's own markup.

afterEach(() => toast.clear());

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
        toast.success('Job saved');
        const html = renderToString(
            <PortalTargetProvider target="#frame">
                <ToastHost />
            </PortalTargetProvider>,
        );
        expect(html).not.toContain('toast-host');
    });

    it('draws an overlay in place in the page’s own markup', () => {
        toast.success('Job saved');
        const html = renderToString(
            <PortalTargetProvider target={null}>
                <main>
                    <ToastHost />
                </main>
            </PortalTargetProvider>,
        );
        expect(html).toContain('data-testid="toast-host"');
    });
});

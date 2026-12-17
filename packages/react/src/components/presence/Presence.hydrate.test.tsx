import { act } from '@testing-library/react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { Avatar } from './Avatar';
import { AvatarGroup } from './AvatarGroup';
import { PresenceChip } from './PresenceChip';

installDomShims();
afterEach(() => {
    vi.restoreAllMocks();
    document.body.innerHTML = '';
});

/**
 * A picture, a titled chip and a summary, rendered to a string and hydrated from it in jsdom: the
 * parts the usage example does not draw. The React package promises no server rendering; this case
 * mirrors the Vue family's and fails on any recoverable error or console error, a hydration
 * mismatch among them.
 */
function Probe() {
    return (
        <div>
            <Avatar name="Nadia Kraus" presence="away" src="https://pictures.test/n.jpg" />
            <PresenceChip
                presence="busy"
                name="Finn Weber"
                src="https://pictures.test/f.jpg"
                until="14:30"
                manual
                title="Set at 09:12"
            />
            <AvatarGroup
                people={[
                    { name: 'Nadia Kraus', src: 'https://pictures.test/n.jpg' },
                    { name: 'Finn Weber' },
                ]}
                summary
            />
        </div>
    );
}

/** Makes a server-rendered image read as one that failed before the page was hydrated. */
function markFailed(image: Element) {
    Object.defineProperty(image, 'complete', { value: true });
    Object.defineProperty(image, 'naturalWidth', { value: 0 });
    Object.defineProperty(image, 'currentSrc', { value: image.getAttribute('src') });
}

describe('presence under a server', () => {
    it('hydrates a picture and a titled chip without a warning', async () => {
        const html = renderToString(<Probe />);
        expect(html).toContain('data-slot="avatar-picture"');
        expect(html).toContain('tabindex="0"');
        const error = vi.spyOn(console, 'error');
        const recoverable = vi.fn();
        const host = document.createElement('div');
        host.innerHTML = html;
        document.body.append(host);
        const root = await act(async () =>
            hydrateRoot(host, <Probe />, { onRecoverableError: recoverable }),
        );
        expect(recoverable).not.toHaveBeenCalled();
        expect(error).not.toHaveBeenCalled();
        expect(host.querySelectorAll('[data-slot="avatar-picture"]')).toHaveLength(3);
        act(() => root.unmount());
    });

    it('drops a picture that failed before hydration, and leaves the initials', async () => {
        const face = <Avatar name="Nadia Kraus" src="https://pictures.test/broken.jpg" />;
        const html = renderToString(face);
        const error = vi.spyOn(console, 'error');
        const recoverable = vi.fn();
        const host = document.createElement('div');
        host.innerHTML = html;
        document.body.append(host);
        markFailed(host.querySelector('[data-slot="avatar-picture"]')!);
        const root = await act(async () =>
            hydrateRoot(host, face, { onRecoverableError: recoverable }),
        );
        expect(host.querySelector('[data-slot="avatar-picture"]')).toBeNull();
        expect(host.querySelector('[data-slot="avatar-initials"]')!.textContent).toBe('NK');
        expect(recoverable).not.toHaveBeenCalled();
        expect(error).not.toHaveBeenCalled();
        act(() => root.unmount());
    });
});

// @vitest-environment node
import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { useBreakpoint } from './useBreakpoint';

// A server render has no `window` and no `document`: the hook must neither touch them nor throw,
// and must answer what it was told to.
function Probe({ initial }: { initial?: boolean }) {
    const wide = useBreakpoint('md', initial === undefined ? undefined : { initial });
    return <span>{String(wide)}</span>;
}

describe('useBreakpoint on the server', () => {
    it('answers false without initial', () => {
        expect(typeof window).toBe('undefined');
        expect(renderToString(<Probe />)).toBe('<span>false</span>');
    });

    it('uses initial as the server value', () => {
        expect(renderToString(<Probe initial />)).toBe('<span>true</span>');
    });
});

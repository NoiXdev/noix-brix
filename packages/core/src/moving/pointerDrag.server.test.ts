// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { createPointerDrag } from './pointerDrag';

// A family creates its engine in setup, which a server render runs. Importing the module,
// creating an engine and tearing it down must all work with no `window` and no `document`.
describe('the pointer drag engine on the server', () => {
    it('is created, read, cancelled and destroyed without a document', () => {
        expect(typeof document).toBe('undefined');
        const drag = createPointerDrag({ containers: () => [] });
        expect(drag.state.phase).toBe('idle');
        const stop = drag.subscribe(() => undefined);
        expect(() => {
            drag.remeasure();
            drag.cancel();
            stop();
            drag.destroy();
        }).not.toThrow();
    });
});

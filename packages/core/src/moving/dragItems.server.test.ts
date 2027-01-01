// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { matchesAccept } from './dragItems';

// A family imports the module in setup, which a server render runs. Importing it must write
// nothing to the global object and register no listener; the record and the claim map are made
// by the first write and the first claim, inside event handlers.
describe('the drag payload on the server', () => {
    it('is imported without a document and writes nothing to the global object', () => {
        expect(typeof document).toBe('undefined');
        const global = globalThis as unknown as Record<symbol, unknown>;
        expect(global[Symbol.for('noix.brix.drag-items')]).toBeUndefined();
        expect(global[Symbol.for('noix.brix.drag-claims')]).toBeUndefined();
    });

    it('checks accept without a document', () => {
        expect(matchesAccept({ name: 'invoice.pdf', type: 'application/pdf' }, '.pdf')).toBe(true);
        expect(matchesAccept({ name: 'notes.txt', type: 'text/plain' }, 'image/*')).toBe(false);
    });
});

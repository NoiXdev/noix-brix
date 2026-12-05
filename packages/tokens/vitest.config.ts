import { defineConfig } from 'vitest/config';

// The tests here read CSS and JSON as text and never touch a DOM, so the node
// environment is the whole requirement.
export default defineConfig({
    test: { environment: 'node', globals: false, include: ['tests/**/*.test.ts'] },
});

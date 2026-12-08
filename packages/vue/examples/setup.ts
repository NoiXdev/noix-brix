/**
 * What jsdom lacks and an example needs. Each stand-in names the family that needs it. It never
 * stubs a module of brix or of a peer library, and it never changes an example.
 *
 * Returns the undo, which the suite runs after each mount.
 */
export function installStandIns(): () => void {
    return () => {};
}

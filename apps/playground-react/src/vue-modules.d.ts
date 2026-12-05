// The shared fixtures import their types from the Vue package, whose barrel names `.vue` files.
// Only types are read from it here, so a `.vue` module is declared opaque rather than resolved.
declare module '*.vue' {
    const component: unknown;
    export default component;
}

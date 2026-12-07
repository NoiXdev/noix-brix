/// <reference types="vite/client" />

interface ImportMetaEnv {
    /** Where the other playground is served, when it is not on the same host's dev port. */
    readonly VITE_PEER_URL?: string;
    readonly VITE_VUE_URL?: string;
    readonly VITE_REACT_URL?: string;
    /** Where the component reference is served, when it is not the published site. */
    readonly VITE_DOCS_URL?: string;
}

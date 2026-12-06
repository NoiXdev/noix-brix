/// <reference types="vite/client" />

interface ImportMetaEnv {
    /** Where the Vue playground is served, when it is not on the same host's dev port. */
    readonly VITE_PEER_URL?: string;
}

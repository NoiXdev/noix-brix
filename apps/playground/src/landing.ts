import { initAppearance } from '@noix-dev/brix-core';
import { createApp } from 'vue';
import LandingPage from './LandingPage.vue';
import './styles.css';
import { fallbackTheme, themes } from './themes';

// The same call as `main.ts`, for the same reason: the first paint already carries what the
// visitor last chose, and a stored theme name that is not in the list falls back instead of
// unbinding every role. The two pages share the `brix` prefix, so a pick made here is the one
// the playground opens with.
initAppearance('brix', fallbackTheme, themes);

createApp(LandingPage).mount('#app');

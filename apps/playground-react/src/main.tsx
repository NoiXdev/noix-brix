import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { initAppearance } from '@noix-dev/brix-core/appearance';
import { fallbackTheme, themes } from '../../playground/src/themes';
import { App } from './App';
import { STORAGE_PREFIX, initAccent } from './lib/appearance';
import './styles.css';

/**
 * Before the first render, so the first paint already carries the theme, the colour mode, the
 * two density axes and the accent set the visitor last chose. The prefix is the one the switch
 * strip writes under, and the theme list is the one it offers — the Vue playground's own list,
 * so a remembered name no stylesheet here binds falls back to `graphite` instead of unbinding
 * every role at once.
 */
initAppearance(STORAGE_PREFIX, fallbackTheme, themes);
initAccent();

const mount = document.getElementById('app');
if (!mount) throw new Error('index.html has no #app element to render into.');

createRoot(mount).render(
    <StrictMode>
        <App />
    </StrictMode>,
);

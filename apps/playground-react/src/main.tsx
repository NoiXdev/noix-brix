import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { applyContentWidth, initAppearance } from '@noix-dev/brix-core/appearance';
import { applyControlSizeQuery } from '../../playground/src/lib/controlSizeQuery';
import { fallbackTheme, themes } from '../../playground/src/themes';
import { App } from './App';
import './styles.css';

/**
 * Before the first render, so the first paint already carries the theme, the colour mode, the
 * two density axes and the content width the visitor last chose. `'brix'` is the storage prefix the appearance picker
 * in the header is given as well — the two have to agree or a pick would be written where
 * nothing reads it. The theme list is the one the picker offers — the Vue playground's own list,
 * so a remembered name no stylesheet here binds falls back to `graphite` instead of unbinding
 * every role at once.
 */
initAppearance('brix', fallbackTheme, themes, { contentWidth: true });
// `?touch` / `?touch=off`: the touch size, which the picker does not offer (ADR 0027).
applyControlSizeQuery(window.location.search, 'brix');

/**
 * `?width=boxed` or `?width=full` sets the reader's content width for this tab and remembers it,
 * so a frame page can be opened in either without the switch on the page. Anything else is
 * ignored. `contentWidth: true` above is what reads it back on the next load.
 */
const widthQuery = new URLSearchParams(window.location.search).get('width');
if (widthQuery === 'boxed' || widthQuery === 'full')
    applyContentWidth(widthQuery, 'brix.contentWidth');

const mount = document.getElementById('app');
if (!mount) throw new Error('index.html has no #app element to render into.');

createRoot(mount).render(
    <StrictMode>
        <App />
    </StrictMode>,
);

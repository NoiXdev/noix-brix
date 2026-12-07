import { holdFocusReturn } from '@noix-dev/brix-core';
import { injectDropdownMenuRootContext } from 'reka-ui';

/**
 * What a row does as it is chosen, beside its own `select`: it holds the menu's trigger as the
 * place the focus goes back to (`@noix-dev/brix-core`'s `focusReturn`). Choosing a row closes the
 * menu and takes the row out of the document, so a dialog the row's action opens has recorded an
 * element that will be gone when it closes; the dialog takes the held trigger as it opens and
 * falls back to it. The trigger is the root's, also for a row in a submenu, whose own trigger
 * goes with the submenu. Called in a row's setup, because it reads the root's context.
 */
export function useHoldMenuTrigger(): () => void {
    const root = injectDropdownMenuRootContext(null);
    return () => holdFocusReturn(root?.triggerElement.value);
}

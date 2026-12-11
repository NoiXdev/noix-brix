import { computed, onMounted, shallowRef, type ComputedRef } from 'vue';
import { useUiLanguage } from '../language';

/**
 * The page's language for a family given no `locale` of its own: the provided language
 * (`createUiLanguage`, `provideUiLanguage`), else the document's `lang`, read once the calling
 * component has mounted, else `''`. Each family turns `''` into its own default, as it did for
 * an empty `lang` before.
 *
 * The document is read in `onMounted` and never in `setup`, so that a server render, where there
 * is no document, and the client's first render, which hydrates that markup, write the same
 * words; the document's language follows in the update after mount. A client-only application
 * with `<html lang="fr">` therefore still ends in French, one update after its first render.
 * Called in `setup`.
 */
export function usePageLanguage(): ComputedRef<string> {
    const provided = useUiLanguage();
    const documentLanguage = shallowRef('');
    onMounted(() => {
        documentLanguage.value = document.documentElement.lang;
    });

    return computed(() => provided.value || documentLanguage.value);
}

/**
 * A family's language where its default is the runtime's own (the cron field, the relative time,
 * the timeline): `own` when given, else the page's language, else the runtime's default, written
 * out. Written out because the core functions these families call read the document's `lang`
 * themselves when they are handed no language, which would read it on the first render; a tag
 * keeps them from it, and the runtime's tag words exactly what no tag does. Called in `setup`.
 */
export function useLanguageOrRuntime(own: () => string | undefined): ComputedRef<string> {
    const page = usePageLanguage();

    return computed(
        () => own() || page.value || new Intl.DateTimeFormat().resolvedOptions().locale,
    );
}

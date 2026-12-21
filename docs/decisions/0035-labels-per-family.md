# 0035 — Each family reads its own labels, and a provider carries only the overrides

Amends [0008](0008-symbol-for-label-key.md) (the label key's name) and
[0020](0020-core-has-no-framework.md) (what the label contract in core is made of, and what the
providers deliver).

## Context

Every component read its words from one table. `DEFAULT_UI_LABELS` held all 656 keys of
`UiLabels` in one object, both providers merged an application's wording over that whole table,
and a component read its keys from the merged result. Any contact with the labels — a provider,
`useUiLabels()`, or one component that draws a word of its own — therefore put the whole English
table into the application's entry chunk, and a translation catalogue such as `de.json` added
the same amount again. Issue 84 reports about 31 kB gzipped for a consumer's application that
draws four families.

The cost was measured on 2026-12-14 in two applications built from the tarballs, one Vue and one
React, each with a label provider and the toast host, gzipped entry chunk:

| the application                                   | Vue      | React    |
| ------------------------------------------------- | -------- | -------- |
| the toast reads the whole table (`useUiLabels()`) | 50.85 kB | 92.79 kB |
| the toast reads its family's labels               | 42.78 kB | 84.95 kB |
| the same, with the German toast slice provided    | 42.88 kB | 85.04 kB |
| the same, with the whole `de.json` provided       | 54.18 kB | 96.89 kB |

These figures are the implementers' reports of that day, not a gate: nothing re-measures them.

## Decision

- **Core holds one label module per family**, `packages/core/src/labels/<family>.ts`, named after
  the component directory: 72 of them. Each exports a frozen constant with the English defaults
  of exactly the keys that family reads, `<FAMILY>_LABELS`, and its type, `<Family>Labels`
  (`TOAST_LABELS` and `ToastLabels`). Three types are named `<Family>UiLabels` instead
  (`AddressFieldUiLabels`, `ImageCropDialogUiLabels`, `ImageUploadUiLabels`), because the
  component packages already use `<Family>Labels` as the type of those families' `labels` prop.
  A word several families read is defined once, in `labels/common.ts`, and one shared group,
  `labels/date-format.ts`, is spread into the date families' constants; neither has a slice of
  its own. `labels/merge.ts` holds `mergeFamilyLabels` and `cleanUiLabels`, and `labels/format.ts`
  holds `formatLabel`.
- **The whole table is composed from the families.** `DEFAULT_UI_LABELS` in `labels.ts` is only
  spreads of the family constants, and `UiLabels`, `DEFAULT_UI_LABELS`, `mergeUiLabels` and
  `formatLabel` keep their names, signatures and results. No module of core's shipped source
  but `labels.ts` and the barrel reaches the whole table at runtime.
- **A provider carries the overrides alone.** `createUiLabels` and `provideUiLabels` (Vue) and
  `UiLabelsProvider` (React) keep their signatures and semantics, but what they put into the
  context is the overrides with every `undefined` key dropped, never a merged table. Because the
  content changed shape, the keys changed: Vue `Symbol.for('noix.brix.ui-label-overrides')`,
  React `Symbol.for('noix.brix.ui-label-overrides.react')`, each in the private module
  `lib/labelOverrides.ts`, still on the global registry for 0008's reason.
- **A component reads through a private reader.** `useFamilyLabels(<FAMILY>_LABELS)`
  (`lib/familyLabels.ts` in each package, not exported) lays the overrides over that family's
  defaults and returns exactly the family's keys: a `ComputedRef` in Vue, a memoised object in
  React.
- **`useUiLabels()` stays public** and still returns the complete labels. It merges the
  overrides over the whole table once per overrides object (a `WeakMap` keyed on its identity),
  and its doc comment says that its caller brings the whole table of defaults into its bundle.
- **A catalogue has a slice per family.** `packages/core/src/catalogues/<lang>/<family>.json`, for
  `de` and `en`, holds exactly the keys of that family's constant with the whole catalogue's
  values. `pnpm labels` writes them from `de.json`, `en.json` and the family constants;
  `pnpm labels:check`, in CI, fails on a slice that is missing, stale or has no family. A shared
  word is in every slice whose family reads it. The whole catalogues stay, complete, and are the
  files a person edits; a slice is never edited. The existing pattern `./catalogues/*.json`
  reaches a slice (`@noix-dev/brix-core/catalogues/de/toast.json`).
- **It is held by suites and by the proof.** `labels/reach.test.ts` in core holds the reach of
  the whole table; `labels/families.test.ts` holds that the families compose the whole table
  with exactly the English catalogue's keys and wording; `labels/slices.test.ts` holds every
  slice against its constant and the whole catalogue; `labelReach.test.ts` in each component
  package fails on a module other than `labels.ts` (`labels.tsx`) that names `useUiLabels`,
  `mergeUiLabels` or `DEFAULT_UI_LABELS` in code, the barrel's re-export of `useUiLabels`
  excepted. `pnpm proof` builds the two applications of the table above with the German toast
  slice and asserts the toast's English and German witnesses present and other families' absent.

Two alternatives were rejected. **Defaults beside each component** would have written the
English wording twice, once in each component package, and two copies of one wording drift; it
would also have taken the label contract out of core, against 0020. **Loading a family's table
on demand** with `import()` would make labels asynchronous: text would appear late, and a server
render would have none.

## Consequence

- **A consumer who changes nothing gains**: a bundle carries the English defaults only of the
  families it draws. Every override, provider and nesting rule works as before; a nested provider
  still replaces an outer one's overrides for its subtree.
- **A consumer who loads slices gains again**: the slice named after each family the application
  draws, spread into the provider, costs about 0.1 kB in the table above, where the whole
  `de.json` costs about 11.4 kB in Vue and 11.9 kB in React. The whole catalogue still works.
- **A consumer who loads slices also loads the slices of the families drawn inside the ones it
  uses.** A component reads its own family's words only, so the confirm dialog a pagination opens
  draws its English default unless the confirm dialog's slice is loaded too. Which families each
  family draws is listed in `docs/usage.md`, under "The families a family draws".
- **`DEFAULT_UI_LABELS` lists its keys in the order of the family spreads**, the toast's first,
  where it used to list them in the order the table was written in. The contents are equal; the
  order shows only to code that iterates its keys (`useUiLabels()` and `mergeUiLabels({})` share
  it), for example to build a template for a translation.
- **`useUiLabels()` in application code costs the whole table**, about 8 kB gzipped in the table
  above, wherever it is called. It is the door for an application that wants every word; a
  component never uses it.
- **Two differently old copies of a component package in one tree do not see each other's
  overrides.** A copy from before this change provides and reads a merged table under the old key
  (`Symbol.for('noix.brix.ui-labels')`, `…ui-labels.react` in React); a copy from after it reads
  the overrides under the new one. Each copy's components fall back to the English defaults for
  the other's provider. Within one copy nothing changes, and 0008's guarantee — two installed
  copies of the same version share one key — holds as before.
- **The three `<Family>UiLabels` types are a naming exception** a reader has to know about: the
  constant is still `<FAMILY>_LABELS` and the slice still takes the directory name.
- **A new family that reads a label owes four things**: its module in core's `labels/`, exported
  from the barrel; its components reading through `useFamilyLabels` with that constant, never
  through `useUiLabels()`; any word it shares with another family taken from `labels/common.ts`
  rather than written again; and a run of `pnpm labels`, whose slices are committed with it.
- Four keys, `blockingRetry`, `blockingRetryIn`, `blockingReconnecting` and `blockingConnected`,
  are read by no shipped module: the blocking screen's caller passes them in. They sit in
  `BLOCKING_SCREEN_LABELS`, the family they are named for, and so in its slices.
- Adding a core module can move the event order `pnpm api` writes into the generated data; the
  regenerated file is committed when it does.

## If this turns out wrong

If the per-family split stops paying — a bundler that cannot drop the unused family constants
from core's barrel, say — the components can read the whole table again through the same private
reader without a change to any public name, and the slices stay valid data. If losing the
overrides between two differently old copies turns out to matter in a real install, the reader
can also look under the old key and merge what it finds; that is a fallback with a cost of its
own (two shapes behind one contract), which is why it was not built. Moving the defaults out of
core into each component package is the alternative this record rejected, and choosing it later
reverses 0020's decision to keep the contract in core.

## Amendment (2026-12-17): a Polish catalogue, and count labels that read for every number

**A third catalogue ships.** `catalogues/pl.json` holds every key of `en.json`, in its order and
with the same placeholders, and `pnpm labels` writes its slices to `catalogues/pl/<family>.json`
as it does for German and English; `pnpm labels:check` holds them. Nothing in the generator
changed: a language is every `<lang>.json` beside the slice directories. `catalogues.test.ts`
holds that the Polish and the German catalogue each have exactly the English keys, in the English
order, every value a non-empty string, with the same placeholder set per key as English, and that
no Polish value equals its English one unless a reasoned list says the two coincide;
`labels/slices.test.ts` reads the Polish slices beside the other two, and the proof asserts that
`pl.json` and a Polish slice are in core's tarball.

**The Polish wording was written by a model and has not been read by a native speaker.** It is
complete and held to its placeholders, but nobody who speaks Polish as a first language has
checked a word of it. Until someone has, treat it as a draft an application can start from and
override, which is what every catalogue is for anyway.

**A count label is worded so that it reads for every number.** Polish bends a noun after a
number three ways (one, two to four, five and more, with 22 back to the second), so a label such
as "{count} cards" cannot be written once for every count; English and German got the singular
wrong in the same labels ("1 cards"). The label contract stays without plural forms, by the
owner's decision of 2026-12-16. Instead the number goes where no word has to agree with it: after
a colon (`Cards: {count}`, `Karty: {count}`), in parentheses (`Apply all crops ({count})`), beside
a unit's abbreviation (`every {count} min`), or after "of" (`{from}–{to} of {total}`). A label is
number-neutral when it reads right for 0, 1, 2, 5 and 22 in every catalogue without changing a
word, and every count label that did not was reworded, in each catalogue where its wording was
not neutral already (`{count} waiting` stays in English and German, and Polish says
`Oczekujące: {count}`). Keys and placeholders did not change; only values did. A new label that holds
a count follows the same rule, and a translation that cannot meet it in its own language picks
another wording in that language rather than asking the contract for plurals.

Two things the rule does not reach. A few families keep a separate label for exactly one
(`calendarViewEvent`, `jsonViewerItem`, `timelineShowEntriesOne`, `cronEveryMinute`, …); they stay,
and read "1 …" in each language. And a count that a component builds by putting a number before
a label it reads as a bare noun (the filter check menu's `variants`, after a group's child count)
has no placeholder to move, so its wording is still one form for every number; closing it takes
a change to the component, not to a catalogue.

If this turns out wrong — a language whose neutral wording reads too stiff to ship, or labels
that cannot be made neutral without losing their meaning — the contract can still take plural
forms later, as a new shape beside the string one; the neutral wordings stay valid values of it.

## Amendment (2026-12-20): a French catalogue

**A fourth catalogue ships.** `catalogues/fr.json` holds every key of `en.json`, in its order and
with the same placeholders, and `pnpm labels` writes its slices to `catalogues/fr/<family>.json`;
nothing in the generator changed. `catalogues.test.ts` holds the French catalogue to what it
holds the Polish one to (the English keys in the English order, no empty value, the same
placeholders per key, and no value equal to its English one unless a reasoned list says the two
coincide), and adds two French checks: a narrow no-break space (U+202F) before every colon,
semicolon, question and exclamation mark that is punctuation, and guillemets with that space
inside them wherever English quotes (`“{name}”` and `"{term}"` alike). A colon inside a notation
(`HH:MM`, `1:30`) follows no space and is left as it is. `labels/slices.test.ts` reads the French
slices, core's export suite resolves a French catalogue and slice, and the proof asserts both
ship in the tarball.

**The French wording was written by a model and has not been read by a native speaker.** It is
complete and held to its placeholders and to the count rule above, but nobody who speaks French as
a first language has checked a word of it. Until someone has, treat it as a draft an application
can start from and override.

**French counts follow the rule of the amendment of 2026-12-17.** French takes the singular at 0
and 1 and the plural from 2, so "{count} non lus" is wrong at 1, and the count goes after a colon
(`Non lus : {count}`), into parentheses, or beside a word that does not change (`{count} en cours`,
`{count} fois`, `{count} de plus`). Three French choices follow from it and from the language's own
grammar:

- An interval reads `Hebdomadaire (intervalle : {count})` rather than "toutes les {count}
  semaines", which is wrong at 1; the cron field's step reads `à intervalle de {count} min`.
- A day of the month follows a colon (`jour du mois : {day}`), because French writes the first
  as "1er" and a bare "le {day}" would read "le 1".
- A message that names an item whose gender the catalogue cannot know (`{label}`, `{name}`,
  `{card}`, `{event}`) puts the verb in a form that does not agree (`{label} revient …`,
  `Impossible de déplacer {label}`) or the participle before a colon (`Supprimé : {label}`).

Every weekday is masculine in French, and so is `jour ouvré`, so the position words of a
recurrence (`premier`, `deuxième`, `troisième`, `quatrième`, `dernier`) agree with every weekday
they are put beside.

## Amendment (2026-12-22): a Dutch and a Romanian catalogue

**A fifth and a sixth catalogue ship.** `catalogues/nl.json` and `catalogues/ro.json` hold every
key of `en.json`, in its order and with the same placeholders, and `pnpm labels` writes their
slices to `catalogues/nl/<family>.json` and `catalogues/ro/<family>.json`; nothing in the
generator changed. `catalogues.test.ts` holds both to what it holds the French one to (the English
keys in the English order, no empty value, the same placeholders per key, and no value equal to
its English one unless a reasoned list says the two coincide), and adds that a value keeps the
spaces at the edges of its English one, because some labels are joined to other text as they are
(`Done: `, ` (at least {min})`). `labels/slices.test.ts` reads the new slices, core's export suite
resolves both catalogues and a slice of each, and the proof asserts all four ship in the tarball.

**The Dutch and the Romanian wording were written by a model and have not been read by a native
speaker.** Both are complete and held to their placeholders and to the count rule below, but
nobody who speaks either language as a first language has checked a word. Until someone has,
treat them as drafts an application can start from and override.

**Still no plural forms.** Romanian has three plural categories: the singular at 1, a plural from
2 to 19, and from 20 a plural that takes "de" between the number and the noun ("1 fișier",
"2 fișiere", "20 de fișiere"). Dutch takes the singular at 1 only. A string-shaped plural would
have to carry three forms and a particle for Romanian alone, and the contract stays without plural
forms by the owner's decision of 2026-12-16. Both catalogues follow the rule of the amendment of
2026-12-17 instead: a count goes after a colon (`Resultaten: {count}`, `Rezultate: {count}`), into
parentheses, after "van" or "din" (`{position} van {count}`, `{position} din {count}`), or beside a
word that does not change with the number (`{count} keer`, `+{count} meer`, a unit symbol). A
test holds it: in Dutch and in Romanian, a word after a placeholder that carries a quantity
(`{count}`, `{total}`, `{shown}`, `{max}` and the rest) has to be on a short list of such words,
each with its reason, so a noun after a count fails the suite. The Romanian list is prepositions
and unit symbols only, because a unit takes no "de" from 20 and a noun always would. The
issue's request for plural-form checks is answered by that test, not by plural forms.

**Register.** The German catalogue mixes its forms: most of its instructions avoid a pronoun
(`Bitte neu anmelden`), several say "Sie" (`Geben Sie eine Dauer … ein`), the chat keys and a few
others say "du" (`Drücke {keys} zum Kopieren.`, `Bitte schließe den Dialog …`). The French one says
"vous" throughout. Dutch is more consistent than German rather than a mirror of it: "u" and "uw"
in every sentence outside chat that needs a pronoun (`endedIdle`, `emptyStateNoAccessText`), "je"
and "jij" only in the six chat keys that address the reader (`Jij: `, `chatReactionMine`), which
is where German says "du" too, and an imperative everywhere else, which reads the same in either
register. Romanian follows French: the formal plural imperative (`Introduceți`, `Alegeți`) and
"dvs." throughout, which is the usual register of Romanian interfaces.

**Typography.** Romanian writes ș and ț with a comma below (U+0219, U+021B); the cedilla forms
ş and ţ (U+015F, U+0163) are a legacy encoding's stand-in and are rejected by the suite, as are
straight and English quotes: Romanian quotes „…”. Dutch quotes “…” and writes the apostrophe ’
(`Pagina’s`); the suite rejects a straight quote, a straight apostrophe, „ and guillemets. Neither
language sets a space before a colon, a semicolon, a question or an exclamation mark. Date
placeholders keep the dots every catalogue uses, with each language's letters: `DD.MM.JJJJ UU:MM`
in Dutch, `ZZ.LL.AAAA HH:MM` in Romanian. Key names follow the Polish catalogue: Enter, Shift,
Ctrl, Escape and Backspace stay as the keys print them, and only Space and the arrows are
translated (`Spatie`, `Pijl`; `Spațiu`, `Săgeată`).

**Two Romanian choices follow from its grammar.** Every weekday is feminine, and so is
`zi lucrătoare`, so the position words of a recurrence (`prima`, `a doua`, `a treia`, `a patra`,
`ultima`) agree with every weekday they are put beside. And a message that names an item whose
gender the catalogue cannot know (`{label}`, `{name}`, `{card}`) puts the participle before a
colon (`Ridicat: {label}`) or uses an impersonal form (`Nu s-a putut încărca {name}`), so nothing
has to agree with it. The reader is a different case: a session message that speaks to them
takes the masculine default (`Ați fost deconectat`), which is the norm of Romanian interfaces.

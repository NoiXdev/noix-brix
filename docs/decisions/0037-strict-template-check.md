# 0037 — The Vue sources pass a consumer's strict template check

Builds on [0002](0002-ship-source-not-a-build.md) (the packages ship source): what a consumer's
checker reads is the source, so the source has to pass the strictest options a consumer is likely
to set.

## Context

The Vue package ships its `.vue` files, and a consuming application's `vue-tsc` checks them under
that application's `vueCompilerOptions` (`skipLibCheck` skips declaration files only). Several
application starters turn `strictTemplates` on, which turns on `checkUnknownProps`,
`checkUnknownEvents`, `checkUnknownComponents`, `checkUnknownDirectives` and `strictVModel`.
Under it the sources gave over a thousand errors, all in the package:

- every `data-*` attribute on an element (`data-slot`, `data-testid`): Vue's attribute types
  declare none, and the checker turns a template's attributes into an object literal, where no
  hyphenated name is exempt;
- every `data-*` and `aria-*` attribute handed to a component, which the component does not
  declare as a prop (a template hands `data-testid` over as `dataTestid`, `aria-*` unchanged);
- every attribute and listener a component passes through to the element it draws (`type`, `id`,
  `disabled`, `@click` on a `Button`);
- a handful of attributes a component hands to an engine part that does not declare them;
- seven `v-model`s whose bound value is narrower than what the component emits (`strictVModel`),
  five of them in shipped files.

TypeScript reports only the first unknown name of an object literal, so each fix uncovered the
next name on the same element: the count was a floor, not the size of the work. A consumer whose
own program has no Node types also got "Cannot find name 'process'" from the development
warnings, with or without the strict option.

## Decision

**A type augmentation ships with the package.** `src/attributes.d.ts` declares, as index
signatures in `declare module 'vue'`: any `data-*` on an HTML or SVG element, and any `data*`
(camelised) and `aria-*` on a component, each with the value `unknown`. Index signatures are not
props to the API generator, so no family gains forty-five `aria-*` props in its data; the price is
that the `aria-*` values are not checked. A declaration file in a dependency enters a consumer's
program only when something names it, so **the barrel and every door entry in the `exports` map
import it as a type** (`import type {} from …/attributes`), which leaves no runtime trace;
`entry.test.ts` holds that every `.ts` entry of the map does.

**It loosens the consumer's own templates for the same names.** Once the package is imported, any
`data-*` on an element and any `data*` or `aria-*` on any component, theirs or a third party's,
passes the consumer's strict check with any value. For `data-*` on an element that removes a false
error a strict consumer otherwise silences with `dataAttributes`; on a component it also hides a
mistyped prop that happens to begin with `data` and a capital.

**What a component passes through is typed on the component, and is public API.** A component that
hands its attributes on takes them with `defineProps<Props & /* @vue-ignore */ …PassThrough>()`.
Every exported component that hands its attributes on takes them that way (the amendment below
says how that is held). The comment keeps the type out of the runtime props, so the attributes
still fall through and nothing rendered changes (the compiled output of every changed file was
compared). An icon, which has no props of its own, names
`IconPassThrough`, an alias that carries the comment itself. The types live in
`src/lib/passThrough.ts`, with keys listed by hand and the keys a template hands a component
(`strokeWidth`, not `stroke-width`). **A typed attribute is checked as Vue checks it on the
element**: once an attribute is typed on a component every consumer's checker reads it, strict or
not, so each value takes Vue's own type for that attribute on the element (taken from Vue's
attribute interfaces) with `null` beside it, and a few take more, for what an untyped attribute
commonly took: `id` and `title` a number, each listener any function or `null`, a button's `type` a
link's text. A value outside that is now the error the native element would give, for a consumer
who is not strict as well (the amendment below names the cases measured). What is accepted is
pinned in `packages/vue/typecheck/PassThroughAccepts.vue` and by the proof's barrel application,
checked again without `strictTemplates`. `autocomplete` is `string`, which holds
Vue's union of over a thousand tokens (that union made the checker give up on `useVModel`). A
`Button` drawn `as="a"` takes a link's attributes as well. The API generator leaves a prop out of
the data when the component's script does not declare it and every declaration lies in Vue's DOM
types or in that module, the twin of the React side's inherited DOM props. The private
`EngineChild`, which draws whatever `as` names, is typed to take any attribute.

**An engine part that does not declare an attribute it receives is the one place for a
`<!-- @vue-ignore: … -->`**, with the attribute and the reason in the comment. There are two: the
navigation flyout's content (`role`) and the calendar's day trigger (`type`, `disabled`). The
comment blinds every binding on the part, so where only listeners are undeclared they go in an
object of listeners instead (`v-bind`, which the check does not hold), and the part's other bindings
stay checked: the slider's root takes its five DOM listeners that way. `@vue-expect-error` is not used anywhere: under a consumer who is not
strict it is an unused directive and an error of its own.

**`Input`'s `v-model` keeps its type.** `strictVModel` is the one part of the option this does not
meet: seven sites, five of them shipped, bind a `string` to a field that emits `string | number`,
a narrower union to a choice that emits `string`, or a `number` to a slider that emits a number or
a pair. The repository's check runs with `strictTemplates: true` and
`strictVModel: false`, and the sites are recorded in `docs/residuals.md`. (Superseded by the
amendment of 2026-12-16, "a model typed by the value bound to it": the option is on.)

**No shipped file leans on Node's types.** Each file that reads `process.env.NODE_ENV` declares
`process` itself, narrowly, at module scope, which shadows Node's global where a program has it
and needs nothing where it has not. The emitted code is unchanged, so a bundler still replaces the
expression and drops the warning from a production build.

**The repository holds it.** `packages/vue/tsconfig.json` sets the option, so `pnpm typecheck` reads
the sources, the suites and the usage examples strictly. The tarball proof type-checks two strict
consumer applications without Node's types (`strictVModel` on with the option since the amendment
of 2026-12-16), one importing the barrel and one only a door, each with a template of its own, and
fails on any error of their `vue-tsc`.

## Consequence

A consumer may turn `strictTemplates` on and keep it on, `strictVModel` included since the
amendment of 2026-12-16. The package's own files pass. A consumer's own template may hand every exported component the attributes it passes
through, so a consumer's `<Button type="submit" @click>` or `<Card id="job-1042">` is checked
rather than rejected; the four components that draw no element of their own drop every attribute
and stay rejected. The price is that a value of another kind than the element takes, which no one
checked while the attributes were untyped, is now an error for every consumer, strict or not;
`docs/residuals.md` lists the cases measured.

The repository's check holds the typing through the generated fixture (the amendment below), and
`PassThroughAccepts.vue` pins the shapes for the components it names. A new door has to import the
attribute types: `entry.test.ts` fails otherwise.

## If this turns out wrong

The augmentation is global to every program that imports the package. If a later Vue declares
`data-*` or `aria-*` itself, an index signature of a different value type can conflict with it, and
the file has to follow Vue's. If the loosening proves too wide for consumers, the alternative is to
ship nothing global and ask each strict consumer for `dataAttributes: ["data-*"]`, which covers
elements only: every `data*` and `aria-*` handed to a component would then need a prop of its own
on that component. The pass-through types are public API now; narrowing one later is a breaking
change for the consumer who relied on it.

## Amendment (2026-12-15): the gate

The repository's check used to see a component only where one of the package's own templates
handed it an attribute, so a measurement outside the repository was the only way to learn which
families a strict consumer could not hand an `id`, a `title` or a listener. That measurement is
now a file the check reads. `scripts/pass-through-fixture.mjs` lists every component a consumer
can import, following the `exports` map from the barrel and every door, and writes
`packages/vue/typecheck/PassThroughEvery.vue`: for each, four elements, `id="x"`, `title="x"`,
`@click` and `@focus`, and since the amendment below one more for each key only its type carries,
each with `v-bind` of the component's own props type so that a required prop does not hide the
error. `pnpm typecheck` reads it under `strictTemplates`, so a component
that does not type what it passes through fails the check. `pnpm passthrough` writes the file and
`pnpm passthrough:check`, in CI, fails when the committed file differs from a fresh generation or
when a list in the script names a component that is not exported.

Two lists in the script say what the file leaves out. `DROPS_ATTRIBUTES` holds a component whose
attributes land on no element, with its reason: typing it would promise what is dropped. `OWN_PROP`
leaves out the one probe a declared `id` or `title` prop makes pointless or ill-typed, and is empty
today. The suite pins both by name. A third list, `PENDING`, held the components not typed yet: it
started as the 167 of 185 the measurement found and only shrank, and once every family was typed it
was removed with its handling. The suite now asserts that every exported component is in the fixture or in
`DROPS_ATTRIBUTES`, so a component added to the package is typed, or listed with a reason, from its
first commit, and never unseen. The four components in `DROPS_ATTRIBUTES` are the ones a strict
consumer's `id`, `title` or listener is still an unknown prop on, and `docs/residuals.md` records
what else the types leave.

The walk that lists the components is textual. It throws on an export shape it cannot follow and
on an `exports` target that is not a `.ts`, `.css` or `.json` file, and the suite holds its list
equal to the components the API data documents, which another script reads its own way. The
fixture's `need` takes only a component shape whose props it can read, so a component of another
shape fails at its call rather than passing unchecked.

A typed value is checked as Vue checks it on the element, so a consumer gets on a component what
they would get on the native element, widened in these places only. Every attribute value takes
`null` beside Vue's type (`Loose` in `lib/passThrough.ts`), which a template binds to clear it.
`id` and `title` also take a number, which Vue renders: a record spread with `v-bind` carries a
numeric id, and a count is a common title. Every listener takes any function, where Vue types a
listener by its event, so a handler with a parameter of its own stays valid, and `null`, which a
template binds to remove it. A button's `type` takes a link's free text beside the button's three
values, and `autocomplete` is any string. Three members are not Vue's at all: the popover content's
`collisionPadding` and `avoidCollisions` are the engine's types with `null`, and the dialog's
`portalTarget` is core's `PortalTarget`, whose `null` means drawn in place, as on the dialog's own
prop.

A consumer, strict or not, whose template bound another kind of value to one of these attributes
on a component that took any value before this round now gets the error the native element would
give. Measured with the package's `vue-tsc` and `strictTemplates: false`: `:hidden="'yes'"`,
`:lang="3"`, `:role="3"` and `:tabindex="true"` on `Card` or `Callout` compiled at the round's base
and are rejected now; a numeric `title`, a `null` listener, a numeric `id` and a record typed
`Record<string, unknown>` are accepted.

If this turns out wrong: the four probes, and the one or two per type the amendment below adds,
stand for the common case and prove nothing about the rest of an element's attributes, which
`PassThroughAccepts.vue` pins for the components it names.

## Amendment (2026-12-16): a link's type, and probes per type

`lib/passThrough.ts` gains `LinkPassThrough`, an anchor's own keys beside the global ones, for a
component whose attributes land on a link in at least one branch: `NavItem` (a link or a `div`)
and `StatTile` (a link, a button or a `div`), which reads `target` and `download` to choose its
link. `NavItem` keeps the button's own four keys, which its type carried before, beside it, and
`PinField` takes a field's `name` and `form`, which reach its single input; `docs/residuals.md`
says what the other branches do with them. The keys these three newly type (on `StatTile` the
link's eight, on `NavItem` `ping`, on `PinField` `name` and `form`) are now value-checked for
every consumer, strict or not, as the Decision above accepts for every typed key: a value the
element would reject, such as a `string` bound to `referrerpolicy`, which takes a union of
literals, compiled before and is rejected now.

The fixture reads which type each component's `defineProps` names (the text after each
`@vue-ignore` comment, `Omit<…>` and `Pick<…>` included) and writes, after the four probes, the
keys only that type carries (`TYPE_PROBES` in the script), less those the component omits. A
component whose type the script does not know fails the run by name, so a new type is probed from
its first use. Taking a probed key (one in `TYPE_PROBES`) out of a type therefore fails
`pnpm typecheck` on the fixture for every component that takes it, not only for those
`PassThroughAccepts.vue` names; a key the table does not probe (`rel`, `hreflang`) fails nothing
there. Measured once by removing `collisionPadding` from the popover content's type, where the
fixture's line for `Tooltip`, which nothing else hands that key, failed.

An own prop or a declared emit whose name, or `on…` form, is a key of the type a component takes
is always omitted from that type, so the prop's own declaration is the only one. It changed no
type, because each own type was narrower than the key's, and the script's suite holds it
(`collisionProblems`, which reads the own props and emits through Vue's compiler and the type's
keys through TypeScript).

## Amendment (2026-12-16): a model typed by the value bound to it

The owner decided that the four components whose `v-model` failed `strictVModel` become generic
over their model, so that what each emits is the type of the value bound to it. A type must not
promise a value the field never emits, which shaped the first two:

- `Input`: `T extends string | number = string | number`, with `modelValue?: T` and
  `update:modelValue` emitting `T`. `defaultValue` keeps `string | number`, so it never narrows
  `T`. `T` is the caller's promise, not a check: only a `type="number"` field emits a number, and
  an emptied or unreadable one emits `''`, so a `number` model is bound only with `type="number"`
  and has to expect `''`.
- `Textarea` and `LimitedTextarea` are not generic. A textarea emits its text only, so
  `update:modelValue` emits `string`, where it emitted `string | number`; `modelValue` still takes
  `string | number`. A `string` model passes, a `string | number` one too, and a `number` model is
  refused under `strictVModel`, as it was before. (They were generic over `T` for one commit, which
  let a `number` model pass every check while typing wrote a string into it.)
- `SegmentedChoice`: `V extends string = string`, shared by `modelValue`, `options`
  (`SegmentedOption<V>[]`, the option type taking the same parameter) and the emit, so a union of
  literals binds when the options are typed with it or written inline.
- `Slider`: `V extends number | [number, number] = number | [number, number]`, shared by
  `modelValue`, `update:modelValue` and `commit`, so one thumb reads back a `number` and a range a
  `[number, number]`; the shape emitted was always the shape given.

Each default is the type the component had, so a component bound to no model reads as before.
`packages/vue/tsconfig.json` no longer sets `strictVModel: false`, and neither do the tarball
proof's strict applications; the barrel's binds a `string` to an `Input`'s `v-model`.
`packages/vue/typecheck/StrictVModel.vue` pins the shapes a consumer writes: a `string`, a
`number` on an `Input` with `type="number"`, a value that may be `undefined`, `string | number`, a
union of literals, a pair, and no model; the textareas' suites pin, with an `@ts-expect-error`,
that a `number` model cannot hold what they emit.

What it costs. The exported type of each generic one is now a generic function rather than a
component constructor, so `InstanceType<typeof Input>` (and of `SegmentedChoice` and `Slider`) is
an error where it compiled before; Vue's `ComponentInstance<typeof Input>` and the `ComponentProps` of
`vue-component-type-helpers` read them. Vue compiles an open type parameter to a runtime prop type
of `null`, so a development build no longer warns on a model of another kind; the prop and emit
names are unchanged, and nothing rendered changes. A union model bound beside options typed plain
`SegmentedOption` reads back `string`, which is the error the strict check is for; typing the
options closes it. `v-model.number` and the other modifiers are still an unknown prop to a
consumer's strict template check (the components declare no `modelModifiers`), as they were; a
check that is not strict accepts them. `docs/residuals.md` lists what strict models still meet.

The React `SegmentedChoice` takes the same parameter over `value`, `defaultValue`,
`onValueChange` and its options, so a `useState` setter of a union fits its handler.

If this turns out wrong: the default type parameters keep every unbound use as it was, so narrowing
a model back means only taking the parameter out and restating `strictVModel: false`.

## Amendment (2026-12-16): the owner's four decisions on what a component hands on

The owner decided four things on 2026-12-16. Each is recorded here with what it cost.

1. **A model is typed by the value bound to it.** The amendment above, "a model typed by the value
   bound to it", is that decision and its cost.
2. **A consumer's `tabindex` on a `Slider` goes to the thumbs**, in both packages: every thumb
   takes it, the root and a range's group none, and a disabled slider's thumbs stay out of the tab
   order whatever is given. It is a change of behaviour: `-1` used to leave both thumbs in the tab
   order and `0` to make the root a tab stop. The engine writes its own `tabindex` over the
   attributes a Vue thumb is given, so the thumb is drawn `as-child` over a `span` whose binding
   wins; with no `tabindex` the markup is the one before, which the suites pin byte for byte.
3. **A component that draws one element of its own hands its attributes to it.** None of the four
   in `DROPS_ATTRIBUTES` does, so all four rows stay and none changed: `Select`, `MenuRoot` and
   `MenuSub` are pure providers, whose engine roots draw no element an attribute could go to, and
   `SessionDialogs` draws two `Dialog` roots and no element of its own, where an `id` handed to
   both would name two dialogs. Which of the two takes it is left to the owner. The Consequence
   above calls the four "components that draw no element of their own"; that is true of three.
4. **A typed key a component cannot hand on leaves its type.** Three parts. A key a component writes
   after a consumer's attributes in every branch is omitted: 26 Vue components (the 26th,
   `UserMenu`'s `type`, written through `own-wins`, which the script does not read, was found by the
   final review) and their React twins, where the twin writes it after `{...rest}` too (`type`,
   `role`, `tabindex`, `autocomplete`, `inputmode`, `spellcheck`, `placeholder`, and `title` on
   `NavItem`, which the fixture leaves unprobed through a new list, `OWN_WRITE`). Fifteen components
   whose attributes never land on an anchor (a button in every branch, but for `Chip`'s static or
   removable tag, a `span`) take `PlainButtonPassThrough`, the button's type without a link's six
   keys and with `type` held to the button's three values; `Button`, `MenuTrigger` and
   `SelectTrigger`, which can be drawn as another element, keep `ButtonPassThrough`. `NavItem` was
   to lose the button's `disabled`, `name`, `value` and `form` once none of them reached an element,
   and they do: the row spreads its attributes on its `a` or `div`, where they land with no effect,
   so they stay for the owner. What it costs: each omission rejects, under a strict template check
   or in a React consumer's JSX, code that compiled and did nothing, which is its point; a check
   that is not strict still accepts an omitted key as an attribute it does not type. The narrowed
   `type` is different, because it stays typed: a typed key is checked by every consumer, so a
   `type` bound to a value typed `string` is rejected whether the check is strict or not. Measured
   with the package's `vue-tsc` and `strictTemplates: false`, `:type="aString"` (`aString: string`)
   compiled at the round's base and is rejected now on `MorphSelect`, `NotificationList`,
   `SearchSelect`, `SelectField`, `Switch` and `SwitchField`, while `type="reset"` is accepted on
   each; on `UserMenu`, which omits `type` since the final review, and on `Checkbox`, which omits
   it since 2026-12-20, a check that is not strict accepts it again and a strict one rejects any
   `type`. A key the
   consumer's value reaches in one branch stays (`PinField`, `StatusDot`, `Stepper`), a key an
   engine part writes is not read, and `StatTile`, which draws a link, a button or a `div`, keeps
   the link's type on every branch: typing each branch needs the branch to be a function of its
   props, and the button branch is chosen by a `press` listener, which `defineProps` cannot see, so
   it would take a typed `defineComponent` signature in place of the single-file component's props,
   a change of shape the owner has not asked for. Three commit bodies of the round (`0f42bc66`,
   `78c090e9`, `4168525d`) say a removed `type` "had no effect" on `SearchField`, `MultiSelect` and
   `TagInput`; it had one. The text model read the consumer's `type` rather than the input's, so
   `type="number"` turned typed digits into a number in `SearchField`'s string model and threw in
   the other two; that is fixed (the model reads the rendered element), and the statement is
   corrected here rather than in the history. `docs/residuals.md` lists what is left.

## What an upgrade can break

Read against the code at the end of the round (base `c6698987`), so that a release note can be
written from it. Each type change below rejects code that compiled before; none changes what is
rendered, except the three behaviour changes at the end.

Vue, for every consumer, whatever the template options:

- `InstanceType<typeof Input>`, and of `SegmentedChoice` and `Slider`, no longer compiles (probed
  with `vue-tsc` and `strictTemplates: false`); `ComponentInstance<typeof Input>` reads them.
- `type` on `MorphSelect`, `NotificationList`, `SearchSelect`, `SelectField`, `Switch` and
  `SwitchField` takes only `'button' | 'submit' | 'reset'` (and `null`), so a value typed `string`
  is rejected (decision 4 above). `Checkbox` was on this list until it omitted `type` on
  2026-12-20: a check that is not strict accepts any `type` on it again, and a strict one rejects
  every `type`.

Vue, under `strictTemplates` only (a check that is not strict accepts these as untyped
attributes):

- the six link keys (`href`, `target`, `rel`, `download`, `hreflang`, `referrerpolicy`) on the
  fifteen components that take `PlainButtonPassThrough`: `Checkbox`, `Chip`, `ColourPicker`,
  `CopyButton`, `Dropdown`, `FilterCheckMenu`, `IconPicker`, `MorphSelect`, `NavMenuButton`,
  `NotificationList`, `SearchSelect`, `SelectField`, `Switch`, `SwitchField` and `UserMenu`;
- `type` on `Chip`, `ColourPicker`, `CopyButton`, `Dropdown`, `FilterCheckMenu`, `IconPicker`,
  `NavMenuButton`, `UserMenu`, `SearchField`, `Combobox`, `CronField`, `DurationField`,
  `MoneyField`, `MultiSelect`, `TagInput` and `TimePicker`;
- `role` on `Combobox`, `MultiSelect`, `TagInput`, `FileUpload`, `Slider` and `UpdateNotice`;
- `autocomplete` on `Combobox`, `CronField`, `DurationField`, `MoneyField`, `MultiSelect`,
  `TagInput` and `TimePicker`; `inputmode` on `DurationField`, `MoneyField` and `TimePicker`;
  `spellcheck` on `CronField`;
- `placeholder` on `DatePicker`, `UntilDatePicker`, `DateRangePicker` and `DateTimePicker`;
- `tabindex` on `FileUpload`, `RelativeTime` and `Timeline`; `title`, and since 2026-12-20
  `disabled`, `name`, `value` and `form`, on `NavItem`;
- since 2026-12-20 (the amendment of that day, item 3), keys the engine writes over a consumer's:
  `role`, `tabindex` and `dir` on `MenuContent`; `role` on `PopoverPanel` and `SelectContent`;
  `role` and `dir` on `SelectTrigger`; `role` and `tabindex` on `SelectItem`; `role` and `type` on
  `Checkbox`.

React, for every TypeScript consumer (a wrapper typed `ComponentProps<typeof X>` follows the
type):

- `type` on `ColourPicker`, `Combobox`, `FilterCheckMenu`, `IconPicker` and `NavMenuButton`;
- `role` on `Combobox`, `MultiSelect`, `TagInput`, `FileUpload`, `Slider` and `UpdateNotice`;
- `autoComplete` on `Combobox`, `CronField`, `DurationField`, `MoneyField`, `MultiSelect`,
  `TagInput` and `TimePicker`; `inputMode` on `DurationField`, `MoneyField` and `TimePicker`;
  `autoCapitalize` and `spellCheck` on `CronField`;
- `placeholder` on `DatePicker`, `UntilDatePicker` (through `DatePickerProps`), `DateRangePicker`
  and `DateTimePicker`;
- `tabIndex` on `FileUpload`, `RelativeTime` and `Timeline`; `title` on `NavItem`;
- since 2026-12-20, keys the part removes before the library sees them: `role`, `tabIndex`, `dir`,
  `id`, `aria-labelledby` and `aria-orientation` on `MenuContent`, and `role`, `id`, `tabIndex` and
  `aria-labelledby` on `PopoverPanel`.

Behaviour, in a running application:

- a `tabindex` (`tabIndex`) given to a `Slider` goes to its thumbs in both packages, where it went
  to the root before (decision 2);
- the Vue `Input`, `SegmentedChoice` and `Slider` no longer warn in a development build on a model
  of another kind, because an open type parameter compiles to a runtime prop type of `null`;
- a consumer's `type="number"` on the Vue `SearchField`, `MultiSelect`, `TagInput` and `Textarea`
  (and so `LimitedTextarea`) no longer turns typed digits into a number: their models stay text,
  where `MultiSelect` and `TagInput` used to throw. `Input` still emits a number for it.
- `SessionDialogs` takes the attributes it dropped (Vue) or did not type (React), and hands them
  to its ended dialog (the amendment of 2026-12-20, item 1): a loosening, so nothing stops
  compiling, but an attribute a Vue template gave it now lands there.

The version derived from the commit messages is a patch, because the type removals are `fix`
commits without a breaking marker; a release that is to say it breaks needs its version set by
hand.

## Amendment (2026-12-20): the rest of issue 131

1. **`SessionDialogs` hands its attributes to the ended dialog**, in both packages: the panel of
   the notice that holds the consumer's body (a sign-in form) and the dialog an `id` is most likely
   to name. The warning takes none. Handing them to both would put the same `id` on two elements
   for as long as the closing dialog is still mounted, and the phase can go from the warning to the
   ended dialog in one change. Its `role` (`alertdialog`) and its `title` (its heading, a prop of
   the dialog) are written after the attributes and are not in its type (`OWN_WRITE` in the
   fixture's script); it left `DROPS_ATTRIBUTES`, which keeps the three pure providers. What it
   costs: nothing that compiled stops compiling, but an attribute a Vue consumer gave and Vue
   dropped now lands on the ended dialog, and a React consumer's `id`, `className` or listener,
   which the type rejected, is now accepted. A consumer who wants an attribute on the warning has
   no way to give it one.
2. **`NavItem` takes no key of a button.** Its `disabled`, `name`, `value` and `form` reached the
   row's `a` or `div` and did nothing there, so they left its type; making `disabled` work would
   need a disabled row's look, which no design has. What it costs: a Vue template that wrote one of
   the four fails a strict check (a check that is not strict accepts it as an untyped attribute,
   which lands as before). Nothing renders differently. The React row never carried them.
3. **An engine part's type leaves out the keys the engine writes over a consumer's**, where that
   holds in every branch read: `role`, `tabindex` and `dir` on `MenuContent`, `role` on
   `PopoverPanel`, `role` and `dir` on `SelectTrigger`, `role` on `SelectContent`, `role` and
   `tabindex` on `SelectItem`, and `role` and `type` on `Checkbox` (the React types left the select
   parts' and the checkbox's out already). The React `MenuContent` and `PopoverPanel` also leave
   out every other name the part removes from a consumer's props before the library sees them
   (`id`, `aria-labelledby` and `aria-orientation` on the menu's panel, `id`, `tabIndex` and
   `aria-labelledby` on the popover's), since React has no global attribute types. Read in the
   Vue package in jsdom, one branch per part, and in the React package from the names each part
   removes; `docs/residuals.md` has the reading. `type` stays on `MenuTrigger` and
   `SelectTrigger`, which can be drawn as another element, and `aria-*` and `data-*` keys stay on
   every Vue component, which the global attribute types accept. What it costs: in Vue, a strict
   consumer's template that wrote one of them fails; in React, the `MenuContent` and
   `PopoverPanel` removals reject that code for every TypeScript consumer. In both, the value
   never landed, and nothing renders differently. One question is the owner's: a consumer's `id`
   lands on both panels in Vue and is dropped in React, and which of the two is right is not
   decided here.
4. **`StatTile` keeps the link's type on every branch.** A union per branch (the link's type with
   `to`, the element's with a button's `type` and no `to`) was measured and rejects nothing the
   single type accepts but `disabled`, which it rejects already: without a `to` written,
   TypeScript accepts a key that any member of the union has. A type that rejects a link's key on
   the `div` needs the typed `defineComponent` signature described above (the button branch is
   chosen by a `press` listener), which is the owner's call.

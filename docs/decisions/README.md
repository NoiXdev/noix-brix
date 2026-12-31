# Decisions

One file per decision that would otherwise be re-litigated or quietly undone. Each is
short — context, the decision, its consequence, and what it costs if it turns out wrong.
That last section is the point: a decision recorded without its cost reads as a preference,
and preferences get overruled by whoever is in a hurry.

The repository's own files are the long version. These say _why_.

| #                                                     | Decision                                                                             |
| ----------------------------------------------------- | ------------------------------------------------------------------------------------ |
| [0001](0001-three-package-split.md)                   | Three packages, not one                                                              |
| [0002](0002-ship-source-not-a-build.md)               | Ship source, not a build                                                             |
| [0003](0003-token-contract-shape.md)                  | The token contract: 71 roles, both modes, both dark preludes                         |
| [0004](0004-restate-derived-tokens.md)                | A derived token is restated in every rebinding block                                 |
| [0005](0005-roles-over-ramp-rungs.md)                 | Components name roles, never ramp rungs                                              |
| [0006](0006-contrast-gate.md)                         | A contrast gate with declared pairs, in CI                                           |
| [0007](0007-confidentiality-denylist.md)              | A two-tier denylist, checked in CI, with no escape hatch                             |
| [0008](0008-symbol-for-label-key.md)                  | The label injection key comes from the global symbol registry                        |
| [0009](0009-where-source-lives.md)                    | `@source` lives in the package that owns the components                              |
| [0010](0010-relative-imports-no-alias.md)             | Relative internal imports, and no path alias anywhere                                |
| [0011](0011-release-gate.md)                          | The release runs the checks itself, and nothing ships unexercised                    |
| [0012](0012-density-is-a-user-preference.md)          | Density is a user preference, not a theme property                                   |
| [0013](0013-icons-as-slots.md)                        | Icons are drawn here, and changed through slots                                      |
| [0014](0014-subpath-exports-for-optional-peers.md)    | A second door for the families that carry a library                                  |
| [0015](0015-series-roles-for-categorical-charts.md)   | One categorical series palette, every theme, gated in ΔEok                           |
| [0016](0016-syntax-roles-on-one-dark-surface.md)      | Eight syntax roles on one dark code surface, gated at 4.5:1                          |
| [0017](0017-application-state-enters-by-props.md)     | Application state enters a component by props, not a bundler global                  |
| [0018](0018-stacking-order.md)                        | One stacking scale, recorded and pinned by a test over the sources                   |
| [0019](0019-namespaced-dom-attributes.md)             | Attributes brix puts on elements it does not own carry `data-brix-`                  |
| [0020](0020-core-has-no-framework.md)                 | Core has no framework peer; delivery of labels and toasts is the component package's |
| [0021](0021-exported-theme-check.md)                  | The contract and the theme check are exported, as a function and not a binary        |
| [0022](0022-data-table-parts-are-public.md)           | The parts `DataTable` is built from are public; nothing is kept private beneath them |
| [0023](0023-react-primitives-are-radix.md)            | The React package's headless primitives are `radix-ui`, a dependency                 |
| [0024](0024-react-portals-stop-events.md)             | The React shells stop React's dispatch of an event at their portal                   |
| [0025](0025-vue-handlers-run-consumer-first.md)       | A Vue consumer's handler runs before the part's own, on one element                  |
| [0026](0026-react-calendar-is-react-aria.md)          | The React calendar is built on React Aria's hooks, three optional peers              |
| [0027](0027-touch-size-is-a-root-axis.md)             | The touch size is a third axis on the document root, not a prop                      |
| [0028](0028-pointer-drag-engine-in-core.md)           | Pointer drag is an engine of our own in core, reporting state and drawing nothing    |
| [0029](0029-link-door.md)                             | Every link goes through one door, which carries the application's link component     |
| [0030](0030-portal-target.md)                         | Every overlay is drawn where one portal target says, or in place                     |
| [0031](0031-optional-info-roles.md)                   | Optional roles with a fallback, bound by group: the info tone, the destructive ink   |
| [0032](0032-shadow-root-wrapper.md)                   | Inside a shadow root, an inner wrapper carries the theme, and no theme has `:host`   |
| [0033](0033-runtime-accent.md)                        | An accent from one colour is derived at run time by the tokens package, as a sheet   |
| [0034](0034-vue-server-rendering.md)                  | The Vue barrel and six doors render under a server and hydrate without a warning     |
| [0035](0035-labels-per-family.md)                     | Each family reads its own labels; a provider carries only the overrides              |
| [0036](0036-qr-code-fixed-colours-and-door.md)        | The QR code draws two fixed colours; its generator is an optional peer behind a door |
| [0037](0037-strict-template-check.md)                 | The Vue sources pass a consumer's strict template check                              |
| [0038](0038-presence-cut-out-mask.md)                 | The presence family cuts its faces out with a CSS mask in the class string           |
| [0039](0039-drop-targets-are-native-drag-and-drop.md) | A drop target takes native drag and drop; a drag-out from another family matches it  |
| [0040](0040-native-drag-payload.md)                   | Moving items onto another family is a native drag; core writes and reads its payload |
| [0041](0041-tone-from-any-colour.md)                  | A tone from any colour: the tokens package derives its ink and mark at run time      |
| [0042](0042-windowed-data-table.md)                   | A long flat data table draws only the rows in view, with no library                  |
| [0043](0043-sortable-group.md)                        | Sortable lists are connected by a wrapping group that owns the carry                 |
| [0044](0044-shadow-root-widgets.md)                   | A shadow-root widget: a size ceiling, four host properties                           |
| [0045](0045-typescript-majors.md)                     | TypeScript 6 for both packages, 7 for React only, each checked in CI                 |
| [0046](0046-moved-content.md)                         | A stacked panel's content is one element, moved into the dialog and back             |

Adding one: next number, same four sections, a row here. Superseding one: leave the file,
add a line at its top pointing at the new number. The numbers are stable; the files are not
rewritten to match what the code later became — a decision that was reversed is more useful
than a decision that was edited.

The rows above are the one exception, because they are read as a description of the system
rather than as a record of a decision: a row says what the thing is **now**. So 0003's row
says 71 roles while the file it points at still says 48 in its own title and text, and that
is the rule working, not a mistake — the decision was the contract's shape, and the count is
what the shape has grown to.

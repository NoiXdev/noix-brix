#!/usr/bin/env bash
# The tarball proof: can a stranger consume the packed packages?
#
# This design system ships source, not a build (ADR 0002), so the `exports` map and each
# package's `files` ARE the public API. Nothing inside the workspace can check that, because
# the workspace resolves everything through links. This script leaves the workspace on
# purpose: it packs the four packages, installs the TARBALLS into a throwaway Vite + Vue
# + Tailwind application in the system temp area, and builds it.
#
# It opens every door the four `exports` maps declare, which is what "the public surface"
# means when a package ships source:
#   @noix-dev/brix-vue                           the component barrel (a Button, a Badge, a Dialog, a TimePicker,
#                                        and fourteen of the data table's parts, each imported and used once)
#   @noix-dev/brix-vue/date-picker              the three date families, one subpath each: the doors that
#   @noix-dev/brix-vue/date-range-picker        carry `@internationalized/date` (ADR 0014)
#   @noix-dev/brix-vue/date-time-picker
#   @noix-dev/brix-vue/calendar-view            the calendar view: a door because it IMPORTS the date
#                                        picker's calendar, as the range picker does
#   @noix-dev/brix-vue/month-navigator          the month navigator: a door for the calendar view's reason
#   @noix-dev/brix-vue/gantt-chart              the Gantt chart: a door for the calendar view's reason
#   @noix-dev/brix-vue/recurrence-field         the recurrence field: a door because its last date is a
#                                        DatePicker, which carries the date library
#   @noix-dev/brix-vue/rule-builder             the rule builder: a door because a date rule's value is a
#                                        DatePicker, for the recurrence field's reason
#   @noix-dev/brix-vue/workflow-builder         the workflow builder: a door because its conditions are the
#                                        rule builder, for the same reason
#   @noix-dev/brix-vue/image-crop-dialog        the cropper dialog and the image field built on it: the
#   @noix-dev/brix-vue/image-upload             doors that carry `cropperjs` (ADR 0014)
#   @noix-dev/brix-vue/qr-code                  the QR code: the door that carries `uqr`, loaded with
#                                        `import()` from one private module (ADR 0036)
#   @noix-dev/brix-vue/location-map             the map: the door that carries `leaflet`, loaded with
#                                        `import()` from one private module (ADR 0014)
#   @noix-dev/brix-vue/point-map                the map of many points: a second door on `leaflet`,
#                                        loaded through the location map's private loader
#   @noix-dev/brix-vue/icons                    the glyphs the components draw, for an application's
#                                        own markup: a door with no library, so the barrel stays
#                                        free of them (ADR 0013's amendment of 2026-12-26)
#   @noix-dev/brix-vue/chart                    the two bar charts: the door that carries `chart.js` and
#                                        `vue-chartjs`, and reaches `@noix-dev/brix-tokens` at run
#                                        time through its `dependencies` entry, as the barrel does
#                                        through `Badge`, `Chip` and `lib/toneColour.ts`
#   @noix-dev/brix-vue/code-editor              the two editors, one subpath each: the doors that carry the
#   @noix-dev/brix-vue/rich-editor              fourteen editor packages (six CodeMirror and Lezer, eight tiptap),
#   @noix-dev/brix-vue/comment-composer         the comment composer: behind a door because it IMPORTS
#                                       the rich editor's family, not because it carries a
#                                       library itself — as ImageUpload does for the cropper
#   @noix-dev/brix-vue/chat-composer            the chat composer: behind a door for the comment
#                                       composer's reason
#                                        every one of them an optional peer (ADR 0014)
#   @noix-dev/brix-vue/styles.css                the Tailwind source declaration
#   @noix-dev/brix-core                      the barrel (through ./appearance's twin below)
#   @noix-dev/brix-core/appearance           the appearance helpers
#   @noix-dev/brix-core/catalogues/*.json    a label catalogue — a glob, and the one kind of entry
#                                        a `files` list drops without anything else noticing
#   @noix-dev/brix-tokens                    the token CSS
#   @noix-dev/brix-tokens/themes/*.css       a theme stylesheet
#   @noix-dev/brix-tokens/fonts.css          the optional font shortcut
#   @noix-dev/brix-tokens/wiring.css         the wiring without Tailwind's entry or the page rules,
#                                        for a page someone else owns, and
#   @noix-dev/brix-tokens/shadow.css         Tailwind's custom properties for a shadow root: both
#                                        opened by the application of section 12
#   @noix-dev/brix-tokens/host.css           the host page's four properties, mapped to roles inside
#                                        a widget's root: opened by the widgets of section 12a
#   @noix-dev/brix-tokens/contrast           the shared colour maths
#   @noix-dev/brix-tokens/contract.json      the role contract (read by the theme check below)
#   @noix-dev/brix-tokens/themes/registry.json  the registered themes
#   @noix-dev/brix-tokens/theme-check        `checkTheme`, run on the packed graphite stylesheet
#   @noix-dev/brix-tokens/accent             `accentRoles`, `accentCss` and `accentGrounds`, bundled
#                                        in section 6's page and run there by Node on graphite's
#                                        grounds; `applyAccent` is bundled by section 12a's second
#                                        widget and run in jsdom, which shows where its sheet goes
#                                        and what its report reads, not how the accent is drawn
#   @noix-dev/brix-tokens/tone               `toneFromColour` and `toneGrounds`, bundled in the same
#                                        page and run there by Node; both barrels reach it too,
#                                        through a Badge drawn in a colour tone
#   @noix-dev/brix-react                     the React barrel: a Badge, a Button, the label provider and its hooks,
#                                        four families built on `radix-ui` (a Checkbox, a Dialog
#                                        holding a Select, a menu with one row) and three that
#                                        import no library of their own (a ConfirmDialog, a
#                                        ToastHost, a Pagination), a NavSidebar drawn from `items`
#                                        and a DataTable
#   @noix-dev/brix-react/image-crop-dialog   the React cropper dialog and the image field built on it:
#   @noix-dev/brix-react/image-upload        the doors that carry `cropperjs` (ADR 0014), as the Vue two do
#   @noix-dev/brix-react/qr-code             the QR code: the door that carries `uqr`, as the Vue one does
#   @noix-dev/brix-react/location-map        the map: the door that carries `leaflet`, as the Vue one does
#   @noix-dev/brix-react/point-map           the map of many points, the same peer, as the Vue one does
#   @noix-dev/brix-react/icons               the glyphs the components draw, as the Vue door does
#   @noix-dev/brix-react/chart               the two bar charts: the door that carries `chart.js`, and
#                                        reaches `@noix-dev/brix-tokens` at run time, as the barrel
#                                        does through `Badge`, `Chip` and `lib/toneColour.ts`
#   @noix-dev/brix-react/code-editor         the two editors, one subpath each: the doors that carry
#   @noix-dev/brix-react/rich-editor         fourteen editor packages (six CodeMirror and Lezer, eight tiptap)
#   @noix-dev/brix-react/comment-composer    the comment composer: behind a door because it IMPORTS
#                                        the rich editor's family, as the Vue door is
#   @noix-dev/brix-react/chat-composer       the chat composer: behind a door for the comment
#                                        composer's reason, as the Vue door is
#   @noix-dev/brix-react/date-picker         the three date families, one subpath each: the doors
#   @noix-dev/brix-react/date-range-picker   that carry `react-aria`, `react-stately` and
#   @noix-dev/brix-react/date-time-picker    `@internationalized/date` (ADR 0014), as the Vue three
#                                        are doors for the date library alone
#   @noix-dev/brix-react/calendar-view       the calendar view, a door for what it imports, as in Vue
#   @noix-dev/brix-react/month-navigator     the month navigator, a door for the same reason
#   @noix-dev/brix-react/gantt-chart         the Gantt chart, a door for the same reason
#   @noix-dev/brix-react/recurrence-field    the recurrence field, a door for what it imports, as in Vue
#   @noix-dev/brix-react/rule-builder        the rule builder, a door for what it imports, as in Vue
#   @noix-dev/brix-react/workflow-builder    the workflow builder, a door for what it imports, as in Vue
#   @noix-dev/brix-react/styles.css          its Tailwind source declaration
# The one entry left: `./package.json`, in all four. Nothing imports it — a resolver reads it
# — so there is no door here to open.
#
# A build that succeeds while emitting no utility CSS would pass and still fail a user, so
# it also asserts that the built CSS holds utilities only a brix component could have put
# there. Exit 0 means all of that held. Anything else is a failure and the directory is
# kept, with its path printed, so the failure can be inspected.
#
# The same first application is then served by Vite's dev server (section 5b), which is the
# road a stranger takes first and a different one from the build: the barrel is pre-bundled by
# the dependency optimizer rather than by Rollup. The server binds 127.0.0.1 on a port the
# system reports free, fails rather than moving to another (`--strictPort`), and is asked for
# the page, the entry module, the optimized barrel and two of its `.vue` modules. Every server
# the proof starts runs in a process group of its own and is stopped with that group on
# success, on failure and on interruption (see `start_server` and `stop_servers`), and its
# answers are trusted only while a process of that group is what listens on the port
# (`wait_for_http`).
#
# A SECOND application then installs `@noix-dev/brix-tokens` alone, with no `typescript`
# anywhere, and imports `./contrast` from it. That scenario exists to answer one question
# with a build rather than with an argument: @noix-dev/brix-vue declares `typescript` as a peer
# because @vue/compiler-sfc resolves the components' imported prop types through it, and
# every package here ships `.ts` through its `exports` map, so it is not obvious whether a
# plain `.ts` module needs the same declaration. It does not — esbuild transpiles it — and
# this scenario is what keeps that answer true. It also opens the three subpaths a consumer's
# own theme check rests on (`./contract.json`, `./themes/registry.json`, `./theme-check`) and
# RUNS the check: `./theme-check` is `.ts` and Node does not run TypeScript from `node_modules`,
# so the check is bundled for Node by Vite's SSR build and executed on the packed graphite
# stylesheet, read from the install, and must report `ok`.
#
# A THIRD application is the one ADR 0014's whole argument rests on: it installs the packages
# WITHOUT `cropperjs`, imports `Button` from the root barrel and no subpath door, and proves two
# different things, which the summary at the end names separately:
#   - THE INSTALL: `cropperjs` is genuinely not in that application (asserted, in the install and
#     in the store), and the build passes. That is what a consumer who never renders a cropper
#     gets, and it is the half the date library could not give: `reka-ui` depends on
#     `@internationalized/date`, so it is always installed, and `cropperjs` is in nobody's tree
#     unless they ask for it. It is NOT what catches a barrel that reaches the cropper: measured by
#     exporting `image-crop-dialog` from the barrel on purpose, this build still PASSED (nothing
#     renders the dialog, and the bundle held no trace of it), exactly as the date
#     measurement in section 7 found.
#   - THE MODULE GRAPH: no module of @noix-dev/brix-vue imports `@internationalized/date`, and no module
#     of either cropper family, nor `cropperjs`, is in the graph at all. This is the check that
#     fails on that same regression, for the date library and for the cropper alike.
# Section 7 says what the date measurement showed and why that check is on the module graph.
#
# A FOURTH application is the one the React package rests on: Vite with `@vitejs/plugin-react`
# and `@tailwindcss/vite` and NOTHING else, installing the four tarballs with `react`,
# `react-dom` and `typescript`. It renders `Badge`, `Button` and an `Input` inside a `FormField`, within
# `UiLabelsProvider`, and a `Checkbox`, a `Dialog` holding a `Select` and a `MenuRoot` with one
# `MenuItem`, the families that wrap `radix-ui` (ADR 0023), and a `ConfirmDialog`, a `ToastHost` and a
# `Pagination`, three families that import no library of their own, and a `NavSidebar` drawn from
# `items` and a `DataTable`, and must build with no further configuration (no `optimizeDeps`, no `ssr.noExternal`, no plugin `include`): the
# package ships `.tsx` source out of `node_modules`, and whether a stranger's bundler compiles
# it unaided is exactly what this build answers. It asserts the emitted CSS holds a utility only
# the Badge source writes, one only the Button source writes and one each only the `FormField` and
# `Input` sources write, that the bundle carries both of those two, that it carries each of the
# four primitive families and the library under them, that it carries each of the three composing
# families, that it carries the navigation column and the data table, that it carries both
# cropper families through their two subpath doors and `cropperjs` through them, that it carries
# the four families (five components) behind the chart, editor and comment doors and their fifteen
# libraries through them, that it carries the three date families (four components) through their
# doors and the three date libraries through them, with ONE installed copy of the date library and
# of `react-stately`, and that no Vue package is installed and no Vue runtime name is emitted.
#
# A FIFTH installs `@noix-dev/brix-core` alone, with no framework plugin, asserts that neither
# `vue` nor `react` nor `radix-ui` is in the install, and imports `mergeUiLabels`, `toast` and `applyThemeName`
# from the barrel. It is the proof that the core is framework-free (ADR 0020).
#
# A SIXTH is the third one's React twin: the fourth application's manifest WITHOUT `cropperjs`, a
# page that imports `Button` from the React barrel and no subpath door, and the same two proofs,
# which the summary names separately:
#   - THE INSTALL: `cropperjs` and every `@cropper/*` package are genuinely not in that application
#     (asserted, in the install and in the store), and the build passes. That is what a React
#     consumer who never renders a cropper gets. It is NOT what catches a barrel that reaches the
#     cropper: measured by exporting `ImageCropDialog` from the React barrel on purpose, the same
#     build with the graph check taken out still PASSED, and its bundle held no trace of the
#     family or the library (it was byte for byte the clean one).
#   - THE MODULE GRAPH: no module of either React cropper family, nor `cropperjs`, nor a
#     `@cropper/*` package, nor the optional-peer stand-in, is in the graph at all. This is the
#     check that fails on that regression, and it names the module.
# The same application holds the React package's four other doors the same two ways: its manifest
# also drops the fifteen chart and editor libraries (`chart.js`, `codemirror`, four `@codemirror/*`,
# `@lezer/highlight` and eight `@tiptap/*`, the code editor's lint and the rich editor's five
# preset libraries among them), whose scopes are asserted absent, and its graph check
# also fails on a module of the chart, code-editor or rich-editor family, on the comment
# composer's two modules, and on any of those libraries or their optional-peer stand-ins.
# Measured by exporting `RichEditor`, and then `CommentComposer`, from the React barrel on purpose:
# every check before the bare build stayed green (the React application's witnesses included),
# the install half passed, and the graph check failed and named the rich editor's four modules
# (with the composer's two ahead of them, the second time) and the three tiptap stand-ins. Unlike
# the cropper, the build did NOT pass with the graph check taken out: the family imports a NAMED
# binding (`Editor`) from `@tiptap/core`, and Rollup refuses a named import from the stand-in, so
# for tiptap the build fails on its own as well. The graph check is still the one that names what
# leaked, and the one that holds a library imported by default or only for its side effects.
# And the three date doors the same two ways: the manifest drops `react-aria`, `react-stately` and
# `@internationalized/date`, which are asserted absent with their whole scope (the opposite of the
# third application, where `reka-ui` brings the date library to every Vue consumer: in a React
# tree nothing else brings it), and the graph check also fails on a module of the three date
# directories and on any of the three libraries or their stand-ins. Measured by exporting
# `DatePicker`, and then `DateRangePicker`, from the React barrel on purpose: every check before
# the bare build stayed green, the install half passed, and the INSTALL-AND-BUILD failed on its
# own, as tiptap's does and unlike the cropper's: the calendar imports named bindings statically
# (`parseDate` first) and Rollup refuses them from the stand-in. The graph check failed with it
# and named the family's modules (`DatePicker.tsx`, or `DateRangePicker.tsx` the second time, then
# the date-picker directory's `CalendarPanel.tsx`, `DateField.tsx`, `useDateField.ts` and
# `dateFieldGuard.tsx`) and four stand-ins: `@internationalized/date`, `react-aria/I18nProvider`,
# `react-aria/useCalendar` and `react-stately/useCalendarState`. `DateRangePicker` reaches the
# libraries only through `../date-picker`, and the check caught it there all the same.
# And the QR code door, in this application and in the third: neither manifest has `uqr` (asserted
# absent from the install), and both graph checks fail on a module of `qr-code/`, on `uqr`, and on
# its stand-in (ADR 0036). Measured on 2026-12-14 by exporting `QrCode` from the Vue barrel, and
# then from the React barrel, on purpose. Every check before the bare build stayed green, and the
# graph check raised the build's first error. It named the family's modules and the stand-in
# `__vite-optional-peer-dep:uqr:<package>:false`. No run was made with the check taken out.
# And the map door, the same shape: neither manifest has `leaflet`, and both graph checks fail on a
# module of `location-map/`, on `leaflet`, and on its stand-in (ADR 0014's amendment of 2026-12-20).
# Written on 2026-12-20 and NOT RUN: no regression run was made for it, and no run of this proof at
# all.
#
# A TENTH (section 12a) installs the three Vue-side tarballs once and builds two custom elements,
# each its own build, and a host page with its own Tailwind 4: the first element's gzipped
# JavaScript and its stylesheet are each held to a ceiling, each element's stylesheet is read for
# what crosses a root, and both elements are run on the host page in jsdom, taken from the
# repository's own dev dependencies (ADR 0044).
#
# Before the ELEVENTH (section 12b), two Vue applications without Node's types type-check with
# `strictTemplates`, one importing the barrel and one only the QR code's door, each with a template
# of its own, and fail on any error their `vue-tsc` reports (ADR 0037). The barrel's is checked
# again without `strictTemplates`, with bindings a consumer wrote before the attributes were typed.
#
# An ELEVENTH is a Nuxt 4 application with server rendering (section 13), installing the three
# Vue-side tarballs. It is built with `nuxt build`, served by its built server on a free port,
# and asked for its page: the barrel families and two covered doors must be in the server's
# markup, with German from the provided language and the label catalogue, the client-only chart
# must not be, and the component classes must be in the built CSS. The same application is then
# served by `nuxt dev`, told to fail rather than move ports, and its page, page module and
# optimized modules must answer 200 with nothing wrong in its log.
#
# A TWELFTH and a THIRTEENTH (section 14) are one Vue and one React application from the tarballs
# that render a label provider with one inline override and the toast host, and nothing else that
# reads a label. Their built JavaScript must hold the toast's own English default and neither of
# two defaults written only for families they do not draw (the cron field's, the calendar view's):
# a family's labels reach a bundle without the whole table of defaults.
#
# Not part of `pnpm test`: it installs and builds a whole application. Run it with
# `pnpm proof` at the end of every slice.
set -euo pipefail

REPO="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
WORK="$(mktemp -d "${TMPDIR:-/tmp}/brix-proof.XXXXXX")"
OK=0
# The background servers this run started (see `start_server`), set before the EXIT trap reads them.
SERVER_PIDS=()
SERVER_NAMES=()
SERVER_PORTS=()

cleanup() {
    stop_servers
    if [ "$OK" = 1 ]; then
        rm -rf "$WORK"
    else
        echo "" >&2
        echo "PROOF FAILED. The throwaway application is kept for inspection:" >&2
        echo "  $WORK" >&2
    fi
}
# An interruption exits, and the exit runs `cleanup` through the EXIT trap: one path, so a server
# is stopped once whether the run passes, fails or is stopped by INT or TERM. A server runs in a
# process group of its own (below), so the terminal's Ctrl-C does not reach it: this trap does.
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

fail() {
    echo "PROOF FAILED: $*" >&2
    exit 1
}

step() { echo "==> $*"; }

# Background servers. Every server is started in a process group of its own, and stopped by
# signalling that whole group, which reaches every process it forked (a package manager's shim,
# Node, the bundler's esbuild service) without walking the tree. The group comes from bash's job
# control: with `set -m` on while a job is started, bash makes the job the leader of a new group
# whose id is its pid, on any platform bash runs on. That matters because macOS has no `setsid`
# binary, and a `pkill -P` walk down the tree misses a child whose parent has already exited.
# A process that leaves the group on purpose (a daemon calling setsid itself) escapes; none of
# the servers started here does. `stop_servers` empties the list, so a second call is a no-op.

# Prints a port the system reports as free on 127.0.0.1, by listening on port 0 and closing.
free_port() {
    node -e "const s=require('net').createServer();s.listen(0,'127.0.0.1',()=>{console.log(s.address().port);s.close()})"
}

# start_server <name> <dir> <port> <command...>: runs the command in <dir>, in the background and
# in its own process group, with its output in $WORK/server-<name>.log. The command must bind
# 127.0.0.1:<port> and fail rather than move to another port. A port that already answers is
# refused here; a stranger that binds the port after this check is caught by `wait_for_http`,
# which trusts an answer only once the server's own group is what listens on the port.
start_server() {
    local name="$1" dir="$2" port="$3" pid
    shift 3
    command -v lsof >/dev/null ||
        fail "$name: lsof is not installed, and without it no answer on port $port can be told apart from a stranger's"
    if (exec 3<>"/dev/tcp/127.0.0.1/$port") 2>/dev/null; then
        fail "$name: port $port on 127.0.0.1 is already taken, before the server was started"
    fi
    set -m
    (cd "$dir" && exec "$@") </dev/null >"$WORK/server-$name.log" 2>&1 &
    pid=$!
    set +m
    SERVER_PIDS+=("$pid")
    SERVER_NAMES+=("$name")
    SERVER_PORTS+=("$port")
    echo "$name: started in process group $pid on 127.0.0.1:$port (log: $WORK/server-$name.log)"
}

# Prints the log of the server listening on the URL's port, or of every server if none matches.
print_server_log() {
    local url="$1" i shown=0
    for ((i = 0; i < ${#SERVER_PIDS[@]}; i++)); do
        case "$url" in
        *":${SERVER_PORTS[$i]}/"* | *":${SERVER_PORTS[$i]}") ;;
        *) continue ;;
        esac
        echo "--- log of ${SERVER_NAMES[$i]} ---" >&2
        cat "$WORK/server-${SERVER_NAMES[$i]}.log" >&2 || true
        shown=1
    done
    if [ "$shown" = 0 ]; then
        for ((i = 0; i < ${#SERVER_PIDS[@]}; i++)); do
            echo "--- log of ${SERVER_NAMES[$i]} ---" >&2
            cat "$WORK/server-${SERVER_NAMES[$i]}.log" >&2 || true
        done
    fi
}

# server_index <url>: prints the index of the started server whose port the URL names, or
# nothing when no started server owns that port.
server_index() {
    local url="$1" i
    for ((i = 0; i < ${#SERVER_PIDS[@]}; i++)); do
        case "$url" in
        *":${SERVER_PORTS[$i]}/"* | *":${SERVER_PORTS[$i]}") echo "$i" && return 0 ;;
        esac
    done
}

# listens_in_group <port> <group>: succeeds when at least one process listens on the TCP port and
# every process that does belongs to the process group, so a stranger listening beside the server
# (on another address of the same port) fails it as well as one listening in its place. On Linux,
# lsof without root lists no other user's sockets; a stranger of another user then goes unseen,
# which is acceptable here because the run starts nothing as root and the CI runner has one user.
listens_in_group() {
    local port="$1" group="$2" pids pid found=0
    pids="$(lsof -nP -iTCP:"$port" -sTCP:LISTEN -t 2>/dev/null || true)"
    for pid in $pids; do
        [ "$(ps -o pgid= -p "$pid" 2>/dev/null | tr -d ' ')" = "$group" ] || return 1
        found=1
    done
    [ "$found" = 1 ]
}

# wait_for_http <url> <seconds>: polls until the URL answers with any HTTP status, and trusts that
# answer only when it came from the started server that owns the URL's port: that server's group
# must still be alive and every process listening on the port must belong to it. A URL whose port
# no started server owns fails at once, so a typo cannot pass on anyone's answer. Fails, with the
# server's log, on the timeout, as soon as the server has exited (a server told not to move ports
# exits when its port is taken), and when the answer came from a process outside its group (a
# stranger that bound the port after `start_server` checked it, while the server was still
# starting).
wait_for_http() {
    local url="$1" seconds="$2" deadline code i
    i="$(server_index "$url")"
    [ -n "$i" ] || fail "no server this run started listens on the port of $url"
    deadline=$(($(date +%s) + seconds))
    while :; do
        if ! kill -0 "${SERVER_PIDS[$i]}" 2>/dev/null; then
            print_server_log "$url"
            fail "${SERVER_NAMES[$i]} exited before $url answered"
        fi
        code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 "$url" || true)"
        if [ -n "$code" ] && [ "$code" != 000 ]; then
            if listens_in_group "${SERVER_PORTS[$i]}" "${SERVER_PIDS[$i]}" &&
                kill -0 "${SERVER_PIDS[$i]}" 2>/dev/null; then
                return 0
            fi
            print_server_log "$url"
            echo "--- listeners on port ${SERVER_PORTS[$i]} ---" >&2
            lsof -nP -iTCP:"${SERVER_PORTS[$i]}" -sTCP:LISTEN >&2 || true
            fail "$url answered, but not from ${SERVER_NAMES[$i]} (process group ${SERVER_PIDS[$i]}): another process holds the port"
        fi
        if [ "$(date +%s)" -ge "$deadline" ]; then
            print_server_log "$url"
            fail "$url did not answer within ${seconds}s"
        fi
        sleep 0.5
    done
}

# settle_log <file> <quiet> <limit>: returns once the file has not grown for <quiet> seconds, or
# after <limit> seconds in all, whichever comes first. Never fails: what follows reads the log.
settle_log() {
    local file="$1" quiet="$2" limit="$3" size last start still=0
    start="$(date +%s)"
    last="$(wc -c <"$file" | tr -d ' ')"
    while [ "$still" -lt $((quiet * 2)) ] && [ $(($(date +%s) - start)) -lt "$limit" ]; do
        sleep 0.5
        size="$(wc -c <"$file" | tr -d ' ')"
        if [ "$size" = "$last" ]; then still=$((still + 1)); else still=0 last="$size"; fi
    done
}

# stop_servers: TERM to every started group, KILL to any group still there after five seconds.
# Never fails, since it runs inside the EXIT trap.
stop_servers() {
    local i pid tries
    for ((i = 0; i < ${#SERVER_PIDS[@]}; i++)); do
        kill -TERM -- "-${SERVER_PIDS[$i]}" 2>/dev/null || true
    done
    for ((i = 0; i < ${#SERVER_PIDS[@]}; i++)); do
        pid="${SERVER_PIDS[$i]}"
        tries=0
        while kill -0 -- "-$pid" 2>/dev/null && [ "$tries" -lt 50 ]; do
            sleep 0.1
            tries=$((tries + 1))
        done
        kill -KILL -- "-$pid" 2>/dev/null || true
        wait "$pid" 2>/dev/null || true
        echo "${SERVER_NAMES[$i]}: stopped (process group $pid)"
    done
    SERVER_PIDS=()
    SERVER_NAMES=()
    SERVER_PORTS=()
}

# Every throwaway application names the repository's own package manager, read from the root
# manifest at run time. Without it a directory outside the repository runs whatever pnpm the
# machine has, and a newer major no longer reads `pnpm.overrides` from package.json: the pins
# below would be ignored and core and tokens could arrive from the registry rather than from the
# tarballs, which would make the whole proof about someone else's packages.
PACKAGE_MANAGER="$(node -p "require('$REPO/package.json').packageManager")"
case "$PACKAGE_MANAGER" in
pnpm@*) ;;
*) fail "the root package.json names no pnpm packageManager (read: '$PACKAGE_MANAGER')" ;;
esac

# Asserts, after an install, that the application runs the pinned pnpm and that every copy of
# core and tokens in its store came from a tarball (`file:`), never from the registry. Called for
# each application whose manifest carries the overrides.
assert_tarball_pins() {
    local dir="$1" used entry found
    used="$(cd "$dir" && pnpm --version)"
    [ "pnpm@$used" = "$PACKAGE_MANAGER" ] ||
        fail "$(basename "$dir") ran pnpm $used, not the repository's $PACKAGE_MANAGER"
    for pkg in brix-core brix-tokens; do
        found=0
        for entry in "$dir"/node_modules/.pnpm/@noix-dev+"$pkg"@*; do
            [ -e "$entry" ] || continue
            found=1
            case "$(basename "$entry")" in
            "@noix-dev+$pkg@file+"*) ;;
            *) fail "$(basename "$dir") installed $(basename "$entry"), not the tarball: pnpm.overrides was not applied" ;;
            esac
        done
        [ "$found" = 1 ] || fail "$(basename "$dir") has no @noix-dev/$pkg in its store"
    done
    echo "$(basename "$dir"): pnpm $used; core and tokens from the tarballs:"
    (cd "$dir/node_modules/.pnpm" && ls -d @noix-dev+brix-core@* @noix-dev+brix-tokens@* | sed 's/^/  /')
}

# Asserts that an application's install holds exactly one copy of `@floating-ui/dom`. The core
# wraps that library's shared platform for a portal target said to be turned (ADR 0030's amendment
# of 2026-12-20), and the engines (reka-ui through `@floating-ui/vue`, `radix-ui` through
# `@floating-ui/react-dom`) place their panels with it: a second copy would leave the engines on a
# platform the core never wrapped, and every turned panel would be placed as though nothing were
# turned, with no error anywhere. One copy holds while the core's range and the engines' meet.
assert_one_positioning_library() {
    local dir="$1" copies=() found
    for found in "$dir"/node_modules/.pnpm/@floating-ui+dom@*; do
        if [ -e "$found" ]; then copies+=("$(basename "$found")"); fi
    done
    [ "${#copies[@]}" = 1 ] ||
        fail "$(basename "$dir") holds ${#copies[@]} copies of @floating-ui/dom, not one: the core's turned-target wrapper would miss the engines' copy"
    echo "$(basename "$dir"): one copy of @floating-ui/dom (${copies[0]})"
}

TARBALLS="$WORK/tarballs"
APP="$WORK/app"
mkdir -p "$TARBALLS" "$APP/src"

# 1. Pack. `pnpm pack` rewrites `workspace:*` to the real version, as a publish would.
# The libraries the editor doors load with import() only for a prop (the rich editor's five
# presets, the code editor's diagnostics), and a string each writes (see the editor witnesses).
# The lint library's is its gutter marker's class, which only `lintGutter` writes and only the
# family's diagnostics path reaches: `codemirror`'s `basicSetup` imports the library's keymap, and
# through it the panel, so the panel's `cm-diagnosticText` is in any code editor's bundle.
PRESET_LIBRARY_WITNESSES=(
    '@tiptap/extension-mention|mentionSuggestionChar'
    '@tiptap/suggestion|data-decoration-content'
    '@tiptap/extension-table|preserveCellSelectionOnContextMenu'
    '@tiptap/extension-image|alwaysPreserveAspectRatio'
    '@tiptap/pm|overlong_rowspan'
    '@codemirror/lint|cm-lint-marker cm-lint-marker-'
)
PRESET_PACKAGES=(@tiptap/extension-mention @tiptap/suggestion @tiptap/extension-table @tiptap/extension-image)

step "packing the four packages"
for dir in core tokens vue react; do
    (cd "$REPO/packages/$dir" && pnpm pack --pack-destination "$TARBALLS" >/dev/null) ||
        fail "pnpm pack failed in packages/$dir"
done
CORE_TGZ="$(ls "$TARBALLS"/noix-dev-brix-core-*.tgz)"
TOKENS_TGZ="$(ls "$TARBALLS"/noix-dev-brix-tokens-*.tgz)"
VUE_TGZ="$(ls "$TARBALLS"/noix-dev-brix-vue-*.tgz)"
REACT_TGZ="$(ls "$TARBALLS"/noix-dev-brix-react-*.tgz)"
ls -l "$TARBALLS"

# The override below would swallow an unrewritten `workspace:*` in a packed manifest, so
# check the manifests themselves.
for tgz in "$CORE_TGZ" "$TOKENS_TGZ" "$VUE_TGZ" "$REACT_TGZ"; do
    if tar -xOzf "$tgz" package/package.json | python3 -c '
import json, sys
m = json.load(sys.stdin)
bad = [f"{k}: {n}@{v}" for k in ("dependencies", "devDependencies", "peerDependencies", "optionalDependencies")
       for n, v in m.get(k, {}).items() if v.startswith(("workspace:", "link:"))]
print("\n".join(bad)); sys.exit(1 if bad else 0)'; then :; else
        fail "$(basename "$tgz") has an unrewritten workspace:/link: specifier (listed above)"
    fi
done

# The chart door imports `@noix-dev/brix-tokens/canvasColor` at run time, and the install below
# cannot tell whether the package declared that: the application names tokens itself and the
# package manager hoists it where the package can find it (measured: removing the entry left the
# build green). So the declaration is asserted on the packed manifest, where it can be seen.
tar -xOzf "$VUE_TGZ" package/package.json | python3 -c '
import json, sys
m = json.load(sys.stdin)
sys.exit(0 if "@noix-dev/brix-tokens" in m.get("dependencies", {}) else 1)' ||
    fail "the packed @noix-dev/brix-vue does not declare @noix-dev/brix-tokens in dependencies, and its chart door imports it"
# The React chart door imports the same module, and its install cannot tell either, for the same
# reason: the React application below names tokens itself.
tar -xOzf "$REACT_TGZ" package/package.json | python3 -c '
import json, sys
m = json.load(sys.stdin)
sys.exit(0 if "@noix-dev/brix-tokens" in m.get("dependencies", {}) else 1)' ||
    fail "the packed @noix-dev/brix-react does not declare @noix-dev/brix-tokens in dependencies, and its chart door imports it"

# The suites live in `src` but must not ship.
for tgz in "$CORE_TGZ" "$TOKENS_TGZ" "$VUE_TGZ" "$REACT_TGZ"; do
    if tar -tzf "$tgz" | grep -E '\.test\.(ts|tsx|js)$' >/dev/null; then
        fail "$(basename "$tgz") contains test files"
    fi
    if tar -tzf "$tgz" | grep -E '/examples/' >/dev/null; then
        fail "$(basename "$tgz") contains examples"
    fi
done
# The catalogue slices (`src/catalogues/<lang>/<family>.json`) ship beside the whole catalogues:
# one directory further down than the glob's first use, so a `files` list could drop them alone.
# Not `grep -q`: it exits at the first match, GNU tar then dies of the closed pipe, and under
# `pipefail` a slice that IS there reads as missing (the release runner, not bsdtar on a Mac).
for slice in de/toast.json en/toast.json fr/toast.json nl/toast.json pl/toast.json ro/toast.json \
    de/cron-field.json; do
    tar -tzf "$CORE_TGZ" | grep -xF "package/src/catalogues/$slice" >/dev/null ||
        fail "$(basename "$CORE_TGZ") lacks the catalogue slice src/catalogues/$slice"
done
# And every whole catalogue, the French, the Dutch, the Polish and the Romanian one included.
for whole in de.json en.json fr.json nl.json pl.json ro.json; do
    tar -tzf "$CORE_TGZ" | grep -xF "package/src/catalogues/$whole" >/dev/null ||
        fail "$(basename "$CORE_TGZ") lacks the catalogue src/catalogues/$whole"
done

# 2. Scaffold. Versions follow the playground's, which is what the repository tests with.
# `typescript` is deliberately NOT listed: @noix-dev/brix-vue declares it as a peer dependency
# (the Vue compiler resolves the components' imported prop types through it), and the
# install must pull it in from that declaration or the build fails. Listing it here would
# mask the declaration. Step 6 below is the other half of that: the same door opened
# without any Vue component in the way, to show where the declaration is and is not needed.
cat >"$APP/package.json" <<JSON
{
  "name": "brix-proof-app",
  "version": "0.0.0",
  "private": true,
  "packageManager": "$PACKAGE_MANAGER",
  "type": "module",
  "scripts": { "build": "vite build" },
  "dependencies": {
    "@noix-dev/brix-vue": "file:$VUE_TGZ",
    "@noix-dev/brix-core": "file:$CORE_TGZ",
    "@noix-dev/brix-tokens": "file:$TOKENS_TGZ",
    "@internationalized/date": "^3.12.4",
    "@codemirror/language": "^6.13.1",
    "@codemirror/lint": "^6.9.8",
    "@codemirror/state": "^6.7.6",
    "@codemirror/view": "^6.44.2",
    "@lezer/highlight": "^1.2.5",
    "@tiptap/extension-image": "^3.35.1",
    "@tiptap/extension-link": "^3.35.1",
    "@tiptap/extension-mention": "^3.35.1",
    "@tiptap/extension-table": "^3.35.1",
    "@tiptap/pm": "^3.35.1",
    "@tiptap/starter-kit": "^3.35.1",
    "@tiptap/suggestion": "^3.35.1",
    "@tiptap/vue-3": "^3.35.1",
    "chart.js": "^4.6.1",
    "codemirror": "^6.0.2",
    "cropperjs": "^2.3.1",
    "leaflet": "^1.9.4",
    "uqr": "^0.1.3",
    "vue-chartjs": "^5.3.4",
    "vue": "^3.5.44"
  },
  "devDependencies": {
    "@tailwindcss/vite": "^4.3.4",
    "@vitejs/plugin-vue": "^6.0.10",
    "tailwindcss": "^4.3.4",
    "vite": "^7.3.7"
  },
  "pnpm": {
    "overrides": { "@noix-dev/brix-core": "file:$CORE_TGZ", "@noix-dev/brix-tokens": "file:$TOKENS_TGZ" }
  }
}
JSON

cat >"$APP/vite.config.js" <<'JS'
import tailwindcss from '@tailwindcss/vite';
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

export default defineConfig({ plugins: [vue(), tailwindcss()] });
JS

cat >"$APP/index.html" <<'HTML'
<!doctype html>
<html lang="en">
    <head><meta charset="UTF-8" /><title>proof</title></head>
    <body><div id="app"></div><script type="module" src="/src/main.js"></script></body>
</html>
HTML

# All three stylesheet lines in ONE file: see the header of @noix-dev/brix-vue/styles.css. The
# optional font shortcut comes FIRST: it is one remote `@import`, and after the other lines the
# build warns that an `@import` must precede all other rules and drops it, so the fonts are lost
# with a green build (measured; the assertions in step 5 hold both halves).
cat >"$APP/src/styles.css" <<'CSS'
/* The optional font shortcut, which no other line pulls in: index.css deliberately does not
   import it (see its own header), so this subpath is only ever reached by name. */
@import '@noix-dev/brix-tokens/fonts.css';
@import '@noix-dev/brix-tokens';
@import '@noix-dev/brix-tokens/themes/kingfisher.css';
@import '@noix-dev/brix-vue/styles.css';
CSS

cat >"$APP/src/main.js" <<'JS'
import { createApp, h } from 'vue';
import {
    Badge,
    Button,
    Dialog,
    ColumnMenu,
    ExpandCaret,
    PINNED_CELL,
    PINNED_CELL_HOVER_WASH,
    PINNED_CELL_SELECTED_WASH,
    PINNED_CELL_WASH,
    RadarChart,
    SearchSelect,
    SortableHead,
    Switch,
    Tabs,
    TableLoadingRow,
    TableProgressRow,
    TimePicker,
    headSelection,
    isRowActivationTarget,
    nextSort,
    withPageSelected,
    withRowSelected,
} from '@noix-dev/brix-vue';
// The three date families, through their own subpaths: the one place the proof opens ADR 0014's
// doors. `@internationalized/date` is installed in this application (it is a declared
// dependency above); the scenario at the end does not declare it.
import { DatePicker } from '@noix-dev/brix-vue/date-picker';
import { DateRangePicker } from '@noix-dev/brix-vue/date-range-picker';
import { DateTimePicker } from '@noix-dev/brix-vue/date-time-picker';
// The calendar view reaches the date library only through the date picker's calendar.
import { CalendarView } from '@noix-dev/brix-vue/calendar-view';
// The month navigator, a door for the same reason as the calendar view.
import { MonthNavigator } from '@noix-dev/brix-vue/month-navigator';
// The recurrence field, a door because its last date is the date picker.
import { RecurrenceField } from '@noix-dev/brix-vue/recurrence-field';
// The rule builder, a door because a date rule's value is the date picker.
import { RuleBuilder } from '@noix-dev/brix-vue/rule-builder';
import { GanttChart } from '@noix-dev/brix-vue/gantt-chart';
// The workflow builder, a door because its conditions are the rule builder.
import { WorkflowBuilder } from '@noix-dev/brix-vue/workflow-builder';
// The two cropper families, through their own subpaths: the doors that carry `cropperjs`, which
// is installed in this application (a declared dependency above); the scenario at the end does not
// declare it.
import { ImageCropDialog } from '@noix-dev/brix-vue/image-crop-dialog';
import { ImageUpload } from '@noix-dev/brix-vue/image-upload';
// The two bar charts, through their own subpath: the door that carries `chart.js` and
// `vue-chartjs`, installed in this application (declared above); the scenario at the end does not
// declare them. It also reaches `@noix-dev/brix-tokens/canvasColor` from inside the packed package, so
// a `dependencies` entry that did not survive `pnpm pack` fails this build and names the import.
import { BarChart, ComboChart, LineChart, ScatterChart, StackedBarChart } from '@noix-dev/brix-vue/chart';
// Both editors, through their own subpaths: the doors that carry the fourteen editor packages,
// installed in this application (declared above); the scenario at the end declares none of them.
// The code editor's door also lets out two values that are not components — the eight syntax role
// names and the extension built from them — so a `files` list that dropped `syntaxTheme.ts` would
// fail this build rather than a consumer's.
import { CodeEditor, SYNTAX_ROLES } from '@noix-dev/brix-vue/code-editor';
import { RichEditor } from '@noix-dev/brix-vue/rich-editor';
// The one door that carries no library of its own: it reaches tiptap only through the rich
// editor's family, which is exactly why exporting it from the barrel reddens `pnpm proof`.
import { CommentComposer } from '@noix-dev/brix-vue/comment-composer';
// The chat composer's door, the comment composer's kind: it reaches tiptap through the rich editor.
import { ChatComposer } from '@noix-dev/brix-vue/chat-composer';
// The QR code, through its own subpath: the door that carries `uqr`, installed in this application
// (declared above); the scenario at the end does not declare it. The family loads the generator
// with `import()`, so it arrives in a chunk of its own.
import { QrCode } from '@noix-dev/brix-vue/qr-code';
// The map, through its own subpath: the door that carries `leaflet`, installed in this application;
// the scenario at the end does not declare it. The family loads the library with `import()`.
import { LocationMap } from '@noix-dev/brix-vue/location-map';
import { PointMap } from '@noix-dev/brix-vue/point-map';
// One glyph through the icons door, which carries no library: the build proves the subpath
// resolves through the packed `exports` map and that `src/icons.ts` is in the tarball.
import { CheckIcon } from '@noix-dev/brix-vue/icons';
import { applyTableDensity } from '@noix-dev/brix-core/appearance';
// The label catalogue, through the ONE exports entry that is a glob. A glob is the entry a
// `files` list drops silently: `files: ["src"]` happens to carry it, and a narrower list that
// named the two `.ts` entry points would leave `exports` pointing at a file that is not in the
// tarball — which resolves to nothing and fails only in a consumer's build. German below
// because this is label *data*, the one carve-out in the repository's English rule.
import labels from '@noix-dev/brix-core/catalogues/de.json';
import { contrastRatio } from '@noix-dev/brix-tokens/contrast';
import './styles.css';

// Each door is used, not just imported, so a bundler cannot drop it before resolving it.
const ratio = contrastRatio('#000000', '#ffffff').toFixed(1);
createApp({
    render: () =>
        h('div', [
            h(Button, { variant: 'brand', onClick: () => applyTableDensity('compact', 'proof') }, () => 'Go'),
            h(Badge, null, () => `contrast ${ratio}`),
            // A colour tone: the barrel reaches `@noix-dev/brix-tokens/tone` at run time.
            h(Badge, { tone: { colour: '#f97316' }, dot: true }, () => 'Rental'),
            h('span', labels.close),
            // Two families ported in wave 2: a switch, and a search select that draws the
            // package's own internal glyphs. Used, not only imported, for the same reason as
            // the Button above — nothing in this file is ever run.
            h(Switch, { modelValue: true, 'aria-label': 'Collection' }),
            h(SearchSelect, { modelValue: null, options: [{ value: 1, label: 'Wheel truing' }] }),
            // And two from the overlay slice, one of each kind. `Dialog` is the first
            // **portaled** family the proof has carried: it teleports its scrim and panel to
            // the body through reka's own portal, and it reaches reka through two more hops
            // than anything above (`DialogRoot`, `DialogPortal`, `DialogOverlay`,
            // `DialogContent`, `DialogTitle`, `DialogDescription`) plus a module of its own
            // (`TOAST_HOST_ATTRIBUTE`). `Tabs` is the plain one beside it, with its own item
            // type. Each is used in the render function for the reason the Button above is: a
            // bundler cannot drop what is used before it has resolved it, so a hole in the
            // packed `exports` map or a missing `files` entry fails the build and names it.
            // Nothing here is *run* — see the note at the end of step 5.
            h(Dialog, { open: true, title: 'Book the bench', 'onUpdate:open': () => {} }, () => 'Thursday'),
            h(DatePicker, { modelValue: '2026-11-27', 'aria-label': 'Due date' }),
            h(DateRangePicker, { from: '2026-11-01', to: '2026-11-30', 'aria-label': 'Period' }),
            h(DateTimePicker, { modelValue: '2026-11-27T09:30', 'aria-label': 'Appointment' }),
            h(CalendarView, { events: [{ id: 1, title: 'Wheel build', start: '2026-11-27T09:30' }], date: '2026-11-27' }),
            h(MonthNavigator, { date: '2026-11-27', marks: [{ day: '2026-11-27' }], weekNumbers: true }),
            h(RecurrenceField, { modelValue: 'FREQ=WEEKLY;BYDAY=FR', start: '2026-11-27', 'aria-label': 'Repeats' }),
            h(RuleBuilder, { fields: [{ key: 'job.readySince', label: 'Ready since', type: 'date' }], label: 'Rules' }),
            h(GanttChart, { tasks: [{ key: 'fit', label: 'Fit the groupset', start: '2026-11-27', end: '2026-11-30' }], label: 'Frame rebuild', today: '2026-11-27' }),
            h(WorkflowBuilder, { modelValue: { version: 1, trigger: null, steps: [] }, label: 'Workflow' }),
            // Both cropper doors, rendered for the reason the date fields are: used, so a bundler
            // resolves them. `src: null` keeps the dialog from touching the cropper at run time.
            h(ImageCropDialog, { open: false, src: null, onApply: () => {}, onCancel: () => {} }),
            h(ImageUpload, {
                previewUrl: null,
                recropUrl: null,
                hasFile: false,
                convertPdf: async (file) => file,
            }),
            // Both charts, used so a bundler resolves them. Nothing runs, so no colour is read here.
            h(BarChart, { labels: ['A'], values: [1] }),
            h(StackedBarChart, { labels: ['A'], datasets: [{ label: 'S', values: [1] }] }),
            h(LineChart, { label: 'L', timestamps: [0, 1], series: [{ id: 'a', label: 'A', values: [1, 2] }] }),
            h(ComboChart, {
                label: 'C',
                labels: ['A'],
                bars: [{ id: 'a', label: 'A', values: [1] }],
                lines: [{ id: 'b', label: 'B', values: [2] }],
            }),
            // A point with a size, so the scatter draws its size key, whose `data-slot` is the witness.
            h(ScatterChart, {
                label: 'S',
                xLabel: 'X',
                yLabel: 'Y',
                series: [{ id: 'a', label: 'A', points: [{ x: 1, y: 2, size: 3 }] }],
            }),
            // A stage-25 chart kind through the ROOT barrel: drawn in SVG from core's layout, it
            // reaches no chart library.
            h(RadarChart, {
                label: 'R',
                axes: [
                    { id: 'a', label: 'A' },
                    { id: 'b', label: 'B' },
                    { id: 'c', label: 'C' },
                ],
                series: [{ id: 's', label: 'S', values: [1, 2, 3] }],
            }),
            // One of slice F's five, through the ROOT barrel with no subpath: the family hangs its
            // panel on the shared popover shell, which brings reka's popover with it, and none
            // of that is optional, so the slice needed no door of its own (compare the three
            // date and two cropper families above).
            h(TimePicker, { modelValue: '09:30', label: 'Arrival' }),
            // Both editors, used so a bundler resolves them. Each owns DOM and neither is ever
            // mounted here — `vite build` compiles, it does not run — so nothing constructs an
            // editor; what this proves is that the door resolves and the family compiles.
            // With diagnostics, so the lint library is reached through the door.
            h(CodeEditor, {
                modelValue: '<p>1</p>',
                diagnostics: [{ line: 1, severity: 'warning', message: 'Check the tag.' }],
            }),
            // With its three presets, so each preset's libraries are reached through the door.
            h(RichEditor, {
                modelValue: '<p>Rear wheel truing</p>',
                mentions: { items: async () => [{ id: 'jb', label: 'Jonas Brandt' }] },
                tables: true,
                upload: async () => ({ src: 'https://example.test/hub.jpg' }),
            }),
            h(CommentComposer, {
                modelValue: '<p>The rear hub needs new bearings</p>',
                levels: [
                    { key: 'private', label: 'My team only', reach: 0 },
                    { key: 'shared', label: 'Shared inside', reach: 1 },
                ],
            }),
            h(ChatComposer, { modelValue: '', label: 'Message Workshop team' }),
            h('span', SYNTAX_ROLES.length),
            h(QrCode, { value: 'https://example.test/pair', label: 'Code for the workshop app' }),
            h(LocationMap, {
                tileUrl: 'https://tiles.example.test/{z}/{x}/{y}.png',
                attribution: 'Tiles © Example Maps',
                label: 'Pick-up point',
            }),
            h(PointMap, {
                tileUrl: 'https://tiles.example.test/{z}/{x}/{y}.png',
                attribution: 'Tiles © Example Maps',
                label: 'Vans on the road',
                points: [{ id: 'van-1', label: 'Van 1', lat: 50.9413, lng: 6.9583 }],
            }),
            h(CheckIcon, { class: 'size-5' }),
            // The data table's parts (ADR 0022), all fourteen, through the root barrel with no
            // subpath, and used in a table built by hand, which is what they are published for.
            // A NAMED IMPORT is the real check: the bundler fails the build on a name the package
            // does not export, so each one is imported above and used once here, where a bundler
            // cannot drop it before resolving it. `DataTable` itself is not imported:
            // the proof asks whether the parts are in the barrel on their own.
            h(ColumnMenu, { columns: [], visibleKeys: [] }),
            h('table', [
                h('thead', [
                    h('tr', [
                        h(SortableHead, { column: { key: 'tag', label: 'Tag', sortable: true }, sort: null }),
                        h('th', { class: [PINNED_CELL, PINNED_CELL_WASH] }),
                    ]),
                    h(TableProgressRow, { colspan: 1, label: 'Reloading' }),
                ]),
                h('tbody', [
                    h(TableLoadingRow, { colspan: 1 }),
                    h('tr', [
                        h('td', { 'data-selection-cell': '' }, headSelection(['tag'], []).disabled ? 'off' : 'on'),
                        h('td', { class: [PINNED_CELL, PINNED_CELL_HOVER_WASH, PINNED_CELL_SELECTED_WASH] }, [
                            h(ExpandCaret, { expanded: false, 'aria-label': 'Expand group' }),
                            nextSort(null, 'tag')?.direction,
                            typeof isRowActivationTarget,
                            withRowSelected([], 'tag', true).length,
                            withPageSelected([], ['tag'], true).length,
                        ]),
                    ]),
                ]),
            ]),
            h(Tabs, {
                modelValue: 'parts',
                listLabel: 'Job sections',
                items: [
                    { value: 'parts', label: 'Parts', count: 2 },
                    { value: 'notes', label: 'Notes', tag: 'new' },
                ],
            }),
        ]),
}).mount('#app');
JS

# 3. Install the tarballs, with no link back to the repository.
step "installing"
(cd "$APP" && pnpm install --ignore-workspace --no-frozen-lockfile) ||
    fail "install failed"
assert_tarball_pins "$APP"
assert_one_positioning_library "$APP"

# 4. Build. An unresolvable subpath fails here, naming the subpath.
step "building"
(cd "$APP" && pnpm exec vite build) 2>&1 | tee "$WORK/vite-build.log" ||
    fail "vite build failed (see the build output above)"

# 5. Assert on the output.
step "asserting on the bundle"
DIST="$APP/dist"
#
# Every assertion below reads ALL the chunks of its kind, never one. A bundler may split the
# output (a dependency's newer version code-splits a popover's content into its own chunks,
# measured), and "the first file by name" is then an arbitrary chunk that holds none of what
# the assertions look for. `grep -q` over several files succeeds when any one of them matches,
# which is the claim: the string is somewhere in this bundle's JavaScript (or CSS).
CSS_FILES=("$DIST"/assets/*.css)
[ -e "${CSS_FILES[0]}" ] || fail "the build emitted no CSS"
JS_FILES=("$DIST"/assets/*.js)
[ -e "${JS_FILES[0]}" ] || fail "the build emitted no JavaScript"
# The tone module's witness: a sentence only `tone.ts` writes (the error of a lightness search that
# finds nothing), in no other file of the four packages' sources. The Badge drawn in a colour tone
# above reaches it through the barrel's `lib/toneColour.ts`.
grep -qF 'reads its floor against the grounds' "${JS_FILES[@]}" ||
    fail "the vue bundle does not carry @noix-dev/brix-tokens/tone through the barrel's colour tone"

# The brand button's gradient exists only inside the component package. If Tailwind never
# scanned the package's src, the markup would ship and these rules would not.
grep -q 'linear-gradient(135deg' "${CSS_FILES[@]}" ||
    fail "built CSS has no brand-button gradient: Tailwind did not compile the package's classes"
grep -q 'group\\/button' "${CSS_FILES[@]}" ||
    fail "built CSS has no group/button rule: Tailwind did not compile the package's classes"
# The ported families came through the barrel into the bundle, not only the wave-1 pair.
grep -q 'search-select-panel' "${JS_FILES[@]}" ||
    fail "built JS has no search select: the barrel did not carry the ported families"
# The overlay slice, one portaled family and one plain one. The CSS assertions above cannot
# stand in for these — Tailwind scans the package's whole `./components` directory, so a
# utility appears in the built CSS whether or not the component was ever imported, and only the
# JS says what the barrel actually carried.
#
# Both are scoped the same way, and the scope is the claim: nothing **else that compiles into
# this bundle's JavaScript** writes either string.
#
# `w-[95vw]` is the dialog panel's own width, written in `Dialog.vue` and nowhere else in the
# repository. `data-toast-host` is deliberately not the witness: it lives in
# `dialog/toastHost.ts`, is read by `Dialog.vue` *and* by `toast/ToastHost.vue`, and is
# re-exported from the barrel — so the day this proof imports the toast host, that string would
# pass with no Dialog in the bundle at all. `tabs-list` is the Tabs list marker, and it is
# **not** unwritten elsewhere: the packed `@noix-dev/brix-tokens/src/density.css` keys four rules on
# it and the playground's own record page writes it. Neither reaches JavaScript — one is CSS,
# the other is not in this application — which is why the assertion below is on the JS file and
# would be worthless on the CSS one.
grep -q 'w-\[95vw\]' "${JS_FILES[@]}" ||
    fail "built JS has no dialog panel: the barrel did not carry the portaled overlay family"
grep -q 'tabs-list' "${JS_FILES[@]}" ||
    fail "built JS has no tabs: the barrel did not carry the plain overlay-slice family"
# Slice F's time picker, through the root barrel. `popover-panel` is the shell's own `data-slot`,
# written in `PopoverPanel.vue` and nowhere else, and nothing else this application imports
# reaches that shell, so the string is in the bundle only if the barrel carried the picker AND the
# shell under it. It proves the family resolves with no subpath; it says nothing of the other four.
grep -q 'popover-panel' "${JS_FILES[@]}" ||
    fail "built JS has no popover shell: the barrel did not carry the time picker"
# The data table's parts, through the root barrel and used without `DataTable`. Each witness is a
# string written in one file of the family and nowhere else this application imports:
# `sortable-head-button` is `SortableHead`'s test id, `expand-caret-glyph` is `ExpandCaret`'s, and
# `data-table-loading`, `data-table-progress` and `column-menu-trigger` are the rows' and the menu's,
# and `sticky right-0 bg-card` is `PINNED_CELL` itself, a value rather than a class a component
# writes, so it is in the bundle only if the constant arrived through the barrel.
grep -q 'sortable-head-button' "${JS_FILES[@]}" ||
    fail "built JS has no sortable head: the barrel did not carry the data table's parts"
grep -q 'expand-caret-glyph' "${JS_FILES[@]}" ||
    fail "built JS has no expand caret: the barrel did not carry the data table's parts"
grep -q 'data-table-loading' "${JS_FILES[@]}" ||
    fail "built JS has no loading row: the barrel did not carry TableLoadingRow"
grep -q 'data-table-progress' "${JS_FILES[@]}" ||
    fail "built JS has no progress row: the barrel did not carry TableProgressRow"
grep -q 'column-menu-trigger' "${JS_FILES[@]}" ||
    fail "built JS has no column menu: the barrel did not carry ColumnMenu"
grep -q 'sticky right-0 bg-card' "${JS_FILES[@]}" ||
    fail "built JS has no pinned-cell string: the barrel did not carry the data table's constants"
# What this does NOT prove, said plainly: `vite build` compiles and bundles, it never runs the
# application. So every family above is proven to resolve through the packed `exports` map and
# to compile in a stranger's own toolchain — and nothing here is rendered, mounted or
# portaled. The portal's behaviour is `Dialog.test.ts`'s job inside the workspace.
# The two cropper subpaths, which carry strings that survive minification: a test id from each
# component, and the custom-element name the cropper library registers. The third proves the
# library itself reached the bundle through the door, rather than only the component around it.
grep -q 'image-upload-recrop' "${JS_FILES[@]}" ||
    fail "built JS has no image upload: @noix-dev/brix-vue/image-upload did not carry the family"
grep -q 'crop-stage' "${JS_FILES[@]}" ||
    fail "built JS has no crop dialog: @noix-dev/brix-vue/image-crop-dialog did not carry the family"
grep -q 'cropper-canvas' "${JS_FILES[@]}" ||
    fail "built JS has no cropper library: cropperjs did not reach the bundle through its door"
# The chart door: `borderRadius: 5` beside `maxBarThickness: 28` is written in `BarChart.vue` alone,
# and the minifier keeps both, as chart.js option names. The second alone would not do: the library
# carries the name, and `ComboChart.vue` the same value.
grep -qF 'borderRadius:5,maxBarThickness:28' "${JS_FILES[@]}" ||
    fail "built JS has no bar chart: @noix-dev/brix-vue/chart did not carry the family"
# The line chart's plot `data-slot`, written in `LineChart.vue` alone.
grep -q 'line-chart-plot' "${JS_FILES[@]}" ||
    fail "built JS has no line chart: @noix-dev/brix-vue/chart did not carry LineChart"
# The combo chart's plot `data-slot`, written in `ComboChart.vue` alone.
grep -q 'combo-chart-plot' "${JS_FILES[@]}" ||
    fail "built JS has no combo chart: @noix-dev/brix-vue/chart did not carry ComboChart"
# The scatter's size key `data-slot`, written in `ScatterChart.vue` alone.
grep -q 'scatter-chart-key' "${JS_FILES[@]}" ||
    fail "built JS has no scatter chart: @noix-dev/brix-vue/chart did not carry ScatterChart"
# The radar's axes `data-slot`, written in `RadarChart.vue` alone, through the root barrel.
grep -q 'radar-chart-axes' "${JS_FILES[@]}" ||
    fail "built JS has no radar chart: the root barrel did not carry RadarChart"
# The two editor doors, each with a witness from the component and one from its library, the way
# the cropper's three read. The component's is its own `data-slot`, written in one file each; the
# library's is a class name only that library writes, which is the half that shows the optional
# peer resolved through the door rather than only the component around it. The code editor's
# library arrives in a chunk of its own (it is imported inside `onMounted`), which is why every
# emitted chunk is read and not the entry alone.
grep -q 'syntax-keyword' "${JS_FILES[@]}" ||
    fail "built JS has no code editor: @noix-dev/brix-vue/code-editor did not carry the family"
grep -q 'cm-editor\|cm-content' "${JS_FILES[@]}" ||
    fail "built JS has no editor library: codemirror did not reach the bundle through its door"
grep -q 'rich-editor' "${JS_FILES[@]}" ||
    fail "built JS has no rich editor: @noix-dev/brix-vue/rich-editor did not carry the family"
grep -q 'ProseMirror' "${JS_FILES[@]}" ||
    fail "built JS has no editor library: the tiptap packages did not reach the bundle through their door"
grep -q 'comment-composer' "${JS_FILES[@]}" ||
    fail "built JS has no comment composer: @noix-dev/brix-vue/comment-composer did not carry the family"
# The chat composer's witness is its footer's `data-slot`, written only in `ChatComposer.vue`.
grep -q 'chat-composer-foot' "${JS_FILES[@]}" ||
    fail "built JS has no chat composer: @noix-dev/brix-vue/chat-composer did not carry the family"
# The QR code door, with a witness from the family and one from its library. The family's is the
# skeleton's `data-slot`, written in exactly one shipped file (checked on the source tree here); the
# library's is a sentence `uqr` writes in its error for a value that is neither a string nor bytes,
# written in no file of `packages/vue/src`. The generator arrives in a chunk of its own (it is
# loaded with `import()`), which is why every emitted chunk is read.
QR_FAMILY_WITNESS='qr-code-skeleton'
QR_LIBRARY_WITNESS='only supports encoding string and binary data'
writers="$(grep -rlF -- "$QR_FAMILY_WITNESS" "$REPO/packages/vue/src" | grep -v '\.test\.' | wc -l | tr -d ' ')"
[ "$writers" = 1 ] ||
    fail "the witness '$QR_FAMILY_WITNESS' is written in $writers shipped files of packages/vue/src, not one"
if grep -rqF -- "$QR_LIBRARY_WITNESS" "$REPO/packages/vue/src"; then
    fail "the library witness '$QR_LIBRARY_WITNESS' is written in packages/vue/src: it no longer proves the library"
fi
grep -qF -- "$QR_FAMILY_WITNESS" "${JS_FILES[@]}" ||
    fail "built JS has no QR code: @noix-dev/brix-vue/qr-code did not carry the family"
grep -qF -- "$QR_LIBRARY_WITNESS" "${JS_FILES[@]}" ||
    fail "built JS has no QR generator: uqr did not reach the bundle through its door"
# The map door, the same two witnesses: the family's attribution `data-slot`, written in one shipped
# file, and `_leaflet_id`, the property the library stamps on every object it tracks, written in no
# file of `packages/vue/src`. Chosen from the library's source, not measured in a bundle: this
# proof has not been run since the door arrived. The library arrives in a chunk of its own.
MAP_FAMILY_WITNESS='location-map-attribution'
MAP_LIBRARY_WITNESS='_leaflet_id'
writers="$(grep -rlF -- "$MAP_FAMILY_WITNESS" "$REPO/packages/vue/src" | grep -v '\.test\.' | wc -l | tr -d ' ')"
[ "$writers" = 1 ] ||
    fail "the witness '$MAP_FAMILY_WITNESS' is written in $writers shipped files of packages/vue/src, not one"
if grep -rqF -- "$MAP_LIBRARY_WITNESS" "$REPO/packages/vue/src"; then
    fail "the library witness '$MAP_LIBRARY_WITNESS' is written in packages/vue/src: it no longer proves the library"
fi
grep -qF -- "$MAP_FAMILY_WITNESS" "${JS_FILES[@]}" ||
    fail "built JS has no map: @noix-dev/brix-vue/location-map did not carry the family"
grep -qF -- "$MAP_LIBRARY_WITNESS" "${JS_FILES[@]}" ||
    fail "built JS has no map library: leaflet did not reach the bundle through its door"
# The point map door, a second door on the same library: its Show all button's `data-slot`, written
# in `components/point-map/PointMap.vue` alone. Chosen from the source, not measured in a bundle.
POINT_MAP_FAMILY_WITNESS='point-map-fit'
writers="$(grep -rlF -- "$POINT_MAP_FAMILY_WITNESS" "$REPO/packages/vue/src" | grep -v '\.test\.' | wc -l | tr -d ' ')"
[ "$writers" = 1 ] ||
    fail "the witness '$POINT_MAP_FAMILY_WITNESS' is written in $writers shipped files of packages/vue/src, not one"
grep -qF -- "$POINT_MAP_FAMILY_WITNESS" "${JS_FILES[@]}" ||
    fail "built JS has no point map: @noix-dev/brix-vue/point-map did not carry the family"
# The library's stylesheet, which the door's module imports: `.leaflet-tile-pane`, a selector of
# that sheet written in no file of either package's `src`. Not measured in a bundle.
MAP_SHEET_WITNESS='.leaflet-tile-pane'
if grep -rqF -- "$MAP_SHEET_WITNESS" "$REPO/packages/vue/src" "$REPO/packages/react/src"; then
    fail "the sheet witness '$MAP_SHEET_WITNESS' is written in a package's src: it no longer proves the sheet"
fi
grep -qF -- "$MAP_SHEET_WITNESS" "${CSS_FILES[@]}" ||
    fail "built CSS has no map stylesheet: leaflet.css did not come in through the door"
# The rich editor's three presets load five more libraries with `import()`, each into a chunk of
# its own, so every chunk is read. Each witness is a string the library itself writes, chosen in
# its own `dist`: an attribute or option name, a class, or (for `@tiptap/pm`, which only re-exports)
# the problem type of `prosemirror-tables`, which arrives through its `tables` entry.
for entry in "${PRESET_LIBRARY_WITNESSES[@]}"; do
    IFS='|' read -r library witness <<<"$entry"
    grep -qF -- "$witness" "${JS_FILES[@]}" ||
        fail "built JS has no $library: the witness '$witness' did not reach the bundle through its door"
done
# No grep for the three date subpaths, for the reason the font shortcut has none: each is used in
# the render function above, so a missing `exports` entry or `files` path fails the build and names
# it, and the minifier renames every class a grep could have looked for (`CalendarDate` is not in
# the output, measured).
# The theme stylesheet arrived.
grep -q 'data-brix-theme=kingfisher\|data-brix-theme="kingfisher"' "${CSS_FILES[@]}" ||
    fail "built CSS has no kingfisher theme rule"
# The component stylesheet's own `@theme` arrived, which is a different claim from the theme
# above: `styles.css` declares `--animate-table-progress` and the keyframes behind it, and
# Tailwind only emits keyframes when something uses the animation — here the data table's reload
# bar, found by the `@source` scan inside the installed package. So this one string proves the
# `@theme` block, the `@source` declaration and the keyframes emission together.
# Checked both ways: with the name changed to one that is not there, the proof fails here and
# names this line, so a pass is a reading rather than a grep that could not miss.
grep -q '@keyframes table-progress' "${CSS_FILES[@]}" ||
    fail "built CSS has no table-progress keyframes: the component @theme block did not arrive"
# The glob entry resolved and the catalogue is in the bundle, not merely importable.
grep -q 'Schlie' "${JS_FILES[@]}" ||
    fail "built JS has no label catalogue: @noix-dev/brix-core/catalogues/*.json did not resolve"
# The font shortcut: `fonts.css` is one remote `@import url(...)`, which the built CSS must keep.
# An earlier revision imported it last and read the missing `@import` in the output as the
# bundler's doing; it was the order: an `@import` after other rules is dropped, with a warning in
# the build's output. So both are asserted: the import survives, and the build logged no warning.
# The build is a witness too: point the import at a subpath the `exports` map does not declare, or
# at a file a narrower `files` list would have dropped, and `vite build` fails with "Failed to
# resolve import" and names it (checked both ways).
grep -qE '@import ?(url\()?"?https://' "${CSS_FILES[@]}" ||
    fail "built CSS has no remote @import: the font shortcut was dropped"
if grep -qF 'must precede' "$WORK/vite-build.log"; then
    fail "vite build warned that an @import came after other rules (the output is above)"
fi

# Nothing in the output may point back at the repository or a workspace layout.
if grep -rIl -e "$REPO" -e 'workspace:' -e '/packages/vue/' "$DIST" >/dev/null; then
    grep -rIn -e "$REPO" -e 'workspace:' -e '/packages/vue/' "$DIST" | head >&2
    fail "the bundle references a dev-only path"
fi

# Totals across every emitted chunk, not one file's size.
echo "css: $(cat "${CSS_FILES[@]}" | wc -c | tr -d ' ') bytes in ${#CSS_FILES[@]} file(s), js: $(cat "${JS_FILES[@]}" | wc -c | tr -d ' ') bytes in ${#JS_FILES[@]} file(s), totals across chunks"

# 5b. The same application under Vite's dev server, which takes a different road from the build:
# the barrel is not bundled by Rollup but pre-bundled by the dependency optimizer, which leaves
# every `.vue` file to the Vue plugin, so a package the optimizer cannot read fails here and
# nowhere above. The server binds 127.0.0.1 on a port the system reports free and is told to fail
# rather than move (`--strictPort`), and `wait_for_http` trusts its answer only while the
# server's own process group is what listens there, so nothing below is answered by a process
# this run did not start. It is asked for the page, the entry module, the optimized module the
# entry's barrel import was rewritten to and two of the `.vue` modules that one imports, and
# every answer must be 200. No browser runs: what is proven is that the server serves what a
# browser would ask for first, not that the page renders.
step "serving the first application with Vite's dev server"
DEV_PORT="$(free_port)"
DEV_URL="http://127.0.0.1:$DEV_PORT"
# By its absolute path, so the server's own command line names the work directory. The server is
# stopped with its process group (`stop_servers`), and trusted only while that group listens.
start_server vite-dev "$APP" "$DEV_PORT" "$APP/node_modules/.bin/vite" --host 127.0.0.1 --port "$DEV_PORT" --strictPort
wait_for_http "$DEV_URL/" 60
DEV_DIR="$WORK/dev-responses"
mkdir -p "$DEV_DIR"
# dev_get <path> <file>: fetches the path into the file and fails on any status but 200.
dev_get() {
    local code
    code="$(curl -s -o "$2" -w '%{http_code}' --max-time 60 "$DEV_URL$1" || true)"
    [ "$code" = 200 ] || {
        print_server_log "$DEV_URL/"
        fail "the dev server answered $1 with status ${code:-none}, not 200"
    }
}
dev_get / "$DEV_DIR/index.html"
grep -q 'src="/src/main.js"' "$DEV_DIR/index.html" ||
    fail "the dev server's page does not load /src/main.js"
dev_get /src/main.js "$DEV_DIR/main.js"
# The entry's barrel import, as the server rewrote it: a module under the optimizer's directory.
BARREL_DEP="$(grep -o '/node_modules/\.vite/deps/@noix-dev_brix-vue\.js?v=[0-9a-f]*' "$DEV_DIR/main.js" | head -n 1 || true)"
[ -n "$BARREL_DEP" ] || {
    grep -n 'brix-vue' "$DEV_DIR/main.js" >&2 || true
    fail "the dev server's entry does not import the barrel from the optimized dependencies (its imports are above)"
}
dev_get "$BARREL_DEP" "$DEV_DIR/barrel.js"
# The optimizer pre-bundles the barrel's TypeScript and leaves each `.vue` file out, as a module
# of its own that the barrel imports by path and the Vue plugin compiles on request. So the page
# is not empty only if those modules answer too: two of them are fetched, and each must hold a
# `data-slot` value written in that family's source alone, the compiled component's `_sfc_main`,
# which the Vue plugin writes and the source does not, and no `<template>` or `<script` tag,
# which a module served as raw source would still hold.
for family in search-select/SearchSelect tabs/Tabs; do
    case "$family" in
    search-select/*) slot=search-select-panel ;;
    tabs/*) slot=tabs-list ;;
    esac
    module="$(grep -o "\"/node_modules/[^\"]*/@noix-dev/brix-vue/src/components/$family\.vue\"" "$DEV_DIR/barrel.js" |
        head -n 1 | tr -d '"' || true)"
    [ -n "$module" ] || fail "the optimized barrel served by the dev server does not import $family.vue"
    dev_get "$module" "$DEV_DIR/$(basename "$family").js"
    grep -q "$slot" "$DEV_DIR/$(basename "$family").js" ||
        fail "the dev server's $family.vue has no '$slot': the family's own source did not arrive"
    grep -q '_sfc_main' "$DEV_DIR/$(basename "$family").js" ||
        fail "the dev server's $family.vue has no _sfc_main: the Vue plugin did not compile the family"
    if grep -qE '^<(template|script)' "$DEV_DIR/$(basename "$family").js"; then
        fail "the dev server's $family.vue still holds a <template> or <script> tag: it was served as source"
    fi
done
# The optimizer's failures show in the server's log, not in a status: a dependency it cannot
# resolve, a re-run that failed, a module it served as outdated (a 504 the browser would retry),
# or a module that failed to compile. A re-run the last request set off can log after that
# request has answered, so the log is first given a bounded settle: it is read once it has not
# grown for two seconds, or after fifteen, whichever comes first. It is read before the server is
# stopped, because a stop cuts the transforms still in flight and each of those logs a
# pre-transform error of its own.
settle_log "$WORK/server-vite-dev.log" 2 15
for marker in 'Failed to resolve' 'error while updating dependencies' 'Outdated Optimize Dep' ' 504 ' \
    'Pre-transform error' 'Internal server error'; do
    if grep -qF -- "$marker" "$WORK/server-vite-dev.log"; then
        print_server_log "$DEV_URL/"
        fail "the dev server's log holds '$marker' (the log is above)"
    fi
done
echo "dev server: the page, the entry, the optimized barrel and two of its .vue modules answered 200; the barrel is $(wc -c <"$DEV_DIR/barrel.js" | tr -d ' ') bytes"
stop_servers

# 6. The tokens package on its own, with no TypeScript anywhere.
#
# `@noix-dev/brix-tokens/contrast` is a `.ts` file served straight out of `exports`, and it is
# the subpath ADR 0014 cites as the precedent for the subpaths it adds. The
# package declares no `typescript` peer. Whether that is right is not a matter of opinion:
# this application installs the tokens tarball and nothing else that could drag a compiler
# in, asserts that `typescript` is genuinely absent from the install, and builds. A bundler
# transpiles a lone `.ts` module with esbuild and never loads the `typescript` package;
# what needs it is `@vue/compiler-sfc` resolving an imported type for `defineProps`, which
# is why the declaration belongs on @noix-dev/brix-vue and not here. If this step ever fails, the
# answer is to add the peer to this package, not to install a compiler up here.
step "building the tokens package alone, with no typescript"
TOKENS_APP="$WORK/tokens-app"
mkdir -p "$TOKENS_APP/src"

# `tailwindcss` is tokens' own declared peer, so a consumer installs it regardless; it is
# here to keep the install quiet and brings no compiler of its own.
cat >"$TOKENS_APP/package.json" <<JSON
{
  "name": "brix-tokens-only-proof",
  "version": "0.0.0",
  "private": true,
  "packageManager": "$PACKAGE_MANAGER",
  "type": "module",
  "scripts": { "build": "vite build" },
  "dependencies": {
    "@noix-dev/brix-tokens": "file:$TOKENS_TGZ"
  },
  "devDependencies": {
    "tailwindcss": "^4.3.4",
    "vite": "^7.3.7"
  }
}
JSON

cat >"$TOKENS_APP/index.html" <<'HTML'
<!doctype html>
<html lang="en">
    <head><meta charset="UTF-8" /><title>tokens only</title></head>
    <body><div id="app"></div><script type="module" src="/src/main.js"></script></body>
</html>
HTML

# Plain JavaScript on purpose: the only TypeScript in this application is the module that
# arrived inside the tarball.
cat >"$TOKENS_APP/src/main.js" <<'JS'
import { contrastRatio, parseColor, wash } from '@noix-dev/brix-tokens/contrast';
import { accentCss, accentGrounds, accentRoles } from '@noix-dev/brix-tokens/accent';
import { toneFromColour, toneGrounds } from '@noix-dev/brix-tokens/tone';

const over = wash('#e30117', '#ffffff', 0.1);
const grounds = accentGrounds('graphite');
const { report } = accentRoles('#3d6b8e', { mode: 'light', ...grounds.light });
const sheet = accentCss('#3d6b8e', { selector: '.workshop-preview', grounds });
const tone = toneFromColour('#f97316', { grounds: toneGrounds() });
document.getElementById('app').textContent =
    `${parseColor(over).alpha} ${contrastRatio('#e30117', over).toFixed(2)} ` +
    `${report.ok} ${sheet.length} ${tone.light.ink}`;
JS

(cd "$TOKENS_APP" && pnpm install --ignore-workspace --no-frozen-lockfile) ||
    fail "the tokens-only install failed"

if [ -e "$TOKENS_APP/node_modules/typescript" ] ||
    compgen -G "$TOKENS_APP/node_modules/.pnpm/typescript@*" >/dev/null; then
    fail "the tokens-only application has typescript installed: the scenario proves nothing"
fi

(cd "$TOKENS_APP" && pnpm exec vite build) ||
    fail "the tokens-only build failed: @noix-dev/brix-tokens/contrast needs a typescript peer"

# The union of the chunks, as in step 5: a bundler may split the output, and one chunk by name
# is an arbitrary one.
TOKENS_JS_FILES=("$TOKENS_APP"/dist/assets/*.js)
[ -e "${TOKENS_JS_FILES[0]}" ] || fail "the tokens-only build emitted no JavaScript"
grep -q 'contrast' "${TOKENS_JS_FILES[@]}" >/dev/null 2>&1 ||
    grep -q '4\.5\|0\.1\|wash' "${TOKENS_JS_FILES[@]}" >/dev/null 2>&1 ||
    fail "the tokens-only bundle does not look like it holds the colour maths"
# The accent door's witness: a sentence only `accent.ts` writes, in the error `accentRoles` throws
# for a mode it does not know. The page calls all three functions, so the module cannot be shaken out,
# and nothing else in the tokens package writes the words. Measured by taking the accent import
# and its three calls out of the page on purpose (a run of sections 1 and 6 alone, from a copy of
# this script): the build passed and this check failed, naming the door.
grep -qF 'an accent is derived for' "${TOKENS_JS_FILES[@]}" ||
    fail "the tokens-only bundle does not carry @noix-dev/brix-tokens/accent (no accentRoles text)"
# The tone door's witness: a sentence only `tone.ts` writes, in the error of a lightness search
# that finds nothing (`grep -rF` finds it in no other file of the four packages' sources).
grep -qF 'reads its floor against the grounds' "${TOKENS_JS_FILES[@]}" ||
    fail "the tokens-only bundle does not carry @noix-dev/brix-tokens/tone (no toneFromColour text)"
echo "tokens-only js: $(cat "${TOKENS_JS_FILES[@]}" | wc -c | tr -d ' ') bytes in ${#TOKENS_JS_FILES[@]} file(s), totals across chunks, typescript not installed"

# The theme check, run for real. A consumer's test runner transpiles `.ts` out of
# `node_modules`; this application has Vite, so Vite's SSR build stands in for it: it bundles the
# three new subpaths into one Node module (`ssr.noExternal`), which then reads the packed graphite
# stylesheet from the install and checks it as a theme of its own.
cat >"$TOKENS_APP/src/check.js" <<'JS'
import { readFileSync } from 'node:fs';
import contract from '@noix-dev/brix-tokens/contract.json';
import registry from '@noix-dev/brix-tokens/themes/registry.json';
import { checkTheme, formatThemeReport } from '@noix-dev/brix-tokens/theme-check';
import { accentCss, accentGrounds, accentRoles } from '@noix-dev/brix-tokens/accent';
import { toneFromColour, toneGrounds } from '@noix-dev/brix-tokens/tone';

if (!Array.isArray(contract.roles) || contract.roles.length === 0) {
    throw new Error('the packed contract has no roles');
}
if (registry.graphite !== './themes/graphite.css') {
    throw new Error('the packed registry does not map graphite to its stylesheet');
}
const css = readFileSync(
    `${process.cwd()}/node_modules/@noix-dev/brix-tokens/src/themes/graphite.css`,
    'utf8',
);
const report = checkTheme(css, { theme: 'graphite' });
if (!report.ok || report.readings.length === 0) {
    throw new Error(formatThemeReport(report));
}
console.log(`theme check: graphite ok, ${report.readings.length} readings, ${contract.roles.length} roles`);

// The accent door, run: for graphite's own brand over graphite's grounds, in both modes, the
// twelve roles with the colour unmoved as `--primary` and at least one contract entry reported,
// and a stylesheet holding the two rules with both dark preludes. Whether the report is `ok` is
// not asserted: one colour for both modes fails entries in dark, by design.
const grounds = accentGrounds('graphite');
if (grounds === undefined) {
    throw new Error('the packed accent module has no grounds for graphite');
}
for (const mode of ['light', 'dark']) {
    const accent = accentRoles('#37474f', { mode, ...grounds[mode] });
    if (Object.keys(accent.roles).length !== 12 || accent.roles['--primary'] !== '#37474f') {
        throw new Error(`the packed accent derived ${JSON.stringify(accent.roles)} in ${mode}`);
    }
    if (accent.report.entries.length === 0) {
        throw new Error(`the packed accent reported no contract entry in ${mode}`);
    }
}
const sheet = accentCss('#37474f', { selector: '.workshop-preview', grounds });
for (const needle of ['.workshop-preview {', '.dark .workshop-preview,', '.workshop-preview.dark {', '--primary-on-wash:']) {
    if (!sheet.includes(needle)) {
        throw new Error(`the packed accent stylesheet has no "${needle}":\n${sheet}`);
    }
}
console.log(`accent: 12 roles in both modes over graphite's grounds, ${sheet.split('\n').length} lines of stylesheet`);

// The tone door, run: a colour's ink and mark in both modes are #rrggbb, every reading clears its
// floor, and a translucent colour is refused by name.
const tone = toneFromColour('#f97316', { grounds: toneGrounds() });
for (const mode of ['light', 'dark']) {
    for (const part of ['ink', 'mark']) {
        if (!/^#[0-9a-f]{6}$/i.test(tone[mode][part])) {
            throw new Error(`the packed tone drew ${tone[mode][part]} as its ${mode} ${part}`);
        }
    }
}
if (tone.readings.length === 0 || tone.readings.some((reading) => reading.ratio < reading.min)) {
    throw new Error(`the packed tone has a reading under its floor: ${JSON.stringify(tone.readings)}`);
}
let refused;
try {
    toneFromColour('#f9731680');
} catch (error) {
    refused = error;
}
if (refused?.reason !== 'translucent') {
    throw new Error(`the packed tone did not refuse a translucent colour: ${refused}`);
}
console.log(`tone: ${tone.light.ink} and ${tone.dark.ink}, ${tone.readings.length} readings clear their floors`);
JS
cat >"$TOKENS_APP/vite.check.config.js" <<'JS'
export default {
    ssr: { noExternal: true },
    build: {
        ssr: 'src/check.js',
        outDir: 'dist-check',
        emptyOutDir: true,
        rollupOptions: { output: { format: 'es', entryFileNames: 'check.mjs' } },
    },
};
JS
(cd "$TOKENS_APP" && pnpm exec vite build --config vite.check.config.js) ||
    fail "the theme check did not build from the packed subpaths (contract.json, themes/registry.json, theme-check)"
(cd "$TOKENS_APP" && node dist-check/check.mjs) ||
    fail "the theme check did not run, or did not call the packed graphite stylesheet ok, or the accent did not derive"

# 7. The optional half: nothing in the root barrel may import `@internationalized/date`,
# `cropperjs`, `chart.js`, or any of the fourteen editor packages.
#
# ADR 0014 moves the three date families out of the root barrel so that `@internationalized/date`
# can be an optional peer. That is a claim until a build shows it: a consumer who never renders a
# date field and does not install the library themselves must still get a barrel import that is
# free of it. This application is exactly that consumer: it imports `Button` from the barrel,
# nothing from the three date subpaths, and does not name the library.
#
# Measured while writing this: the library is NOT absent from such an install, because reka-ui
# depends on it directly, and it is NOT unresolvable from @noix-dev/brix-vue either (the package manager
# links it beside the package), so a barrel that reached a date family would still build, and
# tree-shaking would leave no trace of it in the bundle. Neither a failing build nor the bundle can
# see that regression, so the only assertion here is on the module graph (below); the build is
# there to produce the graph.
step "building against the root barrel and checking its module graph for the date library"
BARE_APP="$WORK/bare-app"
mkdir -p "$BARE_APP/src"

# Same dependency set as the first application, without the date library or the cropper declared.
sed -e '/"@internationalized\/date"/d' -e '/"cropperjs"/d' -e '/"chart.js"/d' -e '/"vue-chartjs"/d' \
    -e '/"codemirror"/d' -e '/"@codemirror\//d' -e '/"@lezer\//d' -e '/"@tiptap\//d' -e '/"uqr"/d' -e '/"leaflet"/d' "$APP/package.json" |
    sed 's/"name": "brix-proof-app"/"name": "brix-proof-bare-app"/' >"$BARE_APP/package.json"
grep -q 'internationalized' "$BARE_APP/package.json" &&
    fail "the bare application's manifest still names @internationalized/date"
grep -q 'cropperjs' "$BARE_APP/package.json" &&
    fail "the bare application's manifest still names cropperjs"
grep -q 'chart' "$BARE_APP/package.json" &&
    fail "the bare application's manifest still names chart.js or vue-chartjs"
grep -q 'codemirror\|@lezer/\|@tiptap/' "$BARE_APP/package.json" &&
    fail "the bare application's manifest still names one of the fourteen editor packages"
grep -q '"uqr"' "$BARE_APP/package.json" &&
    fail "the bare application's manifest still names uqr"
grep -q '"leaflet"' "$BARE_APP/package.json" &&
    fail "the bare application's manifest still names leaflet"
cp "$APP/index.html" "$BARE_APP/"
cp "$APP/src/styles.css" "$BARE_APP/src/styles.css"

cat >"$BARE_APP/src/main.js" <<'JS'
import { createApp, h } from 'vue';
import { Button, RadarChart } from '@noix-dev/brix-vue';
import './styles.css';

// The radar, a barrel chart kind drawn in SVG, beside the button: the graph check below holds
// that it reaches neither the chart door nor a chart library.
createApp({
    render: () => [
        h(Button, { variant: 'brand' }, () => 'Go'),
        h(RadarChart, {
            label: 'R',
            axes: [
                { id: 'a', label: 'A' },
                { id: 'b', label: 'B' },
                { id: 'c', label: 'C' },
            ],
            series: [{ id: 's', label: 'S', values: [1, 2, 3] }],
        }),
    ],
}).mount('#app');
JS

(cd "$BARE_APP" && pnpm install --ignore-workspace --no-frozen-lockfile) ||
    fail "the bare install failed"
assert_tarball_pins "$BARE_APP"

# Why the assertion is on the module GRAPH and nowhere else, measured by exporting DatePicker from
# the barrel on purpose: the build still resolved and compiled the calendar (820 modules) and the
# bundle held no trace of it. The graph, before tree-shaking, is what shows it: the plugin below fails the build if any module of @noix-dev/brix-vue imports the
# library, which is exactly what reaching it from the barrel means.
if [ -e "$BARE_APP/node_modules/@internationalized" ]; then
    fail "the bare application links @internationalized/date at its top level: the scenario proves nothing"
fi
# THE INSTALL HALF for the cropper, which `cropperjs` allows and the date library does not: an
# optional peer is installed by nobody, so it is absent here in fact, anywhere in the store. If it
# were present, the build below would say nothing about a consumer who did not ask for it.
# The chart libraries are the same case: optional peers, so nobody installs them unasked.
if [ -e "$BARE_APP/node_modules/chart.js" ] || [ -e "$BARE_APP/node_modules/vue-chartjs" ] ||
    compgen -G "$BARE_APP/node_modules/.pnpm/chart.js@*" >/dev/null ||
    compgen -G "$BARE_APP/node_modules/.pnpm/vue-chartjs@*" >/dev/null; then
    fail "the bare application has chart.js or vue-chartjs installed: the scenario proves nothing"
fi
if [ -e "$BARE_APP/node_modules/cropperjs" ] || compgen -G "$BARE_APP/node_modules/.pnpm/cropperjs@*" >/dev/null; then
    fail "the bare application has cropperjs installed: the scenario proves nothing"
fi
# The QR code's generator, the same case: an optional peer, installed by nobody unasked.
if [ -e "$BARE_APP/node_modules/uqr" ] || compgen -G "$BARE_APP/node_modules/.pnpm/uqr@*" >/dev/null; then
    fail "the bare application has uqr installed: the scenario proves nothing"
fi
# The map library, the same case.
if [ -e "$BARE_APP/node_modules/leaflet" ] || compgen -G "$BARE_APP/node_modules/.pnpm/leaflet@*" >/dev/null; then
    fail "the bare application has leaflet installed: the scenario proves nothing"
fi
# The fourteen editor packages, the same case: every one of them is an optional peer, so nobody
# installs them unasked, and the build below would say nothing about a consumer who did not.
for editor_package in codemirror @codemirror/state @codemirror/view @codemirror/language \
    @lezer/highlight @codemirror/lint @tiptap/vue-3 @tiptap/starter-kit @tiptap/extension-link "${PRESET_PACKAGES[@]}" @tiptap/pm; do
    if [ -e "$BARE_APP/node_modules/$editor_package" ] ||
        compgen -G "$BARE_APP/node_modules/.pnpm/${editor_package/\//+}@*" >/dev/null; then
        fail "the bare application has $editor_package installed: the scenario proves nothing"
    fi
done

cat >"$BARE_APP/vite.config.js" <<'JS'
import tailwindcss from '@tailwindcss/vite';
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

// Fails the build when a module of @noix-dev/brix-vue is among the importers of the date library, or when
// a module of either cropper family is in the graph at all. reka-ui imports the date library too,
// and is allowed to: only the root barrel's reach is in question.
const noDateLibraryFromBrix = {
    name: 'brix-proof-no-date-library',
    buildEnd() {
        const isBrix = (id) => /[\/]@noix-dev[\/]brix-vue[\/]/.test(id);
        const offenders = [];
        let sawLibrary = false;
        let sawBrix = false;
        for (const id of this.getModuleIds()) {
            if (isBrix(id)) sawBrix = true;
            if (!/@internationalized[\/]date[\/]/.test(id)) continue;
            sawLibrary = true;
            for (const importer of this.getModuleInfo(id).importers) {
                if (isBrix(importer)) offenders.push(importer);
            }
        }
        // A check that saw nothing would pass vacuously, in either direction.
        if (!sawLibrary) {
            throw new Error(
                'proof is vacuous: the date library is not in the module graph (reka-ui may have moved it to a peer)',
            );
        }
        if (!sawBrix) {
            throw new Error(
                'proof is vacuous: no @noix-dev/brix-vue module is in the module graph (the install layout may have changed, so isBrix matches nothing)',
            );
        }
        if (offenders.length > 0) {
            throw new Error(
                'the root barrel reaches @internationalized/date (ADR 0014), through:\n  ' +
                    [...new Set(offenders)].join('\n  '),
            );
        }
        // The cropper half. The library is not installed here, and the build does NOT fail when a
        // barrel reaches it (measured: it passes, and the bundle holds no trace of it), so this graph check is what fails, and it names the family that leaked.
        // Unlike the date library there is no library to see, so no `sawLibrary` guard applies:
        // the `sawBrix` guard above is what keeps a pattern that matches nothing from passing.
        // The library half has to match the shapes an ABSENT library and a PRESENT one leave, and
        // neither has a slash on both sides of the name. Absent (this scenario): a barrel module
        // that imports `cropperjs` resolves to no file, and Vite stands in a virtual module whose
        // id is `__vite-optional-peer-dep:cropperjs:@noix-dev/brix-vue:false` (measured, not assumed).
        // Present: the library is `cropperjs/` plus nine `@cropper/*` packages.
        const croppers = [...this.getModuleIds()].filter((id) =>
            /[\/]@noix-dev[\/]brix-vue[\/].*[\/](image-crop-dialog|image-upload)[\/]|(^|[\/\0:])(cropperjs([\/?:]|$)|@cropper[\/])/.test(id),
        );
        // The chart half, with the same shape of check: the libraries are not installed here, so a
        // barrel module importing either leaves a virtual optional-peer id, and the family's own
        // directory would be in the graph if the barrel exported it.
        const charts = [...this.getModuleIds()].filter((id) =>
            /[\/]@noix-dev[\/]brix-vue[\/].*[\/]chart[\/]|(^|[\/\0:])(chart\.js|vue-chartjs)([\/?:]|$)/.test(id),
        );
        if (charts.length > 0) {
            throw new Error(
                'the root barrel reaches the chart family, chart.js or vue-chartjs (ADR 0014):\n  ' + charts.join('\n  '),
            );
        }
        if (croppers.length > 0) {
            throw new Error(
                'the root barrel reaches the cropper families or cropperjs (ADR 0014):\n  ' + croppers.join('\n  '),
            );
        }
        // The two editors, with the same shape of check and for the same reason: none of the
        // fourteen packages is installed here, so a barrel module importing one leaves a virtual
        // optional-peer id rather than a file, and the family's own directory would be in the
        // graph if the barrel exported it. The code editor imports its library inside
        // `onMounted`, which is a dynamic import — a dynamically imported module is in this
        // graph like any other, so the family's directory is what catches it either way.
        const editors = [...this.getModuleIds()].filter((id) =>
            /[\/]@noix-dev[\/]brix-vue[\/].*[\/](code-editor|rich-editor)[\/]|(^|[\/\0:])(codemirror([\/?:]|$)|@codemirror[\/]|@lezer[\/]highlight|@tiptap[\/])/.test(id),
        );
        if (editors.length > 0) {
            throw new Error(
                'the root barrel reaches an editor family or one of the fourteen editor packages (ADR 0014):\n  ' +
                    editors.join('\n  '),
            );
        }
        // The QR code, with the same shape of check: `uqr` is not installed here, and the family
        // loads it with `import()`, which is in this graph like a static import; so the family's
        // own directory, the library, or its optional-peer stand-in is what a leak leaves.
        const qrCodes = [...this.getModuleIds()].filter((id) =>
            /[\/]@noix-dev[\/]brix-vue[\/].*[\/]qr-code[\/]|(^|[\/\0:])uqr([\/?:]|$)/.test(id),
        );
        if (qrCodes.length > 0) {
            throw new Error(
                'the root barrel reaches the QR code family or uqr (ADR 0036):\n  ' + qrCodes.join('\n  '),
            );
        }
        // The map, the same shape: its directory, `leaflet`, or the library's stand-in.
        const maps = [...this.getModuleIds()].filter((id) =>
            /[\/]@noix-dev[\/]brix-vue[\/].*[\/](location|point)-map[\/]|(^|[\/\0:])leaflet([\/?:]|$)/.test(id),
        );
        if (maps.length > 0) {
            throw new Error(
                'the root barrel reaches the map family or leaflet (ADR 0014):\n  ' + maps.join('\n  '),
            );
        }
    },
};

export default defineConfig({ plugins: [vue(), tailwindcss(), noDateLibraryFromBrix] });
JS

(cd "$BARE_APP" && pnpm exec vite build) ||
    fail "the bare build failed (see the build output above)"

BARE_JS_FILES=("$BARE_APP"/dist/assets/*.js)
[ -e "${BARE_JS_FILES[0]}" ] || fail "the bare build emitted no JavaScript"
BARE_CSS_FILES=("$BARE_APP"/dist/assets/*.css)
[ -e "${BARE_CSS_FILES[0]}" ] || fail "the bare build emitted no CSS: the sheet's absence would prove nothing"
if grep -qF -- "$MAP_SHEET_WITNESS" "${BARE_CSS_FILES[@]}"; then
    fail "the bare build's CSS carries the map library's stylesheet: something outside the door imports it"
fi
echo "bare js: $(cat "${BARE_JS_FILES[@]}" | wc -c | tr -d ' ') bytes in ${#BARE_JS_FILES[@]} file(s), totals across chunks; no module of @noix-dev/brix-vue reaches the date library or the cropper"

# 8. The React package: a Vite application with the React plugin and Tailwind's, and nothing else.
#
# The package ships `.tsx` out of `node_modules`, and a bundler does not always compile source
# found there. Whether a stranger's bundler compiles the shipped source with NO further
# configuration is the one open technical question of
# the React package, and this build is its answer. The config below is therefore the whole
# supported setup. If this step ever fails on a `.tsx` file, the fix is a decision about what the
# package asks of its consumers, not a line added to this config to make the proof pass.
step "building a React application from the four tarballs"
REACT_APP="$WORK/react-app"
mkdir -p "$REACT_APP/src"

cat >"$REACT_APP/package.json" <<JSON
{
  "name": "brix-proof-react-app",
  "version": "0.0.0",
  "private": true,
  "packageManager": "$PACKAGE_MANAGER",
  "type": "module",
  "scripts": { "build": "vite build" },
  "dependencies": {
    "@noix-dev/brix-react": "file:$REACT_TGZ",
    "@noix-dev/brix-core": "file:$CORE_TGZ",
    "@noix-dev/brix-tokens": "file:$TOKENS_TGZ",
    "@codemirror/language": "^6.13.1",
    "@codemirror/lint": "^6.9.8",
    "@codemirror/state": "^6.7.6",
    "@codemirror/view": "^6.44.2",
    "@internationalized/date": "^3.12.4",
    "@lezer/highlight": "^1.2.5",
    "@tiptap/core": "^3.35.1",
    "@tiptap/extension-image": "^3.35.1",
    "@tiptap/extension-link": "^3.35.1",
    "@tiptap/extension-mention": "^3.35.1",
    "@tiptap/extension-table": "^3.35.1",
    "@tiptap/pm": "^3.35.1",
    "@tiptap/starter-kit": "^3.35.1",
    "@tiptap/suggestion": "^3.35.1",
    "chart.js": "^4.6.1",
    "codemirror": "^6.0.2",
    "cropperjs": "^2.3.1",
    "react": "^19.3.1",
    "react-aria": "^3.54.0",
    "react-dom": "^19.3.1",
    "react-stately": "^3.52.0",
    "uqr": "^0.1.3",
    "leaflet": "^1.9.4",
    "typescript": "~5.8.3"
  },
  "devDependencies": {
    "@tailwindcss/vite": "^4.3.4",
    "@vitejs/plugin-react": "^5.0.0",
    "tailwindcss": "^4.3.4",
    "vite": "^7.3.7"
  },
  "pnpm": {
    "overrides": { "@noix-dev/brix-core": "file:$CORE_TGZ", "@noix-dev/brix-tokens": "file:$TOKENS_TGZ" }
  }
}
JSON

# The whole configuration. Do not add to it: see the note above.
cat >"$REACT_APP/vite.config.js" <<'JS'
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({ plugins: [react(), tailwindcss()] });
JS

cp "$APP/index.html" "$REACT_APP/index.html"
sed -i.bak 's#/src/main.js#/src/main.jsx#' "$REACT_APP/index.html" && rm "$REACT_APP/index.html.bak"

# All three stylesheet lines in ONE file, as the Vue application's.
cat >"$REACT_APP/src/styles.css" <<'CSS'
@import '@noix-dev/brix-tokens';
@import '@noix-dev/brix-tokens/themes/kingfisher.css';
@import '@noix-dev/brix-react/styles.css';
CSS

# The page also renders an `Input` inside a `FormField` (the caps label variant), so the bundle
# and the CSS can be asserted to carry both families, not only the first two. And four of the
# seven families that wrap `radix-ui`: a `Checkbox`, a `Dialog` holding a `Select` (a portaled
# family inside another) and a `MenuRoot` with one `MenuItem`, every part imported by name, so a
# name the barrel does not export fails the build and names it. And three families that import no
# library of their own: a `ConfirmDialog` (built on the `Dialog`), a `ToastHost` (the viewport a
# modal dialog leaves reachable) and a `Pagination` (built on the menu and the `ConfirmDialog`),
# imported by name the same way. And three more of that kind: a `ColourPicker` and a
# `NotificationList` (each hangs its panel on the `PopoverPanel` shell) and an `AddressField`
# (its form is a `Dialog`), imported by name the same way. And a `NavSidebar` drawn from `items`
# (the object door, whose rows reach the flyout part on `radix-ui` when the column is a rail) and a
# `DataTable` (its column menu hangs on the `PopoverPanel` shell), imported by name the same way.
# And the package's two subpath doors, the ones that carry `cropperjs` (ADR 0014): an
# `ImageCropDialog` and an `ImageUpload`, each rendered closed with `src: null` / no file, as the
# Vue application renders them. `cropperjs` is declared above; section 10's application does not.
# And the package's four other subpath doors, each the Vue door of the same name: the two bar
# charts (`chart.js`), the two editors (five CodeMirror packages, three tiptap ones) and the comment
# composer, which carries no library of its own and reaches tiptap through the rich editor's
# family. The fifteen libraries (the editors' optional ones included) are declared above; section
# 10's application declares none of them.
# And the three date doors, each the Vue door of the same name: a `DatePicker` and an
# `UntilDatePicker` (one door), a `DateRangePicker` and a `DateTimePicker`, whose calendar is
# `react-aria` and `react-stately` over `@internationalized/date`. The three are declared above;
# section 10's application declares none of them.
# Plain `.jsx` on purpose: the only `.tsx` in this application is what arrived in the tarball.
cat >"$REACT_APP/src/main.jsx" <<'JS'
import {
    AppearancePicker,
    Badge,
    Button,
    AddressField,
    Checkbox,
    ColourPicker,
    ConfirmDialog,
    DataTable,
    Dialog,
    FormField,
    Input,
    MenuContent,
    MenuItem,
    MenuRoot,
    MenuTrigger,
    NavSidebar,
    NotificationList,
    Pagination,
    RadarChart,
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
    Table,
    TableBody,
    TableEmpty,
    ToastHost,
    UiLabelsProvider,
    useUiLabels,
} from '@noix-dev/brix-react';
// The two cropper families, through their own subpaths: the doors that carry `cropperjs`, which
// is installed in this application; section 10's application does not declare it.
import { ImageCropDialog } from '@noix-dev/brix-react/image-crop-dialog';
import { ImageUpload } from '@noix-dev/brix-react/image-upload';
// The two bar charts, through their own subpath: the door that carries `chart.js`, and reaches
// `@noix-dev/brix-tokens/canvasColor` from inside the packed package at run time.
import { BarChart, ComboChart, LineChart, ScatterChart, StackedBarChart } from '@noix-dev/brix-react/chart';
// Both editors, through their own subpaths. The code editor's door also lets out the eight syntax
// role names, so a `files` list that dropped `syntaxTheme.ts` fails this build.
import { CodeEditor, SYNTAX_ROLES } from '@noix-dev/brix-react/code-editor';
import { RichEditor } from '@noix-dev/brix-react/rich-editor';
// The one door that carries no library of its own: it reaches tiptap only through the rich
// editor's family, which is exactly why exporting it from the barrel reddens section 10.
import { CommentComposer } from '@noix-dev/brix-react/comment-composer';
// The chat composer, the second door of that kind: it reaches tiptap only through the rich editor.
import { ChatComposer } from '@noix-dev/brix-react/chat-composer';
// The three date families, through their own subpaths. The second and third reach the calendar
// only through the first's directory, as the Vue doors do.
import { DatePicker, UntilDatePicker } from '@noix-dev/brix-react/date-picker';
import { DateRangePicker } from '@noix-dev/brix-react/date-range-picker';
import { DateTimePicker } from '@noix-dev/brix-react/date-time-picker';
// The calendar view, which reaches the date libraries only through the date picker's calendar.
import { CalendarView } from '@noix-dev/brix-react/calendar-view';
// The month navigator, a door for the same reason.
import { MonthNavigator } from '@noix-dev/brix-react/month-navigator';
// The recurrence field, a door because its last date is the date picker.
import { RecurrenceField } from '@noix-dev/brix-react/recurrence-field';
// The rule builder, a door because a date rule's value is the date picker.
import { RuleBuilder } from '@noix-dev/brix-react/rule-builder';
import { GanttChart } from '@noix-dev/brix-react/gantt-chart';
// The workflow builder, a door because its conditions are the rule builder.
import { WorkflowBuilder } from '@noix-dev/brix-react/workflow-builder';
// The QR code, through its own subpath: the door that carries `uqr`, installed in this application;
// section 10's application does not declare it. The generator is loaded with `import()`.
import { QrCode } from '@noix-dev/brix-react/qr-code';
// The map, through its own subpath: the door that carries `leaflet`, installed in this application;
// section 10's application does not declare it. The library is loaded with `import()`.
import { LocationMap } from '@noix-dev/brix-react/location-map';
import { PointMap } from '@noix-dev/brix-react/point-map';
// One glyph through the icons door, which carries no library, as in the Vue application.
import { CheckIcon } from '@noix-dev/brix-react/icons';
import { createRoot } from 'react-dom/client';
import './styles.css';

function Label() {
    return <Badge tone="teal">{useUiLabels().close}</Badge>;
}

// Used, not only imported, so a bundler cannot drop the package before resolving it.
createRoot(document.getElementById('app')).render(
    <UiLabelsProvider labels={{ close: 'Shut' }}>
        <Label />
        <Badge>neutral</Badge>
        {/* A colour tone: the barrel reaches `@noix-dev/brix-tokens/tone` at run time. */}
        <Badge tone={{ colour: '#f97316' }} dot>
            Rental
        </Badge>
        <Button variant="brand" size="xl">
            Sign in
        </Button>
        <FormField label="Name" labelVariant="caps" note="As on the invoice">
            {({ id, describedBy }) => <Input id={id} aria-describedby={describedBy} />}
        </FormField>
        <Table>
            <TableBody>
                <TableEmpty colspan={2} loading>
                    Nothing yet
                </TableEmpty>
            </TableBody>
        </Table>
        <AppearancePicker themes={['kingfisher']} storagePrefix="proof" />
        <Checkbox value="indeterminate" aria-label="All parts" />
        <Dialog open title="Book the bench" onOpenChange={() => {}}>
            <Select defaultValue="low">
                <SelectTrigger aria-label="Priority">
                    <SelectValue placeholder="Job priority" />
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value="low">Low</SelectItem>
                </SelectContent>
            </Select>
        </Dialog>
        <MenuRoot>
            <MenuTrigger>Actions</MenuTrigger>
            <MenuContent>
                <MenuItem onSelect={() => {}}>Rear wheel truing</MenuItem>
            </MenuContent>
        </MenuRoot>
        <ConfirmDialog open title="Delete the repair job?" onConfirm={() => {}} onOpenChange={() => {}} />
        <ToastHost />
        <Pagination currentPage={1} lastPage={4} total={83} perPage={25} onPageChange={() => {}} />
        <ColourPicker label="Frame colour" defaultValue="#2A9D8F" />
        <NotificationList
            items={[{ id: 'job-1042', readAt: null }]}
            filters={[{ key: 'all', label: 'All' }]}
            activeFilter="all"
            row={({ item }) => item.id}
        />
        <AddressField label="Workshop address" />
        <NavSidebar
            aria-label="Workshop"
            current="/jobs"
            items={[
                {
                    section: 'Bench',
                    children: [
                        { label: 'Repair jobs', to: '/jobs' },
                        { label: 'Parts', children: [{ label: 'Spokes', to: '/parts/spokes' }] },
                    ],
                },
            ]}
        />
        <DataTable
            columns={[
                { key: 'job', label: 'Job', sortable: true },
                { key: 'customer', label: 'Customer' },
            ]}
            rows={[{ job: 'W-1042', customer: 'Ada' }]}
            rowKey={(row) => row.job}
            visibleKeys={['job', 'customer']}
            sort={null}
            cells={{ job: ({ row }) => row.job, customer: ({ row }) => row.customer }}
        />
        {/* Both cropper doors, used so a bundler resolves them. `src: null` keeps the dialog from
            touching the cropper at run time, and nothing here is run anyway. */}
        <ImageCropDialog open={false} src={null} onApply={() => {}} onCancel={() => {}} />
        <ImageUpload previewUrl={null} recropUrl={null} hasFile={false} convertPdf={async (file) => file} />
        {/* The chart, editor and comment doors, used so a bundler resolves them. Nothing here is
            run, so no colour is read and no editor is constructed. */}
        <BarChart labels={['Mon', 'Tue']} values={[4, 7]} />
        <StackedBarChart labels={['Mon']} datasets={[{ label: 'Repairs', values: [3] }]} />
        <LineChart label="Bench" timestamps={[0, 1]} series={[{ id: 'a', label: 'A', values: [1, 2] }]} />
        <ComboChart
            label="Revenue"
            labels={['Oct']}
            bars={[{ id: 'a', label: 'Repairs', values: [3] }]}
            lines={[{ id: 'b', label: 'Plans', values: [2] }]}
        />
        <ScatterChart
            label="Bills"
            xLabel="Time"
            yLabel="Bill"
            series={[{ id: 'a', label: 'A', points: [{ x: 1, y: 2, size: 3 }] }]}
        />
        <RadarChart
            label="Bench check"
            axes={[
                { id: 'a', label: 'A' },
                { id: 'b', label: 'B' },
                { id: 'c', label: 'C' },
            ]}
            series={[{ id: 's', label: 'S', values: [1, 2, 3] }]}
        />
        <CodeEditor
            defaultValue="const wheel = 28;"
            contentAttributes={{ 'aria-label': 'Job script' }}
            diagnostics={[{ line: 1, severity: 'warning', message: 'Check the name.' }]}
        />
        <RichEditor
            defaultValue="<p>Rear wheel truing</p>"
            contentAttributes={{ 'aria-label': 'Job notes' }}
            mentions={{ items: async () => [{ id: 'jb', label: 'Jonas Brandt' }] }}
            tables
            upload={async () => ({ src: 'https://example.test/hub.jpg' })}
        />
        <CommentComposer
            defaultValue="<p>The rear hub needs new bearings</p>"
            levels={[
                { key: 'private', label: 'My team only', reach: 0 },
                { key: 'shared', label: 'Shared inside', reach: 1 },
            ]}
        />
        <ChatComposer defaultValue="" label="Message Workshop team" />
        <span>{SYNTAX_ROLES.length}</span>
        <QrCode value="https://example.test/pair" label="Code for the workshop app" />
        <CheckIcon className="size-5" />
        <LocationMap
            tileUrl="https://tiles.example.test/{z}/{x}/{y}.png"
            attribution="Tiles © Example Maps"
            label="Pick-up point"
        />
        <PointMap
            tileUrl="https://tiles.example.test/{z}/{x}/{y}.png"
            attribution="Tiles © Example Maps"
            label="Vans on the road"
            points={[{ id: 'van-1', label: 'Van 1', lat: 50.9413, lng: 6.9583 }]}
        />
        {/* The date doors, used so a bundler resolves them. Every field starts closed, so no
            calendar is built, and nothing here is run anyway. */}
        <DatePicker defaultValue="2026-12-10" aria-label="Bike drop-off date" />
        <UntilDatePicker defaultOpenEnd aria-label="Warranty end" />
        <DateRangePicker defaultFrom="2026-12-10" defaultTo="2026-12-14" aria-label="Workshop booking period" />
        <DateTimePicker defaultValue="2026-12-10T14:30:00Z" aria-label="Bike pickup date and time" />
        <CalendarView events={[{ id: 1, title: 'Wheel build', start: '2026-12-10T09:30:00Z' }]} defaultDate="2026-12-10" />
        <MonthNavigator defaultDate="2026-12-10" marks={[{ day: '2026-12-10' }]} weekNumbers />
        <RecurrenceField defaultValue="FREQ=WEEKLY;BYDAY=TH" start="2026-12-10" aria-label="Repeats" />
        <RuleBuilder fields={[{ key: 'job.readySince', label: 'Ready since', type: 'date' }]} label="Rules" />
        <GanttChart tasks={[{ key: 'fit', label: 'Fit the groupset', start: '2026-12-10', end: '2026-12-11' }]} label="Frame rebuild" today="2026-12-10" />
        <WorkflowBuilder defaultValue={{ version: 1, trigger: null, steps: [] }} label="Workflow" />
    </UiLabelsProvider>,
);
JS

(cd "$REACT_APP" && pnpm install --ignore-workspace --no-frozen-lockfile) ||
    fail "the react install failed"
assert_tarball_pins "$REACT_APP"
assert_one_positioning_library "$REACT_APP"

# `radix-ui`, the headless primitive library (ADR 0023), arrives through the React package's own
# `dependencies` and through nothing else: this application's manifest does not name it, so
# finding it installed, and resolvable from the package's own directory, proves the tarball
# carries the declaration. The four primitive families the page renders are asserted on the bundle
# after the build.
grep -qF '"radix-ui"' "$REACT_APP/package.json" &&
    fail "the react application's own manifest names radix-ui: the install below would prove nothing"
compgen -G "$REACT_APP/node_modules/.pnpm/radix-ui@*" >/dev/null ||
    fail "the react application has no radix-ui installed: the react package's dependencies did not carry it"
(cd "$REACT_APP/node_modules/@noix-dev/brix-react" && node -e "require.resolve('radix-ui/package.json')") ||
    fail "radix-ui does not resolve from the installed react package"

# The date doors' three libraries depend on one another: `react-aria` depends on
# `@internationalized/date` and pins `react-stately` to one exact version, and `react-stately`
# depends on `@internationalized/date` too. The family builds its dates with the application's
# `@internationalized/date` and hands them to the hooks, and builds its state with the
# application's `react-stately` and hands it to `react-aria`. That two copies would break the
# calendar is NOT measured: asserting one copy of each is a precaution, and it also keeps a
# consumer's bundle from carrying the calendar state twice. So the install is asserted to hold ONE
# version of each of those two. It holds because the application's ranges and `react-aria`'s own
# resolve to the same releases today (measured: `@internationalized/date` 3.12.4, `react-stately`
# 3.52.0, the version `react-aria` 3.54.0 pins exactly). The `react-stately` half can go red with
# no change in this repository: a `react-stately` release published outside it that parts from
# `react-aria`'s exact pin reddens this line. That is intended, because a consumer who declares the
# package's own `react-stately` range gets the same split, and this is the line that says so.
for date_library in @internationalized+date react-stately; do
    copies="$(compgen -G "$REACT_APP/node_modules/.pnpm/$date_library@*" | wc -l | tr -d ' ')"
    [ "$copies" = 1 ] ||
        fail "the react application has $copies installed copies of ${date_library/+//}, not one: the date doors' libraries do not meet on one copy"
done

(cd "$REACT_APP" && pnpm exec vite build) ||
    fail "the react build failed: the shipped .tsx did not compile with the React and Tailwind plugins alone"

REACT_CSS_FILES=("$REACT_APP"/dist/assets/*.css)
[ -e "${REACT_CSS_FILES[0]}" ] || fail "the react build emitted no CSS"
REACT_JS_FILES=("$REACT_APP"/dist/assets/*.js)
[ -e "${REACT_JS_FILES[0]}" ] || fail "the react build emitted no JavaScript"
grep -qF -- "$MAP_SHEET_WITNESS" "${REACT_CSS_FILES[@]}" ||
    fail "the react build's CSS has no map stylesheet: leaflet.css did not come in through the door"
# The tone module's witness, as in the Vue application: the Badge in a colour tone reaches it.
grep -qF 'reads its floor against the grounds' "${REACT_JS_FILES[@]}" ||
    fail "the react bundle does not carry @noix-dev/brix-tokens/tone through the barrel's colour tone"

# `bg-gray-100` is the Badge's `gray` tone, written in `components/badge/index.ts` and in no
# other file this application can see: not in the tokens, not in the other families, not in this
# application's own files (which render the neutral and teal tones, never `gray`). Tailwind emits
# a utility only when it scanned a file that writes it, which makes it the witness for
# `@source './components'` arriving through the one stylesheet. (`text-[10.5px]` would not do:
# `Keycap` and `FormField` write it too.)
grep -qF 'bg-gray-100' "${REACT_CSS_FILES[@]}" ||
    fail "built CSS has no badge utility: Tailwind did not compile the react package's classes"
# The same witness for the Button: `rounded-[min(var(--radius-md),10px)]` is written in
# `components/button/index.ts` and in no other file of the react package, and it is an arbitrary
# value, so its declaration reaches the CSS only when Tailwind scanned that file. The Vue
# application's `group/button` does not serve here: this application renders nothing that
# compiles a rule naming it. (`text-[15px]` would not do either: `Input` writes it too.)
grep -qF 'min(var(--radius-md),10px)' "${REACT_CSS_FILES[@]}" ||
    fail "built CSS has no button utility: Tailwind did not compile the react package's button classes"
# The same witness for `FormField` and `Input`, which the page renders together. `tracking-[0.1em]`
# is the caps label's own class, written in `components/form-field/FormField.tsx` and nowhere this
# application can see; `file:h-6` is written only in `components/input/Input.tsx`. Each is an
# arbitrary or variant utility, emitted only when Tailwind scanned the package's source.
grep -qF 'tracking-\[0\.1em\]' "${REACT_CSS_FILES[@]}" ||
    fail "built CSS has no form-field utility: Tailwind did not compile the react package's form-field classes"
grep -qF 'file\:h-6' "${REACT_CSS_FILES[@]}" ||
    fail "built CSS has no input utility: Tailwind did not compile the react package's input classes"
# The components themselves are in the bundle, not only their classes. Bare values, as in the
# rest of this script, because the shape around a literal is the minifier's to choose:
# `form-field` is FormField's own `data-slot` value, and `file:inline-flex` is written only in
# `components/input/Input.tsx` (verified: no other source file under `packages/react/src`).
grep -qF 'form-field' "${REACT_JS_FILES[@]}" ||
    fail "the react bundle does not carry FormField"
grep -qF 'file:inline-flex' "${REACT_JS_FILES[@]}" ||
    fail "the react bundle does not carry Input"
# `Table` with a `TableEmpty` row and `AppearancePicker`, each imported by name above. In the
# CSS, `border-t-transparent` is written only in `components/table/TableEmpty.tsx` (the loading
# spinner) and `aria-expanded:ring-1` only in `components/appearance-picker/AppearancePicker.tsx`
# (the popover trigger), so each reaches the stylesheet only when Tailwind scanned that file. In
# the bundle, each witness is a string written in exactly one shipped file of `packages/react/src`
# (verified by grep, tests aside): `table-container` is the `data-slot` of `Table`'s scrolling box
# (`components/table/Table.tsx`), `table-empty` that of the `TableEmpty` row
# (`components/table/TableEmpty.tsx`), and `appearance-trigger` the popover trigger's `data-testid`
# (`components/appearance-picker/AppearancePicker.tsx`). The picker's own `data-slot`,
# `appearance-picker`, would not do: `src/index.ts` writes it as well, as an import specifier.
grep -qF 'border-t-transparent' "${REACT_CSS_FILES[@]}" ||
    fail "built CSS has no table utility: Tailwind did not compile the react package's table classes"
grep -qF 'aria-expanded\:ring-1' "${REACT_CSS_FILES[@]}" ||
    fail "built CSS has no appearance picker utility: Tailwind did not compile the react package's appearance picker classes"
grep -qF 'table-container' "${REACT_JS_FILES[@]}" ||
    fail "the react bundle does not carry Table"
grep -qF 'table-empty' "${REACT_JS_FILES[@]}" ||
    fail "the react bundle does not carry TableEmpty"
grep -qF 'appearance-trigger' "${REACT_JS_FILES[@]}" ||
    fail "the react bundle does not carry AppearancePicker"
# The four primitive families (ADR 0023), each imported by name above. Each witness is a string
# written in exactly one shipped file of `packages/react/src` (tests aside: checked just below, on
# the source tree) and in no file of `radix-ui`, React or the core (verified by grep, and checked
# by nothing): `data-[state=indeterminate]:border-primary` is the
# half-ticked box's edge in `components/checkbox/Checkbox.tsx`, `dialog-footer` the footer row's
# `data-testid` in `components/dialog/Dialog.tsx`, `data-[size=sm]:h-7` the small trigger's height
# in `components/select/SelectTrigger.tsx`, and `menu-item` the row's `data-slot` in
# `components/menu/MenuItem.tsx`. The list's own `data-slot`, `select-content`, would not do: it is
# a substring of the `--radix-select-content-…` names Radix's select writes, which are in the bundle
# whether or not the brix family is. Nor would the close button's `dialog-close`: the cropper
# dialog's docblock names it, so two shipped files write it.
for witness in 'data-[state=indeterminate]:border-primary' 'dialog-footer' 'data-[size=sm]:h-7' \
    'menu-item'; do
    writers="$(grep -rlF -- "$witness" "$REPO/packages/react/src" |
        grep -vE '\.test\.tsx?$|/src/test/' | wc -l | tr -d ' ')"
    [ "$writers" = 1 ] ||
        fail "the witness '$witness' is written in $writers shipped files of packages/react/src, not one"
done
grep -qF 'data-[state=indeterminate]:border-primary' "${REACT_JS_FILES[@]}" ||
    fail "the react bundle does not carry Checkbox"
grep -qF 'dialog-footer' "${REACT_JS_FILES[@]}" ||
    fail "the react bundle does not carry Dialog"
grep -qF 'data-[size=sm]:h-7' "${REACT_JS_FILES[@]}" ||
    fail "the react bundle does not carry Select"
grep -qF 'menu-item' "${REACT_JS_FILES[@]}" ||
    fail "the react bundle does not carry MenuItem"
# The three composing families, each imported by name above, with a witness held to the same
# rule as the four before them (checked just below, on the source tree, and in no file of
# `radix-ui`, React or the core by grep): `confirm-dialog-confirm` is the confirming button's
# `data-testid` in `components/confirm-dialog/ConfirmDialog.tsx`, `toast-close` a toast's close
# button's in `components/toast/ToastHost.tsx`, and `page-show-all-dialog` the prompt's in
# `components/pagination/Pagination.tsx`. The host's own marker, `toast-host`, would not do: the
# dialog family writes it too, because a press on a toast must not dismiss a dialog.
for witness in 'confirm-dialog-confirm' 'toast-close' 'page-show-all-dialog'; do
    writers="$(grep -rlF -- "$witness" "$REPO/packages/react/src" |
        grep -vE '\.test\.tsx?$|/src/test/' | wc -l | tr -d ' ')"
    [ "$writers" = 1 ] ||
        fail "the witness '$witness' is written in $writers shipped files of packages/react/src, not one"
done
grep -qF 'confirm-dialog-confirm' "${REACT_JS_FILES[@]}" ||
    fail "the react bundle does not carry ConfirmDialog"
grep -qF 'toast-close' "${REACT_JS_FILES[@]}" ||
    fail "the react bundle does not carry ToastHost"
grep -qF 'page-show-all-dialog' "${REACT_JS_FILES[@]}" ||
    fail "the react bundle does not carry Pagination"
# The three families of the popover slice, each imported by name above, with a witness held to
# the same rule (checked just below, on the source tree, and in no file of `radix-ui`, React or
# the core by grep): `colour-dot` is the trigger's colour dot's `data-testid` in
# `components/colour-picker/ColourPicker.tsx`, `notification-list-trigger` the bell's `data-slot`
# in `components/notification-list/NotificationList.tsx`, and `address-edit` the edit button's
# `data-testid` in `components/address-field/AddressField.tsx`. A family's directory name would not
# do: `src/index.ts` writes each as an import specifier.
for witness in 'colour-dot' 'notification-list-trigger' 'address-edit'; do
    writers="$(grep -rlF -- "$witness" "$REPO/packages/react/src" |
        grep -vE '\.test\.tsx?$|/src/test/' | wc -l | tr -d ' ')"
    [ "$writers" = 1 ] ||
        fail "the witness '$witness' is written in $writers shipped files of packages/react/src, not one"
done
grep -qF 'colour-dot' "${REACT_JS_FILES[@]}" ||
    fail "the react bundle does not carry ColourPicker"
grep -qF 'notification-list-trigger' "${REACT_JS_FILES[@]}" ||
    fail "the react bundle does not carry NotificationList"
grep -qF 'address-edit' "${REACT_JS_FILES[@]}" ||
    fail "the react bundle does not carry AddressField"
# The two families of the navigation and data table slice, each imported by name above, with a
# witness held to the same rule (checked just below, on the source tree, and in no file of
# `radix-ui`, React or the core by grep): `nav-sidebar` is the column's `data-slot` in
# `components/nav/NavSidebar.tsx`, and `data-table-toolbar` the toolbar's `data-testid` in
# `components/data-table/DataTable.tsx`. (`nav-sidebar` is also prose in the tokens package's
# `contract.json`, which nothing in this application imports.) The table's own `data-testid`,
# `data-table`, would not do: `src/index.ts` writes it as part of an import specifier.
for witness in 'nav-sidebar' 'data-table-toolbar'; do
    writers="$(grep -rlF -- "$witness" "$REPO/packages/react/src" |
        grep -vE '\.test\.tsx?$|/src/test/' | wc -l | tr -d ' ')"
    [ "$writers" = 1 ] ||
        fail "the witness '$witness' is written in $writers shipped files of packages/react/src, not one"
done
grep -qF 'nav-sidebar' "${REACT_JS_FILES[@]}" ||
    fail "the react bundle does not carry NavSidebar"
grep -qF 'data-table-toolbar' "${REACT_JS_FILES[@]}" ||
    fail "the react bundle does not carry DataTable"
# A stage-25 chart kind through the root barrel, with a witness held to the same rule: the radar's
# axes `data-slot`, `radar-chart-axes`, written in `components/radar-chart/RadarChart.tsx` alone.
writers="$(grep -rlF -- 'radar-chart-axes' "$REPO/packages/react/src" |
    grep -vE '\.test\.tsx?$|/src/test/' | wc -l | tr -d ' ')"
[ "$writers" = 1 ] ||
    fail "the witness 'radar-chart-axes' is written in $writers shipped files of packages/react/src, not one"
grep -qF 'radar-chart-axes' "${REACT_JS_FILES[@]}" ||
    fail "the react bundle does not carry RadarChart"
# The two cropper doors, each imported from its own subpath above, with a witness held to the same
# rule (checked just below, on the source tree): `image-upload-recrop` is the recrop button's
# `data-testid` in `components/image-upload/ImageUpload.tsx`, and `crop-stage` the stage's class in
# `components/image-crop-dialog/ImageCropDialog.tsx` — the Vue application's two witnesses, which
# the React twins write unchanged. The library's own witness is held to the opposite rule, as the
# focus guard below is: `cropper-shade` is an element name in `cropperjs`'s default template and is
# written in NO file of `packages/react/src`, so it reaches the bundle only through the library.
# (The Vue application's `cropper-canvas` would not do here: the React dialog names it in a
# comment, so the rule could not tell the library from the family.)
for witness in 'image-upload-recrop' 'crop-stage'; do
    writers="$(grep -rlF -- "$witness" "$REPO/packages/react/src" |
        grep -vE '\.test\.tsx?$|/src/test/' | wc -l | tr -d ' ')"
    [ "$writers" = 1 ] ||
        fail "the witness '$witness' is written in $writers shipped files of packages/react/src, not one"
done
if grep -rqF -- 'cropper-shade' "$REPO/packages/react/src"; then
    fail "the library witness 'cropper-shade' is written in packages/react/src: it no longer proves the library"
fi
grep -qF 'image-upload-recrop' "${REACT_JS_FILES[@]}" ||
    fail "the react bundle does not carry ImageUpload: @noix-dev/brix-react/image-upload did not carry the family"
grep -qF 'crop-stage' "${REACT_JS_FILES[@]}" ||
    fail "the react bundle does not carry ImageCropDialog: @noix-dev/brix-react/image-crop-dialog did not carry the family"
grep -qF 'cropper-shade' "${REACT_JS_FILES[@]}" ||
    fail "the react bundle has no cropper library: cropperjs did not reach the bundle through its door"
# The four other doors, four families and nine components behind them, each imported from its
# subpath above. A witness is held to the one-writer rule (checked just below, on the source tree):
# `give it a role in its color` is the end of the error `components/chart/StackedBarChart.tsx`
# throws for a series past the palette, `line-chart-plot` the plot's `data-slot` in
# `components/chart/LineChart.tsx`, `combo-chart-plot` the same in
# `components/chart/ComboChart.tsx`, `scatter-chart-key` the size key's `data-slot` in
# `components/chart/ScatterChart.tsx`, `insertAtCursor` the handle method
# `components/code-editor/CodeEditor.tsx` exposes (a property name, which the minifier keeps),
# `rich-editor-toolbar` the toolbar's `data-testid` in `components/rich-editor/RichEditor.tsx`
# and `comment-composer-header` the header's `data-slot` in
# `components/comments/CommentComposer.tsx`, and `chat-composer-foot` the chat composer's footer
# `data-slot` in `components/chat/ChatComposer.tsx`. The bar chart writes no literal of its own that the
# library does not also carry, so its witness is a bar option with the value only it gives:
# `borderRadius: 5` in the source, looked for in the bundle beside the `maxBarThickness:28` that
# follows it (either name alone would not do: both are chart.js option names, in the bundle with
# the library, and `ComboChart.tsx` gives the second the same value). The family directories' names would not do: `rich-editor` is written in four shipped
# files, `code-editor` in two, and `comment-composer` in three.
# The three date doors, four components behind them, each imported from its subpath above, with
# a witness held to the same one-writer rule: `date-field-sheet` is the small-screen sheet's
# `data-testid` in `components/date-picker/DateField.tsx`, the field all three families draw,
# `until-date-picker` the open-end row's `data-slot` in
# `components/date-picker/UntilDatePicker.tsx`, `date-range-preset-` the prefix of a preset row's
# `data-testid` in `components/date-range-picker/DateRangePicker.tsx` (a template literal, which
# the minifier keeps whole), and `date-time-picker-times` the time list's `data-testid` in
# `components/date-time-picker/DateTimePicker.tsx`. The date picker's own `data-slot` would not do:
# `date-picker` is written in nine shipped files, every one that names its directory included.
# The calendar view's witness is its agenda day's `data-slot`, `calendar-view-agenda-day`, written
# in `components/calendar-view/CalendarView.tsx` alone, the month navigator's its week column's
# `data-slot`, `month-navigator-week-col`, written in `components/month-navigator/MonthNavigator.tsx`
# alone, the recurrence field's its builder's `data-slot`, `recurrence-field-builder`, written in
# `components/recurrence-field/RecurrenceField.tsx` alone, the rule builder's its Add a group
# button's `data-slot`, `rule-builder-add-group`, written in
# `components/rule-builder/RuleBuilder.tsx` alone, the Gantt chart's its separator's
# `data-slot`, `gantt-chart-separator`, written in `components/gantt-chart/GanttChart.tsx` alone,
# the workflow builder's its Tidy button's `data-testid`, `workflow-tidy`, written in
# `components/workflow-builder/WorkflowBuilder.tsx` alone,
# and the QR code's its skeleton's
# `data-slot`, `qr-code-skeleton`, written in `components/qr-code/QrCode.tsx` alone, and the map's
# its attribution's `data-slot`, `location-map-attribution`, written in
# `components/location-map/LocationMap.tsx` alone, and the point map's its Show all button's
# `data-slot`, `point-map-fit`, written in `components/point-map/PointMap.tsx` alone.
REACT_DOOR_FAMILY_WITNESSES=(
    'borderRadius: 5,|borderRadius:5,maxBarThickness:28|BarChart|chart'
    'give it a role in its color|give it a role in its color|StackedBarChart|chart'
    'line-chart-plot|line-chart-plot|LineChart|chart'
    'combo-chart-plot|combo-chart-plot|ComboChart|chart'
    'scatter-chart-key|scatter-chart-key|ScatterChart|chart'
    'insertAtCursor|insertAtCursor|CodeEditor|code-editor'
    'rich-editor-toolbar|rich-editor-toolbar|RichEditor|rich-editor'
    'comment-composer-header|comment-composer-header|CommentComposer|comment-composer'
    'chat-composer-foot|chat-composer-foot|ChatComposer|chat-composer'
    'date-field-sheet|date-field-sheet|DatePicker|date-picker'
    'until-date-picker|until-date-picker|UntilDatePicker|date-picker'
    'date-range-preset-|date-range-preset-|DateRangePicker|date-range-picker'
    'date-time-picker-times|date-time-picker-times|DateTimePicker|date-time-picker'
    'calendar-view-agenda-day|calendar-view-agenda-day|CalendarView|calendar-view'
    'month-navigator-week-col|month-navigator-week-col|MonthNavigator|month-navigator'
    'recurrence-field-builder|recurrence-field-builder|RecurrenceField|recurrence-field'
    'rule-builder-add-group|rule-builder-add-group|RuleBuilder|rule-builder'
    'gantt-chart-separator|gantt-chart-separator|GanttChart|gantt-chart'
    'workflow-tidy|workflow-tidy|WorkflowBuilder|workflow-builder'
    'qr-code-skeleton|qr-code-skeleton|QrCode|qr-code'
    'location-map-attribution|location-map-attribution|LocationMap|location-map'
    'point-map-fit|point-map-fit|PointMap|point-map'
)
for entry in "${REACT_DOOR_FAMILY_WITNESSES[@]}"; do
    IFS='|' read -r source_form bundle_form family door <<<"$entry"
    writers="$(grep -rlF -- "$source_form" "$REPO/packages/react/src" |
        grep -vE '\.test\.tsx?$|/src/test/' | wc -l | tr -d ' ')"
    [ "$writers" = 1 ] ||
        fail "the witness '$source_form' is written in $writers shipped files of packages/react/src, not one"
    grep -qF -- "$bundle_form" "${REACT_JS_FILES[@]}" ||
        fail "the react bundle does not carry $family: @noix-dev/brix-react/$door did not carry the family"
done
# Each of the fifteen chart and editor libraries has a witness held to the opposite rule, the cropper
# library's:
# written in NO file of `packages/react/src`, suites included, so it reaches the bundle only
# through the library. Chosen by measuring this bundle, each is a string the library itself writes
# (an error message, a class name, an extension name, an attribute value), except `codemirror`'s:
# that package is a list of other packages' extensions and writes no string of its own, so its
# witness is `cm-tooltip-autocomplete`, written by `@codemirror/autocomplete`, which arrives only as
# a dependency of `codemirror`. That witness arrives in a chunk of its own, because the code
# editor imports `codemirror` inside an effect (measured: the other eight are in the entry chunk,
# the CodeMirror ones through the syntax roles the door lets out), which is why every emitted
# chunk is read.
# Each of the three date libraries has a witness held to the libraries' rule: written in NO file of
# `packages/react/src`, suites included. Chosen by measuring this bundle: `Click to start selecting
# date range` is one of `react-aria`'s own calendar strings (its English catalogue, which the
# calendar hook bundles whole), and `Invalid ISO 8601 date string` the error
# `@internationalized/date` throws from its parser. `react-stately` writes no string of its own in
# the calendar state, and every one of that state's method names is also READ by `react-aria`, so
# its witness is the shape only a definition has: `selectFocusedDate(){`, the method shorthand the
# minifier writes where `useCalendarState` defines it, where `react-aria` writes the call
# `selectFocusedDate()` (measured: one definition in the bundle).
# The QR code's generator, `uqr`, is witnessed by its own error for a value that is neither a
# string nor bytes, which it writes and no file of `packages/react/src` does. The generator is
# loaded with `import()`, so it arrives in a chunk of its own. The map library, `leaflet`, is
# witnessed by `_leaflet_id`, the property it stamps on every object it tracks, chosen from its
# source and not measured in a bundle (this proof has not been run since the door arrived).
REACT_DOOR_LIBRARY_WITNESSES=(
    'chart.js|Canvas is already in use'
    'codemirror|cm-tooltip-autocomplete'
    '@codemirror/view|Calls to EditorView.update are not allowed'
    '@codemirror/state|Cyclic dependency between fields and/or facets'
    '@codemirror/language|Invalid indent unit'
    '@lezer/highlight|Can not derive from a modified tag'
    '@tiptap/core|there is no window object available'
    '@tiptap/starter-kit|starterKit'
    '@tiptap/extension-link|noopener noreferrer nofollow'
    "${PRESET_LIBRARY_WITNESSES[@]}"
    'react-aria|Click to start selecting date range'
    'react-stately|selectFocusedDate(){'
    '@internationalized/date|Invalid ISO 8601 date string'
    'uqr|only supports encoding string and binary data'
    'leaflet|_leaflet_id'
)
for entry in "${REACT_DOOR_LIBRARY_WITNESSES[@]}"; do
    IFS='|' read -r library witness <<<"$entry"
    if grep -rqF -- "$witness" "$REPO/packages/react/src"; then
        fail "the library witness '$witness' is written in packages/react/src: it no longer proves $library"
    fi
    grep -qF -- "$witness" "${REACT_JS_FILES[@]}" ||
        fail "the react bundle has no $library: the witness '$witness' did not reach the bundle through its door"
done
# And the library itself, through those families rather than around them: `data-radix-focus-guard`
# is written by Radix's focus guards, which its dialog mounts, and in no file of the brix packages.
grep -qF 'data-radix-focus-guard' "${REACT_JS_FILES[@]}" ||
    fail "the react bundle has no radix-ui: the primitive families did not bring their library"
# The framework-free claim, from the other end: nothing of Vue is in a React application at
# all. The evidence is the INSTALL, as in section 9, because a minified bundle can hold a real
# Vue runtime and still not contain the lowercase string (the header says as much of bundles).
for vue_package in vue @vue/shared @vue/runtime-core; do
    if [ -e "$REACT_APP/node_modules/$vue_package" ] ||
        compgen -G "$REACT_APP/node_modules/.pnpm/${vue_package/\//+}@*" >/dev/null; then
        fail "the react application has $vue_package installed: the react package or the core pulled in Vue"
    fi
done
# A second, weaker line on the bundle, on names only a Vue runtime writes: the property it sets on
# the element an application mounts on, the flags it marks reactive values with, and the
# compile-time flags its bundler builds read, which nothing defines in this application. A bare
# case-insensitive `vue` stopped working when the editor libraries reached this bundle: the
# minifier named two of the rich editor library's functions `vue` and `Vue` (measured), and a
# property name survives minification where an identifier does not.
if grep -qE '__vue_app__|__v_isRef|__v_isReactive|__VUE_' "${REACT_JS_FILES[@]}"; then
    fail "the react bundle carries a Vue runtime name: the react package or the core reached a Vue module"
fi
echo "react css: $(cat "${REACT_CSS_FILES[@]}" | wc -c | tr -d ' ') bytes in ${#REACT_CSS_FILES[@]} file(s), js: $(cat "${REACT_JS_FILES[@]}" | wc -c | tr -d ' ') bytes in ${#REACT_JS_FILES[@]} file(s), totals across chunks; shipped .tsx compiled with the react and tailwind plugins alone"

# 9. The core on its own, with no framework anywhere.
#
# ADR 0020: `@noix-dev/brix-core` imports no framework, so an application that installs it and
# nothing else builds its whole barrel with no framework plugin at all. This one asserts that
# neither `vue`, `react` nor `radix-ui` is in the install, then imports three values from the barrel, one
# from each of the modules that used to be Vue's (labels, toast, appearance) and builds.
step "building the core package alone, with no framework"
CORE_APP="$WORK/core-app"
mkdir -p "$CORE_APP/src"

cat >"$CORE_APP/package.json" <<JSON
{
  "name": "brix-proof-core-only-app",
  "version": "0.0.0",
  "private": true,
  "packageManager": "$PACKAGE_MANAGER",
  "type": "module",
  "scripts": { "build": "vite build" },
  "dependencies": {
    "@noix-dev/brix-core": "file:$CORE_TGZ"
  },
  "devDependencies": {
    "vite": "^7.3.7"
  }
}
JSON

cp "$TOKENS_APP/index.html" "$CORE_APP/index.html"

cat >"$CORE_APP/src/main.js" <<'JS'
import { applyThemeName, mergeUiLabels, toast } from '@noix-dev/brix-core';

// Used, so a bundler cannot drop the barrel before resolving it.
applyThemeName('kingfisher', 'proof.theme');
toast.success(mergeUiLabels({ close: 'Shut' }).close);
JS

(cd "$CORE_APP" && pnpm install --ignore-workspace --no-frozen-lockfile) ||
    fail "the core-only install failed"

for framework in vue react radix-ui; do
    if [ -e "$CORE_APP/node_modules/$framework" ] ||
        compgen -G "$CORE_APP/node_modules/.pnpm/$framework@*" >/dev/null; then
        fail "the core-only application has $framework installed: the scenario proves nothing, or the core declares it"
    fi
done
# The headless library is React's, and the core must not pull it in by any of its packages.
if [ -e "$CORE_APP/node_modules/@radix-ui" ] || compgen -G "$CORE_APP/node_modules/.pnpm/@radix-ui+*" >/dev/null; then
    fail "the core-only application has an @radix-ui package installed: the core reached the React package's library"
fi

(cd "$CORE_APP" && pnpm exec vite build) ||
    fail "the core-only build failed: the core barrel needs a framework or a plugin"

CORE_JS_FILES=("$CORE_APP"/dist/assets/*.js)
[ -e "${CORE_JS_FILES[0]}" ] || fail "the core-only build emitted no JavaScript"
echo "core-only js: $(cat "${CORE_JS_FILES[@]}" | wc -c | tr -d ' ') bytes in ${#CORE_JS_FILES[@]} file(s), totals across chunks, neither vue, react nor radix-ui installed"

# 10. The React package's optional half: nothing in its root barrel may reach a family behind a
# library door, nor any of the libraries those doors carry.
#
# The React twin of section 7's optional half (ADR 0014). This application is the consumer who
# never renders a cropper, a chart or an editor: the React application's manifest with `cropperjs`
# and the fifteen chart and editor libraries deleted, a page that imports `Button` from the barrel and
# no subpath door. It proves two different things, which the summary names separately, as section
# 7 does:
#   - THE INSTALL: none of those libraries is installed (asserted, at the top level and in the
#     store), and the build passes, which is what that consumer gets. It does NOT catch a barrel
#     that reaches a door family: such a build still passes (measured, as section 7 measured for
#     the Vue barrel).
#   - THE MODULE GRAPH: no module of a React cropper, chart, code-editor or rich-editor family,
#     nor the comment composer, nor any of those libraries, nor the optional-peer stand-in for an
#     absent one, is in the graph. This is the check that fails when the barrel exports one of them.
# The three date doors are held the same two ways, with `react-aria`, `react-stately` and
# `@internationalized/date` deleted from the manifest too. For these the build fails on its own as
# well when the barrel reaches a date family (measured; the header says how), but the graph check
# is the one that names every module and stand-in that leaked.
step "building against the React root barrel and checking its module graph for the door families"
BARE_REACT_APP="$WORK/bare-react-app"
mkdir -p "$BARE_REACT_APP/src"

sed -e '/"cropperjs"/d' -e '/"chart\.js"/d' -e '/"codemirror"/d' -e '/"@codemirror\//d' \
    -e '/"@lezer\//d' -e '/"@tiptap\//d' -e '/"react-aria"/d' -e '/"react-stately"/d' \
    -e '/"@internationalized\//d' -e '/"uqr"/d' -e '/"leaflet"/d' "$REACT_APP/package.json" |
    sed 's/"name": "brix-proof-react-app"/"name": "brix-proof-bare-react-app"/' >"$BARE_REACT_APP/package.json"
grep -q 'cropperjs' "$BARE_REACT_APP/package.json" &&
    fail "the bare react application's manifest still names cropperjs"
grep -q 'chart\.js\|codemirror\|@lezer/\|@tiptap/' "$BARE_REACT_APP/package.json" &&
    fail "the bare react application's manifest still names one of the fifteen chart and editor libraries"
grep -q 'react-aria\|react-stately\|@internationalized/' "$BARE_REACT_APP/package.json" &&
    fail "the bare react application's manifest still names one of the three date libraries"
grep -q '"uqr"' "$BARE_REACT_APP/package.json" &&
    fail "the bare react application's manifest still names uqr"
grep -q '"leaflet"' "$BARE_REACT_APP/package.json" &&
    fail "the bare react application's manifest still names leaflet"
cp "$REACT_APP/index.html" "$BARE_REACT_APP/index.html"
cp "$REACT_APP/src/styles.css" "$BARE_REACT_APP/src/styles.css"

cat >"$BARE_REACT_APP/src/main.jsx" <<'JS'
import { Button, RadarChart } from '@noix-dev/brix-react';
import { createRoot } from 'react-dom/client';
import './styles.css';

// The radar, a barrel chart kind drawn in SVG, beside the button: the graph check below holds
// that it reaches neither the chart door nor a chart library.
createRoot(document.getElementById('app')).render(
    <>
        <Button variant="brand">Go</Button>
        <RadarChart
            label="R"
            axes={[
                { id: 'a', label: 'A' },
                { id: 'b', label: 'B' },
                { id: 'c', label: 'C' },
            ]}
            series={[{ id: 's', label: 'S', values: [1, 2, 3] }]}
        />
    </>,
);
JS

(cd "$BARE_REACT_APP" && pnpm install --ignore-workspace --no-frozen-lockfile) ||
    fail "the bare react install failed"
assert_tarball_pins "$BARE_REACT_APP"

# THE INSTALL HALF: an optional peer is installed by nobody, so `cropperjs` is absent here in fact,
# anywhere in the store, and so is every `@cropper/*` package it would bring.
if [ -e "$BARE_REACT_APP/node_modules/cropperjs" ] ||
    compgen -G "$BARE_REACT_APP/node_modules/.pnpm/cropperjs@*" >/dev/null ||
    [ -e "$BARE_REACT_APP/node_modules/@cropper" ] ||
    compgen -G "$BARE_REACT_APP/node_modules/.pnpm/@cropper+*" >/dev/null; then
    fail "the bare react application has cropperjs or a @cropper package installed: the scenario proves nothing"
fi
# The fifteen chart and editor libraries, the same case, and every package of their scopes with
# them: the CodeMirror packages that `codemirror` depends on would arrive only through them.
# The three date libraries, the same case, and the whole `@internationalized` scope with them. This
# is where the React half says the OPPOSITE of the Vue half: section 7 cannot assert the date
# library absent, because `reka-ui` depends on it and so every Vue consumer has it installed; in a
# React tree nothing but the date doors' own peers brings it (`radix-ui` does not), so here it is
# genuinely absent, and the install half holds for it as it does for the cropper.
for door_library in chart.js codemirror @codemirror @lezer @tiptap react-aria react-stately @internationalized uqr leaflet; do
    if [ -e "$BARE_REACT_APP/node_modules/$door_library" ] ||
        compgen -G "$BARE_REACT_APP/node_modules/.pnpm/$door_library[@+]*" >/dev/null; then
        fail "the bare react application has $door_library installed: the scenario proves nothing"
    fi
done

# The React application's two plugins and the graph check: the config is the fourth application's,
# plus the check, which reads the graph and changes nothing about how the package compiles.
cat >"$BARE_REACT_APP/vite.config.js" <<'JS'
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Fails the build when a module of either React cropper family, `cropperjs`, a `@cropper/*`
// package or the optional-peer stand-in for an absent `cropperjs` is in the graph at all, and the
// same for the families behind the chart, editor and comment doors and their fifteen libraries. The
// expression is section 7's, with `brix-react` in place of `brix-vue`. The library is not
// installed here, so a barrel module importing it resolves to no file and Vite stands in a
// virtual module whose id is `__vite-optional-peer-dep:cropperjs:<importer>:false`; the
// `(^|[\/\0:])` prefix is what matches that shape.
const noDoorFamilyFromBarrel = {
    name: 'brix-proof-no-door-family-from-react-barrel',
    buildEnd() {
        const ids = [...this.getModuleIds()];
        // A check that saw no module of the package would pass vacuously.
        if (!ids.some((id) => /[\/]@noix-dev[\/]brix-react[\/]/.test(id))) {
            throw new Error(
                'proof is vacuous: no @noix-dev/brix-react module is in the module graph (the install layout may have changed)',
            );
        }
        const croppers = ids.filter((id) =>
            /[\/]@noix-dev[\/]brix-react[\/].*[\/](image-crop-dialog|image-upload)[\/]|(^|[\/\0:])(cropperjs([\/?:]|$)|@cropper[\/])/.test(id),
        );
        if (croppers.length > 0) {
            throw new Error(
                'the React root barrel reaches the cropper families or cropperjs (ADR 0014):\n  ' + croppers.join('\n  '),
            );
        }
        // The chart, editor and comment doors, with the same shape of check and for the same
        // reason: none of the fifteen libraries is installed here, so a barrel module importing one
        // leaves a virtual optional-peer id, and the family's own modules would be in the graph if
        // the barrel exported it. The comment composer is matched by its two modules rather than
        // by its directory, because `CommentMessage` and `CommentThread` share that directory and
        // belong in the barrel, and the chat composer by its two for the same reason. The code editor imports its library inside an effect, a dynamic
        // import, and a dynamically imported module is in this graph like any other.
        const doors = ids.filter((id) =>
            /[\/]@noix-dev[\/]brix-react[\/].*[\/](chart|code-editor|rich-editor)[\/]|[\/]@noix-dev[\/]brix-react[\/].*[\/]comments[\/](CommentComposer|composer)\.|[\/]@noix-dev[\/]brix-react[\/].*[\/]chat[\/](ChatComposer|composer)\.|(^|[\/\0:])(chart\.js([\/?:]|$)|codemirror([\/?:]|$)|@codemirror[\/]|@lezer[\/]|@tiptap[\/])/.test(id),
        );
        if (doors.length > 0) {
            throw new Error(
                'the React root barrel reaches a chart, editor, comment-composer or chat-composer family, or one of their libraries (ADR 0014):\n  ' +
                    doors.join('\n  '),
            );
        }
        // The date doors, the same shape again: no module of the three date directories, and none
        // of `react-aria`, `react-stately` or the `@internationalized` scope, nor the stand-in Vite
        // writes for one of them (the family imports the first two by subpath, so the stand-in's id
        // carries `react-aria/useCalendar` and the like, which the `[\/]` after the name matches).
        const dates = ids.filter((id) =>
            /[\/]@noix-dev[\/]brix-react[\/].*[\/](date-picker|date-range-picker|date-time-picker|calendar-view|month-navigator|recurrence-field|rule-builder|gantt-chart|workflow-builder)[\/]|(^|[\/\0:])(react-aria([\/?:]|$)|react-stately([\/?:]|$)|@internationalized[\/])/.test(id),
        );
        if (dates.length > 0) {
            throw new Error(
                'the React root barrel reaches a date family, react-aria, react-stately or @internationalized/date (ADR 0014):\n  ' +
                    dates.join('\n  '),
            );
        }
        // The QR code door, the same shape again: no module of its directory, and neither `uqr`
        // nor its stand-in. The family loads the generator with `import()`, which is in this graph
        // like a static import.
        const qrCodes = ids.filter((id) =>
            /[\/]@noix-dev[\/]brix-react[\/].*[\/]qr-code[\/]|(^|[\/\0:])uqr([\/?:]|$)/.test(id),
        );
        if (qrCodes.length > 0) {
            throw new Error(
                'the React root barrel reaches the QR code family or uqr (ADR 0036):\n  ' + qrCodes.join('\n  '),
            );
        }
        // The map door, the same shape: no module of its directory, and neither `leaflet` nor its
        // stand-in.
        const maps = ids.filter((id) =>
            /[\/]@noix-dev[\/]brix-react[\/].*[\/](location|point)-map[\/]|(^|[\/\0:])leaflet([\/?:]|$)/.test(id),
        );
        if (maps.length > 0) {
            throw new Error(
                'the React root barrel reaches the map family or leaflet (ADR 0014):\n  ' + maps.join('\n  '),
            );
        }
    },
};

export default defineConfig({ plugins: [react(), tailwindcss(), noDoorFamilyFromBarrel] });
JS

(cd "$BARE_REACT_APP" && pnpm exec vite build) ||
    fail "the bare react build failed (see the build output above)"

BARE_REACT_JS_FILES=("$BARE_REACT_APP"/dist/assets/*.js)
[ -e "${BARE_REACT_JS_FILES[0]}" ] || fail "the bare react build emitted no JavaScript"
BARE_REACT_CSS_FILES=("$BARE_REACT_APP"/dist/assets/*.css)
[ -e "${BARE_REACT_CSS_FILES[0]}" ] ||
    fail "the bare react build emitted no CSS: the sheet's absence would prove nothing"
if grep -qF -- "$MAP_SHEET_WITNESS" "${BARE_REACT_CSS_FILES[@]}"; then
    fail "the bare react build's CSS carries the map library's stylesheet: something outside the door imports it"
fi
echo "bare react js: $(cat "${BARE_REACT_JS_FILES[@]}" | wc -c | tr -d ' ') bytes in ${#BARE_REACT_JS_FILES[@]} file(s), totals across chunks; no module of @noix-dev/brix-react reaches a door family or its library"

# 11. The editors without their optional libraries.
#
# The rich editor's three presets are opt-in, and their five libraries are optional peers a
# consumer installs only for the preset they give; the code editor's diagnostics are opt-in in the
# same way, with `@codemirror/lint`. So an application per package installs the editor doors with
# the libraries they always need and none of those six, and must:
#   - TYPE-CHECK (`vue-tsc --noEmit`, `tsc --noEmit`, strict, as a Vite template sets it up): the
#     packages ship source, so the consumer's checker reads every module of both families and
#     resolves every `import()` it sees. A type or a specifier of an absent library is an error
#     there, whatever `skipLibCheck` says;
#     the React one without Node's types, so a shipped file there that reads `process` and does
#     not declare it fails it;
#   - BUILD, with each preset library (or its stand-in) reached by `import()` only: Vite stands an
#     absent optional peer in with a virtual module, so the stand-ins ARE in the graph, and what
#     fails a consumer's load is a static import of one;
#   - keep the presets' own modules out of the entry chunk: none of `presetRuntime`,
#     `richEditorUpload`, the mention list, the table menu (and the menu family it draws) is in
#     the static closure of the entry chunk, and the run time IS in a chunk of its own, so the check
#     matches something;
#     the merge fields' run time, their Field menu and a consumer's toolbar menu are held the same
#     way, because the two menus draw the menu family, which must stay out of the entry chunk too;
#   - hold no lint gutter in the entry chunk's static closure: the lint witness, which only the
#     family's diagnostics path reaches, is in a chunk loaded by `import()` if anywhere. The manifest
#     declares neither `@codemirror/lint` nor `@tiptap/pm`, but both arrive in the store through
#     `codemirror` and the tiptap packages, and pnpm links them to the package's optional peers,
#     so for those two the install proves nothing and the chunk check is what speaks.
# Regression-checked three times on 2026-12-10, each time the proof failed and named the cause:
#   - a type imported from `@tiptap/extension-table` in the Vue `tableMenu.ts`: the Vue type check
#     failed (TS2307, cannot find the module), and nothing else did;
#   - a used import of `./presetRuntime` at the top of the Vue `RichEditor.vue`: the build failed
#     on the entry-chunk check, listing the modules it pulled in. (An import used only as `void x`
#     was tree-shaken away and the proof passed: the packages declare `sideEffects`, so such a probe
#     is no regression at all.)
#   - a used import of `./RichEditorMentionList` at the top of the React `RichEditor.tsx`: the
#     React build failed on the entry-chunk check the same way.
# And once on 2026-12-18: a used import of `./RichEditorActionMenu.vue` at the top of the Vue
# `RichEditor.vue` failed the Vue build on the entry-chunk check, which named the action menu and
# the seven modules of the menu family it pulled in.
# The type checks do not catch the second and third: the run time's specifiers carry `@ts-ignore`.
step "building each editor door without its optional libraries, and type-checking it"
plain_editor_check() {
    cat <<'JS'
// Fails the build when a preset package (or its stand-in) is imported statically by anything, and
// when none is in the graph at all, which would mean the check matches nothing. Fails it too when
// the static closure of an entry chunk holds one of the presets' own modules, or when no chunk
// holds the run time.
const presetsByImportOnly = {
    name: 'brix-proof-presets-by-import-only',
    buildEnd() {
        const preset = /(^|[\/\0:])@tiptap[\/](extension-mention|suggestion|extension-table|extension-image)([\/?:]|$)/;
        const seen = [...this.getModuleIds()].filter((id) => preset.test(id));
        if (seen.length === 0) {
            throw new Error('proof is vacuous: no preset library or stand-in is in the module graph');
        }
        const statics = seen.filter((id) => this.getModuleInfo(id).importers.length > 0);
        if (statics.length > 0) {
            throw new Error(
                'a preset library is imported statically (it must load only for its prop):\n  ' +
                    statics.map((id) => `${id} <- ${this.getModuleInfo(id).importers.join(', ')}`).join('\n  '),
            );
        }
    },
    generateBundle(_options, bundle) {
        const own = /[\/]@noix-dev[\/]brix-(vue|react)[\/].*[\/](rich-editor[\/](presetRuntime|richEditorUpload|RichEditorMentionList|RichEditorTableMenu|tableMenu|mergeFieldRuntime|RichEditorFieldMenu|RichEditorActionMenu)\.|menu[\/])/;
        const chunks = Object.values(bundle).filter((file) => file.type === 'chunk');
        const byName = new Map(chunks.map((chunk) => [chunk.fileName, chunk]));
        const runtime = chunks.filter((chunk) =>
            Object.keys(chunk.modules).some((id) => /rich-editor[\/]presetRuntime\./.test(id)),
        );
        if (runtime.length === 0) {
            throw new Error('proof is vacuous: no chunk holds the presets\' run time');
        }
        for (const entry of chunks.filter((chunk) => chunk.isEntry)) {
            const closure = new Set();
            const walk = (name) => {
                if (closure.has(name)) return;
                closure.add(name);
                for (const next of byName.get(name)?.imports ?? []) walk(next);
            };
            walk(entry.fileName);
            const leaked = [...closure].flatMap((name) =>
                Object.keys(byName.get(name)?.modules ?? {}).filter((id) => own.test(id)),
            );
            if (runtime.some((chunk) => closure.has(chunk.fileName)) || leaked.length > 0) {
                throw new Error(
                    'a plain editor\'s entry chunk statically holds the presets\' code:\n  ' + leaked.join('\n  '),
                );
            }
            // The lint library's gutter, which only the family's diagnostics path reaches: in a
            // chunk of its own, loaded by import(), never in what the entry loads statically.
            const lint = [...closure].filter((name) =>
                (byName.get(name)?.code ?? '').includes('cm-lint-marker cm-lint-marker-'),
            );
            if (lint.length > 0) {
                throw new Error('a plain code editor\'s entry chunk statically holds the lint gutter: ' + lint.join(', '));
            }
        }
    },
};
JS
}
assert_no_presets() {
    for preset_package in "${PRESET_PACKAGES[@]}"; do
        if [ -e "$1/node_modules/$preset_package" ] ||
            compgen -G "$1/node_modules/.pnpm/${preset_package/\//+}@*" >/dev/null; then
            fail "$1 has $preset_package installed: the scenario proves nothing"
        fi
    done
    # `codemirror` depends on the lint library and the tiptap packages on `@tiptap/pm`, so both are
    # in the store whatever the manifest says, and pnpm links them to the package's optional peers
    # (measured: the first run of this check failed on exactly that). For those two the scenario is
    # "not declared"; the entry-chunk check holds that the family reaches them by import() only.
    for optional in @codemirror/lint @tiptap/pm; do
        [ -e "$1/node_modules/$optional" ] &&
            fail "$1 has $optional at its top level: the manifest still declares it"
    done
    return 0
}
assert_no_lint_code() {
    grep -qF 'cm-editor' "$1"/dist/assets/*.js ||
        fail "$1's bundle has no code editor library: the scenario built nothing"
}
PLAIN_TSCONFIG='{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "noEmit": true,
    "skipLibCheck": true,
    "isolatedModules": true,
    "jsx": "JSX_MODE",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "types": ["vite/client", "node"]
  },
  "include": ["src"]
}'
# The manifest of the application it is made from, without the six libraries, with a type checker
# (the React one already lists `typescript`).
plain_manifest() {
    sed -e '/"@tiptap\/extension-mention"/d' -e '/"@tiptap\/suggestion"/d' -e '/"@tiptap\/extension-table"/d' \
        -e '/"@tiptap\/extension-image"/d' -e '/"@tiptap\/pm"/d' -e '/"@codemirror\/lint"/d' \
        -e "s/\"name\": \"$2\"/\"name\": \"$3\"/" \
        -e "s|\"vite\": \"^7.3.7\"|\"vite\": \"^7.3.7\", \"@types/node\": \"^26.6.6\"$4|" "$1"
}

PLAIN_APP="$WORK/plain-editor-app"
mkdir -p "$PLAIN_APP/src"
plain_manifest "$APP/package.json" brix-proof-app brix-proof-plain-editor-app \
    ', "typescript": "~5.8.3", "vue-tsc": "^3.3.14"' \
    >"$PLAIN_APP/package.json"
cp "$APP/index.html" "$PLAIN_APP/"
sed -i.bak 's|/src/main.js|/src/main.ts|' "$PLAIN_APP/index.html" && rm "$PLAIN_APP/index.html.bak"
cp "$APP/src/styles.css" "$PLAIN_APP/src/styles.css"
cat >"$PLAIN_APP/src/main.ts" <<'JS'
import { createApp, h } from 'vue';
import { CodeEditor } from '@noix-dev/brix-vue/code-editor';
import { RichEditor } from '@noix-dev/brix-vue/rich-editor';
import './styles.css';

createApp({
    render: () => [
        h(RichEditor, { modelValue: '<p>Rear wheel truing</p>' }),
        h(CodeEditor, { modelValue: 'spokes: 32', contentAttributes: { 'aria-label': 'Job sheet' } }),
    ],
}).mount('#app');
JS
printf '%s\n' "${PLAIN_TSCONFIG/JSX_MODE/preserve}" >"$PLAIN_APP/tsconfig.json"
{
    echo "import tailwindcss from '@tailwindcss/vite';"
    echo "import vue from '@vitejs/plugin-vue';"
    echo "import { defineConfig } from 'vite';"
    plain_editor_check
    echo "export default defineConfig({ plugins: [vue(), tailwindcss(), presetsByImportOnly] });"
} >"$PLAIN_APP/vite.config.js"
(cd "$PLAIN_APP" && pnpm install --ignore-workspace --no-frozen-lockfile) ||
    fail "the plain editor install failed"
assert_tarball_pins "$PLAIN_APP"
assert_no_presets "$PLAIN_APP"
(cd "$PLAIN_APP" && pnpm exec vue-tsc --noEmit -p tsconfig.json) ||
    fail "the plain editor type check failed: a consumer without the optional libraries cannot type-check the editor doors"
(cd "$PLAIN_APP" && pnpm exec vite build) ||
    fail "the plain editor build failed: a preset library was imported statically, or a preset module reached the entry chunk"
grep -qF 'ProseMirror' "$PLAIN_APP"/dist/assets/*.js ||
    fail "the plain editor build has no editor library: the scenario built nothing"
assert_no_lint_code "$PLAIN_APP"

PLAIN_REACT_APP="$WORK/plain-editor-react-app"
mkdir -p "$PLAIN_REACT_APP/src"
# With no Node types, as a browser application's check usually runs: a shipped file that reads
# `process` declares it itself, and this check is where a consumer would meet one that does not.
plain_manifest "$REACT_APP/package.json" brix-proof-react-app brix-proof-plain-editor-react-app \
    ', "@types/react": "^19.3.3", "@types/react-dom": "^19.3.0"' |
    sed 's|, "@types/node": "^26.6.6"||' >"$PLAIN_REACT_APP/package.json"
grep -qF '@types/node' "$PLAIN_REACT_APP/package.json" &&
    fail "the plain editor react manifest still declares Node's types"
cp "$REACT_APP/index.html" "$PLAIN_REACT_APP/index.html"
sed -i.bak 's|/src/main.jsx|/src/main.tsx|' "$PLAIN_REACT_APP/index.html" && rm "$PLAIN_REACT_APP/index.html.bak"
cp "$REACT_APP/src/styles.css" "$PLAIN_REACT_APP/src/styles.css"
cat >"$PLAIN_REACT_APP/src/main.tsx" <<'JS'
import { CodeEditor } from '@noix-dev/brix-react/code-editor';
import { RichEditor } from '@noix-dev/brix-react/rich-editor';
import { createRoot } from 'react-dom/client';
import './styles.css';

createRoot(document.getElementById('app')!).render(
    <>
        <RichEditor defaultValue="<p>Rear wheel truing</p>" contentAttributes={{ 'aria-label': 'Job notes' }} />
        <CodeEditor defaultValue="spokes: 32" contentAttributes={{ 'aria-label': 'Job sheet' }} />
    </>,
);
JS
PLAIN_REACT_TSCONFIG="${PLAIN_TSCONFIG/JSX_MODE/react-jsx}"
printf '%s\n' "${PLAIN_REACT_TSCONFIG/\"vite\/client\", \"node\"/\"vite/client\"}" >"$PLAIN_REACT_APP/tsconfig.json"
grep -qF '"types": ["vite/client"]' "$PLAIN_REACT_APP/tsconfig.json" ||
    fail "the plain editor react tsconfig still names Node's types"
{
    echo "import tailwindcss from '@tailwindcss/vite';"
    echo "import react from '@vitejs/plugin-react';"
    echo "import { defineConfig } from 'vite';"
    plain_editor_check
    echo "export default defineConfig({ plugins: [react(), tailwindcss(), presetsByImportOnly] });"
} >"$PLAIN_REACT_APP/vite.config.js"
(cd "$PLAIN_REACT_APP" && pnpm install --ignore-workspace --no-frozen-lockfile) ||
    fail "the plain editor react install failed"
assert_tarball_pins "$PLAIN_REACT_APP"
assert_no_presets "$PLAIN_REACT_APP"
(cd "$PLAIN_REACT_APP" && pnpm exec tsc --noEmit -p tsconfig.json) ||
    fail "the plain editor react type check failed: a consumer without the optional libraries or Node's types cannot type-check the editor doors"
(cd "$PLAIN_REACT_APP" && pnpm exec vite build) ||
    fail "the plain editor react build failed: a preset library was imported statically, or a preset module reached the entry chunk"
grep -qF 'ProseMirror' "$PLAIN_REACT_APP"/dist/assets/*.js ||
    fail "the plain editor react build has no editor library: the scenario built nothing"
assert_no_lint_code "$PLAIN_REACT_APP"
echo "plain editors: both editor doors type-check and build without their six optional libraries, each reached by import() only, with no preset module in the entry chunk and no lint code"

# 12. A custom element: the components inside a shadow root, and the same components' stylesheet
# for a page someone else owns, compiled without Preflight.
#
# Two recipes, two stylesheets, one application. The SHADOW ROOT takes the tokens package's
# ordinary entry, Preflight included: inside a shadow root Preflight's selectors match that tree
# only, and reach the page around it through `html, :host` alone, which is the host element, the
# widget's own. `./shadow.css` is imported beside the entry, because Tailwind's registrations of
# its custom properties do not count inside a shadow root (its header says why). The DOCUMENT
# recipe is for a page someone else owns: Tailwind's theme and utilities, `./wiring.css`, a theme
# and the components' stylesheet, and no Preflight, because Preflight's type selectors would
# restyle that page.
#
# This application is the consumer both exist for. Installed from the tarballs like the first, it
# defines `<workshop-bench>`, which attaches an open shadow root, adopts one stylesheet built from
# `element.css`, and mounts a Vue application inside it, with `createPortalTarget` pointing the
# overlays at an element in the same root, rendering a `Button`, a `Dialog` and a `Select`. A
# second page, `document.html`, links `document.css`, the document recipe, and nothing else; the
# element never adopts it.
#
# How the element's stylesheet reaches the root, and why it is read from where it is: the entry is
# imported with `?inline` and handed to a constructed sheet in `adoptedStyleSheets`. `?url` with a
# `<link>` would not do: Tailwind's Vite plugin skips a stylesheet imported with `?url` (or `?raw`),
# so the root would get the entry uncompiled. With `?inline` the compiled text exists only as a
# string in the JavaScript, so the build puts that one module in a chunk of its own
# (`manualChunks`), and Node imports the chunk and writes out its one export: the assertions read
# exactly the string `replaceSync` is given, not a second copy built beside it. The document
# stylesheet is an ordinary CSS asset of the build, the one `document.html` links, and is read as
# built.
#
# What it asserts on the element's stylesheet: the rule parse ends balanced (the step prints how
# many rules it read); `shadow.css`'s `@layer properties` block with `:host` in its selector; the
# five layers in the order properties, theme, base, components, utilities; the components' own
# rules (a class each that only the button's, the dialog's and the select's source writes) and
# graphite's theme rule; and Preflight PRESENT (`-webkit-text-size-adjust`, which only Preflight
# writes), so the recipe cannot lose it unnoticed. On the document stylesheet: the parse balanced;
# the same three component rules and the theme rule, so the checks below are not vacuous; no
# Preflight (none of `-webkit-text-size-adjust`, `font: inherit`, or `box-sizing: border-box` on a
# universal selector); and no selector whose FIRST COMPOUND is a type selector, in a selector with
# no class or attribute outside parentheses (`html`, `h1`, `button:hover`), with keyframe
# selectors and at-rule preludes never read as selectors. Both sizes are printed and not gated on.
# What it does NOT prove: `vite build` runs nothing, so whether an overlay opens, positions and
# dismisses correctly inside a real shadow root, or how the components look on the document
# stylesheet, is not established here; that takes a browser.
#
# Regression-checked on 2026-12-11, in the form this section has since the owner gave the shadow
# root Preflight. Three whole runs, each passing sections 1 to 11 and failing here, at the
# assertion meant:
#   - `shadow.css` removed from the element's entry: the `:host` check failed.
#   - the element's `@import '@noix-dev/brix-tokens';` replaced by the three lines of the document
#     recipe (theme, utilities, wiring): the Preflight witness failed. (A first run, with the
#     witness after the layer order check, failed at the order instead, reading `properties,
#     theme, utilities`; the witness was moved ahead and the run repeated.)
#   - `@import 'tailwindcss/preflight' layer(base);` added to the document entry: the
#     `-webkit-text-size-adjust` check on the document stylesheet failed.
# And on this section alone, against tarballs packed from the same tree: a layer statement
# `@layer utilities, theme;` first in the element's entry failed the layer order check; without
# the component stylesheet in the element's entry the button witness failed, and in the document
# entry too; without graphite in the document entry its theme rule check failed; on the document
# entry with Preflight, with the `-webkit-text-size-adjust` check taken out the `font: inherit`
# check failed, and with that one taken out too the universal `box-sizing` check did; `h1 { margin:
# 0 }` added to the document entry failed the bare-selector check and listed `h1`; and
# `document.html` linking no stylesheet failed the single-asset check. The balance check was run
# by hand in the earlier form of this section, on a sheet cut short at 100000 bytes (one block
# left open) and on one with a stray closing brace; it failed on both.
step "building a custom element and a document page, and reading the stylesheet each gets"
ELEMENT_APP="$WORK/element-app"
mkdir -p "$ELEMENT_APP/src"
cat >"$ELEMENT_APP/package.json" <<JSON
{
  "name": "brix-proof-element-app",
  "version": "0.0.0",
  "private": true,
  "packageManager": "$PACKAGE_MANAGER",
  "type": "module",
  "scripts": { "build": "vite build" },
  "dependencies": {
    "@noix-dev/brix-vue": "file:$VUE_TGZ",
    "@noix-dev/brix-core": "file:$CORE_TGZ",
    "@noix-dev/brix-tokens": "file:$TOKENS_TGZ",
    "vue": "^3.5.44"
  },
  "devDependencies": {
    "@tailwindcss/vite": "^4.3.4",
    "@vitejs/plugin-vue": "^6.0.10",
    "tailwindcss": "^4.3.4",
    "vite": "^7.3.7"
  },
  "pnpm": {
    "overrides": { "@noix-dev/brix-core": "file:$CORE_TGZ", "@noix-dev/brix-tokens": "file:$TOKENS_TGZ" }
  }
}
JSON

cat >"$ELEMENT_APP/vite.config.js" <<'JS'
import tailwindcss from '@tailwindcss/vite';
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

// Two pages: the custom element's, and the document page that links the document recipe. The
// shadow root's stylesheet goes in a chunk of its own, so the proof can import it and read the
// string the root adopts.
export default defineConfig({
    plugins: [vue(), tailwindcss()],
    build: {
        rollupOptions: {
            input: { index: 'index.html', document: 'document.html' },
            output: { manualChunks: (id) => (id.includes('/src/element.css?inline') ? 'element-sheet' : undefined) },
        },
    },
});
JS

cat >"$ELEMENT_APP/index.html" <<'HTML'
<!doctype html>
<html lang="en">
    <head><meta charset="UTF-8" /><title>custom element</title></head>
    <body><workshop-bench></workshop-bench><script type="module" src="/src/main.js"></script></body>
</html>
HTML

cat >"$ELEMENT_APP/document.html" <<'HTML'
<!doctype html>
<html lang="en">
    <head><meta charset="UTF-8" /><title>document page</title><link rel="stylesheet" href="/src/document.css" /></head>
    <body><div data-brix-theme="graphite" class="bg-background text-foreground font-sans">document page</div></body>
</html>
HTML

# The shadow root's recipe: the ordinary entry, Preflight included, with `shadow.css` beside it.
cat >"$ELEMENT_APP/src/element.css" <<'CSS'
@import '@noix-dev/brix-tokens/shadow.css';
@import '@noix-dev/brix-tokens';
@import '@noix-dev/brix-tokens/themes/graphite.css';
@import '@noix-dev/brix-vue/styles.css';
CSS

# The document recipe, for a page someone else owns: no Preflight, and the layer order stated here
# because Tailwind's own entry, which states it, is not imported.
cat >"$ELEMENT_APP/src/document.css" <<'CSS'
@layer theme, base, components, utilities;
@import 'tailwindcss/theme' layer(theme);
@import 'tailwindcss/utilities' layer(utilities);
@import '@noix-dev/brix-tokens/wiring.css';
@import '@noix-dev/brix-tokens/themes/graphite.css';
@import '@noix-dev/brix-vue/styles.css';
CSS

cat >"$ELEMENT_APP/src/main.js" <<'JS'
import { createApp, h, ref } from 'vue';
import {
    Button,
    Dialog,
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
    createPortalTarget,
} from '@noix-dev/brix-vue';
import css from './element.css?inline';

class WorkshopBench extends HTMLElement {
    connectedCallback() {
        if (this.shadowRoot) return;
        const root = this.attachShadow({ mode: 'open' });
        const sheet = new CSSStyleSheet();
        sheet.replaceSync(css);
        root.adoptedStyleSheets = [sheet];
        const wrapper = document.createElement('div');
        wrapper.setAttribute('data-brix-theme', 'graphite');
        wrapper.className = 'bg-background text-foreground font-sans';
        // The overlays are drawn here, inside the root, where its stylesheet reaches them.
        const target = document.createElement('div');
        const mount = document.createElement('div');
        wrapper.append(target, mount);
        root.append(wrapper);
        const open = ref(false);
        const size = ref('28');
        createApp({
            render: () => [
                h(Button, { onClick: () => (open.value = true) }, () => 'Book the bench'),
                h(
                    Dialog,
                    { open: open.value, title: 'Book the bench', 'onUpdate:open': (value) => (open.value = value) },
                    () => 'Thursday, 9:30',
                ),
                h(Select, { modelValue: size.value, 'onUpdate:modelValue': (value) => (size.value = value) }, () => [
                    h(SelectTrigger, { 'aria-label': 'Wheel size' }, () => h(SelectValue)),
                    h(SelectContent, null, () => [
                        h(SelectItem, { value: '26' }, () => '26 inch'),
                        h(SelectItem, { value: '28' }, () => '28 inch'),
                        h(SelectItem, { value: '29' }, () => '29 inch'),
                    ]),
                ]),
            ],
        })
            .use(createPortalTarget(target))
            .mount(mount);
    }
}
customElements.define('workshop-bench', WorkshopBench);
JS

(cd "$ELEMENT_APP" && pnpm install --ignore-workspace --no-frozen-lockfile) ||
    fail "the custom element install failed"
assert_tarball_pins "$ELEMENT_APP"
(cd "$ELEMENT_APP" && pnpm exec vite build) ||
    fail "the custom element build failed (see the build output above)"

# The one string the root adopts, out of the chunk that holds it. The entry chunk must import that
# chunk, or the string read here is not the one `replaceSync` is given.
SHEET_CHUNKS=("$ELEMENT_APP"/dist/assets/element-sheet-*.js)
[ "${#SHEET_CHUNKS[@]}" = 1 ] && [ -e "${SHEET_CHUNKS[0]}" ] ||
    fail "the custom element build has no single element-sheet chunk: the stylesheet the root adopts cannot be read"
grep -qF "$(basename "${SHEET_CHUNKS[0]}")" "$ELEMENT_APP"/dist/assets/index-*.js ||
    fail "the custom element's entry chunk does not import $(basename "${SHEET_CHUNKS[0]}"): the string read below is not the one the root gets"
SHEET="$ELEMENT_APP/element-sheet.css"
cp "${SHEET_CHUNKS[0]}" "$ELEMENT_APP/element-sheet.mjs"
node --input-type=module -e "
import { writeFileSync } from 'node:fs';
const values = Object.values(await import('$ELEMENT_APP/element-sheet.mjs'));
if (values.length !== 1 || typeof values[0] !== 'string' || values[0].length === 0) {
    throw new Error('the element-sheet chunk does not export exactly one stylesheet string');
}
writeFileSync('$SHEET', values[0]);
" || fail "the stylesheet string could not be read out of the element-sheet chunk"

# The document stylesheet: the one CSS asset of the build, and the one `document.html` links.
DOC_SHEETS=("$ELEMENT_APP"/dist/assets/*.css)
[ "${#DOC_SHEETS[@]}" = 1 ] && [ -e "${DOC_SHEETS[0]}" ] ||
    fail "the custom element build has not exactly one CSS asset: the document stylesheet cannot be read"
grep -qF "/assets/$(basename "${DOC_SHEETS[0]}")" "$ELEMENT_APP/dist/document.html" ||
    fail "the built document.html does not link $(basename "${DOC_SHEETS[0]}"): the text read below is not the page's"
DOC_SHEET="${DOC_SHEETS[0]}"

# Reads a stylesheet's rules and checks one property of them, by mode: `parse` (the parse ends
# balanced; prints the rule count), `layer-order` (the five layers in Tailwind's order, by first
# appearance), `host-properties` (a rule directly inside `@layer properties` names `:host`),
# `universal-box` (`box-sizing: border-box` on a universal selector) and `bare` (a selector whose
# first compound is a type selector). Comments are stripped; an at-rule's prelude and a keyframe's
# selectors are never collected as selectors. A selector list is split at its top-level commas and
# a selector's first compound at its first top-level combinator.
cat >"$ELEMENT_APP/rules.py" <<'PY'
import re, sys

mode, path = sys.argv[1], sys.argv[2]
text = re.sub(r"/\*.*?\*/", "", open(path, encoding="utf-8").read(), flags=re.S)

rules = []  # (selector, declarations, the at-rule preludes around it, innermost last)
stack = []
layers = []  # the top-level layer names, in order of first appearance


def note_layers(prelude, stack):
    # A layer statement or block outside any other layer; the minifier may drop a statement, so
    # the order is the order the names first appear in.
    m = re.fullmatch(r"@layer\s+([\w\s,.-]+)", prelude)
    if m and not any(s[0] == "at" and s[1].startswith("@layer") for s in stack):
        for name in (part.strip() for part in m.group(1).split(",")):
            if name and name not in layers:
                layers.append(name)

buf, i, n = "", 0, len(text)
while i < n:
    c = text[i]
    if c in "\"'":
        j = i + 1
        while j < n and text[j] != c:
            j += 2 if text[j] == "\\" else 1
        buf += text[i : j + 1]
        i = j + 1
        continue
    if c == "\\":
        buf += text[i : i + 2]
        i += 2
        continue
    if c in "([":
        close, depth, j = ")" if c == "(" else "]", 0, i
        while j < n:
            if text[j] == "\\":
                j += 2
                continue
            if text[j] == c:
                depth += 1
            elif text[j] == close:
                depth -= 1
                if depth == 0:
                    break
            j += 1
        buf += text[i : j + 1]
        i = j + 1
        continue
    if c == "{":
        prelude, buf = buf.strip(), ""
        note_layers(prelude, stack)
        top = stack[-1] if stack else None
        if top and top[0] in ("keyframes", "declarations"):
            stack.append(("declarations",))
        elif prelude.startswith("@"):
            name = re.match(r"@([\w-]+)", prelude).group(1)
            if name.endswith("keyframes"):
                stack.append(("keyframes",))
            elif name in ("property", "font-face", "page", "counter-style", "font-feature-values"):
                stack.append(("declarations",))
            else:
                stack.append(("at", prelude))
        else:
            rule = ("rule", prelude, [], [s[1] for s in stack if s[0] == "at"])
            rules.append(rule)
            stack.append(rule)
    elif c in ";}":
        if c == ";":
            note_layers(buf.strip(), stack)
        if c == "}" and not stack:
            sys.exit("the rule parse closed a block that was never opened: the sheet was not read whole")
        top = stack[-1] if stack else None
        if top and top[0] == "rule" and buf.strip():
            top[2].append(buf.strip())
        buf = ""
        if c == "}":
            stack.pop()
    else:
        buf += c
    i += 1
if stack or buf.strip():
    sys.exit(f"the rule parse did not end balanced ({len(stack)} block(s) left open): the sheet was not read whole")


def split_top(s, separators):
    out, cur, depth, k = [], "", 0, 0
    while k < len(s):
        ch = s[k]
        if ch == "\\":
            cur += s[k : k + 2]
            k += 2
            continue
        if ch in "([":
            depth += 1
        elif ch in ")]":
            depth -= 1
        if depth == 0 and ch in separators:
            out.append(cur)
            cur = ""
        else:
            cur += ch
        k += 1
    return out + [cur]


def items(selector):
    return [s.strip() for s in split_top(selector, ",") if s.strip()]


def outside_parens(s):
    out, depth, k = "", 0, 0
    while k < len(s):
        ch = s[k]
        if ch == "\\":
            out += s[k : k + 2] if depth == 0 else ""
            k += 2
            continue
        if ch == "(":
            depth += 1
        elif ch == ")":
            depth -= 1
        elif depth == 0:
            out += ch
        k += 1
    return out


if mode == "bare":
    found = [
        item
        for rule in rules
        for item in items(rule[1])
        if re.match(r"[a-zA-Z]", split_top(item, " >+~\n\t")[0]) and not re.search(r"[.\[]", outside_parens(item))
    ]
elif mode == "universal-box":
    found = [
        rule[1]
        for rule in rules
        if any(re.fullmatch(r"\*(:.*)?", item) for item in items(rule[1]))
        and any(re.fullmatch(r"box-sizing\s*:\s*border-box(\s*!important)?", d) for d in rule[2])
    ]
elif mode == "parse":
    print(f"{len(rules)} style rules read, the parse balanced")
    found = []
elif mode == "layer-order":
    expected = ["properties", "theme", "base", "components", "utilities"]
    seen = [name for name in layers if name in expected]
    found = [] if seen == expected else [f"layers in order of first appearance: {', '.join(seen) or 'none'}"]
elif mode == "host-properties":
    hosts = [
        rule[1]
        for rule in rules
        if rule[3] and re.fullmatch(r"@layer\s+properties", rule[3][-1]) and ":host" in items(rule[1])
    ]
    found = [] if hosts else ["no rule directly inside @layer properties names :host"]
elif mode == "host-reach":
    # Every declaration a rule naming `:host` makes, outside custom properties: the host element is
    # in the page, so anything else reaches it. Preflight's `html, :host` rule and the colour scheme
    # are the allowed ones; a box, a position, a layer or a stacking context is not.
    allowed = {
        "-webkit-text-size-adjust", "tab-size", "line-height", "font-family", "font-feature-settings",
        "font-variation-settings", "-webkit-tap-highlight-color", "color-scheme",
    }
    found = [
        f"{rule[1]} {{ {d} }}"
        for rule in rules
        if any(":host" in item for item in items(rule[1]))
        for d in rule[2]
        if not d.startswith("--") and d.split(":", 1)[0].strip() not in allowed
    ]
    named = sum(1 for rule in rules if any(":host" in item for item in items(rule[1])))
    print(f"{named} rules name :host")
    # Preflight and shadow.css both name it, so none read means the sheet was not read as built.
    if named == 0:
        found = ["no rule names :host, so nothing was checked"]
else:
    sys.exit(f"unknown mode {mode}")
if len(rules) == 0:
    found = ["no style rule was read at all"]
for item in found[:10]:
    print(f"  {item}", file=sys.stderr)
sys.exit(1 if found else 0)
PY

python3 "$ELEMENT_APP/rules.py" parse "$SHEET" ||
    fail "the shadow root's stylesheet could not be read whole: the checks below would see only part of it"
# Tailwind's own registrations of its custom properties do not count inside a shadow root, so
# `shadow.css` declares them, and `:host` is how the host element gets them.
python3 "$ELEMENT_APP/rules.py" host-properties "$SHEET" ||
    fail "the shadow root's stylesheet has no rule directly inside @layer properties naming :host: shadow.css's declarations did not arrive"
# Preflight is in the shadow root's recipe: the components rely on its element resets there. A
# declaration only Preflight writes, so an entry that loses it fails here, ahead of
# the layer order check, which such an entry fails too.
grep -qF -- '-webkit-text-size-adjust' "$SHEET" ||
    fail "the shadow root's stylesheet holds no -webkit-text-size-adjust: Preflight is not in it, and the components rely on it"
# Tailwind's order, read by first appearance: `properties` lowest, and `base`, with its edge colour
# on every element, below the utilities that set one. Tailwind's entry states it; `shadow.css`
# states none, and gives the same order imported first or last (`tests/shadow-css.test.ts`).
python3 "$ELEMENT_APP/rules.py" layer-order "$SHEET" ||
    fail "the shadow root's stylesheet does not order its layers properties, theme, base, components, utilities (read above): something in the entry states another order"
# The components' own rules, each a class written in one family's source and in nothing else this
# application can see (not the tokens, not the component stylesheet, not this application's own
# files): `active:not-aria-[haspopup]:translate-y-px` only in `components/button/index.ts`,
# `max-h-[90vh]` only in the dialog directory (`DialogSurface.vue`, and a comment in
# `dialogEdges.ts`), `origin-(--reka-select-content-transform-origin)` only in
# `components/select/SelectContent.vue`. Tailwind emits each only when it scanned that file, so
# together they show `@source` reached the components through the entry. Checked on both sheets.
assert_component_rules() {
    local sheet="$1" which="$2"
    grep -qF '.active\:not-aria-\[haspopup\]\:translate-y-px' "$sheet" ||
        fail "the $which has no button rule: Tailwind did not compile the button's classes"
    grep -qF '.max-h-\[90vh\]' "$sheet" ||
        fail "the $which has no dialog rule: Tailwind did not compile the dialog's classes"
    grep -qF '.origin-\(--reka-select-content-transform-origin\)' "$sheet" ||
        fail "the $which has no select rule: Tailwind did not compile the select's classes"
    grep -qE "\[data-brix-theme=(graphite|'graphite'|\"graphite\")\]\{" "$sheet" ||
        fail "the $which has no graphite theme rule"
}
assert_component_rules "$SHEET" "shadow root's stylesheet"

python3 "$ELEMENT_APP/rules.py" parse "$DOC_SHEET" ||
    fail "the document stylesheet could not be read whole: the checks below would see only part of it"
assert_component_rules "$DOC_SHEET" "document stylesheet"
# No Preflight in the document recipe. Each is a declaration only Preflight writes in this build:
# the first two have no utility at all, and the third is the `box-border` utility's too, so it
# counts only on `*`.
grep -qF -- '-webkit-text-size-adjust' "$DOC_SHEET" &&
    fail "the document stylesheet holds -webkit-text-size-adjust: Preflight was compiled in"
grep -qE 'font:[[:space:]]*inherit' "$DOC_SHEET" &&
    fail "the document stylesheet holds font: inherit: Preflight was compiled in"
python3 "$ELEMENT_APP/rules.py" universal-box "$DOC_SHEET" ||
    fail "the document stylesheet sets box-sizing: border-box on a universal selector (listed above): Preflight was compiled in"
# No selector whose first compound is a type selector, unless the selector has a class or an
# attribute outside parentheses. The first compound only: a type selector inside `:where(h1)` or
# `:is(h1,h2)`, or after a combinator (`*>h1`, `[data-brix-theme] h1`) or after `:host`
# (`:host h1`), is not seen. Nothing is allowed by name; `tr:hover>.x`, which an arbitrary variant
# of a table cell compiles to, passes by the rule because of its class.
python3 "$ELEMENT_APP/rules.py" bare "$DOC_SHEET" ||
    fail "the document stylesheet has a selector whose first compound is a type selector, with no class or attribute (listed above)"
ELEMENT_SHEET_BYTES="$(wc -c <"$SHEET" | tr -d ' ')"
ELEMENT_SHEET_GZIP="$(gzip -c "$SHEET" | wc -c | tr -d ' ')"
DOC_SHEET_BYTES="$(wc -c <"$DOC_SHEET" | tr -d ' ')"
DOC_SHEET_GZIP="$(gzip -c "$DOC_SHEET" | wc -c | tr -d ' ')"
echo "custom element: the shadow root's stylesheet is $ELEMENT_SHEET_BYTES bytes, $ELEMENT_SHEET_GZIP gzipped; the document stylesheet is $DOC_SHEET_BYTES bytes, $DOC_SHEET_GZIP gzipped (printed, not gated on)"

# 12a. Widgets: a size ceiling, two elements on one page, and a host page with its own Tailwind.
#
# The custom element above proves the recipe compiles. This section is the widget a stranger ships
# (ADR 0044): three builds in one install, each of a single entry so no chunk is shared between them.
#   - `bench/` defines `<workshop-bench>`: graphite, `host.css`, a `Button`, a `Dialog` and a
#     `Select`, inside an open shadow root, with the portal target inside the element that takes
#     the host's properties. It is the subject of the SIZE CEILING.
#   - `shelf/` defines `<parts-shelf>`, built on its own, so its Vue and its engine are a second
#     copy: kingfisher, the host's accent read from `--brix-accent` and handed to `applyAccent`, and
#     German wording from the dialog's catalogue slice through `createUiLabels`, with
#     `createUiLanguage('de')`.
#   - `host/` is the page both are put on, with its own Tailwind 4 build (`source(none)`, its own
#     `@theme`, a bare `button` rule and a `*` rule that sets `--primary` and `--background`), a
#     `dark` class and `lang="fr"` on its root, and the five host properties on the shelf.
#
# THE CEILINGS. Two, so that a stylesheet's growth does not spend both. The bench's JavaScript:
# every chunk the build writes (the entry and the two tooltip chunks it loads with import()) but
# the one that holds the stylesheet string, gzipped one file at a time at gzip's default level 6
# with no name in the header (`gzip -n`, as a server sends it), summed. And the stylesheet string
# itself, gzipped the same way. Measured on 2026-12-20: JavaScript 93,956 bytes (entry 90,801,
# tooltip chunks 1,670 and 1,485), beside 37,325 for the stylesheet's chunk, which no ceiling
# counts; the stylesheet string 37,060. The ceilings were 108,000 and 42,000, about 15% and 13%
# over; the second is 48,000 since 2026-12-27 (below). The second element's JavaScript, with the accent, is printed and not held: 98,740 bytes
# (entry 92,503), against an entry of 75,656 built without `applyAccent`.
#
# The stylesheet's ceiling is the one that will trip first. It grows with every family the
# catalogue gains, because `styles.css`'s `@source` compiles all of them: 26,514 gzipped bytes on
# 2026-12-11, 37,060 on 2026-12-20, about 10.5 KB in nine days of slices. When it trips, measure
# again and either raise it here on purpose, with the measurement and the date, or narrow what the
# widget compiles (ADR 0044 measures a narrower `@source` and why it was not taken). The same holds
# for the JavaScript ceiling. Vue's build flags are left at their defaults.
#
# TWO ELEMENTS AND THE HOST PAGE, read on the built text: each widget's stylesheet holds its own
# theme and not the other's, and `host.css`'s two rules; every rule that names `:host` in either
# declares custom properties and Preflight's text settings only, so neither element gets a box, a
# position or a stacking context from inside (`rules.py host-reach`, which fails on reading no such
# rule); and every property the host page's build registers with `@property`, which a document's
# registrations apply inside a shadow root too, is declared by `shadow.css` with the value the
# registration gives, or `initial` where it gives none. Neither build writes a `.css` asset. The
# host page's stylesheet is also grepped for brix, as a sanity line on the fixture only: its build
# never sees a brix stylesheet.
#
# IN JSDOM, from the repository's own jsdom (the Vue package's dev dependency, reached with
# `createRequire`; nothing is installed for it), with the host page's built HTML as the document and
# both built entry chunks imported by Node: both elements defined, each root carrying its own
# theme; nothing themed or drawn in the page and the page's head unchanged; the shelf's accent
# derived, its sheet added to the shelf's root's list (jsdom has no `adoptedStyleSheets`, so the
# widgets' list is a plain array: what this shows is that `applyAccent` wrote to the root and not
# the head), and its report's reading of the ring against `--background` equal to the ring on the
# host's surface; the bench's dialog drawn inside its own portal target and nowhere else; while it
# is open, the page body locked (`overflow: hidden`, `pointer-events: none`) and the page's other
# content `aria-hidden`, the bench's own element not; after Escape the body exactly as before; and
# each element's close control in its own wording. jsdom does not lay out or cascade, so how any of
# it LOOKS, whether a host property reaches a role, and focus are not established here.
#
# Not run: two modals open at once from two builds. Each copy of the engine keeps its own focus
# scope, the two pull focus from each other, and jsdom ended in a stack overflow (residuals).
#
# Regression-checked on 2026-12-20, on this section alone against tarballs packed from the same
# tree, each a single edit: the JavaScript ceiling lowered to 90000 failed the size check;
# `host.css` taken out of the shelf's entry failed the host properties check; the bench's portal
# target pointed at `document.body` failed the jsdom run (the dialog outside its root, the page body
# left locked) and stopped it before the second dialog; `:host { position: relative; }` added to
# the bench's entry failed the host-reach check and listed the declaration; the host-reach check
# with every `:host` read as another selector failed on reading none; a stylesheet imported by the
# bench's script failed the asset check; and the host's surface left out of the shelf's grounds
# failed the report check in both modes. The registration check failed on its first run, on
# `--tw-ring-offset-width` (`0` registered, `0px` declared), which is why a zero length is compared
# without its unit.
step "building two widgets and a host page with its own Tailwind, and reading what crosses the root"
WIDGETS="$WORK/widgets"
mkdir -p "$WIDGETS/bench/src" "$WIDGETS/shelf/src" "$WIDGETS/host/src"
cat >"$WIDGETS/package.json" <<JSON
{
  "name": "brix-proof-widgets",
  "version": "0.0.0",
  "private": true,
  "packageManager": "$PACKAGE_MANAGER",
  "type": "module",
  "dependencies": {
    "@noix-dev/brix-vue": "file:$VUE_TGZ",
    "@noix-dev/brix-core": "file:$CORE_TGZ",
    "@noix-dev/brix-tokens": "file:$TOKENS_TGZ",
    "vue": "^3.5.44"
  },
  "devDependencies": {
    "@tailwindcss/vite": "^4.3.4",
    "@vitejs/plugin-vue": "^6.0.10",
    "tailwindcss": "^4.3.4",
    "vite": "^7.3.7"
  },
  "pnpm": {
    "overrides": { "@noix-dev/brix-core": "file:$CORE_TGZ", "@noix-dev/brix-tokens": "file:$TOKENS_TGZ" }
  }
}
JSON

for widget in bench shelf; do
    cat >"$WIDGETS/$widget/vite.config.js" <<'JS'
import tailwindcss from '@tailwindcss/vite';
import vue from '@vitejs/plugin-vue';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

// One entry, rooted here so Tailwind scans this widget alone. The stylesheet string goes in a
// chunk of its own, so the proof can read the string the root adopts.
export default defineConfig({
    root: fileURLToPath(new URL('.', import.meta.url)),
    plugins: [vue(), tailwindcss()],
    build: {
        outDir: 'dist',
        emptyOutDir: true,
        rollupOptions: {
            output: { manualChunks: (id) => (id.includes('/src/element.css?inline') ? 'element-sheet' : undefined) },
        },
    },
});
JS
done
cat >"$WIDGETS/bench/index.html" <<'HTML'
<!doctype html>
<html lang="en">
    <head><meta charset="UTF-8" /><title>bench</title></head>
    <body><workshop-bench></workshop-bench><script type="module" src="/src/main.js"></script></body>
</html>
HTML
cat >"$WIDGETS/shelf/index.html" <<'HTML'
<!doctype html>
<html lang="en">
    <head><meta charset="UTF-8" /><title>shelf</title></head>
    <body><parts-shelf></parts-shelf><script type="module" src="/src/main.js"></script></body>
</html>
HTML
cat >"$WIDGETS/bench/src/element.css" <<'CSS'
@import '@noix-dev/brix-tokens/shadow.css';
@import '@noix-dev/brix-tokens';
@import '@noix-dev/brix-tokens/themes/graphite.css';
@import '@noix-dev/brix-tokens/host.css';
@import '@noix-dev/brix-vue/styles.css';
CSS
cat >"$WIDGETS/shelf/src/element.css" <<'CSS'
@import '@noix-dev/brix-tokens/shadow.css';
@import '@noix-dev/brix-tokens';
@import '@noix-dev/brix-tokens/themes/kingfisher.css';
@import '@noix-dev/brix-tokens/host.css';
@import '@noix-dev/brix-vue/styles.css';
CSS
cat >"$WIDGETS/bench/src/main.js" <<'JS'
import { createApp, h, ref } from 'vue';
import {
    Button,
    Dialog,
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
    createPortalTarget,
} from '@noix-dev/brix-vue';
import css from './element.css?inline';

// One custom element: the tokens, a button, a dialog and a select, inside an open shadow root.
class WorkshopBench extends HTMLElement {
    connectedCallback() {
        if (this.shadowRoot) return;
        const root = this.attachShadow({ mode: 'open' });
        const sheet = new CSSStyleSheet();
        sheet.replaceSync(css);
        root.adoptedStyleSheets = [sheet];
        // The theme element (where a mode class, the densities and the control size go), and
        // inside it the element that takes the host's properties.
        const theme = document.createElement('div');
        theme.setAttribute('data-brix-theme', 'graphite');
        const hostBox = document.createElement('div');
        hostBox.setAttribute('data-brix-host', '');
        hostBox.className = 'bg-background text-foreground font-sans';
        const target = document.createElement('div');
        const mount = document.createElement('div');
        hostBox.append(target, mount);
        theme.append(hostBox);
        root.append(theme);
        const open = ref(false);
        const size = ref('28');
        createApp({
            render: () => [
                h(Button, { onClick: () => (open.value = true) }, () => 'Book the bench'),
                h(
                    Dialog,
                    { open: open.value, title: 'Book the bench', 'onUpdate:open': (value) => (open.value = value) },
                    () => 'Thursday, 9:30',
                ),
                h(Select, { modelValue: size.value, 'onUpdate:modelValue': (value) => (size.value = value) }, () => [
                    h(SelectTrigger, { 'aria-label': 'Wheel size' }, () => h(SelectValue)),
                    h(SelectContent, null, () => [
                        h(SelectItem, { value: '26' }, () => '26 inch'),
                        h(SelectItem, { value: '28' }, () => '28 inch'),
                    ]),
                ]),
            ],
        })
            .use(createPortalTarget(target))
            .mount(mount);
    }
}
customElements.define('workshop-bench', WorkshopBench);
JS
cat >"$WIDGETS/shelf/src/main.js" <<'JS'
import { createApp, h, ref } from 'vue';
import { Button, Dialog, createPortalTarget, createUiLabels, createUiLanguage } from '@noix-dev/brix-vue';
import { accentGrounds, applyAccent } from '@noix-dev/brix-tokens/accent';
import dialogWords from '@noix-dev/brix-core/catalogues/de/dialog.json';
import css from './element.css?inline';

// A second custom element, built on its own: another theme, the host's accent, German wording.
class PartsShelf extends HTMLElement {
    connectedCallback() {
        if (this.shadowRoot) return;
        const root = this.attachShadow({ mode: 'open' });
        const sheet = new CSSStyleSheet();
        sheet.replaceSync(css);
        root.adoptedStyleSheets = [sheet];
        const theme = document.createElement('div');
        theme.setAttribute('data-brix-theme', 'kingfisher');
        const hostBox = document.createElement('div');
        hostBox.setAttribute('data-brix-host', '');
        hostBox.className = 'bg-background text-foreground font-sans';
        const target = document.createElement('div');
        const mount = document.createElement('div');
        hostBox.append(target, mount);
        theme.append(hostBox);
        root.append(theme);
        // The host's accent, read once, derived and measured by the tokens package, against the
        // host's surface and ink where it gives them (one value, so the same in both modes). The
        // colour maths reads hex, rgb(), oklch() and oklab() only, and throws on anything else, so
        // the call is caught: a colour it cannot read leaves the theme's own accent, and the
        // widget still mounts.
        const read = (name) => getComputedStyle(this).getPropertyValue(name).trim();
        const accent = read('--brix-accent');
        if (accent) {
            const surface = read('--brix-surface');
            const text = read('--brix-text');
            const own = accentGrounds('kingfisher');
            const on = (mode) => ({
                ...mode,
                ...(surface ? { background: surface, card: surface, popover: surface } : {}),
                ...(text ? { roles: { ...mode.roles, '--foreground': text } } : {}),
            });
            try {
                this.accentReport = applyAccent(theme, accent, { grounds: { light: on(own.light), dark: on(own.dark) } });
            } catch (error) {
                this.accentError = error;
            }
        }
        const open = ref(false);
        createApp({
            render: () => [
                h(Button, { onClick: () => (open.value = true) }, () => 'Teile ansehen'),
                h(
                    Dialog,
                    { open: open.value, title: 'Regal', 'onUpdate:open': (value) => (open.value = value) },
                    () => 'Kette, 11-fach',
                ),
            ],
        })
            .use(createPortalTarget(target))
            .use(createUiLanguage('de'))
            .use(createUiLabels(dialogWords))
            .mount(mount);
    }
}
customElements.define('parts-shelf', PartsShelf);
JS
cat >"$WIDGETS/host/vite.config.js" <<'JS'
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

// The host page: its own Tailwind 4 build, and nothing of brix.
export default defineConfig({
    root: fileURLToPath(new URL('.', import.meta.url)),
    plugins: [tailwindcss()],
    build: { outDir: 'dist', emptyOutDir: true },
});
JS
cat >"$WIDGETS/host/index.html" <<'HTML'
<!doctype html>
<html lang="fr" class="dark">
    <head><meta charset="UTF-8" /><title>host page</title><link rel="stylesheet" href="/src/page.css" /></head>
    <body class="bg-amber-50 font-serif text-stone-900">
        <h1 class="text-3xl font-bold">The workshop</h1>
        <p class="rounded-none p-4 shadow-lg ring-2 ring-sky-500">Opening hours</p>
        <button class="bg-sky-600 px-3 py-1 text-white">Book a repair</button>
        <workshop-bench></workshop-bench>
        <parts-shelf style="--brix-accent: #b3261e; --brix-radius: 0px; --brix-surface: #fffaf0; --brix-text: #1c1917; --brix-font: Georgia, serif"></parts-shelf>
    </body>
</html>
HTML
cat >"$WIDGETS/host/src/page.css" <<'CSS'
/* A page someone else owns: its own Tailwind, scanning its own page only, its own theme, a bare
   type rule, and two of the theme's role names set on every element, which must not reach in. */
@import 'tailwindcss' source(none);
@source '../index.html';
@theme {
    --color-primary: #0369a1;
    --radius-lg: 0;
    --font-sans: Georgia, serif;
}
button { border-radius: 9999px; }
* { --primary: hotpink; --background: black; }
CSS
cat >"$WIDGETS/page.mjs" <<'JS'
// Two custom elements, each its own build, on a host page that runs its own Tailwind, in jsdom.
// Arguments: the repository (jsdom is read from its Vue package's dev dependencies), the host
// page's built HTML, and the two widgets' built entry chunks.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const [repo, hostHtml, benchEntry, shelfEntry] = process.argv.slice(2);
const { JSDOM } = createRequire(`${repo}/packages/vue/package.json`)('jsdom');
const dom = new JSDOM(readFileSync(hostHtml, 'utf8'), { url: 'http://localhost/', pretendToBeVisual: true });
const win = dom.window;

// The browser's globals, for bundles built for a browser and run here by Node.
// Node has its own events: the bundles must build jsdom's, or jsdom refuses them.
const DOM_OWNED = /^(EventTarget|Event|[A-Z]\w*Event|AbortController|AbortSignal|DOMException)$/;
for (const key of Object.getOwnPropertyNames(win)) {
    if (key in globalThis && !DOM_OWNED.test(key)) continue;
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value: win[key] });
}
for (const key of ['window', 'document', 'navigator', 'location', 'HTMLElement', 'Element', 'Node', 'Event']) {
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value: win[key] });
}
globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
};
win.ResizeObserver = globalThis.ResizeObserver;

const failures = [];
const check = (ok, message) => {
    if (!ok) failures.push(message);
};
// Waits until the condition holds, up to two seconds, and goes on either way: the checks after it
// say what did not happen. A fixed wait could miss a busy machine's window.
const until = async (condition) => {
    const deadline = Date.now() + 2000;
    while (!condition() && Date.now() < deadline) await new Promise((resolve) => setTimeout(resolve, 10));
};
const { document } = win;
const headBefore = document.head.innerHTML;
const pageChildren = [...document.body.children];

await import(pathToFileURL(benchEntry).href);
await import(pathToFileURL(shelfEntry).href);
await until(() => document.querySelector('workshop-bench')?.shadowRoot && document.querySelector('parts-shelf')?.accentReport);

const bench = document.querySelector('workshop-bench');
const shelf = document.querySelector('parts-shelf');
check(win.customElements.get('workshop-bench') && win.customElements.get('parts-shelf'), 'both elements are defined');
check(bench?.shadowRoot && shelf?.shadowRoot, 'each element has an open shadow root');
const benchRoot = bench.shadowRoot;
const shelfRoot = shelf.shadowRoot;

// Each root carries its own theme and nothing of the other's.
const themeOf = (root) => root.querySelector('[data-brix-theme]')?.getAttribute('data-brix-theme');
check(themeOf(benchRoot) === 'graphite', `the bench's root carries graphite (read: ${themeOf(benchRoot)})`);
check(themeOf(shelfRoot) === 'kingfisher', `the shelf's root carries kingfisher (read: ${themeOf(shelfRoot)})`);
for (const root of [benchRoot, shelfRoot]) {
    const host = root.querySelector('[data-brix-host]');
    check(host && host.parentElement.hasAttribute('data-brix-theme'), 'the host properties element sits inside the theme element');
    check(!host?.hasAttribute('data-brix-theme'), 'the host properties element carries no theme itself');
}
// Nothing drawn outside the roots, and nothing added to the page's head.
check(document.querySelectorAll('[data-brix-theme], [data-slot]').length === 0, 'the page itself holds no themed or drawn part');
check(document.head.innerHTML === headBefore, "the page's head is unchanged by both elements");
check(!document.adoptedStyleSheets || document.adoptedStyleSheets.length === 0, 'the document adopted no sheet');

// The host's accent, read from the element and derived inside the shelf's own root.
// jsdom has no `adoptedStyleSheets`: the widgets set it as a plain array, so what is read here is
// that `applyAccent` added its sheet to the shelf's root's list and wrote nothing to the head.
check(shelf.accentReport?.light && shelf.accentReport?.dark, `the shelf derived the host accent and has its report (${shelf.accentError ?? 'no error'})`);
// The report's own reading of the ring against --background, against the WCAG figure of the ring
// on the host's surface: a report measured on the theme's ground instead reads another figure.
const luminance = (hex) => {
    const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255);
    const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
};
const wcag = (a, b) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
};
for (const mode of ['light', 'dark']) {
    const ring = shelf.accentReport?.[mode]?.roles.find((role) => role.token === '--ring');
    const reading = ring?.readings.find((each) => each.against === '--background');
    const expected = ring ? wcag(ring.value, '#fffaf0') : NaN;
    check(
        reading && Math.abs(reading.ratio - expected) < 0.01,
        `the ${mode} accent was measured on the host's surface (ring ${ring?.value}: report ${reading?.ratio}, on #fffaf0 ${expected})`,
    );
}
check(shelfRoot.adoptedStyleSheets?.length === 2, `the accent sheet went to the shelf's root's list (sheets: ${shelfRoot.adoptedStyleSheets?.length})`);
check(benchRoot.adoptedStyleSheets?.length === 1, "the bench's root lists only its own sheet");

const bodyState = () => ({
    overflow: document.body.style.overflow,
    pointerEvents: document.body.style.pointerEvents,
    paddingRight: document.body.style.paddingRight,
    scrollbar: document.documentElement.style.getPropertyValue('--scrollbar-width'),
    hidden: pageChildren.filter((el) => el.getAttribute('aria-hidden') === 'true').map((el) => el.localName),
});
const rest = bodyState();
const press = (root) => root.querySelector('button').click();
const dialogIn = (root) => root.querySelector('[role="dialog"]');
const escape = (root) =>
    dialogIn(root)?.dispatchEvent(new win.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, composed: true }));

// One dialog: drawn inside its own root, in the portal target, and what it does to the page.
const locked = () => document.body.style.overflow === 'hidden' && pageChildren.some((el) => el.getAttribute('aria-hidden') === 'true');
const atRest = () => JSON.stringify(bodyState()) === JSON.stringify(rest);
press(benchRoot);
await until(() => dialogIn(benchRoot) && locked());
const dialog = dialogIn(benchRoot);
check(dialog, 'the bench dialog opened inside its shadow root');
const target = benchRoot.querySelector('[data-brix-host]').firstElementChild;
check(dialog && target.contains(dialog), 'the bench dialog is drawn in the portal target');
check(!document.querySelector('[role="dialog"]') && !dialogIn(shelfRoot), 'no dialog outside the bench root');
const benchLabel = dialog?.querySelector('[data-testid="dialog-close"]')?.getAttribute('aria-label');
const open = bodyState();
console.log('one modal open, the page body:', JSON.stringify(open));
// A modal's own reach into the page, which is what a modal is for: the page under it does not
// scroll, take a press or reach assistive technology. The element that holds the dialog stays.
check(open.overflow === 'hidden' && open.pointerEvents === 'none', 'the open modal locks the page body');
check(!open.hidden.includes('workshop-bench'), 'the element that holds the open dialog is not hidden');
check(open.hidden.includes('h1') && open.hidden.includes('parts-shelf'), "the page's other content is hidden while the modal is open");
escape(benchRoot);
await until(() => !dialogIn(benchRoot) && atRest());
check(!dialogIn(benchRoot), 'Escape closed the bench dialog');
const closed = bodyState();
check(JSON.stringify(closed) === JSON.stringify(rest), `the page body is as it was after the dialog closed (${JSON.stringify(closed)})`);

// Each element's own wording: the providers of one application do not reach the other. Not
// started while the bench's dialog is still open anywhere: two modals from two copies of the
// engine pull focus from each other without end (residuals).
if (document.querySelector('[role="dialog"]') || dialogIn(benchRoot)) {
    for (const message of failures) console.error(`  ${message}`);
    console.error('  the bench dialog is still open: the rest is not run');
    process.exit(1);
}
press(shelfRoot);
await until(() => dialogIn(shelfRoot));
const shelfLabel = dialogIn(shelfRoot)?.querySelector('[data-testid="dialog-close"]')?.getAttribute('aria-label');
escape(shelfRoot);
await until(() => !dialogIn(shelfRoot) && atRest());
check(benchLabel === 'Close', `the bench's close control reads Close (read: ${benchLabel})`);
check(shelfLabel === 'Schließen', `the shelf's close control reads Schließen (read: ${shelfLabel})`);

console.log(JSON.stringify({ rest, open, closed, benchLabel, shelfLabel }));
for (const message of failures) console.error(`  ${message}`);
process.exit(failures.length ? 1 : 0);
JS

(cd "$WIDGETS" && pnpm install --ignore-workspace --no-frozen-lockfile) ||
    fail "the widgets install failed"
assert_tarball_pins "$WIDGETS"
for part in bench shelf host; do
    (cd "$WIDGETS/$part" && "$WIDGETS/node_modules/.bin/vite" build) ||
        fail "the $part build failed (see the build output above)"
done

# The string each root adopts, out of the chunk that holds it, as section 12 reads it.
read_widget_sheet() {
    local part="$1" chunks
    chunks=("$WIDGETS/$part"/dist/assets/element-sheet-*.js)
    [ "${#chunks[@]}" = 1 ] && [ -e "${chunks[0]}" ] ||
        fail "the $part build has no single element-sheet chunk"
    cp "${chunks[0]}" "$WIDGETS/$part-sheet.mjs"
    node --input-type=module -e "
import { writeFileSync } from 'node:fs';
const values = Object.values(await import('$WIDGETS/$part-sheet.mjs'));
if (values.length !== 1 || typeof values[0] !== 'string' || values[0].length === 0) {
    throw new Error('the element-sheet chunk does not export exactly one stylesheet string');
}
writeFileSync('$WIDGETS/$part-sheet.css', values[0]);
" || fail "the $part stylesheet string could not be read out of its chunk"
}
read_widget_sheet bench
read_widget_sheet shelf

# The ceiling (see the measurement above). A build that writes a `.css` asset would link a
# stylesheet from the document that neither ceiling counts and no root adopts, so there is none.
WIDGET_JS_CEILING=108000
# Raised from 42000 on 2026-12-27, on purpose (ADR 0044): stage 25's chart kinds took the
# stylesheet string to 42,256 bytes gzipped (309,816 raw), 256 over. The JavaScript read 96,580.
WIDGET_CSS_CEILING=48000
# Every chunk of one widget's build but the one that holds the stylesheet string, gzipped one file
# at a time without a name in the header (`-n`, as a server sends it), summed into WIDGET_JS_GZIP.
widget_js() {
    local part="$1" chunk name size
    WIDGET_JS_GZIP=0
    WIDGET_JS_PARTS=""
    WIDGET_SHEET_CHUNK_GZIP=none
    if ls "$WIDGETS/$part"/dist/assets/*.css >/dev/null 2>&1; then
        fail "the $part build wrote a stylesheet asset, which no ceiling counts and no root adopts"
    fi
    for chunk in "$WIDGETS/$part"/dist/assets/*.js; do
        name="$(basename "$chunk")"
        size="$(gzip -n -c "$chunk" | wc -c | tr -d ' ')"
        case "$name" in
            element-sheet-*) WIDGET_SHEET_CHUNK_GZIP="$size" ;;
            *)
                WIDGET_JS_GZIP=$((WIDGET_JS_GZIP + size))
                WIDGET_JS_PARTS="$WIDGET_JS_PARTS $name=$size"
                ;;
        esac
    done
}
widget_js shelf
SHELF_JS_GZIP="$WIDGET_JS_GZIP"
SHELF_JS_PARTS="$WIDGET_JS_PARTS"
widget_js bench
WIDGET_CSS_BYTES="$(wc -c <"$WIDGETS/bench-sheet.css" | tr -d ' ')"
WIDGET_CSS_GZIP="$(gzip -n -c "$WIDGETS/bench-sheet.css" | wc -c | tr -d ' ')"
echo "widget size, gzip -n level 6: the bench's JavaScript $WIDGET_JS_GZIP bytes ($WIDGET_JS_PARTS ), ceiling $WIDGET_JS_CEILING, beside the chunk that holds its stylesheet ($WIDGET_SHEET_CHUNK_GZIP); the stylesheet string $WIDGET_CSS_BYTES bytes, $WIDGET_CSS_GZIP gzipped, ceiling $WIDGET_CSS_CEILING"
echo "the shelf's JavaScript, with the accent, printed and not held to a ceiling: $SHELF_JS_GZIP bytes ($SHELF_JS_PARTS )"
[ "$WIDGET_JS_GZIP" -le "$WIDGET_JS_CEILING" ] ||
    fail "the widget's JavaScript is $WIDGET_JS_GZIP bytes gzipped, over its ceiling of $WIDGET_JS_CEILING: raise the ceiling on purpose, with the measurement, or find what grew"
[ "$WIDGET_CSS_GZIP" -le "$WIDGET_CSS_CEILING" ] ||
    fail "the widget's stylesheet is $WIDGET_CSS_GZIP bytes gzipped, over its ceiling of $WIDGET_CSS_CEILING: raise the ceiling on purpose, with the measurement, or narrow the catalogue's @source as ADR 0044 describes"

# A sanity line, not a proof: the host page's build never sees a brix stylesheet, so its output
# holds nothing of brix by construction. It catches a fixture that imports one by mistake; a widget
# writing to the page at run time is the jsdom run's to catch (the head and the document's sheets).
HOST_SHEETS=("$WIDGETS"/host/dist/assets/*.css)
[ "${#HOST_SHEETS[@]}" = 1 ] && [ -e "${HOST_SHEETS[0]}" ] ||
    fail "the host page's build has not exactly one stylesheet"
HOST_SHEET="${HOST_SHEETS[0]}"
grep -qE 'data-brix|--brix-|\.bg-background|\.text-foreground' "$HOST_SHEET" &&
    fail "the host page's stylesheet holds a brix attribute, property or role utility: a widget's styles reached the page"
grep -qF -- '@property' "$HOST_SHEET" ||
    fail "the host page's stylesheet registers no property: the registration check below would be vacuous"

# Each widget's sheet: its own theme, not the other's, and both rules of host.css.
for pair in bench:graphite:kingfisher shelf:kingfisher:graphite; do
    IFS=: read -r part own other <<<"$pair"
    sheet="$WIDGETS/$part-sheet.css"
    python3 "$ELEMENT_APP/rules.py" parse "$sheet" ||
        fail "the $part stylesheet could not be read whole"
    grep -qE "\[data-brix-theme=(${own}|'${own}'|\"${own}\")\]" "$sheet" ||
        fail "the $part stylesheet has no $own theme rule"
    grep -qE "\[data-brix-theme=(${other}|'${other}'|\"${other}\")\]" "$sheet" &&
        fail "the $part stylesheet holds the $other theme, which only the other widget imports"
    grep -qE '\[data-brix-host\]:not\(\[data-brix-theme\]\)\{[^}]*--background:var\(--brix-surface,var\(--brix-theme-background\)\)' "$sheet" ||
        fail "the $part stylesheet has no host properties rule: host.css did not arrive"
    grep -qE '\[data-brix-theme\]\{[^}]*--brix-theme-background:var\(--background\)' "$sheet" ||
        fail "the $part stylesheet has no copy of the theme's roles: host.css did not arrive whole"
    python3 "$ELEMENT_APP/rules.py" host-reach "$sheet" ||
        fail "the $part stylesheet gives the host element something beyond custom properties and Preflight's text settings (listed above)"
done

# The host page's registrations agree with what shadow.css declares inside the roots.
python3 - "$HOST_SHEET" "$WIDGETS/node_modules/@noix-dev/brix-tokens/src/shadow.css" <<'PY' ||
import re, sys
host = open(sys.argv[1], encoding="utf-8").read()
shadow = re.sub(r"/\*.*?\*/", "", open(sys.argv[2], encoding="utf-8").read(), flags=re.S)
# A zero length is the same value with or without its unit (`<length>` registers `0`).
norm = lambda v: re.sub(r"(?<![\w.])0px\b", "0", " ".join(v.split()))
declared = dict((m.group(1), norm(m.group(2))) for m in re.finditer(r"(--tw-[\w-]+)\s*:\s*([^;]+);", shadow))
bad, count = [], 0
for m in re.finditer(r"@property\s+(--[\w-]+)\s*\{([^}]*)\}", host):
    count += 1
    name, body = m.group(1), m.group(2)
    initial = re.search(r"initial-value\s*:\s*([^;]+)", body)
    want = norm(initial.group(1)) if initial else "initial"
    if declared.get(name) != want:
        bad.append(f"{name}: the host registers {want!r}, shadow.css declares {declared.get(name)!r}")
print(f"{count} registrations of the host page read against shadow.css")
for b in bad:
    print(f"  {b}", file=sys.stderr)
sys.exit(1 if bad or count == 0 else 0)
PY
    fail "a property the host page registers is declared by shadow.css at another value (listed above): inside the roots the two would disagree"

# Both elements on the host page, in jsdom.
BENCH_ENTRY=("$WIDGETS"/bench/dist/assets/index-*.js)
SHELF_ENTRY=("$WIDGETS"/shelf/dist/assets/index-*.js)
[ "${#BENCH_ENTRY[@]}" = 1 ] && [ "${#SHELF_ENTRY[@]}" = 1 ] ||
    fail "a widget build has not exactly one entry chunk"
# Run in a child Node with a sixty-second timeout, so a page that never settles fails here rather
# than hanging the proof (`timeout` is not on a stock macOS, and a timer inside the page itself
# cannot stop a synchronous recursion).
node -e '
const { spawnSync } = require("node:child_process");
const run = spawnSync(process.execPath, process.argv.slice(1), { stdio: "inherit", timeout: 60000 });
if (run.error) console.error(`  the page did not finish: ${run.error.message}`);
process.exit(run.status ?? 1);
' "$WIDGETS/page.mjs" "$REPO" "$WIDGETS/host/dist/index.html" "${BENCH_ENTRY[0]}" "${SHELF_ENTRY[0]}" ||
    fail "the two widgets on the host page did not behave (listed above)"
echo "widgets: two elements and a host page with its own Tailwind; the bench's JavaScript $WIDGET_JS_GZIP bytes gzipped (ceiling $WIDGET_JS_CEILING), its stylesheet $WIDGET_CSS_GZIP (ceiling $WIDGET_CSS_CEILING), the shelf's JavaScript with the accent $SHELF_JS_GZIP"

# 12b. Two strict template checks, as a consumer's `vue-tsc` runs them.
#
# The package ships its `.vue` files, so a consumer's checker reads them under the consumer's own
# `vueCompilerOptions` (ADR 0037). Two applications install the three Vue-side tarballs, `vue`,
# `typescript` and `vue-tsc`, and no Node types (`types` is empty, `@types/node` is not declared),
# and type-check with `strictTemplates: true`, which turns `strictVModel` on with it. Each has an
# `App.vue` of its own, with a `data-*` attribute on an element and attributes handed to a
# component, so the package's attribute types have to reach the consumer's program, not only the
# package's:
#   - the first imports the barrel, draws a `Button` with `type` and `@click`, and binds a `string`
#     to an `Input`'s `v-model`, which the field's generic model has to read back as a `string`;
#   - the second imports only the QR code's door, and installs its generator, so it proves that
#     the door's own entry brings the attribute types in, with no barrel in the program.
# Either fails on any error its `vue-tsc` reports, in its own files or in the package's.
step "type-checking a strict consumer of the Vue barrel, and one of a door alone"
strict_vue_app() {
    local dir="$1" name="$2" extra="$3"
    mkdir -p "$dir/src"
    cat >"$dir/package.json" <<JSON
{
  "name": "$name",
  "version": "0.0.0",
  "private": true,
  "packageManager": "$PACKAGE_MANAGER",
  "type": "module",
  "dependencies": {
    "@noix-dev/brix-vue": "file:$VUE_TGZ",
    "@noix-dev/brix-core": "file:$CORE_TGZ",
    "@noix-dev/brix-tokens": "file:$TOKENS_TGZ",$extra
    "vue": "^3.5.44"
  },
  "devDependencies": {
    "typescript": "~5.8.3",
    "vue-tsc": "^3.3.14"
  },
  "pnpm": {
    "overrides": { "@noix-dev/brix-core": "file:$CORE_TGZ", "@noix-dev/brix-tokens": "file:$TOKENS_TGZ" }
  }
}
JSON
    cat >"$dir/tsconfig.json" <<'JSON'
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "strict": true,
    "noEmit": true,
    "skipLibCheck": true,
    "isolatedModules": true,
    "jsx": "preserve",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "types": []
  },
  "vueCompilerOptions": { "strictTemplates": true },
  "include": ["src"]
}
JSON
    cat >"$dir/src/main.ts" <<'JS'
import { createApp } from 'vue';
import App from './App.vue';

createApp(App).mount('#app');
JS
}
strict_vue_check() {
    local dir="$1" what="$2"
    (cd "$dir" && pnpm install --ignore-workspace --no-frozen-lockfile) ||
        fail "the strict $what install failed"
    assert_tarball_pins "$dir"
    [ -e "$dir/node_modules/@types/node" ] &&
        fail "the strict $what application has Node's types: the scenario proves nothing"
    local log="$dir/vue-tsc.log"
    if ! (cd "$dir" && pnpm exec vue-tsc --noEmit -p tsconfig.json) >"$log" 2>&1; then
        cat "$log" >&2
        fail "the strict $what type check failed: a consumer with strictTemplates gets the errors above"
    fi
    echo "strict $what: vue-tsc reported nothing"
}

STRICT_APP="$WORK/strict-barrel-app"
strict_vue_app "$STRICT_APP" brix-proof-strict-barrel-app ''
cat >"$STRICT_APP/src/App.vue" <<'VUE'
<script setup lang="ts">
import { ref } from 'vue';
import { Badge, Button, Input } from '@noix-dev/brix-vue';

const pressed = ref(0);
const note = ref('Spoke tension first.');
// A handler with a parameter of its own, which a consumer bound before the attributes were typed.
function press(times?: number): void {
    pressed.value += times ?? 1;
}
</script>

<template>
    <section data-area="bench" :data-count="pressed">
        <Button type="submit" data-testid="true-wheel" aria-describedby="hint" @click="pressed++">
            True the wheel
        </Button>
        <Button :value="pressed" :disabled="null" @click="press">Press</Button>
        <Button as="a" href="/jobs/1042" target="_blank">Job 1042</Button>
        <Badge data-testid="pressed" aria-label="Times pressed">{{ pressed }}</Badge>
        <Input v-model="note" aria-label="Note" />
        <p id="hint">{{ note }}</p>
    </section>
</template>
VUE
strict_vue_check "$STRICT_APP" "barrel"
# The same template under a check that is NOT strict, the default: typing the attributes a
# component passes through must not reject what that check accepted before (ADR 0037). The handler
# with its own parameter, the number and the `null` above are those shapes.
sed 's/"strictTemplates": true/"strictTemplates": false/' \
    "$STRICT_APP/tsconfig.json" >"$STRICT_APP/tsconfig.loose.json"
grep -q '"strictTemplates": false' "$STRICT_APP/tsconfig.loose.json" ||
    fail "the barrel application's loose tsconfig was not written"
if ! (cd "$STRICT_APP" && pnpm exec vue-tsc --noEmit -p tsconfig.loose.json) >"$STRICT_APP/loose.log" 2>&1; then
    cat "$STRICT_APP/loose.log" >&2
    fail "the barrel application failed a check that is not strict: a typed attribute rejects what it took"
fi
echo "barrel, not strict: vue-tsc reported nothing"

STRICT_DOOR_APP="$WORK/strict-door-app"
strict_vue_app "$STRICT_DOOR_APP" brix-proof-strict-door-app '
    "uqr": "^0.1.3",'
cat >"$STRICT_DOOR_APP/src/App.vue" <<'VUE'
<script setup lang="ts">
import { QrCode } from '@noix-dev/brix-vue/qr-code';
</script>

<template>
    <section data-area="pickup">
        <QrCode value="job-1042" label="Pickup code for job 1042" data-testid="pickup-code" />
        <button type="button" data-action="print" aria-label="Print the code">Print</button>
    </section>
</template>
VUE
strict_vue_check "$STRICT_DOOR_APP" "door"
grep -rqE "from '@noix-dev/brix-vue'" "$STRICT_DOOR_APP/src" &&
    fail "the strict door application imports the barrel: it proves nothing about the door"

# 13. A Nuxt application, rendered on the server.
#
# A Nuxt 4 application (pinned to the exact version below, which a run of this section installed
# and named) installs the three Vue-side tarballs, builds with `nuxt build`, and is served by the
# built server, `node .output/server/index.mjs`, on a free port on 127.0.0.1. Nuxt renders on the
# server by default, so the configuration says nothing about it. What the page holds is what ADR
# 0034 promises a server: barrel families (a Button, a Badge, a Card, a DataTable with two rows,
# a Breadcrumbs with a `to` link, a Dialog opened on a click, a ToastHost) and two covered doors
# (a DatePicker and a CalendarView); the one client-only door, the chart's, is imported at the top
# of the page and drawn inside Nuxt's `<ClientOnly>`.
#
# The application is the smallest one that passes. Each setting below was removed once, on
# 2026-12-12, and kept only if something failed without it:
#   - `css: ['~/assets/app.css']`: without it the built CSS was 4651 bytes, with none of the
#     component classes and no theme rule.
#   - the Tailwind Vite plugin: without it the CSS was not compiled (`Unknown at rule: @theme`
#     from the minifier) and no component class was in it.
#   - the stored appearance in cookies, rendered by the server: the plugin reads
#     `workshop.theme` and `workshop.mode` with `useCookie`, narrows them with core's
#     `asThemeName` and `asThemePreference`, and gives `useHead` the theme as `data-brix-theme`
#     and, for a stored dark mode, the `dark` class; the boot script reads the same cookies
#     (`source: 'cookie'`), and the client writes them (`setAppearanceStorage(cookieStorage())`).
#     A constant `data-brix-theme` in `app.head.htmlAttrs`, the earlier form, lost the stored
#     theme: seen in a browser, the boot script wrote a stored graphite and Nuxt's head manager
#     wrote kingfisher back over it on hydration. The values `useHead` is given are refs that
#     mirror the document on the client, once after `initAppearance` and then on every
#     `subscribeAppearance` notice, so a later render of the head writes the current choice,
#     never a replaced one. A stored `system` mode cannot be known on a server: the server writes
#     no `dark` class and leaves the class unmanaged, the boot script sets it from
#     `prefers-color-scheme` before the page paints, and the client's first mirror takes over
#     whatever the boot script set (seen in a browser: under a dark scheme the class survived a
#     later head update, a title change). `initAppearance` on the client then follows the OS
#     scheme. The served HTML varies by the two cookies, so a shared cache must vary by them, and
#     a prerendered page carries the fallback until the boot script applies the stored values.
#   - `createUiLabels` with the German catalogue: without it the date field's clear button is
#     named "Clear".
#   - `createUiLanguage('de')`: without it the calendar view's title read "December 2026".
#   - `chart.js` and `vue-chartjs`: without them the build failed (`"Bar" is not exported by
#     "__vite-optional-peer-dep:vue-chartjs:@noix-dev/brix-vue"`).
#   - the boot script is written by the plugin with `useHead`, not in `nuxt.config.ts`: imported
#     there, `@noix-dev/brix-core` (which ships `.ts`) made `nuxt dev` warn "Failed to load
#     nuxt.config.ts: Stripping types is currently unsupported for files under node_modules".
#   - the font shortcut is the FIRST import of `app.css`: as the last one the build warned
#     "@import rules must precede all other rules" and the built CSS held no `@import` at all, so
#     the fonts were silently gone; first, it builds without the warning and keeps the import.
# And removed because nothing failed without them: `ssr: true` (the default), `compatibilityDate`,
# `build.transpile` for the three packages (the build, the served page and `nuxt dev` all passed
# without it), `vite.optimizeDeps` (never needed), `tagPosition` on the script, an `app.vue`,
# and `vue`, `vue-router` and `@internationalized/date` in the manifest (Nuxt brings the first
# two, and `reka-ui` the third).
# Two settings are kept although nothing fails without them. `lang` in `app.head.htmlAttrs`: the
# document's language for assistive technology and the browser; nothing of brix reads it here,
# because the language is provided. And the link door, `createLinkDoor` with `NuxtLink`, because
# it is how an application hands its own link component to every part that draws a link. No
# markup can tell the door from its absence: without it the breadcrumb draws vue-router's
# `RouterLink`, which Nuxt registers, and `NuxtLink` renders that same `RouterLink` for an
# address inside the application, so the server's anchor has the same `href` and attributes (in
# another order, which is no contract), and the client bundle holds `NuxtLink`'s code either way,
# since Nuxt draws it itself. What the door changes is behaviour in a browser (prefetching), so
# the section asserts the anchor and that the build and both servers pass with the door.
#
# What it asserts on the built server's answer to `/`: status 200; `lang="de"` and
# `data-brix-theme="kingfisher"` with no `dark` class on `<html>` when no cookie is sent,
# `data-brix-theme="graphite"` with the `dark` class for the cookies of a stored graphite and
# dark mode, no `dark` class for a stored `system` mode, and kingfisher for a cookie naming an
# unknown theme; the boot script, reading the cookies; a `data-slot` of each barrel family and
# both covered doors, and both table rows' text; the breadcrumb's link as an anchor at the
# route's `href`; German from both sides of the setup: the calendar view's title, "Dezember
# 2026" (the language), and the date field's placeholder, "TT.MM.JJJJ", and clear button's name,
# "Leeren" (the label catalogue); the date field's value, "10.12.2026", which says only that the
# picker rendered its model on the server (the English catalogue writes the same order). The
# date picker writes no month name, because its calendar is a popover and a server draws no
# overlay. The chart: no `<canvas>` (the bar chart writes no `data-slot` of its own, so the
# canvas is its mark), and the `<ClientOnly>` fallback's text in its place; a payload that
# rendered (`serverRendered`) and holds no error (`statusCode`, which Nuxt's error page writes);
# and no `[Vue warn]` or error in the server's log (a server never hydrates, so it can log no
# hydration warning: that takes a browser). On the built CSS: the component classes (Review Focus 4), both theme
# rules and a role, and the font import kept. Then `nuxt dev` serves the same application with
# `--strictPort` (without it, a taken port moves the server to another one), and the page must
# answer 200 with the same `data-slot` values, the page module, the optimized barrel and doors it
# imports and one of the barrel's `.vue` modules (compiled, as 5b reads it) must answer 200, and
# the log must hold no optimizer, transform or config error.
#
# Regression-checked on 2026-12-12: the three imports spread over three entries of `css`, one
# import each, built green and failed the component-class assertion below (each entry is its own
# Tailwind root, so `styles.css`'s `@source` bound to a root with no utilities).
# What it does NOT prove: no browser hydrates the page, so a hydration mismatch, the dialog
# opening and the chart drawing are not established here.
step "building and serving a Nuxt application from the tarballs"
NUXT_VERSION=4.7.1
NUXT_APP="$WORK/nuxt-app"
mkdir -p "$NUXT_APP/assets" "$NUXT_APP/plugins" "$NUXT_APP/pages"
cat >"$NUXT_APP/package.json" <<JSON
{
  "name": "brix-proof-nuxt",
  "version": "0.0.0",
  "private": true,
  "packageManager": "$PACKAGE_MANAGER",
  "type": "module",
  "scripts": { "build": "nuxt build", "dev": "nuxt dev" },
  "dependencies": {
    "@noix-dev/brix-vue": "file:$VUE_TGZ",
    "@noix-dev/brix-core": "file:$CORE_TGZ",
    "@noix-dev/brix-tokens": "file:$TOKENS_TGZ",
    "chart.js": "^4.6.1",
    "nuxt": "$NUXT_VERSION",
    "vue-chartjs": "^5.3.4"
  },
  "devDependencies": {
    "@tailwindcss/vite": "^4.3.4",
    "tailwindcss": "^4.3.4"
  },
  "pnpm": {
    "overrides": { "@noix-dev/brix-core": "file:$CORE_TGZ", "@noix-dev/brix-tokens": "file:$TOKENS_TGZ" }
  }
}
JSON
cat >"$NUXT_APP/nuxt.config.ts" <<'TS'
import tailwindcss from '@tailwindcss/vite';

export default defineNuxtConfig({
    css: ['~/assets/app.css'],
    vite: { plugins: [tailwindcss()] },
    app: { head: { htmlAttrs: { lang: 'de' } } },
});
TS
# Every line in ONE file, the one entry of `css`: see invariant 8. The font shortcut first,
# because a remote `@import` after the others is dropped with a warning. Two themes, so that a
# stored theme (graphite, from its cookie) differs from the fallback (kingfisher), which is what
# the cookie requests below assert.
cat >"$NUXT_APP/assets/app.css" <<'CSS'
@import '@noix-dev/brix-tokens/fonts.css';
@import '@noix-dev/brix-tokens';
@import '@noix-dev/brix-tokens/themes/kingfisher.css';
@import '@noix-dev/brix-tokens/themes/graphite.css';
@import '@noix-dev/brix-vue/styles.css';
CSS
cat >"$NUXT_APP/plugins/brix.ts" <<'TS'
import {
    appearanceBootScript,
    asThemeName,
    asThemePreference,
    cookieStorage,
    initAppearance,
    setAppearanceStorage,
    subscribeAppearance,
} from '@noix-dev/brix-core';
import labels from '@noix-dev/brix-core/catalogues/de.json';
import { createLinkDoor, createUiLabels, createUiLanguage } from '@noix-dev/brix-vue';
import { NuxtLink } from '#components';

const PREFIX = 'workshop';
const THEMES = ['kingfisher', 'graphite'];
const FALLBACK_THEME = 'kingfisher';

/** A cookie's value as `cookieStorage` wrote it, or `null` when it cannot be decoded. */
function decode(value: string): string | null {
    try {
        return decodeURIComponent(value);
    } catch {
        return null;
    }
}

export default defineNuxtPlugin((nuxtApp) => {
    nuxtApp.vueApp.use(createUiLabels(labels));
    nuxtApp.vueApp.use(createUiLanguage('de'));
    nuxtApp.vueApp.use(createLinkDoor({ component: NuxtLink, prop: 'to' }));

    // The stored appearance lives in cookies, so the server renders it: the theme, and the dark
    // class for a stored dark mode. A stored `system` cannot be known on a server, so the class
    // is left to the boot script then. The served HTML therefore varies by these two cookies: a
    // shared cache (a CDN, `routeRules` with `swr` or `isr`) must vary by them or not cache the
    // page, and a prerendered page sees no cookie and carries the fallback, which the boot script
    // replaces with the stored values before the page paints.
    const storedTheme = useCookie<string | null>(`${PREFIX}.theme`, { decode, readonly: true });
    const storedMode = useCookie<string | null>(`${PREFIX}.mode`, { decode, readonly: true });
    const theme = ref(asThemeName(storedTheme.value, THEMES, FALLBACK_THEME));
    const mode = asThemePreference(storedMode.value);
    const dark = ref<boolean | null>(mode === 'system' ? null : mode === 'dark');

    useHead({
        htmlAttrs: {
            'data-brix-theme': theme,
            class: computed(() => (dark.value === true ? 'dark' : undefined)),
        },
        script: [
            {
                innerHTML: appearanceBootScript({
                    prefix: PREFIX,
                    fallbackTheme: FALLBACK_THEME,
                    knownThemes: THEMES,
                    source: 'cookie',
                }),
            },
        ],
    });

    if (import.meta.client) {
        setAppearanceStorage(cookieStorage());
        // The head manager writes these two values on every render of the head, so they mirror
        // the document: once now, after the boot script and `initAppearance` have applied the
        // stored values (under `system`, the class the OS scheme gave), and after every change.
        const mirror = () => {
            const root = document.documentElement;
            theme.value = root.dataset.brixTheme ?? FALLBACK_THEME;
            dark.value = root.classList.contains('dark');
        };
        initAppearance(PREFIX, FALLBACK_THEME, THEMES);
        mirror();
        subscribeAppearance(mirror);
    }
});
TS
cat >"$NUXT_APP/pages/index.vue" <<'VUE'
<script setup lang="ts">
import { toast } from '@noix-dev/brix-core';
import {
    Badge,
    Breadcrumbs,
    Button,
    Card,
    CardContent,
    CardHeader,
    CardTitle,
    DataTable,
    Dialog,
    ToastHost,
    type BreadcrumbItem,
    type DataTableColumn,
    type TableSort,
} from '@noix-dev/brix-vue';
import { CalendarView, type CalendarEvent } from '@noix-dev/brix-vue/calendar-view';
import { DatePicker } from '@noix-dev/brix-vue/date-picker';
import { BarChart } from '@noix-dev/brix-vue/chart';
import { ref } from 'vue';

const trail: BreadcrumbItem[] = [
    { label: 'Workshop', to: '/customers' },
    { label: 'Job 1042' },
];
const columns: DataTableColumn[] = [
    { key: 'tag', label: 'Tag' },
    { key: 'job', label: 'Job' },
];
const rows = [
    { tag: 'W-1043', job: 'New chain' },
    { tag: 'W-1044', job: 'Tyre change' },
];
const visibleKeys = ref(['tag', 'job']);
const sort = ref<TableSort>(null);
const dropOff = ref('2026-12-10');
const open = ref(false);
const events: CalendarEvent[] = [{ id: 1, title: 'Wheel build', start: '2026-12-09T11:30:00+01:00' }];
</script>

<template>
    <main>
        <Breadcrumbs :items="trail" />
        <Card>
            <CardHeader>
                <CardTitle>Repair job 1042</CardTitle>
            </CardHeader>
            <CardContent>
                <Badge>In workshop</Badge>
                <Button @click="open = true">Show job</Button>
                <Button @click="toast.success('Job W-1043 is ready for pick-up')">Mark as ready</Button>
                <Dialog v-model:open="open" title="Repair job 1042">New rear tyre.</Dialog>
                <DatePicker v-model="dropOff" aria-label="Drop-off date" />
            </CardContent>
        </Card>
        <CalendarView
            :events="events"
            date="2026-12-09"
            time-zone="Europe/Berlin"
            now="2026-12-09T10:00:00+01:00"
        />
        <DataTable
            v-model:visible-keys="visibleKeys"
            v-model:sort="sort"
            :columns="columns"
            :rows="rows"
            :row-key="(row) => row.tag"
        >
            <template #cell:tag="{ row }">{{ row.tag }}</template>
            <template #cell:job="{ row }">{{ row.job }}</template>
        </DataTable>
        <ClientOnly>
            <template #fallback><p>The chart is drawn in the browser.</p></template>
            <BarChart :labels="['Mon', 'Tue', 'Wed']" :values="[4, 7, 5]" />
        </ClientOnly>
        <ToastHost />
    </main>
</template>
VUE
(cd "$NUXT_APP" && pnpm install --ignore-workspace --no-frozen-lockfile) || fail "the Nuxt application's install failed"
assert_tarball_pins "$NUXT_APP"
assert_one_positioning_library "$NUXT_APP"
NUXT_USED="$(cd "$NUXT_APP" && node -p "require('nuxt/package.json').version")"
[ "$NUXT_USED" = "$NUXT_VERSION" ] || fail "the Nuxt application installed nuxt $NUXT_USED, not $NUXT_VERSION"
(cd "$NUXT_APP" && pnpm exec nuxt build) >"$WORK/nuxt-build.log" 2>&1 || {
    cat "$WORK/nuxt-build.log" >&2
    fail "nuxt build failed (the output is above)"
}
if grep -qF 'must precede' "$WORK/nuxt-build.log"; then
    cat "$WORK/nuxt-build.log" >&2
    fail "nuxt build warned that an @import came after other rules (the output is above)"
fi

# The built CSS, every file of it.
NUXT_CSS=("$NUXT_APP"/.output/public/_nuxt/*.css)
[ -e "${NUXT_CSS[0]}" ] || fail "nuxt build emitted no CSS"
# Review Focus 4: the component classes compiled. Tailwind scans the whole `./components`
# directory, so these hold whichever family the page draws; they are absent only when
# `styles.css` was compiled under a root of its own, apart from the other imports.
grep -q 'linear-gradient(135deg' "${NUXT_CSS[@]}" ||
    fail "the Nuxt CSS has no brand-button gradient: the component stylesheet compiled under a Tailwind root of its own"
grep -q 'group\\/button' "${NUXT_CSS[@]}" ||
    fail "the Nuxt CSS has no group/button rule: the component stylesheet compiled under a Tailwind root of its own"
grep -q '@keyframes table-progress' "${NUXT_CSS[@]}" ||
    fail "the Nuxt CSS has no table-progress keyframes: the component @theme block did not arrive"
for theme in kingfisher graphite; do
    grep -q "data-brix-theme=$theme\\|data-brix-theme=\"$theme\"" "${NUXT_CSS[@]}" ||
        fail "the Nuxt CSS has no $theme theme rule"
done
grep -q -- '--primary-on-wash:' "${NUXT_CSS[@]}" ||
    fail "the Nuxt CSS binds no --primary-on-wash: the theme's roles did not arrive"
grep -qE '@import ?(url\()?"?https://' "${NUXT_CSS[@]}" ||
    fail "the Nuxt CSS has no remote @import: the font shortcut was dropped"

NUXT_PORT="$(free_port)"
NUXT_URL="http://127.0.0.1:$NUXT_PORT"
# Nitro's server exits on a taken port (EADDRINUSE) rather than moving: measured.
start_server nuxt "$NUXT_APP" "$NUXT_PORT" env PORT="$NUXT_PORT" HOST=127.0.0.1 node "$NUXT_APP/.output/server/index.mjs"
wait_for_http "$NUXT_URL/" 60
NUXT_HTML="$WORK/nuxt-index.html"
code="$(curl -s -o "$NUXT_HTML" -w '%{http_code}' --max-time 60 "$NUXT_URL/" || true)"
[ "$code" = 200 ] || {
    print_server_log "$NUXT_URL/"
    fail "the Nuxt server answered / with status ${code:-none}, not 200"
}
# nuxt_page_holds <file> <fixed string> <what>: fails, naming what is missing, unless it is there.
nuxt_page_holds() {
    grep -qF -- "$2" "$1" || fail "the Nuxt page ($(basename "$1")) has no $3: '$2' is not in it"
}
# nuxt_html_tag <cookie>: the `<html>` start tag the built server answers / with, given that
# Cookie header (none when empty). Fails unless the answer is a 200 (an error page also runs
# the plugin's head) and holds an `<html>` tag.
nuxt_html_tag() {
    local tag code
    code="$(curl -s -o "$WORK/nuxt-cookie.html" -w '%{http_code}' --max-time 60 ${1:+-H "Cookie: $1"} "$NUXT_URL/" || true)"
    [ "$code" = 200 ] || fail "the Nuxt server answered / (cookie: '${1:-none}') with status ${code:-none}, not 200"
    tag="$(grep -o '<html[^>]*>' "$WORK/nuxt-cookie.html" | head -n 1 || true)"
    [ -n "$tag" ] || fail "the Nuxt server's answer to / (cookie: '${1:-none}') has no <html> tag"
    echo "$tag"
}
# html_has <tag> <fixed string> <what>; html_lacks the same, the other way round.
html_has() { case "$1" in *"$2"*) ;; *) fail "the Nuxt page's <html> lacks $3: $1" ;; esac; }
html_lacks() { case "$1" in *"$2"*) fail "the Nuxt page's <html> carries $3: $1" ;; esac; }
NUXT_HTML_TAG="$(nuxt_html_tag '')"
html_has "$NUXT_HTML_TAG" 'lang="de"' 'lang="de"'
html_has "$NUXT_HTML_TAG" 'data-brix-theme="kingfisher"' "the fallback theme, with no cookie"
html_lacks "$NUXT_HTML_TAG" 'dark' "the dark class, with no cookie"
# The stored appearance, from cookies as `cookieStorage` writes them.
NUXT_HTML_TAG="$(nuxt_html_tag 'workshop.theme=graphite; workshop.mode=dark')"
html_has "$NUXT_HTML_TAG" 'data-brix-theme="graphite"' "the stored theme, graphite"
html_has "$NUXT_HTML_TAG" 'class="dark"' "the dark class for a stored dark mode"
NUXT_HTML_TAG="$(nuxt_html_tag 'workshop.theme=graphite; workshop.mode=system')"
html_has "$NUXT_HTML_TAG" 'data-brix-theme="graphite"' "the stored theme, graphite, under a stored system mode"
html_lacks "$NUXT_HTML_TAG" 'dark' "the dark class for a stored system mode, which a server cannot know"
NUXT_HTML_TAG="$(nuxt_html_tag 'workshop.theme=nope; workshop.mode=light')"
html_has "$NUXT_HTML_TAG" 'data-brix-theme="kingfisher"' "the fallback theme for an unknown stored theme"
html_lacks "$NUXT_HTML_TAG" 'dark' "the dark class for a stored light mode"
nuxt_page_holds "$NUXT_HTML" '(function(){try{var o={"prefix":"workshop"' "appearance boot script"
nuxt_page_holds "$NUXT_HTML" '"source":"cookie"' "boot script that reads the cookies"
nuxt_page_holds "$NUXT_HTML" '"knownThemes":["kingfisher","graphite"]' "boot script that knows both themes"
for slot in button badge card table breadcrumbs date-picker calendar-view; do
    nuxt_page_holds "$NUXT_HTML" "data-slot=\"$slot\"" "$slot"
done
NUXT_CRUMB="$(grep -o '<a [^>]*data-slot="breadcrumbs-link"[^>]*>' "$NUXT_HTML" | head -n 1 || true)"
grep -qF 'href="/customers"' <<<"$NUXT_CRUMB" ||
    fail "the Nuxt page's breadcrumb link is not an anchor at href=\"/customers\": $NUXT_CRUMB"
nuxt_page_holds "$NUXT_HTML" 'Dezember 2026' "German month name in the calendar view's title (the provided language)"
nuxt_page_holds "$NUXT_HTML" 'placeholder="TT.MM.JJJJ"' "German date placeholder (the label catalogue)"
nuxt_page_holds "$NUXT_HTML" 'value="10.12.2026"' "date field value (the picker's model, rendered)"
nuxt_page_holds "$NUXT_HTML" 'W-1043' "first table row"
nuxt_page_holds "$NUXT_HTML" 'W-1044' "second table row"
nuxt_page_holds "$NUXT_HTML" 'The chart is drawn in the browser.' "client-only fallback in the chart's place"
nuxt_page_holds "$NUXT_HTML" 'aria-label="Leeren"' "German clear button name (the label catalogue)"
nuxt_page_holds "$NUXT_HTML" '"serverRendered"' "server-rendered payload"
if grep -qF '<canvas' "$NUXT_HTML"; then
    fail "the Nuxt page holds a <canvas>: the client-only chart was drawn on the server"
fi
if grep -qF 'statusCode' "$NUXT_HTML"; then
    fail "the Nuxt page holds statusCode: Nuxt rendered its error page"
fi
for marker in '[Vue warn]' 'Error' 'ERROR'; do
    if grep -qF -- "$marker" "$WORK/server-nuxt.log"; then
        print_server_log "$NUXT_URL/"
        fail "the Nuxt server's log holds '$marker' (the log is above)"
    fi
done
echo "nuxt: the built server answered / with $(wc -c <"$NUXT_HTML" | tr -d ' ') bytes holding a Button, a Badge, a Card, a DataTable, a Breadcrumbs, a DatePicker and a CalendarView, the boot script and the German month name"
stop_servers

# The same application under `nuxt dev`. `--strictPort` makes it fail on a taken port: without
# it the CLI moves to a port between 3000 and 3100 (measured). It answers 503 while it builds, so
# the page is asked for until it answers 200.
NUXT_DEV_PORT="$(free_port)"
NUXT_DEV_URL="http://127.0.0.1:$NUXT_DEV_PORT"
start_server nuxt-dev "$NUXT_APP" "$NUXT_DEV_PORT" "$NUXT_APP/node_modules/.bin/nuxt" dev \
    --host 127.0.0.1 --port "$NUXT_DEV_PORT" --strictPort
wait_for_http "$NUXT_DEV_URL/" 120
NUXT_DEV_HTML="$WORK/nuxt-dev-index.html"
deadline=$(($(date +%s) + 120))
while :; do
    # Each request gets only what is left of the 120 seconds, so the wait is bounded by them.
    left=$((deadline - $(date +%s)))
    [ "$left" -ge 1 ] || left=1
    code="$(curl -s -o "$NUXT_DEV_HTML" -w '%{http_code}' --max-time "$left" "$NUXT_DEV_URL/" || true)"
    [ "$code" = 200 ] && break
    [ "$(date +%s)" -lt "$deadline" ] || {
        print_server_log "$NUXT_DEV_URL/"
        fail "nuxt dev answered / with status ${code:-none}, not 200, for 120s"
    }
    sleep 1
done
for slot in button badge card table breadcrumbs date-picker calendar-view; do
    nuxt_page_holds "$NUXT_DEV_HTML" "data-slot=\"$slot\"" "$slot"
done
# The page module, and the optimized modules it imports, each must answer 200.
code="$(curl -s -o "$WORK/nuxt-dev-page.js" -w '%{http_code}' --max-time 120 "$NUXT_DEV_URL/_nuxt/pages/index.vue" || true)"
[ "$code" = 200 ] || {
    print_server_log "$NUXT_DEV_URL/"
    fail "nuxt dev answered the page module with status ${code:-none}, not 200"
}
NUXT_DEPS="$(grep -o '/_nuxt/node_modules/[^"]*/deps/@noix-dev_brix-vue[^"]*' "$WORK/nuxt-dev-page.js" || true)"
grep -q 'deps/@noix-dev_brix-vue\.js' <<<"$NUXT_DEPS" ||
    fail "nuxt dev's page module does not import the optimized barrel"
for dep in $NUXT_DEPS; do
    code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 120 "$NUXT_DEV_URL$dep" || true)"
    [ "$code" = 200 ] || {
        print_server_log "$NUXT_DEV_URL/"
        fail "nuxt dev answered $dep with status ${code:-none}, not 200"
    }
done
# One of the barrel's `.vue` modules through the client pipeline, read as 5b reads them: the
# optimized barrel imports each by path, and the Vue plugin compiles it on request.
NUXT_DEV_BARREL="$(grep -m 1 -o '/_nuxt/node_modules/[^"]*/deps/@noix-dev_brix-vue\.js[^"]*' "$WORK/nuxt-dev-page.js" || true)"
[ -n "$NUXT_DEV_BARREL" ] || fail "nuxt dev's page module names no optimized barrel to fetch"
code="$(curl -s -o "$WORK/nuxt-dev-barrel.js" -w '%{http_code}' --max-time 120 "$NUXT_DEV_URL$NUXT_DEV_BARREL" || true)"
[ "$code" = 200 ] || {
    print_server_log "$NUXT_DEV_URL/"
    fail "nuxt dev answered the optimized barrel with status ${code:-none}, not 200"
}
NUXT_DEV_BUTTON="$(grep -o '"/_nuxt/[^"]*/@noix-dev/brix-vue/src/components/button/Button\.vue[^"]*"' \
    "$WORK/nuxt-dev-barrel.js" | head -n 1 | tr -d '"' || true)"
[ -n "$NUXT_DEV_BUTTON" ] || fail "nuxt dev's optimized barrel does not import button/Button.vue"
code="$(curl -s -o "$WORK/nuxt-dev-Button.js" -w '%{http_code}' --max-time 120 "$NUXT_DEV_URL$NUXT_DEV_BUTTON" || true)"
[ "$code" = 200 ] || {
    print_server_log "$NUXT_DEV_URL/"
    fail "nuxt dev answered button/Button.vue with status ${code:-none}, not 200"
}
grep -qF '"data-slot": "button"' "$WORK/nuxt-dev-Button.js" ||
    fail "nuxt dev's Button.vue has no \"data-slot\": \"button\": the family's own source did not arrive"
grep -q '_sfc_main' "$WORK/nuxt-dev-Button.js" ||
    fail "nuxt dev's Button.vue has no _sfc_main: the Vue plugin did not compile the family"
if grep -qE '^<(template|script)' "$WORK/nuxt-dev-Button.js"; then
    fail "nuxt dev's Button.vue still holds a <template> or <script> tag: it was served as source"
fi
settle_log "$WORK/server-nuxt-dev.log" 2 15
for marker in 'Failed to resolve' 'Failed to load' 'error while updating dependencies' \
    'Outdated Optimize Dep' 'Pre-transform error' 'Internal server error' '[Vue warn]' 'ERROR'; do
    if grep -qF -- "$marker" "$WORK/server-nuxt-dev.log"; then
        print_server_log "$NUXT_DEV_URL/"
        fail "nuxt dev's log holds '$marker' (the log is above)"
    fi
done
echo "nuxt dev: the page, the page module, $(wc -w <<<"$NUXT_DEPS" | tr -d ' ') optimized modules and Button.vue answered 200"
stop_servers

# 14. The label defaults per family: an application that draws one family carries that family's
# English defaults and not the whole table.
#
# A component reads its labels through its family's constant (`TOAST_LABELS` for the toast), so
# the module that holds the whole table of defaults is reached by nothing such an application
# renders, and the bundler can leave it out. One Vue and one React application, each from the
# tarballs, render a label provider with one inline override and the toast host, and nothing else
# that reads a label. The built JavaScript must hold the toast's own default (its link's wording)
# and must NOT hold the cron field's default for an empty schedule nor the calendar view's empty
# range text: those two are written only in the whole table, so finding either means the table
# came along. Measured once with the toast reading the whole table instead: both were in each
# bundle. The application that imports the whole German catalogue (the first) is left as it is,
# as the proof that the old path works.
#
# Both applications also load the toast's German catalogue slice
# (`@noix-dev/brix-core/catalogues/de/toast.json`, through the glob entry) into the provider, with
# the inline override merged over it. The bundle must hold the slice's German link wording and
# must NOT hold the German text of the cron field's empty-schedule message: that text is in the
# whole German catalogue and in the cron field's slice, and in no slice these applications import,
# so finding it means the whole catalogue came along instead of the slice.
step "building a Vue and a React application that draw the toast alone, and reading their label defaults"
LABEL_WITNESS_OWN='Open →'
LABEL_WITNESS_FOREIGN=('Enter a schedule.' 'There are no events between')

# label_witness_source <witness>: fails unless exactly one shipped source file of the four packages
# writes the witness (suites and the JSON catalogues aside, which no application here imports), and
# that file is a label module of the core. A witness some component also wrote would say nothing
# about the table.
label_witness_source() {
    local witness="$1" files count
    files="$(grep -rlF --include='*.ts' --include='*.tsx' --include='*.vue' -- "$witness" \
        "$REPO"/packages/*/src | grep -vE '\.test(-d)?\.(ts|tsx)$' || true)"
    count="$(printf '%s\n' "$files" | grep -c . || true)"
    [ "$count" = 1 ] ||
        fail "the label witness '$witness' is written in $count shipped source files, not one:"$'\n'"$files"
    case "$files" in
    "$REPO/packages/core/src/labels.ts" | "$REPO/packages/core/src/labels/"*) ;;
    *) fail "the label witness '$witness' is written in $files, not in a label module of the core" ;;
    esac
}
label_witness_source "$LABEL_WITNESS_OWN"
for witness in "${LABEL_WITNESS_FOREIGN[@]}"; do
    label_witness_source "$witness"
done

# The German witnesses are catalogue data, copied here from the whole German catalogue (the
# repository's English rule has that one carve-out). `toastOpen`'s text and `cronErrorEmpty`'s.
LABEL_SLICE_OWN='Öffnen →'
LABEL_SLICE_FOREIGN='Geben Sie einen Zeitplan ein.'

# label_slice_witness <witness> <slice> <in|out>: fails unless exactly one value of the whole German
# catalogue holds the witness, no shipped source file of the four packages writes it, and the
# imported slice holds it (in) or does not (out). So the witness can reach a bundle only through
# a catalogue file, and only through the slice when it is "in".
label_slice_witness() {
    local witness="$1" slice="$2" want="$3" catalogue writers
    catalogue="$REPO/packages/core/src/catalogues/de.json"
    python3 -c '
import json, sys
values = json.load(open(sys.argv[1], encoding="utf-8")).values()
sys.exit(0 if sum(sys.argv[2] in v for v in values) == 1 else 1)' "$catalogue" "$witness" ||
        fail "the slice witness '$witness' is not held by exactly one value of de.json"
    writers="$(grep -rlF --include='*.ts' --include='*.tsx' --include='*.vue' -- "$witness" \
        "$REPO"/packages/*/src | grep -vE '\.test(-d)?\.(ts|tsx)$' || true)"
    [ -z "$writers" ] || fail "the slice witness '$witness' is written in shipped source:"$'\n'"$writers"
    if grep -qF -- "$witness" "$REPO/packages/core/src/catalogues/$slice"; then
        [ "$want" = in ] || fail "the slice witness '$witness' is in $slice, which the applications import"
    else
        [ "$want" = out ] || fail "the slice witness '$witness' is not in $slice: it proves nothing"
    fi
}
label_slice_witness "$LABEL_SLICE_OWN" de/toast.json in
label_slice_witness "$LABEL_SLICE_FOREIGN" de/toast.json out

# assert_label_witnesses <name> <dir>: the built JavaScript holds the toast's default and the
# inline override, and neither foreign default. Prints the entry chunk's size, gzipped.
assert_label_witnesses() {
    local name="$1" dir="$2" files entry witness
    files=("$dir"/dist/assets/*.js)
    [ -e "${files[0]}" ] || fail "the $name build emitted no JavaScript"
    grep -qF -- "$LABEL_WITNESS_OWN" "${files[@]}" ||
        fail "the $name bundle lacks the toast's default '$LABEL_WITNESS_OWN': the witness proves nothing"
    grep -qF -- 'Close the notice' "${files[@]}" ||
        fail "the $name bundle lacks the provider's inline override"
    grep -qF -- "$LABEL_SLICE_OWN" "${files[@]}" ||
        fail "the $name bundle lacks the toast slice's German '$LABEL_SLICE_OWN': the slice did not reach it"
    if grep -lF -- "$LABEL_SLICE_FOREIGN" "${files[@]}" >&2; then
        fail "the $name bundle holds '$LABEL_SLICE_FOREIGN', the cron field's German text: the whole catalogue came along instead of the toast's slice (the files are named above)"
    fi
    for witness in "${LABEL_WITNESS_FOREIGN[@]}"; do
        if grep -lF -- "$witness" "${files[@]}" >&2; then
            fail "the $name bundle holds '$witness', a default of a family it does not draw: the whole table of defaults came along (the files are named above)"
        fi
    done
    entry="$(grep -o 'src="/assets/[^"]*\.js"' "$dir/dist/index.html" | head -n 1 | sed 's#src="/##; s#"$##')"
    [ -n "$entry" ] && [ -f "$dir/dist/$entry" ] || fail "the $name build's page names no entry chunk"
    echo "$name: the toast's default and its German slice are in the bundle, no foreign default or German text is; entry chunk $(wc -c <"$dir/dist/$entry" | tr -d ' ') bytes, $(gzip -c "$dir/dist/$entry" | wc -c | tr -d ' ') gzipped"
}

LABELS_VUE_APP="$WORK/labels-vue-app"
LABELS_REACT_APP="$WORK/labels-react-app"
mkdir -p "$LABELS_VUE_APP/src" "$LABELS_REACT_APP/src"

cat >"$LABELS_VUE_APP/package.json" <<JSON
{
  "name": "brix-proof-labels-vue-app",
  "version": "0.0.0",
  "private": true,
  "packageManager": "$PACKAGE_MANAGER",
  "type": "module",
  "scripts": { "build": "vite build" },
  "dependencies": {
    "@noix-dev/brix-vue": "file:$VUE_TGZ",
    "@noix-dev/brix-core": "file:$CORE_TGZ",
    "@noix-dev/brix-tokens": "file:$TOKENS_TGZ",
    "vue": "^3.5.44"
  },
  "devDependencies": {
    "@vitejs/plugin-vue": "^6.0.10",
    "vite": "^7.3.7"
  },
  "pnpm": {
    "overrides": { "@noix-dev/brix-core": "file:$CORE_TGZ", "@noix-dev/brix-tokens": "file:$TOKENS_TGZ" }
  }
}
JSON
cat >"$LABELS_VUE_APP/vite.config.js" <<'JS'
import vue from '@vitejs/plugin-vue';
import { defineConfig } from 'vite';

export default defineConfig({ plugins: [vue()] });
JS
cp "$APP/index.html" "$LABELS_VUE_APP/index.html"
cat >"$LABELS_VUE_APP/src/main.js" <<'JS'
import { createApp, h } from 'vue';
import { ToastHost, createUiLabels } from '@noix-dev/brix-vue';
import toast from '@noix-dev/brix-core/catalogues/de/toast.json';

createApp({ render: () => h(ToastHost) })
    .use(createUiLabels({ ...toast, dismiss: 'Close the notice' }))
    .mount('#app');
JS

cat >"$LABELS_REACT_APP/package.json" <<JSON
{
  "name": "brix-proof-labels-react-app",
  "version": "0.0.0",
  "private": true,
  "packageManager": "$PACKAGE_MANAGER",
  "type": "module",
  "scripts": { "build": "vite build" },
  "dependencies": {
    "@noix-dev/brix-react": "file:$REACT_TGZ",
    "@noix-dev/brix-core": "file:$CORE_TGZ",
    "@noix-dev/brix-tokens": "file:$TOKENS_TGZ",
    "react": "^19.3.1",
    "react-dom": "^19.3.1",
    "typescript": "~5.8.3"
  },
  "devDependencies": {
    "@vitejs/plugin-react": "^5.0.0",
    "vite": "^7.3.7"
  },
  "pnpm": {
    "overrides": { "@noix-dev/brix-core": "file:$CORE_TGZ", "@noix-dev/brix-tokens": "file:$TOKENS_TGZ" }
  }
}
JSON
cat >"$LABELS_REACT_APP/vite.config.js" <<'JS'
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({ plugins: [react()] });
JS
cp "$REACT_APP/index.html" "$LABELS_REACT_APP/index.html"
cat >"$LABELS_REACT_APP/src/main.jsx" <<'JS'
import { ToastHost, UiLabelsProvider } from '@noix-dev/brix-react';
import toast from '@noix-dev/brix-core/catalogues/de/toast.json';
import { createRoot } from 'react-dom/client';

createRoot(document.getElementById('app')).render(
    <UiLabelsProvider labels={{ ...toast, dismiss: 'Close the notice' }}>
        <ToastHost />
    </UiLabelsProvider>,
);
JS

for dir in "$LABELS_VUE_APP" "$LABELS_REACT_APP"; do
    (cd "$dir" && pnpm install --ignore-workspace --no-frozen-lockfile) ||
        fail "the $(basename "$dir") install failed"
    assert_tarball_pins "$dir"
    (cd "$dir" && pnpm exec vite build) || fail "the $(basename "$dir") build failed (see the build output above)"
done
assert_label_witnesses "the labels Vue application" "$LABELS_VUE_APP"
assert_label_witnesses "the labels React application" "$LABELS_REACT_APP"

OK=1
echo "PROOF PASSED:"
echo "  1. a throwaway application builds against the three packed packages, its date subpaths and"
echo "     both cropper subpaths included, with cropperjs installed (PROVES: every door resolves and"
echo "     compiles in a stranger's toolchain, and the bundle carries both cropper families)."
echo "     The chart door is in that application too, so a chart family's own dependency on"
echo "     @noix-dev/brix-tokens must survive the pack (PROVES: it resolves from the tarball alone)."
echo "     Both editor doors are there as well, with their fourteen packages installed (PROVES: each"
echo "     door resolves, and both libraries reach the bundle through it and not around it)."
echo "     The comment composer's door is there too (PROVES: a door that carries NO library of its"
echo "     own, only a static import of the rich editor's family, resolves and reaches the bundle)."
echo "     The QR code's door is there, with uqr installed (PROVES: the door resolves, the bundle"
echo "     carries the family, and the generator reaches a chunk of its own through the door)."
echo "     The map's door is there, with leaflet installed (PROVES: the door resolves, the bundle"
echo "     carries the family, and the library reaches a chunk of its own through the door)."
echo "     Vite's dev server then serves that application on a free port, and the page, the entry,"
echo "     the optimized barrel the entry imports and two of the barrel's .vue modules answer 200"
echo "     (PROVES: the dependency optimizer pre-bundles the packed barrel and the Vue plugin compiles"
echo "     its families on request, with no error in the log; it does NOT prove the page renders)."
echo "  2. a second builds against @noix-dev/brix-tokens alone with no typescript (PROVES: a lone .ts"
echo "     export needs no typescript peer), and runs checkTheme on the packed graphite stylesheet"
echo "     through the contract.json, themes/registry.json and theme-check subpaths (PROVES: the"
echo "     consumer's theme check resolves from the tarball and calls a complete theme ok). The"
echo "     same application imports the accent subpath in its page and in that Node run (PROVES:"
echo "     ./accent resolves from the tarball, reaches the bundle, and derives twelve roles and a"
echo "     two-rule stylesheet over graphite's grounds; it does NOT prove applyAccent in a browser)."
echo "     It imports the tone subpath the same way (PROVES: ./tone resolves from the tarball, reaches"
echo "     the bundle, derives a colour's ink and mark in both modes with every reading over its floor,"
echo "     and refuses a translucent colour by name). Both barrel applications draw a Badge in a colour"
echo "     tone and carry the tone module's own sentence (PROVES: the barrels reach ./tone at run time)."
echo "  3. a third installs WITHOUT cropperjs and imports the root barrel. By the INSTALL it PROVES that"
echo "     the barrel builds with the cropper absent (what a consumer who never renders one gets); it"
echo "     would NOT catch the barrel reaching the cropper, which still builds. By the MODULE GRAPH it"
echo "     PROVES that no module of @noix-dev/brix-vue reaches @internationalized/date and that neither cropper"
echo "     family nor cropperjs is in the graph, and that is the half that fails on such a regression."
echo "     The same graph check holds for the chart family, chart.js and vue-chartjs, and the install"
echo "     half asserts neither library is installed there."
echo "     The same again for both editor families and all fourteen editor packages, which is what"
echo "     makes ADR 0014's invariant proven for them rather than declared."
echo "     The same for the QR code family and uqr, which is not installed there either."
echo "     The same for the map family and leaflet, which is not installed there either."
echo "     The date library itself is installed there, via reka-ui, so for it only the graph speaks."
echo "  4. a fourth installs the four tarballs into a Vite application with the React plugin and"
echo "     Tailwind's alone and renders, inside the label provider, two Badges, a Button, an Input"
echo "     inside a FormField, a Table with a TableEmpty row, an AppearancePicker, a Checkbox, a"
echo "     Dialog holding a Select, a menu with one row, a ConfirmDialog, a ToastHost, a"
echo "     Pagination, a ColourPicker, a NotificationList, an AddressField, a NavSidebar drawn"
echo "     from items and a DataTable (PROVES: the shipped"
echo "     .tsx compiles in a stranger's toolchain with no further configuration, the package's"
echo "     @source reaches the emitted CSS, radix-ui arrives through the package's own dependencies"
echo "     and reaches the bundle through the families that wrap it, and no Vue reaches a React"
echo "     bundle). Both React cropper subpaths are there, with cropperjs installed (PROVES: each"
echo "     door resolves and compiles, the bundle carries both cropper families, and the library"
echo "     reaches the bundle through the door). So are the chart, code-editor, rich-editor,"
echo "     comment-composer and chat-composer subpaths, with their fifteen libraries installed"
echo "     (PROVES: each door"
echo "     resolves and compiles, the bundle carries its families, and each library reaches the"
echo "     bundle through a door and not around it). So are the three date subpaths, with"
echo "     react-aria, react-stately and @internationalized/date installed, one copy each of the last"
echo "     two (PROVES: each door resolves and compiles, the bundle carries the four date"
echo "     components, and each of the three libraries reaches the bundle through a door). So is"
echo "     the QR code's subpath, with uqr installed, the twentieth library (PROVES: the door"
echo "     resolves, the bundle carries the family, and uqr reaches it through the door). So is"
echo "     the map's subpath, with leaflet installed, the twenty-first library (PROVES: the door"
echo "     resolves, the bundle carries the family, and leaflet reaches it through the door)."
echo "  5. a fifth installs @noix-dev/brix-core alone with no framework plugin, asserts neither vue"
echo "     nor react nor radix-ui is installed, and builds the barrel (PROVES: the core is"
echo "     framework-free)."
echo "  6. a sixth installs the React package WITHOUT cropperjs and imports the React root barrel. By"
echo "     the INSTALL it PROVES that the barrel builds with neither cropperjs nor any @cropper"
echo "     package present (what a React consumer who never renders a cropper gets); it would NOT"
echo "     catch the barrel reaching the cropper. By the MODULE GRAPH it PROVES that neither React"
echo "     cropper family, nor cropperjs, nor a @cropper package is in the graph, and that is the"
echo "     half that fails on such a regression. The same holds for the chart, code-editor and"
echo "     rich-editor families, the comment composer and their fifteen libraries, none of which is"
echo "     installed there, and for the three date families, react-aria, react-stately and"
echo "     @internationalized/date, which no React tree has unless it asks (unlike a Vue tree),"
echo "     and for the QR code family and uqr, and for the map family and leaflet."
echo "  7. a seventh and an eighth install each package's editor doors WITHOUT the rich editor's five"
echo "     preset libraries and @codemirror/lint, and render a rich editor given no preset and a code"
echo "     editor given no diagnostics (PROVES: the six are optional; the install holds none of the"
echo "     four the package reaches through its manifest alone, while @tiptap/pm and @codemirror/lint"
echo "     arrive through the tiptap packages and codemirror, so for those two the chunk check"
echo "     speaks; a strict type check of the consumer passes; the module graph"
echo "     reaches each preset library by import() only; the entry chunk's static closure holds"
echo "     none of the presets' modules, the list, the table menu or the menu family, while a chunk"
echo "     of its own holds their run time; and no lint code of the family's is in the bundle),"
echo "     while the first and fourth carry all six with a witness each."
echo "  8. a ninth installs the three Vue-side tarballs and builds a custom element whose shadow root"
echo "     adopts one stylesheet: shadow.css, the tokens entry with Preflight, the graphite theme and"
echo "     the component stylesheet, with a Button, a Dialog and a Select drawn into a portal target"
echo "     inside the root; and, in the same build, a document page linking the document recipe:"
echo "     Tailwind's theme and utilities, wiring.css, graphite and the component stylesheet (PROVES:"
echo "     wiring.css and shadow.css resolve from the tarball; the string the root adopts holds"
echo "     shadow.css's :host properties block, the layers properties, theme, base, components,"
echo "     utilities in that order, Preflight, the three families' own rules and the theme rule; the"
echo "     document stylesheet holds the same rules and no Preflight, and no selector whose first"
echo "     compound is a bare type selector; it does NOT prove an overlay behaves in a real shadow"
echo "     root, or how the components look on the document stylesheet, which takes a browser)."
echo "     The shadow root's stylesheet is $ELEMENT_SHEET_BYTES bytes, $ELEMENT_SHEET_GZIP gzipped; the"
echo "     document stylesheet $DOC_SHEET_BYTES bytes, $DOC_SHEET_GZIP gzipped."
echo "  9. a tenth installs the three Vue-side tarballs once and builds three entries from it: two"
echo "     custom elements, each its own build (graphite with a Button, a Dialog and a Select; kingfisher"
echo "     with a Button, a Dialog, the host's accent through applyAccent and German wording), and a host"
echo "     page with its own Tailwind 4 build (PROVES: host.css resolves from the tarball and reaches"
echo "     both roots; the first element's JavaScript, $WIDGET_JS_GZIP bytes gzipped without its"
echo "     stylesheet's chunk, and its stylesheet, $WIDGET_CSS_GZIP, are under their ceilings of"
echo "     $WIDGET_JS_CEILING and $WIDGET_CSS_CEILING, and the second's JavaScript with the accent is $SHELF_JS_GZIP;"
echo "     each element's stylesheet holds only its own theme, and no rule naming :host gives the host"
echo "     element more than custom properties and Preflight's text settings; every registration the"
echo "     host page's build makes agrees with shadow.css; in jsdom both elements mount on the host"
echo "     page, nothing is drawn or added to the page's head, the accent sheet goes to the second"
echo "     element's root and its report reads the host's surface, the dialog is drawn in its root's"
echo "     portal target and nowhere else, locks and hides the page while open and leaves the body as"
echo "     it was once closed, and each element's close control has its own wording. Checks of the"
echo "     proof's own fixture, not of brix: the host page's stylesheet holds nothing of brix (its build"
echo "     never sees one), the host properties element sits inside the theme element, and the"
echo "     document lists no adopted sheet (jsdom has no such list, so only an assignment fails it)."
echo "     It does NOT prove how any of it looks, that a host property reaches a role, focus, or two"
echo "     modals open at once, which is not run)."
echo " 10. an eleventh installs the three Vue-side tarballs into a Nuxt $NUXT_VERSION application, builds it"
echo "     and serves it with the built server (PROVES: a Button, a Badge, a Card, a DataTable, a"
echo "     Breadcrumbs whose link is an anchor at its route, with the link door installed carrying"
echo "     NuxtLink, a DatePicker and a CalendarView render on the server, the"
echo "     provided language writes a German month name there, the label catalogue German words,"
echo "     the boot script and <html>'s lang are in the markup, <html> carries the theme and dark"
echo "     mode stored in cookies (the fallback without them), the client-only chart is"
echo "     not, and one css entry holding the imports compiles the component classes); nuxt dev"
echo "     then serves the same page, page module and optimized modules with no error logged."
echo "     It does NOT prove hydration: no browser runs the page."
echo " 11. a twelfth and a thirteenth, one Vue and one React application from the tarballs, render a"
echo "     label provider with one inline override and the toast host and nothing else that reads a"
echo "     label (PROVES: the bundle holds the toast's own default and the override, and neither the"
echo "     cron field's nor the calendar view's default, each written only in the whole table: a"
echo "     family's labels reach a bundle without the whole table of defaults). Both load the toast's"
echo "     German catalogue slice into the provider (PROVES: catalogues/de/toast.json resolves from the"
echo "     tarball through the glob, its German text reaches the bundle, and the cron field's German"
echo "     text, which only the whole catalogue and the cron field's slice hold, does not)."

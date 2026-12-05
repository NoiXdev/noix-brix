# 0004 — A token that points at another token is restated in every rebinding block

## Context

`--primary-on-wash: var(--primary)` reads like an alias that follows `--primary` wherever it
is rebound. It does not. A `var()` inside a custom property is substituted on the element
that **declares** it, and the resolved colour is what inherits.

## Decision

Every block that rebinds a token restates each token derived from it. In practice: each
accent set repeats `--primary-on-wash` (and `--ring`, and the accent pair) in both modes,
even where the value is simply its own `--primary`.

## Consequence

The theme files are repetitive on purpose, and the repetition is load-bearing. With
`--primary` rebound to the indigo set on a child, the inherited `--primary-on-wash` still
computed to the theme's teal — an active filter chip inside an indigo section drew indigo
with teal ink. The measurement is recorded above the accent sets in `kingfisher.css`.

## If this turns out wrong

The alternative is per-set tokens with no `var()` indirection at all, which is the same
amount of text with less to misread. Nothing depends on the indirection, so the change is
mechanical. The cost of getting it wrong is not a crash: it is a colour that is subtly
someone else's in one state of one section, which no test and no screenshot review reliably
catches.

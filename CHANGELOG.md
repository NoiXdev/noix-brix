# [1.2.0](https://github.com/NoiXdev/noix-brix/compare/v1.1.0...v1.2.0) (2026-12-12)


### Bug Fixes

* **api:** fail the check on a component with no description ([467fdbe](https://github.com/NoiXdev/noix-brix/commit/467fdbe41c6bce7e5d71bf047dd04d5741d1f246))
* **api:** read a React default destructured in the component's body ([d970dcb](https://github.com/NoiXdev/noix-brix/commit/d970dcb3702ae82ebcb9cb3a6f9f6851db47e91f))
* **appearance-picker:** drop the rows note's tab index and pin readably ([685f80a](https://github.com/NoiXdev/noix-brix/commit/685f80a40dfa4e8845d59ea8bfd8464b8ab03500)), closes [#69](https://github.com/NoiXdev/noix-brix/issues/69)
* **appearance-picker:** treat a null model as absent, report nothing after unmount ([a999ac6](https://github.com/NoiXdev/noix-brix/commit/a999ac6afd9e541c725b3d446d467b6107008269)), closes [#69](https://github.com/NoiXdev/noix-brix/issues/69)
* **appearance:** answer a written key from the write, escape the line separators ([acb54b5](https://github.com/NoiXdev/noix-brix/commit/acb54b5fd71b6f5c8f01927f5a7b0221364b6cff)), closes [#69](https://github.com/NoiXdev/noix-brix/issues/69)
* **appearance:** follow the content width in CSS, so a flip remounts nothing ([b92e441](https://github.com/NoiXdev/noix-brix/commit/b92e44109cec5a9daf77fda68544ab27fafb4e4d)), closes [#45](https://github.com/NoiXdev/noix-brix/issues/45)
* **appearance:** follow the content width only when the frame asks, under contentWidth="preference" ([2071332](https://github.com/NoiXdev/noix-brix/commit/2071332abf71422d19a3ea6b60f82c299ee9b4f2))
* **appearance:** remember a refused localStorage write, keep the memo on the same storage ([ea53a5e](https://github.com/NoiXdev/noix-brix/commit/ea53a5e71730ee59df03b51b302239e0c4ce2969)), closes [#69](https://github.com/NoiXdev/noix-brix/issues/69)
* **badge:** ignore a custom tone whose names are not custom properties ([821aff8](https://github.com/NoiXdev/noix-brix/commit/821aff8cb38142a84da3e3ddcb931c5acc09df2e)), closes [#38](https://github.com/NoiXdev/noix-brix/issues/38)
* **badge:** say what tone="neutral" means now and pin the dots ([307c37d](https://github.com/NoiXdev/noix-brix/commit/307c37dafc61367b23bf78ad33b1724757648e10)), closes [#38](https://github.com/NoiXdev/noix-brix/issues/38)
* **badge:** treat a null tone as none and export the tone edges ([5c11f77](https://github.com/NoiXdev/noix-brix/commit/5c11f775e6ec4351225579c3d8590a10b1b0ef34)), closes [#38](https://github.com/NoiXdev/noix-brix/issues/38)
* **blocking-screen:** keep focus still through a probe, take the pointer, draw the page ([d1de460](https://github.com/NoiXdev/noix-brix/commit/d1de4607098489a8b0c327a7619c884531d7b290)), closes [#72](https://github.com/NoiXdev/noix-brix/issues/72)
* **blocking-screen:** say the same words again on each attempt, with no clearing by the caller ([fe6442f](https://github.com/NoiXdev/noix-brix/commit/fe6442f72aa8103b791689f7d6bcfdce072d9784))
* **board:** drag a card by any part of it, and preview its column's count under the drag ([dc39629](https://github.com/NoiXdev/noix-brix/commit/dc39629454ee47b5ae46b21e385f4853346fcf56))
* **board:** end a carry on any Escape in the board and never cancel one that ends nothing ([62772d0](https://github.com/NoiXdev/noix-brix/commit/62772d0fe177b1e2a22aa56a0aaf5490f8aef8ca))
* **board:** give every card a handle, keep focus and carry, read the direction ([bc07bd7](https://github.com/NoiXdev/noix-brix/commit/bc07bd7e7cdcfb7870ee2ead059642685607c4d2)), closes [#14](https://github.com/NoiXdev/noix-brix/issues/14)
* **board:** start no drag from any caller control, focusable or not ([a6cdcd1](https://github.com/NoiXdev/noix-brix/commit/a6cdcd1ed0caa24498848c983b1f90a078565468))
* **breadcrumbs:** close a routed menu row and let the width fold unfold in a flex row ([0ad1492](https://github.com/NoiXdev/noix-brix/commit/0ad1492c7723a4d026befd33a4fa8f41b6f2caa3)), closes [#35](https://github.com/NoiXdev/noix-brix/issues/35)
* **breadcrumbs:** follow the trail's element when it appears late ([b8bdb84](https://github.com/NoiXdev/noix-brix/commit/b8bdb848cb9b684aa2c4d1a5251a75aa2c980ede)), closes [#35](https://github.com/NoiXdev/noix-brix/issues/35)
* **breakpoint:** throw a misspelt name from setup in every build ([91e3b81](https://github.com/NoiXdev/noix-brix/commit/91e3b816e3971b6d44525fff81d5ad9a0c606534)), closes [#57](https://github.com/NoiXdev/noix-brix/issues/57)
* **build-stamp:** draw a status slot that appears after mount ([df5b3f2](https://github.com/NoiXdev/noix-brix/commit/df5b3f2ec65b0b2b28f5aa69fd5f57603eb5de2c)), closes [#73](https://github.com/NoiXdev/noix-brix/issues/73)
* **button:** hide nothing of an asChild child, hide a square's bare text, draw a 14px arc ([c9ba0e9](https://github.com/NoiXdev/noix-brix/commit/c9ba0e9fe1af0cc458d29ed75ddfd52fb82bad1f)), closes [#50](https://github.com/NoiXdev/noix-brix/issues/50)
* **button:** refuse a busy button's keys and pointer down, and fit its spinner ([6ad0fcd](https://github.com/NoiXdev/noix-brix/commit/6ad0fcd9274326e4d384ba2e3afb136f21af1dd6)), closes [#50](https://github.com/NoiXdev/noix-brix/issues/50)
* **calendar-view:** settle the scoped re-review's findings ([40405b1](https://github.com/NoiXdev/noix-brix/commit/40405b1c1ae0f17118a8858509d40af8597bcf77)), closes [#28](https://github.com/NoiXdev/noix-brix/issues/28)
* **calendar-view:** settle the whole-branch review's findings ([49727fb](https://github.com/NoiXdev/noix-brix/commit/49727fb7e5c020bb36782c9fccd6115d0fa12443)), closes [#28](https://github.com/NoiXdev/noix-brix/issues/28)
* **callout:** draw a part only when it has content ([7a3c075](https://github.com/NoiXdev/noix-brix/commit/7a3c075b354e5949350170b5b78ce36aec00a6e7)), closes [#32](https://github.com/NoiXdev/noix-brix/issues/32)
* **callout:** let a consumer's margin win over the paragraph gap ([19dad4b](https://github.com/NoiXdev/noix-brix/commit/19dad4b62aed2f3ed4a8846cdaa3e3d08b05fd73)), closes [#32](https://github.com/NoiXdev/noix-brix/issues/32)
* **callout:** read slot presence on every render in Vue ([7718b79](https://github.com/NoiXdev/noix-brix/commit/7718b79e3606d6875462ffa9da3d24eff6b302ab)), closes [#32](https://github.com/NoiXdev/noix-brix/issues/32)
* **callout:** space the paragraphs of a body ([d0589ba](https://github.com/NoiXdev/noix-brix/commit/d0589ba5ba37acb9d7f84e50db25da4b6e5765a4)), closes [#32](https://github.com/NoiXdev/noix-brix/issues/32)
* **card:** hand the name on, and call no useId ([339d900](https://github.com/NoiXdev/noix-brix/commit/339d90024bc4d2e1c7eed452bb940495b759015c)), closes [#17](https://github.com/NoiXdev/noix-brix/issues/17)
* **change-diff:** print every value kind, cut new text again and name each toggle ([f19ae29](https://github.com/NoiXdev/noix-brix/commit/f19ae295069dd249ffd704fb4668df7488db8ada)), closes [#9](https://github.com/NoiXdev/noix-brix/issues/9)
* **chart:** build the React line chart with its canvas and keep every threshold inside the plot ([1b0cde8](https://github.com/NoiXdev/noix-brix/commit/1b0cde8e944ed4347f52042f5701b641957a2cba)), closes [#21](https://github.com/NoiXdev/noix-brix/issues/21)
* **chip:** latch a given pressed value and hand focus past disabled chips ([cf9418a](https://github.com/NoiXdev/noix-brix/commit/cf9418a288be46eb31472e9f0bffcb41b80aa5ee)), closes [#25](https://github.com/NoiXdev/noix-brix/issues/25)
* **chip:** let a consumer's aria-label win over the group's label ([d1bccd1](https://github.com/NoiXdev/noix-brix/commit/d1bccd11f53b7363c42a418c681be975515d5714)), closes [#25](https://github.com/NoiXdev/noix-brix/issues/25)
* **code-editor:** build the least height only from CSS lengths ([268b87d](https://github.com/NoiXdev/noix-brix/commit/268b87d3a2512d60770ef0968bc0e7dc4b1ace64))
* **code-editor:** cap the problem list, sync diagnostics by content, theme the hint's room ([0e1a0b7](https://github.com/NoiXdev/noix-brix/commit/0e1a0b7cc30a22be8376cdb5c84d2c3511952721)), closes [#39](https://github.com/NoiXdev/noix-brix/issues/39)
* **code-editor:** let a height below the minimum apply, and hold the fallback to maxLength ([265ee96](https://github.com/NoiXdev/noix-brix/commit/265ee96d516facc0e91ee77679e1c6a8f8e19ff0)), closes [#39](https://github.com/NoiXdev/noix-brix/issues/39)
* **code-editor:** read the lint library through a type of its own ([b12f531](https://github.com/NoiXdev/noix-brix/commit/b12f531beaacc7186fbf9ef25c106309cbc98ef1)), closes [#39](https://github.com/NoiXdev/noix-brix/issues/39)
* **colour-picker:** emit a swatch exactly as the palette spells it under preserve ([228c123](https://github.com/NoiXdev/noix-brix/commit/228c1237cc440389ec079f4cbd392c9de213f447)), closes [#62](https://github.com/NoiXdev/noix-brix/issues/62)
* **colour-picker:** ring the well on keyboard focus only and let black be mixed ([0ccde05](https://github.com/NoiXdev/noix-brix/commit/0ccde05a3ec90a10e65456fccbd72604cfcb5e09)), closes [#000001](https://github.com/NoiXdev/noix-brix/issues/000001) [#62](https://github.com/NoiXdev/noix-brix/issues/62)
* **colour-picker:** wire a field once when its attrs are bound as well ([7c362b1](https://github.com/NoiXdev/noix-brix/commit/7c362b161ee667eb307ac88b994aef85f934342f)), closes [#51](https://github.com/NoiXdev/noix-brix/issues/51)
* **combobox:** key the React rows by the id's type and value ([911d4dd](https://github.com/NoiXdev/noix-brix/commit/911d4ddfb7050eaeb0453771e18bf378879c9f86)), closes [#41](https://github.com/NoiXdev/noix-brix/issues/41)
* **comments:** draw no attachments row for a comment the slot draws nothing for ([2e097e3](https://github.com/NoiXdev/noix-brix/commit/2e097e3aac0eb52d6e33021bee5729bd393b4243)), closes [#16](https://github.com/NoiXdev/noix-brix/issues/16)
* **comments:** key thread rows by kind, open attachments elsewhere safely ([886c7c3](https://github.com/NoiXdev/noix-brix/commit/886c7c30e56025cfc2ebe3f02efb7d39c811ccd7)), closes [#16](https://github.com/NoiXdev/noix-brix/issues/16)
* **containers:** hand the name on, and call no useId ([3cdfac6](https://github.com/NoiXdev/noix-brix/commit/3cdfac6f3a129188a13f90604eed40bd4418820f)), closes [#17](https://github.com/NoiXdev/noix-brix/issues/17)
* **context-menu:** ask the browser what a second right-click is on ([206965c](https://github.com/NoiXdev/noix-brix/commit/206965c8fff3b2ce1574db7ef5099cc4b89c9ce0)), closes [#54](https://github.com/NoiXdev/noix-brix/issues/54)
* **context-menu:** follow the slot element and say a target must be reachable ([c4adf64](https://github.com/NoiXdev/noix-brix/commit/c4adf64e3093e1cb3814f5bd55c4b9fb1daefae5)), closes [#54](https://github.com/NoiXdev/noix-brix/issues/54)
* **copy:** name no keys where nothing was selected for the user ([8f9629c](https://github.com/NoiXdev/noix-brix/commit/8f9629c999bdfae53cbc4cb5dad29a8360252fc2)), closes [#29](https://github.com/NoiXdev/noix-brix/issues/29)
* **copy:** refuse a value that is not text and say the right thing when a copy fails ([35828ee](https://github.com/NoiXdev/noix-brix/commit/35828ee3c1007ceb6d16193e69a100599b65575d)), closes [#29](https://github.com/NoiXdev/noix-brix/issues/29)
* **core:** bound a reachability probe, let a stopped store start again, stack the holds ([f74ca48](https://github.com/NoiXdev/noix-brix/commit/f74ca484b99635fa3c29bd7c67b837f0a5edde23)), closes [#72](https://github.com/NoiXdev/noix-brix/issues/72)
* **core:** copy an attribute set in no namespace without throwing ([3d33357](https://github.com/NoiXdev/noix-brix/commit/3d33357f6664d1a7b5e39b29e8bb4b5bd26de0fb))
* **core:** end a press on Escape without a dead key, and draw a drag's copy from a clone ([d9935e4](https://github.com/NoiXdev/noix-brix/commit/d9935e43e16f2bd3616f776c3b31479654c2c6b9))
* **core:** end every pointer drag with its button, capture and callbacks ([b4c691b](https://github.com/NoiXdev/noix-brix/commit/b4c691b947f138200b984e3e37fd405e64901b82))
* **core:** end two holds where the focus began, keep a loss reported while stopped, bound the limit ([f3cf5d6](https://github.com/NoiXdev/noix-brix/commit/f3cf5d6c5a5e07bbeb550cf07f99d73c84dc0b6a))
* **core:** keep a drag copy's slots, and let nothing in it load or run ([abb4869](https://github.com/NoiXdev/noix-brix/commit/abb4869b2172433334602519c8ffd307b503abce))
* **core:** move the section nav's DOM helpers beside currentSection ([6222ba7](https://github.com/NoiXdev/noix-brix/commit/6222ba7a655565b9c09c668e250b1bd202102642)), closes [#30](https://github.com/NoiXdev/noix-brix/issues/30)
* **core:** name an empty file name through the labels and refuse a non-string address ([389b86b](https://github.com/NoiXdev/noix-brix/commit/389b86bace686c862ff3445bdc243d5326ba406b)), closes [#60](https://github.com/NoiXdev/noix-brix/issues/60)
* **core:** put blockDocument's docblock back on its declaration ([8750b22](https://github.com/NoiXdev/noix-brix/commit/8750b221f60612cc290fe18c7eef4597f7f14bb9)), closes [#72](https://github.com/NoiXdev/noix-brix/issues/72)
* **core:** read a file's type from its extension and guard a record's addresses ([1ccd528](https://github.com/NoiXdev/noix-brix/commit/1ccd528f8710eff3f5e74681f31484478412254c)), closes [#60](https://github.com/NoiXdev/noix-brix/issues/60)
* **core:** read the prose table door through a getter on every pass ([6506fc7](https://github.com/NoiXdev/noix-brix/commit/6506fc75a6ad8876268ae66b8cc5ecd925773cdf)), closes [#48](https://github.com/NoiXdev/noix-brix/issues/48)
* **core:** start a dialog's first field on a control a person can see and focus ([f60b340](https://github.com/NoiXdev/noix-brix/commit/f60b340ed0c0d0e008deec9ca71b55f43f41f48e)), closes [#56](https://github.com/NoiXdev/noix-brix/issues/56)
* **core:** take a field inside an unfocusable wrapper, and stop at five focus attempts ([84208b5](https://github.com/NoiXdev/noix-brix/commit/84208b5c396b78bb073c428ee48cc5ee8a49e1b0)), closes [#56](https://github.com/NoiXdev/noix-brix/issues/56)
* **data-table:** ask rowActions inside the render that draws the row ([f77994a](https://github.com/NoiXdev/noix-brix/commit/f77994a3062c51f81a32f4dd67c71f4975a1d6dd)), closes [#54](https://github.com/NoiXdev/noix-brix/issues/54)
* **data-table:** ask rowActions once per row and hold the pinned cell's wash ([8593025](https://github.com/NoiXdev/noix-brix/commit/859302530037391bee1c5e8786c2576806bd150f)), closes [#54](https://github.com/NoiXdev/noix-brix/issues/54)
* **data-table:** cap the row menu's key hold with a one-shot clock ([ec74eed](https://github.com/NoiXdev/noix-brix/commit/ec74eed75183f191d1d814fd4c0ba09be672e12f)), closes [#40](https://github.com/NoiXdev/noix-brix/issues/40)
* **data-table:** draw the cut cell's focus ring outset, as the recipe does ([46740c2](https://github.com/NoiXdev/noix-brix/commit/46740c24263f3bc4612d741bd5e8547f78c94f6d)), closes [#55](https://github.com/NoiXdev/noix-brix/issues/55)
* **data-table:** hold the row menu's key route, ring cut cells, settle the minors ([9163203](https://github.com/NoiXdev/noix-brix/commit/9163203db8d927314f8b467759ea0a71b3964b9e)), closes [#40](https://github.com/NoiXdev/noix-brix/issues/40) [#54](https://github.com/NoiXdev/noix-brix/issues/54) [#55](https://github.com/NoiXdev/noix-brix/issues/55)
* **data-table:** keep focus when a row leaves from its own menu or is reordered ([a8b06e2](https://github.com/NoiXdev/noix-brix/commit/a8b06e2e96fedd21c1743771651cd659cd974fd9)), closes [#18](https://github.com/NoiXdev/noix-brix/issues/18)
* **data-table:** keep focus when the focused row leaves and pin the row stop ([b05bea8](https://github.com/NoiXdev/noix-brix/commit/b05bea8395d563302157e9f56baad92aa32bda6b)), closes [#18](https://github.com/NoiXdev/noix-brix/issues/18)
* **data-table:** name the tree caret and grid, follow the reading direction ([91cee0f](https://github.com/NoiXdev/noix-brix/commit/91cee0fa8799ace55694dee071a8b4fb5e939bc2)), closes [#27](https://github.com/NoiXdev/noix-brix/issues/27)
* **data-table:** read the flat path as cell text, a folded tree as a treegrid ([7354f28](https://github.com/NoiXdev/noix-brix/commit/7354f286f565029928375d8a79ffb3305d6a23f2))
* **data-table:** read the focused row before the React state updater runs ([f9c39ce](https://github.com/NoiXdev/noix-brix/commit/f9c39ce900af77c4d15c820eee9a92dad63cc1a8))
* **date-picker:** darken the calendar's Clear on hover ([613fcf7](https://github.com/NoiXdev/noix-brix/commit/613fcf7bd781eaee2473c3ecbc9bd9db8fcaf752)), closes [#42](https://github.com/NoiXdev/noix-brix/issues/42)
* **date-picker:** read pasted ISO in every format and refuse a masked year below 1000 ([4b468fc](https://github.com/NoiXdev/noix-brix/commit/4b468fc86d64efb2328316f1ba73ddcff49a7258)), closes [#42](https://github.com/NoiXdev/noix-brix/issues/42) [#59](https://github.com/NoiXdev/noix-brix/issues/59)
* **date-range-picker:** read back labels with no space beside the date, add the ISO constant ([743a316](https://github.com/NoiXdev/noix-brix/commit/743a3161c92bdd0c464dca2263bfda9e8c9829dc)), closes [#42](https://github.com/NoiXdev/noix-brix/issues/42)
* **date-time-picker:** cap the zone at 30% and shrink it to a short zone ([467036a](https://github.com/NoiXdev/noix-brix/commit/467036a36bb0902f6bd0c00a8a902cb1127e945e)), closes [#42](https://github.com/NoiXdev/noix-brix/issues/42)
* **date-time-picker:** compare the reader's zone by zone, cap the zone's share ([c283342](https://github.com/NoiXdev/noix-brix/commit/c283342fd9487ad96b62b35f026eac75176bb960)), closes [#42](https://github.com/NoiXdev/noix-brix/issues/42)
* **date-time-picker:** read a date-only bound as the whole day, keep years below 100 ([e11c6e5](https://github.com/NoiXdev/noix-brix/commit/e11c6e5c7475869fec0690cd44cefb254e36842f)), closes [#42](https://github.com/NoiXdev/noix-brix/issues/42) [#59](https://github.com/NoiXdev/noix-brix/issues/59)
* **description-list:** print every value kind and never throw on one ([a7b2227](https://github.com/NoiXdev/noix-brix/commit/a7b22279694933ff10e5f11e774a45e51ae18a94)), closes [#31](https://github.com/NoiXdev/noix-brix/issues/31)
* **description-list:** show real columns on the page and stop observing replaced values ([971e5f6](https://github.com/NoiXdev/noix-brix/commit/971e5f682b64d7492d8c03160611232b4c49f810)), closes [#31](https://github.com/NoiXdev/noix-brix/issues/31)
* **detail-layout:** keep the stacked column inside the page and skip an empty nav ([13e4b39](https://github.com/NoiXdev/noix-brix/commit/13e4b3993d71955d6f39a3ddf19e96c6931a2436)), closes [#45](https://github.com/NoiXdev/noix-brix/issues/45) [#30](https://github.com/NoiXdev/noix-brix/issues/30)
* **dialog:** arm the name check on the client only ([6e50386](https://github.com/NoiXdev/noix-brix/commit/6e50386c7250b05a00bdc3bef0272c99de53816d))
* **dialog:** clear the top safe area on a bare full-screen surface, pin the React base render ([ec4375e](https://github.com/NoiXdev/noix-brix/commit/ec4375e552331955379194a000e5f4075b0b87ae)), closes [#56](https://github.com/NoiXdev/noix-brix/issues/56)
* **dialog:** keep the focus in the dialog, clear the top safe area, export the phone prop types ([78f5f18](https://github.com/NoiXdev/noix-brix/commit/78f5f184077975c59f835f9de55e06cc441e39bc)), closes [#56](https://github.com/NoiXdev/noix-brix/issues/56)
* **diff-view:** bound the line diff by work and never strand held-back rows ([978c30d](https://github.com/NoiXdev/noix-brix/commit/978c30d1a456e39b67edfc02bc3e79f786f8a181)), closes [#20](https://github.com/NoiXdev/noix-brix/issues/20)
* **diff-view:** never simplify a file with no counterpart, and raise the work budget ([c67eb03](https://github.com/NoiXdev/noix-brix/commit/c67eb039c022e40b0d645154da2846678085b67c))
* **disclosure:** draw the demo's count badge in the neutral tone ([57a0f7e](https://github.com/NoiXdev/noix-brix/commit/57a0f7e0c8424b3d89e757e304a4e22881d901fe))
* **disclosure:** read slots per render, take the native title in React ([2b2052f](https://github.com/NoiXdev/noix-brix/commit/2b2052f9578c0987967415ca54a49d27c5471f78)), closes [#36](https://github.com/NoiXdev/noix-brix/issues/36)
* **duration-field:** forget its last write once the parent answers ([e3baa0f](https://github.com/NoiXdev/noix-brix/commit/e3baa0f32a4964161a5115f52722e1fe1cc13459)), closes [#11](https://github.com/NoiXdev/noix-brix/issues/11)
* **duration-field:** let a parent's reset win and post through the form attribute ([b88e53a](https://github.com/NoiXdev/noix-brix/commit/b88e53a63dbb01198cb28479291608781fc4525c))
* **duration-field:** write only after an edit, post the minutes and say the rounding aloud ([2d426a7](https://github.com/NoiXdev/noix-brix/commit/2d426a732089efe7dd37bbe12b1e9892e4794f56)), closes [#11](https://github.com/NoiXdev/noix-brix/issues/11)
* **empty-state:** fresh slot reads, a once listener, a placeable group ([98b8993](https://github.com/NoiXdev/noix-brix/commit/98b8993f74ff21cfa906defbdaad85b06b8c171a)), closes [#6](https://github.com/NoiXdev/noix-brix/issues/6)
* **empty-state:** keep the loading line outside the busy region ([bbb1b85](https://github.com/NoiXdev/noix-brix/commit/bbb1b854ea58b9c3f418316eda3d4359b906378b)), closes [#6](https://github.com/NoiXdev/noix-brix/issues/6)
* **file-preview:** draw the pending label in the foreground ink ([ca3b182](https://github.com/NoiXdev/noix-brix/commit/ca3b182c6f5e776597aa3b80cde4c0793efb1d86)), closes [#60](https://github.com/NoiXdev/noix-brix/issues/60)
* **file-preview:** draw the type as the page does and stop spinning when no picture comes ([8359ca4](https://github.com/NoiXdev/noix-brix/commit/8359ca4823c0d18b502a0108e868f67caf739562)), closes [#60](https://github.com/NoiXdev/noix-brix/issues/60)
* **file-preview:** never draw a revoked URL or a pending frame before the pick ([765732b](https://github.com/NoiXdev/noix-brix/commit/765732b3dd8af57cadc12cd4f25022f8a6d673dc)), closes [#60](https://github.com/NoiXdev/noix-brix/issues/60)
* **file-upload:** keep a ref's cleanup and remember a press across a fresh object ([24b4bfa](https://github.com/NoiXdev/noix-brix/commit/24b4bfae4dc7f292835daa2e0b26c88d63a31208)), closes [#60](https://github.com/NoiXdev/noix-brix/issues/60)
* **file-upload:** keep the consumer's ref, guard the addresses and follow the caller on remove ([177099a](https://github.com/NoiXdev/noix-brix/commit/177099a7f6b427c25b031eb8b03af213dbf13ec1)), closes [#60](https://github.com/NoiXdev/noix-brix/issues/60)
* **file-upload:** say a file's name without its direction controls ([fc304e1](https://github.com/NoiXdev/noix-brix/commit/fc304e13565d5093e4f384f9d9b8b8eaa4abf5ee))
* **file-upload:** say the fallback name where a stored file's own name shows nothing ([2e45141](https://github.com/NoiXdev/noix-brix/commit/2e451411ffb4b8c9933395d596786b1c9a01194e)), closes [#60](https://github.com/NoiXdev/noix-brix/issues/60)
* **filter-bar:** keep the count and Reset outside the fold, in a status mounted with the bar ([2b06ffb](https://github.com/NoiXdev/noix-brix/commit/2b06ffb49bd130d2b2b3e92faeadd3d318210a59)), closes [#33](https://github.com/NoiXdev/noix-brix/issues/33)
* **filter-bar:** never drop focus to the body, and draw nothing for an empty list ([c8c2098](https://github.com/NoiXdev/noix-brix/commit/c8c2098f5786772d6769ff9ede491074b4eb6042)), closes [#33](https://github.com/NoiXdev/noix-brix/issues/33)
* **form-field:** say that attrs' labelledby outranks a control's own aria-label ([15e8d57](https://github.com/NoiXdev/noix-brix/commit/15e8d57c858acfec498d9467149c90486ec78b75)), closes [#51](https://github.com/NoiXdev/noix-brix/issues/51) [#34](https://github.com/NoiXdev/noix-brix/issues/34)
* **form-field:** take the field's own attributes out of a self-wired control's ([63fba8b](https://github.com/NoiXdev/noix-brix/commit/63fba8b6428764772434d7bb823876b12783d6d5)), closes [#51](https://github.com/NoiXdev/noix-brix/issues/51)
* **frames:** call a callback contentRef once and name the sticky bar's reach ([f3c368d](https://github.com/NoiXdev/noix-brix/commit/f3c368d20f47c9a9aa34abe2d6fc8b5b4abd9beb)), closes [#67](https://github.com/NoiXdev/noix-brix/issues/67)
* **icon-picker:** wire a field once when its attrs are bound as well ([89dc3e3](https://github.com/NoiXdev/noix-brix/commit/89dc3e363df1742231b786e6d3bef3c83d1e31f0)), closes [#51](https://github.com/NoiXdev/noix-brix/issues/51)
* **image-crop-dialog:** keep the rectangle true to the picture and the ratio ([66af596](https://github.com/NoiXdev/noix-brix/commit/66af59669eaa12b3b8f126cedcf2b1a93741acfc)), closes [#61](https://github.com/NoiXdev/noix-brix/issues/61)
* **image-crop-dialog:** show what Use as is drops while the picture is turned ([cff25ce](https://github.com/NoiXdev/noix-brix/commit/cff25ce8fe431b171eb880f65de98caf5803504a)), closes [#61](https://github.com/NoiXdev/noix-brix/issues/61)
* **image-upload:** name no PDF in the default hint without a converter ([13dda5a](https://github.com/NoiXdev/noix-brix/commit/13dda5a72dbc8511790ec6f65d23ce4ae4100f1a)), closes [#61](https://github.com/NoiXdev/noix-brix/issues/61)
* **json-viewer:** draw a sparse array again, and refuse a bare segment no path writes ([8b0ceeb](https://github.com/NoiXdev/noix-brix/commit/8b0ceeb68c928f1c757c7b3c7937ddda5066910f))
* **json-viewer:** keep every copy reachable and every mask closed, at any depth ([414215b](https://github.com/NoiXdev/noix-brix/commit/414215ba31939e8491aabfd0867cbac319c0a9d1)), closes [#19](https://github.com/NoiXdev/noix-brix/issues/19)
* **json-viewer:** leave sparse holes out of the filter and read a limit as a count ([062ea30](https://github.com/NoiXdev/noix-brix/commit/062ea3040e36ee4202aeee606a680a391bf6efc8))
* **log-viewer:** decide following from the position, and clean what a line draws ([40f2ca5](https://github.com/NoiXdev/noix-brix/commit/40f2ca51b834bb115765112b3d4a9cd79b08c677)), closes [#23](https://github.com/NoiXdev/noix-brix/issues/23)
* **log-viewer:** read following before the append commits in React, as Vue does ([271bd00](https://github.com/NoiXdev/noix-brix/commit/271bd00c6f5001907060f7f1affd2c9eccab3424))
* **money-field:** forget its last write once the parent answers ([2366ae1](https://github.com/NoiXdev/noix-brix/commit/2366ae17c32299cb86ee79abf5a3cef024dbb90a)), closes [#11](https://github.com/NoiXdev/noix-brix/issues/11)
* **money-field:** let a parent's reset win and post through the form attribute ([2dae30a](https://github.com/NoiXdev/noix-brix/commit/2dae30a4e2bf4d74664e927b801926cc2b00242e))
* **money-field:** let a trailing separator decide nothing ([9b0977e](https://github.com/NoiXdev/noix-brix/commit/9b0977e36bb932ecd7f0a58af14b6a6f18e1d4b9))
* **money-field:** read minor digits from ISO 4217 and refuse what could be a power of ten off ([894028c](https://github.com/NoiXdev/noix-brix/commit/894028c442f965d61e8a22a95650dca781d0f26f)), closes [#11](https://github.com/NoiXdev/noix-brix/issues/11)
* **multi-select:** hold the invalid edge, Escape and Backspace to what the field shows ([a0e154e](https://github.com/NoiXdev/noix-brix/commit/a0e154e19c660d805140b01322aae07ddbde8fe3)), closes [#5](https://github.com/NoiXdev/noix-brix/issues/5)
* **multi-select:** pin Escape from a chip inside a Dialog, and record the Escape guard ([bbef1ac](https://github.com/NoiXdev/noix-brix/commit/bbef1ac50be2e19d3abbfa77458fe4356e15fcc7)), closes [#5](https://github.com/NoiXdev/noix-brix/issues/5)
* **nav:** pin the footer in a drawer and keep the top slot's focus ring ([360557b](https://github.com/NoiXdev/noix-brix/commit/360557b62270e7194f1dab21bef8448c41c1a6fa)), closes [#66](https://github.com/NoiXdev/noix-brix/issues/66)
* **nav:** put the waiting words in the menu button's name and keep its own slot ([6b24de4](https://github.com/NoiXdev/noix-brix/commit/6b24de4f8255adc018bbdc8f7d1c31ef38e7cf11)), closes [#66](https://github.com/NoiXdev/noix-brix/issues/66) [#43](https://github.com/NoiXdev/noix-brix/issues/43)
* **nav:** report the waiting total only when it changes, and focus the close button ([cf0cc5b](https://github.com/NoiXdev/noix-brix/commit/cf0cc5bd4f2028a9e5ec29ec8e027cd0dd0e8331)), closes [#66](https://github.com/NoiXdev/noix-brix/issues/66) [#43](https://github.com/NoiXdev/noix-brix/issues/43)
* **nav:** return focus to the opener on closeAbove and start a fresh baseline per target ([0b29360](https://github.com/NoiXdev/noix-brix/commit/0b29360dc9e4a99c8c07be6ea2fbf255836ff91b))
* **nav:** write the column's slot in NavSidebar alone ([2d4a40d](https://github.com/NoiXdev/noix-brix/commit/2d4a40d0bf7e4b220d9cb347b2a7c35fe2ce908d))
* **notification-list:** draw the foot only over listed unread rows, and pad the phone panel ([8dbc6ab](https://github.com/NoiXdev/noix-brix/commit/8dbc6abbf928f011bc4c2d0286eaf2bfcfd79122)), closes [#71](https://github.com/NoiXdev/noix-brix/issues/71)
* **notification-list:** read an infinite or null unread count safely ([8cd661f](https://github.com/NoiXdev/noix-brix/commit/8cd661fafe8a210c8651c6801d972d2e2d649682)), closes [#71](https://github.com/NoiXdev/noix-brix/issues/71)
* **page-header:** build the phone form the page draws, and take density at any level ([c4454b7](https://github.com/NoiXdev/noix-brix/commit/c4454b70b289f4660b2c077645ee831c32b83d6a)), closes [#45](https://github.com/NoiXdev/noix-brix/issues/45)
* **pagination:** forget a declined press and draw the folded text in the body ink ([7a75ec7](https://github.com/NoiXdev/noix-brix/commit/7a75ec72eb5cab28c6940a3aaa44241f57ed5772)), closes [#40](https://github.com/NoiXdev/noix-brix/issues/40)
* **pagination:** name a size outside the list as itself ([e9bbc40](https://github.com/NoiXdev/noix-brix/commit/e9bbc40cce3c060fb75ab8bb888e0b777fc7ac48)), closes [#40](https://github.com/NoiXdev/noix-brix/issues/40)
* **pagination:** read a per-page that is no size as the default size ([a14ebef](https://github.com/NoiXdev/noix-brix/commit/a14ebefbf17842066af8529ed660e439c6cdcff8)), closes [#40](https://github.com/NoiXdev/noix-brix/issues/40)
* **pin-field:** filter a paste, keep the caret at the end and name the single input ([7b7c7a2](https://github.com/NoiXdev/noix-brix/commit/7b7c7a28556a420a7c65c09ad1abb1dfbdcae625)), closes [#47](https://github.com/NoiXdev/noix-brix/issues/47)
* **pin-field:** replace a full code on paste and name an input given an empty label ([9881779](https://github.com/NoiXdev/noix-brix/commit/98817792414c6c383b62d4b38da311d84fdd37c0)), closes [#47](https://github.com/NoiXdev/noix-brix/issues/47)
* **pin-field:** wire a field once, keep a name, and describe the readout ([f311f90](https://github.com/NoiXdev/noix-brix/commit/f311f903cbc2c36d8fc32ea2ce9e0ac787025eec)), closes [#51](https://github.com/NoiXdev/noix-brix/issues/51)
* **playground:** clear the accent's sheet when its theme has no grounds and on unmount ([377295f](https://github.com/NoiXdev/noix-brix/commit/377295f52c00c310e3074bea0511a3301e541a3a))
* **playground:** let a demo block shrink so a wide board scrolls in itself ([1b92b2f](https://github.com/NoiXdev/noix-brix/commit/1b92b2f756888b8eeae9a3b639555d4414aabf92))
* **playground:** take the touch size away when a sweep is armed ([40129ca](https://github.com/NoiXdev/noix-brix/commit/40129cadfa375eb6a3dade1f766667aa60db6d16)), closes [#52](https://github.com/NoiXdev/noix-brix/issues/52)
* **prose:** ask the table door when the content changes, not before ([0976600](https://github.com/NoiXdev/noix-brix/commit/0976600682a2ce1fb1466695c743466471f29aef)), closes [#48](https://github.com/NoiXdev/noix-brix/issues/48)
* **prose:** draw an editor table's cells and a code block's link as they read ([3527917](https://github.com/NoiXdev/noix-brix/commit/352791753315892ec21527e3aa46c4b0bfd61198)), closes [#48](https://github.com/NoiXdev/noix-brix/issues/48)
* **prose:** move no node the framework placed, and give a child table its own part ([48bf608](https://github.com/NoiXdev/noix-brix/commit/48bf608f3306ba009696c690b3c02f8418c9d69a)), closes [#48](https://github.com/NoiXdev/noix-brix/issues/48)
* **radio-group:** an explicit aria-required wins and a group with no name warns ([7a05a4c](https://github.com/NoiXdev/noix-brix/commit/7a05a4c1e32a0732def29659a2eda5f1eb78a1be))
* **radio-group:** keep a given aria-required and let aria-labelledby name the group ([508c400](https://github.com/NoiXdev/noix-brix/commit/508c4003c2e3392368da5855a1413cce6ff87742)), closes [#51](https://github.com/NoiXdev/noix-brix/issues/51)
* **radio-group:** keep focus and the invalid edge visible, latch the value, read the badge ([c3ba968](https://github.com/NoiXdev/noix-brix/commit/c3ba968c88148fa75f31f85d6f19638ce5e3d612)), closes [#34](https://github.com/NoiXdev/noix-brix/issues/34)
* **relative-time:** key the clock subscription on the unit, not the wait ([c9b31fc](https://github.com/NoiXdev/noix-brix/commit/c9b31fc9c1f19e15b1242010c4f49c716f30d39e)), closes [#37](https://github.com/NoiXdev/noix-brix/issues/37)
* **relative-time:** re-read when the given now goes and never outwait the unit ([20ba31e](https://github.com/NoiXdev/noix-brix/commit/20ba31e811f8f0b63194a61a2fab52acc206f94f)), closes [#37](https://github.com/NoiXdev/noix-brix/issues/37)
* **relative-time:** true calendar words, a fresh clock for a new moment ([cc28afb](https://github.com/NoiXdev/noix-brix/commit/cc28afbd9baa6afa0ff1d58819f11c034151c1df)), closes [#37](https://github.com/NoiXdev/noix-brix/issues/37)
* **repeatable-rows:** draw the drag's copy from a clone, and cancel a carry on `disabled` ([30bf1f0](https://github.com/NoiXdev/noix-brix/commit/30bf1f0924bb67cb01a6a863e6bbc401e6b06882))
* **repeatable-rows:** keep every key through an echo and bind the carry to the row ([5087d20](https://github.com/NoiXdev/noix-brix/commit/5087d200b153006c1a9dca381d9267a1b538638a)), closes [#24](https://github.com/NoiXdev/noix-brix/issues/24)
* **repeatable-rows:** pin the drag copy's fields at the touch size ([bb6d31e](https://github.com/NoiXdev/noix-brix/commit/bb6d31e5a5e6faed3c8e26ea15abf09dfc9ff7dc))
* **repeatable-rows:** show the caller's value as the truth, in both packages ([e5adf04](https://github.com/NoiXdev/noix-brix/commit/e5adf0421ce2ea5aae45267af8c4b36d93df218d))
* **result-window:** announce a failure again after any retry, and pin the retry on Space ([8e63f1a](https://github.com/NoiXdev/noix-brix/commit/8e63f1a355f12d35476c46345eedbf90124b9cae)), closes [#4](https://github.com/NoiXdev/noix-brix/issues/4)
* **result-window:** keep the focus in the field after a retry, and read a failure once ([c5238fb](https://github.com/NoiXdev/noix-brix/commit/c5238fb9e42df59bf58a6b70a6319ae07226d629)), closes [#4](https://github.com/NoiXdev/noix-brix/issues/4)
* **rich-editor:** keep only a link's href when features are given ([5fecd7b](https://github.com/NoiXdev/noix-brix/commit/5fecd7b099f0370780736a11210037cb6e528d04)), closes [#15](https://github.com/NoiXdev/noix-brix/issues/15) [#65](https://github.com/NoiXdev/noix-brix/issues/65)
* **rich-editor:** load the presets behind import(), keep pasted HTML, fit the list and tables ([158ef3b](https://github.com/NoiXdev/noix-brix/commit/158ef3b68c041e61e57d361eceb085c16c68c14d)), closes [#15](https://github.com/NoiXdev/noix-brix/issues/15)
* **rich-editor:** never flatten a value on a failed preset load, upload copied pictures ([b97ba98](https://github.com/NoiXdev/noix-brix/commit/b97ba9843a231166218c5308aa999a80a3b03766)), closes [#15](https://github.com/NoiXdev/noix-brix/issues/15)
* **row-actions:** leave the focus a chosen row's handler placed ([674885c](https://github.com/NoiXdev/noix-brix/commit/674885c50b74e13f9f3f6faecb92a1a6791ae7ec)), closes [#54](https://github.com/NoiXdev/noix-brix/issues/54)
* **row-actions:** render under a server ([ca2855b](https://github.com/NoiXdev/noix-brix/commit/ca2855b87b5db6570cde08c1fa7ee2c191cd946c))
* **row-actions:** return focus after every close and refuse only script links ([e8852d2](https://github.com/NoiXdev/noix-brix/commit/e8852d21ba79647d96857234875f235a403b2029)), closes [#54](https://github.com/NoiXdev/noix-brix/issues/54)
* **save-bar:** arm the saved clock on the client only ([03765ef](https://github.com/NoiXdev/noix-brix/commit/03765efa170327c47c62e1cedcb4c5ac1a2710cd))
* **save-bar:** keep the consumer's ref and name the focused bar by its state ([7ca6be9](https://github.com/NoiXdev/noix-brix/commit/7ca6be9871dacd157558f8aa37229b263fb90148)), closes [#45](https://github.com/NoiXdev/noix-brix/issues/45)
* **save-bar:** make Save the default button and keep the focus in the bar ([c0986c2](https://github.com/NoiXdev/noix-brix/commit/c0986c2121993b4315c3c9d1fc912116131f389f)), closes [#45](https://github.com/NoiXdev/noix-brix/issues/45)
* **scripts:** write a component's props in an order the checker cannot move ([d118594](https://github.com/NoiXdev/noix-brix/commit/d1185943ac1f3bcee850d507c203209ec398cce8)), closes [#72](https://github.com/NoiXdev/noix-brix/issues/72)
* **search-field:** one layer per Escape, a ring on an invalid focus, no stale search ([df9f5c2](https://github.com/NoiXdev/noix-brix/commit/df9f5c2cbd0006e82242c94794267082ab303dd1)), closes [#33](https://github.com/NoiXdev/noix-brix/issues/33)
* **search-field:** search the text a parent answers the typing with ([9f4a863](https://github.com/NoiXdev/noix-brix/commit/9f4a86314061d353a72ca404dc9d468e0334b0be)), closes [#33](https://github.com/NoiXdev/noix-brix/issues/33)
* **search-select:** close one layer on a held Escape and ring an invalid trigger under focus ([7dddb0e](https://github.com/NoiXdev/noix-brix/commit/7dddb0e48bfcb716f0693af779ba0cd52ba44f04)), closes [#41](https://github.com/NoiXdev/noix-brix/issues/41) [#27](https://github.com/NoiXdev/noix-brix/issues/27)
* **search-select:** close the list from the Escape guard itself, on any target in the field ([62ecbff](https://github.com/NoiXdev/noix-brix/commit/62ecbffc165763dad7e69169892dc004cb4bb50a)), closes [#5](https://github.com/NoiXdev/noix-brix/issues/5)
* **search-select:** flatten every searched row, drop stale searches, name the pointer's ink ([dbccbe5](https://github.com/NoiXdev/noix-brix/commit/dbccbe54597c79af4ca41ca72c15b3f48814c8dd)), closes [#41](https://github.com/NoiXdev/noix-brix/issues/41) [#27](https://github.com/NoiXdev/noix-brix/issues/27)
* **search-select:** keep a React dialog open on the Escape that closes the list ([e60209e](https://github.com/NoiXdev/noix-brix/commit/e60209eee44cdb83816ceee9d05e528cf3063a1c)), closes [#5](https://github.com/NoiXdev/noix-brix/issues/5)
* **search-select:** say the open event reports, and keep a v-model:open off the trigger ([f132daa](https://github.com/NoiXdev/noix-brix/commit/f132daaae0bad8fa743ee1568080cf5a18c204e4)), closes [#41](https://github.com/NoiXdev/noix-brix/issues/41) [#27](https://github.com/NoiXdev/noix-brix/issues/27)
* **search-select:** take main's React Escape guard and put the window hold on top ([4e530b6](https://github.com/NoiXdev/noix-brix/commit/4e530b6b2ee5f4862a35442cdbcc3473e5eb19f9)), closes [#41](https://github.com/NoiXdev/noix-brix/issues/41) [#27](https://github.com/NoiXdev/noix-brix/issues/27)
* **search-select:** take the default placeholder from the label contract ([4d96165](https://github.com/NoiXdev/noix-brix/commit/4d96165c23c9c405627055536ef18fbf8ed28e0e))
* **search-select:** take this branch's Escape listener back out ([68b69a4](https://github.com/NoiXdev/noix-brix/commit/68b69a4914e02d7f4f9d930b272854304f019346)), closes [#56](https://github.com/NoiXdev/noix-brix/issues/56)
* **section-nav:** follow only a drawn section, re-read the scroller, jump at once ([891c6c3](https://github.com/NoiXdev/noix-brix/commit/891c6c3df4fc9320f6ad0cb6f7684de008e48ab6)), closes [#30](https://github.com/NoiXdev/noix-brix/issues/30)
* **section-nav:** one offset for the line and the landing, and the page's open menu ([0878a38](https://github.com/NoiXdev/noix-brix/commit/0878a38b8c474c10d74013499b9da3ab831216b7)), closes [#30](https://github.com/NoiXdev/noix-brix/issues/30)
* **segmented-bar:** size the parts by their shares so the bar fills its track ([4563765](https://github.com/NoiXdev/noix-brix/commit/4563765ec2d0325706ef4ff176658941bb2aecf1)), closes [#46](https://github.com/NoiXdev/noix-brix/issues/46)
* **select:** show the placeholder for an unheld SelectField value in React ([7e4e404](https://github.com/NoiXdev/noix-brix/commit/7e4e4046e29205e94aba2f4c82e6930779a4823d)), closes [#64](https://github.com/NoiXdev/noix-brix/issues/64)
* **session:** build the signing-in state and end a check that never answers ([a12710a](https://github.com/NoiXdev/noix-brix/commit/a12710a14cf0114aa3dc5855ea3bd22c530bac69)), closes [#68](https://github.com/NoiXdev/noix-brix/issues/68)
* **session:** guard a zero warning window and a zero margin ([a6f4158](https://github.com/NoiXdev/noix-brix/commit/a6f4158a83b3427623dcca44f4047bd105efca5e)), closes [#68](https://github.com/NoiXdev/noix-brix/issues/68)
* **session:** stay checking through an expired answer's logout and forget the question at an end ([318bc65](https://github.com/NoiXdev/noix-brix/commit/318bc6548a22dccc4d216ffe29b39ba3168fa63d)), closes [#68](https://github.com/NoiXdev/noix-brix/issues/68)
* **settings:** name the row's secondary line hint, as the form field does ([5747955](https://github.com/NoiXdev/noix-brix/commit/57479553a21f69f2d72ee3bd260949d61b8dbc58)), closes [#45](https://github.com/NoiXdev/noix-brix/issues/45)
* **sortable-list:** bind a carry to the item's id and act once on a held key ([f7943a6](https://github.com/NoiXdev/noix-brix/commit/f7943a6044c9eb80ee09f43f68abd83843a12f9a)), closes [#12](https://github.com/NoiXdev/noix-brix/issues/12)
* **sortable-list:** draw the drag's copy from a clone and say a place after a rest ([baa7311](https://github.com/NoiXdev/noix-brix/commit/baa7311f7f205033a452ea0d9a7ea7fee9e302e2))
* **sortable-list:** end a carry on an Escape from a row's own control, and say a removal ([1ee366f](https://github.com/NoiXdev/noix-brix/commit/1ee366f4545cf7e57f719e9a92f3b52980f7ddb4))
* **sortable-list:** keep the focus when the carried item is removed ([31607ee](https://github.com/NoiXdev/noix-brix/commit/31607eeb3d569a3ce63237b2217cabe98d473015))
* **sparkline:** draw an overflowing span and sparse holes, and never leave the img unnamed ([c106f40](https://github.com/NoiXdev/noix-brix/commit/c106f40151d9ef6e087d3631aa3fc8c7e7dfe378)), closes [#22](https://github.com/NoiXdev/noix-brix/issues/22)
* **spinner:** draw the same empty status region in both packages ([8802b29](https://github.com/NoiXdev/noix-brix/commit/8802b29a0775122378bb1203fe59023aa4447576)), closes [#50](https://github.com/NoiXdev/noix-brix/issues/50)
* **stat-tile:** give the tile one spoken name and announce loading outside the busy region ([fbb6d7d](https://github.com/NoiXdev/noix-brix/commit/fbb6d7d0a2803dcc5161837ef5eb9ade4f64816c)), closes [#10](https://github.com/NoiXdev/noix-brix/issues/10)
* **stat-tile:** say that valueTone is the tile size's ([e07781d](https://github.com/NoiXdev/noix-brix/commit/e07781d0909e165906221a8498c77955106fdc32)), closes [#10](https://github.com/NoiXdev/noix-brix/issues/10)
* **stat-tile:** space the hidden trend word and pin the loading line born empty ([2702180](https://github.com/NoiXdev/noix-brix/commit/2702180a2f08e1f59022942a5f7f15a674dc952b)), closes [#10](https://github.com/NoiXdev/noix-brix/issues/10)
* **status-dot:** say which grounds are measured and which are the host's ([f203509](https://github.com/NoiXdev/noix-brix/commit/f203509ba34e4d6c36196263738412749f77461d)), closes [#73](https://github.com/NoiXdev/noix-brix/issues/73)
* **stepper:** say every state of the compact form in words and mark an error by its glyph ([eda6f3f](https://github.com/NoiXdev/noix-brix/commit/eda6f3fcafbff41de147e85208307d34087aabb4)), closes [#26](https://github.com/NoiXdev/noix-brix/issues/26)
* **switch:** do not toggle when a press ends a text selection in the description ([05c72e5](https://github.com/NoiXdev/noix-brix/commit/05c72e52161021e4f4b56b60fa1b6de28519a5a0)), closes [#58](https://github.com/NoiXdev/noix-brix/issues/58)
* **switch:** keep a faded switch's ring whole, let a reason win, draw a label-less row bare ([ff4df73](https://github.com/NoiXdev/noix-brix/commit/ff4df737e4866cbec407aea6c785e689a8e4ecc4)), closes [#58](https://github.com/NoiXdev/noix-brix/issues/58)
* **switch:** post nothing from a switch disabled with a reason ([c7bfef9](https://github.com/NoiXdev/noix-brix/commit/c7bfef973a7c3f1b891bbd8b067cdb71a6155cc5))
* **tabs:** keep one panel tree across the phone breakpoint and close a followed link row ([455dbba](https://github.com/NoiXdev/noix-brix/commit/455dbbaa76832c8f3a38a2b77e140dfdcc2622bf)), closes [#44](https://github.com/NoiXdev/noix-brix/issues/44)
* **tabs:** keep the library's panel name outside menu form and reattach the docblock ([f92a7cf](https://github.com/NoiXdev/noix-brix/commit/f92a7cfde35cd0278e9b31d11724bb0ba0e812fa)), closes [#44](https://github.com/NoiXdev/noix-brix/issues/44)
* **tabs:** mark no link current without a value and clear a stale source ([b739272](https://github.com/NoiXdev/noix-brix/commit/b739272d68e920a20b0e07fc195a526eb08bfb6d)), closes [#44](https://github.com/NoiXdev/noix-brix/issues/44)
* **tag-input:** close the panel from a chip, and never submit on a held Enter at max ([208e87d](https://github.com/NoiXdev/noix-brix/commit/208e87d26253e8f6aca7f23fac443926922da5d4)), closes [#25](https://github.com/NoiXdev/noix-brix/issues/25)
* **tag-input:** hold composition, Enter, focus and pastes to what the user did ([c469e20](https://github.com/NoiXdev/noix-brix/commit/c469e205d49dd64ccea004c500d2b8d533df1a6b)), closes [#25](https://github.com/NoiXdev/noix-brix/issues/25)
* **time-picker:** commit only whole forms on blur, the short forms on Enter ([7a4c7e2](https://github.com/NoiXdev/noix-brix/commit/7a4c7e23163484b1528d7319276c10576907652d)), closes [#42](https://github.com/NoiXdev/noix-brix/issues/42)
* **time-picker:** say what Tab does with the footer and draw it with a plain v-if ([52835cc](https://github.com/NoiXdev/noix-brix/commit/52835cc09e80136ed0e48af92afc118f79a2cd9b)), closes [#42](https://github.com/NoiXdev/noix-brix/issues/42)
* **time-picker:** wire a field once and let a consumer's aria-label name the input ([2c3b0cd](https://github.com/NoiXdev/noix-brix/commit/2c3b0cdfd21ad0d3ddcc5557c85190d3b233aa51)), closes [#51](https://github.com/NoiXdev/noix-brix/issues/51)
* **time-zone-select:** bound the zone caches and read an offset at a half-hour change ([7e526bc](https://github.com/NoiXdev/noix-brix/commit/7e526bc1d13af2bdfceb9c4fb4c882c9db8d027c)), closes [#42](https://github.com/NoiXdev/noix-brix/issues/42)
* **time-zone-select:** keep the barrel family out of the date-picker door ([9bb97f5](https://github.com/NoiXdev/noix-brix/commit/9bb97f5172eb56536cbd01a97f85deb1a20a79b4)), closes [#42](https://github.com/NoiXdev/noix-brix/issues/42)
* **time-zone-select:** one zone under two spellings, a cheap closed field ([77fd3f5](https://github.com/NoiXdev/noix-brix/commit/77fd3f58f5317e7e2fe88ae4a3916f2a1ddf1356)), closes [#42](https://github.com/NoiXdev/noix-brix/issues/42)
* **timeline:** announce every load, keep entries drawn, one locale rule ([0878b8f](https://github.com/NoiXdev/noix-brix/commit/0878b8f1cfb0416bbb4ce087e8a4812c8738c957)), closes [#8](https://github.com/NoiXdev/noix-brix/issues/8)
* **timeline:** draw the memoised entry row as a private component ([5b3e3ad](https://github.com/NoiXdev/noix-brix/commit/5b3e3adde71063e75d7fcf1e089f8a04f4bc5a16)), closes [#8](https://github.com/NoiXdev/noix-brix/issues/8)
* **timer-chip:** keep keyboard focus through pause, resume, stop and start ([acdb3a5](https://github.com/NoiXdev/noix-brix/commit/acdb3a5c9b12cbd4fc09e21ad2a241e3cd6c9dd9)), closes [#13](https://github.com/NoiXdev/noix-brix/issues/13)
* **timer-chip:** keep tracking a control that stays and fall back to German for the time ([94e5b6f](https://github.com/NoiXdev/noix-brix/commit/94e5b6f14cdae1d5a84ec8bb89372f72c853f9c6)), closes [#13](https://github.com/NoiXdev/noix-brix/issues/13)
* **toast:** do nothing on a server ([d5998fa](https://github.com/NoiXdev/noix-brix/commit/d5998faa3efece9e4ec02a844ae717b0e671dcb7))
* **tokens:** declare the touch sizes as minimums ([6e5e827](https://github.com/NoiXdev/noix-brix/commit/6e5e827036e91822eb830d1ed05d129c7a4148f7)), closes [#52](https://github.com/NoiXdev/noix-brix/issues/52)
* **tokens:** keep a page head's segmented choice in density's head rule ([deca331](https://github.com/NoiXdev/noix-brix/commit/deca331fba0593437ccf5842965d593b99cc089a)), closes [#52](https://github.com/NoiXdev/noix-brix/issues/52)
* **tokens:** keep an accent's light rung at or above its colour and pin the refusals ([f986e65](https://github.com/NoiXdev/noix-brix/commit/f986e65f7e679266d00db10cf2b59a3b42e9f704)), closes [#ffff00](https://github.com/NoiXdev/noix-brix/issues/ffff00) [#e8e800](https://github.com/NoiXdev/noix-brix/issues/e8e800)
* **tokens:** keep runtime accents apart across module copies and refuse a selector list ([a1cde8d](https://github.com/NoiXdev/noix-brix/commit/a1cde8d24ccbfe8687b5f3b9d93105a35f257ee6))
* **tokens:** leave the layer order and the base rule to the ordinary entry in a shadow root ([624dcaa](https://github.com/NoiXdev/noix-brix/commit/624dcaa0d973354c9df50694de7dbde886c3de7e))
* **tokens:** let the touch size win over a page density ([8206952](https://github.com/NoiXdev/noix-brix/commit/8206952e16a9bfef0cccadc68d4063ef5b14c6bd)), closes [#52](https://github.com/NoiXdev/noix-brix/issues/52)
* **tokens:** move an accent's wash ink and ring until the enforced entries that draw them pass ([b356989](https://github.com/NoiXdev/noix-brix/commit/b3569893e9ab80d3db7c91916123d3d3818b9a84)), closes [#3d6b8](https://github.com/NoiXdev/noix-brix/issues/3d6b8)
* **tokens:** print a set's distance to three decimals in the theme report ([a3d6419](https://github.com/NoiXdev/noix-brix/commit/a3d64199ed23674eec22c0cc4b9628781e741700))
* **tokens:** read an accent's entries on the grounds as given and pin the entry set ([6ed735c](https://github.com/NoiXdev/noix-brix/commit/6ed735cd1906ff146c1952638286e1dbb3f1d22e))
* **tokens:** refuse a selector that would break the accent's stylesheet text ([93e61bb](https://github.com/NoiXdev/noix-brix/commit/93e61bb224d17b78721334df1c0da5888b5ef637))
* **tokens:** restate the base rule as it compiles and hold it to that ([1d6377a](https://github.com/NoiXdev/noix-brix/commit/1d6377a366402e6f0efcee98364c0f22c35fb968))
* **tokens:** say when Tailwind's property fallback applies, not when it is emitted ([28f3796](https://github.com/NoiXdev/noix-brix/commit/28f37960bd4c66cf23adc76e56c67f2c38a09ad1))
* **tokens:** tell an entry to import shadow.css first ([f0312bf](https://github.com/NoiXdev/noix-brix/commit/f0312bf536fdebfc2110b234f0d701ee59bf8df2))
* **tokens:** touch-size a split button as one control ([99b9ec6](https://github.com/NoiXdev/noix-brix/commit/99b9ec6db8fe0d7efe97e1cd204b5f44fe311436)), closes [#52](https://github.com/NoiXdev/noix-brix/issues/52)
* **tooltip:** do not close a disabled tooltip on a server ([49beabe](https://github.com/NoiXdev/noix-brix/commit/49beabe537f0c9fd1092494e1e3e80537cec4d22))
* **tooltip:** keep a re-enabled tooltip shut and keep the trigger's own descriptions ([2c25246](https://github.com/NoiXdev/noix-brix/commit/2c252469a9ab139ec924aa5d9a74464148296c68)), closes [#7](https://github.com/NoiXdev/noix-brix/issues/7)
* **tooltip:** measure a cut text again on pointer, focus and fonts ([a91c82d](https://github.com/NoiXdev/noix-brix/commit/a91c82d32f6959a120422eb43cff3bf84a57659e)), closes [#7](https://github.com/NoiXdev/noix-brix/issues/7)
* **tooltip:** name one description and repair only its own wiring ([681f381](https://github.com/NoiXdev/noix-brix/commit/681f38108ae9b3494f0a22edca750f893140a643)), closes [#7](https://github.com/NoiXdev/noix-brix/issues/7)
* **user-menu:** keep the menu row's slot name out of the item docblock ([df07f90](https://github.com/NoiXdev/noix-brix/commit/df07f90c5a0db654261195aa77ff8f0b0fdf6661))
* **user-menu:** keep the secondary line beside a consumer's own description ([e88d615](https://github.com/NoiXdev/noix-brix/commit/e88d6154129f3d8fc6dd74572de3f7ff60686698)), closes [#66](https://github.com/NoiXdev/noix-brix/issues/66)
* **user-menu:** say what the trigger's description joins ([e70d8ae](https://github.com/NoiXdev/noix-brix/commit/e70d8aeed6adba22b8b122990f6c6835e3344162)), closes [#66](https://github.com/NoiXdev/noix-brix/issues/66)
* **user-menu:** select and close a link row that onNavigate routes ([3e36c2b](https://github.com/NoiXdev/noix-brix/commit/3e36c2bb7411291defb56dcdeefdfe507aaf08c5)), closes [#70](https://github.com/NoiXdev/noix-brix/issues/70)
* **vue:** give the provided language to the three number formatters ([07fff9f](https://github.com/NoiXdev/noix-brix/commit/07fff9f5868c920dc9492cc7c7e4f8cf432d3a63))
* **vue:** read a breakpoint after mount while hydrating ([f3a59d8](https://github.com/NoiXdev/noix-brix/commit/f3a59d88a2b9e90f41938d64c64aed6c6bcbcb2d))


### Features

* **address-field:** add an extra line and a default country ([4c351ca](https://github.com/NoiXdev/noix-brix/commit/4c351ca54d34b099308865e2cde5a13f4a381341)), closes [#63](https://github.com/NoiXdev/noix-brix/issues/63)
* **appearance-picker:** add models, persist with rollback, disabled, groups and a portal ([31a4751](https://github.com/NoiXdev/noix-brix/commit/31a4751673194ad4cdc10c23fee9bd95e26e8106)), closes [#69](https://github.com/NoiXdev/noix-brix/issues/69)
* **appearance-picker:** show why the picker is disabled ([a62890a](https://github.com/NoiXdev/noix-brix/commit/a62890acaed0694c051c1ac6374049a6c17ffca2)), closes [#69](https://github.com/NoiXdev/noix-brix/issues/69)
* **appearance:** add storage adapters, a cookie storage and a boot script ([42f69e3](https://github.com/NoiXdev/noix-brix/commit/42f69e3fbe2adb28ae6570e31700e160e7cde0ae)), closes [#69](https://github.com/NoiXdev/noix-brix/issues/69)
* **appearance:** add the content width as a user preference the frame follows ([8550b31](https://github.com/NoiXdev/noix-brix/commit/8550b31907ce127e7303e3a810f9c2fe8c7e19e2)), closes [#45](https://github.com/NoiXdev/noix-brix/issues/45) [#67](https://github.com/NoiXdev/noix-brix/issues/67)
* **badge:** add semantic tones on the state roles ([db7e254](https://github.com/NoiXdev/noix-brix/commit/db7e254f7ddc23ba9041ebaa822fb0afb4e88558)), closes [#38](https://github.com/NoiXdev/noix-brix/issues/38)
* **blocking-screen:** add the page and overlay forms and a reachability store ([565a5c7](https://github.com/NoiXdev/noix-brix/commit/565a5c7a6bca54565c64b398be8dd257e9e2cc51)), closes [#72](https://github.com/NoiXdev/noix-brix/issues/72)
* **board:** add columns of cards moved by keyboard ([e56d255](https://github.com/NoiXdev/noix-brix/commit/e56d255250195da1cc8f7b622107799d0a9e33dc)), closes [#14](https://github.com/NoiXdev/noix-brix/issues/14)
* **board:** drag a card by its grip ([8263d6e](https://github.com/NoiXdev/noix-brix/commit/8263d6e5442a1f9203ab40050fc148a16d7cfa83))
* **breadcrumbs:** add a breadcrumb trail with a folding middle ([5af767b](https://github.com/NoiXdev/noix-brix/commit/5af767b7a8f49aac51461e1aba0b344f23197071)), closes [#35](https://github.com/NoiXdev/noix-brix/issues/35)
* **breakpoint:** add the breakpoint table and useBreakpoint ([8839c64](https://github.com/NoiXdev/noix-brix/commit/8839c645d1bee7bdd396bde842050da68f232c2f)), closes [#57](https://github.com/NoiXdev/noix-brix/issues/57)
* **build-stamp:** take trailing status items in a slot ([fcc51fa](https://github.com/NoiXdev/noix-brix/commit/fcc51fad5f20a651bae885ebfc2ca5a0766ffd1c)), closes [#73](https://github.com/NoiXdev/noix-brix/issues/73)
* **button:** add a loading state ([90a249e](https://github.com/NoiXdev/noix-brix/commit/90a249e93307fe1e0d3b8d5ef31099f74a9c68ad)), closes [#50](https://github.com/NoiXdev/noix-brix/issues/50)
* **button:** name an icon-only button through its own tooltip ([fdb01c9](https://github.com/NoiXdev/noix-brix/commit/fdb01c9ce8cd29ea6c51b3d6a99a1fb68042323c))
* **button:** write type="button" on a native button that names no type ([7adaa9d](https://github.com/NoiXdev/noix-brix/commit/7adaa9d8c20f1e359f763e74768c42c62a3beeb2))
* **calendar-view:** add month, week and agenda views over events ([2c3b407](https://github.com/NoiXdev/noix-brix/commit/2c3b407feaf1f200f29f037b6fb54d3984f99084)), closes [#28](https://github.com/NoiXdev/noix-brix/issues/28)
* **callout:** add a large and a display size ([3761bf1](https://github.com/NoiXdev/noix-brix/commit/3761bf1795d709a1effc1d8d32afba42f8d5c49c)), closes [#32](https://github.com/NoiXdev/noix-brix/issues/32)
* **callout:** add an inline notice and a page banner in the state tones ([e6c7dc6](https://github.com/NoiXdev/noix-brix/commit/e6c7dc6a7ea82e2e4f4aba01578b504bfcacb67f)), closes [#32](https://github.com/NoiXdev/noix-brix/issues/32)
* **card:** let CardTitle render a heading element ([e7a3330](https://github.com/NoiXdev/noix-brix/commit/e7a3330faebab5d57e90435dd2028a468f381442)), closes [#17](https://github.com/NoiXdev/noix-brix/issues/17)
* **card:** name a card as a region by its title ([d1d6cc1](https://github.com/NoiXdev/noix-brix/commit/d1d6cc11f732e23dc374fc094296ba06e366b425)), closes [#17](https://github.com/NoiXdev/noix-brix/issues/17)
* **change-diff:** show a field change as old and new ([3e69ec7](https://github.com/NoiXdev/noix-brix/commit/3e69ec7754daaf8a50aca698035a5d5365c4b698)), closes [#9](https://github.com/NoiXdev/noix-brix/issues/9)
* **chart:** add a time-series line chart with gaps and a legend ([0d72c1d](https://github.com/NoiXdev/noix-brix/commit/0d72c1d8c27d07ebee398a05f5469e624712fab5)), closes [#21](https://github.com/NoiXdev/noix-brix/issues/21)
* **chip:** add a named group for a set of chips ([8df0fe2](https://github.com/NoiXdev/noix-brix/commit/8df0fe2909a65bdba2e6998bdd94a8656f2c2e43)), closes [#25](https://github.com/NoiXdev/noix-brix/issues/25)
* **chip:** add static, removable and toggle chips ([5cc07e3](https://github.com/NoiXdev/noix-brix/commit/5cc07e3523617f0d559578535765deab053461c8)), closes [#25](https://github.com/NoiXdev/noix-brix/issues/25)
* **code-editor:** add the view, line reveal and a text fallback ([f84fc57](https://github.com/NoiXdev/noix-brix/commit/f84fc57221e938f6366306a999fbb0c7c8bcbe0f)), closes [#39](https://github.com/NoiXdev/noix-brix/issues/39)
* **code-editor:** show diagnostics with a problem list, a Tab hint and a code-surface fallback ([469f9e3](https://github.com/NoiXdev/noix-brix/commit/469f9e3861ba5504b940d2edd5b3d6aebb17a6ef)), closes [#39](https://github.com/NoiXdev/noix-brix/issues/39)
* **colour-picker:** mix a colour with the system's picker in the custom row ([2da09d9](https://github.com/NoiXdev/noix-brix/commit/2da09d966b48046b16d9c83f06b86be512c3bc2f)), closes [#62](https://github.com/NoiXdev/noix-brix/issues/62)
* **colour-picker:** take a surrounding form field's wiring ([c5165d1](https://github.com/NoiXdev/noix-brix/commit/c5165d111079d736d391959997fce8bf8ae719f6)), closes [#51](https://github.com/NoiXdev/noix-brix/issues/51)
* **colour-picker:** take the consumer's palette and keep its spelling ([b6e35f3](https://github.com/NoiXdev/noix-brix/commit/b6e35f38466e6296d4fae241671d41c8a9043166)), closes [#62](https://github.com/NoiXdev/noix-brix/issues/62)
* **combobox:** accept string ids ([f61ccc8](https://github.com/NoiXdev/noix-brix/commit/f61ccc8890b8b90e9bce107b520e612074c532c3)), closes [#41](https://github.com/NoiXdev/noix-brix/issues/41)
* **combobox:** offer a quick-create row, opt-in ([d3037d4](https://github.com/NoiXdev/noix-brix/commit/d3037d4c52d1223ab4f3883b76479e8b47510e00))
* **comments:** add an attachments slot to a message and a thread ([b83ba50](https://github.com/NoiXdev/noix-brix/commit/b83ba50876dd9b0705f5121423f39aae60dd2d7f)), closes [#16](https://github.com/NoiXdev/noix-brix/issues/16)
* **comments:** draw system events in the thread and attachment boxes under a message ([b356dcf](https://github.com/NoiXdev/noix-brix/commit/b356dcf6b9d730eb2575faf270927d540b43049d)), closes [#16](https://github.com/NoiXdev/noix-brix/issues/16)
* **containers:** let SectionTitle render a heading element ([dfd7368](https://github.com/NoiXdev/noix-brix/commit/dfd7368ef5e5f2b4b4c4b840d8e0b3d1506fa448)), closes [#17](https://github.com/NoiXdev/noix-brix/issues/17)
* **containers:** name a section as a region by its title ([6505604](https://github.com/NoiXdev/noix-brix/commit/6505604610263a56d1ef49e8df8e66050c04961a)), closes [#17](https://github.com/NoiXdev/noix-brix/issues/17)
* **context-menu:** open the row menu at the pointer on any element ([72d04ac](https://github.com/NoiXdev/noix-brix/commit/72d04aca737f392dfbbdf8c0a209f2e1666e23ad)), closes [#54](https://github.com/NoiXdev/noix-brix/issues/54)
* **copy:** add a copy button, a copy field and a code snippet ([894adc3](https://github.com/NoiXdev/noix-brix/commit/894adc3b924f4b173e0698351b4273ddb2b7968f)), closes [#29](https://github.com/NoiXdev/noix-brix/issues/29)
* **core:** add the pointer drag engine ([aba6ad3](https://github.com/NoiXdev/noix-brix/commit/aba6ad3bfb63c618b3a92c86d95d499342705e5c))
* **core:** apply the control size as a third root axis ([0172482](https://github.com/NoiXdev/noix-brix/commit/017248285b44afd1084a3495b34f7f5272a126c0)), closes [#52](https://github.com/NoiXdev/noix-brix/issues/52)
* **core:** read a pointer drag's target as a carry's place ([5557d12](https://github.com/NoiXdev/noix-brix/commit/5557d1210c3cb8a2b840e1971cebdf7b900b7e05))
* **core:** share the row menus' target registry and the menu address rule ([ba00461](https://github.com/NoiXdev/noix-brix/commit/ba00461ce95060782c9dc189fbb8fad5878c39db)), closes [#54](https://github.com/NoiXdev/noix-brix/issues/54)
* **cron-field:** add a cron expression field with a builder, a description and a preview ([567b7e7](https://github.com/NoiXdev/noix-brix/commit/567b7e7a702f1af1eef144f6fd5556f03ca3bfa5))
* **data-table:** add row links, column order and width, a footer and a row menu ([f255c6b](https://github.com/NoiXdev/noix-brix/commit/f255c6b4f831cb020fbdf4513ad91ab8f68f1361)), closes [#40](https://github.com/NoiXdev/noix-brix/issues/40) [#40](https://github.com/NoiXdev/noix-brix/issues/40) [#55](https://github.com/NoiXdev/noix-brix/issues/55) [#54](https://github.com/NoiXdev/noix-brix/issues/54) [#40](https://github.com/NoiXdev/noix-brix/issues/40) [#55](https://github.com/NoiXdev/noix-brix/issues/55) [#54](https://github.com/NoiXdev/noix-brix/issues/54)
* **data-table:** draw rows as a tree with a caret, a depth limit and a flat path ([5dcf6c4](https://github.com/NoiXdev/noix-brix/commit/5dcf6c40271d0ffa41135530975415cac8561b97)), closes [#27](https://github.com/NoiXdev/noix-brix/issues/27)
* **data-table:** hold a row's wash while its menu is open ([1fc9522](https://github.com/NoiXdev/noix-brix/commit/1fc952299147d2bc64c348ef3f579002992b72d1)), closes [#54](https://github.com/NoiXdev/noix-brix/issues/54)
* **data-table:** reach and open an activatable row from the keyboard ([73cf788](https://github.com/NoiXdev/noix-brix/commit/73cf7882f23eeef39e81b0c3755d3853a719060a)), closes [#18](https://github.com/NoiXdev/noix-brix/issues/18)
* **data-table:** reorder the visible columns in the column menu, opt-in ([d46b9c6](https://github.com/NoiXdev/noix-brix/commit/d46b9c6e76c1407b8df5357cdb1e7a06156e5898))
* **data-table:** take the empty row's content from an empty slot ([2c837c0](https://github.com/NoiXdev/noix-brix/commit/2c837c043f1c4b0a3135e37a9764962d7e027c3c))
* **date-picker:** draw the phone calendar on the dialog's shared sheet ([a014c02](https://github.com/NoiXdev/noix-brix/commit/a014c02f1e37a556d65757ffec9d3b7bc5edcbe5)), closes [#56](https://github.com/NoiXdev/noix-brix/issues/56)
* **date-picker:** take the locale, the typed format and the week start ([345111a](https://github.com/NoiXdev/noix-brix/commit/345111a41ef9d8bf884c7a78efdaa991f0cbd3d5)), closes [#42](https://github.com/NoiXdev/noix-brix/issues/42) [#59](https://github.com/NoiXdev/noix-brix/issues/59)
* **date-range-picker:** read the catalogue's words and follow the week start ([70e7224](https://github.com/NoiXdev/noix-brix/commit/70e72246bf65b84fdc5de4443f82cb0ad5858196)), closes [#42](https://github.com/NoiXdev/noix-brix/issues/42)
* **date-time-picker:** add time zones, a wall-time model, limits and a default time ([702d3af](https://github.com/NoiXdev/noix-brix/commit/702d3af0b4d0fc4bf33424c1c2654fa279298a42)), closes [#42](https://github.com/NoiXdev/noix-brix/issues/42) [#59](https://github.com/NoiXdev/noix-brix/issues/59)
* **date-time-picker:** show the zone in the field when it is not the reader's ([3d77a4f](https://github.com/NoiXdev/noix-brix/commit/3d77a4fc9c1ef5bff9a272c8dabfeafef784c9e2)), closes [#42](https://github.com/NoiXdev/noix-brix/issues/42)
* **description-list:** add label and value facts as a description list ([e256cae](https://github.com/NoiXdev/noix-brix/commit/e256cae41e863178771a43e439d84502367e2de5)), closes [#31](https://github.com/NoiXdev/noix-brix/issues/31)
* **detail-layout:** add a sidebar and main column for record pages ([caf0e60](https://github.com/NoiXdev/noix-brix/commit/caf0e60d4c2c3e38bdeaa88b52fd9f227bfd2e22)), closes [#45](https://github.com/NoiXdev/noix-brix/issues/45) [#30](https://github.com/NoiXdev/noix-brix/issues/30)
* **dialog:** add a full-screen phone form, a bottom sheet, initial focus and a wide step ([d5c860c](https://github.com/NoiXdev/noix-brix/commit/d5c860ccc75f666af78722522e558107666d6f5b)), closes [#56](https://github.com/NoiXdev/noix-brix/issues/56)
* **diff-view:** add a unified and split line diff on the code surface ([e02437a](https://github.com/NoiXdev/noix-brix/commit/e02437a7756ab286a19f3a23c90f365d6b87dd7f)), closes [#20](https://github.com/NoiXdev/noix-brix/issues/20)
* **disclosure:** add a collapsible section with the shared caret ([48dc566](https://github.com/NoiXdev/noix-brix/commit/48dc56608634036f7bcac460e8344b95ade6fa69)), closes [#36](https://github.com/NoiXdev/noix-brix/issues/36)
* **dropdown:** add a link kind drawn as a real anchor ([1eb36c7](https://github.com/NoiXdev/noix-brix/commit/1eb36c7de379b69d4073d6deef2c42bf02e50bc4))
* **duration-field:** add a field for hours and minutes ([76a995a](https://github.com/NoiXdev/noix-brix/commit/76a995a484ac24464303ff9fd599f53bab77a7a9)), closes [#11](https://github.com/NoiXdev/noix-brix/issues/11)
* **empty-state:** add the empty and page states with a skeleton ([d763c10](https://github.com/NoiXdev/noix-brix/commit/d763c10c4bb917169ddfee057285a31fddca2a20)), closes [#6](https://github.com/NoiXdev/noix-brix/issues/6)
* **file-preview:** draw three sizes and a file's type when it has no picture ([b2d5bf4](https://github.com/NoiXdev/noix-brix/commit/b2d5bf48df3037402ed5653a5c2bc4c09f6ec46e)), closes [#60](https://github.com/NoiXdev/noix-brix/issues/60)
* **file-preview:** show a just-picked image before the stored one ([92b91d1](https://github.com/NoiXdev/noix-brix/commit/92b91d19415c78c898279d8215f33bc09e9f6f20)), closes [#60](https://github.com/NoiXdev/noix-brix/issues/60)
* **file-upload:** add an uploading state ([6ee796c](https://github.com/NoiXdev/noix-brix/commit/6ee796cce311dbf6321c61cbbcf43e05139be3eb)), closes [#60](https://github.com/NoiXdev/noix-brix/issues/60)
* **file-upload:** show a picked image at once in its stored row ([fa79635](https://github.com/NoiXdev/noix-brix/commit/fa7963595e1b889ec4c4404fe3eedeee99d71a11))
* **file-upload:** show the stored file beside the dropzone and draw uploading at full strength ([d05ab3e](https://github.com/NoiXdev/noix-brix/commit/d05ab3ec7adcb4cb384870e53f751c3f95d2ef0d)), closes [#60](https://github.com/NoiXdev/noix-brix/issues/60)
* **filter-bar:** add the filter bar, active filters and a result count ([d004cea](https://github.com/NoiXdev/noix-brix/commit/d004ceacb486d715ba68f4256008ed25ecc93e06)), closes [#33](https://github.com/NoiXdev/noix-brix/issues/33)
* **form-field:** add optional, draw the marker in the label's ink, fade a disabled label ([288fd5e](https://github.com/NoiXdev/noix-brix/commit/288fd5ee491d80170f92dd4b83f434a993a73d23)), closes [#51](https://github.com/NoiXdev/noix-brix/issues/51)
* **form-field:** add required, invalid, hint, a hidden label and disabled ([6fb7d78](https://github.com/NoiXdev/noix-brix/commit/6fb7d78a0e69b413166455a2f42fc5b68af51df1)), closes [#51](https://github.com/NoiXdev/noix-brix/issues/51) [#34](https://github.com/NoiXdev/noix-brix/issues/34)
* **frames:** add document scroll, a scroll reset, content widths and a page step ([29be6a3](https://github.com/NoiXdev/noix-brix/commit/29be6a35e578d7fa7d5a1b6e118a94e65cda35d8)), closes [#67](https://github.com/NoiXdev/noix-brix/issues/67)
* **icon-picker:** fold umlauts both ways and map group ids ([08d1c27](https://github.com/NoiXdev/noix-brix/commit/08d1c27bcc6c260bb0672c6db5031d5ec9ddc8ad)), closes [#80](https://github.com/NoiXdev/noix-brix/issues/80)
* **icon-picker:** take a surrounding form field's wiring ([e1c8b2c](https://github.com/NoiXdev/noix-brix/commit/e1c8b2c0ff02f2418d297db7535d9c3463d4f278)), closes [#51](https://github.com/NoiXdev/noix-brix/issues/51)
* **icon:** add the glyphs the page and shell parts draw ([5a5cefd](https://github.com/NoiXdev/noix-brix/commit/5a5cefdb6b0595f969d7f887edb8b00b7ae66f8a)), closes [#4](https://github.com/NoiXdev/noix-brix/issues/4) [#30](https://github.com/NoiXdev/noix-brix/issues/30) [#33](https://github.com/NoiXdev/noix-brix/issues/33) [#45](https://github.com/NoiXdev/noix-brix/issues/45) [#48](https://github.com/NoiXdev/noix-brix/issues/48) [#54](https://github.com/NoiXdev/noix-brix/issues/54) [#56](https://github.com/NoiXdev/noix-brix/issues/56) [#66](https://github.com/NoiXdev/noix-brix/issues/66) [#68](https://github.com/NoiXdev/noix-brix/issues/68) [#70](https://github.com/NoiXdev/noix-brix/issues/70) [#71](https://github.com/NoiXdev/noix-brix/issues/71) [#72](https://github.com/NoiXdev/noix-brix/issues/72)
* **image-crop-dialog:** finish with the whole picture when the ratio is free ([1f9d1e4](https://github.com/NoiXdev/noix-brix/commit/1f9d1e4154d699cdd2b4345c5d3f756ab947dc98)), closes [#61](https://github.com/NoiXdev/noix-brix/issues/61)
* **image-crop-dialog:** return a pixel rectangle, hide controls and read w:h ratios ([d8052ff](https://github.com/NoiXdev/noix-brix/commit/d8052ff31339fa65b2a737acab52f720ac9634b9)), closes [#61](https://github.com/NoiXdev/noix-brix/issues/61)
* **image-upload:** make the PDF converter optional ([9e27006](https://github.com/NoiXdev/noix-brix/commit/9e2700646f22f857ef124d09330adbe81f94c49e)), closes [#61](https://github.com/NoiXdev/noix-brix/issues/61)
* **json-viewer:** add a foldable, maskable JSON view on the code surface ([0e0dcf7](https://github.com/NoiXdev/noix-brix/commit/0e0dcf745bb02e4339751e67f83aca60f25e75a0)), closes [#19](https://github.com/NoiXdev/noix-brix/issues/19)
* **json-viewer:** add an optional toolbar with fold all, search and a filter ([8fe3681](https://github.com/NoiXdev/noix-brix/commit/8fe3681e5a775d4be59154f36dbc204dd6574dc8))
* **labels:** install the labels once with createUiLabels ([4f514cd](https://github.com/NoiXdev/noix-brix/commit/4f514cdc96334dc29e2bc70ffe83d404105cebd8)), closes [#79](https://github.com/NoiXdev/noix-brix/issues/79)
* **link:** draw every link through one link door ([537d518](https://github.com/NoiXdev/noix-brix/commit/537d518536954271f63822e6bf3af0542ef70450))
* **log-viewer:** add a following, searchable log on the code surface ([1023dce](https://github.com/NoiXdev/noix-brix/commit/1023dce4009d704e3f14f4a86ef2d88319e422a8)), closes [#23](https://github.com/NoiXdev/noix-brix/issues/23)
* **money-field:** add a field for amounts of money ([270702b](https://github.com/NoiXdev/noix-brix/commit/270702b8076a570dee54ecdb4032d885802cc09c)), closes [#11](https://github.com/NoiXdev/noix-brix/issues/11)
* **morph-select:** accept string entry ids ([3ea52e1](https://github.com/NoiXdev/noix-brix/commit/3ea52e10cd7253926c37ad58fc2f9efc2672a439)), closes [#41](https://github.com/NoiXdev/noix-brix/issues/41)
* **morph-select:** offer a quick-create row for the entry, opt-in ([a0365a3](https://github.com/NoiXdev/noix-brix/commit/a0365a316e7b18d1472ae5a8ece17547fa52df7e))
* **multi-select:** add a search select for several values ([3d9c8f2](https://github.com/NoiXdev/noix-brix/commit/3d9c8f2e97e63f385a15326a3d869ce7d3cfeed0)), closes [#5](https://github.com/NoiXdev/noix-brix/issues/5)
* **nav:** add a pinned footer and close the drawer on navigation ([878f7e2](https://github.com/NoiXdev/noix-brix/commit/878f7e288c151bc025d5291c3844cfef6a51d263)), closes [#66](https://github.com/NoiXdev/noix-brix/issues/66)
* **nav:** add row counts, the waiting signal, a menu button and the complete drawer ([046bd34](https://github.com/NoiXdev/noix-brix/commit/046bd343e53507704c0b9980b149306a8b11cc6f)), closes [#66](https://github.com/NoiXdev/noix-brix/issues/66) [#43](https://github.com/NoiXdev/noix-brix/issues/43)
* **nav:** close the drawer above a breakpoint ([40a26aa](https://github.com/NoiXdev/noix-brix/commit/40a26aa2f1f53e5da766c020470bf3d0cbcb2230)), closes [#66](https://github.com/NoiXdev/noix-brix/issues/66)
* **notification-list:** say how many are unread past the list and fit a phone ([6915782](https://github.com/NoiXdev/noix-brix/commit/69157826f502e17f1a51291611bb93218638a799)), closes [#71](https://github.com/NoiXdev/noix-brix/issues/71)
* **notification-list:** take the unread count from the application ([8747647](https://github.com/NoiXdev/noix-brix/commit/8747647e702f168312574dad80cb696092eee89e)), closes [#71](https://github.com/NoiXdev/noix-brix/issues/71)
* **page-header:** add a page header with a back link, badges, actions and tabs ([a4fd9ba](https://github.com/NoiXdev/noix-brix/commit/a4fd9ba914fac64ad6987e9efeda85cf0615ad5f)), closes [#1042](https://github.com/NoiXdev/noix-brix/issues/1042) [#45](https://github.com/NoiXdev/noix-brix/issues/45)
* **pagination:** add numbered page buttons with ellipses ([722b0de](https://github.com/NoiXdev/noix-brix/commit/722b0deb15a9fce723c50541a9055113159c6a6d)), closes [#40](https://github.com/NoiXdev/noix-brix/issues/40)
* **pagination:** take page sizes and a range label ([1d31007](https://github.com/NoiXdev/noix-brix/commit/1d31007adaad8e7ebb19f88b3d2eb37e9e612b9d)), closes [#40](https://github.com/NoiXdev/noix-brix/issues/40)
* **pin-field:** add autocomplete and a single-input mode ([e71fe47](https://github.com/NoiXdev/noix-brix/commit/e71fe47a44a2797c72d6b6e288d174eee0c3f21f)), closes [#47](https://github.com/NoiXdev/noix-brix/issues/47)
* **pin-field:** ask for the code a second time, opt-in ([8e671bf](https://github.com/NoiXdev/noix-brix/commit/8e671bf466c775dcca7420b8e7969ced1bb3a70e))
* **pin-field:** take a surrounding form field's wiring ([ef12a8a](https://github.com/NoiXdev/noix-brix/commit/ef12a8afd7da68af9950881d1a3cf607486a8299)), closes [#51](https://github.com/NoiXdev/noix-brix/issues/51)
* **playground:** a touch query in both playgrounds ([47dcd88](https://github.com/NoiXdev/noix-brix/commit/47dcd88774b0cff07f7372237eadd9eaf67ed8f5)), closes [#52](https://github.com/NoiXdev/noix-brix/issues/52)
* **playground:** draw a dialog, a menu, a select and a tooltip into a target and in place ([ec7b98e](https://github.com/NoiXdev/noix-brix/commit/ec7b98e13cfc233261b0e9330dbeb7bfcbe3dde9))
* **playground:** list the optional info roles ([927a613](https://github.com/NoiXdev/noix-brix/commit/927a613cd5c916ebde9ce4de785e683005d0d581))
* **playground:** show the link door on the breadcrumbs page ([d046045](https://github.com/NoiXdev/noix-brix/commit/d0460455a5b7029dc65c3af33288f4caf27beea8))
* **playground:** show the portal target on the popover panel page ([c55b56a](https://github.com/NoiXdev/noix-brix/commit/c55b56a9a2b3c81b175efa1f3add8ea9a0b844d6))
* **playground:** try an accent from one colour on the overview page ([a2d5f86](https://github.com/NoiXdev/noix-brix/commit/a2d5f86c33f8de9aba69e8020373d3bd3c3c276c))
* **portal:** draw every overlay where one portal target says, or in place ([12d513d](https://github.com/NoiXdev/noix-brix/commit/12d513df60b8efb27c8c21a3623f8f639777a4fa))
* **prose:** add a container that draws stored text as the editor does ([2c78eeb](https://github.com/NoiXdev/noix-brix/commit/2c78eebed6f01422a7932aaf117a938ec0e0188b)), closes [#48](https://github.com/NoiXdev/noix-brix/issues/48)
* **radio-group:** add a radio group and choice cards ([6d1d916](https://github.com/NoiXdev/noix-brix/commit/6d1d91615e1808cbce01f714545e03fbee288680)), closes [#34](https://github.com/NoiXdev/noix-brix/issues/34)
* **relative-time:** add a relative time that keeps itself current ([f7f909d](https://github.com/NoiXdev/noix-brix/commit/f7f909d6008bcac50155bd336092e803840e4bac)), closes [#37](https://github.com/NoiXdev/noix-brix/issues/37)
* **repeatable-rows:** add rows a field adds and removes ([d7b308b](https://github.com/NoiXdev/noix-brix/commit/d7b308b4b1425c8aa451ca6c42959cd284772bab)), closes [#24](https://github.com/NoiXdev/noix-brix/issues/24)
* **repeatable-rows:** drag a row by its handle ([ec52096](https://github.com/NoiXdev/noix-brix/commit/ec5209664379afc15e8611c7278166fae91ad749))
* **result-window:** add a minimum query, a loading row, leading visuals and a retry ([d1ff8d1](https://github.com/NoiXdev/noix-brix/commit/d1ff8d15dc4492424faa169de83c76b21c63d102)), closes [#4](https://github.com/NoiXdev/noix-brix/issues/4)
* **rich-editor:** add a feature allowlist and consumer actions ([f9119ea](https://github.com/NoiXdev/noix-brix/commit/f9119eacc0f4c83195f5c49a333cbf2449e44ed9)), closes [#15](https://github.com/NoiXdev/noix-brix/issues/15) [#65](https://github.com/NoiXdev/noix-brix/issues/65)
* **rich-editor:** add mentions, a table menu and uploads in the text ([aa36425](https://github.com/NoiXdev/noix-brix/commit/aa3642568122bfff96f558ce99af07d5a51168f6)), closes [#15](https://github.com/NoiXdev/noix-brix/issues/15)
* **row-actions:** add link actions and a menu part for table rows ([95ce809](https://github.com/NoiXdev/noix-brix/commit/95ce8096f12e96bdcb208189918c2192c9ff50a6)), closes [#40](https://github.com/NoiXdev/noix-brix/issues/40) [#54](https://github.com/NoiXdev/noix-brix/issues/54)
* **row-actions:** name the kebab through its own tooltip ([f3e4fa9](https://github.com/NoiXdev/noix-brix/commit/f3e4fa9c576506744097d0fbc83646d64cca895e))
* **row-actions:** switch menus in one right-click and keep the browser's menu on links ([9b8bc9d](https://github.com/NoiXdev/noix-brix/commit/9b8bc9da4ad1c3f93941cfecbdcdc18eb721c1c9)), closes [#54](https://github.com/NoiXdev/noix-brix/issues/54)
* **save-bar:** add a docked save bar with saving, saved and error states ([54f6f1d](https://github.com/NoiXdev/noix-brix/commit/54f6f1d5a793fddd37c0d559eb89eb404e137cdb)), closes [#45](https://github.com/NoiXdev/noix-brix/issues/45)
* **search-field:** add a search field with a clear button and a debounced search ([a419438](https://github.com/NoiXdev/noix-brix/commit/a419438cccde44099471a1807440573633983068)), closes [#33](https://github.com/NoiXdev/noix-brix/issues/33)
* **search-select:** add a leading mark, an unavailable value and capped tree rows ([5c29de8](https://github.com/NoiXdev/noix-brix/commit/5c29de800d8f0e320d2fbd3a609df807bff8382d)), closes [#41](https://github.com/NoiXdev/noix-brix/issues/41) [#27](https://github.com/NoiXdev/noix-brix/issues/27)
* **search-select:** add descriptions, groups, tree options and a kept value ([23a68c7](https://github.com/NoiXdev/noix-brix/commit/23a68c7b32d0e5a0a359c1cb2b1e43af6782df29)), closes [#41](https://github.com/NoiXdev/noix-brix/issues/41) [#27](https://github.com/NoiXdev/noix-brix/issues/27)
* **section-nav:** add an in-page nav that marks the section in view ([b08446c](https://github.com/NoiXdev/noix-brix/commit/b08446ccbaeb4fbe20ec46772e708c911c181aae)), closes [#30](https://github.com/NoiXdev/noix-brix/issues/30)
* **segmented-bar:** add one bar split into ordered parts ([ea0f99b](https://github.com/NoiXdev/noix-brix/commit/ea0f99bec42e3229522b0747b770d080b0ba4a17)), closes [#46](https://github.com/NoiXdev/noix-brix/issues/46)
* **select:** add SelectField, a select from an options array ([3d7b68e](https://github.com/NoiXdev/noix-brix/commit/3d7b68e8314d5d646e0df42e2e46bde2db6b45fb)), closes [#64](https://github.com/NoiXdev/noix-brix/issues/64)
* **session:** make the timings configurable and confirm before logging out ([544d1b4](https://github.com/NoiXdev/noix-brix/commit/544d1b42349701e79164181a439d8cdba8892ad7)), closes [#68](https://github.com/NoiXdev/noix-brix/issues/68)
* **session:** sign in again inside the ended dialog and show the check at zero ([d9955dc](https://github.com/NoiXdev/noix-brix/commit/d9955dc4807d48b0f105ca05617d34dde1de7969)), closes [#68](https://github.com/NoiXdev/noix-brix/issues/68)
* **settings:** add a settings row and a settings card ([76f509a](https://github.com/NoiXdev/noix-brix/commit/76f509a82e40338d171718ebffb9a28d601e0d5b)), closes [#45](https://github.com/NoiXdev/noix-brix/issues/45)
* **sortable-list:** add a list reordered by keyboard and buttons ([adc7e6e](https://github.com/NoiXdev/noix-brix/commit/adc7e6eac6eb12062def18807dc1af8ed1c560ba)), closes [#12](https://github.com/NoiXdev/noix-brix/issues/12)
* **sortable-list:** drag a row by its handle ([328f7f5](https://github.com/NoiXdev/noix-brix/commit/328f7f5fbeb1482eb196eced31d207983be779a5))
* **sparkline:** add a word-sized trend line without axes ([c9678e5](https://github.com/NoiXdev/noix-brix/commit/c9678e5f3457303cea923997fc65813ddea3bf2f)), closes [#22](https://github.com/NoiXdev/noix-brix/issues/22)
* **spinner:** add a spinner and a status line ([0f842d4](https://github.com/NoiXdev/noix-brix/commit/0f842d4cf8df25fd5a654622dfdf3cbb373af06e)), closes [#50](https://github.com/NoiXdev/noix-brix/issues/50)
* **split-button:** add a loading state ([8044dff](https://github.com/NoiXdev/noix-brix/commit/8044dff18563fcd9a49d5139b4b73eeaf6d05846)), closes [#50](https://github.com/NoiXdev/noix-brix/issues/50)
* **stat-tile:** add a stat tile and a summary strip ([6239014](https://github.com/NoiXdev/noix-brix/commit/6239014337aca9733da0b7827841b0b8fe9b389d)), closes [#10](https://github.com/NoiXdev/noix-brix/issues/10)
* **stat-tile:** ink the value in the state's tone and mute a stale one ([0797bca](https://github.com/NoiXdev/noix-brix/commit/0797bca303ce70f16d362aa7e9ebaf3ec8f8a2fe)), closes [#10](https://github.com/NoiXdev/noix-brix/issues/10)
* **stat-tile:** word a missing value and take a node as detail ([67e49ed](https://github.com/NoiXdev/noix-brix/commit/67e49ed7bbfd4ee1f587c56bf0306154af26cc2b)), closes [#10](https://github.com/NoiXdev/noix-brix/issues/10)
* **status-dot:** add a status dot that says its state in words ([3539e41](https://github.com/NoiXdev/noix-brix/commit/3539e4109ab84a7daca0e21b147028553a8e163e)), closes [#73](https://github.com/NoiXdev/noix-brix/issues/73)
* **stepper:** add a stepper for ordered steps and the current one ([7273c62](https://github.com/NoiXdev/noix-brix/commit/7273c629a09845af1ceab21055f95234fdcc31e2)), closes [#26](https://github.com/NoiXdev/noix-brix/issues/26)
* **switch:** add a settings row, a disabled reason and a label-less row to SwitchField ([a34b805](https://github.com/NoiXdev/noix-brix/commit/a34b805154c197acf581ad07d7d1c620b3d05218)), closes [#58](https://github.com/NoiXdev/noix-brix/issues/58)
* **switch:** add SwitchField and an optional model ([c68aa64](https://github.com/NoiXdev/noix-brix/commit/c68aa647e08fe6c764d3494305e3189f8f4e1952)), closes [#58](https://github.com/NoiXdev/noix-brix/issues/58)
* **tabs:** add link tabs, manual activation, the change's source and a count label and cap ([88bf7fa](https://github.com/NoiXdev/noix-brix/commit/88bf7fa6dd6f106da982db6facb0b891c27fb3bd)), closes [#44](https://github.com/NoiXdev/noix-brix/issues/44)
* **tabs:** add toned counts, a wrapping strip and a menu on phones ([a5749b7](https://github.com/NoiXdev/noix-brix/commit/a5749b7293d02d65861a589868d1d1c8f62b3276)), closes [#44](https://github.com/NoiXdev/noix-brix/issues/44)
* **tag-input:** add a field for free-text tags ([db06a52](https://github.com/NoiXdev/noix-brix/commit/db06a52de27349493c55524ac8d417a5b9ae2910)), closes [#25](https://github.com/NoiXdev/noix-brix/issues/25)
* **tag-input:** commit the text or the highlighted suggestion on Tab, opt-in ([e1776b3](https://github.com/NoiXdev/noix-brix/commit/e1776b36415c1582876700b8f4dc8719d5846de8))
* **time-picker:** add Clear and Done to the panel ([67684bc](https://github.com/NoiXdev/noix-brix/commit/67684bc36d1631b02616039a57b02f7c8793724a)), closes [#42](https://github.com/NoiXdev/noix-brix/issues/42)
* **time-picker:** read dotted, comma, bare-hour and short-minute times ([212096d](https://github.com/NoiXdev/noix-brix/commit/212096dc1d3172b93d2b7c9876eda1934bb66f1f)), closes [#42](https://github.com/NoiXdev/noix-brix/issues/42)
* **time-picker:** take a surrounding form field's wiring ([24df5b2](https://github.com/NoiXdev/noix-brix/commit/24df5b276793cd2ca030218f7003ab7798995a00)), closes [#51](https://github.com/NoiXdev/noix-brix/issues/51)
* **time-zone-select:** add a time zone select grouped by region with offsets ([e2bb8f8](https://github.com/NoiXdev/noix-brix/commit/e2bb8f875c14573ad249706ac3a9319580b8d11e)), closes [#42](https://github.com/NoiXdev/noix-brix/issues/42)
* **timeline:** add an activity timeline grouped by day ([790a108](https://github.com/NoiXdev/noix-brix/commit/790a108a7f9d1af004dbc07e174118847c7ae9aa)), closes [#8](https://github.com/NoiXdev/noix-brix/issues/8)
* **timeline:** group entries that belong together and give rows an actions slot ([8b413fb](https://github.com/NoiXdev/noix-brix/commit/8b413fb791d99022bc94515cbfae73937e205ad6))
* **timer-chip:** add a running timer chip with pause and stop ([333fe17](https://github.com/NoiXdev/noix-brix/commit/333fe17e97797a2577a24e353695fc6e2a6f6ea0)), closes [#13](https://github.com/NoiXdev/noix-brix/issues/13)
* **tokens:** alias the info roles with their fallback ([6224f58](https://github.com/NoiXdev/noix-brix/commit/6224f5853061b213aea0ed27d51ecbc0c37e5983))
* **tokens:** apply a derived accent to an element as a stylesheet ([da67981](https://github.com/NoiXdev/noix-brix/commit/da6798145f902e19cd71a75b97894ea90aa79744))
* **tokens:** derive an accent's roles from one colour ([e1cb919](https://github.com/NoiXdev/noix-brix/commit/e1cb9195c8a366e2575eb4db57356ca6ad3d0c12))
* **tokens:** export the wiring apart from Tailwind's entry and the base rules ([4a9ea3a](https://github.com/NoiXdev/noix-brix/commit/4a9ea3af6358c6f12e677cce5fb4f6ef8ba5a9d0))
* **tokens:** give a shadow root the initial values Tailwind registers ([d0fc83e](https://github.com/NoiXdev/noix-brix/commit/d0fc83e3767d4ff81631619590912cb9f564f89e))
* **tokens:** let a theme bind optional info roles with a fallback ([355c240](https://github.com/NoiXdev/noix-brix/commit/355c240e6e23f2b5ae4c06177985f46534b4899d))
* **tokens:** measure the info sites and name them on the info entries ([e582036](https://github.com/NoiXdev/noix-brix/commit/e582036f07fea07fe6f096e9926037bb0e2bb459))
* **tokens:** measure the info tone's pairings and hold it apart from success ([f688305](https://github.com/NoiXdev/noix-brix/commit/f688305eb8463ac235d2131dd03e430c21af2fce))
* **tokens:** measure the inks and marks of the page and shell parts ([ec6aa37](https://github.com/NoiXdev/noix-brix/commit/ec6aa371b67786d6ae40db58bf1dc6b309532f03)), closes [#4](https://github.com/NoiXdev/noix-brix/issues/4) [#30](https://github.com/NoiXdev/noix-brix/issues/30) [#33](https://github.com/NoiXdev/noix-brix/issues/33) [#45](https://github.com/NoiXdev/noix-brix/issues/45) [#48](https://github.com/NoiXdev/noix-brix/issues/48) [#54](https://github.com/NoiXdev/noix-brix/issues/54) [#56](https://github.com/NoiXdev/noix-brix/issues/56) [#66](https://github.com/NoiXdev/noix-brix/issues/66) [#68](https://github.com/NoiXdev/noix-brix/issues/68) [#70](https://github.com/NoiXdev/noix-brix/issues/70) [#71](https://github.com/NoiXdev/noix-brix/issues/71) [#72](https://github.com/NoiXdev/noix-brix/issues/72)
* **tokens:** measure the pairings the stage 2 families draw ([976b24a](https://github.com/NoiXdev/noix-brix/commit/976b24ab9b5f51d13265204890ecfe8f5a1608cb))
* **tokens:** report every contract entry an accent's colour reads ([7ac16f2](https://github.com/NoiXdev/noix-brix/commit/7ac16f29b383c6cdc391e9b19a7abb67b02fe7b1))
* **tokens:** size the controls for touch under a root attribute ([fc01af0](https://github.com/NoiXdev/noix-brix/commit/fc01af091c8de7c0d8bfbe814a619ccb6b502e34)), closes [#52](https://github.com/NoiXdev/noix-brix/issues/52)
* **tokens:** size the newly named parts for touch ([b58052d](https://github.com/NoiXdev/noix-brix/commit/b58052d44bb5eb13c4c827d25ff7f86199c73a8c)), closes [#52](https://github.com/NoiXdev/noix-brix/issues/52)
* **tooltip:** add the tooltip family ([07e356b](https://github.com/NoiXdev/noix-brix/commit/07e356b29a94bb61a0e50b649ec673e605e112e1)), closes [#7](https://github.com/NoiXdev/noix-brix/issues/7)
* **tooltip:** open only when the trigger is cut ([66e67c7](https://github.com/NoiXdev/noix-brix/commit/66e67c77d461ef8947eec973c960528cab7ef86f)), closes [#7](https://github.com/NoiXdev/noix-brix/issues/7)
* **user-menu:** add side and align, link rows and radio rows ([2fc1c29](https://github.com/NoiXdev/noix-brix/commit/2fc1c29e3c2a8e73f1482e1443d21bcda60fd311)), closes [#70](https://github.com/NoiXdev/noix-brix/issues/70)
* **user-menu:** add the wide row trigger and mark links to another site ([50389e6](https://github.com/NoiXdev/noix-brix/commit/50389e6ec6e6ab5935ddb86d0a4a41aafbb4ef3a)), closes [#66](https://github.com/NoiXdev/noix-brix/issues/66)
* **user-menu:** let a link row save a file with download ([f0df653](https://github.com/NoiXdev/noix-brix/commit/f0df653dd09b9ac3f547e9e9bfc6a33f65b95357))
* **vue:** provide the language once for dates, money and time zones ([ee8e408](https://github.com/NoiXdev/noix-brix/commit/ee8e408559a953c396a65c1d7fc003c8007e8746))



# [1.1.0](https://github.com/NoiXdev/noix-brix/compare/v1.0.0...v1.1.0) (2026-12-09)


### Bug Fixes

* **code-editor:** log what a load listener throws and steady the colour cases ([c6bdc57](https://github.com/NoiXdev/noix-brix/commit/c6bdc57e5c5941e4f10390cc10f8b91735df8788))
* **code-editor:** report a failed load of the editor library ([a4a46cc](https://github.com/NoiXdev/noix-brix/commit/a4a46ccbac28df1ee1d5f9080a5f9a52e53a8225))
* **comments:** name the composer's field and hold a send while busy ([3c2d955](https://github.com/NoiXdev/noix-brix/commit/3c2d9550bebf9b9ed8a8e51b555ec4230b219115))
* **playground:** pick a day the range calendar shows ([1980ab6](https://github.com/NoiXdev/noix-brix/commit/1980ab6f43e848494d4d81a0fbd01d143a0d5c19))
* **react:** close the date field once on Escape ([6c37a63](https://github.com/NoiXdev/noix-brix/commit/6c37a6343184164cd8b1a10f7fef72f1efd66c54))
* **react:** drop the range picker's second copy of its pending start ([2a6bea6](https://github.com/NoiXdev/noix-brix/commit/2a6bea62efc8ee7d8869bac2e0404b7bbf5430ec))
* **react:** fall back to German names for an invalid document language ([0172964](https://github.com/NoiXdev/noix-brix/commit/0172964985695c9cfeebfc8ef4027c055dec9845))
* **react:** keep the text when a controlled value is withdrawn ([7076596](https://github.com/NoiXdev/noix-brix/commit/7076596487981935a7cbb7fd94f4fcb774e783a3))
* **rich-editor:** call the link button's hint a description and read the state once ([ccbea69](https://github.com/NoiXdev/noix-brix/commit/ccbea69bfd8fe6d77000315d887495f6abd70086))
* **rich-editor:** disable the link button where a link cannot go ([a2d2e1b](https://github.com/NoiXdev/noix-brix/commit/a2d2e1b12e363168b3daafffae1dc733ff2b83a5))
* **rich-editor:** keep the link dialog open on a refused target ([a0aae07](https://github.com/NoiXdev/noix-brix/commit/a0aae0761ff64c15328b142116434c78550c6bfb))
* **rich-editor:** say why the link button is disabled ([17995f7](https://github.com/NoiXdev/noix-brix/commit/17995f7239c112101feb0b5139c2bb1fc11e97ba))
* **vue:** ask the code editor's load listener only by the keys emit reads ([eeae9f9](https://github.com/NoiXdev/noix-brix/commit/eeae9f9c0e1b290ead6077a457565591e94401a3))
* **vue:** report a failed code editor load to a once listener too ([033a903](https://github.com/NoiXdev/noix-brix/commit/033a903e39a0a1f9c06b9a12f8814acbae60b1da))


### Features

* **react:** add BarChart and StackedBarChart ([3b93fcc](https://github.com/NoiXdev/noix-brix/commit/3b93fcc3c0840a5e89c10a2b309f8011edd2f8a4))
* **react:** add CodeEditor ([a2eaa73](https://github.com/NoiXdev/noix-brix/commit/a2eaa737050eccdac84991b88df6dadf5eb9d35e))
* **react:** add DatePicker ([1add7b6](https://github.com/NoiXdev/noix-brix/commit/1add7b6e4493d63f9a96aea66b4032e3ab6a0430))
* **react:** add DateRangePicker ([039f0a0](https://github.com/NoiXdev/noix-brix/commit/039f0a03b4b9812826613791294fdfff39e7ebf9))
* **react:** add DateTimePicker ([03629b0](https://github.com/NoiXdev/noix-brix/commit/03629b06f0e4c81288305c7a707063c9bc5abdc1))
* **react:** add ImageCropDialog ([21b3fc6](https://github.com/NoiXdev/noix-brix/commit/21b3fc624fcf9df2d036e5a92fbc054b678a8c7b))
* **react:** add ImageUpload ([1764a2d](https://github.com/NoiXdev/noix-brix/commit/1764a2db0a08e4f2d2d360544a50e18a069494ad))
* **react:** add RichEditor ([449be05](https://github.com/NoiXdev/noix-brix/commit/449be058316a80437b8d547dadb68892068a1bb5))
* **react:** add the comments family ([8c77be4](https://github.com/NoiXdev/noix-brix/commit/8c77be472b93e65bade2c2d7d82852b7b8c18488))



# [1.0.0](https://github.com/NoiXdev/noix-brix/compare/v0.2.0...v1.0.0) (2026-12-08)


### Bug Fixes

* **autofill:** lock the entries of a busy dialog ([2ee2590](https://github.com/NoiXdev/noix-brix/commit/2ee2590909ef43fb3be7b9ea7854026199f72494))
* **data-table:** give each expanded panel an id of its own ([b19dd80](https://github.com/NoiXdev/noix-brix/commit/b19dd80a68dd2a7737da982a0eb1484c8091064f))
* **data-table:** keep a row closed when a press ends a text selection ([f19313a](https://github.com/NoiXdev/noix-brix/commit/f19313afd5126684a05c64ac9982fef0e64ecb65))
* **nav:** follow a link pressed in an outer flyout panel ([4a6edf6](https://github.com/NoiXdev/noix-brix/commit/4a6edf63f93d74850d2145e6a0179200ea34d849))
* **playground:** draw both checkbox stand-ins from one component ([3054e7d](https://github.com/NoiXdev/noix-brix/commit/3054e7d3b30e0c4274f63bde418a6891868b9a89))
* **react:** clamp ResultWindow at its ends ([36f40b1](https://github.com/NoiXdev/noix-brix/commit/36f40b1c5bd5e8457b6c76a76bedd0ee0e033cbd))
* **react:** close on an outside click as the vue helper does ([aa394a5](https://github.com/NoiXdev/noix-brix/commit/aa394a5a25d347ae300b4bab4147e896ac8e3550))
* **react:** close SplitButton's menu when it turns disabled ([e6c2bf0](https://github.com/NoiXdev/noix-brix/commit/e6c2bf0b15f794fc054c28183978ca456f0dce8a))
* **react:** compose refs, styles and classes in Slot the way the vue twin does ([46454cf](https://github.com/NoiXdev/noix-brix/commit/46454cf115d6926259549e91ec44023916de8ba9))
* **react:** describe a UserMenu row by its hint ([335deae](https://github.com/NoiXdev/noix-brix/commit/335deaeaaf7a3ac77608b75ff4bf5e46852dc1b6))
* **react:** draw the default for an empty node prop ([f699d16](https://github.com/NoiXdev/noix-brix/commit/f699d1640b48aa8d61153b4df5fd7a29fe45f971))
* **react:** drop a stale MorphSelect answer ([880e362](https://github.com/NoiXdev/noix-brix/commit/880e362d1c480e8e0d20faa4253cc006ac393db1))
* **react:** keep NotificationList ids apart ([2ada9f6](https://github.com/NoiXdev/noix-brix/commit/2ada9f6d3d834c6de9a30d47722fe7c4610a746e))
* **react:** keep Rating's state attributes and run a consumer's handlers first ([a767f9f](https://github.com/NoiXdev/noix-brix/commit/a767f9f6647c164c7284ce2d2e72e127721a471b))
* **react:** keep SearchSelect's state attributes and stop a stale scroll ([c178fd6](https://github.com/NoiXdev/noix-brix/commit/c178fd679dbd716463ac2489e8b9e1e397818d64))
* **react:** let FormField take root attributes ([88ac704](https://github.com/NoiXdev/noix-brix/commit/88ac704500f6ec51a0d1065a5ade68621a7a0f80))
* **react:** let TextLimitCounter take root attributes ([5b35884](https://github.com/NoiXdev/noix-brix/commit/5b3588443d83ffc21e2d1d2b77b8c48109d380cc))
* **react:** report a confirming press once ([02e030e](https://github.com/NoiXdev/noix-brix/commit/02e030eb7e14c4d97bf148a104f63d81bbd2e489))
* **react:** return focus to the menu trigger when its row is gone ([ae714f1](https://github.com/NoiXdev/noix-brix/commit/ae714f1c408fb838f990a2d78d2297c9919cd450))
* **react:** stop events at a shell's portal ([5fe8001](https://github.com/NoiXdev/noix-brix/commit/5fe8001ca72a578842a2d96dacd851596fb66f9f))
* **select:** run a consumer's keydown on the list once per key press ([df4d926](https://github.com/NoiXdev/noix-brix/commit/df4d9260058ac385dc7ea6f077f4016d3cc20787))
* **vue:** clamp ResultWindow at its ends ([e882325](https://github.com/NoiXdev/noix-brix/commit/e8823259f70c6539808a6c77843046a192d24834))
* **vue:** close SplitButton's menu when it turns disabled ([81f4d6e](https://github.com/NoiXdev/noix-brix/commit/81f4d6e6ffbcb257035e05dd42b0250fbcdc0deb))
* **vue:** describe a UserMenu row by its hint ([cf4a8db](https://github.com/NoiXdev/noix-brix/commit/cf4a8dbcc6d2c6448e8f3159018328a3a39a1221))
* **vue:** drop a stale MorphSelect answer and ignore a repeated type ([b365290](https://github.com/NoiXdev/noix-brix/commit/b36529017cbbc8e7eda663f08e9ef10a3a334b7a))
* **vue:** keep NotificationList ids apart ([5541b2a](https://github.com/NoiXdev/noix-brix/commit/5541b2aba5c0c50a84ee8807bf492e54c6af95e9))
* **vue:** name an IconPicker group by its index ([27a8edb](https://github.com/NoiXdev/noix-brix/commit/27a8edbf78f7cb84cb485cc2071faa96935379c5))
* **vue:** report a confirming press once ([0ef1e0b](https://github.com/NoiXdev/noix-brix/commit/0ef1e0b14391978e0409ecfec7c8fae294626dec))
* **vue:** reserve the popover trigger's state attributes ([4cda52d](https://github.com/NoiXdev/noix-brix/commit/4cda52d2d189e8cafc997edb0b78308e93155a21))
* **vue:** return focus to the menu trigger when its row is gone ([da5b30a](https://github.com/NoiXdev/noix-brix/commit/da5b30adb83a1748fcd80a4e718eeeacb1d5beb1))


* fix(popover-panel)!: run a consumer's keydown handler before the panel's own ([d3779c2](https://github.com/NoiXdev/noix-brix/commit/d3779c2a5ffff9a44c29efa16e897b2922f94b63))
* fix(dialog)!: run a consumer's keydown handler before the content's own ([e1ed1c5](https://github.com/NoiXdev/noix-brix/commit/e1ed1c5ca9f9bc302e24769ff88b6f1c5906026a))
* fix(popover-panel)!: run a consumer's click handler before the trigger's own ([644c259](https://github.com/NoiXdev/noix-brix/commit/644c259b911cb265e4c899c80a5ee482c57eda52))
* fix(user-menu)!: run a consumer's handler before the trigger's own ([5002b04](https://github.com/NoiXdev/noix-brix/commit/5002b04ea0e098cbf13fa211f8fbccd0742b7c15))
* fix(dropdown)!: run a consumer's handler before the trigger's own ([798b6ca](https://github.com/NoiXdev/noix-brix/commit/798b6caba196f4c03c1da04372c6b0e9af466616))
* fix(menu)!: run a consumer's handler before a menu row's own ([fdb300f](https://github.com/NoiXdev/noix-brix/commit/fdb300f4a42ec76be7368ce7408219deee102c5c))
* fix(appearance-picker)!: run a consumer's keydown handler before the popover's own ([0875a01](https://github.com/NoiXdev/noix-brix/commit/0875a017415714d30d9979a8fea3c1f7ee4a8793))
* fix(row-actions)!: run a consumer's contextmenu handler before the row's own ([ed76ae8](https://github.com/NoiXdev/noix-brix/commit/ed76ae8c2ae5edb7edec687240233353bb7aa897))
* fix(data-table)!: run a consumer's keydown handler before the table's own ([3db0abf](https://github.com/NoiXdev/noix-brix/commit/3db0abf1a913749ce84d9cc05b2ba133d6f35df5))
* fix(rating)!: run a consumer's keydown handler before the slider's own ([2879282](https://github.com/NoiXdev/noix-brix/commit/2879282fee5f0987d6987e43130a37481a9a6458))
* fix(label)!: run a consumer's mousedown handler before the label's own ([76226fb](https://github.com/NoiXdev/noix-brix/commit/76226fb33c8ce800deaa1305db7d8588e2978c99))
* fix(textarea)!: run a consumer's input handler before the model is written ([3027f09](https://github.com/NoiXdev/noix-brix/commit/3027f098618768ec1a5a0464b85f112d9c5ebe36))
* fix(input)!: run a consumer's input handler before the model is written ([3e3a186](https://github.com/NoiXdev/noix-brix/commit/3e3a186575d618a7358f24c5b1f4de9eca28e531))
* feat(core)!: move the label and toast delivery out of core ([85b84ca](https://github.com/NoiXdev/noix-brix/commit/85b84cae91591b61fe2f654ddb34c264848e50a2))


### Features

* **core:** add task toasts and per-toast durations ([53b9596](https://github.com/NoiXdev/noix-brix/commit/53b959677dbfc13f419d2557a55dc8f3b7e2b6da))
* **core:** give a settled task's success a second line ([e597ef6](https://github.com/NoiXdev/noix-brix/commit/e597ef6f5991c00caea5490d4e547c0d6cc23421))
* **core:** name the data table's selection boxes ([299576a](https://github.com/NoiXdev/noix-brix/commit/299576ac2c988e0cd99a83c5e36027f4982499c3)), closes [#3](https://github.com/NoiXdev/noix-brix/issues/3)
* **deploy:** add the compose stack that serves brix.noix.dev ([6bf6248](https://github.com/NoiXdev/noix-brix/commit/6bf62480844bf843b63eee7472985d1d5fe65ee4))
* export AutoFillDialogHandle from both packages ([78d3fc1](https://github.com/NoiXdev/noix-brix/commit/78d3fc147ccfab1cd665daed15dba58a15c0fd15))
* **playground-react:** link each family page to its docs page ([9d8178d](https://github.com/NoiXdev/noix-brix/commit/9d8178d4835b0bdc3877d2f8d4adb5ebaa8af9a6))
* **playground:** add the react reference shell with its contrast instrument ([e999775](https://github.com/NoiXdev/noix-brix/commit/e999775adeb449c3e6bf7bbffacb9d56dff5be54))
* **playground:** drive open states in the react instrument ([8f20df4](https://github.com/NoiXdev/noix-brix/commit/8f20df44a0f9cc9965cd1d792065bb414a5ec386))
* **playground:** link each family page to its docs page ([7a0b439](https://github.com/NoiXdev/noix-brix/commit/7a0b439a874460a955c553a18beafb90b60058b3))
* **playground:** offer the framework choice on a page of its own ([ab5e0ae](https://github.com/NoiXdev/noix-brix/commit/ab5e0ae681ad1c8e3cd4f1e6b8c7983643fe5aa6))
* **playground:** say which framework a page is drawn with ([18f25c1](https://github.com/NoiXdev/noix-brix/commit/18f25c1b0820097a90908921fc583a5e7e6f856d))
* **playground:** switch between the two playgrounds from the React shell ([0dcc54b](https://github.com/NoiXdev/noix-brix/commit/0dcc54b1f538f3c0614e008bbf581b4e2e609083))
* **playground:** tick rows in the data table demo ([14f1788](https://github.com/NoiXdev/noix-brix/commit/14f1788589bc686ec6125d78c2c093f62d183877)), closes [#3](https://github.com/NoiXdev/noix-brix/issues/3)
* **playground:** work out the other playground's address ([dd691f4](https://github.com/NoiXdev/noix-brix/commit/dd691f4859f88acc152d3c982a5119fdf1dd8769))
* **react:** add AddressField ([92b64a0](https://github.com/NoiXdev/noix-brix/commit/92b64a040374372a857e179a998e11fc8b1721f7))
* **react:** add AppearancePicker ([52881c6](https://github.com/NoiXdev/noix-brix/commit/52881c6a62178ef1a582e67a0af03637b18a72a7))
* **react:** add AutoFillDialog ([b99ba2c](https://github.com/NoiXdev/noix-brix/commit/b99ba2c48fac1765d5d7222d970c695f4e35d489))
* **react:** add Badge ([f3f1272](https://github.com/NoiXdev/noix-brix/commit/f3f1272a2a3239f37522b20daed0233485ae90ba))
* **react:** add BuildStamp ([eae474a](https://github.com/NoiXdev/noix-brix/commit/eae474a5fc1d915c1d42e7c1f75b54b9af7552f3))
* **react:** add Button ([d83895e](https://github.com/NoiXdev/noix-brix/commit/d83895e42e506da743dc2c85b41b28eeab3830ab))
* **react:** add Card ([406fefb](https://github.com/NoiXdev/noix-brix/commit/406fefb42be40a9da87912821e19fa5a5de7d795))
* **react:** add Checkbox ([180345b](https://github.com/NoiXdev/noix-brix/commit/180345b8dfe9b995a707f3a40f45c4ad2bf7089e))
* **react:** add ColourPicker ([128e813](https://github.com/NoiXdev/noix-brix/commit/128e81337128b96201395fc01fe113aa640243e0))
* **react:** add Combobox ([27475ae](https://github.com/NoiXdev/noix-brix/commit/27475aea6a5d1c3246865adc24ad19a75601648e))
* **react:** add ConfirmDialog ([12c17fa](https://github.com/NoiXdev/noix-brix/commit/12c17fa5c026cdaad82721505ac9ed2afe05affa))
* **react:** add Containers ([2d1f27e](https://github.com/NoiXdev/noix-brix/commit/2d1f27e45eff49b7f71a394b176a0816a3119a9c))
* **react:** add DataTable ([3f39749](https://github.com/NoiXdev/noix-brix/commit/3f3974951dd854457e341d5f8f4e8af9be1984a2))
* **react:** add Dialog ([c64422b](https://github.com/NoiXdev/noix-brix/commit/c64422b0b9aa83f4fc638d56879eedd5562eb6e6))
* **react:** add Dropdown ([acdf8eb](https://github.com/NoiXdev/noix-brix/commit/acdf8ebd0474f3a24e71273be2224757f876577c))
* **react:** add FilePreview ([e64ffc5](https://github.com/NoiXdev/noix-brix/commit/e64ffc591a626f1c4b679e2af898dafcb6aee983))
* **react:** add FileUpload ([c0e79d2](https://github.com/NoiXdev/noix-brix/commit/c0e79d29d26e98b99c1f3b91951f50293cc98b85))
* **react:** add FilterCheckMenu ([5f35cab](https://github.com/NoiXdev/noix-brix/commit/5f35cab4e18dd0e0732bd83663db6fb741facb70))
* **react:** add FormField ([3352199](https://github.com/NoiXdev/noix-brix/commit/3352199b89f8f4d0d752afbac0e6b750f24b1442))
* **react:** add Frames ([c3f1e22](https://github.com/NoiXdev/noix-brix/commit/c3f1e229dde51c435d42677ffaa669ddcb0ba182))
* **react:** add IconPicker ([b9c3f95](https://github.com/NoiXdev/noix-brix/commit/b9c3f9524feed005e2704e504f8fbd57df7f2fd7))
* **react:** add Input ([9998add](https://github.com/NoiXdev/noix-brix/commit/9998addbc65b6ea2054e77aa511e396b27810c70))
* **react:** add Keycap ([6294f5d](https://github.com/NoiXdev/noix-brix/commit/6294f5d827c98c23194d403d8f87488001b6befe))
* **react:** add Label ([7f927c8](https://github.com/NoiXdev/noix-brix/commit/7f927c86156f94a1d938f7a56450e7939e1d91b9))
* **react:** add Menu ([33402d4](https://github.com/NoiXdev/noix-brix/commit/33402d421f0d7ed8c96589957efa1c6e96bcd70b))
* **react:** add MorphSelect ([fa78510](https://github.com/NoiXdev/noix-brix/commit/fa78510eb25c603d7971536176be62cef859c564))
* **react:** add Nav ([ebfd56d](https://github.com/NoiXdev/noix-brix/commit/ebfd56dc6ff8cbd8764d3a513db6c68cb3700f6f))
* **react:** add NotificationList ([8c3cff0](https://github.com/NoiXdev/noix-brix/commit/8c3cff08012b0154892a11007cf71dc28910e998))
* **react:** add Pagination ([1987caa](https://github.com/NoiXdev/noix-brix/commit/1987caab496c1e9f06a37103f13c179b4c249ed4))
* **react:** add PinField ([9156aae](https://github.com/NoiXdev/noix-brix/commit/9156aaefe1ebecd80715cd85df67e1505376aa68))
* **react:** add PopoverPanel ([2c637e1](https://github.com/NoiXdev/noix-brix/commit/2c637e1b266191f3412a48fb552b05de85c8ed3a))
* **react:** add Rating ([af447c1](https://github.com/NoiXdev/noix-brix/commit/af447c1c959305e21c72de4c023b5b92093eaee5))
* **react:** add RecordAvatar ([5459673](https://github.com/NoiXdev/noix-brix/commit/5459673c5aa6c8904c50b374ad848bdb5b60d5a4))
* **react:** add ResultWindow ([668faa5](https://github.com/NoiXdev/noix-brix/commit/668faa5c6840e575be0cef36c14a53f85754bc65))
* **react:** add RowActions ([98a6a89](https://github.com/NoiXdev/noix-brix/commit/98a6a899e685d122d0e0d45f25ec8a5087a3365a))
* **react:** add SearchSelect ([786022c](https://github.com/NoiXdev/noix-brix/commit/786022cc064b82259bf4e71ba520b1a67437bc88))
* **react:** add SegmentedChoice ([7511451](https://github.com/NoiXdev/noix-brix/commit/7511451e8dc6ee03567ee818fbd84126300b4f0c))
* **react:** add Select ([46dd63f](https://github.com/NoiXdev/noix-brix/commit/46dd63f3ac643594eab7a04eda0946fae521d08f))
* **react:** add Session ([018a3f2](https://github.com/NoiXdev/noix-brix/commit/018a3f27229abb05d5160b6ee8e1f91197b9353e))
* **react:** add SplitButton ([ea73ed3](https://github.com/NoiXdev/noix-brix/commit/ea73ed33451e876724d66210e8c7565c0cb4c682))
* **react:** add Switch ([3786bad](https://github.com/NoiXdev/noix-brix/commit/3786bad754e609c4903b0636a5d689a20cb85bbb))
* **react:** add Table ([c25008a](https://github.com/NoiXdev/noix-brix/commit/c25008a7a15ce4e1f005e8a0c72d13bff6966bff))
* **react:** add Tabs ([4f47021](https://github.com/NoiXdev/noix-brix/commit/4f470215dc516f4f5c2a35524fe5abda5c46aa8d))
* **react:** add Textarea ([0184275](https://github.com/NoiXdev/noix-brix/commit/01842752e19072e9f4a8d515c968ab240926ae8a))
* **react:** add the internal icon set ([467a7b9](https://github.com/NoiXdev/noix-brix/commit/467a7b930ab4e9019259f6e93c2ba4672b566d18))
* **react:** add TimePicker ([f153203](https://github.com/NoiXdev/noix-brix/commit/f153203b82f2f81288f32936da95b474846186a0))
* **react:** add ToastHost ([3964585](https://github.com/NoiXdev/noix-brix/commit/39645850bd32cca1df56ab5e2902ff4738f6c4f7))
* **react:** add UpdateNotice ([4e04fbd](https://github.com/NoiXdev/noix-brix/commit/4e04fbd2df89193fd6f1fb9e3f105e6e5bbf84ff))
* **react:** add UserMenu ([b6a41bd](https://github.com/NoiXdev/noix-brix/commit/b6a41bd1f3fb5f3605e6cb00ce9295b21c92de2b))
* **react:** draw progress in ToastHost and pause its clocks with the window ([90a5593](https://github.com/NoiXdev/noix-brix/commit/90a559336c6c80b06a9b6b08eea700782203713e))
* **react:** scaffold the package with its label and toast delivery ([3308308](https://github.com/NoiXdev/noix-brix/commit/3308308a83ddfc7276cbf590e6981dcb755bb53f))
* **react:** show progress in a busy ConfirmDialog ([7c66a2c](https://github.com/NoiXdev/noix-brix/commit/7c66a2c58f4d0d5b48f8c8db33685d8f882c6c18))
* **scripts:** add the core package to the functions reference ([48a3258](https://github.com/NoiXdev/noix-brix/commit/48a3258401b54a891e96cd752c923af6853e8c4f))
* **scripts:** carry each family's usage example in the API data ([39daf3f](https://github.com/NoiXdev/noix-brix/commit/39daf3f501859280519a9ab02e7f73fc0bac8c9d))
* **scripts:** describe model events and mark engine events in the API data ([8c29505](https://github.com/NoiXdev/noix-brix/commit/8c2950518f21b898761aa116a3ce0c958b479112))
* **scripts:** fail the API check on a family the docs cannot place ([8b715f0](https://github.com/NoiXdev/noix-brix/commit/8b715f087cae85c7d25b579f24682c13b1df2cde))
* **scripts:** generate the component API data and check it ([c1b1828](https://github.com/NoiXdev/noix-brix/commit/c1b1828e4145558bffa98184efc11c9a9d7c831b))
* **scripts:** generate the reference data for exported functions ([b4d1320](https://github.com/NoiXdev/noix-brix/commit/b4d13202ad034859479fc26eb77dc0e40a12c09b))
* **scripts:** give a model's update event a sentence of its own ([fc6fec1](https://github.com/NoiXdev/noix-brix/commit/fc6fec1ee0db700c84efc2b066481c04e6e48206))
* **scripts:** require a usage example for every family ([1f350a2](https://github.com/NoiXdev/noix-brix/commit/1f350a21c0b053d652b2b477966ffce9ed77b48b))
* **tokens:** export the contract and a theme check a consumer can run ([3c93636](https://github.com/NoiXdev/noix-brix/commit/3c93636da7358d2a5fd072212a1e35eaef2a3b92)), closes [#1](https://github.com/NoiXdev/noix-brix/issues/1)
* **tokens:** measure the toast's progress bar and task badge ([e0e4147](https://github.com/NoiXdev/noix-brix/commit/e0e4147dbdcf0c8914c8119cce9d296f0eb318e5))
* **vue:** add the helper that runs a consumer's handler first ([df9434c](https://github.com/NoiXdev/noix-brix/commit/df9434c595d0c1af7665bae2edda7cb1307761ee))
* **vue:** add the inner component engine parts compose their handlers on ([9dc45fb](https://github.com/NoiXdev/noix-brix/commit/9dc45fbe0cc443ce6216ac0cd4f2de3c4cded74d))
* **vue:** draw progress in ToastHost and pause its clocks with the window ([2f97094](https://github.com/NoiXdev/noix-brix/commit/2f970941f841df5035d4b90759f9939a9ee59f84))
* **vue:** publish the data-table parts ([c1e29a6](https://github.com/NoiXdev/noix-brix/commit/c1e29a668dfebed109214a49a805d35dfbebc8e8)), closes [#2](https://github.com/NoiXdev/noix-brix/issues/2)
* **vue:** select rows in the data table ([c9fe255](https://github.com/NoiXdev/noix-brix/commit/c9fe255116a8f15d5f9ba401497d59ae46c831e3)), closes [#3](https://github.com/NoiXdev/noix-brix/issues/3)
* **vue:** show progress in a busy ConfirmDialog ([63344f4](https://github.com/NoiXdev/noix-brix/commit/63344f41766ebe98888eb9378bcc3cdd796d171e))


### Performance Improvements

* **react:** render RowActions' cursor menu on demand ([7456a6c](https://github.com/NoiXdev/noix-brix/commit/7456a6c419952d2e8921a3dd101611ff21394e57))


### BREAKING CHANGES

* a keydown handler given to PopoverPanel, which lands on the panel, now runs
before the focus scope's Tab loop instead of after it. preventDefault() in it still does not stop
the loop, and still keeps the panel open on Escape.

Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>
* a keydown handler on Dialog, DialogSurface or the four families that draw one now
runs before the focus scope's Tab loop instead of after it; at the panel's last stop the handler
sees the focus still there. preventDefault() in it still does not stop the loop (the engine reads
no veto there), and still keeps the dialog open on Escape, as before.

Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>
* a consumer's click handler on a PopoverPanel trigger, and on the trigger of
ColourPicker, IconPicker, NotificationList and FilterCheckMenu, now runs before the panel is
asked to open; it used to run after. preventDefault() in it still does not keep the panel shut,
where the React trigger's does: the engine reads no veto there.

Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>
* a consumer's click, keydown or pointerdown handler on UserMenu (which lands on
the trigger) now runs before the menu's own; it used to run after. A click handler no longer
sees the menu already asked to open, and preventDefault() in a click handler, or in a keydown
handler for Enter, Space or ArrowDown, now keeps the menu shut where it used to have no effect.

Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>
* a consumer's click, keydown or pointerdown handler on Dropdown (which lands on
the trigger) now runs before the menu's own; it used to run after. A click handler no longer
sees the menu already asked to open, and preventDefault() in a click handler, or in a keydown
handler for Enter, Space or ArrowDown, now keeps the menu shut where it used to have no effect.

Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>
* a consumer's click, keydown, pointerdown or pointerup handler on MenuItem,
MenuCheckboxItem or MenuRadioItem now runs before the row's own; it used to run after. A click
handler no longer sees the row's select already emitted, or a checkbox row's model already
flipped. With as-child, the child's own handlers run before the row's as well. preventDefault()
in such a handler still does not stop the row from being chosen, where the React rows' does.

Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>
* a consumer's keydown handler on AppearancePicker's popover layout now runs
before the picker closes its panel on Escape; it used to run after, so a handler that read
whether the panel was open or where the focus was on Escape now sees the state from before it
closed.

Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>
* a consumer's contextmenu handler on RowActions now runs before the row opens its
menu and calls preventDefault(); it used to run after both, so a handler that read defaultPrevented
on the event now sees false where it saw true.

Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>
* a consumer's keydown handler on DataTable now runs before the table's own Escape
handling; it used to run after it, so a handler that read the table's update:expandedKeys request
or the event's propagation state on Escape now sees the state from before the table acted.

Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>
* a consumer's keydown handler on an editable Rating now runs before the slider
steps its value and calls preventDefault(); it used to run after both, so a handler that read
defaultPrevented or the new model value for an arrow key now sees the state from before the key.

Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>
* a consumer's mousedown handler on Label now runs before the label's own
double-click guard; it used to run after it, so a handler that read defaultPrevented on a
second press of a double click now sees false where it saw true.

Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>
* a consumer's input, change, compositionstart and compositionend handler on
Textarea and LimitedTextarea now runs before the field writes its model; it used to run after. A
handler that read the new model value in it now sees the previous one. Textarea also binds its
attributes itself (inheritAttrs: false); where they land is unchanged.

Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>
* a consumer's input, change, compositionstart and compositionend handler on Input
now runs before the field writes its model; it used to run after. A handler that read the new
model value in it now sees the previous one. The field also binds its attributes itself
(inheritAttrs: false); where they land is unchanged.

Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>
* `provideUiLabels`, `useUiLabels` and `useToasts` are no
longer exported from `@noix-dev/brix-core`. Import them from
`@noix-dev/brix-vue`; the signatures are unchanged.

Co-Authored-By: Claude Fable 5.2 <noreply@anthropic.com>



# [0.2.0](https://github.com/NoiXdev/noix-brix/compare/v0.1.0...v0.2.0) (2026-12-05)


### Bug Fixes

* **ci:** ask who the token is before spending four minutes on gates ([3d14e1c](https://github.com/NoiXdev/noix-brix/commit/3d14e1c855ee399f9e5156dc8f7d1977244c7d01))
* **ci:** keep the generated changelog out of the formatter ([0a3cbd2](https://github.com/NoiXdev/noix-brix/commit/0a3cbd209e0f2b16b78edf34be3b95f8ca2a73a1))


### Features

* **ci:** add the publish repair dispatch the image already had ([fe90968](https://github.com/NoiXdev/noix-brix/commit/fe90968e863527b186b60c8400d6501b1d14afb3))



# [0.1.0](https://github.com/NoiXdev/noix-brix/compare/319bc65744d334c02c28e98ed7939a3baa299dca...v0.1.0) (2026-12-05)


### Features

* **ci:** publish the packages publicly and push the demo image with the release ([319bc65](https://github.com/NoiXdev/noix-brix/commit/319bc65744d334c02c28e98ed7939a3baa299dca))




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




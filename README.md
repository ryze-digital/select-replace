# RYZE Digital Select Replace

![Run tests workflow status](https://github.com/ryze-digital/select-replace/actions/workflows/run-tests.yml/badge.svg)
![Run linter(s) workflow status](https://github.com/ryze-digital/select-replace/actions/workflows/run-lint.yml/badge.svg)

> [!IMPORTANT]
> **Do you really need this library?** If you only want a styled option list for a single select, use a
> [native customizable select](https://developer.mozilla.org/en-US/docs/Learn_web_development/Extensions/Forms/Customizable_select)
> (`appearance: base-select`) instead. The main purpose of this library is to give **multiple selects** the same
> dropdown UX as single selects, because they still cannot be styled natively.

| ✅ Use this library if you need …                               | ❌ Use a native select if you …                                  |
|-----------------------------------------------------------------|------------------------------------------------------------------|
| a `<select multiple>` that opens as a dropdown like a single one | only want to style a single select and its option list           |
| a search field to filter the option list                        | don't need a search field                                        |
| the same look & behaviour for single and multiple selects       | can rely on progressive enhancement in browsers without support |

## Install

```sh
npm i @ryze-digital/select-replace --save
```

## Usage

### Scss

```scss
@use "@ryze-digital/select-replace";
```

Use the provided `configure` mixin to define your select replace defaults.

```scss
@include select-replace.configure(...);
```

<details>
<summary>List of available configuration options</summary>

| Option                         | Type   | Default   | Description                                                            |
|--------------------------------|--------|-----------|------------------------------------------------------------------------|
| fake-select                    | Map    |           | Configuration options especially for the fake select (not option list) |
| fake-select.padding-inline-end | Number | `40px`    | Area where in which the arrow down icon is centered in                 |
| fake-select.icon               | Map    |           | The arrow down icon (aka select box indicator)                         |
| fake-select.icon.color         | Color  | `#cccccc` |                                                                        |
| fake-select.icon.size          | Number | `9px`     |                                                                        |


Check out [the actual configure mixin](src/styles/_config.scss) for better understanding.
</details>

There are seperate mixins for the replaced select and the option list.

```scss
.select-replace {
    @include select-replace.fake-select();
}

.option-list {
    @include select-replace.option-list();
}
```

The original `<select>` field stays in the DOM for form submission and `change` events, but it is removed from the tab
order and the accessibility tree (`tabindex="-1"`, `aria-hidden="true"`). The fake select takes over as focusable
combobox, see [Accessibility](#accessibility). To hide the original field visually, our JavaScript adds a class called
`visually-hidden` to it after it is initialized. We have a mixin in our
[scss-utilities](https://github.com/ryze-digital/scss-utilities) called [visually-hidden](https://github.com/ryze-digital/scss-utilities/blob/main/src/_accessibility.scss#L10)
for that. You could either use it to create a utility class with it, to separately hide only selected `<select>` fields ...

```Scss
.visually-hidden {
    @include scss-utilities.visually-hidden();
}
```

... or you can use it to only hide all `<select>` field directly, if you plan to replace them all.

```Scss
select {
    @include scss-utilities.visually-hidden();
}
```

### JavaScript

```js
import { SelectReplace } from '@ryze-digital/select-replace';
```

```js
new SelectReplace({...}).init();
```

<details>
<summary>List of available constructor parameters</summary>

| Option               | Type        | Default                                                                                                                                                                                                                                                                                                                                                                                                                    | Description                                                                 |
|----------------------|-------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------|
| el                   | HTMLElement | `document.querySelector('select')`                                                                                                                                                                                                                                                                                                                                                                                         | Container to which the library should be bound                              |
| optionList           | object      |                                                                                                                                                                                                                                                                                                                                                                                                                            | Configuration options especially for the option list                        |
| optionList.calcWidth | boolean     | `true`                                                                                                                                                                                                                                                                                                                                                                                                                     | Make option list the same width as select field                             |
| optionList.appendTo  | HTMLElement | `document.body`                                                                                                                                                                                                                                                                                                                                                                                                            | Container in which the option list get appended                             |
| classes              | object      | <pre>{<br>&nbsp;&nbsp;fakeSelect: 'select-replace',<br>&nbsp;&nbsp;placeholder: 'placeholder',<br>&nbsp;&nbsp;optionList: 'option-list',<br>&nbsp;&nbsp;searchInput: 'option-list-search',<br>&nbsp;&nbsp;noResults: 'option-list-empty',<br>&nbsp;&nbsp;hideSelect: 'visually-hidden',<br>&nbsp;&nbsp;focussed: 'has-focus',<br>&nbsp;&nbsp;active: 'active',<br>&nbsp;&nbsp;disabled: 'disabled',<br>&nbsp;&nbsp;optgroup: 'option-list-group'<br>}</pre> | Selectors that are used internally or states that will be added to elements |
| search               | boolean     | `false`                                                                                                                                                                                                                                                                                                                                                                                                                    | Enables a search input above the option list for filtering visible options  |
| openOnFocus          | boolean     | `true`                                                                                                                                                                                                                                                                                                                                                                                                                     | Opens the option list as soon as the fake select receives keyboard focus    |
| labels               | object      | <pre>{<br>&nbsp;&nbsp;selectedOptions: 'selected',<br>&nbsp;&nbsp;searchPlaceholder: 'Search options',<br>&nbsp;&nbsp;searchNoResults: 'No results found'<br>}</pre>                                                                                                                                                                                                                                                       | Texts used inside the component (override to translate or customize)        |

</details>

#### Public methods

The folloing methods can be called on an instance of `SelectReplace`:


<details>
<summary>init()</summary>

Calling the constructor just creates a new instance of `SelectReplace` and does not replace the `<select>` field. You
need to call `init()` to initiate the needed DOM modifications. This method does not have any parameters yet.

</details>

<details>
<summary>update()</summary>

After doing some modifications to the `<select>` field, you have to call `update()` to reflect these changes to the fake
select. This method does not have any parameters yet.

</details>

<details>
<summary>reposition()</summary>

You can manually call `reposition()` to recalculate and update the positions of the fake dropdown list. This method does
not have any parameters yet.

</details>


## Features

### Accessibility

The fake select is implemented as a [select-only combobox](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/examples/combobox-select-only/)
as described in the ARIA Authoring Practices Guide: it carries `role="combobox"`, is labelled by the `<label>` of the
original `<select>` (or its `aria-label` / `aria-labelledby`), announces its state via `aria-expanded` and controls the
option list (`role="listbox"`, `aria-multiselectable` for multiple selects) via `aria-controls`. The option that has the
visual focus is marked with the `active` class and announced via `aria-activedescendant`, so the keyboard focus never
leaves the fake select. The listbox and the options get ids derived from the id of the `<select>`, so make sure the
option list is appended to the same document (or shadow root) as the select via `optionList.appendTo`.

| Key                            | Closed list                                              | Open list                                                                                  |
|--------------------------------|----------------------------------------------------------|--------------------------------------------------------------------------------------------|
| `ArrowDown` / `ArrowUp`        | Opens the list, visual focus on the selected option      | Moves the visual focus                                                                     |
| `Alt+ArrowDown`                | Opens the list without moving the visual focus           |                                                                                            |
| `Alt+ArrowUp`                  |                                                          | Selects the highlighted option and closes the list                                         |
| `Home` / `End`                 | Opens the list, visual focus on the first / last option  | Moves the visual focus to the first / last option                                          |
| `PageUp` / `PageDown`          |                                                          | Moves the visual focus by ten options                                                      |
| `Enter` / `Space`              | Opens the list                                           | Selects the highlighted option and closes the list (multiple: toggles it, list stays open), closes the list if no option is highlighted |
| `Escape`                       |                                                          | Closes the list without changing the selection                                             |
| `Tab`                          |                                                          | Selects the highlighted option (single select only) and closes the list                    |
| Printable characters           | Opens the list and jumps to the first matching option    | Jumps to the next option starting with the typed character(s)                              |

By default, the list also opens as soon as the fake select receives focus (`openOnFocus: true`). When the list opens on
focus or by click, no option is highlighted, so screen readers announce the name and state of the combobox instead of
jumping straight to an option and mouse users see no keyboard highlight.
If no option is highlighted, the first arrow key or `PageUp` / `PageDown` moves the visual focus to the selected option
(or the first one). The fake select gets
the class `has-focus` while it or the search input has focus, so projects can style both states alike. Disabled
options and disabled optgroups are skipped by the keyboard navigation.

### Search

Pass `search: true` to enable a filter input above the option list. The input placeholder
and the "no results" text can be customized via the `labels.searchPlaceholder` and `labels.searchNoResults`
options. Both single select and multiple select fields can be searched.

```js
new SelectReplace({
    el: document.querySelector('select'),
    search: true
}).init();
```

Typing a character while the fake select has focus moves the focus into the search input, as does `Tab` while the
list is open. The search input is an editable combobox for the same listbox. Inside it, `ArrowUp` / `ArrowDown` move
the visual focus, `Enter` selects the highlighted option (single selects close the list and return the focus to the fake
select, multiple selects keep the list open), `Escape` closes the list and returns the focus, and `Tab` / `Shift+Tab`
advance focus to the next / previous form field.

### Optgroups

Native `<optgroup>` is rendered in the fake option list with the group's `label` as a non-interactive
heading. Groups with the `disabled` attribute (and any options inside them) are rendered as disabled and
skipped during keyboard navigation. Disabling individual `<option>` elements works the same way.

## Demos

Checkout this repository and use the [/demos](/demos) folder as document root to see a running demo in the browser.

- [Single select](/demos/single-select.html)
- [Single select with search](/demos/single-select-with-search.html)
- [Multiple select](/demos/multiple-select.html)
- [Multiple select fields](/demos/multiple-select-fields.html)
- [Optgroup select](/demos/optgroup-select.html)
- [Preselected options](/demos/preselected-options.html)
- [Disabled select and options](/demos/disabled-select-and-options.html)
- [Programmatic control](/demos/programmatic-control.html)
- [Form reset](/demos/form-reset.html)
- [Option list appended to custom container](/demos/option-list-appended-to-custom-container.html)
- [Form with select events](/demos/form-with-select-events.html)

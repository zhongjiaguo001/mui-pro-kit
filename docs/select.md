# Select

Enterprise `Select` component built with authentic Material UI styling (`Outlined` / `Filled` / `Standard` / `Borderless` inputs, MUI `Chip` tags, `Paper elevation={8}` + `MenuItem` rows, `Popper`, `Grow`, `ClickAwayListener`, `Tooltip`, `CircularProgress`) and a pure headless `selectCore` engine.

## Import

```tsx
import { Select } from 'mui-pro-kit/select';
// or from the root entry:
import { Select } from 'mui-pro-kit';
```

## Capabilities

- **Modes**: Single select (default), `mode="multiple"`, and `mode="tags"` (with live `tokenSeparators` splitting & free-form entry creation).
- **Data Sources**: Flat or grouped `options` prop, custom `fieldNames` (`{ label, value, options, groupLabel }`), and compound JSX children (`<Select.Option>`, `<Select.OptGroup>`).
- **Search & Sorting**: Inline `showSearch`, `filterOption` (default substring, `false` for remote async search, or custom predicate), `optionFilterProp`, `filterSort`, and automatic label caching across remote option replacements.
- **Multi-select Ergonomics**: `maxCount` (locks unselected options + renders tabular `count/maxCount` counter), `maxTagCount` (numeric or `'responsive'` via `ResizeObserver`), `maxTagPlaceholder`, `maxTagTextLength`, `tagRender`, and `Backspace` removal.
- **Customization & MUI Theme**: Registered as `MuiProSelect` (`useThemeProps` + `overridesResolver` + exported `selectClasses`, typed via `mui-pro-kit/themeAugmentation`), avoiding collisions with MUI's built-in `MuiSelect`. Supports `optionRender`, `labelRender`, `popupRender` / `dropdownRender`, `allowClear` (boolean or `{ clearIcon }`), `prefix`, `suffixIcon`, `removeIcon`, `menuItemSelectedIcon`, `notFoundContent`, plus root `sx`, `className`, `style`, and native `aria-label`/`aria-labelledby`/`aria-describedby`.
- **Material UI Visual System**: `size` (`small: 32px`, `middle: 40px`, `large: 48px`), `variant` (`outlined`, `filled`, `borderless`, `underlined`), `status` (`''`, `error`, `warning`), and `placement` (`bottomLeft`, `bottomRight`, `topLeft`, `topRight`).
- **Performance**: Automatic windowed virtualization when `virtual !== false && flattened.length >= 48` using `listHeight` (default `256`) and `listItemHeight` (default `36`) with zero Emotion runtime style injections on scroll/keyboard navigation.
- **Accessibility & Keyboard**: WAI-ARIA `role="combobox"` / `role="listbox"` / `role="option"`, `aria-activedescendant`, `ArrowDown`, `ArrowUp`, `Home`, `End`, `Enter`, `Escape`, `Backspace`, and `Tab`.

## Basic Example

```tsx
import { Select } from 'mui-pro-kit/select';

<Select
  showSearch
  allowClear
  defaultValue="shanghai"
  options={[
    { value: 'shanghai', label: '上海数据中心' },
    { value: 'beijing', label: '北京主集群' },
    { value: 'hangzhou', label: '杭州灾备区', disabled: true },
  ]}
  sx={{ width: 240 }}
/>
```

## Tags & Token Separators

```tsx
<Select
  mode="tags"
  allowClear
  tokenSeparators={[',', ' ']}
  maxCount={5}
  options={[
    { value: 'React', label: 'React' },
    { value: 'MUI', label: 'Material UI' },
  ]}
  sx={{ width: 360 }}
/>
```

## Headless Core (`selectCore`)

Pure functions exported from `mui-pro-kit/select`:
- `buildFlattenedOptions`
- `normalizeToLabeledValues` / `formatExternalValue`
- `splitInputByTokenSeparators`
- `isOptionDisabledByMaxCount`
- `findNextEnabledRowIndex`
- `sliceVisibleTags` / `truncateTagLabel`
- `computeVirtualRange`
- `mapSelectPlacement`

import type React from 'react';
import type { SxProps, Theme } from '@mui/material/styles';

export type SelectMode = 'multiple' | 'tags';

export type SelectSize = 'small' | 'middle' | 'large';

export type SelectVariant = 'outlined' | 'filled' | 'borderless' | 'underlined';

export type SelectStatus = '' | 'error' | 'warning';

export type SelectPlacement =
  | 'bottomLeft'
  | 'bottomRight'
  | 'topLeft'
  | 'topRight';

export type SelectRawValue = string | number;

export interface SelectLabeledValue {
  value: SelectRawValue;
  label?: React.ReactNode;
  key?: string;
}

export type SelectSingleValue = SelectRawValue | SelectLabeledValue;

export type SelectValue =
  | SelectSingleValue
  | SelectSingleValue[]
  | null
  | undefined;

export interface SelectFieldNames {
  label?: string;
  value?: string;
  options?: string;
  groupLabel?: string;
}

export interface SelectOptionData {
  value?: SelectRawValue;
  label?: React.ReactNode;
  disabled?: boolean;
  title?: string;
  className?: string;
  style?: React.CSSProperties;
  options?: SelectOptionData[];
  [key: string]: unknown;
}

export interface SelectFlattenOption {
  key: string;
  type: 'group' | 'option';
  value?: SelectRawValue;
  label: React.ReactNode;
  title?: string;
  disabled: boolean;
  groupLabel?: React.ReactNode;
  /** Original raw option object passed by the user (or synthesized for JSX/tags). */
  data: SelectOptionData;
  /** Index among selectable `'option'` rows (`-1` for group headers). */
  optionIndex: number;
}

export interface SelectTagRenderProps {
  label: React.ReactNode;
  value: SelectRawValue;
  disabled: boolean;
  closable: boolean;
  onClose: (event?: React.MouseEvent<HTMLElement>) => void;
  isMaxTag?: boolean;
}

export interface SelectLabelRenderProps {
  label: React.ReactNode;
  value: SelectRawValue;
}

export interface SelectAllowClearConfig {
  clearIcon?: React.ReactNode;
}

export interface SelectRef {
  focus: () => void;
  blur: () => void;
  scrollTo: (optionIndex: number) => void;
}

export interface SelectOptionProps {
  value: SelectRawValue;
  label?: React.ReactNode;
  disabled?: boolean;
  title?: string;
  className?: string;
  style?: React.CSSProperties;
  children?: React.ReactNode;
  [key: string]: unknown;
}

export interface SelectOptGroupProps {
  label?: React.ReactNode;
  title?: string;
  key?: React.Key;
  children?: React.ReactNode;
}

export interface SelectProps<
  ValueType = SelectValue,
  OptionType extends SelectOptionData = SelectOptionData,
> {
  /** Controlled selected value. Single value in default mode; array in `multiple` / `tags` mode. */
  value?: ValueType;
  /** Uncontrolled initial selected value. */
  defaultValue?: ValueType;
  /** Declarative options array (flat or grouped via `options` property). */
  options?: OptionType[];
  /** Optional compound JSX children (`<Select.Option>` / `<Select.OptGroup>`). */
  children?: React.ReactNode;
  /** Selection mode: omit for single select, or use `'multiple'` / `'tags'`. */
  mode?: SelectMode;
  /** Placeholder displayed when nothing is selected. */
  placeholder?: React.ReactNode;
  /** Enable clear button on hover/focus when a value is selected. */
  allowClear?: boolean | SelectAllowClearConfig;
  /** Enable inline search filtering. Defaults to `false` in single mode and `true` in `multiple` / `tags`. */
  showSearch?: boolean;
  /** Controlled search input string. */
  searchValue?: string;
  /** Clear search input automatically after selecting an option in `multiple` / `tags` mode. Defaults to `true`. */
  autoClearSearchValue?: boolean;
  /** Option filtering strategy (`true` default substring filter, `false` for server-side search, or custom predicate). */
  filterOption?: boolean | ((inputValue: string, option: OptionType) => boolean);
  /** Field name used by default `filterOption` matching. Defaults to `'label'`. */
  optionFilterProp?: string;
  /** Custom comparator for sorting filtered options. */
  filterSort?: (
    optionA: OptionType,
    optionB: OptionType,
    info: { searchValue: string },
  ) => number;
  /** Field name used to render selected label inside trigger. Defaults to `'label'`. */
  optionLabelProp?: string;
  /** Customize field names for `label`, `value`, `options`, and `groupLabel`. */
  fieldNames?: SelectFieldNames;
  /** Wrap value objects as `{ value, label }` instead of raw primitives. */
  labelInValue?: boolean;
  /** Characters that split typed input into separate tags in `tags` mode (e.g. `[',', ' ']`). */
  tokenSeparators?: string[];
  /** Maximum number of selected items allowed in `multiple` / `tags` mode. */
  maxCount?: number;
  /** Max visible tags before collapsing overflow into a `+N` badge (number or `'responsive'`). */
  maxTagCount?: number | 'responsive';
  /** Custom renderer for collapsed overflow tag summary. */
  maxTagPlaceholder?:
    | React.ReactNode
    | ((omittedValues: SelectLabeledValue[]) => React.ReactNode);
  /** Max character length of tag text before truncating with ellipsis. */
  maxTagTextLength?: number;
  /** Highlight first enabled option automatically when popup opens or query changes. Defaults to `true`. */
  defaultActiveFirstOption?: boolean;
  /** Disable entire selector. */
  disabled?: boolean;
  /** Display loading spinner in suffix slot and loading placeholder when empty. */
  loading?: boolean;
  /** Component height scale aligned to Material UI inputs (`32px` / `40px` / `48px`). Defaults to `'middle'`. */
  size?: SelectSize;
  /** Visual surface variant. Defaults to `'outlined'`. */
  variant?: SelectVariant;
  /** Validation status highlight. */
  status?: SelectStatus;
  /** Prefix element rendered before the selection content. */
  prefix?: React.ReactNode;
  /** Custom trailing icon (replaces default chevron). */
  suffixIcon?: React.ReactNode;
  /** Custom close icon inside multiple/tags chips. */
  removeIcon?: React.ReactNode;
  /** Custom checkmark icon rendered on selected dropdown options. */
  menuItemSelectedIcon?: React.ReactNode;
  /** Custom empty-state content inside dropdown when no options match. */
  notFoundContent?: React.ReactNode;
  /** Controlled popup open state. */
  open?: boolean;
  /** Uncontrolled initial popup open state. */
  defaultOpen?: boolean;
  /** Popup placement relative to trigger. Defaults to `'bottomLeft'`. */
  placement?: SelectPlacement;
  /** Match dropdown width to trigger (`true`), auto-size (`false`), or fixed pixel width (`number`). Defaults to `true`. */
  popupMatchSelectWidth?: boolean | number;
  /** Maximum pixel height of the scrollable option list. Defaults to `256`. */
  listHeight?: number;
  /** Pixel height per option row used for scroll and virtualization. Defaults to `36`. */
  listItemHeight?: number;
  /** Enable virtual scrolling for large option lists. Defaults to `true`. */
  virtual?: boolean;
  /** Custom option row content renderer. */
  optionRender?: (
    option: SelectFlattenOption,
    info: { index: number },
  ) => React.ReactNode;
  /** Custom selected tag renderer in `multiple` / `tags` mode. */
  tagRender?: (props: SelectTagRenderProps) => React.ReactNode;
  /** Custom selected value renderer in single mode. */
  labelRender?: (props: SelectLabelRenderProps) => React.ReactNode;
  /** Wrap or augment dropdown menu (e.g., footer "Add item" action). */
  popupRender?: (menu: React.ReactNode) => React.ReactNode;
  /** Alias for `popupRender` (Ant Design v5 compatible). */
  dropdownRender?: (menu: React.ReactNode) => React.ReactNode;
  /** Fired when selected value changes. */
  onChange?: (
    value: ValueType,
    option?: OptionType | OptionType[],
  ) => void;
  /** Fired when an option is selected. */
  onSelect?: (value: SelectSingleValue, option: OptionType) => void;
  /** Fired when an option is deselected in `multiple` / `tags` mode. */
  onDeselect?: (value: SelectSingleValue, option: OptionType) => void;
  /** Fired when clear button is clicked. */
  onClear?: () => void;
  /** Fired when search text changes. */
  onSearch?: (value: string) => void;
  /** Fired when popup visibility changes. */
  onOpenChange?: (open: boolean) => void;
  /** Alias for `onOpenChange` (Ant Design v5 compatible). */
  onDropdownVisibleChange?: (open: boolean) => void;
  /** Fired when popup option list scrolls. */
  onPopupScroll?: (event: React.UIEvent<HTMLDivElement>) => void;
  onFocus?: (event: React.FocusEvent<HTMLElement>) => void;
  onBlur?: (event: React.FocusEvent<HTMLElement>) => void;
  /** Auto-focus selector on mount. */
  autoFocus?: boolean;
  /** Accessible label for the combobox trigger. */
  ariaLabel?: string;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  'aria-describedby'?: string;
  id?: string;
  className?: string;
  popupClassName?: string;
  style?: React.CSSProperties;
  sx?: SxProps<Theme>;
  'data-testid'?: string;
}

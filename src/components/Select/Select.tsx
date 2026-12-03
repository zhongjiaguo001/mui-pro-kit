import React, {
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import { alpha, styled, useThemeProps, type Theme } from '@mui/material/styles';
import ArrowDropDownIcon from '@mui/icons-material/ArrowDropDown';
import CloseIcon from '@mui/icons-material/Close';
import { selectClasses } from './selectClasses';
import {
  buildFlattenedOptions,
  extractSearchableText,
  findNextEnabledRowIndex,
  formatExternalValue,
  isOptionDisabledByMaxCount,
  normalizeToLabeledValues,
  resolveFieldNames,
  sliceVisibleTags,
  splitInputByTokenSeparators,
  truncateTagLabel,
} from './core/selectCore';
import {
  SelectDropdown,
  type SelectDropdownHandle,
} from './SelectDropdown';
import {
  SelectOptGroup,
  SelectOption,
  extractOptionsFromChildren,
} from './SelectOptions';
import type {
  SelectFlattenOption,
  SelectLabeledValue,
  SelectOptionData,
  SelectProps,
  SelectRawValue,
  SelectRef,
  SelectSize,
  SelectStatus,
  SelectValue,
  SelectVariant,
} from './types';

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

const LOADING_SPINNER_NODE = (
  <CircularProgress size={16} thickness={4} sx={{ color: 'text.secondary' }} />
);
const CLEAR_CLOSE_ICON_NODE = <CloseIcon sx={{ fontSize: 16 }} />;
const CARET_ICON_SX = { fontSize: 22, display: 'block' } as const;
const CARET_ICON_NODE = <ArrowDropDownIcon sx={CARET_ICON_SX} />;

const preventMouseDownDefault = (event: React.MouseEvent) => {
  event.preventDefault();
};

const SELECT_TRANSIENT_PROPS = new Set([
  'selectVariant',
  'selectStatus',
  'selectSize',
  'isFocused',
  'isDisabled',
  'isOpen',
  'isMultiple',
  'atLimit',
  'ownerState',
  'theme',
  'sx',
  'as',
]);

const shouldForwardProp = (prop: PropertyKey) =>
  typeof prop === 'string' && !SELECT_TRANSIENT_PROPS.has(prop);

function resolveSelectMinHeight(size: SelectSize): number {
  if (size === 'small') return 32;
  if (size === 'large') return 48;
  return 40;
}

function resolveSelectFontSize(size: SelectSize): string {
  if (size === 'small') return '0.8125rem';
  if (size === 'large') return '0.9375rem';
  return '0.875rem';
}

function resolveActiveAccentColor(theme: Theme, status: SelectStatus): string {
  if (status === 'error') return theme.palette.error.main;
  if (status === 'warning') return theme.palette.warning.main;
  return theme.palette.primary.main;
}

interface SelectRootOwnerState {
  variant: SelectVariant;
  status: SelectStatus;
  size: SelectSize;
  focused: boolean;
  disabled: boolean;
  open: boolean;
  multiple: boolean;
}

/**
 * Authentic Material UI Input / Select trigger root supporting MUI's
 * Outlined, Filled (top-rounded + animated underline), Standard (underlined),
 * and Borderless surface styles.
 */
const SelectRoot = styled(Box, {
  name: 'MuiProSelect',
  slot: 'Root',
  shouldForwardProp,
  overridesResolver: (props, styles) => {
    const { ownerState } = props as { ownerState?: SelectRootOwnerState };
    return [
      styles.root,
      ownerState?.focused && styles.focused,
      ownerState?.disabled && styles.disabled,
      ownerState?.open && styles.open,
      ownerState?.multiple && styles.multiple,
    ].filter(Boolean);
  },
})<{
  selectVariant: SelectVariant;
  selectStatus: SelectStatus;
  selectSize: SelectSize;
  isFocused: boolean;
  isDisabled: boolean;
  ownerState: SelectRootOwnerState;
}>(({ theme, selectVariant, selectStatus, selectSize, isFocused, isDisabled }) => {
  const isDark = theme.palette.mode === 'dark';
  const minHeight = resolveSelectMinHeight(selectSize);
  const fontSize = resolveSelectFontSize(selectSize);
  const accentColor = resolveActiveAccentColor(theme, selectStatus);
  const hasStatus = selectStatus === 'error' || selectStatus === 'warning';
  const radius = theme.shape.borderRadius;
  const topOnlyRadius =
    typeof radius === 'number' ? `${radius}px ${radius}px 0 0` : `${radius} ${radius} 0 0`;

  const contrastBase = isDark
    ? theme.palette.common.white
    : theme.palette.common.black;
  const outlinedIdleBorder = alpha(contrastBase, 0.23);
  const underlineIdleBorder = alpha(contrastBase, isDark ? 0.7 : 0.42);
  const filledBg = alpha(contrastBase, isDark ? 0.09 : 0.06);
  const filledHoverBg = alpha(contrastBase, isDark ? 0.13 : 0.09);

  const outlinedColor = isDisabled
    ? theme.palette.action.disabled
    : hasStatus || isFocused
      ? accentColor
      : outlinedIdleBorder;

  const underlineColor = isDisabled
    ? theme.palette.action.disabled
    : hasStatus
      ? accentColor
      : underlineIdleBorder;

  const variantStyles =
    selectVariant === 'filled'
      ? {
          backgroundColor: isDisabled
            ? theme.palette.action.disabledBackground
            : filledBg,
          borderRadius: topOnlyRadius,
          border: 'none',
          paddingLeft: theme.spacing(1.5),
          paddingRight: theme.spacing(1),
          '&::before': {
            content: '""',
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            borderBottom: `1px solid ${underlineColor}`,
            pointerEvents: 'none',
            transition: theme.transitions.create('border-bottom-color', {
              duration: theme.transitions.duration.shorter,
            }),
          },
          '&::after': {
            content: '""',
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            borderBottom: `2px solid ${accentColor}`,
            pointerEvents: 'none',
            transform: isFocused ? 'scaleX(1)' : 'scaleX(0)',
            transition: theme.transitions.create('transform', {
              duration: theme.transitions.duration.shorter,
              easing: theme.transitions.easing.easeOut,
            }),
          },
          ...(!isDisabled
            ? {
                '&:hover': {
                  backgroundColor: filledHoverBg,
                  '&::before': {
                    borderBottomColor: hasStatus
                      ? accentColor
                      : theme.palette.text.primary,
                  },
                },
              }
            : {}),
        }
      : selectVariant === 'underlined'
        ? {
            backgroundColor: 'transparent',
            borderRadius: 0,
            border: 'none',
            paddingLeft: 0,
            paddingRight: theme.spacing(0.5),
            '&::before': {
              content: '""',
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: 0,
              borderBottom: `1px solid ${underlineColor}`,
              pointerEvents: 'none',
              transition: theme.transitions.create('border-bottom-color', {
                duration: theme.transitions.duration.shorter,
              }),
            },
            '&::after': {
              content: '""',
              position: 'absolute',
              left: 0,
              right: 0,
              bottom: 0,
              borderBottom: `2px solid ${accentColor}`,
              pointerEvents: 'none',
              transform: isFocused ? 'scaleX(1)' : 'scaleX(0)',
              transition: theme.transitions.create('transform', {
                duration: theme.transitions.duration.shorter,
                easing: theme.transitions.easing.easeOut,
              }),
            },
            ...(!isDisabled
              ? {
                  '&:hover::before': {
                    borderBottom: `2px solid ${
                      hasStatus ? accentColor : theme.palette.text.primary
                    }`,
                  },
                }
              : {}),
          }
        : selectVariant === 'borderless'
          ? {
              backgroundColor: 'transparent',
              borderRadius: radius,
              border: '1px solid transparent',
              paddingLeft: theme.spacing(1.25),
              paddingRight: theme.spacing(0.75),
              ...(!isDisabled
                ? {
                    '&:hover': {
                      backgroundColor: theme.palette.action.hover,
                    },
                  }
                : {}),
              ...(isFocused && !isDisabled
                ? {
                    backgroundColor: alpha(
                      accentColor,
                      isDark ? 0.12 : 0.06,
                    ),
                  }
                : {}),
            }
          : {
              // Authentic MUI OutlinedInput: 1px resting border, 2px crisp border on focus (no outer glow)
              backgroundColor: isDisabled
                ? theme.palette.action.disabledBackground
                : theme.palette.background.paper,
              borderRadius: radius,
              border: `1px solid ${outlinedColor}`,
              boxShadow:
                isFocused && !isDisabled
                  ? `inset 0 0 0 1px ${accentColor}`
                  : 'none',
              paddingLeft: theme.spacing(1.5),
              paddingRight: theme.spacing(1),
              ...(!isDisabled && !isFocused && !hasStatus
                ? {
                    '&:hover': {
                      borderColor: theme.palette.text.primary,
                    },
                  }
                : {}),
            };

  return {
    position: 'relative',
    display: 'inline-flex',
    alignItems: 'center',
    gap: theme.spacing(0.75),
    minHeight: `${minHeight}px`,
    minWidth: 120,
    paddingTop: theme.spacing(0.5),
    paddingBottom: theme.spacing(0.5),
    fontFamily: theme.typography.fontFamily,
    fontSize,
    lineHeight: 1.4375,
    color: isDisabled ? theme.palette.text.disabled : theme.palette.text.primary,
    cursor: isDisabled ? 'default' : 'pointer',
    outline: 'none',
    boxSizing: 'border-box',
    transition: theme.transitions.create(
      ['border-color', 'background-color', 'box-shadow'],
      { duration: theme.transitions.duration.shorter },
    ),
    '& .MuiSelect-clearBtn': {
      opacity: isFocused ? 1 : 0,
      transition: theme.transitions.create('opacity', {
        duration: theme.transitions.duration.shortest,
      }),
    },
    '&:hover .MuiSelect-clearBtn, &:focus-within .MuiSelect-clearBtn': {
      opacity: 1,
    },
    ...variantStyles,
  };
});

const SelectPrefixSlot = styled('span')(({ theme }) => ({
  display: 'inline-flex',
  alignItems: 'center',
  flexShrink: 0,
  color: theme.palette.text.secondary,
  fontSize: '0.875rem',
}));

const SelectSingleWrapper = styled('div')({
  position: 'relative',
  flex: 1,
  minWidth: 0,
  display: 'flex',
  alignItems: 'center',
});

const SelectSingleInput = styled('input')(({ theme }) => ({
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  border: 'none',
  outline: 'none',
  background: 'transparent',
  color: theme.palette.text.primary,
  font: 'inherit',
  padding: 0,
  margin: 0,
  zIndex: 2,
  cursor: 'inherit',
}));

const SelectDisplayValue = styled('span', { shouldForwardProp })<{
  isDisabled: boolean;
}>(({ theme, isDisabled }) => ({
  display: 'block',
  width: '100%',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  color: isDisabled ? theme.palette.text.disabled : theme.palette.text.primary,
  pointerEvents: 'none',
  userSelect: 'none',
  '&[data-placeholder="true"]': {
    color: theme.palette.text.secondary,
    opacity: theme.palette.mode === 'dark' ? 0.55 : 0.62,
  },
  '&[data-searching="true"]': {
    color: theme.palette.text.secondary,
  },
}));

const SelectMultiContainer = styled('div')(({ theme }) => ({
  flex: 1,
  minWidth: 0,
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  gap: theme.spacing(0.5),
}));

const SelectChip = styled(Chip, { shouldForwardProp })<{
  selectSize: SelectSize;
}>(({ theme, selectSize }) => ({
  maxWidth: '100%',
  height: selectSize === 'small' ? 22 : selectSize === 'large' ? 28 : 24,
  fontSize: selectSize === 'small' ? '0.75rem' : '0.8125rem',
  '& .MuiChip-label': {
    paddingLeft: theme.spacing(1),
    paddingRight: theme.spacing(0.75),
  },
  '& .MuiChip-deleteIcon': {
    fontSize: selectSize === 'small' ? 15 : 16,
    marginRight: theme.spacing(0.5),
  },
}));

const SelectOverflowChip = styled(Chip, { shouldForwardProp })<{
  selectSize: SelectSize;
}>(({ theme, selectSize }) => ({
  height: selectSize === 'small' ? 22 : selectSize === 'large' ? 28 : 24,
  fontSize: selectSize === 'small' ? '0.75rem' : '0.8125rem',
  fontVariantNumeric: 'tabular-nums',
  '& .MuiChip-label': {
    paddingLeft: theme.spacing(1),
    paddingRight: theme.spacing(1),
  },
}));

const SelectMultiInputWrap = styled('span')({
  position: 'relative',
  display: 'inline-flex',
  alignItems: 'center',
  maxWidth: '100%',
});

const SelectMultiMirror = styled('span')(({ theme }) => ({
  visibility: 'hidden',
  whiteSpace: 'pre',
  font: 'inherit',
  paddingLeft: theme.spacing(0.25),
  paddingRight: theme.spacing(0.25),
  display: 'inline-flex',
  alignItems: 'center',
}));

const SelectMultiInput = styled('input')(({ theme }) => ({
  position: 'absolute',
  inset: 0,
  width: '100%',
  height: '100%',
  border: 'none',
  outline: 'none',
  background: 'transparent',
  color: theme.palette.text.primary,
  font: 'inherit',
  padding: 0,
  margin: 0,
  '&::placeholder': {
    color: theme.palette.text.secondary,
    opacity: theme.palette.mode === 'dark' ? 0.55 : 0.62,
  },
}));

const SelectMultiPlaceholder = styled('span')(({ theme }) => ({
  color: theme.palette.text.secondary,
  opacity: theme.palette.mode === 'dark' ? 0.55 : 0.62,
  userSelect: 'none',
  pointerEvents: 'none',
}));

const SelectEndAdornment = styled('span')(({ theme }) => ({
  display: 'inline-flex',
  alignItems: 'center',
  gap: theme.spacing(0.25),
  flexShrink: 0,
  marginLeft: theme.spacing(0.25),
}));

const SelectCountBadge = styled('span', { shouldForwardProp })<{
  atLimit: boolean;
}>(({ theme, atLimit }) => ({
  fontSize: '0.75rem',
  fontVariantNumeric: 'tabular-nums',
  color: atLimit ? theme.palette.primary.main : theme.palette.text.secondary,
  fontWeight: atLimit
    ? theme.typography.fontWeightMedium
    : theme.typography.fontWeightRegular,
  marginRight: theme.spacing(0.25),
  userSelect: 'none',
}));

const SelectClearButton = styled(IconButton)(({ theme }) => ({
  padding: theme.spacing(0.375),
  color: theme.palette.action.active,
  '&:hover': {
    color: theme.palette.text.primary,
    backgroundColor: theme.palette.action.hover,
  },
}));

const SelectPopupCaret = styled('span', { shouldForwardProp })<{
  isOpen: boolean;
  isDisabled: boolean;
  selectStatus: SelectStatus;
}>(({ theme, isOpen, isDisabled, selectStatus }) => ({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  color: isDisabled
    ? theme.palette.action.disabled
    : selectStatus === 'error'
      ? theme.palette.error.main
      : selectStatus === 'warning'
        ? theme.palette.warning.main
        : theme.palette.action.active,
  transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
  transition: theme.transitions.create('transform', {
    duration: theme.transitions.duration.shorter,
  }),
}));

function SelectInner<
  ValueType = SelectValue,
  OptionType extends SelectOptionData = SelectOptionData,
>(
  inProps: SelectProps<ValueType, OptionType>,
  ref: React.ForwardedRef<SelectRef>,
) {
  const props = useThemeProps({ props: inProps, name: 'MuiProSelect' });
  const {
    value: controlledValue,
    defaultValue,
    options: propOptions,
    children,
    mode,
    placeholder = '请选择',
    allowClear = false,
    showSearch: showSearchProp,
    searchValue: controlledSearchValue,
    autoClearSearchValue = true,
    filterOption = true,
    optionFilterProp,
    filterSort,
    optionLabelProp,
    fieldNames,
    labelInValue = false,
    tokenSeparators,
    maxCount,
    maxTagCount,
    maxTagPlaceholder,
    maxTagTextLength,
    defaultActiveFirstOption = true,
    disabled = false,
    loading = false,
    size = 'middle',
    variant = 'outlined',
    status = '',
    prefix,
    suffixIcon,
    removeIcon,
    menuItemSelectedIcon,
    notFoundContent,
    open: controlledOpen,
    defaultOpen = false,
    placement = 'bottomLeft',
    popupMatchSelectWidth = true,
    listHeight = 256,
    listItemHeight = 36,
    virtual = true,
    optionRender,
    tagRender,
    labelRender,
    popupRender,
    dropdownRender,
    onChange,
    onSelect,
    onDeselect,
    onClear,
    onSearch,
    onOpenChange,
    onDropdownVisibleChange,
    onPopupScroll,
    onFocus,
    onBlur,
    autoFocus = false,
    ariaLabel,
    'aria-label': ariaLabelProp,
    'aria-labelledby': ariaLabelledBy,
    'aria-describedby': ariaDescribedBy,
    id,
    className,
    popupClassName,
    style,
    sx,
    'data-testid': dataTestId,
  } = props;

  const generatedId = useId();
  const listboxId = `${id ?? generatedId}-listbox`;
  const resolvedAriaLabel = ariaLabelProp ?? ariaLabel;

  const isMultiple = mode === 'multiple' || mode === 'tags';
  const isTags = mode === 'tags';
  const showSearch = showSearchProp ?? isMultiple;

  const anchorRef = useRef<HTMLDivElement | null>(null);
  const popupPaperRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const dropdownRef = useRef<SelectDropdownHandle | null>(null);

  const [anchorEl, setAnchorEl] = useState<HTMLDivElement | null>(null);
  const handleAnchorRef = useCallback((node: HTMLDivElement | null) => {
    anchorRef.current = node;
    setAnchorEl(node);
  }, []);

  const [isFocused, setIsFocused] = useState(false);

  // Controlled / uncontrolled open state
  const isOpenControlled = controlledOpen !== undefined;
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const mergedOpen = disabled
    ? false
    : isOpenControlled
      ? Boolean(controlledOpen)
      : uncontrolledOpen;

  const mergedOpenRef = useRef(mergedOpen);
  const callbacksRef = useRef({
    onChange,
    onSelect,
    onDeselect,
    onClear,
    onSearch,
    onOpenChange,
    onDropdownVisibleChange,
    onFocus,
    onBlur,
  });

  useIsomorphicLayoutEffect(() => {
    mergedOpenRef.current = mergedOpen;
    callbacksRef.current = {
      onChange,
      onSelect,
      onDeselect,
      onClear,
      onSearch,
      onOpenChange,
      onDropdownVisibleChange,
      onFocus,
      onBlur,
    };
  }, [
    mergedOpen,
    onChange,
    onSelect,
    onDeselect,
    onClear,
    onSearch,
    onOpenChange,
    onDropdownVisibleChange,
    onFocus,
    onBlur,
  ]);

  const setOpen = useCallback(
    (nextOpen: boolean) => {
      if (disabled && nextOpen) return;
      if (nextOpen === mergedOpenRef.current) return;
      if (!isOpenControlled) {
        mergedOpenRef.current = nextOpen;
        setUncontrolledOpen(nextOpen);
      }
      callbacksRef.current.onOpenChange?.(nextOpen);
      callbacksRef.current.onDropdownVisibleChange?.(nextOpen);
    },
    [disabled, isOpenControlled],
  );

  // Controlled / uncontrolled value state
  const isValueControlled = controlledValue !== undefined;
  const [uncontrolledSelected, setUncontrolledSelected] = useState<
    SelectLabeledValue[]
  >(() =>
    normalizeToLabeledValues(defaultValue as SelectValue, isMultiple),
  );

  const selectedValues: SelectLabeledValue[] = useMemo(() => {
    if (isValueControlled) {
      return normalizeToLabeledValues(
        controlledValue as SelectValue,
        isMultiple,
      );
    }
    if (!isMultiple && uncontrolledSelected.length > 1) {
      return uncontrolledSelected.slice(0, 1);
    }
    return uncontrolledSelected;
  }, [isValueControlled, controlledValue, isMultiple, uncontrolledSelected]);

  const selectedValueSet = useMemo(
    () => new Set<SelectRawValue>(selectedValues.map((item) => item.value)),
    [selectedValues],
  );

  // Controlled / uncontrolled search string
  const isSearchControlled = controlledSearchValue !== undefined;
  const [uncontrolledSearch, setUncontrolledSearch] = useState('');
  const mergedSearch = isSearchControlled
    ? controlledSearchValue
    : uncontrolledSearch;

  const updateSearch = useCallback(
    (next: string, notify = true) => {
      if (!isSearchControlled) {
        setUncontrolledSearch(next);
      }
      if (notify) {
        callbacksRef.current.onSearch?.(next);
      }
    },
    [isSearchControlled],
  );

  // Merge declarative options or JSX compound children
  const mergedOptions = useMemo<OptionType[]>(() => {
    if (propOptions !== undefined) return propOptions;
    return extractOptionsFromChildren(children) as OptionType[];
  }, [propOptions, children]);

  const resolvedFields = useMemo(
    () => resolveFieldNames(fieldNames),
    [fieldNames],
  );

  const { flattened, optionMap } = useMemo(
    () =>
      buildFlattenedOptions({
        options: mergedOptions,
        fieldNames,
        searchValue: mergedSearch,
        filterOption,
        optionFilterProp,
        filterSort,
        mode,
        selectedValues,
      }),
    [
      mergedOptions,
      fieldNames,
      mergedSearch,
      filterOption,
      optionFilterProp,
      filterSort,
      mode,
      selectedValues,
    ],
  );

  // Responsive tag calculation for `maxTagCount="responsive"`
  const [responsiveTagLimit, setResponsiveTagLimit] = useState<number>(6);
  useEffect(() => {
    if (!isMultiple || maxTagCount !== 'responsive') return;
    const node = anchorRef.current;
    if (!node) return;
    const recompute = () => {
      const available = Math.max(80, node.clientWidth - 110);
      const avgTagWidth = size === 'small' ? 72 : size === 'large' ? 92 : 82;
      setResponsiveTagLimit(Math.max(1, Math.floor(available / avgTagWidth)));
    };
    recompute();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(recompute);
    observer.observe(node);
    return () => observer.disconnect();
  }, [isMultiple, maxTagCount, size]);

  // Helper to resolve display label for a selected value
  const resolveDisplayLabel = useCallback(
    (item: SelectLabeledValue): React.ReactNode => {
      const matched = optionMap.get(item.value);
      if (matched) {
        if (optionLabelProp && matched.data[optionLabelProp] !== undefined) {
          return matched.data[optionLabelProp] as React.ReactNode;
        }
        return matched.label;
      }
      return item.label !== undefined ? item.label : item.value;
    },
    [optionMap, optionLabelProp],
  );

  // Enrich selected items with resolved labels from optionMap
  const enrichedSelected = useMemo<SelectLabeledValue[]>(
    () =>
      selectedValues.map((item) => ({
        ...item,
        label: resolveDisplayLabel(item),
      })),
    [selectedValues, resolveDisplayLabel],
  );

  // Check if a row is currently disabled (including maxCount lock)
  const isRowDisabled = useCallback(
    (row: SelectFlattenOption): boolean => {
      if (row.type !== 'option' || row.disabled) return true;
      if (isMultiple && row.value !== undefined) {
        const isSel = selectedValueSet.has(row.value);
        return isOptionDisabledByMaxCount(
          isSel,
          selectedValueSet.size,
          maxCount,
        );
      }
      return false;
    },
    [isMultiple, selectedValueSet, maxCount],
  );

  const selectedFirstValue = selectedValues[0]?.value;
  const isRowDisabledRef = useRef(isRowDisabled);
  useIsomorphicLayoutEffect(() => {
    isRowDisabledRef.current = isRowDisabled;
  }, [isRowDisabled]);

  // Active keyboard-highlighted row index inside `flattened`
  const [activeRowIndex, setActiveRowIndex] = useState<number>(-1);

  useEffect(() => {
    if (!mergedOpen) {
      setActiveRowIndex(-1);
      return;
    }
    if (!isMultiple && selectedFirstValue !== undefined && !mergedSearch) {
      const selIdx = flattened.findIndex(
        (r) =>
          r.type === 'option' &&
          r.value === selectedFirstValue &&
          !r.disabled,
      );
      if (selIdx >= 0) {
        setActiveRowIndex(selIdx);
        return;
      }
    }
    if (defaultActiveFirstOption) {
      const first = findNextEnabledRowIndex(
        flattened,
        -1,
        'first',
        isRowDisabledRef.current,
      );
      setActiveRowIndex(first);
    } else {
      setActiveRowIndex(-1);
    }
  }, [
    mergedOpen,
    mergedSearch,
    flattened,
    defaultActiveFirstOption,
    isMultiple,
    selectedFirstValue,
  ]);

  const handleDropdownClose = useCallback(() => {
    setOpen(false);
    if (!isMultiple && mergedSearch) {
      updateSearch('', false);
    }
    if (
      typeof document !== 'undefined' &&
      !(
        document.activeElement instanceof Node &&
        anchorRef.current?.contains(document.activeElement)
      )
    ) {
      setIsFocused(false);
    }
  }, [setOpen, isMultiple, mergedSearch, updateSearch]);

  // Capture-phase Escape dismissal: closes Select popup even when focus is inside
  // `popupRender` custom footers, without closing an enclosing MUI Dialog/Drawer.
  const handleDropdownCloseRef = useRef(handleDropdownClose);
  useIsomorphicLayoutEffect(() => {
    handleDropdownCloseRef.current = handleDropdownClose;
  }, [handleDropdownClose]);

  useEffect(() => {
    if (!mergedOpen) return;
    const onGlobalKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        const activeEl = document.activeElement;
        const focusWasInsidePopup =
          activeEl instanceof Node &&
          Boolean(popupPaperRef.current?.contains(activeEl));
        handleDropdownCloseRef.current();
        if (focusWasInsidePopup) {
          if (showSearch && inputRef.current) {
            inputRef.current.focus();
          } else {
            anchorRef.current?.focus();
          }
        }
      }
    };
    window.addEventListener('keydown', onGlobalKeyDown, { capture: true });
    return () =>
      window.removeEventListener('keydown', onGlobalKeyDown, { capture: true });
  }, [mergedOpen, showSearch]);

  // Auto-focus support
  useEffect(() => {
    if (!autoFocus || disabled) return;
    if (showSearch && inputRef.current) {
      inputRef.current.focus();
    } else {
      anchorRef.current?.focus();
    }
  }, [autoFocus, disabled, showSearch]);

  useImperativeHandle(
    ref,
    () => ({
      focus: () => {
        if (showSearch && inputRef.current) {
          inputRef.current.focus();
        } else {
          anchorRef.current?.focus();
        }
      },
      blur: () => {
        inputRef.current?.blur();
        anchorRef.current?.blur();
      },
      scrollTo: (optionIndex: number) => {
        dropdownRef.current?.scrollToOptionIndex(optionIndex);
      },
    }),
    [showSearch],
  );

  // Commit next selection list and fire callbacks
  const commitSelection = useCallback(
    (nextSelected: SelectLabeledValue[]) => {
      if (!isValueControlled) {
        setUncontrolledSelected(nextSelected);
      }
      const externalVal = formatExternalValue(
        nextSelected,
        isMultiple,
        labelInValue,
      ) as ValueType;

      const resolveOptionData = (
        val: SelectRawValue,
        label?: React.ReactNode,
      ): OptionType => {
        const found = optionMap.get(val);
        if (found) return found.data as OptionType;
        return {
          [resolvedFields.value]: val,
          [resolvedFields.label]: label ?? val,
          value: val,
          label: label ?? val,
        } as OptionType;
      };

      if (isMultiple) {
        const optionList = nextSelected.map((item) =>
          resolveOptionData(item.value, item.label),
        );
        callbacksRef.current.onChange?.(externalVal, optionList);
      } else {
        const first = nextSelected[0];
        const opt = first
          ? resolveOptionData(first.value, first.label)
          : undefined;
        callbacksRef.current.onChange?.(externalVal, opt);
      }
    },
    [
      isValueControlled,
      isMultiple,
      labelInValue,
      optionMap,
      resolvedFields,
    ],
  );

  const handleSelectRow = useCallback(
    (row: SelectFlattenOption) => {
      if (row.type !== 'option' || row.value === undefined || row.disabled) {
        return;
      }
      const val = row.value;
      const label = row.label;
      const rawOption = row.data as OptionType;
      const callbackVal = labelInValue
        ? { value: val, label, key: String(val) }
        : val;

      if (!isMultiple) {
        const next: SelectLabeledValue[] = [{ value: val, label }];
        commitSelection(next);
        callbacksRef.current.onSelect?.(callbackVal, rawOption);
        updateSearch('', false);
        setOpen(false);
        return;
      }

      const exists = selectedValueSet.has(val);
      if (exists) {
        const next = enrichedSelected.filter((item) => item.value !== val);
        commitSelection(next);
        callbacksRef.current.onDeselect?.(callbackVal, rawOption);
      } else {
        if (
          isOptionDisabledByMaxCount(false, enrichedSelected.length, maxCount)
        ) {
          return;
        }
        const next = [...enrichedSelected, { value: val, label }];
        commitSelection(next);
        callbacksRef.current.onSelect?.(callbackVal, rawOption);
      }

      if (autoClearSearchValue) {
        updateSearch('', false);
      }
      if (showSearch) {
        inputRef.current?.focus();
      }
    },
    [
      labelInValue,
      isMultiple,
      commitSelection,
      updateSearch,
      setOpen,
      selectedValueSet,
      enrichedSelected,
      maxCount,
      autoClearSearchValue,
      showSearch,
    ],
  );

  const handleRemoveTag = useCallback(
    (val: SelectRawValue, event?: React.MouseEvent<HTMLElement>) => {
      event?.preventDefault();
      event?.stopPropagation();
      if (disabled) return;
      const target = enrichedSelected.find((item) => item.value === val);
      const next = enrichedSelected.filter((item) => item.value !== val);
      commitSelection(next);
      const found = optionMap.get(val);
      const rawOpt = (found?.data ?? {
        [resolvedFields.value]: val,
        [resolvedFields.label]: target?.label ?? val,
        value: val,
        label: target?.label ?? val,
      }) as OptionType;
      const callbackVal = labelInValue
        ? { value: val, label: target?.label ?? val, key: String(val) }
        : val;
      callbacksRef.current.onDeselect?.(callbackVal, rawOpt);
    },
    [
      disabled,
      enrichedSelected,
      commitSelection,
      optionMap,
      resolvedFields,
      labelInValue,
    ],
  );

  const handleClear = useCallback(
    (event: React.MouseEvent) => {
      event.preventDefault();
      event.stopPropagation();
      if (disabled) return;
      commitSelection([]);
      updateSearch('', false);
      callbacksRef.current.onClear?.();
    },
    [disabled, commitSelection, updateSearch],
  );

  // Handle typing in search input (including live tokenSeparators splitting in tags mode)
  const handleInputChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const nextRaw = event.target.value;
      if (!mergedOpenRef.current) {
        setOpen(true);
      }

      if (isTags && tokenSeparators && tokenSeparators.length > 0) {
        const { tokens, remainder } = splitInputByTokenSeparators(
          nextRaw,
          tokenSeparators,
        );
        if (tokens.length > 0) {
          const nextSelected = [...enrichedSelected];
          const existingSet = new Set<SelectRawValue>(
            nextSelected.map((item) => item.value),
          );
          let changed = false;

          for (const token of tokens) {
            if (existingSet.has(token)) continue;
            const found = optionMap.get(token);
            if (found?.disabled) continue;
            if (
              isOptionDisabledByMaxCount(false, nextSelected.length, maxCount)
            ) {
              break;
            }
            const label = found ? found.label : token;
            nextSelected.push({ value: token, label });
            existingSet.add(token);
            changed = true;

            const rawOpt = (found?.data ?? {
              [resolvedFields.value]: token,
              [resolvedFields.label]: label,
              value: token,
              label,
            }) as OptionType;
            callbacksRef.current.onSelect?.(
              labelInValue
                ? { value: token, label, key: String(token) }
                : token,
              rawOpt,
            );
          }

          if (changed) {
            commitSelection(nextSelected);
          }
          updateSearch(remainder, true);
          return;
        }
      }

      updateSearch(nextRaw, true);
    },
    [
      setOpen,
      isTags,
      tokenSeparators,
      enrichedSelected,
      maxCount,
      optionMap,
      resolvedFields,
      labelInValue,
      commitSelection,
      updateSearch,
    ],
  );

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLElement>) => {
      if (disabled) return;

      if (event.key === 'ArrowDown') {
        event.preventDefault();
        if (!mergedOpenRef.current) {
          setOpen(true);
          return;
        }
        const next = findNextEnabledRowIndex(
          flattened,
          activeRowIndex,
          1,
          isRowDisabled,
        );
        setActiveRowIndex(next);
        return;
      }

      if (event.key === 'ArrowUp') {
        event.preventDefault();
        if (!mergedOpenRef.current) {
          setOpen(true);
          return;
        }
        const next = findNextEnabledRowIndex(
          flattened,
          activeRowIndex,
          -1,
          isRowDisabled,
        );
        setActiveRowIndex(next);
        return;
      }

      if (event.key === 'Home' && mergedOpenRef.current) {
        event.preventDefault();
        setActiveRowIndex(
          findNextEnabledRowIndex(flattened, -1, 'first', isRowDisabled),
        );
        return;
      }

      if (event.key === 'End' && mergedOpenRef.current) {
        event.preventDefault();
        setActiveRowIndex(
          findNextEnabledRowIndex(flattened, -1, 'last', isRowDisabled),
        );
        return;
      }

      if (event.key === 'Enter') {
        if (!mergedOpenRef.current) {
          event.preventDefault();
          setOpen(true);
          return;
        }
        if (activeRowIndex >= 0 && flattened[activeRowIndex]) {
          const row = flattened[activeRowIndex];
          if (!isRowDisabled(row)) {
            event.preventDefault();
            handleSelectRow(row);
          }
          return;
        }
        if (isTags && mergedSearch.trim()) {
          const token = mergedSearch.trim();
          const matched = optionMap.get(token);
          if (matched?.disabled) {
            event.preventDefault();
            return;
          }
          event.preventDefault();
          handleSelectRow({
            key: `tag-enter-${token}`,
            type: 'option',
            value: token,
            label: matched ? matched.label : token,
            title: token,
            disabled: false,
            data: matched?.data ?? {
              [resolvedFields.value]: token,
              [resolvedFields.label]: token,
              value: token,
              label: token,
            },
            optionIndex: 0,
          });
        }
        return;
      }

      if (event.key === 'Escape') {
        if (mergedOpenRef.current) {
          event.preventDefault();
          event.stopPropagation();
          handleDropdownClose();
        }
        return;
      }

      if (
        event.key === 'Backspace' &&
        isMultiple &&
        !mergedSearch &&
        enrichedSelected.length > 0
      ) {
        const last = enrichedSelected[enrichedSelected.length - 1];
        if (last) {
          event.preventDefault();
          handleRemoveTag(last.value);
        }
        return;
      }

      if (event.key === ' ' && !showSearch) {
        event.preventDefault();
        setOpen(!mergedOpenRef.current);
      }
    },
    [
      disabled,
      setOpen,
      flattened,
      activeRowIndex,
      isRowDisabled,
      handleSelectRow,
      isTags,
      mergedSearch,
      optionMap,
      resolvedFields,
      handleDropdownClose,
      isMultiple,
      enrichedSelected,
      handleRemoveTag,
      showSearch,
    ],
  );

  const handleTriggerClick = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      if (disabled) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest('[data-select-caret-toggle="true"]')) {
        if (showSearch) {
          inputRef.current?.focus();
        } else {
          anchorRef.current?.focus();
        }
        setOpen(!mergedOpenRef.current);
        return;
      }

      if (showSearch) {
        inputRef.current?.focus();
        if (!mergedOpenRef.current) {
          setOpen(true);
        } else if (event.target !== inputRef.current && !isMultiple) {
          setOpen(false);
        }
        return;
      }
      anchorRef.current?.focus();
      setOpen(!mergedOpenRef.current);
    },
    [disabled, showSearch, isMultiple, setOpen],
  );

  const handleFocusCapture = useCallback(
    (event: React.FocusEvent<HTMLDivElement>) => {
      if (disabled) return;
      if (!isFocused) {
        setIsFocused(true);
        callbacksRef.current.onFocus?.(event);
      }
    },
    [disabled, isFocused],
  );

  const handleBlurCapture = useCallback(
    (event: React.FocusEvent<HTMLDivElement>) => {
      const nextTarget = event.relatedTarget as Node | null;
      if (
        nextTarget &&
        (anchorRef.current?.contains(nextTarget) ||
          popupPaperRef.current?.contains(nextTarget))
      ) {
        return;
      }
      setIsFocused(false);
      if (nextTarget && mergedOpenRef.current) {
        setOpen(false);
      }
      if (!isMultiple && mergedSearch) {
        updateSearch('', false);
      }
      callbacksRef.current.onBlur?.(event);
    },
    [setOpen, isMultiple, mergedSearch, updateSearch],
  );

  const canClear = Boolean(allowClear) && !disabled && enrichedSelected.length > 0;
  const customClearIcon =
    typeof allowClear === 'object' && allowClear !== null
      ? allowClear.clearIcon
      : undefined;

  const minHeight = resolveSelectMinHeight(size);

  const { visible: visibleTags, omitted: omittedTags } = useMemo(
    () =>
      isMultiple
        ? sliceVisibleTags(enrichedSelected, maxTagCount, responsiveTagLimit)
        : { visible: [], omitted: [] },
    [isMultiple, enrichedSelected, maxTagCount, responsiveTagLimit],
  );

  const singleSelected = !isMultiple ? enrichedSelected[0] : undefined;
  const singleRenderedLabel = singleSelected
    ? labelRender
      ? labelRender({
          label: singleSelected.label,
          value: singleSelected.value,
        })
      : singleSelected.label
    : null;

  const effectivePopupRender = popupRender ?? dropdownRender;
  const chipHeight = size === 'small' ? 22 : size === 'large' ? 28 : 24;

  const renderSingleContent = () => {
    const showInput = showSearch && !disabled;
    const hideDisplayLabel = showInput && mergedSearch.length > 0;

    return (
      <SelectSingleWrapper style={{ minHeight: Math.max(22, minHeight - 12) }}>
        {showInput ? (
          <SelectSingleInput
            ref={inputRef}
            type="text"
            value={mergedSearch}
            disabled={disabled}
            autoComplete="off"
            aria-label={resolvedAriaLabel}
            aria-autocomplete="list"
            aria-controls={mergedOpen ? listboxId : undefined}
            aria-activedescendant={
              mergedOpen && activeRowIndex >= 0
                ? `${listboxId}-opt-${activeRowIndex}`
                : undefined
            }
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
          />
        ) : null}

        {!hideDisplayLabel ? (
          <SelectDisplayValue
            isDisabled={disabled}
            data-select-selection="true"
            data-placeholder={!singleSelected ? 'true' : undefined}
            data-searching={
              singleSelected && mergedOpen && showSearch ? 'true' : undefined
            }
          >
            {singleSelected ? singleRenderedLabel : placeholder}
          </SelectDisplayValue>
        ) : null}
      </SelectSingleWrapper>
    );
  };

  const renderMultipleContent = () => {
    const showPlaceholder =
      enrichedSelected.length === 0 && mergedSearch.length === 0;

    return (
      <SelectMultiContainer>
        {visibleTags.map((tag) => {
          const displayLabel = truncateTagLabel(tag.label, maxTagTextLength);
          const closable = !disabled;
          const handleClose = (ev?: React.MouseEvent<HTMLElement>) =>
            handleRemoveTag(tag.value, ev);

          if (tagRender) {
            return (
              <React.Fragment key={String(tag.value)}>
                {tagRender({
                  label: displayLabel,
                  value: tag.value,
                  disabled,
                  closable,
                  onClose: handleClose,
                })}
              </React.Fragment>
            );
          }

          return (
            <SelectChip
              key={String(tag.value)}
              size="small"
              selectSize={size}
              disabled={disabled}
              label={displayLabel}
              data-select-tag={String(tag.value)}
              deleteIcon={
                removeIcon !== undefined
                  ? React.isValidElement(removeIcon)
                    ? removeIcon
                    : <span>{removeIcon}</span>
                  : undefined
              }
              onMouseDown={preventMouseDownDefault}
              onDelete={
                closable
                  ? (ev) =>
                      handleRemoveTag(
                        tag.value,
                        ev as React.MouseEvent<HTMLElement>,
                      )
                  : undefined
              }
            />
          );
        })}

        {omittedTags.length > 0 ? (
          <Tooltip
            arrow
            title={omittedTags
              .map((t) => extractSearchableText(t.label) || String(t.value))
              .join('、')}
          >
            <SelectOverflowChip
              size="small"
              variant="outlined"
              color="primary"
              selectSize={size}
              data-select-max-tag="true"
              label={
                typeof maxTagPlaceholder === 'function'
                  ? maxTagPlaceholder(omittedTags)
                  : maxTagPlaceholder ?? `+${omittedTags.length}`
              }
            />
          </Tooltip>
        ) : null}

        {showSearch ? (
          <SelectMultiInputWrap
            style={{
              flex: showPlaceholder ? '1 1 80px' : '0 1 auto',
              minWidth: showPlaceholder ? 60 : 18,
            }}
          >
            {/* Hidden mirror span sizes the inline search input smoothly */}
            <SelectMultiMirror
              aria-hidden="true"
              style={{ minHeight: chipHeight }}
            >
              {mergedSearch || (showPlaceholder ? '' : ' ')}
            </SelectMultiMirror>
            <SelectMultiInput
              ref={inputRef}
              type="text"
              value={mergedSearch}
              disabled={disabled}
              autoComplete="off"
              placeholder={
                showPlaceholder && typeof placeholder === 'string'
                  ? placeholder
                  : undefined
              }
              aria-label={resolvedAriaLabel}
              aria-autocomplete="list"
              aria-controls={mergedOpen ? listboxId : undefined}
              aria-activedescendant={
                mergedOpen && activeRowIndex >= 0
                  ? `${listboxId}-opt-${activeRowIndex}`
                  : undefined
              }
              onChange={handleInputChange}
              onKeyDown={handleKeyDown}
            />
          </SelectMultiInputWrap>
        ) : showPlaceholder ? (
          <SelectMultiPlaceholder>{placeholder}</SelectMultiPlaceholder>
        ) : null}
      </SelectMultiContainer>
    );
  };

  const rootOwnerState = useMemo<SelectRootOwnerState>(
    () => ({
      variant,
      status,
      size,
      focused: isFocused || mergedOpen,
      disabled,
      open: mergedOpen,
      multiple: isMultiple,
    }),
    [variant, status, size, isFocused, mergedOpen, disabled, isMultiple],
  );

  return (
    <>
      <SelectRoot
        ref={handleAnchorRef}
        id={id}
        role="combobox"
        tabIndex={disabled || showSearch ? -1 : 0}
        aria-expanded={mergedOpen}
        aria-haspopup="listbox"
        aria-controls={mergedOpen ? listboxId : undefined}
        aria-disabled={disabled || undefined}
        aria-label={resolvedAriaLabel}
        aria-labelledby={ariaLabelledBy}
        aria-describedby={ariaDescribedBy}
        aria-activedescendant={
          !showSearch && mergedOpen && activeRowIndex >= 0
            ? `${listboxId}-opt-${activeRowIndex}`
            : undefined
        }
        data-testid={dataTestId}
        data-select-open={mergedOpen ? 'true' : 'false'}
        data-select-mode={mode ?? 'single'}
        data-select-variant={variant}
        className={[
          selectClasses.root,
          mergedOpen ? selectClasses.open : '',
          isMultiple ? selectClasses.multiple : '',
          'MuiInputBase-root',
          variant === 'filled'
            ? 'MuiFilledInput-root'
            : variant === 'underlined'
              ? 'MuiInput-root'
              : variant === 'outlined'
                ? 'MuiOutlinedInput-root'
                : '',
          isFocused || mergedOpen ? 'Mui-focused' : '',
          disabled ? 'Mui-disabled' : '',
          status === 'error' ? 'Mui-error' : '',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
        style={style}
        sx={sx}
        ownerState={rootOwnerState}
        selectVariant={variant}
        selectStatus={status}
        selectSize={size}
        isFocused={isFocused || mergedOpen}
        isDisabled={disabled}
        onClick={handleTriggerClick}
        onKeyDown={!showSearch ? handleKeyDown : undefined}
        onFocusCapture={handleFocusCapture}
        onBlurCapture={handleBlurCapture}
      >
        {prefix !== undefined && prefix !== null ? (
          <SelectPrefixSlot>{prefix}</SelectPrefixSlot>
        ) : null}

        {isMultiple ? renderMultipleContent() : renderSingleContent()}

        <SelectEndAdornment>
          {isMultiple && maxCount !== undefined && Number.isFinite(maxCount) ? (
            <SelectCountBadge
              data-select-count="true"
              atLimit={enrichedSelected.length >= maxCount}
            >
              {enrichedSelected.length}/{maxCount}
            </SelectCountBadge>
          ) : null}

          {loading ? LOADING_SPINNER_NODE : null}

          {canClear ? (
            <SelectClearButton
              size="small"
              tabIndex={-1}
              className="MuiSelect-clearBtn"
              aria-label="清空选择"
              onMouseDown={preventMouseDownDefault}
              onClick={handleClear}
            >
              {customClearIcon !== undefined
                ? customClearIcon
                : CLEAR_CLOSE_ICON_NODE}
            </SelectClearButton>
          ) : null}

          <SelectPopupCaret
            data-select-caret-toggle="true"
            isOpen={mergedOpen}
            isDisabled={disabled}
            selectStatus={status}
            aria-hidden="true"
          >
            {suffixIcon !== undefined ? suffixIcon : CARET_ICON_NODE}
          </SelectPopupCaret>
        </SelectEndAdornment>
      </SelectRoot>

      <SelectDropdown
        ref={dropdownRef}
        open={mergedOpen}
        anchorEl={anchorEl}
        anchorRef={anchorRef}
        popupPaperRef={popupPaperRef}
        listboxId={listboxId}
        placement={placement}
        popupMatchSelectWidth={popupMatchSelectWidth}
        popupClassName={popupClassName}
        flattened={flattened}
        selectedValueSet={selectedValueSet}
        isMultiple={isMultiple}
        maxCount={maxCount}
        activeRowIndex={activeRowIndex}
        listHeight={listHeight}
        listItemHeight={listItemHeight}
        virtual={virtual}
        loading={loading}
        notFoundContent={notFoundContent}
        menuItemSelectedIcon={menuItemSelectedIcon}
        optionRender={optionRender}
        popupRender={effectivePopupRender}
        onSelectRow={handleSelectRow}
        onActiveRowChange={setActiveRowIndex}
        onClose={handleDropdownClose}
        onPopupBlurCapture={handleBlurCapture}
        onPopupScroll={onPopupScroll}
      />
    </>
  );
}

const ForwardedSelect = React.forwardRef(SelectInner) as <
  ValueType = SelectValue,
  OptionType extends SelectOptionData = SelectOptionData,
>(
  props: SelectProps<ValueType, OptionType> & {
    ref?: React.ForwardedRef<SelectRef>;
  },
) => React.ReactElement | null;

export type SelectCompoundComponent = typeof ForwardedSelect & {
  Option: typeof SelectOption;
  OptGroup: typeof SelectOptGroup;
  displayName?: string;
};

export const Select: SelectCompoundComponent = Object.assign(ForwardedSelect, {
  Option: SelectOption,
  OptGroup: SelectOptGroup,
  displayName: 'Select',
});

export default Select;

import React, {
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import Box from '@mui/material/Box';
import CircularProgress from '@mui/material/CircularProgress';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import { alpha, useTheme, type Theme } from '@mui/material/styles';
import CancelIcon from '@mui/icons-material/Cancel';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import KeyboardArrowDownRoundedIcon from '@mui/icons-material/KeyboardArrowDownRounded';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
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

function resolveSelectMinHeight(size: SelectSize): number {
  if (size === 'small') return 30;
  if (size === 'large') return 42;
  return 36;
}

function resolveSelectFontSize(size: SelectSize): number {
  if (size === 'small') return 12.5;
  if (size === 'large') return 14.5;
  return 13.5;
}

function resolveSelectBorderColors(
  theme: Theme,
  status: SelectStatus,
  isFocused: boolean,
  disabled: boolean,
): { base: string; hover: string; ring: string } {
  const ring =
    status === 'error'
      ? theme.palette.error.main
      : status === 'warning'
        ? theme.palette.warning.main
        : theme.palette.primary.main;

  if (disabled) {
    return {
      base: theme.palette.divider,
      hover: theme.palette.divider,
      ring,
    };
  }
  if (status === 'error') {
    return {
      base: theme.palette.error.main,
      hover: theme.palette.error.main,
      ring,
    };
  }
  if (status === 'warning') {
    return {
      base: theme.palette.warning.main,
      hover: theme.palette.warning.main,
      ring,
    };
  }
  if (isFocused) {
    return {
      base: theme.palette.primary.main,
      hover: theme.palette.primary.main,
      ring,
    };
  }
  return {
    base: alpha(theme.palette.text.primary, 0.23),
    hover: alpha(theme.palette.text.primary, 0.56),
    ring,
  };
}

function buildSelectTriggerSx(params: {
  theme: Theme;
  variant: SelectVariant;
  status: SelectStatus;
  isFocused: boolean;
  disabled: boolean;
  canClear: boolean;
  minHeight: number;
  fontSize: number;
}) {
  const {
    theme,
    variant,
    status,
    isFocused,
    disabled,
    canClear,
    minHeight,
    fontSize,
  } = params;
  const isDark = theme.palette.mode === 'dark';
  const radiusPx = `${theme.shape.borderRadius}px`;
  const { base: borderColor, hover: hoverBorderColor, ring: ringColor } =
    resolveSelectBorderColors(theme, status, isFocused, disabled);

  const filledBg = isDark
    ? alpha(theme.palette.common.white, 0.08)
    : alpha(theme.palette.common.black, 0.05);

  const variantSx =
    variant === 'filled'
      ? {
          bgcolor: disabled
            ? theme.palette.action.disabledBackground
            : isFocused
              ? theme.palette.background.paper
              : filledBg,
          border: `1px solid ${isFocused || status ? borderColor : 'transparent'}`,
          borderRadius: radiusPx,
          ...(!disabled && !isFocused && !status
            ? {
                '&:hover': {
                  bgcolor: isDark
                    ? alpha(theme.palette.common.white, 0.12)
                    : alpha(theme.palette.common.black, 0.08),
                },
              }
            : {}),
        }
      : variant === 'borderless'
        ? {
            bgcolor: 'transparent',
            border: '1px solid transparent',
            borderRadius: radiusPx,
          }
        : variant === 'underlined'
          ? {
              bgcolor: 'transparent',
              border: 'none',
              borderBottom: `1px solid ${borderColor}`,
              borderRadius: 0,
              ...(!disabled
                ? { '&:hover': { borderBottomColor: hoverBorderColor } }
                : {}),
            }
          : {
              bgcolor: disabled
                ? theme.palette.action.disabledBackground
                : theme.palette.background.paper,
              border: `1px solid ${borderColor}`,
              borderRadius: radiusPx,
              ...(!disabled
                ? { '&:hover': { borderColor: hoverBorderColor } }
                : {}),
            };

  const clearHoverSx = canClear
    ? {
        '& .mpk-select-clear': { display: 'none' },
        '& .mpk-select-arrow': { display: 'inline-flex' },
        '&:hover .mpk-select-clear, &:focus-within .mpk-select-clear': {
          display: 'inline-flex',
        },
        '&:hover .mpk-select-arrow, &:focus-within .mpk-select-arrow': {
          display: 'none',
        },
      }
    : undefined;

  return {
    position: 'relative' as const,
    display: 'inline-flex',
    alignItems: 'center',
    gap: 0.75,
    minHeight: `${minHeight}px`,
    minWidth: '120px',
    px: 1.25,
    py: 0.35,
    fontSize,
    lineHeight: 1.4,
    color: disabled ? theme.palette.text.disabled : theme.palette.text.primary,
    cursor: disabled ? 'not-allowed' : 'pointer',
    outline: 'none',
    boxSizing: 'border-box' as const,
    transition: theme.transitions.create(
      ['border-color', 'box-shadow', 'background-color'],
      { duration: 150 },
    ),
    boxShadow:
      isFocused && variant !== 'borderless' && variant !== 'underlined'
        ? `0 0 0 2px ${alpha(ringColor, isDark ? 0.28 : 0.16)}`
        : 'none',
    ...variantSx,
    ...clearHoverSx,
  };
}

function SelectInner<
  ValueType = SelectValue,
  OptionType extends SelectOptionData = SelectOptionData,
>(
  props: SelectProps<ValueType, OptionType>,
  ref: React.ForwardedRef<SelectRef>,
) {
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
    listItemHeight = 34,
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
    id,
    className,
    popupClassName,
    style,
    sx,
    'data-testid': dataTestId,
  } = props;

  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const generatedId = useId();
  const listboxId = `${id ?? generatedId}-listbox`;

  const isMultiple = mode === 'multiple' || mode === 'tags';
  const isTags = mode === 'tags';
  const showSearch = showSearchProp ?? isMultiple;

  const anchorRef = useRef<HTMLDivElement | null>(null);
  const popupPaperRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const dropdownRef = useRef<SelectDropdownHandle | null>(null);

  const [anchorEl, setAnchorEl] = useState<HTMLDivElement | null>(null);
  const [isFocused, setIsFocused] = useState(false);

  // Controlled / uncontrolled open state
  const isOpenControlled = controlledOpen !== undefined;
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const mergedOpen = disabled
    ? false
    : isOpenControlled
      ? Boolean(controlledOpen)
      : uncontrolledOpen;

  const setOpen = useCallback(
    (nextOpen: boolean) => {
      if (disabled && nextOpen) return;
      if (!isOpenControlled) {
        setUncontrolledOpen(nextOpen);
      }
      if (nextOpen !== mergedOpen) {
        onOpenChange?.(nextOpen);
        onDropdownVisibleChange?.(nextOpen);
      }
    },
    [disabled, isOpenControlled, mergedOpen, onOpenChange, onDropdownVisibleChange],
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
        onSearch?.(next);
      }
    },
    [isSearchControlled, onSearch],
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
      const avgTagWidth = size === 'small' ? 68 : size === 'large' ? 88 : 78;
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

  // Active keyboard-highlighted row index inside `flattened`
  const [activeRowIndex, setActiveRowIndex] = useState<number>(-1);

  useEffect(() => {
    if (!mergedOpen) {
      setActiveRowIndex(-1);
      return;
    }
    if (!isMultiple && selectedValues.length > 0 && !mergedSearch) {
      const selIdx = flattened.findIndex(
        (r) =>
          r.type === 'option' &&
          r.value === selectedValues[0].value &&
          !r.disabled,
      );
      if (selIdx >= 0) {
        setActiveRowIndex(selIdx);
        return;
      }
    }
    if (defaultActiveFirstOption) {
      const first = findNextEnabledRowIndex(flattened, -1, 'first', isRowDisabled);
      setActiveRowIndex(first);
    } else {
      setActiveRowIndex(-1);
    }
  }, [mergedOpen, mergedSearch, flattened, defaultActiveFirstOption, isMultiple]);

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

  // Commit next selection list and fire Ant Design-compatible callbacks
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

      const resolveOptionData = (val: SelectRawValue, label?: React.ReactNode): OptionType => {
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
        onChange?.(externalVal, optionList);
      } else {
        const first = nextSelected[0];
        const opt = first
          ? resolveOptionData(first.value, first.label)
          : undefined;
        onChange?.(externalVal, opt);
      }
    },
    [
      isValueControlled,
      isMultiple,
      labelInValue,
      optionMap,
      resolvedFields,
      onChange,
    ],
  );

  const handleSelectRow = useCallback(
    (row: SelectFlattenOption) => {
      if (row.type !== 'option' || row.value === undefined) return;
      const val = row.value;
      const label = row.label;
      const rawOption = row.data as OptionType;
      const callbackVal = labelInValue
        ? { value: val, label, key: String(val) }
        : val;

      if (!isMultiple) {
        const next: SelectLabeledValue[] = [{ value: val, label }];
        commitSelection(next);
        onSelect?.(callbackVal, rawOption);
        updateSearch('', false);
        setOpen(false);
        return;
      }

      const exists = selectedValueSet.has(val);
      if (exists) {
        const next = enrichedSelected.filter((item) => item.value !== val);
        commitSelection(next);
        onDeselect?.(callbackVal, rawOption);
      } else {
        if (
          isOptionDisabledByMaxCount(false, enrichedSelected.length, maxCount)
        ) {
          return;
        }
        const next = [...enrichedSelected, { value: val, label }];
        commitSelection(next);
        onSelect?.(callbackVal, rawOption);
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
      onSelect,
      onDeselect,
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
      onDeselect?.(callbackVal, rawOpt);
    },
    [
      disabled,
      enrichedSelected,
      commitSelection,
      optionMap,
      resolvedFields,
      labelInValue,
      onDeselect,
    ],
  );

  const handleClear = useCallback(
    (event: React.MouseEvent) => {
      event.preventDefault();
      event.stopPropagation();
      if (disabled) return;
      commitSelection([]);
      updateSearch('', false);
      onClear?.();
    },
    [disabled, commitSelection, updateSearch, onClear],
  );

  // Handle typing in search input (including live tokenSeparators splitting in tags mode)
  const handleInputChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const nextRaw = event.target.value;
      if (!mergedOpen) {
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
            if (
              isOptionDisabledByMaxCount(false, nextSelected.length, maxCount)
            ) {
              break;
            }
            const found = optionMap.get(token);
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
            onSelect?.(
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
      mergedOpen,
      setOpen,
      isTags,
      tokenSeparators,
      enrichedSelected,
      maxCount,
      optionMap,
      resolvedFields,
      onSelect,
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
        if (!mergedOpen) {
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
        if (!mergedOpen) {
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

      if (event.key === 'Home' && mergedOpen) {
        event.preventDefault();
        setActiveRowIndex(
          findNextEnabledRowIndex(flattened, -1, 'first', isRowDisabled),
        );
        return;
      }

      if (event.key === 'End' && mergedOpen) {
        event.preventDefault();
        setActiveRowIndex(
          findNextEnabledRowIndex(flattened, -1, 'last', isRowDisabled),
        );
        return;
      }

      if (event.key === 'Enter') {
        if (!mergedOpen) {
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
          event.preventDefault();
          handleSelectRow({
            key: `tag-enter-${token}`,
            type: 'option',
            value: token,
            label: token,
            title: token,
            disabled: false,
            data: {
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
        if (mergedOpen) {
          event.preventDefault();
          event.stopPropagation();
          setOpen(false);
          if (!isMultiple && mergedSearch) {
            updateSearch('', false);
          }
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
        setOpen(!mergedOpen);
      }
    },
    [
      disabled,
      mergedOpen,
      setOpen,
      flattened,
      activeRowIndex,
      isRowDisabled,
      handleSelectRow,
      isTags,
      mergedSearch,
      resolvedFields,
      isMultiple,
      updateSearch,
      enrichedSelected,
      handleRemoveTag,
      showSearch,
    ],
  );

  const handleTriggerClick = (event: React.MouseEvent<HTMLDivElement>) => {
    if (disabled) return;
    // Do not toggle closed if clicking directly inside the search input while open
    if (showSearch) {
      inputRef.current?.focus();
      if (!mergedOpen) {
        setOpen(true);
      } else if (event.target !== inputRef.current && !isMultiple) {
        setOpen(false);
      }
      return;
    }
    anchorRef.current?.focus();
    setOpen(!mergedOpen);
  };

  const handleFocusCapture = (event: React.FocusEvent<HTMLDivElement>) => {
    if (disabled) return;
    if (!isFocused) {
      setIsFocused(true);
      onFocus?.(event);
    }
  };

  const handleBlurCapture = (event: React.FocusEvent<HTMLDivElement>) => {
    const nextTarget = event.relatedTarget as Node | null;
    if (
      nextTarget &&
      (anchorRef.current?.contains(nextTarget) ||
        popupPaperRef.current?.contains(nextTarget))
    ) {
      return;
    }
    setIsFocused(false);
    if (!isMultiple && mergedSearch) {
      updateSearch('', false);
    }
    onBlur?.(event);
  };

  const handleDropdownClose = useCallback(() => {
    setOpen(false);
    if (!isMultiple && mergedSearch) {
      updateSearch('', false);
    }
  }, [setOpen, isMultiple, mergedSearch, updateSearch]);

  const canClear = Boolean(allowClear) && !disabled && enrichedSelected.length > 0;
  const customClearIcon =
    typeof allowClear === 'object' && allowClear !== null
      ? allowClear.clearIcon
      : undefined;

  const minHeight = resolveSelectMinHeight(size);
  const fontSize = resolveSelectFontSize(size);
  const triggerSx = buildSelectTriggerSx({
    theme,
    variant,
    status,
    isFocused: isFocused || mergedOpen,
    disabled,
    canClear,
    minHeight,
    fontSize,
  });

  const { visible: visibleTags, omitted: omittedTags } = useMemo(
    () =>
      isMultiple
        ? sliceVisibleTags(enrichedSelected, maxTagCount, responsiveTagLimit)
        : { visible: [], omitted: [] },
    [isMultiple, enrichedSelected, maxTagCount, responsiveTagLimit],
  );

  const suffixColor =
    status === 'error'
      ? theme.palette.error.main
      : status === 'warning'
        ? theme.palette.warning.main
        : theme.palette.text.secondary;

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
  const tagHeight = size === 'small' ? 20 : size === 'large' ? 26 : 22;

  const renderSingleContent = () => {
    const showInput = showSearch && !disabled;
    const hideDisplayLabel = showInput && mergedSearch.length > 0;

    return (
      <Box
        sx={{
          position: 'relative',
          flex: 1,
          minWidth: 0,
          display: 'flex',
          alignItems: 'center',
          minHeight: `${Math.max(20, minHeight - 10)}px`,
        }}
      >
        {showInput ? (
          <Box
            component="input"
            ref={inputRef}
            type="text"
            value={mergedSearch}
            disabled={disabled}
            autoComplete="off"
            aria-label={ariaLabel}
            aria-autocomplete="list"
            aria-controls={mergedOpen ? listboxId : undefined}
            aria-activedescendant={
              mergedOpen && activeRowIndex >= 0
                ? `${listboxId}-opt-${activeRowIndex}`
                : undefined
            }
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            sx={{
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
            }}
          />
        ) : null}

        {!hideDisplayLabel ? (
          <Box
            component="span"
            data-select-selection="true"
            sx={{
              display: 'block',
              width: '100%',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              color: singleSelected
                ? mergedOpen && showSearch
                  ? theme.palette.text.secondary
                  : disabled
                    ? theme.palette.text.disabled
                    : theme.palette.text.primary
                : theme.palette.text.disabled,
              pointerEvents: 'none',
              userSelect: 'none',
            }}
          >
            {singleSelected ? singleRenderedLabel : placeholder}
          </Box>
        ) : null}
      </Box>
    );
  };

  const renderMultipleContent = () => {
    const showPlaceholder =
      enrichedSelected.length === 0 && mergedSearch.length === 0;

    return (
      <Box
        sx={{
          flex: 1,
          minWidth: 0,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 0.5,
          py: 0.15,
        }}
      >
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
            <Box
              key={String(tag.value)}
              component="span"
              data-select-tag={String(tag.value)}
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 0.35,
                maxWidth: '100%',
                height: `${tagHeight}px`,
                pl: 0.9,
                pr: closable ? 0.45 : 0.9,
                borderRadius: `${Math.max(4, Number(theme.shape.borderRadius) - 2)}px`,
                bgcolor: isDark
                  ? alpha(theme.palette.common.white, 0.1)
                  : alpha(theme.palette.common.black, 0.06),
                border: `1px solid ${alpha(theme.palette.divider, 0.9)}`,
                color: disabled
                  ? theme.palette.text.disabled
                  : theme.palette.text.primary,
                fontSize: size === 'small' ? 11.5 : 12,
                lineHeight: 1,
                userSelect: 'none',
              }}
            >
              <Box
                component="span"
                sx={{
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {displayLabel}
              </Box>
              {closable ? (
                <Box
                  component="button"
                  type="button"
                  tabIndex={-1}
                  aria-label={`移除 ${extractSearchableText(tag.label) || String(tag.value)}`}
                  onMouseDown={(ev) => ev.preventDefault()}
                  onClick={handleClose}
                  sx={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    p: 0.15,
                    border: 'none',
                    background: 'transparent',
                    color: theme.palette.text.secondary,
                    cursor: 'pointer',
                    borderRadius: '4px',
                    '&:hover': {
                      color: theme.palette.text.primary,
                      bgcolor: theme.palette.action.hover,
                    },
                  }}
                >
                  {removeIcon !== undefined ? (
                    removeIcon
                  ) : (
                    <CloseRoundedIcon sx={{ fontSize: 13 }} />
                  )}
                </Box>
              ) : null}
            </Box>
          );
        })}

        {omittedTags.length > 0 ? (
          <Tooltip
            arrow
            title={omittedTags
              .map((t) => extractSearchableText(t.label) || String(t.value))
              .join('、')}
          >
            <Box
              component="span"
              data-select-max-tag="true"
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                height: `${tagHeight}px`,
                px: 0.85,
                borderRadius: `${Math.max(4, Number(theme.shape.borderRadius) - 2)}px`,
                bgcolor: alpha(theme.palette.primary.main, isDark ? 0.18 : 0.1),
                color: theme.palette.primary.main,
                fontSize: size === 'small' ? 11.5 : 12,
                fontWeight: 600,
                fontVariantNumeric: 'tabular-nums',
                userSelect: 'none',
              }}
            >
              {typeof maxTagPlaceholder === 'function'
                ? maxTagPlaceholder(omittedTags)
                : maxTagPlaceholder ?? `+${omittedTags.length} ...`}
            </Box>
          </Tooltip>
        ) : null}

        {showSearch ? (
          <Box
            component="span"
            sx={{
              position: 'relative',
              display: 'inline-flex',
              alignItems: 'center',
              flex: showPlaceholder ? '1 1 80px' : '0 1 auto',
              minWidth: showPlaceholder ? '60px' : '18px',
              maxWidth: '100%',
            }}
          >
            {/* Hidden mirror span sizes the inline search input smoothly */}
            <Box
              component="span"
              aria-hidden="true"
              sx={{
                visibility: 'hidden',
                whiteSpace: 'pre',
                font: 'inherit',
                px: 0.25,
                minHeight: `${tagHeight}px`,
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              {mergedSearch || (showPlaceholder ? '' : ' ')}
            </Box>
            <Box
              component="input"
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
              aria-label={ariaLabel}
              aria-autocomplete="list"
              aria-controls={mergedOpen ? listboxId : undefined}
              aria-activedescendant={
                mergedOpen && activeRowIndex >= 0
                  ? `${listboxId}-opt-${activeRowIndex}`
                  : undefined
              }
              onChange={handleInputChange}
              onKeyDown={handleKeyDown}
              sx={{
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
                  color: theme.palette.text.disabled,
                  opacity: 1,
                },
              }}
            />
          </Box>
        ) : showPlaceholder ? (
          <Box
            component="span"
            sx={{
              color: theme.palette.text.disabled,
              userSelect: 'none',
              pointerEvents: 'none',
            }}
          >
            {placeholder}
          </Box>
        ) : null}
      </Box>
    );
  };

  const defaultSuffixIcon = loading ? (
    <CircularProgress size={14} thickness={4.5} color="inherit" />
  ) : showSearch && mergedOpen ? (
    <SearchRoundedIcon sx={{ fontSize: 16 }} />
  ) : (
    <KeyboardArrowDownRoundedIcon
      sx={{
        fontSize: 18,
        transform: mergedOpen ? 'rotate(180deg)' : 'rotate(0deg)',
        transition: theme.transitions.create('transform', { duration: 150 }),
      }}
    />
  );

  return (
    <>
      <Box
        ref={(node: HTMLDivElement | null) => {
          anchorRef.current = node;
          setAnchorEl(node);
        }}
        id={id}
        role="combobox"
        tabIndex={disabled || showSearch ? -1 : 0}
        aria-expanded={mergedOpen}
        aria-haspopup="listbox"
        aria-controls={mergedOpen ? listboxId : undefined}
        aria-disabled={disabled || undefined}
        aria-label={ariaLabel}
        aria-activedescendant={
          !showSearch && mergedOpen && activeRowIndex >= 0
            ? `${listboxId}-opt-${activeRowIndex}`
            : undefined
        }
        data-testid={dataTestId}
        data-select-open={mergedOpen ? 'true' : 'false'}
        data-select-mode={mode ?? 'single'}
        className={className}
        style={style}
        onClick={handleTriggerClick}
        onKeyDown={!showSearch ? handleKeyDown : undefined}
        onFocusCapture={handleFocusCapture}
        onBlurCapture={handleBlurCapture}
        sx={[triggerSx, ...(Array.isArray(sx) ? sx : sx ? [sx] : [])]}
      >
        {prefix !== undefined && prefix !== null ? (
          <Box
            component="span"
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              flexShrink: 0,
              color: theme.palette.text.secondary,
              fontSize: 13,
            }}
          >
            {prefix}
          </Box>
        ) : null}

        {isMultiple ? renderMultipleContent() : renderSingleContent()}

        <Box
          component="span"
          sx={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 0.5,
            flexShrink: 0,
            ml: 0.25,
          }}
        >
          {isMultiple && maxCount !== undefined && Number.isFinite(maxCount) ? (
            <Box
              component="span"
              data-select-count="true"
              sx={{
                fontSize: 11.5,
                fontVariantNumeric: 'tabular-nums',
                color:
                  enrichedSelected.length >= maxCount
                    ? theme.palette.primary.main
                    : theme.palette.text.secondary,
                fontWeight: enrichedSelected.length >= maxCount ? 600 : 400,
                userSelect: 'none',
              }}
            >
              {enrichedSelected.length}/{maxCount}
            </Box>
          ) : null}

          {canClear ? (
            <IconButton
              size="small"
              tabIndex={-1}
              className="mpk-select-clear"
              aria-label="清空选择"
              onMouseDown={(ev) => ev.preventDefault()}
              onClick={handleClear}
              sx={{
                p: 0.15,
                color: theme.palette.text.secondary,
                '&:hover': { color: theme.palette.text.primary },
              }}
            >
              {customClearIcon !== undefined ? (
                customClearIcon
              ) : (
                <CancelIcon sx={{ fontSize: 15 }} />
              )}
            </IconButton>
          ) : null}

          <Box
            component="span"
            className="mpk-select-arrow"
            sx={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: suffixColor,
              pointerEvents: 'none',
            }}
          >
            {suffixIcon !== undefined ? suffixIcon : defaultSuffixIcon}
          </Box>
        </Box>
      </Box>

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

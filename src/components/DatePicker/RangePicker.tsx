import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Divider from '@mui/material/Divider';
import InputBase from '@mui/material/InputBase';
import Typography from '@mui/material/Typography';
import { alpha, styled, useTheme, useThemeProps } from '@mui/material/styles';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import { DatePanel, TimeColumnPanel } from './DatePanel';
import { DATE_PICKER_TABULAR_SX } from './tabularStyles';
import { rangePickerClasses } from './datePickerClasses';
import {
  buildPickerTriggerSx,
  DEFAULT_ALLOW_EMPTY,
  EMPTY_DATE_ARRAY,
  formatBorderRadiusOffset,
  PickerPopperShell,
  PickerSuffixIcon,
  refreshTodayIfNeeded,
  resolvePickerHeight,
  useEscapeToClose,
  useToday,
} from './pickerShared';
import {
  addMonths,
  addYears,
  cloneDate,
  formatDateValue,
  getHoverRangeBounds,
  isDateDisabled,
  normalizeRange,
  parseDateInput,
  withTimeFrom,
} from './core/dateCore';
import type {
  AntMuiRangePickerProps,
  DateRangeValue,
  PickerMode,
} from './types';

const DEFAULT_SEPARATOR_ICON = <ArrowForwardIcon sx={{ fontSize: 14 }} />;

const RangePickerRoot = styled('div', {
  name: 'MuiProRangePicker',
  slot: 'Root',
  overridesResolver: (_props, styles) =>
    [
      styles.trigger && { [`& .${rangePickerClasses.trigger}`]: styles.trigger },
      styles.root,
    ].filter(Boolean),
})<{ ownerState: { showTime: boolean } }>(({ ownerState }) => ({
  display: 'inline-flex',
  width: '100%',
  maxWidth: ownerState.showTime ? 420 : 340,
  ...DATE_PICKER_TABULAR_SX,
}));

function getDefaultPlaceholders(picker: PickerMode): [string, string] {
  switch (picker) {
    case 'week':
      return ['开始周', '结束周'];
    case 'month':
      return ['开始月份', '结束月份'];
    case 'quarter':
      return ['开始季度', '结束季度'];
    case 'year':
      return ['开始年份', '结束年份'];
    default:
      return ['开始日期', '结束日期'];
  }
}

export const RangePicker = React.forwardRef<HTMLDivElement, AntMuiRangePickerProps>(
  function RangePicker(inProps, forwardedRef) {
    const props = useThemeProps({ props: inProps, name: 'MuiProRangePicker' });
    const {
      value: controlledValue,
      defaultValue = null,
      picker = 'date',
      showTime = false,
      needConfirm,
      format,
      placeholder,
      presets,
      disabled = false,
      disabledDate,
      disabledTime,
      minDate,
      maxDate,
      allowClear = true,
      allowEmpty = DEFAULT_ALLOW_EMPTY,
      size = 'middle',
      variant = 'outlined',
      status = '',
      separator,
      cellRender,
      renderExtraFooter,
      open: controlledOpen,
      onOpenChange,
      onChange,
      onCalendarChange,
      onOk,
      ariaLabel = '日期范围选择',
      'aria-label': ariaLabelProp,
      'aria-labelledby': ariaLabelledBy,
      'aria-describedby': ariaDescribedBy,
      id,
      'data-testid': dataTestId,
      className,
      style,
      sx,
    } = props;
    const theme = useTheme();
    const isDark = theme.palette.mode === 'dark';

    const today = useToday();
    const anchorRef = useRef<HTMLDivElement | null>(null);
    const [anchorEl, setAnchorEl] = useState<HTMLDivElement | null>(null);
    const handleAnchorRef = useCallback(
      (node: HTMLDivElement | null) => {
        anchorRef.current = node;
        setAnchorEl(node);
        if (typeof forwardedRef === 'function') {
          forwardedRef(node);
        } else if (forwardedRef) {
          forwardedRef.current = node;
        }
      },
      [forwardedRef],
    );
  const startInputRef = useRef<HTMLInputElement | null>(null);
  const endInputRef = useRef<HTMLInputElement | null>(null);

  const disabledStart = Array.isArray(disabled) ? disabled[0] : disabled;
  const disabledEnd = Array.isArray(disabled) ? disabled[1] : disabled;
  const disabledTuple = useMemo<[boolean, boolean]>(
    () => [disabledStart, disabledEnd],
    [disabledStart, disabledEnd],
  );
  const allDisabled = disabledStart && disabledEnd;

  const [internalValue, setInternalValue] = useState<DateRangeValue | null>(
    defaultValue,
  );
  const actualValue: DateRangeValue = useMemo(() => {
    const raw = controlledValue !== undefined ? controlledValue : internalValue;
    return raw ? [raw[0] ?? null, raw[1] ?? null] : [null, null];
  }, [controlledValue, internalValue]);

  const [internalOpen, setInternalOpen] = useState(false);
  const isOpen = controlledOpen !== undefined ? controlledOpen : internalOpen;

  const [activeIndex, setActiveIndex] = useState<0 | 1>(0);
  const [draftRange, setDraftRange] = useState<DateRangeValue>(actualValue);
  const [hoverDate, setHoverDate] = useState<Date | null>(null);
  const [presetHoverRange, setPresetHoverRange] = useState<DateRangeValue | null>(
    null,
  );
  const [leftPanelMode, setLeftPanelMode] = useState<PickerMode>(picker);
  const [rightPanelMode, setRightPanelMode] = useState<PickerMode>(picker);

  const requireConfirm = Boolean(needConfirm ?? (Boolean(showTime) && picker === 'date'));

  const [leftViewDate, setLeftViewDate] = useState<Date>(
    () => actualValue[0] ?? today,
  );

  const rightViewDate = useMemo(() => {
    if (picker === 'year') return addYears(leftViewDate, 10);
    if (picker === 'month' || picker === 'quarter') {
      return addYears(leftViewDate, 1);
    }
    return addMonths(leftViewDate, 1);
  }, [leftViewDate, picker]);

  useEffect(() => {
    setLeftPanelMode(picker);
    setRightPanelMode(picker);
  }, [picker]);

  const formattedStart = useMemo(
    () => formatDateValue(actualValue[0], picker, format, showTime),
    [actualValue, format, picker, showTime],
  );
  const formattedEnd = useMemo(
    () => formatDateValue(actualValue[1], picker, format, showTime),
    [actualValue, format, picker, showTime],
  );

  const [startText, setStartText] = useState(formattedStart);
  const [endText, setEndText] = useState(formattedEnd);

  useEffect(() => {
    setStartText(formattedStart);
  }, [formattedStart]);

  useEffect(() => {
    setEndText(formattedEnd);
  }, [formattedEnd]);

  const syncRangeOnOpen = useCallback(
    (focusIdx?: 0 | 1) => {
      refreshTodayIfNeeded();
      const targetIdx =
        focusIdx !== undefined
          ? disabledTuple[focusIdx]
            ? (focusIdx === 0 ? 1 : 0)
            : focusIdx
          : disabledTuple[0]
            ? 1
            : 0;
      setActiveIndex(targetIdx);
      setDraftRange([actualValue[0], actualValue[1]]);
      setLeftPanelMode(picker);
      setRightPanelMode(picker);
      setLeftViewDate(actualValue[0] ?? actualValue[1] ?? new Date());
    },
    [actualValue, disabledTuple, picker],
  );

  const prevOpenRef = useRef<boolean>(false);

  const setOpenState = useCallback(
    (next: boolean, focusIdx?: 0 | 1) => {
      if (allDisabled && next) return;
      if (controlledOpen === undefined) {
        prevOpenRef.current = next;
        setInternalOpen(next);
      }
      if (next) {
        syncRangeOnOpen(focusIdx);
      } else {
        setHoverDate(null);
        setPresetHoverRange(null);
      }
      onOpenChange?.(next);
    },
    [allDisabled, controlledOpen, onOpenChange, syncRangeOnOpen],
  );

  // Sync draft/view state only when controlled `open` transitions externally
  useEffect(() => {
    const wasOpen = prevOpenRef.current;
    prevOpenRef.current = isOpen;
    if (!wasOpen && isOpen) {
      syncRangeOnOpen();
    } else if (wasOpen && !isOpen) {
      setHoverDate(null);
      setPresetHoverRange(null);
    }
  }, [isOpen, syncRangeOnOpen]);

  const handleClosePopup = useCallback(() => {
    setOpenState(false);
  }, [setOpenState]);

  useEscapeToClose(isOpen, handleClosePopup);

  const commitRange = useCallback(
    (next: DateRangeValue | null, closeAfter = true) => {
      const normalized = next ? normalizeRange(next[0], next[1]) : null;
      if (controlledValue === undefined) {
        setInternalValue(normalized);
      }
      const strings: [string, string] = normalized
        ? [
            formatDateValue(normalized[0], picker, format, showTime),
            formatDateValue(normalized[1], picker, format, showTime),
          ]
        : ['', ''];
      onChange?.(normalized, strings);
      if (closeAfter) {
        setOpenState(false);
      }
    },
    [controlledValue, format, onChange, picker, setOpenState, showTime],
  );

  const handleSelectCell = useCallback(
    (picked: Date) => {
      const preserved = showTime
        ? withTimeFrom(
            picked,
            draftRange[activeIndex] ??
              (activeIndex === 0
                ? new Date(0, 0, 0, 0, 0, 0)
                : new Date(0, 0, 0, 23, 59, 59)),
          )
        : picked;

      let nextDraft: DateRangeValue;
      const otherIndex: 0 | 1 = activeIndex === 0 ? 1 : 0;

      if (activeIndex === 0) {
        if (draftRange[0] && draftRange[1] && !disabledTuple[1]) {
          nextDraft = [preserved, null];
        } else {
          nextDraft = [preserved, draftRange[1]];
        }
      } else {
        if (draftRange[0] && draftRange[1] && !disabledTuple[0]) {
          nextDraft = [null, preserved];
        } else {
          nextDraft = [draftRange[0], preserved];
        }
      }

      const calStrings: [string, string] = [
        formatDateValue(nextDraft[0], picker, format, showTime),
        formatDateValue(nextDraft[1], picker, format, showTime),
      ];
      onCalendarChange?.(nextDraft, calStrings, {
        range: activeIndex === 0 ? 'start' : 'end',
      });

      const bothFilled = Boolean(nextDraft[0] && nextDraft[1]);
      if (bothFilled) {
        const normalized = normalizeRange(nextDraft[0], nextDraft[1]);
        setDraftRange(normalized);
        if (!requireConfirm) {
          commitRange(normalized, true);
        }
      } else {
        setDraftRange(nextDraft);
        if (!disabledTuple[otherIndex]) {
          setActiveIndex(otherIndex);
        }
      }
    },
    [
      activeIndex,
      commitRange,
      disabledTuple,
      draftRange,
      format,
      onCalendarChange,
      picker,
      requireConfirm,
      showTime,
    ],
  );

  const handleRangeTimeChange = useCallback(
    (idx: 0 | 1, hours: number, minutes: number, seconds: number) => {
      setDraftRange((prev) => {
        const base = prev[idx] ? cloneDate(prev[idx]!) : new Date();
        base.setHours(hours, minutes, seconds, 0);
        return idx === 0 ? [base, prev[1]] : [prev[0], base];
      });
    },
    [],
  );

  const handleManualInputCommit = (idx: 0 | 1) => {
    const raw = idx === 0 ? startText : endText;
    const currentFormatted = idx === 0 ? formattedStart : formattedEnd;
    const trimmed = raw.trim();
    if (trimmed === currentFormatted.trim()) {
      return;
    }
    if (!trimmed) {
      if (allowEmpty[idx]) {
        const next: DateRangeValue =
          idx === 0 ? [null, actualValue[1]] : [actualValue[0], null];
        commitRange(next, false);
      } else {
        if (idx === 0) setStartText(formattedStart);
        else setEndText(formattedEnd);
      }
      return;
    }

    const parsed = parseDateInput(trimmed, picker, showTime);
    if (
      parsed &&
      !isDateDisabled(parsed, { disabledDate, minDate, maxDate, picker })
    ) {
      const baseStart = draftRange[0] ?? actualValue[0];
      const baseEnd = draftRange[1] ?? actualValue[1];
      const next: DateRangeValue =
        idx === 0 ? [parsed, baseEnd] : [baseStart, parsed];
      if (next[0] && next[1]) {
        commitRange(next, false);
      } else if (allowEmpty[idx === 0 ? 1 : 0]) {
        commitRange(next, false);
      } else {
        setDraftRange(next);
      }
    } else {
      if (idx === 0) setStartText(formattedStart);
      else setEndText(formattedEnd);
    }
  };

  const handleClearCallback = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      const next: DateRangeValue = [
        disabledTuple[0] ? actualValue[0] : null,
        disabledTuple[1] ? actualValue[1] : null,
      ];
      if (!next[0] && !next[1]) {
        setDraftRange([null, null]);
        commitRange(null, false);
      } else {
        setDraftRange(next);
        commitRange(next, false);
      }
    },
    [actualValue, commitRange, disabledTuple],
  );

  const [visStart, visEnd] = useMemo(() => {
    if (presetHoverRange) {
      return normalizeRange(presetHoverRange[0], presetHoverRange[1]);
    }
    return getHoverRangeBounds(
      draftRange[0],
      draftRange[1],
      hoverDate,
      activeIndex,
    );
  }, [activeIndex, draftRange, hoverDate, presetHoverRange]);

  const placeholders = placeholder ?? getDefaultPlaceholders(picker);
  const heightPx = resolvePickerHeight(size);
  const hasAnyValue = Boolean(actualValue[0] || actualValue[1]);
  const canClear = Boolean(allowClear && hasAnyValue && !allDisabled);
  const triggerVisualSx = useMemo(
    () =>
      buildPickerTriggerSx({
        theme,
        variant,
        status,
        isOpen,
        disabled: allDisabled,
        canClear,
      }),
    [allDisabled, canClear, isOpen, status, theme, variant],
  );
  const presetHoverBg = alpha(theme.palette.primary.main, isDark ? 0.2 : 0.1);

  const needsRangeHover = Boolean(
    picker === 'week' ||
      (draftRange[0] && !draftRange[1]) ||
      (!draftRange[0] && draftRange[1]),
  );
  const activeHoverHandler = needsRangeHover ? setHoverDate : undefined;
  const activeHoverDate = needsRangeHover ? hoverDate : null;

  const handleRightViewDateChange = useCallback(
    (nextRight: Date) => {
      if (picker === 'year') {
        setLeftViewDate(addYears(nextRight, -10));
      } else if (picker === 'month' || picker === 'quarter') {
        setLeftViewDate(addYears(nextRight, -1));
      } else {
        setLeftViewDate(addMonths(nextRight, -1));
      }
    },
    [picker],
  );

  const activeDisabledTime = useMemo(
    () =>
      disabledTime
        ? (d: Date | null) =>
            disabledTime(d, activeIndex === 0 ? 'start' : 'end')
        : undefined,
    [activeIndex, disabledTime],
  );

  const handleActiveTimeChange = useCallback(
    (h: number, m: number, s: number) => {
      handleRangeTimeChange(activeIndex, h, m, s);
    },
    [activeIndex, handleRangeTimeChange],
  );

  const rootOwnerState = useMemo(
    () => ({ showTime: Boolean(showTime) }),
    [showTime],
  );

  return (
    <RangePickerRoot
      ref={handleAnchorRef}
      id={id}
      data-testid={dataTestId}
      className={[rangePickerClasses.root, className].filter(Boolean).join(' ')}
      style={style}
      ownerState={rootOwnerState}
      sx={sx}
    >
      {/* Dual Input Trigger Bar with Animated Active Indicator */}
      <Box
        role="group"
        aria-label={ariaLabelProp ?? ariaLabel}
        aria-labelledby={ariaLabelledBy}
        aria-describedby={ariaDescribedBy}
        className={rangePickerClasses.trigger}
        sx={{
          position: 'relative',
          width: '100%',
          height: heightPx,
          px: variant === 'underlined' ? 0.5 : 1.25,
          display: 'flex',
          alignItems: 'center',
          gap: 0.75,
          cursor: allDisabled ? 'not-allowed' : 'text',
          ...triggerVisualSx,
        }}
      >
        {/* Start Input */}
        <Box
          onClick={() => {
            if (!disabledTuple[0]) {
              setOpenState(true, 0);
              startInputRef.current?.focus();
            }
          }}
          sx={{
            position: 'relative',
            flex: 1,
            minWidth: 0,
            height: '100%',
            display: 'flex',
            alignItems: 'center',
          }}
        >
          <InputBase
            inputRef={startInputRef}
            value={startText}
            disabled={disabledTuple[0]}
            placeholder={placeholders[0]}
            onFocus={() => {
              if (!disabledTuple[0]) setActiveIndex(0);
            }}
            onChange={(e) => setStartText(e.target.value)}
            onBlur={() => handleManualInputCommit(0)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleManualInputCommit(0);
            }}
            inputProps={{
              'aria-label': placeholders[0],
              className: 'font-mono-tabular',
            }}
            sx={{
              width: '100%',
              fontSize: size === 'small' ? '0.78rem' : '0.84rem',
              color: disabledTuple[0]
                ? theme.palette.text.disabled
                : theme.palette.text.primary,
              '& input': { p: 0 },
              '& input::placeholder': {
                color: theme.palette.text.disabled,
                opacity: 1,
              },
            }}
          />
          {isOpen && activeIndex === 0 && !disabledTuple[0] && (
            <Box
              sx={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: 0,
                height: 2,
                bgcolor: theme.palette.primary.main,
                borderRadius: 1,
              }}
            />
          )}
        </Box>

        {/* Range Separator */}
        <Box
          sx={{
            display: 'inline-flex',
            alignItems: 'center',
            color: theme.palette.text.secondary,
            flexShrink: 0,
          }}
        >
          {separator ?? DEFAULT_SEPARATOR_ICON}
        </Box>

        {/* End Input */}
        <Box
          onClick={() => {
            if (!disabledTuple[1]) {
              setOpenState(true, 1);
              endInputRef.current?.focus();
            }
          }}
          sx={{
            position: 'relative',
            flex: 1,
            minWidth: 0,
            height: '100%',
            display: 'flex',
            alignItems: 'center',
          }}
        >
          <InputBase
            inputRef={endInputRef}
            value={endText}
            disabled={disabledTuple[1]}
            placeholder={placeholders[1]}
            onFocus={() => {
              if (!disabledTuple[1]) setActiveIndex(1);
            }}
            onChange={(e) => setEndText(e.target.value)}
            onBlur={() => handleManualInputCommit(1)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleManualInputCommit(1);
            }}
            inputProps={{
              'aria-label': placeholders[1],
              className: 'font-mono-tabular',
            }}
            sx={{
              width: '100%',
              fontSize: size === 'small' ? '0.78rem' : '0.84rem',
              color: disabledTuple[1]
                ? theme.palette.text.disabled
                : theme.palette.text.primary,
              '& input': { p: 0 },
              '& input::placeholder': {
                color: theme.palette.text.disabled,
                opacity: 1,
              },
            }}
          />
          {isOpen && activeIndex === 1 && !disabledTuple[1] && (
            <Box
              sx={{
                position: 'absolute',
                left: 0,
                right: 0,
                bottom: 0,
                height: 2,
                bgcolor: theme.palette.primary.main,
                borderRadius: 1,
              }}
            />
          )}
        </Box>

        {/* Clear or Calendar Suffix (pure CSS hover swap, zero re-renders) */}
        <PickerSuffixIcon
          canClear={canClear}
          clearAriaLabel="清空日期范围"
          onClear={handleClearCallback}
          status={status}
        />
      </Box>

      {/* Dual-Panel Popper Dropdown */}
      <PickerPopperShell
        open={isOpen}
        anchorEl={anchorEl}
        anchorRef={anchorRef}
        popupKind="range"
        onClose={handleClosePopup}
      >
        <Box sx={{ display: 'flex' }}>
          {/* Left Range Presets Sidebar */}
          {presets && presets.length > 0 && (
            <Box
              sx={{
                width: 116,
                py: 1,
                px: 0.75,
                borderRight: `1px solid ${theme.palette.divider}`,
                display: 'flex',
                flexDirection: 'column',
                gap: 0.25,
                bgcolor: theme.palette.background.default,
              }}
            >
              {presets.map((preset, idx) => {
                const resolveVal = () =>
                  typeof preset.value === 'function'
                    ? preset.value()
                    : preset.value;
                return (
                  <Box
                    key={
                      typeof preset.label === 'string'
                        ? `${preset.label}-${idx}`
                        : idx
                    }
                    component="button"
                    type="button"
                    onMouseEnter={() => {
                      const r = resolveVal();
                      setPresetHoverRange(r);
                      if (r[0]) setLeftViewDate(r[0]);
                    }}
                    onMouseLeave={() => setPresetHoverRange(null)}
                    onClick={() => {
                      const raw = resolveVal();
                      const candidate: DateRangeValue = [
                        disabledTuple[0] ? actualValue[0] : raw[0],
                        disabledTuple[1] ? actualValue[1] : raw[1],
                      ];
                      const startBlocked =
                        candidate[0] !== null &&
                        !disabledTuple[0] &&
                        isDateDisabled(candidate[0], {
                          disabledDate,
                          minDate,
                          maxDate,
                          picker,
                        });
                      const endBlocked =
                        candidate[1] !== null &&
                        !disabledTuple[1] &&
                        isDateDisabled(candidate[1], {
                          disabledDate,
                          minDate,
                          maxDate,
                          picker,
                        });
                      if (startBlocked || endBlocked) return;
                      if (requireConfirm) {
                        setDraftRange(candidate);
                        if (candidate[0]) setLeftViewDate(candidate[0]);
                      } else {
                        commitRange(candidate, true);
                      }
                    }}
                    sx={{
                      width: '100%',
                      textAlign: 'left',
                      px: 1,
                      py: 0.65,
                      border: 'none',
                      borderRadius: formatBorderRadiusOffset(theme.shape.borderRadius, -1),
                      bgcolor: 'transparent',
                      color: theme.palette.text.primary,
                      fontSize: '0.78rem',
                      fontFamily: 'inherit',
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      '&:hover': {
                        bgcolor: presetHoverBg,
                        color: theme.palette.primary.main,
                      },
                    }}
                  >
                    {preset.label}
                  </Box>
                );
              })}
            </Box>
          )}

          {/* Dual Panels (+ Optional Time Panel) */}
          <Box sx={{ display: 'flex', flexDirection: 'column' }}>
            <Box sx={{ display: 'flex' }}>
              <DatePanel
                picker={picker}
                panelMode={leftPanelMode}
                viewDate={leftViewDate}
                today={today}
                selectedDates={EMPTY_DATE_ARRAY}
                rangeStart={visStart}
                rangeEnd={visEnd}
                hoverDate={activeHoverDate}
                disabledDate={disabledDate}
                minDate={minDate}
                maxDate={maxDate}
                cellRender={cellRender}
                hideNextNav={!showTime}
                onViewDateChange={setLeftViewDate}
                onPanelModeChange={setLeftPanelMode}
                onSelectDate={handleSelectCell}
                onHoverDate={activeHoverHandler}
              />

              {showTime && picker === 'date' ? (
                <TimeColumnPanel
                  value={draftRange[activeIndex]}
                  showTime={showTime}
                  disabledTime={activeDisabledTime}
                  title={activeIndex === 0 ? '开始时间' : '结束时间'}
                  onChangeTime={handleActiveTimeChange}
                />
              ) : (
                <Box sx={{ borderLeft: `1px solid ${theme.palette.divider}` }}>
                  <DatePanel
                    picker={picker}
                    panelMode={rightPanelMode}
                    viewDate={rightViewDate}
                    today={today}
                    selectedDates={EMPTY_DATE_ARRAY}
                    rangeStart={visStart}
                    rangeEnd={visEnd}
                    hoverDate={activeHoverDate}
                    disabledDate={disabledDate}
                    minDate={minDate}
                    maxDate={maxDate}
                    cellRender={cellRender}
                    hidePrevNav
                    onViewDateChange={handleRightViewDateChange}
                    onPanelModeChange={setRightPanelMode}
                    onSelectDate={handleSelectCell}
                    onHoverDate={activeHoverHandler}
                  />
                </Box>
              )}
            </Box>

                      {/* Extra Footer */}
                      {renderExtraFooter && (
                        <>
                          <Divider />
                          <Box
                            sx={{
                              px: 1.5,
                              py: 0.75,
                              fontSize: '0.76rem',
                              color: theme.palette.text.secondary,
                            }}
                          >
                            {renderExtraFooter(leftPanelMode)}
                          </Box>
                        </>
                      )}

                      {/* Confirm Bar for showTime / needConfirm */}
                      {requireConfirm && (
                        <>
                          <Divider />
                          <Box
                            sx={{
                              px: 1.5,
                              py: 0.85,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 1.5,
                            }}
                          >
                            <Typography
                              className="font-mono-tabular"
                              sx={{
                                fontSize: '0.74rem',
                                color: theme.palette.text.secondary,
                              }}
                            >
                              {draftRange[0]
                                ? formatDateValue(
                                    draftRange[0],
                                    picker,
                                    format,
                                    showTime,
                                  )
                                : '未选开始'}{' '}
                              →{' '}
                              {draftRange[1]
                                ? formatDateValue(
                                    draftRange[1],
                                    picker,
                                    format,
                                    showTime,
                                  )
                                : '未选结束'}
                            </Typography>
                            <Button
                              size="small"
                              variant="contained"
                              color="primary"
                              disableElevation
                              disabled={
                                (!draftRange[0] && !allowEmpty[0]) ||
                                (!draftRange[1] && !allowEmpty[1])
                              }
                              onClick={() => {
                                const norm = normalizeRange(
                                  draftRange[0],
                                  draftRange[1],
                                );
                                commitRange(norm, true);
                                onOk?.(norm);
                              }}
                              sx={{
                                minWidth: 52,
                                px: 1.5,
                                py: 0.3,
                                fontSize: '0.76rem',
                              }}
                            >
                              确定
                            </Button>
                          </Box>
                        </>
                      )}
                    </Box>
                  </Box>
      </PickerPopperShell>
    </RangePickerRoot>
  );
  },
);

RangePicker.displayName = 'RangePicker';

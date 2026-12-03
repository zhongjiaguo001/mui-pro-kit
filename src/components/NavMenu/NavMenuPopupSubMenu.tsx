import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import Box from '@mui/material/Box';
import ClickAwayListener from '@mui/material/ClickAwayListener';
import Divider from '@mui/material/Divider';
import Grow from '@mui/material/Grow';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Paper from '@mui/material/Paper';
import Popper from '@mui/material/Popper';
import Typography from '@mui/material/Typography';
import { useTheme } from '@mui/material/styles';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import KeyboardArrowRightIcon from '@mui/icons-material/KeyboardArrowRight';
import { resolveNavMenuPalette } from './themeTokens';
import {
  getNextFocusableKey,
  isDividerItem,
  isGroupItem,
  isSubMenuItem,
} from './core/menuCore';
import type {
  NavMenuExpandIconProps,
  NavMenuItem,
  NavMenuItemLeaf,
  NavMenuMode,
  NavMenuSubMenuItem,
  NavMenuTheme,
  NavMenuTriggerSubMenuAction,
} from './types';

export interface PopupMenuSharedContext {
  theme: NavMenuTheme;
  selectedSet: ReadonlySet<string>;
  ancestorSet: ReadonlySet<string>;
  openSet: ReadonlySet<string>;
  isPopupControlled: boolean;
  triggerSubMenuAction: NavMenuTriggerSubMenuAction;
  subMenuOpenDelayMs: number;
  subMenuCloseDelayMs: number;
  expandIcon?: React.ReactNode | ((props: NavMenuExpandIconProps) => React.ReactNode);
  onLeafActivate: (
    item: NavMenuItemLeaf,
    domEvent: React.MouseEvent<HTMLElement> | React.KeyboardEvent<HTMLElement>,
  ) => void;
  onSubMenuTitleClick?: (
    item: NavMenuSubMenuItem,
    domEvent: React.MouseEvent<HTMLElement> | React.KeyboardEvent<HTMLElement>,
  ) => void;
  onPopupOpenChange?: (key: string, open: boolean) => void;
  onPopupCloseKeys?: (keys: string[]) => void;
}

interface NavMenuPopupSubMenuProps {
  item: NavMenuSubMenuItem;
  placement: 'bottom-start' | 'right-start';
  mode: NavMenuMode;
  isRootHorizontal?: boolean;
  isCollapsedRail?: boolean;
  isOverflowTrigger?: boolean;
  shared: PopupMenuSharedContext;
  ancestorKeys?: readonly string[];
  closeParentPopup?: (notifyStore?: boolean) => void;
  customTriggerContent?: React.ReactNode;
}

const EMPTY_ANCESTOR_KEYS: readonly string[] = [];

const useIsomorphicLayoutEffect =
  typeof window !== 'undefined' ? useLayoutEffect : useEffect;

const ARROW_RIGHT_ICON = (
  <KeyboardArrowRightIcon
    sx={{
      fontSize: 16,
      opacity: 0.72,
    }}
  />
);

const POPPER_SX = (theme: { zIndex: { modal: number } }) => ({
  zIndex: theme.zIndex.modal + 50,
});

function encodePopupToken(key: string): string {
  return encodeURIComponent(key);
}

function renderExpandChevron(
  expandIcon: PopupMenuSharedContext['expandIcon'],
  props: NavMenuExpandIconProps,
  isHorizontalRoot: boolean,
) {
  if (typeof expandIcon === 'function') {
    return expandIcon(props);
  }
  if (expandIcon !== undefined) {
    return expandIcon;
  }
  if (isHorizontalRoot) {
    return (
      <KeyboardArrowDownIcon
        sx={{
          fontSize: 16,
          ml: 0.25,
          transition: 'transform 180ms cubic-bezier(0.16, 1, 0.3, 1)',
          transform: props.isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
        }}
      />
    );
  }
  return ARROW_RIGHT_ICON;
}

/**
 * MUI Popper-based cascading flyout SubMenu supporting:
 * - Horizontal top dropdowns (`bottom-start`) + nested right flyouts (`right-start`)
 * - Vertical flyout menus & collapsed inline icon-rail flyouts
 * - Hover-intent open/close timers + click trigger mode + Escape/ClickAway dismissal
 */
export const NavMenuPopupSubMenu: React.FC<NavMenuPopupSubMenuProps> = React.memo(({
  item,
  placement,
  mode,
  isRootHorizontal = false,
  isCollapsedRail = false,
  isOverflowTrigger = false,
  shared,
  ancestorKeys = EMPTY_ANCESTOR_KEYS,
  closeParentPopup,
  customTriggerContent,
}) => {
  const muiTheme = useTheme();
  const effectiveTheme = item.theme ?? shared.theme;
  const palette = resolveNavMenuPalette(muiTheme, effectiveTheme);
  const triggerPalette = resolveNavMenuPalette(muiTheme, shared.theme);

  const isControlledPopup =
    shared.isPopupControlled && !isOverflowTrigger && !isCollapsedRail;
  const [internalOpen, setInternalOpen] = useState(
    () => !isOverflowTrigger && !isCollapsedRail && shared.openSet.has(item.key),
  );
  const open = isControlledPopup ? shared.openSet.has(item.key) : internalOpen;
  const openRef = useRef(open);
  const sharedRef = useRef(shared);
  useIsomorphicLayoutEffect(() => {
    openRef.current = open;
    sharedRef.current = shared;
  }, [open, shared]);

  const anchorRef = useRef<HTMLDivElement | null>(null);
  const [anchorEl, setAnchorEl] = useState<HTMLDivElement | null>(null);
  const handleAnchorRef = useCallback((node: HTMLDivElement | null) => {
    anchorRef.current = node;
    setAnchorEl(node);
  }, []);

  const openTimerRef = useRef<number | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  const clearTimers = useCallback(() => {
    if (openTimerRef.current !== null) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearTimers(), [clearTimers]);

  const setOpenWithNotify = useCallback(
    (next: boolean, notifyStore = true) => {
      if (openRef.current === next) return;
      if (!isControlledPopup) {
        openRef.current = next;
        setInternalOpen(next);
      }
      if (notifyStore) {
        sharedRef.current.onPopupOpenChange?.(item.key, next);
      }
    },
    [isControlledPopup, item.key],
  );

  const scheduleOpen = useCallback(() => {
    if (item.disabled) return;
    clearTimers();
    const delayMs = sharedRef.current.subMenuOpenDelayMs;
    if (delayMs <= 0) {
      setOpenWithNotify(true);
      return;
    }
    openTimerRef.current = window.setTimeout(() => {
      setOpenWithNotify(true);
    }, delayMs);
  }, [clearTimers, item.disabled, setOpenWithNotify]);

  const scheduleClose = useCallback(() => {
    clearTimers();
    closeTimerRef.current = window.setTimeout(() => {
      setOpenWithNotify(false);
    }, sharedRef.current.subMenuCloseDelayMs);
  }, [clearTimers, setOpenWithNotify]);

  const closeImmediately = useCallback(
    (notifyStore = true) => {
      clearTimers();
      setOpenWithNotify(false, notifyStore);
    },
    [clearTimers, setOpenWithNotify],
  );

  const focusTrigger = useCallback(() => {
    const triggerEl = anchorRef.current?.querySelector<HTMLElement>(
      '[role="menuitem"]',
    );
    triggerEl?.focus();
  }, []);

  // Dismiss any open hover/click popup on Escape even when focus is outside the trigger
  useEffect(() => {
    if (!open) return;
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        closeImmediately();
        focusTrigger();
      }
    };
    document.addEventListener('keydown', handleGlobalKeyDown);
    return () => document.removeEventListener('keydown', handleGlobalKeyDown);
  }, [closeImmediately, focusTrigger, open]);

  const chainKeys = useMemo(
    () => [...ancestorKeys, item.key],
    [ancestorKeys, item.key],
  );
  const selfToken = useMemo(() => encodePopupToken(item.key), [item.key]);
  const popupAncestorsAttr = useMemo(
    () => chainKeys.map(encodePopupToken).join(' '),
    [chainKeys],
  );

  const handleCloseChain = useCallback(
    (notifyStore = true) => {
      if (notifyStore && shared.onPopupCloseKeys) {
        shared.onPopupCloseKeys(chainKeys);
        closeImmediately(false);
        closeParentPopup?.(false);
      } else {
        closeImmediately(notifyStore);
        closeParentPopup?.(notifyStore);
      }
    },
    [chainKeys, closeImmediately, closeParentPopup, shared],
  );

  const isHoverMode = shared.triggerSubMenuAction === 'hover';
  const hasSelectedDescendant = shared.ancestorSet.has(item.key);
  const [offsetX, offsetY] =
    item.popupOffset ?? (placement === 'bottom-start' ? [0, 6] : [6, 0]);
  const popperModifiers = useMemo(
    () => [
      { name: 'offset', options: { offset: [offsetX, offsetY] } },
      {
        name: 'preventOverflow',
        options: { padding: 8, boundary: 'viewport' },
      },
      {
        name: 'flip',
        options: { fallbackPlacements: ['left-start', 'bottom-end'] },
      },
    ],
    [offsetX, offsetY],
  );

  const renderPopupItems = (nodes: NavMenuItem[], depth: number): React.ReactNode =>
    nodes.map((child, idx) => {
      if (isDividerItem(child)) {
        return (
          <Divider
            key={child.key ?? `div-${depth}-${idx}`}
            className={child.className}
            style={child.style}
            sx={{
              my: 0.75,
              borderColor: palette.dividerColor,
              borderStyle: child.dashed ? 'dashed' : 'solid',
            }}
          />
        );
      }

      if (isGroupItem(child)) {
        return (
          <Box
            key={child.key ?? `grp-${depth}-${idx}`}
            className={child.className}
            style={child.style}
            sx={{ py: 0.25 }}
          >
            {child.label != null && child.label !== false ? (
              <Typography
                component="div"
                sx={{
                  px: 1.75,
                  py: 0.75,
                  fontSize: '0.75rem',
                  fontWeight: 500,
                  color: palette.groupTitleText,
                  userSelect: 'none',
                }}
              >
                {child.label}
              </Typography>
            ) : null}
            {child.children ? renderPopupItems(child.children, depth + 1) : null}
          </Box>
        );
      }

      if (isSubMenuItem(child)) {
        return (
          <NavMenuPopupSubMenu
            key={child.key}
            item={child}
            placement="right-start"
            mode="vertical"
            shared={shared}
            ancestorKeys={chainKeys}
            closeParentPopup={handleCloseChain}
          />
        );
      }

      const isSelected = shared.selectedSet.has(child.key);
      const isDanger = Boolean(child.danger);
      const isDisabled = Boolean(child.disabled);

      return (
        <ListItemButton
          key={child.key}
          role="menuitem"
          data-menu-key={child.key}
          className={child.className}
          style={child.style}
          disabled={isDisabled}
          selected={isSelected}
          aria-current={isSelected ? 'page' : undefined}
          title={
            child.title ??
            (typeof child.label === 'string' ? child.label : undefined)
          }
          onClick={(e) => {
            if (isDisabled) return;
            shared.onLeafActivate(child, e);
            handleCloseChain();
          }}
          onKeyDown={(e) => {
            if (isDisabled) return;
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              e.stopPropagation();
              shared.onLeafActivate(child, e);
              handleCloseChain();
            }
          }}
          sx={{
            mx: 0.75,
            my: 0.25,
            px: 1.5,
            py: 0.85,
            minHeight: 36,
            borderRadius: '6px',
            color: isDisabled
              ? palette.disabledText
              : isDanger
                ? isSelected
                  ? '#FFFFFF'
                  : palette.dangerText
                : isSelected
                  ? palette.itemSelectedText
                  : palette.text,
            bgcolor: isSelected
              ? isDanger
                ? palette.dangerSelectedBg
                : palette.itemSelectedBg
              : 'transparent',
            transition: 'background-color 140ms ease, color 140ms ease',
            '&:hover': isDisabled
              ? undefined
              : {
                  bgcolor: isDanger
                    ? isSelected
                      ? palette.dangerSelectedBg
                      : palette.dangerHoverBg
                    : isSelected
                      ? palette.itemSelectedBg
                      : palette.itemHoverBg,
                  color: isDanger
                    ? isSelected
                      ? '#FFFFFF'
                      : palette.dangerText
                    : isSelected
                      ? palette.itemSelectedText
                      : palette.textHover,
                },
            '&.Mui-selected': {
              bgcolor: isDanger
                ? palette.dangerSelectedBg
                : palette.itemSelectedBg,
              '&:hover': {
                bgcolor: isDanger
                  ? palette.dangerSelectedBg
                  : palette.itemSelectedBg,
              },
            },
          }}
        >
          {child.icon && (
            <ListItemIcon
              sx={{
                minWidth: 26,
                color: 'inherit',
                '& svg': { fontSize: 17 },
              }}
            >
              {child.icon}
            </ListItemIcon>
          )}
          <ListItemText
            primary={child.label}
            slotProps={{
              primary: {
                sx: {
                  fontSize: '0.84rem',
                  fontWeight: isSelected ? 600 : 400,
                  whiteSpace: 'nowrap',
                },
              },
            }}
          />
          {child.extra != null && child.extra !== false && (
            <Box
              component="span"
              sx={{
                ml: 2,
                fontSize: '0.75rem',
                color: isSelected ? 'inherit' : palette.textMuted,
                opacity: isSelected ? 0.85 : 1,
                fontFamily: 'JetBrains Mono, ui-monospace, monospace',
              }}
            >
              {child.extra}
            </Box>
          )}
        </ListItemButton>
      );
    });

  return (
    <Box
      ref={handleAnchorRef}
      component="div"
      onMouseEnter={isHoverMode ? scheduleOpen : undefined}
      onMouseLeave={isHoverMode ? scheduleClose : undefined}
      sx={{
        position: 'relative',
        display: isRootHorizontal ? 'inline-flex' : 'block',
        alignItems: isRootHorizontal ? 'center' : undefined,
        flexShrink: isRootHorizontal ? 0 : undefined,
      }}
    >
      <ListItemButton
        role="menuitem"
        data-menu-key={item.key}
        data-submenu-trigger="true"
        className={item.className}
        style={item.style}
        disabled={item.disabled}
        aria-haspopup="menu"
        aria-expanded={open}
        title={
          item.title ??
          (typeof item.label === 'string' ? item.label : undefined)
        }
        onClick={(e) => {
          if (item.disabled) return;
          shared.onSubMenuTitleClick?.(item, e);
          item.onTitleClick?.({ key: item.key, domEvent: e });
          if (!isHoverMode || isOverflowTrigger) {
            clearTimers();
            setOpenWithNotify(!open);
          } else {
            clearTimers();
            setOpenWithNotify(true);
          }
        }}
        onKeyDown={(e) => {
          if (item.disabled) return;
          if (
            e.key === 'Enter' ||
            e.key === ' ' ||
            (placement === 'right-start' && e.key === 'ArrowRight') ||
            (placement === 'bottom-start' && e.key === 'ArrowDown')
          ) {
            e.preventDefault();
            e.stopPropagation();
            setOpenWithNotify(true);
          } else if (e.key === 'Escape' && open) {
            e.preventDefault();
            e.stopPropagation();
            closeImmediately();
          }
        }}
        sx={
          isRootHorizontal
            ? {
                position: 'relative',
                height: 46,
                px: isOverflowTrigger ? 1.15 : 1.35,
                py: 0,
                borderRadius: 0,
                whiteSpace: 'nowrap',
                color: item.disabled
                  ? triggerPalette.disabledText
                  : hasSelectedDescendant || open
                    ? triggerPalette.ancestorSelectedText
                    : triggerPalette.text,
                fontWeight: hasSelectedDescendant ? 600 : 500,
                transition: 'color 140ms ease',
                '&::after': {
                  content: '""',
                  position: 'absolute',
                  left: 12,
                  right: 12,
                  bottom: 0,
                  height: '2px',
                  bgcolor:
                    hasSelectedDescendant || open
                      ? triggerPalette.activeIndicator
                      : 'transparent',
                  transition: 'background-color 160ms ease',
                },
                '&:hover': item.disabled
                  ? undefined
                  : {
                      bgcolor: 'transparent',
                      color:
                        shared.theme === 'dark'
                          ? '#FFFFFF'
                          : triggerPalette.ancestorSelectedText,
                      '&::after': {
                        bgcolor: triggerPalette.activeIndicator,
                      },
                    },
              }
            : {
                mx: 0.75,
                my: 0.25,
                px: isCollapsedRail ? 0 : 1.5,
                py: 0.9,
                minHeight: 40,
                borderRadius: '6px',
                justifyContent: isCollapsedRail ? 'center' : 'flex-start',
                color: item.disabled
                  ? triggerPalette.disabledText
                  : hasSelectedDescendant || open
                    ? triggerPalette.ancestorSelectedText
                    : triggerPalette.text,
                bgcolor:
                  isCollapsedRail && hasSelectedDescendant
                    ? triggerPalette.itemSelectedBg
                    : 'transparent',
                transition: 'background-color 140ms ease, color 140ms ease',
                '&:hover': item.disabled
                  ? undefined
                  : {
                      bgcolor: triggerPalette.itemHoverBg,
                      color: triggerPalette.textHover,
                    },
              }
        }
      >
        {customTriggerContent ?? (
          <>
            {item.icon && (
              <ListItemIcon
                sx={{
                  minWidth: isCollapsedRail ? 'auto' : 28,
                  color: 'inherit',
                  justifyContent: 'center',
                  '& svg': { fontSize: isCollapsedRail ? 20 : 18 },
                }}
              >
                {item.icon}
              </ListItemIcon>
            )}
            {!isCollapsedRail && (
              <ListItemText
                primary={item.label}
                slotProps={{
                  primary: {
                    sx: {
                      fontSize: '0.875rem',
                      fontWeight: hasSelectedDescendant ? 600 : 500,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    },
                  },
                }}
              />
            )}
            {!isCollapsedRail && (
              <Box
                component="span"
                sx={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  ml: isRootHorizontal ? 0.25 : 1,
                  color: 'inherit',
                }}
              >
                {renderExpandChevron(
                  shared.expandIcon,
                  {
                    isOpen: open,
                    isSubMenu: true,
                    disabled: item.disabled,
                    mode,
                  },
                  isRootHorizontal,
                )}
              </Box>
            )}
          </>
        )}
      </ListItemButton>

      <Popper
        open={open && Boolean(anchorEl)}
        anchorEl={anchorEl}
        placement={placement}
        transition
        modifiers={popperModifiers}
        sx={POPPER_SX}
      >
        {({ TransitionProps }) => (
          <Grow
            {...TransitionProps}
            timeout={{ enter: 160, exit: 110 }}
            style={{ transformOrigin: 'top left' }}
          >
            <div>
              <ClickAwayListener
                onClickAway={(ev) => {
                  const target = ev.target;
                  if (
                    anchorRef.current &&
                    target instanceof Node &&
                    anchorRef.current.contains(target)
                  ) {
                    return;
                  }
                  if (
                    target instanceof Element &&
                    target.closest(
                      `[data-nav-menu-popup-ancestors~="${selfToken}"]`,
                    )
                  ) {
                    return;
                  }
                  closeImmediately();
                }}
              >
                <Paper
                  elevation={0}
                  data-nav-menu-popup-ancestors={popupAncestorsAttr}
                  className={item.popupClassName}
                  onMouseEnter={isHoverMode ? scheduleOpen : undefined}
                  onMouseLeave={isHoverMode ? scheduleClose : undefined}
                  onKeyDown={(e) => {
                    if (
                      e.key === 'Escape' ||
                      (placement === 'right-start' && e.key === 'ArrowLeft')
                    ) {
                      e.preventDefault();
                      e.stopPropagation();
                      closeImmediately();
                      focusTrigger();
                      return;
                    }
                    if (
                      e.key === 'ArrowDown' ||
                      e.key === 'ArrowUp' ||
                      e.key === 'Home' ||
                      e.key === 'End'
                    ) {
                      const menuRoot = e.currentTarget;
                      const menuEls = Array.from(
                        menuRoot.querySelectorAll<HTMLElement>(
                          '[role="menuitem"][data-menu-key]',
                        ),
                      );
                      const disabledKeys = new Set<string>();
                      const orderedKeys: string[] = [];
                      for (let i = 0; i < menuEls.length; i += 1) {
                        const key = menuEls[i].getAttribute('data-menu-key');
                        if (!key) continue;
                        orderedKeys.push(key);
                        if (
                          menuEls[i].getAttribute('aria-disabled') === 'true' ||
                          menuEls[i].hasAttribute('disabled')
                        ) {
                          disabledKeys.add(key);
                        }
                      }
                      const activeKey =
                        document.activeElement?.getAttribute('data-menu-key') ??
                        null;
                      const dir =
                        e.key === 'Home'
                          ? 'first'
                          : e.key === 'End'
                            ? 'last'
                            : e.key === 'ArrowDown'
                              ? 'next'
                              : 'prev';
                      const targetKey = getNextFocusableKey(
                        orderedKeys,
                        disabledKeys,
                        activeKey,
                        dir,
                      );
                      if (!targetKey) return;
                      const targetEl = menuEls.find(
                        (el) => el.getAttribute('data-menu-key') === targetKey,
                      );
                      if (targetEl) {
                        e.preventDefault();
                        e.stopPropagation();
                        targetEl.focus();
                      }
                    }
                  }}
                  sx={{
                    minWidth: 184,
                    maxWidth: 280,
                    py: 0.75,
                    borderRadius: '8px',
                    bgcolor: palette.popupBg,
                    border: `1px solid ${palette.borderColor}`,
                    boxShadow: palette.popupShadow,
                  }}
                >
                  <List
                    component="div"
                    role="menu"
                    aria-label={
                      typeof item.label === 'string' ? item.label : item.key
                    }
                    disablePadding
                  >
                    {renderPopupItems(item.children, 1)}
                  </List>
                </Paper>
              </ClickAwayListener>
            </div>
          </Grow>
        )}
      </Popper>
    </Box>
  );
});
NavMenuPopupSubMenu.displayName = 'NavMenuPopupSubMenu';

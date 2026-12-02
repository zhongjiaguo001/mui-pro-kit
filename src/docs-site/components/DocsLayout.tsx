import React, { useEffect, useState } from 'react';
import {
  Box,
  Drawer,
  IconButton,
  Tooltip,
  Typography,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import MenuIcon from '@mui/icons-material/Menu';
import SearchIcon from '@mui/icons-material/Search';
import LightModeOutlinedIcon from '@mui/icons-material/LightModeOutlined';
import DarkModeOutlinedIcon from '@mui/icons-material/DarkModeOutlined';
import GitHubIcon from '@mui/icons-material/GitHub';
import CloseIcon from '@mui/icons-material/Close';
import { MUI_ACCENT_PRESETS } from '../../theme';
import { useDocsTheme } from '../themeContext';
import {
  DOCS_NAV_GROUPS,
  GITHUB_REPO_URL,
  PACKAGE_VERSION,
  type DocsRouteId,
} from '../navigation';
import { QuickSearchDialog } from './QuickSearchDialog';

export interface DocsLayoutProps {
  activeRoute: DocsRouteId;
  onNavigate: (routeId: DocsRouteId, sectionId?: string) => void;
  children: React.ReactNode;
}

const BrandMark: React.FC<{ color: string }> = ({ color }) => (
  <svg
    width="22"
    height="22"
    viewBox="0 0 24 24"
    fill="none"
    aria-hidden="true"
  >
    <rect
      x="2.5"
      y="2.5"
      width="8.5"
      height="8.5"
      rx="2"
      fill={color}
    />
    <rect
      x="13"
      y="2.5"
      width="8.5"
      height="8.5"
      rx="2"
      stroke={color}
      strokeWidth="2"
    />
    <rect
      x="2.5"
      y="13"
      width="8.5"
      height="8.5"
      rx="2"
      stroke={color}
      strokeWidth="2"
    />
    <rect
      x="13"
      y="13"
      width="8.5"
      height="8.5"
      rx="2"
      fill={color}
      fillOpacity="0.32"
      stroke={color}
      strokeWidth="2"
    />
  </svg>
);

const TOP_LINKS: { label: string; routeId: DocsRouteId; match: DocsRouteId[] }[] = [
  { label: '首页', routeId: 'home', match: ['home'] },
  { label: '快速开始', routeId: 'getting-started', match: ['getting-started'] },
  {
    label: '组件文档',
    routeId: 'data-grid',
    match: ['data-grid', 'date-picker', 'message', 'nav-menu', 'splitter', 'select', 'tree'],
  },
  {
    label: '综合演练场',
    routeId: 'workbench',
    match: ['workbench', 'labs'],
  },
  { label: '源码架构', routeId: 'architecture', match: ['architecture'] },
];

export const DocsLayout: React.FC<DocsLayoutProps> = ({
  activeRoute,
  onNavigate,
  children,
}) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const { mode, accent, toggleMode, setAccent } = useDocsTheme();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const showSidebar = activeRoute !== 'home';
  const borderColor = isDark ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0';
  const surfaceBg = isDark ? '#0F141B' : '#F8FAFC';
  const headerBg = isDark
    ? 'rgba(15, 20, 27, 0.92)'
    : 'rgba(255, 255, 255, 0.94)';

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleNavClick = (routeId: DocsRouteId, sectionId?: string) => {
    setMobileNavOpen(false);
    onNavigate(routeId, sectionId);
  };

  const sidebarContent = (
    <Box
      component="nav"
      aria-label="组件文档侧边导航"
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: 2.5,
        py: 2.5,
        px: 1.5,
      }}
    >
      {DOCS_NAV_GROUPS.map((group) => (
        <Box key={group.key}>
          <Typography
            sx={{
              px: 1.5,
              mb: 0.75,
              fontSize: '0.73rem',
              fontWeight: 600,
              color: theme.palette.text.secondary,
              letterSpacing: '0.02em',
            }}
          >
            {group.label}
          </Typography>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.35 }}>
            {group.items.map((item) => {
              const active = activeRoute === item.id;
              return (
                <Box
                  key={item.id}
                  component="button"
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  aria-current={active ? 'page' : undefined}
                  sx={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 1,
                    px: 1.5,
                    py: 0.85,
                    borderRadius: '7px',
                    border: 'none',
                    cursor: 'pointer',
                    textAlign: 'left',
                    fontFamily: 'inherit',
                    bgcolor: active
                      ? alpha(theme.palette.primary.main, isDark ? 0.16 : 0.09)
                      : 'transparent',
                    color: active
                      ? theme.palette.primary.main
                      : theme.palette.text.primary,
                    transition: 'background-color 130ms ease, color 130ms ease',
                    '&:hover': {
                      bgcolor: active
                        ? alpha(theme.palette.primary.main, isDark ? 0.2 : 0.12)
                        : theme.palette.action.hover,
                    },
                    '&:focus-visible': {
                      outline: `2px solid ${theme.palette.primary.main}`,
                      outlineOffset: -2,
                    },
                  }}
                >
                  <Box sx={{ minWidth: 0 }}>
                    <Typography
                      sx={{
                        fontSize: '0.85rem',
                        fontWeight: active ? 600 : 500,
                        lineHeight: 1.35,
                        color: 'inherit',
                      }}
                    >
                      {item.title}
                    </Typography>
                    {item.group === 'components' && item.subtitle && (
                      <Typography
                        sx={{
                          fontSize: '0.72rem',
                          color: active
                            ? alpha(theme.palette.primary.main, 0.85)
                            : theme.palette.text.secondary,
                          lineHeight: 1.3,
                          mt: 0.15,
                        }}
                      >
                        {item.subtitle}
                      </Typography>
                    )}
                  </Box>
                  {item.badge && (
                    <Box
                      component="span"
                      className="font-mono-tabular"
                      sx={{
                        px: 0.7,
                        py: 0.15,
                        borderRadius: '4px',
                        fontSize: '0.68rem',
                        fontWeight: 600,
                        flexShrink: 0,
                        color: active
                          ? theme.palette.primary.main
                          : theme.palette.text.secondary,
                        bgcolor: active
                          ? alpha(theme.palette.primary.main, isDark ? 0.2 : 0.12)
                          : isDark
                            ? 'rgba(148, 163, 184, 0.12)'
                            : 'rgba(15, 23, 42, 0.055)',
                      }}
                    >
                      {item.badge}
                    </Box>
                  )}
                </Box>
              );
            })}
          </Box>
        </Box>
      ))}
    </Box>
  );

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        flexDirection: 'column',
        bgcolor: surfaceBg,
        color: theme.palette.text.primary,
      }}
    >
      {/* Sticky Official Docs Masthead */}
      <Box
        component="header"
        sx={{
          position: 'sticky',
          top: 0,
          zIndex: 30,
          height: 58,
          bgcolor: headerBg,
          backdropFilter: 'blur(10px)',
          borderBottom: `1px solid ${borderColor}`,
        }}
      >
        <Box
          sx={{
            maxWidth: 1600,
            height: '100%',
            mx: 'auto',
            px: { xs: 1.5, sm: 2.5, lg: 3 },
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 2,
          }}
        >
          {/* Left: Mobile drawer trigger + Brand + Top Nav */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1, md: 3 }, minWidth: 0 }}>
            <IconButton
              size="small"
              onClick={() => setMobileNavOpen(true)}
              aria-label="打开导航菜单"
              sx={{
                display: { xs: 'inline-flex', lg: 'none' },
                color: theme.palette.text.primary,
              }}
            >
              <MenuIcon fontSize="small" />
            </IconButton>

            <Box
              component="a"
              href="#/"
              onClick={(e) => {
                e.preventDefault();
                handleNavClick('home');
              }}
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 1.1,
                textDecoration: 'none',
                color: theme.palette.text.primary,
                flexShrink: 0,
              }}
            >
              <BrandMark color={theme.palette.primary.main} />
              <Typography
                sx={{
                  fontSize: '0.98rem',
                  fontWeight: 700,
                  letterSpacing: '-0.02em',
                  color: theme.palette.text.primary,
                }}
              >
                mui-pro-kit
              </Typography>
              <Box
                component="span"
                className="font-mono-tabular"
                sx={{
                  display: { xs: 'none', sm: 'inline-flex' },
                  px: 0.75,
                  py: 0.15,
                  borderRadius: '5px',
                  fontSize: '0.7rem',
                  fontWeight: 600,
                  color: theme.palette.primary.main,
                  bgcolor: alpha(theme.palette.primary.main, isDark ? 0.16 : 0.09),
                }}
              >
                v{PACKAGE_VERSION}
              </Box>
            </Box>

            <Box
              component="nav"
              aria-label="主导航"
              sx={{
                display: { xs: 'none', md: 'flex' },
                alignItems: 'center',
                gap: 0.5,
              }}
            >
              {TOP_LINKS.map((link) => {
                const active = link.match.includes(activeRoute);
                return (
                  <Box
                    key={link.routeId}
                    component="button"
                    type="button"
                    onClick={() => handleNavClick(link.routeId)}
                    aria-current={active ? 'page' : undefined}
                    sx={{
                      px: 1.4,
                      py: 0.7,
                      border: 'none',
                      borderRadius: '6px',
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                      fontSize: '0.855rem',
                      fontWeight: active ? 600 : 500,
                      whiteSpace: 'nowrap',
                      color: active
                        ? theme.palette.primary.main
                        : theme.palette.text.secondary,
                      bgcolor: active
                        ? alpha(theme.palette.primary.main, isDark ? 0.14 : 0.08)
                        : 'transparent',
                      transition: 'color 130ms ease, background-color 130ms ease',
                      '&:hover': {
                        color: active
                          ? theme.palette.primary.main
                          : theme.palette.text.primary,
                        bgcolor: active
                          ? alpha(theme.palette.primary.main, isDark ? 0.18 : 0.1)
                          : theme.palette.action.hover,
                      },
                    }}
                  >
                    {link.label}
                  </Box>
                );
              })}
            </Box>
          </Box>

          {/* Right: Quick Search + Theme Accent Dots + Dark/Light + GitHub */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 0.5, sm: 1 } }}>
            <Box
              component="button"
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="搜索文档 (Ctrl+K)"
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 1,
                height: 34,
                px: { xs: 1, sm: 1.35 },
                borderRadius: '7px',
                border: `1px solid ${borderColor}`,
                bgcolor: isDark ? '#141B24' : '#F8FAFC',
                color: theme.palette.text.secondary,
                cursor: 'pointer',
                fontFamily: 'inherit',
                fontSize: '0.8rem',
                transition: 'border-color 130ms ease, color 130ms ease',
                '&:hover': {
                  borderColor: theme.palette.primary.main,
                  color: theme.palette.text.primary,
                },
              }}
            >
              <SearchIcon sx={{ fontSize: 16 }} />
              <Box
                component="span"
                sx={{ display: { xs: 'none', sm: 'inline' } }}
              >
                搜索组件 / API
              </Box>
              <Box
                component="kbd"
                className="font-mono-tabular"
                sx={{
                  display: { xs: 'none', lg: 'inline-flex' },
                  ml: 1,
                  px: 0.65,
                  py: 0.1,
                  borderRadius: '4px',
                  fontSize: '0.68rem',
                  border: `1px solid ${borderColor}`,
                  bgcolor: theme.palette.background.paper,
                }}
              >
                Ctrl K
              </Box>
            </Box>

            {/* Accent Color Swatches (syncs entire site + all MUI components!) */}
            <Box
              role="group"
              aria-label="切换 MUI 主题主色"
              sx={{
                display: { xs: 'none', sm: 'inline-flex' },
                alignItems: 'center',
                gap: 0.6,
                px: 1,
                height: 34,
                borderRadius: '7px',
                border: `1px solid ${borderColor}`,
                bgcolor: isDark ? '#141B24' : '#F8FAFC',
              }}
            >
              {MUI_ACCENT_PRESETS.map((preset) => {
                const selected = accent === preset.key;
                const swatchColor = isDark ? preset.dark.main : preset.light.main;
                return (
                  <Tooltip key={preset.key} title={`主题色：${preset.label}`}>
                    <Box
                      component="button"
                      type="button"
                      aria-label={`切换主题色为${preset.label}`}
                      aria-pressed={selected}
                      onClick={() => setAccent(preset.key)}
                      sx={{
                        width: 15,
                        height: 15,
                        p: 0,
                        borderRadius: '50%',
                        cursor: 'pointer',
                        bgcolor: swatchColor,
                        border: selected
                          ? `2px solid ${theme.palette.text.primary}`
                          : '2px solid transparent',
                        outline: selected
                          ? `2px solid ${alpha(swatchColor, 0.35)}`
                          : 'none',
                        transition: 'transform 120ms ease',
                        '&:hover': {
                          transform: 'scale(1.16)',
                        },
                      }}
                    />
                  </Tooltip>
                );
              })}
            </Box>

            <Tooltip title={mode === 'dark' ? '切换浅色主题' : '切换暗色主题'}>
              <IconButton
                size="small"
                onClick={toggleMode}
                aria-label={mode === 'dark' ? '切换浅色主题' : '切换暗色主题'}
                sx={{
                  width: 34,
                  height: 34,
                  borderRadius: '7px',
                  border: `1px solid ${borderColor}`,
                  color: theme.palette.text.primary,
                }}
              >
                {mode === 'dark' ? (
                  <LightModeOutlinedIcon sx={{ fontSize: 18 }} />
                ) : (
                  <DarkModeOutlinedIcon sx={{ fontSize: 18 }} />
                )}
              </IconButton>
            </Tooltip>

            <Tooltip title="GitHub 仓库">
              <IconButton
                component="a"
                href={GITHUB_REPO_URL}
                target="_blank"
                rel="noopener noreferrer"
                size="small"
                aria-label="访问 GitHub 仓库"
                sx={{
                  width: 34,
                  height: 34,
                  borderRadius: '7px',
                  border: `1px solid ${borderColor}`,
                  color: theme.palette.text.primary,
                }}
              >
                <GitHubIcon sx={{ fontSize: 18 }} />
              </IconButton>
            </Tooltip>
          </Box>
        </Box>
      </Box>

      {/* Body Shell: Optional Persistent Left Rail + Main Outlet */}
      <Box
        sx={{
          flex: 1,
          width: '100%',
          maxWidth: showSidebar ? 1600 : 1280,
          mx: 'auto',
          display: 'flex',
          alignItems: 'stretch',
        }}
      >
        {showSidebar && (
          <Box
            component="aside"
            sx={{
              display: { xs: 'none', lg: 'block' },
              width: 248,
              flexShrink: 0,
              borderRight: `1px solid ${borderColor}`,
              bgcolor: isDark ? '#111720' : '#FFFFFF',
            }}
          >
            <Box
              sx={{
                position: 'sticky',
                top: 58,
                maxHeight: 'calc(100vh - 58px)',
                overflowY: 'auto',
              }}
            >
              {sidebarContent}
            </Box>
          </Box>
        )}

        <Box
          component="main"
          sx={{
            flex: 1,
            minWidth: 0,
            px: { xs: 2, sm: 3, md: 4.5 },
            py: showSidebar ? { xs: 3, md: 4 } : { xs: 3, md: 5 },
          }}
        >
          {children}
        </Box>
      </Box>

      {/* Mobile Navigation Drawer */}
      <Drawer
        anchor="left"
        open={mobileNavOpen}
        onClose={() => setMobileNavOpen(false)}
        slotProps={{
          paper: {
            sx: {
              width: 272,
              bgcolor: isDark ? '#111720' : '#FFFFFF',
            },
          },
        }}
      >
        <Box
          sx={{
            px: 2,
            height: 58,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: `1px solid ${borderColor}`,
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <BrandMark color={theme.palette.primary.main} />
            <Typography sx={{ fontWeight: 700, fontSize: '0.95rem' }}>
              mui-pro-kit
            </Typography>
          </Box>
          <IconButton
            size="small"
            onClick={() => setMobileNavOpen(false)}
            aria-label="关闭导航抽屉"
          >
            <CloseIcon fontSize="small" />
          </IconButton>
        </Box>
        {sidebarContent}
      </Drawer>

      {/* Quick Search Palette */}
      <QuickSearchDialog
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        onSelect={handleNavClick}
      />
    </Box>
  );
};

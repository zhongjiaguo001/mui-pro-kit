import React, { useEffect, useState } from 'react';
import { Box, Button, Divider, IconButton, Tooltip, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import ContentCopyOutlinedIcon from '@mui/icons-material/ContentCopyOutlined';
import CheckIcon from '@mui/icons-material/Check';
import {
  getAdjacentNavItems,
  type DocsRouteId,
} from '../navigation';

export interface TocItem {
  id: string;
  label: string;
  level?: 2 | 3;
}

export interface DocPageShellProps {
  routeId: DocsRouteId;
  title: string;
  description: string;
  importStatement?: string;
  headerAction?: React.ReactNode;
  toc?: TocItem[];
  onNavigate: (routeId: DocsRouteId) => void;
  /** Full-width mode for wide playgrounds like the Enterprise Orders Workbench */
  wide?: boolean;
  children: React.ReactNode;
}

export const DocPageShell: React.FC<DocPageShellProps> = ({
  routeId,
  title,
  description,
  importStatement,
  headerAction,
  toc = [],
  onNavigate,
  wide = false,
  children,
}) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const [activeTocId, setActiveTocId] = useState<string>(toc[0]?.id ?? '');
  const [copiedImport, setCopiedImport] = useState(false);

  const borderColor = isDark ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0';
  const { prev, next } = getAdjacentNavItems(routeId);

  useEffect(() => {
    setActiveTocId(toc[0]?.id ?? '');
    if (toc.length === 0) return;

    const elements = toc
      .map((item) => document.getElementById(item.id))
      .filter((el): el is HTMLElement => Boolean(el));

    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target.id) {
          setActiveTocId(visible[0].target.id);
        }
      },
      {
        rootMargin: '-84px 0px -65% 0px',
        threshold: [0, 0.1],
      },
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [toc, routeId]);

  const handleTocClick = (id: string) => {
    setActiveTocId(id);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleCopyImport = async () => {
    if (!importStatement) return;
    try {
      await navigator.clipboard.writeText(importStatement);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = importStatement;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedImport(true);
    window.setTimeout(() => setCopiedImport(false), 1800);
  };

  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'flex-start',
        gap: { xs: 0, lg: 3.5, xl: 4 },
        width: '100%',
        maxWidth: wide ? 1480 : 1220,
        mx: 'auto',
      }}
    >
      {/* Main Reading & Interactive Column */}
      <Box
        component="article"
        sx={{
          flex: 1,
          minWidth: 0,
          maxWidth: wide ? '100%' : 920,
        }}
      >
        {/* Document Header */}
        <Box
          sx={{
            pb: 3,
            mb: 3.5,
            borderBottom: `1px solid ${borderColor}`,
          }}
        >
          <Box
            sx={{
              display: 'flex',
              alignItems: { xs: 'flex-start', md: 'center' },
              justifyContent: 'space-between',
              flexDirection: { xs: 'column', md: 'row' },
              gap: 2,
            }}
          >
            <Typography
              component="h1"
              sx={{
                fontSize: { xs: '1.6rem', sm: '1.9rem' },
                fontWeight: 700,
                letterSpacing: '-0.025em',
                color: theme.palette.text.primary,
                lineHeight: 1.25,
              }}
            >
              {title}
            </Typography>
            {headerAction && <Box sx={{ flexShrink: 0 }}>{headerAction}</Box>}
          </Box>

          <Typography
            sx={{
              mt: 1.25,
              fontSize: '0.94rem',
              lineHeight: 1.72,
              color: theme.palette.text.secondary,
              maxWidth: '72ch',
            }}
          >
            {description}
          </Typography>

          {importStatement && (
            <Box
              sx={{
                mt: 2,
                px: 1.5,
                py: 0.75,
                borderRadius: '8px',
                border: `1px solid ${borderColor}`,
                bgcolor: isDark ? '#0D1117' : '#F8FAFC',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 1.25,
                maxWidth: '100%',
              }}
            >
              <Box
                component="code"
                className="font-mono-tabular"
                sx={{
                  fontSize: '0.8rem',
                  color: theme.palette.text.primary,
                  overflowX: 'auto',
                  whiteSpace: 'nowrap',
                }}
              >
                {importStatement}
              </Box>
              <Tooltip title={copiedImport ? '已复制引入语句' : '复制引入语句'}>
                <IconButton
                  size="small"
                  onClick={handleCopyImport}
                  aria-label="复制引入语句"
                  sx={{
                    p: 0.45,
                    color: copiedImport
                      ? theme.palette.success.main
                      : theme.palette.text.secondary,
                  }}
                >
                  {copiedImport ? (
                    <CheckIcon sx={{ fontSize: 15 }} />
                  ) : (
                    <ContentCopyOutlinedIcon sx={{ fontSize: 15 }} />
                  )}
                </IconButton>
              </Tooltip>
            </Box>
          )}
        </Box>

        {/* Body Content */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3.5 }}>
          {children}
        </Box>

        {/* Previous / Next Navigation Footer */}
        {(prev || next) && (
          <Box sx={{ mt: 6 }}>
            <Divider sx={{ borderColor, mb: 3 }} />
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                gap: 2,
              }}
            >
              <Box>
                {prev && (
                  <Button
                    variant="outlined"
                    onClick={() => onNavigate(prev.id)}
                    startIcon={<ArrowBackIcon sx={{ fontSize: 16 }} />}
                    sx={{
                      width: '100%',
                      justifyContent: 'flex-start',
                      py: 1.4,
                      px: 2,
                      borderColor,
                      color: theme.palette.text.primary,
                      textAlign: 'left',
                      '&:hover': {
                        borderColor: theme.palette.primary.main,
                        bgcolor: alpha(theme.palette.primary.main, 0.04),
                      },
                    }}
                  >
                    <Box sx={{ ml: 0.5, minWidth: 0 }}>
                      <Typography
                        sx={{
                          fontSize: '0.72rem',
                          color: theme.palette.text.secondary,
                          lineHeight: 1.2,
                        }}
                      >
                        上一篇
                      </Typography>
                      <Typography
                        sx={{
                          fontSize: '0.88rem',
                          fontWeight: 600,
                          color: theme.palette.text.primary,
                          mt: 0.25,
                        }}
                      >
                        {prev.title}
                      </Typography>
                    </Box>
                  </Button>
                )}
              </Box>

              <Box>
                {next && (
                  <Button
                    variant="outlined"
                    onClick={() => onNavigate(next.id)}
                    endIcon={<ArrowForwardIcon sx={{ fontSize: 16 }} />}
                    sx={{
                      width: '100%',
                      justifyContent: 'flex-end',
                      py: 1.4,
                      px: 2,
                      borderColor,
                      color: theme.palette.text.primary,
                      textAlign: 'right',
                      '&:hover': {
                        borderColor: theme.palette.primary.main,
                        bgcolor: alpha(theme.palette.primary.main, 0.04),
                      },
                    }}
                  >
                    <Box sx={{ mr: 0.5, minWidth: 0 }}>
                      <Typography
                        sx={{
                          fontSize: '0.72rem',
                          color: theme.palette.text.secondary,
                          lineHeight: 1.2,
                        }}
                      >
                        下一篇
                      </Typography>
                      <Typography
                        sx={{
                          fontSize: '0.88rem',
                          fontWeight: 600,
                          color: theme.palette.text.primary,
                          mt: 0.25,
                        }}
                      >
                        {next.title}
                      </Typography>
                    </Box>
                  </Button>
                )}
              </Box>
            </Box>
          </Box>
        )}
      </Box>

      {/* Right Sticky On-This-Page TOC */}
      {toc.length > 0 && !wide && (
        <Box
          component="aside"
          aria-label="页面目录"
          sx={{
            display: { xs: 'none', lg: 'block' },
            width: 196,
            flexShrink: 0,
            position: 'sticky',
            top: 82,
            maxHeight: 'calc(100vh - 104px)',
            overflowY: 'auto',
          }}
        >
          <Typography
            sx={{
              fontSize: '0.74rem',
              fontWeight: 600,
              color: theme.palette.text.secondary,
              letterSpacing: '0.02em',
              mb: 1.25,
              pl: 1.25,
            }}
          >
            本页目录
          </Typography>
          <Box
            component="nav"
            sx={{
              display: 'flex',
              flexDirection: 'column',
              borderLeft: `1px solid ${borderColor}`,
            }}
          >
            {toc.map((item) => {
              const active = activeTocId === item.id;
              return (
                <Box
                  key={item.id}
                  component="button"
                  type="button"
                  onClick={() => handleTocClick(item.id)}
                  sx={{
                    background: 'none',
                    border: 'none',
                    textAlign: 'left',
                    cursor: 'pointer',
                    fontFamily: 'inherit',
                    py: 0.55,
                    pl: item.level === 3 ? 2.5 : 1.5,
                    pr: 1,
                    ml: '-1px',
                    borderLeft: active
                      ? `1px solid ${theme.palette.primary.main}`
                      : '1px solid transparent',
                    fontSize: '0.79rem',
                    fontWeight: active ? 600 : 400,
                    lineHeight: 1.45,
                    color: active
                      ? theme.palette.primary.main
                      : theme.palette.text.secondary,
                    transition: 'color 130ms ease, border-color 130ms ease',
                    '&:hover': {
                      color: theme.palette.text.primary,
                    },
                  }}
                >
                  {item.label}
                </Box>
              );
            })}
          </Box>
        </Box>
      )}
    </Box>
  );
};

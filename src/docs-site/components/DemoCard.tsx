import React, { useState } from 'react';
import { Box, Collapse, IconButton, Tooltip, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import CodeIcon from '@mui/icons-material/Code';
import ContentCopyOutlinedIcon from '@mui/icons-material/ContentCopyOutlined';
import CheckIcon from '@mui/icons-material/Check';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import { CodeBlock } from './CodeBlock';

export interface DemoCardProps {
  id: string;
  title: string;
  description: React.ReactNode;
  code: string;
  children: React.ReactNode;
  /** Subtle surface contrast behind preview canvas for card-like or bordered components */
  previewSurface?: 'paper' | 'subtle';
  /** Allow flushing preview (e.g. full-bleed DataGridPro) */
  previewPadding?: number | string;
  /** Expand source code by default */
  defaultExpanded?: boolean;
  /** Optional toolbar slot rendered beside title actions */
  extraActions?: React.ReactNode;
  /** Optional reset handler */
  onReset?: () => void;
}

export const DemoCard: React.FC<DemoCardProps> = ({
  id,
  title,
  description,
  code,
  children,
  previewSurface = 'paper',
  previewPadding,
  defaultExpanded = false,
  extraActions,
  onReset,
}) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const [codeOpen, setCodeOpen] = useState(defaultExpanded);
  const [copied, setCopied] = useState(false);

  const borderColor = isDark ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0';
  const canvasBg =
    previewSurface === 'subtle'
      ? isDark
        ? '#121821'
        : '#F8FAFC'
      : theme.palette.background.paper;

  const handleCopy = async () => {
    const clean = code.trim();
    try {
      await navigator.clipboard.writeText(clean);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = clean;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <Box
      component="section"
      id={id}
      className="docs-anchor-target"
      sx={{
        border: `1px solid ${borderColor}`,
        borderRadius: '10px',
        bgcolor: theme.palette.background.paper,
        transition: 'border-color 160ms ease',
      }}
    >
      {/* Live Interactive Preview Stage */}
      <Box
        sx={{
          p: previewPadding ?? { xs: 2, sm: 3 },
          bgcolor: canvasBg,
          borderTopLeftRadius: '9px',
          borderTopRightRadius: '9px',
          borderBottom: `1px solid ${borderColor}`,
          position: 'relative',
          overflow: 'visible',
        }}
      >
        {children}
      </Box>

      {/* Scenario Title, Explanation & Code Actions */}
      <Box
        sx={{
          px: { xs: 2, sm: 2.5 },
          py: 1.75,
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: 2,
          flexWrap: 'wrap',
        }}
      >
        <Box sx={{ minWidth: 0, flex: '1 1 320px' }}>
          <Typography
            component="h3"
            sx={{
              fontSize: '0.96rem',
              fontWeight: 600,
              color: theme.palette.text.primary,
              letterSpacing: '-0.01em',
              lineHeight: 1.4,
            }}
          >
            {title}
          </Typography>
          <Typography
            component="div"
            sx={{
              mt: 0.5,
              fontSize: '0.845rem',
              lineHeight: 1.65,
              color: theme.palette.text.secondary,
              maxWidth: '72ch',
              '& code': {
                fontFamily: "'JetBrains Mono', ui-monospace, monospace",
                fontSize: '0.78rem',
                px: 0.6,
                py: 0.15,
                borderRadius: '4px',
                bgcolor: isDark
                  ? 'rgba(148, 163, 184, 0.14)'
                  : 'rgba(15, 23, 42, 0.06)',
                color: theme.palette.text.primary,
              },
            }}
          >
            {description}
          </Typography>
        </Box>

        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 0.5,
            flexShrink: 0,
            pt: 0.15,
          }}
        >
          {extraActions}

          {onReset && (
            <Tooltip title="重置示例状态">
              <IconButton
                size="small"
                onClick={onReset}
                aria-label="重置示例状态"
                sx={{
                  color: theme.palette.text.secondary,
                  border: `1px solid transparent`,
                  '&:hover': {
                    color: theme.palette.text.primary,
                    bgcolor: theme.palette.action.hover,
                  },
                }}
              >
                <RestartAltIcon sx={{ fontSize: 17 }} />
              </IconButton>
            </Tooltip>
          )}

          <Tooltip title={copied ? '已复制源码' : '复制代码'}>
            <IconButton
              size="small"
              onClick={handleCopy}
              aria-label="复制示例代码"
              sx={{
                color: copied
                  ? theme.palette.success.main
                  : theme.palette.text.secondary,
                border: `1px solid transparent`,
                '&:hover': {
                  color: copied
                    ? theme.palette.success.main
                    : theme.palette.text.primary,
                  bgcolor: theme.palette.action.hover,
                },
              }}
            >
              {copied ? (
                <CheckIcon sx={{ fontSize: 16 }} />
              ) : (
                <ContentCopyOutlinedIcon sx={{ fontSize: 16 }} />
              )}
            </IconButton>
          </Tooltip>

          <Tooltip title={codeOpen ? '收起代码' : '展开代码'}>
            <IconButton
              size="small"
              onClick={() => setCodeOpen((prev) => !prev)}
              aria-label={codeOpen ? '收起示例代码' : '展开示例代码'}
              aria-expanded={codeOpen}
              sx={{
                color: codeOpen
                  ? theme.palette.primary.main
                  : theme.palette.text.secondary,
                bgcolor: codeOpen
                  ? alpha(theme.palette.primary.main, isDark ? 0.16 : 0.1)
                  : 'transparent',
                border: `1px solid ${
                  codeOpen
                    ? alpha(theme.palette.primary.main, 0.35)
                    : 'transparent'
                }`,
                '&:hover': {
                  bgcolor: codeOpen
                    ? alpha(theme.palette.primary.main, isDark ? 0.22 : 0.14)
                    : theme.palette.action.hover,
                  color: codeOpen
                    ? theme.palette.primary.main
                    : theme.palette.text.primary,
                },
              }}
            >
              <CodeIcon sx={{ fontSize: 17 }} />
            </IconButton>
          </Tooltip>
        </Box>
      </Box>

      {/* Collapsible Source Drawer */}
      <Collapse in={codeOpen} timeout={180} unmountOnExit>
        <Box
          sx={{
            borderTop: `1px solid ${borderColor}`,
            borderBottomLeftRadius: '9px',
            borderBottomRightRadius: '9px',
            overflow: 'hidden',
          }}
        >
          <CodeBlock
            code={code}
            language="tsx"
            borderless
            hideCopyButton
            showLineNumbers
            maxHeight={460}
          />
        </Box>
      </Collapse>
    </Box>
  );
};

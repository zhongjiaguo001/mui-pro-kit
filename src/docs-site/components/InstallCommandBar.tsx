import React, { useState } from 'react';
import { Box, IconButton, Tooltip, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import ContentCopyOutlinedIcon from '@mui/icons-material/ContentCopyOutlined';
import CheckIcon from '@mui/icons-material/Check';
import TerminalOutlinedIcon from '@mui/icons-material/TerminalOutlined';

type PackageManager = 'npm' | 'pnpm' | 'yarn' | 'bun';

const COMMANDS: Record<PackageManager, string> = {
  npm: 'npm install mui-pro-kit @mui/material @mui/icons-material @emotion/react @emotion/styled',
  pnpm: 'pnpm add mui-pro-kit @mui/material @mui/icons-material @emotion/react @emotion/styled',
  yarn: 'yarn add mui-pro-kit @mui/material @mui/icons-material @emotion/react @emotion/styled',
  bun: 'bun add mui-pro-kit @mui/material @mui/icons-material @emotion/react @emotion/styled',
};

const SHORT_COMMANDS: Record<PackageManager, string> = {
  npm: 'npm install mui-pro-kit',
  pnpm: 'pnpm add mui-pro-kit',
  yarn: 'yarn add mui-pro-kit',
  bun: 'bun add mui-pro-kit',
};

export interface InstallCommandBarProps {
  compact?: boolean;
}

export const InstallCommandBar: React.FC<InstallCommandBarProps> = ({
  compact = false,
}) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const [pm, setPm] = useState<PackageManager>('npm');
  const [copied, setCopied] = useState(false);

  const cmd = compact ? SHORT_COMMANDS[pm] : COMMANDS[pm];
  const borderColor = isDark ? 'rgba(148, 163, 184, 0.2)' : '#DCE3EC';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(cmd);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = cmd;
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
      sx={{
        width: '100%',
        minWidth: 0,
        border: `1px solid ${borderColor}`,
        borderRadius: '8px',
        bgcolor: isDark ? '#0D1117' : '#FFFFFF',
        overflow: 'hidden',
      }}
    >
      <Box
        sx={{
          px: 1.25,
          py: 0.6,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          borderBottom: `1px solid ${borderColor}`,
          bgcolor: isDark ? '#131922' : '#F8FAFC',
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <TerminalOutlinedIcon
            sx={{ fontSize: 15, color: theme.palette.text.secondary, mr: 0.5 }}
          />
          {(['npm', 'pnpm', 'yarn', 'bun'] as const).map((item) => {
            const active = pm === item;
            return (
              <Box
                key={item}
                component="button"
                type="button"
                onClick={() => setPm(item)}
                sx={{
                  px: 1.1,
                  py: 0.35,
                  border: 'none',
                  borderRadius: '5px',
                  cursor: 'pointer',
                  fontFamily: "'JetBrains Mono', ui-monospace, monospace",
                  fontSize: '0.74rem',
                  fontWeight: active ? 600 : 500,
                  color: active
                    ? theme.palette.primary.main
                    : theme.palette.text.secondary,
                  bgcolor: active
                    ? alpha(theme.palette.primary.main, isDark ? 0.16 : 0.1)
                    : 'transparent',
                  transition: 'background-color 140ms ease, color 140ms ease',
                  '&:hover': {
                    color: active
                      ? theme.palette.primary.main
                      : theme.palette.text.primary,
                  },
                }}
              >
                {item}
              </Box>
            );
          })}
        </Box>

        <Tooltip title={copied ? '已复制命令' : '复制安装命令'}>
          <IconButton
            size="small"
            onClick={handleCopy}
            aria-label="复制安装命令"
            sx={{
              color: copied
                ? theme.palette.success.main
                : theme.palette.text.secondary,
            }}
          >
            {copied ? (
              <CheckIcon sx={{ fontSize: 15 }} />
            ) : (
              <ContentCopyOutlinedIcon sx={{ fontSize: 15 }} />
            )}
          </IconButton>
        </Tooltip>
      </Box>

      <Box
        sx={{
          px: 1.75,
          py: 1.25,
          overflowX: 'auto',
          display: 'flex',
          alignItems: 'center',
          gap: 1,
        }}
      >
        <Typography
          component="span"
          className="font-mono-tabular"
          sx={{
            fontSize: '0.8rem',
            color: theme.palette.primary.main,
            userSelect: 'none',
          }}
        >
          $
        </Typography>
        <Typography
          component="code"
          className="font-mono-tabular"
          sx={{
            fontSize: '0.82rem',
            color: theme.palette.text.primary,
            whiteSpace: 'nowrap',
          }}
        >
          {cmd}
        </Typography>
      </Box>
    </Box>
  );
};

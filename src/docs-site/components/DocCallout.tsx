import React from 'react';
import { Box, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlined';
import WarningAmberOutlinedIcon from '@mui/icons-material/WarningAmberOutlined';

export interface DocCalloutProps {
  severity?: 'info' | 'tip' | 'warning';
  title: string;
  children: React.ReactNode;
}

export const DocCallout: React.FC<DocCalloutProps> = ({
  severity = 'info',
  title,
  children,
}) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  const toneColor =
    severity === 'tip'
      ? theme.palette.success.main
      : severity === 'warning'
        ? theme.palette.warning.main
        : theme.palette.primary.main;

  const IconComp =
    severity === 'tip'
      ? CheckCircleOutlineIcon
      : severity === 'warning'
        ? WarningAmberOutlinedIcon
        : InfoOutlinedIcon;

  return (
    <Box
      role="note"
      sx={{
        p: 2,
        borderRadius: '8px',
        border: `1px solid ${alpha(toneColor, isDark ? 0.32 : 0.24)}`,
        bgcolor: alpha(toneColor, isDark ? 0.08 : 0.045),
        display: 'flex',
        alignItems: 'flex-start',
        gap: 1.5,
      }}
    >
      <IconComp
        sx={{
          fontSize: 19,
          color: toneColor,
          mt: 0.2,
          flexShrink: 0,
        }}
      />
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Typography
          sx={{
            fontSize: '0.875rem',
            fontWeight: 600,
            color: theme.palette.text.primary,
            mb: 0.4,
          }}
        >
          {title}
        </Typography>
        <Typography
          component="div"
          sx={{
            fontSize: '0.84rem',
            lineHeight: 1.68,
            color: theme.palette.text.secondary,
            '& code': {
              fontFamily: "'JetBrains Mono', ui-monospace, monospace",
              fontSize: '0.78rem',
              px: 0.55,
              py: 0.1,
              borderRadius: '4px',
              bgcolor: isDark
                ? 'rgba(255, 255, 255, 0.08)'
                : 'rgba(15, 23, 42, 0.06)',
              color: theme.palette.text.primary,
            },
          }}
        >
          {children}
        </Typography>
      </Box>
    </Box>
  );
};

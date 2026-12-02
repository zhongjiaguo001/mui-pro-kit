import React from 'react';
import Box from '@mui/material/Box';
import type { SplitterPanelProps } from './types';

/**
 * Declarative panel item used inside `<Splitter>`.
 * Size, min/max, resizable, and collapsible metadata are read by `<Splitter>`.
 */
export const SplitterPanel: React.FC<SplitterPanelProps> = ({
  children,
  className,
  style,
  sx,
  'data-testid': dataTestId,
}) => {
  return (
    <Box
      className={['MuiSplitter-panel-content', className]
        .filter(Boolean)
        .join(' ')}
      style={style}
      sx={sx}
      data-testid={dataTestId}
    >
      {children}
    </Box>
  );
};

SplitterPanel.displayName = 'SplitterPanel';

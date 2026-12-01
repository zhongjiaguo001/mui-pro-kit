import React from 'react';
import {
  Box,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';

export interface ApiRow {
  name: string;
  description: string;
  type: string;
  defaultValue?: string;
  required?: boolean;
}

export interface ApiTableProps {
  id?: string;
  title?: string;
  subtitle?: string;
  rows: ApiRow[];
  firstColumnLabel?: string;
  hideDefaultColumn?: boolean;
}

export const ApiTable: React.FC<ApiTableProps> = ({
  id,
  title,
  subtitle,
  rows,
  firstColumnLabel = '属性',
  hideDefaultColumn = false,
}) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const borderColor = isDark ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0';
  const headBg = isDark ? '#141B24' : '#F8FAFC';

  return (
    <Box id={id} className="docs-anchor-target" sx={{ mt: 2 }}>
      {title && (
        <Typography
          component="h3"
          sx={{
            fontSize: '1.02rem',
            fontWeight: 600,
            color: theme.palette.text.primary,
            mb: subtitle ? 0.4 : 1.25,
          }}
        >
          {title}
        </Typography>
      )}
      {subtitle && (
        <Typography
          sx={{
            fontSize: '0.84rem',
            color: theme.palette.text.secondary,
            mb: 1.5,
            maxWidth: '72ch',
          }}
        >
          {subtitle}
        </Typography>
      )}

      <TableContainer
        sx={{
          border: `1px solid ${borderColor}`,
          borderRadius: '8px',
          bgcolor: theme.palette.background.paper,
          overflowX: 'auto',
        }}
      >
        <Table size="small" aria-label={title ?? 'API 参数说明表'}>
          <TableHead>
            <TableRow sx={{ bgcolor: headBg }}>
              <TableCell
                sx={{
                  fontWeight: 600,
                  fontSize: '0.78rem',
                  color: theme.palette.text.secondary,
                  py: 1.25,
                  borderBottomColor: borderColor,
                  whiteSpace: 'nowrap',
                  minWidth: 168,
                }}
              >
                {firstColumnLabel}
              </TableCell>
              <TableCell
                sx={{
                  fontWeight: 600,
                  fontSize: '0.78rem',
                  color: theme.palette.text.secondary,
                  py: 1.25,
                  borderBottomColor: borderColor,
                  minWidth: 240,
                }}
              >
                说明
              </TableCell>
              <TableCell
                sx={{
                  fontWeight: 600,
                  fontSize: '0.78rem',
                  color: theme.palette.text.secondary,
                  py: 1.25,
                  borderBottomColor: borderColor,
                  minWidth: 190,
                }}
              >
                类型
              </TableCell>
              {!hideDefaultColumn && (
                <TableCell
                  sx={{
                    fontWeight: 600,
                    fontSize: '0.78rem',
                    color: theme.palette.text.secondary,
                    py: 1.25,
                    borderBottomColor: borderColor,
                    whiteSpace: 'nowrap',
                    minWidth: 112,
                  }}
                >
                  默认值
                </TableCell>
              )}
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row) => (
              <TableRow
                key={row.name}
                sx={{
                  '&:last-child td': { borderBottom: 0 },
                  '&:hover': {
                    bgcolor: isDark
                      ? 'rgba(255, 255, 255, 0.02)'
                      : 'rgba(15, 23, 42, 0.018)',
                  },
                }}
              >
                <TableCell
                  sx={{
                    py: 1.25,
                    verticalAlign: 'top',
                    borderBottomColor: borderColor,
                  }}
                >
                  <Box
                    component="code"
                    className="font-mono-tabular"
                    sx={{
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      color: theme.palette.text.primary,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {row.name}
                  </Box>
                  {row.required && (
                    <Box
                      component="span"
                      sx={{
                        ml: 0.75,
                        px: 0.6,
                        py: 0.1,
                        borderRadius: '4px',
                        fontSize: '0.68rem',
                        fontWeight: 600,
                        color: theme.palette.error.main,
                        bgcolor: alpha(theme.palette.error.main, isDark ? 0.18 : 0.09),
                      }}
                    >
                      必填
                    </Box>
                  )}
                </TableCell>
                <TableCell
                  sx={{
                    py: 1.25,
                    verticalAlign: 'top',
                    fontSize: '0.835rem',
                    lineHeight: 1.6,
                    color: theme.palette.text.secondary,
                    borderBottomColor: borderColor,
                  }}
                >
                  {row.description}
                </TableCell>
                <TableCell
                  sx={{
                    py: 1.25,
                    verticalAlign: 'top',
                    borderBottomColor: borderColor,
                  }}
                >
                  <Box
                    component="code"
                    className="font-mono-tabular"
                    sx={{
                      display: 'inline-block',
                      fontSize: '0.76rem',
                      lineHeight: 1.5,
                      px: 0.75,
                      py: 0.25,
                      borderRadius: '4px',
                      color: theme.palette.primary.main,
                      bgcolor: alpha(theme.palette.primary.main, isDark ? 0.12 : 0.07),
                      wordBreak: 'break-word',
                    }}
                  >
                    {row.type}
                  </Box>
                </TableCell>
                {!hideDefaultColumn && (
                  <TableCell
                    sx={{
                      py: 1.25,
                      verticalAlign: 'top',
                      borderBottomColor: borderColor,
                    }}
                  >
                    <Box
                      component="code"
                      className="font-mono-tabular"
                      sx={{
                        fontSize: '0.77rem',
                        color: theme.palette.text.secondary,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {row.defaultValue ?? '—'}
                    </Box>
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </Box>
  );
};

import React, { useMemo } from 'react';
import { Box, IconButton, Tooltip, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import ContentCopyOutlinedIcon from '@mui/icons-material/ContentCopyOutlined';
import CheckIcon from '@mui/icons-material/Check';
import { useCopyToClipboard } from '../hooks/useCopyToClipboard';

export type CodeLanguage = 'tsx' | 'ts' | 'bash' | 'css' | 'markdown';

interface Token {
  type: 'plain' | 'comment' | 'string' | 'keyword' | 'tag' | 'number' | 'type' | 'prop';
  value: string;
}

const TS_KEYWORDS = new Set([
  'import',
  'from',
  'export',
  'default',
  'const',
  'let',
  'var',
  'function',
  'return',
  'interface',
  'type',
  'async',
  'await',
  'if',
  'else',
  'switch',
  'case',
  'break',
  'new',
  'true',
  'false',
  'null',
  'undefined',
  'typeof',
  'as',
  'readonly',
  'try',
  'catch',
  'throw',
]);

const BASH_KEYWORDS = new Set(['npm', 'pnpm', 'yarn', 'bun', 'install', 'add', 'run', 'npx']);

const BASH_TOKEN_REGEX =
  /("[^"]*"|'[^']*'|--?[\w-]+|\b[a-zA-Z0-9_@/.:-]+\b|\s+|[^\s]+)/g;
const CSS_TOKEN_REGEX =
  /(\/\*.*?\*\/|--[\w-]+|"[^"]*"|'[^']*'|#[0-9a-fA-F]{3,8}\b|\b\d+(?:\.\d+)?(?:px|rem|em|%|ms|s)?\b|\.[a-zA-Z_-][\w-]*|[a-zA-Z-]+(?=\s*:)|[\s\S])/g;
const TS_TOKEN_REGEX =
  /(\/\/.*$|\/\*.*?\*\/|`[^`]*`|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|<\/?[A-Z][\w.]*|<\/?[a-z][\w-]*|\b\d+(?:_\d+)*(?:\.\d+)?\b|\b[A-Za-z_$][\w$]*\b|[^\s])/gm;
const LEADING_DIGIT_REGEX = /^\d/;
const CSS_PROP_NAME_REGEX = /^[a-zA-Z-]+$/;
const PASCAL_TYPE_REGEX = /^[A-Z][\w$]*$/;

const CODE_LINE_STYLE: React.CSSProperties = {
  display: 'block',
  minHeight: '1.35em',
};

function tokenizeLine(line: string, language: CodeLanguage): Token[] {
  if (language === 'markdown') {
    if (line.trimStart().startsWith('#')) {
      return [{ type: 'keyword', value: line }];
    }
    return [{ type: 'plain', value: line }];
  }

  if (language === 'bash') {
    const trimmed = line.trimStart();
    if (trimmed.startsWith('#')) {
      return [{ type: 'comment', value: line }];
    }
    const tokens: Token[] = [];
    BASH_TOKEN_REGEX.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = BASH_TOKEN_REGEX.exec(line)) !== null) {
      const value = m[0];
      if (value.startsWith('"') || value.startsWith("'")) {
        tokens.push({ type: 'string', value });
      } else if (BASH_KEYWORDS.has(value)) {
        tokens.push({ type: 'keyword', value });
      } else if (value.startsWith('-')) {
        tokens.push({ type: 'prop', value });
      } else {
        tokens.push({ type: 'plain', value });
      }
    }
    return tokens;
  }

  if (language === 'css') {
    const tokens: Token[] = [];
    CSS_TOKEN_REGEX.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = CSS_TOKEN_REGEX.exec(line)) !== null) {
      const value = m[0];
      if (value.startsWith('/*')) {
        tokens.push({ type: 'comment', value });
      } else if (value.startsWith('--')) {
        tokens.push({ type: 'prop', value });
      } else if (value.startsWith('"') || value.startsWith("'") || value.startsWith('#')) {
        tokens.push({ type: 'string', value });
      } else if (value.startsWith('.')) {
        tokens.push({ type: 'tag', value });
      } else if (LEADING_DIGIT_REGEX.test(value)) {
        tokens.push({ type: 'number', value });
      } else if (
        CSS_PROP_NAME_REGEX.test(value) &&
        line.slice(m.index + value.length).trimStart().startsWith(':')
      ) {
        tokens.push({ type: 'keyword', value });
      } else {
        tokens.push({ type: 'plain', value });
      }
    }
    return tokens;
  }

  // TypeScript / TSX tokenizer
  const tokens: Token[] = [];
  TS_TOKEN_REGEX.lastIndex = 0;
  let lastIndex = 0;
  let m: RegExpExecArray | null;

  while ((m = TS_TOKEN_REGEX.exec(line)) !== null) {
    if (m.index > lastIndex) {
      tokens.push({ type: 'plain', value: line.slice(lastIndex, m.index) });
    }
    const value = m[0];
    if (value.startsWith('//') || value.startsWith('/*')) {
      tokens.push({ type: 'comment', value });
    } else if (value.startsWith('"') || value.startsWith("'") || value.startsWith('`')) {
      tokens.push({ type: 'string', value });
    } else if (value.startsWith('<')) {
      tokens.push({ type: 'tag', value });
    } else if (LEADING_DIGIT_REGEX.test(value)) {
      tokens.push({ type: 'number', value });
    } else if (TS_KEYWORDS.has(value)) {
      tokens.push({ type: 'keyword', value });
    } else if (PASCAL_TYPE_REGEX.test(value)) {
      tokens.push({ type: 'type', value });
    } else {
      const nextChar = line[m.index + value.length];
      tokens.push({ type: nextChar === '=' ? 'prop' : 'plain', value });
    }
    lastIndex = m.index + value.length;
  }
  if (lastIndex < line.length) {
    tokens.push({ type: 'plain', value: line.slice(lastIndex) });
  }
  return tokens;
}

export interface CodeBlockProps {
  code: string;
  language?: CodeLanguage;
  filename?: string;
  showLineNumbers?: boolean;
  compact?: boolean;
  borderless?: boolean;
  hideCopyButton?: boolean;
  maxHeight?: number;
}

export const CodeBlock: React.FC<CodeBlockProps> = React.memo(({
  code,
  language = 'tsx',
  filename,
  showLineNumbers = false,
  compact = false,
  borderless = false,
  hideCopyButton = false,
  maxHeight,
}) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const { copied, copy } = useCopyToClipboard();

  const trimmedCode = useMemo(() => code.trim(), [code]);
  const lines = useMemo(
    () => trimmedCode.split('\n').map((line) => tokenizeLine(line, language)),
    [trimmedCode, language],
  );

  const palette = useMemo(
    () =>
      isDark
        ? {
            bg: '#0D1117',
            headerBg: '#131922',
            border: 'rgba(148, 163, 184, 0.16)',
            plain: '#E2E8F0',
            comment: '#7D8B9D',
            string: '#86EFAC',
            keyword: '#93C5FD',
            tag: '#67E8F9',
            number: '#FDBA74',
            type: '#FDE68A',
            prop: '#C4B5FD',
            lineNum: 'rgba(148, 163, 184, 0.42)',
          }
        : {
            bg: '#F8FAFC',
            headerBg: '#F1F5F9',
            border: '#E2E8F0',
            plain: '#1E293B',
            comment: '#64748B',
            string: '#0F766E',
            keyword: '#1D4ED8',
            tag: '#0369A1',
            number: '#C2410C',
            type: '#6D28D9',
            prop: '#0F172A',
            lineNum: '#94A3B8',
          },
    [isDark],
  );

  const lineNumberStyle = useMemo<React.CSSProperties>(
    () => ({
      display: 'inline-block',
      width: 28,
      marginRight: 12,
      textAlign: 'right',
      userSelect: 'none',
      color: palette.lineNum,
    }),
    [palette.lineNum],
  );

  const handleCopy = () => {
    void copy(trimmedCode);
  };

  return (
    <Box
      sx={{
        position: 'relative',
        bgcolor: palette.bg,
        border: borderless ? 'none' : `1px solid ${palette.border}`,
        borderRadius: borderless ? 0 : '8px',
        overflow: 'hidden',
      }}
    >
      {filename && (
        <Box
          sx={{
            px: 2,
            py: 0.75,
            bgcolor: palette.headerBg,
            borderBottom: `1px solid ${palette.border}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1,
          }}
        >
          <Typography
            className="font-mono-tabular"
            sx={{ fontSize: '0.75rem', fontWeight: 500, color: theme.palette.text.secondary }}
          >
            {filename}
          </Typography>
          <Typography
            className="font-mono-tabular"
            sx={{
              fontSize: '0.68rem',
              textTransform: 'uppercase',
              letterSpacing: '0.04em',
              color: theme.palette.text.disabled,
            }}
          >
            {language}
          </Typography>
        </Box>
      )}

      {!filename && !hideCopyButton && (
        <Tooltip title={copied ? '已复制代码' : '复制代码'} placement="left">
          <IconButton
            size="small"
            onClick={handleCopy}
            aria-label="复制代码"
            sx={{
              position: 'absolute',
              top: compact ? 6 : 8,
              right: compact ? 6 : 8,
              zIndex: 2,
              bgcolor: alpha(palette.bg, 0.88),
              border: `1px solid ${palette.border}`,
              color: copied ? theme.palette.success.main : theme.palette.text.secondary,
              '&:hover': {
                bgcolor: palette.headerBg,
                color: theme.palette.text.primary,
              },
            }}
          >
            {copied ? (
              <CheckIcon sx={{ fontSize: 15 }} />
            ) : (
              <ContentCopyOutlinedIcon sx={{ fontSize: 15 }} />
            )}
          </IconButton>
        </Tooltip>
      )}

      {filename && !hideCopyButton && (
        <Tooltip title={copied ? '已复制代码' : '复制代码'} placement="left">
          <IconButton
            size="small"
            onClick={handleCopy}
            aria-label="复制代码"
            sx={{
              position: 'absolute',
              top: 4,
              right: 8,
              zIndex: 2,
              color: copied ? theme.palette.success.main : theme.palette.text.secondary,
            }}
          >
            {copied ? (
              <CheckIcon sx={{ fontSize: 15 }} />
            ) : (
              <ContentCopyOutlinedIcon sx={{ fontSize: 15 }} />
            )}
          </IconButton>
        </Tooltip>
      )}

      <Box
        component="pre"
        className="font-mono-tabular"
        sx={{
          m: 0,
          px: compact ? 1.75 : 2.25,
          py: compact ? 1.25 : 1.75,
          pr: 6,
          overflowX: 'auto',
          maxHeight: maxHeight ?? 'none',
          overflowY: maxHeight ? 'auto' : 'visible',
          fontSize: '0.8125rem',
          lineHeight: 1.65,
          color: palette.plain,
          tabSize: 2,
        }}
      >
        <code>
          {lines.map((tokens, idx) => (
            <span key={idx} style={CODE_LINE_STYLE}>
              {showLineNumbers && <span style={lineNumberStyle}>{idx + 1}</span>}
              {tokens.map((tok, tIdx) => (
                <span key={tIdx} style={{ color: palette[tok.type] }}>
                  {tok.value}
                </span>
              ))}
            </span>
          ))}
        </code>
      </Box>
    </Box>
  );
});
CodeBlock.displayName = 'CodeBlock';

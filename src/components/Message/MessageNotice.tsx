import React, { memo } from 'react';
import CircularProgress from '@mui/material/CircularProgress';
import IconButton from '@mui/material/IconButton';
import Paper from '@mui/material/Paper';
import { alpha, keyframes, styled } from '@mui/material/styles';
import InfoIcon from '@mui/icons-material/Info';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import WarningIcon from '@mui/icons-material/Warning';
import CancelIcon from '@mui/icons-material/Cancel';
import CloseIcon from '@mui/icons-material/Close';
import { messageClasses } from './messageClasses';
import type { MessageRecord, NoticeType } from './types';

export interface MessageNoticeProps {
  record: MessageRecord;
  prefixCls: string;
  rtl: boolean;
  onClose: (key: string) => void;
  onPause: (key: string) => void;
  onResume: (key: string) => void;
}

const SEMANTIC_ICON_SX = { fontSize: 18, display: 'block' } as const;
const LOADING_ICON_SX = { color: 'inherit', display: 'block' } as const;
const CLOSE_ICON_SX = { fontSize: 15 } as const;

const SEMANTIC_ICONS: Record<NoticeType, React.ReactNode> = {
  success: <CheckCircleIcon sx={SEMANTIC_ICON_SX} />,
  error: <CancelIcon sx={SEMANTIC_ICON_SX} />,
  warning: <WarningIcon sx={SEMANTIC_ICON_SX} />,
  loading: <CircularProgress size={15} thickness={5} sx={LOADING_ICON_SX} />,
  info: <InfoIcon sx={SEMANTIC_ICON_SX} />,
};

const CLOSE_ICON_NODE = <CloseIcon sx={CLOSE_ICON_SX} />;

const msgEnterKeyframes = keyframes`
  0% {
    opacity: 0;
    transform: translateY(-10px) scale(0.97);
  }
  100% {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
`;

const NoticeWrapper = styled('div', {
  shouldForwardProp: (prop) => prop !== 'closing',
})<{ closing: boolean }>(({ theme, closing }) => ({
  display: 'flex',
  justifyContent: 'center',
  width: '100%',
  overflow: closing ? 'hidden' : 'visible',
  maxHeight: closing ? 0 : 480,
  marginBottom: closing ? 0 : theme.spacing(1.25),
  opacity: closing ? 0 : 1,
  transform: closing ? 'translateY(-8px) scale(0.97)' : 'translateY(0) scale(1)',
  willChange: 'transform, opacity',
  transition: theme.transitions.create(
    ['opacity', 'transform', 'max-height', 'margin-bottom'],
    { duration: 180, easing: theme.transitions.easing.easeOut },
  ),
  animation: closing ? 'none' : `${msgEnterKeyframes} 180ms ease-out`,
}));

const NoticeCard = styled(Paper, {
  shouldForwardProp: (prop) =>
    prop !== 'clickable' &&
    prop !== 'sx' &&
    prop !== 'theme' &&
    prop !== 'ownerState',
})<{ clickable: boolean }>(({ theme, clickable }) => {
  const isDark = theme.palette.mode === 'dark';
  const baseRadius = theme.shape.borderRadius;
  const borderRadius =
    typeof baseRadius === 'number' ? `${baseRadius + 2}px` : baseRadius;
  return {
    pointerEvents: 'auto',
    display: 'inline-flex',
    alignItems: 'center',
    gap: theme.spacing(1),
    maxWidth: 'min(92vw, 520px)',
    padding: `${theme.spacing(1.1)} ${theme.spacing(2)}`,
    backgroundColor: theme.palette.background.paper,
    color: theme.palette.text.primary,
    border: `1px solid ${
      isDark ? alpha(theme.palette.common.white, 0.14) : theme.palette.divider
    }`,
    borderRadius,
    boxShadow: theme.shadows[isDark ? 8 : 4],
    cursor: clickable ? 'pointer' : 'default',
    fontSize: '0.84rem',
    lineHeight: 1.45,
    fontWeight: 500,
    userSelect: 'text',
  };
});

const NoticeIconSlot = styled('span', {
  shouldForwardProp: (prop) => prop !== 'noticeType',
})<{ noticeType: NoticeType }>(({ theme, noticeType }) => ({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
  color:
    noticeType === 'success'
      ? theme.palette.success.main
      : noticeType === 'error'
        ? theme.palette.error.main
        : noticeType === 'warning'
          ? theme.palette.warning.main
          : noticeType === 'loading'
            ? theme.palette.primary.main
            : theme.palette.info.main,
}));

const NoticeContentSlot = styled('span')({
  color: 'inherit',
  wordBreak: 'break-word',
});

const NoticeCloseButton = styled(IconButton, {
  shouldForwardProp: (prop) => prop !== 'rtl',
})<{ rtl: boolean }>(({ theme, rtl }) => ({
  padding: theme.spacing(0.25),
  marginLeft: rtl ? 0 : theme.spacing(0.25),
  marginRight: rtl ? theme.spacing(0.25) : 0,
  color: theme.palette.text.secondary,
  '&:hover': {
    color: theme.palette.text.primary,
    backgroundColor: theme.palette.action.hover,
  },
}));

export const MessageNotice: React.FC<MessageNoticeProps> = memo(
  ({ record, prefixCls, rtl, onClose, onPause, onResume }) => {
    const iconNode =
      record.icon !== undefined ? record.icon : SEMANTIC_ICONS[record.type];
    const isAlertRole = record.type === 'error' || record.type === 'warning';

    return (
      <NoticeWrapper
        closing={record.closing}
        data-testid={`mui-message-item-${record.key}`}
        data-message-key={record.key}
        data-message-type={record.type}
        data-closing={record.closing ? 'true' : 'false'}
        className={`${prefixCls}-notice-wrapper`}
      >
        <NoticeCard
          elevation={0}
          clickable={Boolean(record.onClick)}
          role={isAlertRole ? 'alert' : 'status'}
          aria-live={record.type === 'error' ? 'assertive' : 'polite'}
          dir={rtl ? 'rtl' : 'ltr'}
          className={[
            messageClasses.notice,
            `${prefixCls}-notice-content`,
            `${prefixCls}-${record.type}`,
            record.className,
          ]
            .filter(Boolean)
            .join(' ')}
          style={record.style}
          sx={record.sx}
          onClick={record.onClick}
          onMouseEnter={() => onPause(record.key)}
          onMouseLeave={() => onResume(record.key)}
          onFocus={() => onPause(record.key)}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
              onResume(record.key);
            }
          }}
        >
          {iconNode !== null ? (
            <NoticeIconSlot
              noticeType={record.type}
              className={`${messageClasses.icon} ${prefixCls}-icon`}
            >
              {iconNode}
            </NoticeIconSlot>
          ) : null}

          <NoticeContentSlot
            className={`${messageClasses.content} ${prefixCls}-content`}
          >
            {record.content}
          </NoticeContentSlot>

          {record.closable ? (
            <NoticeCloseButton
              size="small"
              rtl={rtl}
              className={messageClasses.closeButton}
              aria-label="关闭提示"
              onClick={(e) => {
                e.stopPropagation();
                onClose(record.key);
              }}
            >
              {CLOSE_ICON_NODE}
            </NoticeCloseButton>
          ) : null}
        </NoticeCard>
      </NoticeWrapper>
    );
  },
);

MessageNotice.displayName = 'MessageNotice';

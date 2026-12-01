import React from 'react';
import {
  Box,
  Button,
  Divider,
  Drawer,
  IconButton,
  Typography,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import CloseIcon from '@mui/icons-material/Close';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutlined';
import {
  ORDER_STATUS_META,
  type EnterpriseOrder,
} from '../../../data/enterpriseOrders';
import type { GridRowId } from '../../../components/DataGridPro';

export interface OrderDetailDrawerProps {
  order: EnterpriseOrder | null;
  onClose: () => void;
  onDelete: (rowId: GridRowId) => void;
}

export const OrderDetailDrawer: React.FC<OrderDetailDrawerProps> = React.memo(
  ({ order, onClose, onDelete }) => {
    const theme = useTheme();
    const isDark = theme.palette.mode === 'dark';

    return (
      <Drawer
        anchor="right"
        open={Boolean(order)}
        onClose={onClose}
        slotProps={{
          paper: {
            sx: { width: { xs: '100%', sm: 400 }, p: 3 },
          },
        }}
      >
        {order && (
          <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                pb: 2,
              }}
            >
              <Box>
                <Typography
                  className="font-mono-tabular"
                  sx={{ fontSize: '0.78rem', color: 'text.secondary' }}
                >
                  {order.orderNo}
                </Typography>
                <Typography
                  sx={{
                    fontSize: '1.05rem',
                    fontWeight: 600,
                    color: 'text.primary',
                  }}
                >
                  {order.customer}
                </Typography>
              </Box>
              <IconButton
                size="small"
                aria-label="关闭详情抽屉"
                onClick={onClose}
              >
                <CloseIcon fontSize="small" />
              </IconButton>
            </Box>

            <Divider />

            <Box
              sx={{
                py: 2.5,
                display: 'grid',
                gridTemplateColumns: '100px 1fr',
                rowGap: 1.75,
                columnGap: 2,
                fontSize: '0.85rem',
              }}
            >
              <Typography sx={{ color: 'text.secondary', fontSize: '0.825rem' }}>
                订单状态
              </Typography>
              <Typography
                sx={{
                  fontWeight: 500,
                  fontSize: '0.85rem',
                  color: isDark
                    ? ORDER_STATUS_META[order.status].darkColor
                    : ORDER_STATUS_META[order.status].color,
                }}
              >
                {ORDER_STATUS_META[order.status].label}
              </Typography>

              <Typography sx={{ color: 'text.secondary', fontSize: '0.825rem' }}>
                订单金额
              </Typography>
              <Typography
                className="font-mono-tabular"
                sx={{ fontWeight: 600, fontSize: '0.9rem', color: 'text.primary' }}
              >
                ¥{order.amount.toLocaleString('zh-CN')}
              </Typography>

              <Typography sx={{ color: 'text.secondary', fontSize: '0.825rem' }}>
                回款进度
              </Typography>
              <Typography
                className="font-mono-tabular"
                sx={{ fontSize: '0.85rem', color: 'text.primary' }}
              >
                {order.collectionRate}%
              </Typography>

              <Typography sx={{ color: 'text.secondary', fontSize: '0.825rem' }}>
                所属行业
              </Typography>
              <Typography sx={{ fontSize: '0.85rem', color: 'text.primary' }}>
                {order.industry}
              </Typography>

              <Typography sx={{ color: 'text.secondary', fontSize: '0.825rem' }}>
                负责区域
              </Typography>
              <Typography sx={{ fontSize: '0.85rem', color: 'text.primary' }}>
                {order.region}
              </Typography>

              <Typography sx={{ color: 'text.secondary', fontSize: '0.825rem' }}>
                负责人
              </Typography>
              <Typography sx={{ fontSize: '0.85rem', color: 'text.primary' }}>
                {order.owner}
              </Typography>

              <Typography sx={{ color: 'text.secondary', fontSize: '0.825rem' }}>
                审批状态
              </Typography>
              <Typography sx={{ fontSize: '0.85rem', color: 'text.primary' }}>
                {order.approved ? '已通过' : '待审批'}
              </Typography>

              <Typography sx={{ color: 'text.secondary', fontSize: '0.825rem' }}>
                创建日期
              </Typography>
              <Typography
                className="font-mono-tabular"
                sx={{ fontSize: '0.85rem', color: 'text.primary' }}
              >
                {order.createdAt}
              </Typography>

              <Typography sx={{ color: 'text.secondary', fontSize: '0.825rem' }}>
                备注说明
              </Typography>
              <Typography sx={{ fontSize: '0.85rem', color: 'text.secondary' }}>
                {order.remark || '暂无备注'}
              </Typography>
            </Box>

            <Box
              sx={{
                mt: 'auto',
                pt: 2,
                borderTop: `1px solid ${theme.palette.divider}`,
                display: 'flex',
                justifyContent: 'space-between',
              }}
            >
              <Button
                size="small"
                color="error"
                startIcon={<DeleteOutlineIcon fontSize="small" />}
                onClick={() => onDelete(order.id)}
              >
                删除此订单
              </Button>
              <Button size="small" variant="outlined" onClick={onClose}>
                关闭
              </Button>
            </Box>
          </Box>
        )}
      </Drawer>
    );
  },
);
OrderDetailDrawer.displayName = 'OrderDetailDrawer';

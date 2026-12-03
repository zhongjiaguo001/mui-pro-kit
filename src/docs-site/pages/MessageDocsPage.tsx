import React, { useEffect, useRef, useState } from 'react';
import { Box, Button, Stack, Tab, Tabs, Typography } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import TuneIcon from '@mui/icons-material/Tune';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutlined';
import WarningAmberOutlinedIcon from '@mui/icons-material/WarningAmberOutlined';
import ErrorOutlineIcon from '@mui/icons-material/ErrorOutlined';
import AutorenewIcon from '@mui/icons-material/Autorenew';
import { message, useMessage } from '../../components/Message';
import { DocPageShell, type TocItem } from '../components/DocPageShell';
import { DemoCard } from '../components/DemoCard';
import { ApiTable, type ApiRow } from '../components/ApiTable';
import { DocCallout } from '../components/DocCallout';
import { CodeBlock } from '../components/CodeBlock';
import type { DocsRouteId } from '../navigation';

interface MessageDocsPageProps {
  onNavigate: (routeId: DocsRouteId) => void;
}

const TOC: TocItem[] = [
  { id: 'demo-msg-basic', label: '基础提示与五种语义类型' },
  { id: 'demo-msg-key', label: '通过 key 原地更新状态' },
  { id: 'demo-msg-promise', label: 'Promise 链式与手动关闭' },
  { id: 'demo-msg-scoped', label: '局部容器挂载与队列限制' },
  { id: 'demo-msg-static', label: '静态命令式调用与主题接入' },
  { id: 'msg-api', label: 'API 参考' },
];

const BASIC_CODE = `import { Button, Stack } from '@mui/material';
import { useMessage } from 'mui-pro-kit/message';

export function BasicMessageDemo() {
  // 推荐使用 useMessage()，自动继承宿主 MUI ThemeProvider（浅色/暗色/主色）
  const [messageApi, contextHolder] = useMessage();

  return (
    <>
      {contextHolder}
      <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
        <Button onClick={() => messageApi.info('常规通知：配置已加载')}>Info</Button>
        <Button color="success" onClick={() => messageApi.success('操作成功')}>Success</Button>
        <Button color="warning" onClick={() => messageApi.warning('请注意配额余量')}>Warning</Button>
        <Button color="error" onClick={() => messageApi.error('提交失败，请重试')}>Error</Button>
        <Button onClick={() => messageApi.loading('正在处理中...', 2)}>Loading</Button>
      </Stack>
    </>
  );
}`;

const KEY_UPDATE_CODE = `import { Button } from '@mui/material';
import { useMessage } from 'mui-pro-kit/message';

export function InPlaceUpdateDemo() {
  const [messageApi, contextHolder] = useMessage();

  const handleSubmit = () => {
    const key = 'order-save';
    // duration: 0 保持常驻，等待异步操作结束
    messageApi.open({ key, type: 'loading', content: '正在提交订单...', duration: 0 });

    setTimeout(() => {
      // 传入相同 key，在原位无闪烁更新类型与文案
      messageApi.open({ key, type: 'success', content: '订单已提交并入账', duration: 2.5 });
    }, 1100);
  };

  return (
    <>
      {contextHolder}
      <Button variant="contained" onClick={handleSubmit}>提交并原地更新</Button>
    </>
  );
}`;

const PROMISE_CLOSE_CODE = `import { Button, Stack } from '@mui/material';
import { useMessage } from 'mui-pro-kit/message';

export function PromiseAndHandleDemo() {
  const [messageApi, contextHolder] = useMessage();

  const runSequential = async () => {
    await messageApi.loading('步骤 1/2：校验单据参数...', 1);
    await messageApi.success('步骤 2/2：全部校验通过，流程已启动', 2);
  };

  const openClosable = () => {
    const hide = messageApi.open({
      type: 'info',
      content: '常驻通知（可点击右侧关闭按钮或 4 秒后自动清理）',
      duration: 0,
      closable: true,
    });
    setTimeout(() => hide(), 4000);
  };

  return (
    <>
      {contextHolder}
      <Stack direction="row" spacing={1}>
        <Button variant="outlined" onClick={runSequential}>Promise 顺序提示</Button>
        <Button variant="outlined" onClick={openClosable}>可手动关闭常驻消息</Button>
      </Stack>
    </>
  );
}`;

const SCOPED_CODE = `import { useRef } from 'react';
import { Box, Button } from '@mui/material';
import { useMessage } from 'mui-pro-kit/message';

export function ScopedContainerDemo() {
  const panelRef = useRef<HTMLDivElement>(null);
  const [scopedApi, scopedHolder] = useMessage({
    getContainer: () => panelRef.current ?? document.body,
    top: 14,
    maxCount: 2,
    pauseOnHover: true,
  });

  return (
    <Box ref={panelRef} sx={{ position: 'relative', minHeight: 160, p: 2 }}>
      {scopedHolder}
      <Button onClick={() => scopedApi.success('仅在当前容器顶部弹出（最多保留 2 条）')}>
        在面板内触发
      </Button>
    </Box>
  );
}`;

const STATIC_HOST_CODE = `// 1. 在应用根节点的 MUI <ThemeProvider> 内挂载一次 <MessageGlobalHost />
import { ThemeProvider } from '@mui/material/styles';
import { MessageGlobalHost, message } from 'mui-pro-kit/message';

export function AppRoot({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider theme={appTheme}>
      <MessageGlobalHost />
      {children}
    </ThemeProvider>
  );
}

// 2. 之后可在 Axios/fetch 拦截器或任意非组件函数中直接调用：
message.success('全局静态调用已自动继承应用主题');
message.error('请求超时，请检查网络', 4);`;

const METHODS_API: ApiRow[] = [
  { name: 'api.info / success / warning / error / loading', description: '按语义类型弹出提示，支持简写 (content, duration?, onClose?) 或配置对象。', type: '(content: JointContent, duration?, onClose?) => MessageType' },
  { name: 'api.open(args)', description: '通过完整配置对象弹出或原地更新提示，返回可调用关闭且可 await 的句柄。', type: '(args: ArgsProps) => MessageType' },
  { name: 'api.destroy(key?)', description: '关闭指定 key 的消息；省略 key 时清空全部活跃消息。', type: '(key?: React.Key) => void' },
  { name: 'message.config(options)', description: '静态 API 专用：配置全局默认 top、duration、maxCount、theme 等。', type: '(options: ConfigOptions) => void' },
];

const ARGS_API: ApiRow[] = [
  { name: 'content', required: true, description: '提示正文内容，支持字符串或任意 ReactNode。', type: 'ReactNode', defaultValue: '—' },
  { name: 'type', description: '语义类型与对应图标。', type: "'info' | 'success' | 'error' | 'warning' | 'loading'", defaultValue: "'info'" },
  { name: 'duration', description: '自动关闭延时（单位：秒）；设为 0 表示不自动关闭。', type: 'number', defaultValue: '3' },
  { name: 'key', description: '消息唯一标识，用于原地更新或精确 destroy(key)。', type: 'string | number', defaultValue: '自动生成' },
  { name: 'icon', description: '自定义前置图标。', type: 'ReactNode', defaultValue: '内置语义图标' },
  { name: 'closable', description: '是否显示手动关闭按钮。', type: 'boolean', defaultValue: 'false' },
  { name: 'pauseOnHover', description: '鼠标悬停在消息卡片上时是否暂停倒计时。', type: 'boolean', defaultValue: 'true' },
  { name: 'onClose / onClick', description: '关闭回调（保证单次触发）与卡片点击回调。', type: '() => void / (e) => void', defaultValue: 'undefined' },
  { name: 'sx / className / style', description: '作用于当前消息卡片的 MUI sx、自定义类名与内联样式（支持按 key 原地更新）。', type: 'SxProps<Theme> / string / CSSProperties', defaultValue: 'undefined' },
];

const CONFIG_API: ApiRow[] = [
  { name: 'top', description: '消息容器距离视口或局部容器顶部的距离。', type: 'number | string', defaultValue: '16' },
  { name: 'duration', description: '默认自动关闭时长（秒）。', type: 'number', defaultValue: '3' },
  { name: 'maxCount', description: '最大同时显示条数，超出时按 FIFO 淘汰最早消息。', type: 'number', defaultValue: 'undefined' },
  { name: 'getContainer', description: '自定义挂载容器；非 document.body 时自动使用 position: absolute。', type: '() => HTMLElement', defaultValue: '() => document.body' },
  { name: 'pauseOnHover', description: '全局默认悬停暂停倒计时开关。', type: 'boolean', defaultValue: 'true' },
  { name: 'rtl', description: '开启从右向左（RTL）排版方向。', type: 'boolean', defaultValue: 'false' },
  { name: 'theme', description: '仅静态 message.config：未挂载 MessageGlobalHost 时的降级 MUI Theme。', type: 'Theme', defaultValue: 'createTheme()' },
];

export const MessageDocsPage: React.FC<MessageDocsPageProps> = ({
  onNavigate,
}) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const borderColor = isDark ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0';
  const [apiTab, setApiTab] = useState<'methods' | 'args' | 'config'>('args');
  const [messageApi, contextHolder] = useMessage({ top: 72, maxCount: 4 });
  const burstIdxRef = useRef(0);
  const demoTimersRef = useRef<Set<number>>(new Set());

  useEffect(() => {
    const timers = demoTimersRef.current;
    return () => {
      timers.forEach((id) => window.clearTimeout(id));
      timers.clear();
    };
  }, []);

  const scheduleDemoTimer = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      demoTimersRef.current.delete(id);
      fn();
    }, ms);
    demoTimersRef.current.add(id);
  };

  const scopedPanelRef = useRef<HTMLDivElement | null>(null);
  const [scopedApi, scopedHolder] = useMessage({
    getContainer: () => scopedPanelRef.current ?? document.body,
    top: 14,
    maxCount: 2,
    pauseOnHover: true,
  });

  return (
    <DocPageShell
      routeId="message"
      title="Message 全局提示"
      description="对齐 Ant Design v5 API 的轻量级全局操作反馈组件，基于 MUI Paper + Portal 与无框架依赖的 MessageStore（useSyncExternalStore）构建，原生支持 MUI 主题联动与 Promise 链式调用。"
      importStatement="import { message, useMessage, MessageGlobalHost } from 'mui-pro-kit/message';"
      headerAction={
        <Button
          variant="outlined"
          size="small"
          startIcon={<TuneIcon sx={{ fontSize: 16 }} />}
          onClick={() => onNavigate('labs')}
        >
          打开交互参数实验室
        </Button>
      }
      toc={TOC}
      onNavigate={onNavigate}
    >
      {contextHolder}

      {/* Demo 1: Basic semantic types */}
      <DemoCard
        id="demo-msg-basic"
        title="基础提示与五种语义类型"
        description={
          <>
            推荐使用 <code>useMessage()</code> 获取 <code>[messageApi, contextHolder]</code> 并在组件树内渲染 <code>contextHolder</code>，五种语义提示均自动跟随当前浅色/暗色与主题色。
          </>
        }
        code={BASIC_CODE}
      >
        <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
          <Button
            size="small"
            variant="outlined"
            startIcon={<InfoOutlinedIcon sx={{ fontSize: 16 }} />}
            onClick={() => messageApi.info('常规通知：配置已加载完成')}
          >
            Info
          </Button>
          <Button
            size="small"
            variant="outlined"
            color="success"
            startIcon={<CheckCircleOutlineIcon sx={{ fontSize: 16 }} />}
            onClick={() => messageApi.success('保存成功，数据已同步')}
          >
            Success
          </Button>
          <Button
            size="small"
            variant="outlined"
            color="warning"
            startIcon={<WarningAmberOutlinedIcon sx={{ fontSize: 16 }} />}
            onClick={() => messageApi.warning('当前仍有 2 项未审核审批单')}
          >
            Warning
          </Button>
          <Button
            size="small"
            variant="outlined"
            color="error"
            startIcon={<ErrorOutlineIcon sx={{ fontSize: 16 }} />}
            onClick={() => messageApi.error('请求失败：接口返回 500 错误')}
          >
            Error
          </Button>
          <Button
            size="small"
            variant="outlined"
            startIcon={<AutorenewIcon sx={{ fontSize: 16 }} />}
            onClick={() => messageApi.loading('正在拉取远程数据...', 2)}
          >
            Loading (2s)
          </Button>
        </Stack>
      </DemoCard>

      {/* Demo 2: In-place key update */}
      <DemoCard
        id="demo-msg-key"
        title="通过 key 原地更新状态"
        description={
          <>
            给加载中提示指定固定 <code>key</code> 与 <code>duration: 0</code>，待异步任务结束后以相同 <code>key</code> 再次调用 <code>open</code>，即可无闪烁地切换为成功或失败态，避免触发 <code>maxCount</code> 挤占。
          </>
        }
        code={KEY_UPDATE_CODE}
      >
        <Stack direction="row" spacing={1.25} useFlexGap sx={{ flexWrap: 'wrap' }}>
          <Button
            size="small"
            variant="contained"
            onClick={() => {
              const key = 'doc-inplace-success';
              messageApi.open({
                key,
                type: 'loading',
                content: '正在提交结算单...',
                duration: 0,
              });
              scheduleDemoTimer(() => {
                messageApi.open({
                  key,
                  type: 'success',
                  content: '结算单已提交并入账',
                  duration: 2.5,
                });
              }, 1100);
            }}
          >
            Loading → Success
          </Button>
          <Button
            size="small"
            variant="outlined"
            color="error"
            onClick={() => {
              const key = 'doc-inplace-error';
              messageApi.open({
                key,
                type: 'loading',
                content: '正在校验权限签名...',
                duration: 0,
              });
              scheduleDemoTimer(() => {
                messageApi.open({
                  key,
                  type: 'error',
                  content: '签名校验未通过，请重新登录',
                  duration: 3,
                });
              }, 1100);
            }}
          >
            Loading → Error
          </Button>
        </Stack>
      </DemoCard>

      {/* Demo 3: Promise & Manual Close */}
      <DemoCard
        id="demo-msg-promise"
        title="Promise 链式调用与手动关闭句柄"
        description={
          <>
            每次调用返回的 <code>MessageType</code> 既是函数（调用即提前关闭）又是 <code>PromiseLike</code>（可直接 <code>await</code> 等待关闭后再触发下一条提示）。
          </>
        }
        code={PROMISE_CLOSE_CODE}
      >
        <Stack direction="row" spacing={1.25} useFlexGap sx={{ flexWrap: 'wrap' }}>
          <Button
            size="small"
            variant="outlined"
            onClick={async () => {
              await messageApi.loading('步骤 1/2：正在校验单据参数...', 1);
              await messageApi.success('步骤 2/2：全部校验通过，流程已启动', 2.2);
            }}
          >
            演示 Promise 顺序提示
          </Button>
          <Button
            size="small"
            variant="outlined"
            onClick={() => {
              const hide = messageApi.open({
                type: 'info',
                content: '可手动关闭的常驻消息（或 5 秒后由句柄自动清理）',
                duration: 0,
                closable: true,
              });
              scheduleDemoTimer(() => hide(), 5000);
            }}
          >
            弹出可关闭常驻消息
          </Button>
          <Button
            size="small"
            variant="text"
            color="inherit"
            onClick={() => messageApi.destroy()}
          >
            清空全部
          </Button>
        </Stack>
      </DemoCard>

      {/* Demo 4: Scoped container & maxCount */}
      <DemoCard
        id="demo-msg-scoped"
        title="局部容器挂载（getContainer）与队列上限"
        description={
          <>
            通过 <code>getContainer</code> 将提示限定在弹窗或抽屉等局部面板内弹出（组件会自动改用 <code>position: absolute</code>），配合 <code>maxCount: 2</code> 与 <code>pauseOnHover</code> 防止消息堆叠溢出。
          </>
        }
        code={SCOPED_CODE}
        previewSurface="subtle"
      >
        <Box
          ref={scopedPanelRef}
          sx={{
            position: 'relative',
            minHeight: 168,
            p: 2.5,
            borderRadius: '8px',
            border: `1px dashed ${borderColor}`,
            bgcolor: theme.palette.background.paper,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'flex-end',
            gap: 1.25,
          }}
        >
          {scopedHolder}
          <Typography
            sx={{ fontSize: '0.8rem', color: theme.palette.text.secondary }}
          >
            连续点击下方按钮，观察消息仅在此虚线面板顶部弹出，且最多保留 2 条（鼠标悬停其上可暂停倒计时）：
          </Typography>
          <Stack direction="row" spacing={1}>
            <Button
              size="small"
              variant="contained"
              onClick={() => {
                burstIdxRef.current += 1;
                scopedApi.success(
                  `局部面板通知 #${burstIdxRef.current}（maxCount = 2）`,
                  3.5,
                );
              }}
            >
              在容器内弹出一条消息
            </Button>
            <Button
              size="small"
              variant="outlined"
              onClick={() => scopedApi.destroy()}
            >
              清空容器消息
            </Button>
          </Stack>
        </Box>
      </DemoCard>

      {/* Section 5: Static API & Global Host */}
      <Box component="section" id="demo-msg-static" className="docs-anchor-target">
        <Typography component="h2" sx={{ fontSize: '1.25rem', fontWeight: 700, mb: 1.25 }}>
          静态命令式调用与主题接入
        </Typography>
        <DocCallout severity="tip" title="在请求拦截器或非组件模块中使用 message.*">
          本官网已在根节点 <code>&lt;ThemeProvider&gt;</code> 内挂载了 <code>&lt;MessageGlobalHost /&gt;</code>，点击下方按钮即可体验无 Hook 的静态调用同样能同步浅色/暗色主题：
          <Box sx={{ mt: 1.25 }}>
            <Button
              size="small"
              variant="outlined"
              onClick={() =>
                message.success('来自静态 message.success() 的提示（已通过 MessageGlobalHost 共享当前主题）')
              }
            >
              测试静态 message.success()
            </Button>
          </Box>
        </DocCallout>
        <Box sx={{ mt: 2 }}>
          <CodeBlock code={STATIC_HOST_CODE} language="tsx" />
        </Box>
      </Box>

      {/* API Reference */}
      <Box component="section" id="msg-api" className="docs-anchor-target">
        <Typography component="h2" sx={{ fontSize: '1.25rem', fontWeight: 700, mb: 1.25 }}>
          API 参考
        </Typography>
        <Tabs
          value={apiTab}
          onChange={(_, val) => setApiTab(val)}
          sx={{ mb: 1, borderBottom: `1px solid ${theme.palette.divider}` }}
        >
          <Tab value="args" label="ArgsProps" sx={{ textTransform: 'none', fontWeight: 600 }} />
          <Tab value="config" label="ConfigOptions" sx={{ textTransform: 'none', fontWeight: 600 }} />
          <Tab value="methods" label="实例方法" sx={{ textTransform: 'none', fontWeight: 600 }} />
        </Tabs>

        {apiTab === 'args' && <ApiTable rows={ARGS_API} />}
        {apiTab === 'config' && <ApiTable rows={CONFIG_API} />}
        {apiTab === 'methods' && (
          <ApiTable rows={METHODS_API} firstColumnLabel="方法" hideDefaultColumn />
        )}
      </Box>
    </DocPageShell>
  );
};

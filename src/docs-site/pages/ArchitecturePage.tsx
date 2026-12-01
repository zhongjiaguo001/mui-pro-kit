import React from 'react';
import { ArchitectureReference } from '../../components/ArchitectureReference';
import { DocPageShell } from '../components/DocPageShell';
import type { DocsRouteId } from '../navigation';

interface ArchitecturePageProps {
  onNavigate: (routeId: DocsRouteId) => void;
}

export const ArchitecturePage: React.FC<ArchitecturePageProps> = ({
  onNavigate,
}) => {
  return (
    <DocPageShell
      routeId="architecture"
      title="源码架构对照"
      description="展示 mui-pro-kit 中 DataGridPro 如何以 Headless 核心引擎 + TanStack Table v9 模块化特性对接 MUI X DataGrid Pro 规范，以及静态热路径样式与组件分层设计。"
      onNavigate={onNavigate}
    >
      <ArchitectureReference />
    </DocPageShell>
  );
};

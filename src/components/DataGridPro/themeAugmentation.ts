import type {
  ComponentsOverrides,
  ComponentsProps,
  ComponentsVariants,
} from '@mui/material/styles';
import type { GridClassKey } from './gridClasses';
import type { DataGridProProps } from './types';

declare module '@mui/material/styles' {
  interface ComponentNameToClassKey {
    MuiDataGrid: GridClassKey;
  }

  interface ComponentsPropsList {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    MuiDataGrid: Partial<DataGridProProps<any>>;
  }

  interface Components<Theme = unknown> {
    MuiDataGrid?: {
      defaultProps?: ComponentsProps['MuiDataGrid'];
      styleOverrides?: ComponentsOverrides<Theme>['MuiDataGrid'];
      variants?: ComponentsVariants<Theme>['MuiDataGrid'];
    };
  }
}

export {};

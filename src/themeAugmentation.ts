import type {
  ComponentsOverrides,
  ComponentsProps,
  ComponentsVariants,
} from '@mui/material/styles';
import type { GridClassKey } from './components/DataGridPro/gridClasses';
import type { DataGridProProps } from './components/DataGridPro/types';
import type {
  CalendarPanelClassKey,
  DatePickerClassKey,
  RangePickerClassKey,
} from './components/DatePicker/datePickerClasses';
import type {
  AntMuiCalendarProps,
  AntMuiDatePickerProps,
  AntMuiRangePickerProps,
} from './components/DatePicker/types';
import type { MessageContainerProps } from './components/Message/MessageContainer';
import type { MessageClassKey } from './components/Message/messageClasses';
import type { NavMenuClassKey } from './components/NavMenu/navMenuClasses';
import type { NavMenuProps } from './components/NavMenu/types';
import type { SelectClassKey } from './components/Select/selectClasses';
import type { SelectProps } from './components/Select/types';
import type { SplitterClassKey } from './components/Splitter/splitterClasses';
import type { SplitterProps } from './components/Splitter/types';
import type { TreeClassKey } from './components/Tree/treeClasses';
import type { TreeProps } from './components/Tree/types';

declare module '@mui/material/styles' {
  interface ComponentNameToClassKey {
    MuiDataGrid: GridClassKey;
    MuiProDatePicker: DatePickerClassKey;
    MuiProRangePicker: RangePickerClassKey;
    MuiProCalendarPanel: CalendarPanelClassKey;
    MuiProNavMenu: NavMenuClassKey;
    MuiProSelect: SelectClassKey;
    MuiProSplitter: SplitterClassKey;
    MuiProTree: TreeClassKey;
    MuiProMessage: MessageClassKey;
  }

  interface ComponentsPropsList {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    MuiDataGrid: Partial<DataGridProProps<any>>;
    MuiProDatePicker: Partial<AntMuiDatePickerProps>;
    MuiProRangePicker: Partial<AntMuiRangePickerProps>;
    MuiProCalendarPanel: Partial<AntMuiCalendarProps>;
    MuiProNavMenu: Partial<NavMenuProps>;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    MuiProSelect: Partial<SelectProps<any, any>>;
    MuiProSplitter: Partial<SplitterProps>;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    MuiProTree: Partial<TreeProps<any>>;
    MuiProMessage: Partial<Omit<MessageContainerProps, 'store'>>;
  }

  interface Components<Theme = unknown> {
    MuiDataGrid?: {
      defaultProps?: ComponentsProps['MuiDataGrid'];
      styleOverrides?: ComponentsOverrides<Theme>['MuiDataGrid'];
      variants?: ComponentsVariants<Theme>['MuiDataGrid'];
    };
    MuiProDatePicker?: {
      defaultProps?: ComponentsProps['MuiProDatePicker'];
      styleOverrides?: ComponentsOverrides<Theme>['MuiProDatePicker'];
      variants?: ComponentsVariants<Theme>['MuiProDatePicker'];
    };
    MuiProRangePicker?: {
      defaultProps?: ComponentsProps['MuiProRangePicker'];
      styleOverrides?: ComponentsOverrides<Theme>['MuiProRangePicker'];
      variants?: ComponentsVariants<Theme>['MuiProRangePicker'];
    };
    MuiProCalendarPanel?: {
      defaultProps?: ComponentsProps['MuiProCalendarPanel'];
      styleOverrides?: ComponentsOverrides<Theme>['MuiProCalendarPanel'];
      variants?: ComponentsVariants<Theme>['MuiProCalendarPanel'];
    };
    MuiProNavMenu?: {
      defaultProps?: ComponentsProps['MuiProNavMenu'];
      styleOverrides?: ComponentsOverrides<Theme>['MuiProNavMenu'];
      variants?: ComponentsVariants<Theme>['MuiProNavMenu'];
    };
    MuiProSelect?: {
      defaultProps?: ComponentsProps['MuiProSelect'];
      styleOverrides?: ComponentsOverrides<Theme>['MuiProSelect'];
      variants?: ComponentsVariants<Theme>['MuiProSelect'];
    };
    MuiProSplitter?: {
      defaultProps?: ComponentsProps['MuiProSplitter'];
      styleOverrides?: ComponentsOverrides<Theme>['MuiProSplitter'];
      variants?: ComponentsVariants<Theme>['MuiProSplitter'];
    };
    MuiProTree?: {
      defaultProps?: ComponentsProps['MuiProTree'];
      styleOverrides?: ComponentsOverrides<Theme>['MuiProTree'];
      variants?: ComponentsVariants<Theme>['MuiProTree'];
    };
    MuiProMessage?: {
      defaultProps?: ComponentsProps['MuiProMessage'];
      styleOverrides?: ComponentsOverrides<Theme>['MuiProMessage'];
      variants?: ComponentsVariants<Theme>['MuiProMessage'];
    };
  }
}

export {};

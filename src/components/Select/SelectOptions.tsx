import React from 'react';
import type {
  SelectOptionData,
  SelectOptionProps,
  SelectOptGroupProps,
} from './types';

export interface SelectOptionComponent extends React.FC<SelectOptionProps> {
  isSelectOption: true;
}

export interface SelectOptGroupComponent extends React.FC<SelectOptGroupProps> {
  isSelectOptGroup: true;
}

/**
 * Declarative option marker for `<Select><Select.Option value="a">A</Select.Option></Select>`.
 * Parsed by `Select` into structured option data; never renders DOM directly.
 */
export const SelectOption: SelectOptionComponent = Object.assign(
  function SelectOption(_props: SelectOptionProps): React.ReactElement | null {
    return null;
  },
  { isSelectOption: true as const },
);
SelectOption.displayName = 'Select.Option';

/**
 * Declarative option group marker for `<Select.OptGroup label="Group">...</Select.OptGroup>`.
 */
export const SelectOptGroup: SelectOptGroupComponent = Object.assign(
  function SelectOptGroup(
    _props: SelectOptGroupProps,
  ): React.ReactElement | null {
    return null;
  },
  { isSelectOptGroup: true as const },
);
SelectOptGroup.displayName = 'Select.OptGroup';

function isOptionElement(
  node: React.ReactNode,
): node is React.ReactElement<SelectOptionProps> {
  if (!React.isValidElement(node)) return false;
  const type = node.type as { isSelectOption?: boolean };
  return Boolean(type && type.isSelectOption);
}

function isOptGroupElement(
  node: React.ReactNode,
): node is React.ReactElement<SelectOptGroupProps> {
  if (!React.isValidElement(node)) return false;
  const type = node.type as { isSelectOptGroup?: boolean };
  return Boolean(type && type.isSelectOptGroup);
}

/**
 * Convert compound JSX `<Select.Option>` and `<Select.OptGroup>` children into `SelectOptionData[]`.
 */
export function extractOptionsFromChildren(
  children: React.ReactNode,
): SelectOptionData[] {
  const result: SelectOptionData[] = [];

  React.Children.forEach(children, (child) => {
    if (!child) return;

    if (isOptGroupElement(child)) {
      const { label, title, children: groupChildren } = child.props;
      const nested = extractOptionsFromChildren(groupChildren);
      result.push({
        label: label ?? title ?? '',
        title,
        options: nested,
      });
      return;
    }

    if (isOptionElement(child)) {
      const {
        value,
        label,
        disabled,
        title,
        className,
        style,
        children: optionChildren,
        ...rest
      } = child.props;
      result.push({
        ...rest,
        value,
        label: label !== undefined ? label : optionChildren ?? value,
        children: optionChildren,
        disabled,
        title,
        className,
        style,
      });
      return;
    }

    if (
      React.isValidElement<{ children?: React.ReactNode }>(child) &&
      child.type === React.Fragment
    ) {
      result.push(...extractOptionsFromChildren(child.props.children));
    }
  });

  return result;
}

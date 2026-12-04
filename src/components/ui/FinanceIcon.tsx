import {
  ArrowDownLeftIcon,
  ArrowUpRightIcon,
  ArrowsLeftRightIcon,
  BriefcaseIcon,
  ChartBarIcon,
  ClockIcon,
  CreditCardIcon,
  CurrencyDollarIcon,
  GearIcon,
  ListIcon,
  PencilSimpleIcon,
  PlusIcon,
  PulseIcon,
  ShoppingBagIcon,
  StackIcon,
  TrashIcon,
  type IconProps,
} from 'phosphor-react-native'

const icons = {
  'activity': PulseIcon,
  'arrow-down-left': ArrowDownLeftIcon,
  'arrow-up-right': ArrowUpRightIcon,
  'bar-chart-2': ChartBarIcon,
  'briefcase': BriefcaseIcon,
  'clock': ClockIcon,
  'credit-card': CreditCardIcon,
  'dollar-sign': CurrencyDollarIcon,
  'edit-2': PencilSimpleIcon,
  'layers': StackIcon,
  'list': ListIcon,
  'plus': PlusIcon,
  'repeat': ArrowsLeftRightIcon,
  'settings': GearIcon,
  'shopping-bag': ShoppingBagIcon,
  'trash-2': TrashIcon,
} as const

export type FinanceIconName = keyof typeof icons

export function FinanceIcon({ name, ...props }: IconProps & { name: FinanceIconName }) {
  const Component = icons[name]
  return <Component {...props} />
}

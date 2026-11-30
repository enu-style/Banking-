import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Code2,
  LayoutDashboard,
  ReceiptText,
  ScrollText,
  UserCog,
  Users,
  WalletCards,
} from 'lucide-react';

// Maps the icon names used in config/navigation.js to the actual icons.
export const NAV_ICONS = {
  dashboard: LayoutDashboard,
  customers: Users,
  accounts: WalletCards,
  deposit: ArrowDownToLine,
  withdraw: ArrowUpFromLine,
  transactions: ReceiptText,
  compiler: Code2,
  users: UserCog,
  audit: ScrollText,
};

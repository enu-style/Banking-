import { Badge } from '@/components/ui/badge';
import { ROLE_LABELS } from '@/config/roles';

const VARIANTS = { ADMIN: 'default', TELLER: 'secondary', CUSTOMER: 'muted' };

export function RoleBadge({ role }) {
  return <Badge variant={VARIANTS[role] || 'muted'}>{ROLE_LABELS[role] || role}</Badge>;
}

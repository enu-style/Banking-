import { Construction } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { getNavFor } from '@/config/navigation';
import { useAuth } from '@/hooks/useAuth';

// Stands in for pages that later build phases deliver.
export default function ComingSoon() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const item = getNavFor(user.role).find((i) => pathname === i.to || pathname.startsWith(`${i.to}/`));

  return (
    <>
      <PageHeader title={item?.title ?? 'Page'} description={item?.description} />
      <EmptyState
        icon={Construction}
        title={item?.phase ? `This page is built in phase ${item.phase}` : 'This page is not built yet'}
        description="The navigation, access rules and layout are already in place. The page content is added in a later build phase."
      />
    </>
  );
}

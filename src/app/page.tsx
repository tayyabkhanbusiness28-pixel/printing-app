import { DesktopShell } from '@/components/layout/DesktopShell';
import { DashboardView } from '@/components/dashboard/DashboardView';

export default function HomePage() {
  return (
    <DesktopShell>
      <DashboardView />
    </DesktopShell>
  );
}

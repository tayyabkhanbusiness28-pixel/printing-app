import React from 'react';
import { DesktopShell } from '@/components/layout/DesktopShell';

export default function CustomerLayout({ children }: { children: React.ReactNode }) {
  return <DesktopShell>{children}</DesktopShell>;
}

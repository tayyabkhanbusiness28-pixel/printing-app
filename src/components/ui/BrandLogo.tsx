import { Printer } from 'lucide-react';

export function BrandLogo({ size = 'md' }: { size?: 'sm' | 'md' }) {
  const box = size === 'sm' ? 'h-7 w-7 rounded-lg' : 'h-10 w-10 rounded-xl';
  const icon = size === 'sm' ? 'h-4 w-4' : 'h-5 w-5';
  return (
    <div
      className={`${box} flex shrink-0 items-center justify-center bg-gradient-to-br from-primary to-secondary text-white shadow-sm shadow-primary/30`}
    >
      <Printer className={icon} strokeWidth={2.2} />
    </div>
  );
}

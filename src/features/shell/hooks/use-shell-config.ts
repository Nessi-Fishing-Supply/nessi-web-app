import { usePathname } from 'next/navigation';
import { getShellConfig, type ShellConfig } from '@/features/shell/config/routes';

/** Route-registry lookup for the current pathname. Pure per render — SSR-safe, no effects. */
export function useShellConfig(): ShellConfig {
  const pathname = usePathname();
  return getShellConfig(pathname ?? '/');
}

import { useShellPathname } from '@/features/shell/context/shell-pathname';
import { getShellConfig, type ShellConfig } from '@/features/shell/config/routes';

/** Route-registry lookup for the current pathname. Pure per render — SSR-safe, no effects. */
export function useShellConfig(): ShellConfig {
  return getShellConfig(useShellPathname());
}

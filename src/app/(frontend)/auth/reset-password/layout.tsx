import type { Metadata } from 'next';

// The page is a client component and cannot export metadata; without this the tab kept the
// site's generic title (accessibility audit A-M1).
export const metadata: Metadata = {
  title: 'Reset Your Password',
};

export default function ResetPasswordLayout({ children }: { children: React.ReactNode }) {
  return children;
}

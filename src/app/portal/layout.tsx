import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Client Workspace | Davis & Garnett Real Estate Advisors',
  robots: {
    index: false,
    follow: false,
  },
};

export default function ClientPortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#f5f3ef] text-[#111111] font-sans">
      {children}
    </div>
  );
}


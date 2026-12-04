"use client";

import React, { useEffect } from 'react';
import DashboardSidebar from '@/components/DashboardSidebar';
import { WalkthroughProvider } from '@/components/clickme/WalkthroughProvider';
import GlobalTopBar from '@/components/clickme/GlobalTopBar';
import CommandPaletteModal from '@/components/clickme/CommandPaletteModal';
import QuickCaptureModal from '@/components/clickme/QuickCaptureModal';

export default function ClientLayout({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    document.body.style.overflow = 'auto';
  }, []);

  return (
    <WalkthroughProvider>
      <div
        className="clickme-dashboard-container flex flex-col lg:flex-row min-h-screen bg-[#f9fafb] text-[#111827]"
        style={{ fontFamily: "'Inter', sans-serif" }}
      >
        <DashboardSidebar />
        <div className="flex-1 min-w-0 relative overflow-x-hidden flex flex-col">
          <GlobalTopBar />
          <div className="flex-1 min-w-0">{children}</div>
        </div>
        <CommandPaletteModal />
        <QuickCaptureModal />
      </div>
    </WalkthroughProvider>
  );
}

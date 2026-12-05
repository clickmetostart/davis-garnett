"use client";

import React, { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Cloud, ArrowRight } from 'lucide-react';

export default function AssetStorageRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/clickme/assets?source=drive');
  }, [router]);

  return (
    <div className="flex-1 flex items-center justify-center min-h-[70vh] p-8 bg-[#f9fafb]">
      <div className="bg-white rounded-2xl border border-gray-200 p-8 max-w-md text-center space-y-4 shadow-sm">
        <Cloud className="w-10 h-10 text-[#D4AF37] mx-auto" />
        <h1 className="text-xl font-bold text-gray-900">Opening Google Drive Cloud Folders</h1>
        <p className="text-sm text-gray-500">
          Your cloud folders now sync directly with Google Drive inside Brand Assets.
        </p>
        <Link
          href="/clickme/assets?source=drive"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#111111] text-[#D4AF37] text-xs font-extrabold"
        >
          Go to Google Drive Folders <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    </div>
  );
}

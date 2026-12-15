import type { Metadata } from "next";
import { cookies } from "next/headers";
import UpdatingClient from "./UpdatingClient";
import { PREVIEW_COOKIE_NAME, verifyPreviewBypassToken } from "@/lib/previewGate";

export const metadata: Metadata = {
  title: "Updating Our Website | Davis & Garnett",
  description:
    "Davis & Garnett Real Estate Advisors is currently performing internal updates. Reach Mark Davis (941-737-4127) or Rachael Garnett (727-808-3344) directly.",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function UpdatingPage() {
  const cookieStore = await cookies();
  const previewCookie = cookieStore.get(PREVIEW_COOKIE_NAME)?.value;
  const sessionCookie = cookieStore.get("mock_session_v4")?.value;

  let hasPortalSession = false;
  if (sessionCookie) {
    try {
      const parsed = JSON.parse(Buffer.from(sessionCookie, "base64").toString("utf-8"));
      hasPortalSession = Boolean(parsed && (parsed.email || parsed.role));
    } catch {
      hasPortalSession = false;
    }
  }

  const initiallyUnlocked =
    verifyPreviewBypassToken(previewCookie) || hasPortalSession;

  return <UpdatingClient initiallyUnlocked={initiallyUnlocked} />;
}


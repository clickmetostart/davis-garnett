import type { Metadata } from "next";
import { cookies } from "next/headers";
import UpdatingClient from "./UpdatingClient";
import { PREVIEW_COOKIE_NAME, verifyPreviewBypassToken } from "@/lib/previewGate";
import { SITE_NAME, SITE_URL } from "@/lib/seo";

const UPDATING_TITLE = "Davis & Garnett | Updating Our Website";
const UPDATING_DESCRIPTION =
  "Davis & Garnett Real Estate Advisors at Align Right Realty Carrollwood is completing internal updates. Reach Mark Davis (941-737-4127) or Rachael Garnett (727-808-3344) directly.";
const UPDATING_OG_IMAGE =
  "/new-images/updated-dec-2026/mark-davis-rachael-garnett-homepage-center.jpg?v=2";

export const metadata: Metadata = {
  title: UPDATING_TITLE,
  description: UPDATING_DESCRIPTION,
  openGraph: {
    title: UPDATING_TITLE,
    description: UPDATING_DESCRIPTION,
    url: SITE_URL,
    siteName: SITE_NAME,
    locale: "en_US",
    type: "website",
    images: [
      {
        url: UPDATING_OG_IMAGE,
        width: 1728,
        height: 2304,
        alt: "Mark Davis and Rachael Garnett — Davis & Garnett Real Estate Advisors",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: UPDATING_TITLE,
    description: UPDATING_DESCRIPTION,
    images: [UPDATING_OG_IMAGE],
  },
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


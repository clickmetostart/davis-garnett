"use client";

import React, { useEffect, useState, useCallback, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  Sparkles,
  Send,
  Share2,
  Mail,
  BookOpen,
  Copy,
  Check,
  ExternalLink,
  Monitor,
  Smartphone,
  Download,
  Calendar,
  Trash2,
  Plus,
  Image as ImageIcon,
  Upload,
  RefreshCw,
  X,
} from 'lucide-react';
import { compressImageForUpload } from '@/lib/clientImage';
import type {
  CmsContentType,
  CmsPost,
  DripCampaign,
  SocialPlatformKey,
  SocialPlatformPack,
} from '@/types/cms';

const CONTENT_TYPES: Array<{ id: CmsContentType; label: string }> = [
  { id: 'guide', label: 'Guide' },
  { id: 'qa', label: 'Q&A' },
  { id: 'article', label: 'Article / Update' },
  { id: 'event', label: 'Event' },
  { id: 'listing_spotlight', label: 'Listing Post' },
  { id: 'featured_listing', label: 'Featured Listing' },
];

const SOCIAL_PLATFORMS: Array<{
  key: SocialPlatformKey;
  name: string;
  popupUrl: string;
  steps: string[];
}> = [
    {
      key: 'instagram',
      name: 'Instagram',
      popupUrl: 'https://www.instagram.com/',
      steps: [
        'Click "Open Instagram Popup" (stays logged into your own browser).',
        'Tap "+" Create, upload your photo, and click "Copy Caption + Hashtags".',
        'Paste, post natively for top reach, and drop the link in your first comment or bio.',
      ],
    },
    {
      key: 'facebook',
      name: 'Facebook (Personal & Page)',
      popupUrl: 'https://www.facebook.com/',
      steps: [
        'Click "Open Facebook Popup" in your logged-in browser.',
        'Click "Copy Caption", paste into Create Post, and attach your photo.',
        'Post natively, then paste the Link in the First Comment for better algorithm reach.',
      ],
    },
    {
      key: 'linkedin',
      name: 'LinkedIn',
      popupUrl: 'https://www.linkedin.com/feed/',
      steps: [
        'Open LinkedIn Popup and click "Start a post".',
        'Click "Copy Caption" and attach your photo or flyer.',
        'Post, then paste the full article link in the first comment.',
      ],
    },
    {
      key: 'google_business',
      name: 'Google Business Profile',
      popupUrl: 'https://business.google.com/',
      steps: [
        'Open Google Business Profile and click "Add Update".',
        'Upload your photo and paste the copied update text.',
        'Add the "Learn More" button link and publish.',
      ],
    },
    {
      key: 'nextdoor',
      name: 'Nextdoor',
      popupUrl: 'https://nextdoor.com/',
      steps: [
        'Open Nextdoor Popup and click "Post" in your neighborhood feed.',
        'Paste the neighbor-friendly update and attach a photo.',
        'Publish to reach nearby Tampa Bay homeowners directly.',
      ],
    },
  ];

const ROLE_HAT_OPTIONS = [
  { id: 'community_voice', label: 'Community Voice & Local Guide' },
  { id: 'listing_agent', label: 'Listing Agent (For Sellers)' },
  { id: 'buyers_agent', label: "Buyer's Agent (For Buyers)" },
  { id: 'commercial_investor', label: 'Commercial & Land Advisor' },
  { id: 'open_house_sales', label: 'Open House & Recent Sales' },
] as const;

const TRENDING_STARTER_PILLS: Array<{
  id: string;
  label: string;
  contentType: CmsContentType;
  roleHat: string;
  topic: string;
}> = [
    {
      id: 'rates',
      label: '📉 Mortgage Rates & Buydowns',
      contentType: 'article',
      roleHat: 'buyers_agent',
      topic: 'Where Tampa Bay Mortgage Rates Stand Right Now & How 2-1 Buydowns Help Buyers',
    },
    {
      id: 'programs',
      label: '🏠 New Loan & FL Housing Programs',
      contentType: 'guide',
      roleHat: 'buyers_agent',
      topic: 'New Florida Homebuyer Loan & Down-Payment Assistance Programs You Should Know About',
    },
    {
      id: 'open_house',
      label: '🏡 Weekend Open House',
      contentType: 'event',
      roleHat: 'open_house_sales',
      topic: 'Weekend Open House Invitation & Neighborhood Tour in Tampa Bay',
    },
    {
      id: 'just_sold',
      label: '🎉 Just Sold / Recent Sales',
      contentType: 'article',
      roleHat: 'open_house_sales',
      topic: 'What Just Sold Around Tampa Bay & What It Means If You Are Thinking of Moving',
    },
    {
      id: 'community',
      label: '🌴 Community Voice',
      contentType: 'guide',
      roleHat: 'community_voice',
      topic: 'Local Tampa Bay Neighborhood Spotlight: Lifestyle, Schools, Parks & Hidden Gems',
    },
    {
      id: 'commercial',
      label: '🏢 Commercial & Land Trends',
      contentType: 'article',
      roleHat: 'commercial_investor',
      topic: 'Tampa Bay Commercial, Mixed-Use & Land Opportunities Business Owners Are Watching',
    },
  ];

function MarketingStudioInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [activeTab, setActiveTab] = useState<'writer' | 'social' | 'email' | 'library'>('writer');

  // Shared loaded data
  const [listings, setListings] = useState<any[]>([]);
  const [posts, setPosts] = useState<CmsPost[]>([]);
  const [drips, setDrips] = useState<DripCampaign[]>([]);
  const [leads, setLeads] = useState<any[]>([]);
  const [labels, setLabels] = useState<string[]>([]);

  // Tab 1: Writer State
  const [entryMode, setEntryMode] = useState<'topic' | 'rough_notes' | 'listing'>('topic');
  const [contentType, setContentType] = useState<CmsContentType>('article');
  const [agentVoice, setAgentVoice] = useState('Mark Davis & Rachael Garnett');
  const [roleHat, setRoleHat] = useState('community_voice');
  const [includeLiveTrends, setIncludeLiveTrends] = useState(true);
  const [suggestedLinks, setSuggestedLinks] = useState<Array<{ title: string; url: string; type: string }>>([]);
  const [researchSources, setResearchSources] = useState<Array<{ title: string; url: string }>>([]);
  const [gapFilterType, setGapFilterType] = useState<'all' | 'article' | 'guide' | 'qa' | 'event'>('all');
  const [gapFocusArea, setGapFocusArea] = useState('');
  const [loadingGaps, setLoadingGaps] = useState(false);
  const [gapMeta, setGapMeta] = useState<{ existingCount: number; provider: string } | null>(null);
  const [gapSuggestions, setGapSuggestions] = useState<
    Array<{
      title: string;
      contentType: CmsContentType;
      roleHat: string;
      whyGap: string;
      targetKeywords: string;
      suggestedInternalLink?: string;
    }>
  >([]);
  const [topic, setTopic] = useState('');
  const [roughNotes, setRoughNotes] = useState('');
  const [selectedListingId, setSelectedListingId] = useState('');
  const [generating, setGenerating] = useState(false);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [postTitle, setPostTitle] = useState('');
  const [postSlug, setPostSlug] = useState('');
  const [postExcerpt, setPostExcerpt] = useState('');
  const [postBody, setPostBody] = useState('');
  const [heroImage, setHeroImage] = useState('');
  const [scheduledDate, setScheduledDate] = useState('');
  const [alsoFeatureListing, setAlsoFeatureListing] = useState(false);
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [savingPost, setSavingPost] = useState(false);
  const [saveNotice, setSaveNotice] = useState('');

  // Hero Photo Studio (AI Image Gen + Upload)
  const [generatingPhoto, setGeneratingPhoto] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [photoPrompt, setPhotoPrompt] = useState('');
  const [showAiPhotoBox, setShowAiPhotoBox] = useState(false);
  const [photoStatus, setPhotoStatus] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);
  const heroFileInputRef = React.useRef<HTMLInputElement | null>(null);

  // Tab 2: Social Launchpad State
  const [socialPacks, setSocialPacks] = useState<Partial<Record<SocialPlatformKey, SocialPlatformPack>>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Branded Email & Drips State
  const [emailMode, setEmailMode] = useState<'quick' | 'segment' | 'drip'>('quick');
  const [senderAgent, setSenderAgent] = useState<'both' | 'mark' | 'rachael'>('both');
  const [emailSubject, setEmailSubject] = useState('');
  const [emailHeading, setEmailHeading] = useState('');
  const [emailBody, setEmailBody] = useState('');
  const [emailCtaLabel, setEmailCtaLabel] = useState('Visit Davis & Garnett');
  const [emailCtaUrl, setEmailCtaUrl] = useState('https://www.davisgarnettsells.com');
  const [quickRecipients, setQuickRecipients] = useState('');
  const [segmentLabel, setSegmentLabel] = useState('All Leads');
  const [emailPreviewHtml, setEmailPreviewHtml] = useState('');
  const [sendingEmail, setSendingEmail] = useState(false);
  const [emailStatusMsg, setEmailStatusMsg] = useState('');

  // Gemini AI Status & 1-Click Rewrite
  const [geminiStatus, setGeminiStatus] = useState<{
    configured: boolean;
    model: string;
    envKeyName: string | null;
  } | null>(null);
  const [showGeminiModal, setShowGeminiModal] = useState(false);
  const [testingGemini, setTestingGemini] = useState(false);
  const [geminiTestResult, setGeminiTestResult] = useState('');
  const [polishingBody, setPolishingBody] = useState(false);

  // New Drip Campaign State
  const [newDripName, setNewDripName] = useState('');
  const [newDripAudience, setNewDripAudience] = useState('All Leads');

  const loadAll = useCallback(async () => {
    try {
      const [listRes, postRes, dripRes, leadRes, lblRes, aiRes] = await Promise.all([
        fetch('/api/listings').then((r) => r.json()).catch(() => []),
        fetch('/api/marketing/content').then((r) => r.json()).catch(() => ({})),
        fetch('/api/marketing/drips').then((r) => r.json()).catch(() => ({})),
        fetch('/api/leads').then((r) => r.json()).catch(() => ({})),
        fetch('/api/labels').then((r) => r.json()).catch(() => ({})),
        fetch('/api/ai/assist').then((r) => r.json()).catch(() => null),
      ]);
      setListings(Array.isArray(listRes) ? listRes : []);
      setPosts(Array.isArray(postRes?.posts) ? postRes.posts : []);
      setDrips(Array.isArray(dripRes?.drips) ? dripRes.drips : []);
      setLeads(Array.isArray(leadRes?.leads) ? leadRes.leads : []);
      const normalizedLabels = Array.isArray(lblRes?.labels)
        ? lblRes.labels
          .map((l: any) => (typeof l === 'string' ? l : String(l?.name || '')))
          .filter(Boolean)
        : [];
      setLabels(normalizedLabels);
      if (aiRes && typeof aiRes.configured === 'boolean') setGeminiStatus(aiRes);
    } catch (e) {
      console.error(e);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  // Sync URL query params (?tab=, ?fromListing=, ?image=)
  useEffect(() => {
    const t = searchParams.get('tab');
    if (t === 'writer' || t === 'social' || t === 'email' || t === 'library') {
      setActiveTab(t);
    }
    const img = searchParams.get('image');
    if (img) {
      setHeroImage(img);
    }
    const fromListing = searchParams.get('fromListing');
    if (fromListing && listings.length > 0) {
      const found = listings.find((l) => String(l.id) === String(fromListing));
      if (found) {
        setEntryMode('listing');
        setContentType('listing_spotlight');
        setSelectedListingId(String(found.id));
        if (!postTitle) {
          setPostTitle(found.title || found.streetAddress || 'Featured Listing');
        }
        if (!heroImage && found.images?.[0]?.url) {
          setHeroImage(found.images[0].url);
        }
      }
    }
  }, [searchParams, listings]); // eslint-disable-line react-hooks/exhaustive-deps

  const refreshEmailPreview = useCallback(async () => {
    try {
      const res = await fetch('/api/marketing/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'preview',
          subject: emailSubject || postTitle || 'Davis & Garnett Update',
          heading: emailHeading || emailSubject || postTitle || 'Davis & Garnett Update',
          bodyText: emailBody || postBody.replace(/## /g, '') || 'Hello! Wanted to share a quick update with you.',
          ctaLabel: emailCtaLabel,
          ctaUrl: emailCtaUrl,
          senderAgent,
        }),
      });
      const d = await res.json();
      if (d?.html) setEmailPreviewHtml(d.html);
    } catch (e) {
      console.error(e);
    }
  }, [emailSubject, emailHeading, emailBody, emailCtaLabel, emailCtaUrl, senderAgent, postTitle, postBody]);

  useEffect(() => {
    if (activeTab !== 'email') return;
    const t = setTimeout(() => {
      refreshEmailPreview();
    }, 450);
    return () => clearTimeout(t);
  }, [activeTab, refreshEmailPreview]);

  const handleGenerateAi = async () => {
    setGenerating(true);
    setSaveNotice('');
    try {
      const listingObj = listings.find((l) => String(l.id) === String(selectedListingId)) || null;
      const res = await fetch('/api/marketing/ai-draft', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: entryMode,
          contentType,
          topic,
          roughNotes,
          listing: listingObj,
          agentVoice,
          roleHat,
          includeLiveTrends,
        }),
      });
      const data = await res.json();
      if (res.ok && data.draft) {
        const d = data.draft;
        setPostTitle(d.title || '');
        setPostSlug(d.slug || '');
        setPostExcerpt(d.excerpt || '');
        setPostBody(d.bodyMarkdown || '');
        setEmailSubject(d.emailSubject || d.title || '');
        setEmailHeading(d.title || '');
        setEmailBody(d.emailBody || d.excerpt || '');
        if (listingObj?.images?.[0]?.url && !heroImage) {
          setHeroImage(listingObj.images[0].url);
        }
        if (d.social) {
          setSocialPacks(d.social);
        }
        setSuggestedLinks(Array.isArray(data.suggestedLinks) ? data.suggestedLinks : []);
        setResearchSources(Array.isArray(data.researchSources) ? data.researchSources : []);
        setSaveNotice(
          `AI draft ready (${data.provider === 'gemini'
            ? `Gemini ${data.model || ''}${data.liveResearchUsed ? ' + Live Web Trends' : ''}`
            : 'D&G Studio Template + Sitemap Links'
          })! Edit anything below.`
        );
      }
    } finally {
      setGenerating(false);
    }
  };

  const handleGenerateAiPhoto = async () => {
    setGeneratingPhoto(true);
    setPhotoStatus(null);
    try {
      const res = await fetch('/api/marketing/generate-image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: postTitle,
          topic,
          excerpt: postExcerpt,
          contentType,
          customPrompt: photoPrompt,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.url) {
        setHeroImage(data.url);
        setShowAiPhotoBox(false);
        setPhotoStatus({
          type: 'ok',
          msg: 'New AI photo created! Save or publish to add it to Site Photo Review.',
        });
      } else {
        setPhotoStatus({
          type: 'err',
          msg: data.error || 'Could not generate AI photo right now.',
        });
      }
    } catch {
      setPhotoStatus({
        type: 'err',
        msg: 'Network error while creating AI photo.',
      });
    } finally {
      setGeneratingPhoto(false);
    }
  };

  const handleUploadHeroFile = async (file: File) => {
    setUploadingPhoto(true);
    setPhotoStatus(null);
    try {
      const compressed = await compressImageForUpload(file);
      const res = await fetch('/api/media/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(compressed),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.url) {
        setHeroImage(data.url);
        setPhotoStatus({
          type: 'ok',
          msg: 'Image uploaded! Save or publish to add it to Site Photo Review.',
        });
      } else {
        setPhotoStatus({
          type: 'err',
          msg: data.error || 'Unable to upload image right now.',
        });
      }
    } catch {
      setPhotoStatus({
        type: 'err',
        msg: 'Error processing uploaded image.',
      });
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleSavePost = async (status: 'draft' | 'scheduled' | 'published') => {
    if (!postTitle.trim()) {
      setSaveNotice('Please add a title before saving.');
      return;
    }
    setSavingPost(true);
    setSaveNotice('');
    try {
      const res = await fetch('/api/marketing/content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingId,
          title: postTitle.trim(),
          slug: postSlug.trim() || undefined,
          contentType,
          status,
          scheduledFor: status === 'scheduled' ? scheduledDate || new Date().toISOString().slice(0, 10) : undefined,
          authorName: agentVoice,
          excerpt: postExcerpt.trim(),
          bodyMarkdown: postBody.trim(),
          heroImage: heroImage.trim() || undefined,
          linkedListingId: selectedListingId || undefined,
          alsoFeatureListing,
          emailSubject,
          emailBody,
          social: socialPacks,
        }),
      });
      const data = await res.json();
      if (res.ok && data.post) {
        setEditingId(data.post.id);
        setPostSlug(data.post.slug);
        setEmailCtaUrl(`${window.location.origin}/insights/${data.post.slug}`);
        await loadAll();
        setSaveNotice(
          status === 'published'
            ? `Published live at /insights/${data.post.slug}!`
            : status === 'scheduled'
              ? `Scheduled on Master Calendar for ${data.post.scheduledFor}!`
              : 'Saved to Published Library as Draft.'
        );
      }
    } finally {
      setSavingPost(false);
    }
  };

  const copyText = (key: string, val: string) => {
    navigator.clipboard.writeText(val);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleSendEmail = async (sendMode: 'test' | 'quick' | 'segment') => {
    setSendingEmail(true);
    setEmailStatusMsg('');
    try {
      const res = await fetch('/api/marketing/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: sendMode,
          subject: emailSubject || postTitle || 'Davis & Garnett Update',
          heading: emailHeading || emailSubject || postTitle || 'Davis & Garnett Update',
          bodyText: emailBody || postBody.replace(/## /g, ''),
          ctaLabel: emailCtaLabel,
          ctaUrl: emailCtaUrl,
          senderAgent,
          recipients: quickRecipients,
          segmentLabel,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setEmailStatusMsg(data.error || 'Could not send email.');
      } else {
        setEmailStatusMsg(
          data.mocked
            ? `Preview send simulated for ${data.sentCount} recipient(s) (Gmail OAuth env not active locally).`
            : `Sent branded email to ${data.sentCount} recipient(s)!`
        );
      }
    } finally {
      setSendingEmail(false);
    }
  };

  const handleCreateDrip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDripName.trim()) return;
    const res = await fetch('/api/marketing/drips', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newDripName.trim(), audienceLabel: newDripAudience }),
    });
    if (res.ok) {
      setNewDripName('');
      loadAll();
    }
  };

  const toggleDripStatus = async (drip: DripCampaign) => {
    await fetch('/api/marketing/drips', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: drip.id,
        status: drip.status === 'active' ? 'paused' : 'active',
      }),
    });
    loadAll();
  };

  const testGeminiConnection = async () => {
    setTestingGemini(true);
    setGeminiTestResult('');
    try {
      const res = await fetch('/api/ai/assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'test_connection' }),
      });
      const d = await res.json();
      if (d.ok) {
        setGeminiTestResult(`Connected! (${d.model}): "${d.reply}"`);
        setGeminiStatus({ configured: true, model: d.model, envKeyName: 'GEMINI_API_KEY' });
      } else {
        setGeminiTestResult(d.error || d.message || 'GEMINI_API_KEY is not set yet.');
      }
    } finally {
      setTestingGemini(false);
    }
  };

  const handlePolishBody = async (instruction: string) => {
    if (!postBody.trim()) return;
    setPolishingBody(true);
    try {
      const res = await fetch('/api/ai/assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'polish_text',
          text: postBody,
          instruction,
          agentVoice,
          roleHat,
          context: `Marketing ${contentType}: ${postTitle || 'Real Estate Post'}`,
        }),
      });
      const d = await res.json();
      if (res.ok && d.text) {
        setPostBody(d.text);
        setSaveNotice(
          d.provider === 'gemini'
            ? `Updated with Gemini AI (${d.model})!`
            : 'Updated with Studio template polish (connect Gemini for custom AI rewrites).'
        );
      }
    } finally {
      setPolishingBody(false);
    }
  };

  const switchTab = (tab: 'writer' | 'social' | 'email' | 'library') => {
    setActiveTab(tab);
    router.push(`/clickme/marketing?tab=${tab}`);
  };

  return (
    <div className="p-5 sm:p-8 max-w-[1440px] mx-auto space-y-6">
      {/* Studio Header + Clear 4-Tab Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#9A7D3A]">
              All-In-One Content, Email &amp; Social
            </span>
            {geminiStatus && (
              <button
                type="button"
                onClick={() => setShowGeminiModal(true)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border cursor-pointer ${geminiStatus.configured
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-[#fdf8eb] text-[#9A7D3A] border-[#D4AF37]/60'
                  }`}
              >
                <Sparkles className="w-3 h-3" />
                {geminiStatus.configured
                  ? `Gemini AI Live (${geminiStatus.model})`
                  : 'Template Mode · Connect Gemini AI'}
              </button>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-gray-900">
            Marketing Studio
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Write or polish with AI, preview live, publish to your site, share natively on social, and send branded Davis &amp; Garnett emails.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 bg-white border border-gray-200 rounded-2xl p-1.5 shadow-xs">
          {[
            { id: 'writer', label: '1. Write & Publish', icon: Sparkles },
            { id: 'social', label: '2. Social Launchpad', icon: Share2 },
            { id: 'email', label: '3. Branded Emails & Drips', icon: Mail },
            { id: 'library', label: `4. Saved Library (${posts.length})`, icon: BookOpen },
          ].map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => switchTab(t.id as any)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${active ? 'bg-[#111111] text-[#D4AF37]' : 'text-gray-600 hover:bg-gray-100'
                  }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: WRITE & PUBLISH */}
      {activeTab === 'writer' && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* Left Editor */}
          <div className="xl:col-span-7 space-y-5">
            {/* Step A: Pick How to Start */}
            <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-xs space-y-4">
              <div className="text-xs font-extrabold uppercase tracking-wider text-gray-500">
                Step 1 — How do you want to start?
              </div>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'topic', label: 'Give AI a Topic' },
                  { id: 'rough_notes', label: 'Polish Rough Notes' },
                  { id: 'listing', label: 'Pick a Listing' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setEntryMode(m.id as any)}
                    className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${entryMode === m.id
                        ? 'bg-[#111111] text-white border-[#111111]'
                        : 'bg-gray-50 text-gray-700 border-gray-200 hover:border-[#D4AF37]'
                      }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold uppercase text-gray-500 mb-1">
                    Post Type
                  </label>
                  <select
                    value={contentType}
                    onChange={(e) => setContentType(e.target.value as CmsContentType)}
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm bg-white"
                  >
                    {CONTENT_TYPES.map((ct) => (
                      <option key={ct.id} value={ct.id}>
                        {ct.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-gray-500 mb-1">
                    Advisor Voice
                  </label>
                  <select
                    value={agentVoice}
                    onChange={(e) => setAgentVoice(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm bg-white"
                  >
                    <option value="Mark Davis & Rachael Garnett">Mark &amp; Rachael (Team)</option>
                    <option value="Mark Davis">Mark Davis</option>
                    <option value="Rachael Garnett">Rachael Garnett</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold uppercase text-gray-500 mb-1">
                    Role / Perspective
                  </label>
                  <select
                    value={roleHat}
                    onChange={(e) => setRoleHat(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-sm bg-white"
                  >
                    {ROLE_HAT_OPTIONS.map((rh) => (
                      <option key={rh.id} value={rh.id}>
                        {rh.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* 1-Tap Newsworthy Trend Starters */}
              <div>
                <div className="text-[11px] font-bold uppercase text-gray-500 mb-1.5">
                  1-Tap Newsworthy Ideas (Rates, Programs, Open Houses, Sales, Community)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {TRENDING_STARTER_PILLS.map((pill) => (
                    <button
                      key={pill.id}
                      type="button"
                      onClick={() => {
                        setEntryMode('topic');
                        setContentType(pill.contentType);
                        setRoleHat(pill.roleHat);
                        setTopic(pill.topic);
                      }}
                      className="px-2.5 py-1 rounded-full bg-gray-100 hover:bg-[#fdf8eb] border border-gray-200 hover:border-[#D4AF37] text-[11px] font-bold text-gray-700 cursor-pointer transition-colors"
                    >
                      {pill.label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-semibold text-gray-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeLiveTrends}
                  onChange={(e) => setIncludeLiveTrends(e.target.checked)}
                />
                Pull live market news, mortgage rates, housing programs &amp; weave davisgarnettsells.com sitemap links
              </label>

              {entryMode === 'topic' && (
                <input
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="Type any topic (e.g., Why Carrollwood homes are moving fast this spring)"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm"
                />
              )}

              {entryMode === 'rough_notes' && (
                <textarea
                  rows={3}
                  value={roughNotes}
                  onChange={(e) => setRoughNotes(e.target.value)}
                  placeholder="Type 2 messy sentences from your phone (e.g., Just closed on a waterfront lot in Apollo Beach, buyers had 3 offers, here is what made theirs win...)"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm"
                />
              )}

              {entryMode === 'listing' && (
                <div className="space-y-2">
                  <select
                    value={selectedListingId}
                    onChange={(e) => {
                      setSelectedListingId(e.target.value);
                      const found = listings.find((l) => String(l.id) === e.target.value);
                      if (found?.images?.[0]?.url) setHeroImage(found.images[0].url);
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm bg-white"
                  >
                    <option value="">Choose one of your listings...</option>
                    {listings.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.title} ({l.askingPrice || l.askingRent || l.city})
                      </option>
                    ))}
                  </select>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-gray-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={alsoFeatureListing}
                      onChange={(e) => setAlsoFeatureListing(e.target.checked)}
                    />
                    Also mark this listing as Featured on the website when published
                  </label>
                </div>
              )}

              <button
                type="button"
                onClick={handleGenerateAi}
                disabled={generating}
                className="w-full py-3 rounded-xl bg-[#D4AF37] text-[#111111] hover:bg-[#111111] hover:text-white font-extrabold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                {generating ? 'Writing Article, Email & All 5 Social Posts...' : 'Generate Full Post + Email + Social With AI'}
              </button>
            </div>

            {/* AI Content Gap Finder (Scan Sitemap for Missing Articles, Guides, FAQs, Events) */}
            <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-xs space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[#9A7D3A]">
                    AI Content Gap Finder
                  </span>
                  <p className="text-xs text-gray-500">
                    Scan your live sitemap for missing articles, guides, FAQs, or events — or type your own topic above anytime.
                  </p>
                </div>
                {gapMeta && (
                  <span className="text-[11px] font-bold text-gray-400">
                    Scanned {gapMeta.existingCount} live pages
                  </span>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'all', label: 'All Types' },
                  { id: 'article', label: 'Articles' },
                  { id: 'guide', label: 'Guides' },
                  { id: 'qa', label: 'FAQs / Q&As' },
                  { id: 'event', label: 'Events' },
                ].map((ft) => (
                  <button
                    key={ft.id}
                    type="button"
                    onClick={() => setGapFilterType(ft.id as any)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold border cursor-pointer ${gapFilterType === ft.id
                        ? 'bg-[#111111] text-white border-[#111111]'
                        : 'bg-gray-50 text-gray-600 border-gray-200 hover:border-[#D4AF37]'
                      }`}
                  >
                    {ft.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={gapFocusArea}
                  onChange={(e) => setGapFocusArea(e.target.value)}
                  placeholder="Optional focus (e.g., Wesley Chapel, 55+, Commercial, First-Time Buyers)"
                  className="flex-1 px-3.5 py-2 rounded-xl border border-gray-200 text-xs"
                />
                <button
                  type="button"
                  disabled={loadingGaps}
                  onClick={async () => {
                    setLoadingGaps(true);
                    try {
                      const res = await fetch('/api/marketing/suggest-gaps', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          filterType: gapFilterType,
                          focusArea: gapFocusArea,
                          agentVoice,
                        }),
                      });
                      const d = await res.json();
                      if (res.ok && Array.isArray(d.suggestions)) {
                        setGapSuggestions(d.suggestions);
                        setGapMeta({ existingCount: d.existingCount || 0, provider: d.provider || 'template' });
                      }
                    } finally {
                      setLoadingGaps(false);
                    }
                  }}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#111111] text-white hover:bg-[#D4AF37] hover:text-[#111111] text-xs font-bold shrink-0 cursor-pointer transition-colors"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {loadingGaps ? 'Scanning Sitemap...' : 'Scan Sitemap & Suggest Gaps'}
                </button>
              </div>

              {gapSuggestions.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                  {gapSuggestions.map((sg, idx) => (
                    <div key={idx} className="p-3.5 rounded-xl border border-gray-200 bg-[#fbfaf7] flex flex-col justify-between gap-2.5">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="px-2 py-0.5 rounded bg-[#111111] text-[#D4AF37] text-[10px] font-bold uppercase">
                            {sg.contentType === 'qa' ? 'FAQ / Q&A' : sg.contentType}
                          </span>
                          <span className="text-[10px] font-bold text-gray-500 uppercase">
                            {sg.roleHat.replace('_', ' ')}
                          </span>
                        </div>
                        <div className="text-xs font-extrabold text-gray-900 leading-snug">{sg.title}</div>
                        <p className="text-[11px] text-gray-600 leading-relaxed">{sg.whyGap}</p>
                      </div>
                      <div className="flex items-center gap-1.5 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setEntryMode('topic');
                            setContentType(sg.contentType);
                            setRoleHat(sg.roleHat);
                            setTopic(sg.title);
                          }}
                          className="px-2.5 py-1.5 rounded-lg bg-white border border-gray-200 hover:border-black text-[11px] font-bold cursor-pointer"
                        >
                          Load Topic
                        </button>
                        <button
                          type="button"
                          disabled={generating}
                          onClick={async () => {
                            setEntryMode('topic');
                            setContentType(sg.contentType);
                            setRoleHat(sg.roleHat);
                            setTopic(sg.title);
                            setGenerating(true);
                            setSaveNotice('');
                            try {
                              const res = await fetch('/api/marketing/ai-draft', {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({
                                  mode: 'topic',
                                  contentType: sg.contentType,
                                  topic: sg.title,
                                  agentVoice,
                                  roleHat: sg.roleHat,
                                  includeLiveTrends,
                                }),
                              });
                              const data = await res.json();
                              if (res.ok && data.draft) {
                                const dr = data.draft;
                                setPostTitle(dr.title || '');
                                setPostSlug(dr.slug || '');
                                setPostExcerpt(dr.excerpt || '');
                                setPostBody(dr.bodyMarkdown || '');
                                setEmailSubject(dr.emailSubject || dr.title || '');
                                setEmailHeading(dr.title || '');
                                setEmailBody(dr.emailBody || dr.excerpt || '');
                                if (dr.social) setSocialPacks(dr.social);
                                setSuggestedLinks(Array.isArray(data.suggestedLinks) ? data.suggestedLinks : []);
                                setResearchSources(Array.isArray(data.researchSources) ? data.researchSources : []);
                                setSaveNotice(`AI draft ready for "${dr.title}"! Edit anything below.`);
                              }
                            } finally {
                              setGenerating(false);
                            }
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#D4AF37] text-[#111111] hover:bg-[#111111] hover:text-white text-[11px] font-bold cursor-pointer"
                        >
                          <Sparkles className="w-3 h-3" /> Write This Now
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Step B: Edit & Publish */}
            <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-gray-500">
                  Step 2 — Review, Tweak &amp; Publish
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={heroFileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (file) {
                        void handleUploadHeroFile(file);
                      }
                    }}
                  />
                  <button
                    type="button"
                    disabled={generatingPhoto}
                    onClick={() => setShowAiPhotoBox((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#fdf8eb] border border-[#D4AF37]/60 text-[#9A7D3A] hover:bg-[#D4AF37] hover:text-[#111111] text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {generatingPhoto ? 'Creating AI Photo...' : 'Create New AI Photo'}
                  </button>
                  <button
                    type="button"
                    disabled={uploadingPhoto}
                    onClick={() => heroFileInputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gray-100 border border-gray-300 text-gray-800 hover:bg-[#111111] hover:text-white text-xs font-bold transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    {uploadingPhoto ? 'Uploading...' : 'Upload Image'}
                  </button>
                </div>
              </div>

              {showAiPhotoBox && (
                <div className="p-3.5 rounded-xl bg-[#fdf8eb] border border-[#D4AF37]/50 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#9A7D3A]">
                      Create Custom D&amp;G Hero Photo with Gemini AI
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowAiPhotoBox(false)}
                      className="text-gray-400 hover:text-gray-700 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={photoPrompt}
                      onChange={(e) => setPhotoPrompt(e.target.value)}
                      placeholder="Optional: describe the scene (e.g., bright coastal kitchen in St. Petersburg) — or leave blank to auto-match your post"
                      className="flex-1 px-3 py-2 rounded-lg border border-[#D4AF37]/40 bg-white text-xs text-gray-900"
                    />
                    <button
                      type="button"
                      disabled={generatingPhoto}
                      onClick={handleGenerateAiPhoto}
                      className="px-4 py-2 rounded-lg bg-[#111111] text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#111111] text-xs font-extrabold whitespace-nowrap inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${generatingPhoto ? 'animate-spin' : ''}`} />
                      {generatingPhoto ? 'Generating...' : 'Generate Photo Now'}
                    </button>
                  </div>
                </div>
              )}

              {photoStatus && (
                <div
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold border ${photoStatus.type === 'ok'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      : 'bg-amber-50 border-amber-200 text-amber-800'
                    }`}
                >
                  {photoStatus.msg}
                </div>
              )}

              <input
                type="text"
                value={postTitle}
                onChange={(e) => setPostTitle(e.target.value)}
                placeholder="Headline / Title..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-base font-bold"
              />
              <input
                type="text"
                value={postExcerpt}
                onChange={(e) => setPostExcerpt(e.target.value)}
                placeholder="Short 1-sentence summary..."
                className="w-full px-3.5 py-2 rounded-xl border border-gray-200 text-sm"
              />

              {heroImage && (
                <div className="rounded-xl border border-gray-200 bg-gray-50 p-2.5 flex items-center gap-3">
                  <img
                    src={heroImage}
                    alt="Hero photo thumbnail"
                    className="w-24 h-16 rounded-lg object-cover border border-gray-200 shrink-0 bg-white"
                  />
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="text-xs font-bold text-gray-800 truncate">
                      Hero Photo Attached
                    </div>
                    <Link
                      href="/clickme/image-review"
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[#9A7D3A] hover:underline"
                    >
                      Auto-added to Site Photo Review on save/publish — change or flag anytime →
                    </Link>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setHeroImage('');
                      setPhotoStatus(null);
                    }}
                    className="px-2.5 py-1 rounded-lg border border-gray-200 bg-white text-[11px] font-bold text-gray-600 hover:text-red-600 cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
              )}

              <input
                type="text"
                value={heroImage}
                onChange={(e) => setHeroImage(e.target.value)}
                placeholder="Hero Photo URL (auto-filled when you create or upload above)"
                className="w-full px-3.5 py-2 rounded-xl border border-gray-200 text-xs"
              />
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="text-[11px] font-bold text-gray-500">1-Click AI Rewrite:</span>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: '✨ Polish & Elevate', instr: 'Polish and elevate for clarity and warmth' },
                    { label: 'Shorten', instr: 'Make this shorter and punchier' },
                    { label: 'Make Warmer', instr: 'Make the tone warmer and more conversational' },
                    { label: 'Tampa Bay Hooks', instr: 'Add local Tampa Bay neighborhood context' },
                  ].map((btn) => (
                    <button
                      key={btn.label}
                      type="button"
                      disabled={polishingBody || !postBody.trim()}
                      onClick={() => handlePolishBody(btn.instr)}
                      className="px-2.5 py-1 rounded-lg bg-[#fdf8eb] border border-[#D4AF37]/50 text-[#9A7D3A] hover:bg-[#D4AF37] hover:text-[#111111] text-[11px] font-bold disabled:opacity-40 cursor-pointer"
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>
              </div>
              <textarea
                rows={9}
                value={postBody}
                onChange={(e) => setPostBody(e.target.value)}
                placeholder="Article body (use ## for section headings)..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm leading-relaxed"
              />

              {saveNotice && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800 flex flex-wrap items-center justify-between gap-2">
                  <span>{saveNotice}</span>
                  {postSlug && (
                    <Link
                      href={`/insights/${postSlug}`}
                      target="_blank"
                      className="inline-flex items-center gap-1 underline"
                    >
                      View Live Page <ExternalLink className="w-3 h-3" />
                    </Link>
                  )}
                </div>
              )}

              {(suggestedLinks.length > 0 || researchSources.length > 0) && (
                <div className="p-3.5 rounded-xl bg-[#fbfaf7] border border-gray-200 text-xs space-y-2">
                  {suggestedLinks.length > 0 && (
                    <div>
                      <div className="font-bold text-gray-700 mb-1">
                        Sitemap Links Woven Into Draft (davisgarnettsells.com):
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {suggestedLinks.map((lnk) => (
                          <a
                            key={lnk.url}
                            href={lnk.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2 py-0.5 rounded bg-white border border-gray-200 hover:border-[#D4AF37] text-[11px] font-semibold text-[#9A7D3A]"
                          >
                            {lnk.type}: {lnk.title}
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                  {researchSources.length > 0 && (
                    <div>
                      <div className="font-bold text-gray-700 mb-1">Live News &amp; Market Sources Referenced:</div>
                      <div className="flex flex-wrap gap-2">
                        {researchSources.map((src) => (
                          <a
                            key={src.url}
                            href={src.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="underline text-[11px] text-blue-700"
                          >
                            {src.title}
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-2">
                <button
                  type="button"
                  disabled={savingPost}
                  onClick={() => handleSavePost('draft')}
                  className="px-4 py-2.5 rounded-xl border border-gray-200 hover:border-black text-xs font-bold cursor-pointer"
                >
                  Save Draft
                </button>
                <div className="flex items-center gap-1.5">
                  <input
                    type="date"
                    value={scheduledDate}
                    onChange={(e) => setScheduledDate(e.target.value)}
                    className="px-2.5 py-2 rounded-xl border border-gray-200 text-xs"
                  />
                  <button
                    type="button"
                    disabled={savingPost}
                    onClick={() => handleSavePost('scheduled')}
                    className="inline-flex items-center gap-1 px-3.5 py-2.5 rounded-xl bg-purple-600 text-white text-xs font-bold cursor-pointer"
                  >
                    <Calendar className="w-3.5 h-3.5" /> Schedule
                  </button>
                </div>
                <button
                  type="button"
                  disabled={savingPost}
                  onClick={() => handleSavePost('published')}
                  className="ml-auto px-5 py-2.5 rounded-xl bg-[#111111] text-white hover:bg-[#D4AF37] hover:text-[#111111] text-xs font-extrabold transition-colors cursor-pointer"
                >
                  Publish Live Now
                </button>
              </div>

              <div className="pt-3 border-t border-gray-100 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => switchTab('social')}
                  className="px-3.5 py-2 rounded-xl bg-[#fdf8eb] border border-[#D4AF37]/50 text-[#9A7D3A] text-xs font-bold cursor-pointer"
                >
                  Next: Share on Social →
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!emailSubject) setEmailSubject(postTitle);
                    if (!emailHeading) setEmailHeading(postTitle);
                    if (!emailBody) setEmailBody(postBody.replace(/## /g, ''));
                    if (postSlug) setEmailCtaUrl(`${window.location.origin}/insights/${postSlug}`);
                    switchTab('email');
                  }}
                  className="px-3.5 py-2 rounded-xl bg-blue-50 border border-blue-200 text-blue-800 text-xs font-bold cursor-pointer"
                >
                  Next: Turn Into Branded Email →
                </button>
              </div>
            </div>
          </div>

          {/* Right: True Live Desktop / Mobile Preview */}
          <div className="xl:col-span-5 space-y-3">
            <div className="flex items-center justify-between bg-white rounded-2xl border border-gray-200 px-4 py-2.5">
              <span className="text-xs font-bold text-gray-700">Live Website Preview</span>
              <div className="inline-flex bg-gray-100 rounded-lg p-1">
                <button
                  type="button"
                  onClick={() => setPreviewDevice('desktop')}
                  className={`p-1.5 rounded cursor-pointer ${previewDevice === 'desktop' ? 'bg-white shadow-xs' : 'text-gray-500'}`}
                >
                  <Monitor className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewDevice('mobile')}
                  className={`p-1.5 rounded cursor-pointer ${previewDevice === 'mobile' ? 'bg-white shadow-xs' : 'text-gray-500'}`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="bg-[#f5f3ef] rounded-2xl border border-gray-200 p-4 flex justify-center">
              <div
                className={`bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden transition-all ${previewDevice === 'mobile' ? 'w-[340px]' : 'w-full'
                  }`}
              >
                <div className="bg-[#0A1628] text-white px-5 py-3 border-b-2 border-[#D4AF37] text-[10px] font-bold uppercase tracking-widest text-[#D4AF37]">
                  Davis &amp; Garnett · {contentType.replace('_', ' ')}
                </div>
                {heroImage && (
                  <img src={heroImage} alt="Preview" className="w-full h-44 object-cover" />
                )}
                <div className="p-5 space-y-3">
                  <h2 className="text-xl font-serif font-bold text-[#0A1628]">
                    {postTitle || 'Your Headline Appears Here'}
                  </h2>
                  {postExcerpt && <p className="text-xs text-gray-500 italic">{postExcerpt}</p>}
                  <div className="text-xs text-gray-700 whitespace-pre-line leading-relaxed">
                    {postBody || 'Click "Generate Full Post With AI" on the left or start typing to preview your page live.'}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SOCIAL MEDIA LAUNCHPAD */}
      {activeTab === 'social' && (
        <div className="space-y-5">
          <div className="bg-[#fdf8eb] border border-[#D4AF37]/50 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-extrabold text-gray-900">
                Why Guided Native Posting Beats Auto-Post Bots
              </h2>
              <p className="text-xs text-gray-700 mt-0.5">
                Instagram, Facebook, LinkedIn &amp; Nextdoor reward real native uploads with better reach — and popping open your own logged-in browser never breaks with expired tokens!
              </p>
            </div>
            {heroImage && (
              <a
                href={heroImage}
                download
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#111111] text-white text-xs font-bold shrink-0"
              >
                <Download className="w-3.5 h-3.5" /> Download Post Photo
              </a>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {SOCIAL_PLATFORMS.map((plat) => {
              const pack: SocialPlatformPack = socialPacks[plat.key] || {
                caption: postTitle
                  ? `${postTitle}\n\n${postExcerpt || 'Reach out to Davis & Garnett anytime for local Tampa Bay real estate advice.'}`
                  : 'Write or generate a post on Tab 1 first — or type your caption right here!',
                hashtags: '#TampaBayRealEstate #DavisAndGarnett',
                firstComment: postSlug ? `${typeof window !== 'undefined' ? window.location.origin : ''}/insights/${postSlug}` : '',
              };

              const updatePack = (field: keyof SocialPlatformPack, val: string) => {
                setSocialPacks((prev) => ({
                  ...prev,
                  [plat.key]: { ...pack, [field]: val },
                }));
              };

              return (
                <div key={plat.key} className="bg-white rounded-2xl border border-gray-200 p-5 shadow-xs space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-extrabold text-gray-900">{plat.name}</h3>
                    <div className="flex items-center gap-2">
                      {pack.postedAt ? (
                        <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold">
                          ✓ Posted
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => updatePack('postedAt', new Date().toISOString())}
                          className="px-2.5 py-1 rounded-lg border border-gray-200 text-[11px] font-bold hover:border-emerald-500 cursor-pointer"
                        >
                          Mark as Posted
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          window.open(plat.popupUrl, `${plat.key}_popup`, 'width=1024,height=780,noopener')
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#111111] text-white hover:bg-[#D4AF37] hover:text-[#111111] text-xs font-bold cursor-pointer"
                      >
                        Open Popup <ExternalLink className="w-3 h-3" />
                      </button>
                    </div>
                  </div>

                  <ol className="text-[11px] text-gray-600 space-y-1 list-decimal list-inside bg-gray-50 p-3 rounded-xl">
                    {plat.steps.map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ol>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-[11px] font-bold uppercase text-gray-500">Caption</label>
                      <button
                        type="button"
                        onClick={() => copyText(`${plat.key}-cap`, pack.caption)}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-[#9A7D3A] cursor-pointer"
                      >
                        {copiedKey === `${plat.key}-cap` ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        {copiedKey === `${plat.key}-cap` ? 'Copied!' : 'Copy Caption'}
                      </button>
                    </div>
                    <textarea
                      rows={3}
                      value={pack.caption}
                      onChange={(e) => updatePack('caption', e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs"
                    />
                  </div>

                  {pack.hashtags !== undefined && (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <label className="text-[11px] font-bold uppercase text-gray-500">Hashtags</label>
                        <button
                          type="button"
                          onClick={() => copyText(`${plat.key}-hash`, pack.hashtags)}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-[#9A7D3A] cursor-pointer"
                        >
                          {copiedKey === `${plat.key}-hash` ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          Copy Hashtags
                        </button>
                      </div>
                      <input
                        type="text"
                        value={pack.hashtags}
                        onChange={(e) => updatePack('hashtags', e.target.value)}
                        className="w-full px-3 py-1.5 rounded-xl border border-gray-200 text-xs"
                      />
                    </div>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        copyText(`${plat.key}-all`, `${pack.caption}\n\n${pack.hashtags || ''}`.trim())
                      }
                      className="px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-xs font-bold cursor-pointer"
                    >
                      {copiedKey === `${plat.key}-all` ? '✓ Copied All' : 'Copy Caption + Hashtags'}
                    </button>
                    {pack.firstComment && (
                      <button
                        type="button"
                        onClick={() => copyText(`${plat.key}-cmt`, pack.firstComment)}
                        className="px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-xs font-bold cursor-pointer"
                      >
                        {copiedKey === `${plat.key}-cmt` ? '✓ Copied Link' : 'Copy Link Comment'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: BRANDED EMAILS & DRIPS */}
      {activeTab === 'email' && (
        <div className="space-y-6">
          <div className="inline-flex bg-white border border-gray-200 rounded-xl p-1">
            {[
              { id: 'quick', label: 'Quick Notify (1–15 People)' },
              { id: 'segment', label: 'CRM Segment Blast' },
              { id: 'drip', label: `Drip Campaigns (${drips.length})` },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setEmailMode(m.id as any)}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer ${emailMode === m.id ? 'bg-[#111111] text-white' : 'text-gray-600 hover:bg-gray-100'
                  }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {emailMode === 'drip' ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <form onSubmit={handleCreateDrip} className="bg-white rounded-2xl border border-gray-200 p-6 shadow-xs space-y-4 h-fit">
                <h2 className="text-base font-extrabold text-gray-900">Create Automated Drip Campaign</h2>
                <input
                  required
                  type="text"
                  value={newDripName}
                  onChange={(e) => setNewDripName(e.target.value)}
                  placeholder="Campaign Name (e.g., Open House 7-Day Follow-Up)"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm"
                />
                <select
                  value={newDripAudience}
                  onChange={(e) => setNewDripAudience(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm bg-white"
                >
                  <option value="All Leads">All CRM Leads</option>
                  {labels.map((l) => (
                    <option key={l} value={l}>
                      Label: {l}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#111111] text-white hover:bg-[#D4AF37] hover:text-[#111111] text-xs font-bold cursor-pointer"
                >
                  <Plus className="w-4 h-4" /> Create Drip Campaign
                </button>
              </form>

              <div className="space-y-3">
                {drips.length === 0 ? (
                  <div className="bg-white rounded-2xl border border-dashed border-gray-200 p-8 text-center text-sm text-gray-500">
                    No drip campaigns saved yet — create your first one on the left!
                  </div>
                ) : (
                  drips.map((d) => (
                    <div key={d.id} className="bg-white rounded-2xl border border-gray-200 p-5 shadow-xs space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-sm font-extrabold text-gray-900">{d.name}</div>
                          <div className="text-xs text-gray-500">Audience: {d.audienceLabel}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleDripStatus(d)}
                          className={`px-3 py-1 rounded-full text-xs font-bold cursor-pointer ${d.status === 'active'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                            }`}
                        >
                          {d.status === 'active' ? 'Running' : 'Paused'}
                        </button>
                      </div>
                      <div className="space-y-1.5">
                        {d.steps.map((st, idx) => (
                          <div key={idx} className="p-2.5 rounded-xl bg-gray-50 text-xs">
                            <span className="font-bold text-[#9A7D3A]">Day {st.dayOffset}:</span>{' '}
                            <span className="font-bold text-gray-900">{st.subject}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
              <div className="xl:col-span-6 bg-white rounded-2xl border border-gray-200 p-6 shadow-xs space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase text-gray-500 mb-1">
                      Send As (Signature)
                    </label>
                    <select
                      value={senderAgent}
                      onChange={(e) => setSenderAgent(e.target.value as any)}
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm bg-white"
                    >
                      <option value="both">Mark &amp; Rachael (Team)</option>
                      <option value="mark">Mark Davis</option>
                      <option value="rachael">Rachael Garnett</option>
                    </select>
                  </div>
                  {emailMode === 'segment' ? (
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-gray-500 mb-1">
                        CRM Segment ({leads.length} total contacts)
                      </label>
                      <select
                        value={segmentLabel}
                        onChange={(e) => setSegmentLabel(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm bg-white"
                      >
                        <option value="All Leads">All CRM Leads</option>
                        {labels.map((l) => (
                          <option key={l} value={l}>
                            Label: {l}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <div>
                      <label className="block text-[11px] font-bold uppercase text-gray-500 mb-1">
                        Recipient Email(s)
                      </label>
                      <input
                        type="text"
                        value={quickRecipients}
                        onChange={(e) => setQuickRecipients(e.target.value)}
                        placeholder="client@email.com, partner@email.com"
                        className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
                      />
                    </div>
                  )}
                </div>

                <input
                  type="text"
                  value={emailSubject}
                  onChange={(e) => setEmailSubject(e.target.value)}
                  placeholder="Email Subject Line"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm font-bold"
                />
                <input
                  type="text"
                  value={emailHeading}
                  onChange={(e) => setEmailHeading(e.target.value)}
                  placeholder="Gold/Navy Header Headline"
                  className="w-full px-3.5 py-2 rounded-xl border border-gray-200 text-sm"
                />
                <textarea
                  rows={7}
                  value={emailBody}
                  onChange={(e) => setEmailBody(e.target.value)}
                  placeholder="Write your email message here..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-sm"
                />
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="text"
                    value={emailCtaLabel}
                    onChange={(e) => setEmailCtaLabel(e.target.value)}
                    placeholder="Button Text"
                    className="px-3 py-2 rounded-xl border border-gray-200 text-xs"
                  />
                  <input
                    type="url"
                    value={emailCtaUrl}
                    onChange={(e) => setEmailCtaUrl(e.target.value)}
                    placeholder="Button URL"
                    className="px-3 py-2 rounded-xl border border-gray-200 text-xs"
                  />
                </div>

                {emailStatusMsg && (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
                    {emailStatusMsg}
                  </div>
                )}

                <div className="flex flex-wrap gap-2 pt-2">
                  <button
                    type="button"
                    disabled={sendingEmail}
                    onClick={() => handleSendEmail('test')}
                    className="px-4 py-2.5 rounded-xl border border-gray-200 hover:border-black text-xs font-bold cursor-pointer"
                  >
                    Send Test to Myself
                  </button>
                  <button
                    type="button"
                    disabled={sendingEmail}
                    onClick={() => handleSendEmail(emailMode === 'segment' ? 'segment' : 'quick')}
                    className="ml-auto inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#111111] text-white hover:bg-[#D4AF37] hover:text-[#111111] text-xs font-extrabold cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {sendingEmail ? 'Sending...' : 'Send Branded Email Now'}
                  </button>
                </div>
              </div>

              <div className="xl:col-span-6 bg-[#f5f3ef] rounded-2xl border border-gray-200 p-4">
                <div className="text-xs font-bold text-gray-500 mb-2">
                  Live Branded Email Preview (Exact D&amp;G Header + Signature)
                </div>
                <div
                  className="bg-white rounded-xl overflow-hidden shadow-xs"
                  dangerouslySetInnerHTML={{ __html: emailPreviewHtml }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 4: SAVED & PUBLISHED LIBRARY */}
      {activeTab === 'library' && (
        <div className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
            <h2 className="text-base font-extrabold text-gray-900">Saved &amp; Published Posts</h2>
            <button
              type="button"
              onClick={() => switchTab('writer')}
              className="px-3.5 py-2 rounded-xl bg-[#111111] text-white text-xs font-bold cursor-pointer"
            >
              + Write New Post
            </button>
          </div>

          {posts.length === 0 ? (
            <div className="p-12 text-center text-sm text-gray-500">
              No saved posts yet. Start in <strong>Write &amp; Publish</strong> to create your first guide, Q&amp;A, or listing spotlight!
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              {posts.map((p) => (
                <div key={p.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 mb-1">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${p.status === 'published'
                            ? 'bg-emerald-100 text-emerald-800'
                            : p.status === 'scheduled'
                              ? 'bg-purple-100 text-purple-800'
                              : 'bg-gray-100 text-gray-700'
                          }`}
                      >
                        {p.status}
                      </span>
                      <span className="text-[11px] font-bold text-[#9A7D3A] uppercase">
                        {p.contentType.replace('_', ' ')}
                      </span>
                      {p.scheduledFor && (
                        <span className="text-[11px] text-gray-400">· Scheduled {p.scheduledFor}</span>
                      )}
                    </div>
                    <div className="text-base font-bold text-gray-900 truncate">{p.title}</div>
                    <div className="text-xs text-gray-500 truncate">{p.excerpt}</div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {p.status === 'published' && (
                      <Link
                        href={`/insights/${p.slug}`}
                        target="_blank"
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-50 text-emerald-700 text-xs font-bold"
                      >
                        View Live <ExternalLink className="w-3 h-3" />
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(p.id);
                        setPostTitle(p.title);
                        setPostSlug(p.slug);
                        setContentType(p.contentType);
                        setPostExcerpt(p.excerpt);
                        setPostBody(p.bodyMarkdown);
                        setHeroImage(p.heroImage || '');
                        setSocialPacks(p.social || {});
                        setEmailSubject(p.emailSubject || p.title);
                        setEmailBody(p.emailBody || p.excerpt);
                        switchTab('writer');
                      }}
                      className="px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-xs font-bold cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await fetch(`/api/marketing/content?id=${encodeURIComponent(p.id)}`, {
                          method: 'DELETE',
                        });
                        loadAll();
                      }}
                      className="p-1.5 text-gray-400 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Gemini AI Setup & Connection Test Modal */}
      {showGeminiModal && (
        <div
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setShowGeminiModal(false)}
        >
          <div
            className="w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-[#111111] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#D4AF37]" />
                <h3 className="text-base font-bold">Google Gemini AI Setup</h3>
              </div>
              <button type="button" onClick={() => setShowGeminiModal(false)} className="text-white/70 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs text-gray-700 leading-relaxed">
              <div className="p-3 rounded-xl bg-gray-50 border border-gray-200">
                <strong>Current Status:</strong>{' '}
                {geminiStatus?.configured ? (
                  <span className="text-emerald-700 font-bold">
                    Connected ({geminiStatus.model} via {geminiStatus.envKeyName})
                  </span>
                ) : (
                  <span className="text-amber-700 font-bold">
                    Using built-in templates until GEMINI_API_KEY is added
                  </span>
                )}
              </div>
              <ol className="list-decimal list-inside space-y-1.5">
                <li>
                  Create a Gemini API key at{' '}
                  <a
                    href="https://aistudio.google.com/apikey"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#9A7D3A] font-bold underline"
                  >
                    aistudio.google.com/apikey
                  </a>
                </li>
                <li>
                  Add <code className="px-1.5 py-0.5 bg-gray-100 rounded font-mono">GEMINI_API_KEY=...</code> to your Vercel Project Environment Variables and local <code className="px-1.5 py-0.5 bg-gray-100 rounded font-mono">.env.local</code>.
                </li>
                <li>Redeploy (or restart dev server) and click <strong>Test Connection</strong> below.</li>
              </ol>

              {geminiTestResult && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 font-bold text-emerald-900">
                  {geminiTestResult}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowGeminiModal(false)}
                  className="px-4 py-2 rounded-xl border border-gray-200 font-bold cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="button"
                  disabled={testingGemini}
                  onClick={testGeminiConnection}
                  className="px-4 py-2 rounded-xl bg-[#111111] text-white hover:bg-[#D4AF37] hover:text-[#111111] font-bold cursor-pointer"
                >
                  {testingGemini ? 'Testing...' : 'Test Connection'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function MarketingStudioPage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm text-gray-500">Loading Marketing Studio...</div>}>
      <MarketingStudioInner />
    </Suspense>
  );
}

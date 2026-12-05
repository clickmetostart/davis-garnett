"use client";

import React, { useState, useEffect, useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import { smoothScrollToId, scrollCardTrack } from "@/lib/smoothScroll";
import {
  ArrowRight,
  MapPin,
  Bed,
  Bath,
  Maximize,
  Trees,
  Building2,
  Waves,
  CheckCircle,
  ShieldCheck,
  TrendingUp,
  Compass,
  Award,
  Send,
  Phone,
  Mail,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Calculator,
  Search,
  Sparkles,
  RefreshCw,
  Pause,
  Play,
} from "lucide-react";
import ProposalNav from "@/components/ProposalNav";
import SiteFooter from "@/components/SiteFooter";
import TourSliderSection from "@/components/TourSliderSection";
import { swipeHandlers, SWIPE_STYLE } from "@/lib/swipe";
import listingsData from "@/data/listings.json";
import { Listing } from "@/types/listings";

type FilterTab =
  | "All"
  | "Residential"
  | "Commercial & Mixed-Use"
  | "Land & Acreage"
  | "Recent Transactions (Sold)";

const FILTER_TABS: FilterTab[] = [
  "All",
  "Residential",
  "Commercial & Mixed-Use",
  "Land & Acreage",
  "Recent Transactions (Sold)"
];

const CATEGORY_BADGE_STYLE: Record<string, string> = {
  Residential: "bg-[#111111] text-[#C8A951] border border-[#C8A951]/40",
  Commercial: "bg-[#1E3A5F] text-white",
  Land: "bg-[#2D4A3E] text-white"
};

interface OfficeLoftyItem {
  id: string;
  title: string;
  city: string;
  state: string;
  zip: string;
  askingPrice: string;
  bedrooms?: string | number;
  bathrooms?: string | number;
  sqFt?: string | number;
  propertyType: string;
  images?: { id: string; url: string }[];
  status: string;
  listingOfficeName?: string;
  slug?: string;
}

export default function PropertiesPage() {
  const staticListings = listingsData as unknown as Listing[];
  const [selectedTab, setSelectedTab] = useState<FilterTab>("All");
  const [liveKvListings, setLiveKvListings] = useState<Listing[]>([]);
  const [officeLoftyListings, setOfficeLoftyListings] = useState<OfficeLoftyItem[]>([]);
  const [loftyOfficeConnected, setLoftyOfficeConnected] = useState(false);
  const [visibleSoldCount, setVisibleSoldCount] = useState(6);
  const [soldExpandedByUser, setSoldExpandedByUser] = useState(false);
  const [featuredIndex, setFeaturedIndex] = useState(0);
  const [isFeaturedPaused, setIsFeaturedPaused] = useState(false);

  const newListingsRef = useRef<HTMLDivElement>(null);
  const carrollwoodRef = useRef<HTMLDivElement>(null);
  const commercialRef = useRef<HTMLDivElement>(null);

  const scrollSlider = (ref: React.RefObject<HTMLDivElement | null>, dir: "left" | "right") => {
    scrollCardTrack(ref.current, dir);
  };

  useEffect(() => {
    async function syncFeeds() {
      try {
        const [kvRes, officeRes] = await Promise.allSettled([
          fetch("/api/listings"),
          fetch("/api/lofty/listings?scope=office"),
        ]);
        if (kvRes.status === "fulfilled" && kvRes.value.ok) {
          const kvData = await kvRes.value.json();
          if (Array.isArray(kvData)) setLiveKvListings(kvData);
        }
        if (officeRes.status === "fulfilled" && officeRes.value.ok) {
          const officeData = await officeRes.value.json();
          if (Array.isArray(officeData)) {
            setOfficeLoftyListings(officeData);
            setLoftyOfficeConnected(true);
          }
        }
      } catch {
        // Fallback smoothly to curated static listings
      }
    }
    syncFeeds();
  }, []);

  // Merge static listings + live KV custom listings (preferring live KV edits when slug matches)
  const listingBySlug = new Map<string, Listing>();
  for (const s of staticListings) {
    if (s.slug) listingBySlug.set(s.slug, s);
  }
  for (const kvItem of liveKvListings) {
    if (kvItem.slug) listingBySlug.set(kvItem.slug, kvItem);
  }
  const allListings = Array.from(listingBySlug.values()).filter(
    (l) => l.editorialStatus !== "draft" && l.status !== "Draft"
  );

  // Valuation / Portfolio Review Form State
  const [valForm, setValForm] = useState({
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    propertyAddress: "",
    assetCategory: "Residential Estate",
    inquiryType: "Confidential Property Valuation",
    notes: ""
  });
  const [valStatus, setValStatus] = useState<"idle" | "submitting" | "success" | "error">("idle");

  // Filter logic for Active vs Sold sections
  const matchesTab = (listing: Listing) => {
    if (selectedTab === "All") return true;
    if (selectedTab === "Residential") return listing.category === "Residential";
    if (selectedTab === "Commercial & Mixed-Use") return listing.category === "Commercial";
    if (selectedTab === "Land & Acreage") return listing.category === "Land";
    if (selectedTab === "Recent Transactions (Sold)") return listing.status === "Sold";
    return true;
  };

  const activeListings = allListings.filter((l) => l.status === "Active");
  const featuredCount = activeListings.length;
  const safeFeaturedIndex = featuredCount > 0 ? featuredIndex % featuredCount : 0;

  const prevFeatured = () => {
    if (featuredCount <= 1) return;
    setFeaturedIndex((prev) => (prev - 1 + featuredCount) % featuredCount);
  };

  const nextFeatured = () => {
    if (featuredCount <= 1) return;
    setFeaturedIndex((prev) => (prev + 1) % featuredCount);
  };

  useEffect(() => {
    if (featuredCount <= 1 || isFeaturedPaused) return;
    const timer = window.setInterval(() => {
      setFeaturedIndex((prev) => (prev + 1) % featuredCount);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [featuredCount, isFeaturedPaused]);

  const soldListings = allListings.filter(
    (l) => l.status === "Sold" && matchesTab(l)
  );

  const commercialAndLandListings = allListings.filter(
    (l) => l.status === "Active" && (l.category === "Commercial" || l.category === "Land")
  );

  const staticOfficeListings = allListings.filter(
    (l) => l.status === "Active" && l.listingOrigin === "align-right-office"
  );

  const resolveListingImage = (item: Listing): string => {
    if (typeof item.images?.main === "string" && item.images.main) return item.images.main;
    if (Array.isArray(item.images) && item.images[0]?.url) return item.images[0].url;
    if (Array.isArray(item.images?.gallery) && item.images.gallery[0]) return item.images.gallery[0];
    return "/placeholders/dg-brand-placeholder.webp";
  };

  const resolveListingPrice = (item: Listing): string =>
    item.price || item.askingPrice || "Contact Advisors";

  const newestActiveListings = allListings.filter(
    (l) => l.status === "Active" && l.listingOrigin !== "external-reference"
  );

  const handleValuationSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setValStatus("submitting");
    try {
      const catLower = `${valForm.assetCategory} ${valForm.inquiryType}`.toLowerCase();
      const inquiryCategory = catLower.includes("commercial")
        ? "commercial"
        : catLower.includes("land") || catLower.includes("acreage")
        ? "land"
        : "consultation";
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName: valForm.firstName,
          lastName: valForm.lastName,
          email: valForm.email,
          phone: valForm.phone,
          category: inquiryCategory,
          subject: `${valForm.inquiryType} — ${valForm.propertyAddress || valForm.assetCategory}`,
          propertyInterest: `${valForm.inquiryType} — ${valForm.assetCategory}`,
          message: valForm.notes,
          source: "Portfolio Page (/properties)",
        }),
      });
      if (!res.ok) throw new Error("Failed");
      setValStatus("success");
    } catch (err) {
      console.error(err);
      setValStatus("error");
    }
  };

  return (
    <div className="min-h-screen bg-[#ffffff] text-[#111111] font-sans selection:bg-[#C8A951] selection:text-black">
      <ProposalNav />

      {/* ══════════════════════════════════════════════════════════════════
          HERO SECTION + EXECUTIVE STATS RIBBON + CATEGORY FILTER TABS
         ══════════════════════════════════════════════════════════════════ */}
      <section className="relative w-full pt-32 pb-16 px-6 lg:px-10 bg-[#f5f3ef] border-b border-[#111111]/10 overflow-hidden min-h-[680px] flex flex-col justify-center">
        <div
          className="absolute inset-0 opacity-[0.03] pointer-events-none"
          style={{
            backgroundImage: "url('/dg-favicon-fat.png')",
            backgroundSize: "200px",
            backgroundRepeat: "repeat"
          }}
        />

        <div className="relative z-10 w-full max-w-screen-xl mx-auto">
          <div className="max-w-3xl mx-auto text-center mb-10">
            <span className="text-[#9A7D3A] text-xs uppercase tracking-[0.3em] font-bold block mb-4">
              Davis &amp; Garnett Portfolio Hub · Tampa Bay &amp; Central Florida
            </span>
            <h1 className="font-aiveritas text-4xl sm:text-6xl md:text-7xl lg:text-8xl text-[#111111] leading-none mb-6">
              Florida <span className="text-[#9A7D3A]">Portfolio</span>
            </h1>
            <p className="text-[#111111]/75 font-light text-base md:text-[17px] lg:text-[18px] leading-relaxed mb-8">
              Explore featured residential homes, commercial properties, Central Florida land, waterfront and unique properties, and recent sales across Tampa Bay and Florida.
            </p>

            {/* Restrained Dual Same-Page Hero CTAs */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <button
                type="button"
                onClick={() => smoothScrollToId("portfolio-sections")}
                className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-lg bg-[#111111] hover:bg-[#C8A951] text-white hover:text-[#111111] text-xs font-bold uppercase tracking-[0.18em] transition-colors w-full sm:w-auto"
              >
                <Compass className="w-4 h-4 shrink-0" />
                Browse Portfolio
              </button>
              <button
                type="button"
                onClick={() => smoothScrollToId("valuation-request")}
                className="group inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-lg bg-white hover:bg-[#111111] text-[#111111] hover:text-[#C8A951] border border-[#111111]/20 text-xs font-bold uppercase tracking-[0.18em] transition-colors w-full sm:w-auto"
              >
                <Phone className="w-4 h-4 text-[#9A7D3A] group-hover:text-[#C8A951] transition-colors shrink-0" />
                Value Review &amp; Contact
              </button>
            </div>
          </div>

          {/* Advisor Credentials & Accolades Ribbon */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 max-w-5xl mx-auto">
            {[
              {
                value: "CRE & RES",
                label: "Dual-Certified Agents",
                sub: "Residential, Commercial & Land"
              },
              {
                value: "Tampa Bay",
                label: "& Central Florida",
                sub: "Hillsborough · Pinellas · Pasco · Polk"
              },
              {
                value: "FL Licensed",
                label: "BK3209459 & SL3378601",
                sub: "Mark Davis & Rachael Garnett"
              },
              {
                value: "Align Right",
                label: "Carrollwood Office",
                sub: "Brokerage Lic. BK3401606"
              }
            ].map((stat) => (
              <div
                key={stat.label}
                className="bg-white/90 backdrop-blur border border-[#111111]/8 rounded-2xl p-5 text-center shadow-sm"
              >
                <p className="font-aiveritas text-3xl sm:text-4xl text-[#111111] mb-1">
                  {stat.value}
                </p>
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#9A7D3A]">
                  {stat.label}
                </p>
                <p className="text-[11px] text-[#111111]/45 mt-0.5">{stat.sub}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Clean Below-Hero Section Jump Grid (Eased Smooth Glide) */}
      <section id="portfolio-sections" className="py-8 px-6 lg:px-10 bg-white border-b border-[#111111]/10 scroll-mt-24">
        <div className="max-w-screen-xl mx-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
            {[
              { label: "Featured", sub: "Flagship Deck", href: "featured", icon: Award },
              { label: "New & Upcoming", sub: "Active & Soon", href: "new-listings", icon: Sparkles },
              { label: "Carrollwood Office", sub: "Align Right Hub", href: "carrollwood-office", icon: Building2 },
              { label: "Commercial & Land", sub: "BPO & Acreage", href: "commercial-land", icon: Trees },
              { label: "Recently Sold", sub: "Closed Track Record", href: "sold-track-record", icon: CheckCircle },
              { label: "Value Estimate", sub: "Request BPO / CMA", href: "valuation-request", icon: TrendingUp },
            ].map((pill) => {
              const Icon = pill.icon;
              return (
                <button
                  key={pill.label}
                  type="button"
                  onClick={() => {
                    setSelectedTab("All");
                    setTimeout(() => smoothScrollToId(pill.href), 40);
                  }}
                  className="group text-left p-3.5 rounded-xl bg-[#f5f3ef] hover:bg-[#111111] border border-[#111111]/10 hover:border-[#C8A951] transition-all flex items-start gap-2.5 shadow-xs"
                >
                  <div className="w-8 h-8 rounded-lg bg-white group-hover:bg-[#C8A951]/20 text-[#9A7D3A] group-hover:text-[#C8A951] flex items-center justify-center shrink-0 mt-0.5 transition-colors">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="block text-xs font-bold text-[#111111] group-hover:text-white leading-snug truncate transition-colors">
                      {pill.label}
                    </span>
                    <span className="block text-[10px] text-[#111111]/60 group-hover:text-white/70 truncate transition-colors">
                      {pill.sub}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════════════
          COLLECTIVE SECTION 1: FEATURED DECK SLIDER (AUTO-PLAY & GRABBABLE)
         ══════════════════════════════════════════════════════════════════ */}
      {activeListings.length > 0 && (
        <section
          id="featured"
          className="py-20 px-6 lg:px-10 bg-white border-b border-[#111111]/8 scroll-mt-24"
          onMouseEnter={() => setIsFeaturedPaused(true)}
          onMouseLeave={() => setIsFeaturedPaused(false)}
        >
          <div id="featured-listings" />
          <div className="max-w-screen-xl mx-auto">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-10 gap-6">
              <div>
                <span className="text-[#9A7D3A] text-xs uppercase tracking-[0.3em] font-bold block mb-3">
                  Featured Offerings · Active Inventory
                </span>
                <h2 className="font-aiveritas text-4xl sm:text-5xl text-[#111111]">
                  Featured Florida Listings
                </h2>
              </div>

              <div className="flex items-center gap-3 self-start sm:self-end">
                <span className="text-xs font-bold uppercase tracking-widest text-[#111111]/60 px-3 py-2 rounded-lg bg-[#f5f3ef] border border-[#111111]/10">
                  {String(safeFeaturedIndex + 1).padStart(2, "0")} /{" "}
                  {String(featuredCount).padStart(2, "0")}
                </span>
                <button
                  type="button"
                  onClick={() => setIsFeaturedPaused((p) => !p)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#f5f3ef] hover:bg-[#111111] text-[#111111] hover:text-[#C8A951] border border-[#111111]/10 text-xs font-bold uppercase tracking-wider transition-colors"
                  aria-label={isFeaturedPaused ? "Play Featured Slider" : "Pause Featured Slider"}
                >
                  {isFeaturedPaused ? (
                    <>
                      <Play className="w-3.5 h-3.5" /> Play
                    </>
                  ) : (
                    <>
                      <Pause className="w-3.5 h-3.5" /> Auto
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Full-Section Grabbable Slider Deck + Sticky Viewport Edge Arrows */}
            <div className="relative">
              {featuredCount > 1 && (
                <div className="absolute inset-0 z-20 pointer-events-none">
                  <div className="sticky top-[46%] flex items-center justify-between -mx-2 sm:-mx-4 lg:-mx-6">
                    <button
                      type="button"
                      onClick={prevFeatured}
                      className="pointer-events-auto w-12 h-12 rounded-full bg-[#111111]/90 hover:bg-[#C8A951] text-[#C8A951] hover:text-[#111111] border border-[#C8A951]/50 shadow-xl flex items-center justify-center transition-all hover:scale-105 active:scale-95"
                      aria-label="Previous Featured Listing"
                    >
                      <ChevronLeft className="w-6 h-6" />
                    </button>
                    <button
                      type="button"
                      onClick={nextFeatured}
                      className="pointer-events-auto w-12 h-12 rounded-full bg-[#111111]/90 hover:bg-[#C8A951] text-[#C8A951] hover:text-[#111111] border border-[#C8A951]/50 shadow-xl flex items-center justify-center transition-all hover:scale-105 active:scale-95"
                      aria-label="Next Featured Listing"
                    >
                      <ChevronRight className="w-6 h-6" />
                    </button>
                  </div>
                </div>
              )}

              <div
                className="overflow-hidden rounded-3xl cursor-grab active:cursor-grabbing"
                style={SWIPE_STYLE}
                {...swipeHandlers(prevFeatured, nextFeatured)}
              >
                <div
                  className="flex transition-transform duration-700 ease-out"
                  style={{ transform: `translateX(-${safeFeaturedIndex * 100}%)` }}
                >
                  {activeListings.map((listing, idx) => (
                    <div
                      key={listing.id}
                      className="w-full shrink-0 group bg-[#fbfbf9] rounded-3xl overflow-hidden border border-[#111111]/10 grid lg:grid-cols-12"
                    >
                      {/* Full Showcase Image Column */}
                      <div className="relative min-h-[340px] sm:min-h-[460px] lg:col-span-6 overflow-hidden">
                        <Link
                          href={`/listings/${listing.slug}`}
                          className="block w-full h-full"
                          draggable={false}
                        >
                          <Image
                            src={resolveListingImage(listing)}
                            alt={listing.title}
                            fill
                            sizes="(max-width: 1024px) 100vw, 50vw"
                            className="object-cover transition-transform duration-700 group-hover:scale-105 pointer-events-none"
                            priority={idx === 0}
                            draggable={false}
                            unoptimized
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/20 pointer-events-none" />

                          <div className="absolute top-5 left-5 flex flex-wrap gap-2">
                            <span className="bg-[#22c55e] text-white text-[10px] font-bold uppercase tracking-[0.2em] px-3 py-1.5 rounded-sm">
                              ● Featured Active
                            </span>
                            <span
                              className={`text-[10px] font-bold uppercase tracking-[0.2em] px-3 py-1.5 rounded-sm ${
                                CATEGORY_BADGE_STYLE[listing.category] || "bg-black text-white"
                              }`}
                            >
                              {listing.category}
                            </span>
                            {listing.mlsId && (
                              <span className="bg-black/65 backdrop-blur text-white text-[10px] font-bold uppercase tracking-[0.2em] px-3 py-1.5 rounded-sm">
                                MLS# {listing.mlsId}
                              </span>
                            )}
                          </div>

                          <div className="absolute bottom-5 left-5 right-5 flex items-end justify-between text-white">
                            <div>
                              <span className="text-[#C8A951] text-[10px] uppercase tracking-[0.25em] font-bold block">
                                {listing.neighborhood || listing.county}
                              </span>
                              <span className="font-aiveritas text-3xl sm:text-4xl">
                                {resolveListingPrice(listing)}
                              </span>
                            </div>
                            {listing.images?.gallery && (
                              <span className="bg-black/60 backdrop-blur text-white/90 text-[10px] font-bold uppercase tracking-widest px-3 py-1.5 rounded-full">
                                {listing.images.gallery.length} Photos
                              </span>
                            )}
                          </div>
                        </Link>
                      </div>

                      {/* Editorial Details Column */}
                      <div className="p-8 sm:p-10 lg:p-12 lg:col-span-6 flex flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-3">
                            <span className="text-[#9A7D3A] text-xs font-bold uppercase tracking-[0.22em]">
                              {listing.propertyType}
                            </span>
                            <div className="flex items-center gap-2">
                              <div className="flex -space-x-2">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src="/davis-garnett-headshots/mark-davis-avatar-footer.JPG"
                                  alt="Mark Davis"
                                  draggable={false}
                                  className="w-6 h-6 rounded-full object-cover object-top border border-[#C8A951]"
                                />
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src="/davis-garnett-headshots/rachael-garnett-avatar-footer.webp"
                                  alt="Rachael Garnett"
                                  draggable={false}
                                  className="w-6 h-6 rounded-full object-cover object-[center_30%] border border-[#C8A951]"
                                />
                              </div>
                              <span className="text-xs text-[#111111]/60 font-medium">
                                Mark Davis &amp; Rachael Garnett
                              </span>
                            </div>
                          </div>

                          <Link href={`/listings/${listing.slug}`} draggable={false}>
                            <h3 className="font-aiveritas text-3xl sm:text-4xl text-[#111111] group-hover:text-[#9A7D3A] transition-colors mb-2">
                              {listing.title}
                            </h3>
                          </Link>

                          <p className="text-[#111111]/60 text-sm flex items-center gap-1.5 mb-5">
                            <MapPin className="w-4 h-4 text-[#C8A951] shrink-0" />
                            {listing.address}, {listing.city}, {listing.state} {listing.zip} ({listing.county})
                          </p>

                          <p className="text-[#111111]/75 font-light text-base leading-relaxed mb-6 line-clamp-3">
                            {listing.description}
                          </p>

                          {/* Highlights 2-col checklist */}
                          <div className="grid sm:grid-cols-2 gap-2.5 mb-6">
                            {(listing.highlights || []).slice(0, 4).map((h) => (
                              <div
                                key={h}
                                className="flex items-start gap-2 text-xs md:text-sm text-[#111111]/80"
                              >
                                <CheckCircle className="w-3.5 h-3.5 text-[#C8A951] shrink-0 mt-0.5" />
                                <span className="line-clamp-2">{h}</span>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div>
                          {/* Executive Specs Strip */}
                          <div className="flex flex-wrap gap-6 border-t border-[#111111]/10 pt-5 mb-6 text-xs">
                            {listing.specs?.beds !== undefined && (
                              <div>
                                <span className="text-[#111111]/45 uppercase tracking-wider block text-[10px] font-bold">
                                  Bedrooms
                                </span>
                                <span className="font-bold text-[#111111] text-sm">
                                  {listing.specs.beds} Beds
                                </span>
                              </div>
                            )}
                            {listing.specs?.baths !== undefined && (
                              <div>
                                <span className="text-[#111111]/45 uppercase tracking-wider block text-[10px] font-bold">
                                  Bathrooms
                                </span>
                                <span className="font-bold text-[#111111] text-sm">
                                  {listing.specs.baths} Baths
                                </span>
                              </div>
                            )}
                            {listing.specs?.buildings !== undefined && (
                              <div>
                                <span className="text-[#111111]/45 uppercase tracking-wider block text-[10px] font-bold">
                                  Structures
                                </span>
                                <span className="font-bold text-[#111111] text-sm">
                                  {listing.specs.buildings} Buildings
                                </span>
                              </div>
                            )}
                            {listing.specs?.sqft && (
                              <div>
                                <span className="text-[#111111]/45 uppercase tracking-wider block text-[10px] font-bold">
                                  Area / SqFt
                                </span>
                                <span className="font-bold text-[#111111] text-sm">
                                  {listing.specs.sqft} SqFt
                                </span>
                              </div>
                            )}
                            {listing.specs?.lotSize && (
                              <div>
                                <span className="text-[#111111]/45 uppercase tracking-wider block text-[10px] font-bold">
                                  Acreage / Lot
                                </span>
                                <span className="font-bold text-[#111111] text-sm">
                                  {listing.specs.lotSize}
                                </span>
                              </div>
                            )}
                            {listing.specs?.waterfrontFeet && (
                              <div>
                                <span className="text-[#111111]/45 uppercase tracking-wider block text-[10px] font-bold">
                                  Waterfront
                                </span>
                                <span className="font-bold text-[#9A7D3A] text-sm">
                                  ~{listing.specs.waterfrontFeet} Linear Ft
                                </span>
                              </div>
                            )}
                          </div>

                          {/* CTA Buttons */}
                          <div className="flex flex-wrap items-center gap-3">
                            <Link
                              href={`/listings/${listing.slug}`}
                              draggable={false}
                              className="inline-flex items-center gap-2 px-7 py-3.5 bg-[#111111] text-white text-xs font-bold uppercase tracking-[0.2em] rounded-xl hover:bg-[#C8A951] hover:text-[#111111] transition-colors"
                            >
                              Explore Custom Showcase <ArrowRight className="w-4 h-4" />
                            </Link>
                            <Link
                              href={`/listings/${listing.slug}#crm-lead-form`}
                              draggable={false}
                              className="inline-flex items-center gap-2 px-6 py-3.5 border border-[#111111]/20 text-[#111111] text-xs font-bold uppercase tracking-[0.2em] rounded-xl hover:border-[#111111] transition-colors"
                            >
                              {listing.category === "Residential"
                                ? "Schedule Showing"
                                : "Request Offering Memo"}
                            </Link>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Minimal Pagination Dots */}
            {featuredCount > 1 && (
              <div className="mt-7 flex items-center justify-center gap-2.5">
                {activeListings.map((item, idx) => (
                  <button
                    key={`featured-dot-${item.slug}`}
                    type="button"
                    onClick={() => setFeaturedIndex(idx)}
                    aria-label={`View ${item.title}`}
                    className={`h-2.5 rounded-full transition-all ${
                      idx === safeFeaturedIndex
                        ? "w-8 bg-[#C8A951]"
                        : "w-2.5 bg-[#111111]/20 hover:bg-[#111111]/45"
                    }`}
                  />
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* ══════════════════════════════════════════════════════════════════
          PORTFOLIO HUB RAIL 1: NEW & UPCOMING LISTINGS + CORRIDOR JUMP-OFFS
         ══════════════════════════════════════════════════════════════════ */}
      <section id="new-listings" className="py-20 px-6 lg:px-10 bg-[#f5f3ef] border-b border-[#111111]/10 scroll-mt-24">
        <div className="max-w-screen-xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 gap-6">
            <div>
              <span className="text-[#9A7D3A] text-xs uppercase tracking-[0.3em] font-bold block mb-3">
                Portfolio Hub · All Active D&amp;G Releases ({newestActiveListings.length}) &amp; Live Area Sync
              </span>
              <h2 className="font-aiveritas text-3xl sm:text-5xl text-[#111111] mb-3">
                New &amp; Upcoming Florida Listings
              </h2>
              <p className="text-[#111111]/70 font-light max-w-2xl text-base leading-relaxed">
                Explore all active Davis &amp; Garnett residential, waterfront, commercial, and land releases across Florida. Auto-populated regional IDX area feeds are coming as soon as brokerage approval and Lofty MLS feed hookup go live.
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => scrollSlider(newListingsRef, "left")}
                className="p-3 rounded-full bg-white text-[#111111] border border-[#111111]/15 hover:bg-[#111111] hover:text-[#C8A951] transition-colors"
                aria-label="Scroll New Listings Left"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => scrollSlider(newListingsRef, "right")}
                className="p-3 rounded-full bg-white text-[#111111] border border-[#111111]/15 hover:bg-[#111111] hover:text-[#C8A951] transition-colors"
                aria-label="Scroll New Listings Right"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div
            ref={newListingsRef}
            className="flex gap-4 sm:gap-6 overflow-x-auto pb-6 snap-x snap-mandatory"
            style={{ scrollbarWidth: "none" }}
          >
            {newestActiveListings.map((item) => (
              <Link
                key={`new-${item.slug}`}
                href={`/listings/${item.slug}`}
                className="group w-full sm:w-[340px] snap-start snap-always bg-white rounded-2xl overflow-hidden border border-[#111111]/10 hover:border-[#C8A951] shadow-sm hover:shadow-xl transition-all flex flex-col shrink-0"
              >
                <div className="relative h-56 sm:h-52 bg-[#111111]">
                  <Image
                    src={resolveListingImage(item)}
                    alt={item.title}
                    fill
                    className="object-cover group-hover:scale-105 transition-transform duration-500"
                    unoptimized
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/15 pointer-events-none" />
                  <span className="absolute top-3 left-3 px-2.5 py-1 bg-[#111111]/85 text-[#C8A951] text-[10px] font-bold uppercase tracking-widest rounded">
                    {item.listingOrigin === "align-right-office" ? "Align Right Office" : item.category}
                  </span>
                  <span className="absolute bottom-3 left-3 font-aiveritas text-2xl text-white drop-shadow">
                    {resolveListingPrice(item)}
                  </span>
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#9A7D3A] mb-1">
                      {item.city}, {item.state} {item.zip}
                    </div>
                    <h3 className="font-aiveritas text-xl text-[#111111] group-hover:text-[#9A7D3A] mb-2">
                      {item.title}
                    </h3>
                  </div>
                  <span className="text-xs font-bold uppercase tracking-wider text-[#111111] flex items-center gap-1 pt-3 border-t border-[#111111]/8">
                    View Property Dossier <ArrowRight className="w-3.5 h-3.5 text-[#9A7D3A]" />
                  </span>
                </div>
              </Link>
            ))}

            {/* Upcoming Auto-Populated Lofty / IDX Area Card */}
            <Link
              href="/search-mls"
              className="w-full sm:w-[340px] snap-start snap-always bg-[#111111] text-white rounded-2xl p-6 border border-[#C8A951]/40 flex flex-col justify-between shrink-0"
            >
              <div>
                <span className="inline-flex items-center gap-1.5 text-[10px] uppercase tracking-widest font-bold text-[#C8A951] mb-3">
                  <RefreshCw className="w-3.5 h-3.5" /> Lofty &amp; Stellar IDX Feed
                </span>
                <h3 className="font-aiveritas text-2xl text-white mb-3">
                  Live Regional Auto-Feed Areas Coming Soon
                </h3>
                <p className="text-xs text-white/75 font-light leading-relaxed">
                  Area-based IDX search slices for South Tampa, St. Petersburg Waterfront, Wesley Chapel, and 55+ communities will auto-populate here as soon as final MLS IDX approval and Lofty sync are hooked up.
                </p>
              </div>
              <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#C8A951] mt-6">
                Open Live MLS Portal &amp; Pocket Alerts <ArrowRight className="w-4 h-4" />
              </span>
            </Link>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <span className="text-[11px] uppercase tracking-widest font-bold text-[#111111]/55 mr-1">
              Jump to Specialized Hubs:
            </span>
            <Link href="/hub/waterfront-st-petersburg" className="px-3.5 py-2 rounded-lg bg-white border border-[#111111]/12 hover:border-[#C8A951] text-xs font-bold text-[#111111]">
              St. Pete Waterfront Hub →
            </Link>
            <Link href="/hub/55-plus-tampa-bay" className="px-3.5 py-2 rounded-lg bg-white border border-[#111111]/12 hover:border-[#C8A951] text-xs font-bold text-[#111111]">
              55+ Active Adult Hub →
            </Link>
            <Link href="/developments" className="px-3.5 py-2 rounded-lg bg-white border border-[#111111]/12 hover:border-[#C8A951] text-xs font-bold text-[#111111]">
              New Construction Communities →
            </Link>
            <Link href="/search-mls" className="px-3.5 py-2 rounded-lg bg-[#111111] text-[#C8A951] hover:bg-[#C8A951] hover:text-[#111111] text-xs font-bold inline-flex items-center gap-1.5 transition-colors">
              <Search className="w-3.5 h-3.5" /> Search Full MLS
            </Link>
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════════════
          PORTFOLIO HUB RAIL 2: ALIGN RIGHT REALTY CARROLLWOOD OFFICE LISTINGS
         ══════════════════════════════════════════════════════════════════ */}
      <section id="carrollwood-office" className="py-20 px-6 lg:px-10 bg-white border-b border-[#111111]/10 scroll-mt-24">
        <div className="max-w-screen-xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 gap-6">
            <div>
              <span className="text-[#9A7D3A] text-xs uppercase tracking-[0.3em] font-bold block mb-3">
                Brokerage Branch · BK3401606
              </span>
              <h2 className="font-aiveritas text-3xl sm:text-5xl text-[#111111] mb-3">
                Align Right Realty Carrollwood Office Listings
              </h2>
              <p className="text-[#111111]/70 font-light max-w-2xl text-base leading-relaxed">
                Active brokerage listings from our Align Right Realty Carrollwood office. Properties listed by fellow office brokers are clearly attributed while Mark Davis (FL Lic BK3209459) and Rachael Garnett (FL Lic SL3378601) serve as your dedicated showing and buyer advisors.
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => scrollSlider(carrollwoodRef, "left")}
                className="p-3 rounded-full bg-[#f5f3ef] text-[#111111] border border-[#111111]/15 hover:bg-[#111111] hover:text-[#C8A951] transition-colors"
                aria-label="Scroll Office Listings Left"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => scrollSlider(carrollwoodRef, "right")}
                className="p-3 rounded-full bg-[#f5f3ef] text-[#111111] border border-[#111111]/15 hover:bg-[#111111] hover:text-[#C8A951] transition-colors"
                aria-label="Scroll Office Listings Right"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div
            ref={carrollwoodRef}
            className="flex gap-4 sm:gap-6 overflow-x-auto pb-6 snap-x snap-mandatory"
            style={{ scrollbarWidth: "none" }}
          >
            {staticOfficeListings.map((off) => (
              <Link
                key={`office-static-${off.slug}`}
                href={`/listings/${off.slug}`}
                className="group w-full sm:w-[350px] snap-start snap-always bg-[#fbfbf9] rounded-2xl overflow-hidden border border-[#111111]/10 hover:border-[#C8A951] shadow-sm transition-all flex flex-col shrink-0"
              >
                <div className="relative h-56 sm:h-52 bg-[#111111]">
                  <Image
                    src={resolveListingImage(off)}
                    alt={off.title}
                    fill
                    className="object-cover"
                    unoptimized
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/15 pointer-events-none" />
                  <span className="absolute top-3 left-3 px-2.5 py-1 bg-[#111111]/90 text-[#C8A951] text-[10px] font-bold uppercase tracking-wider rounded">
                    Align Right Carrollwood Office
                  </span>
                  <span className="absolute bottom-3 left-3 font-aiveritas text-2xl text-white drop-shadow">
                    {resolveListingPrice(off)}
                  </span>
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#9A7D3A] mb-1">
                      {off.city}, {off.state} {off.zip}
                    </div>
                    <h3 className="font-aiveritas text-xl text-[#111111] mb-2">{off.title}</h3>
                    <p className="text-[11px] text-[#111111]/60 leading-snug mb-3">
                      Listed by {off.listingOfficeName || "Align Right Realty Carrollwood"} · Buyer representation &amp; showing info by Davis &amp; Garnett.
                    </p>
                  </div>
                  <span className="text-xs font-bold uppercase tracking-wider text-[#111111] flex items-center gap-1 pt-3 border-t border-[#111111]/8">
                    Request Info / Showing <ArrowRight className="w-3.5 h-3.5 text-[#9A7D3A]" />
                  </span>
                </div>
              </Link>
            ))}

            {officeLoftyListings.map((ol) => (
              <Link
                key={`lofty-office-${ol.id}`}
                href="/search-mls"
                className="group w-full sm:w-[350px] snap-start snap-always bg-[#fbfbf9] rounded-2xl overflow-hidden border border-[#111111]/10 hover:border-[#C8A951] shadow-sm transition-all flex flex-col shrink-0"
              >
                <div className="relative h-56 sm:h-52 bg-[#111111]">
                  <Image
                    src={ol.images?.[0]?.url || "/placeholders/dg-brand-placeholder.webp"}
                    alt={ol.title}
                    fill
                    className="object-cover"
                    unoptimized
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/15 pointer-events-none" />
                  <span className="absolute top-3 left-3 px-2.5 py-1 bg-[#111111]/90 text-[#C8A951] text-[10px] font-bold uppercase tracking-wider rounded">
                    Branch Lofty Live Sync
                  </span>
                  <span className="absolute bottom-3 left-3 font-aiveritas text-2xl text-white drop-shadow">
                    {ol.askingPrice}
                  </span>
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#9A7D3A] mb-1">
                      {ol.city}, {ol.state} {ol.zip}
                    </div>
                    <h3 className="font-aiveritas text-xl text-[#111111] mb-2">{ol.title}</h3>
                    <p className="text-[11px] text-[#111111]/60 leading-snug mb-3">
                      Listed with {ol.listingOfficeName || "Align Right Realty Carrollwood"} · Advised by Mark Davis &amp; Rachael Garnett.
                    </p>
                  </div>
                  <span className="text-xs font-bold uppercase tracking-wider text-[#111111] flex items-center gap-1 pt-3 border-t border-[#111111]/8">
                    View in MLS Portal <ArrowRight className="w-3.5 h-3.5 text-[#9A7D3A]" />
                  </span>
                </div>
              </Link>
            ))}

            {staticOfficeListings.length === 0 && !loftyOfficeConnected && (
              <div className="w-full rounded-2xl bg-[#f5f3ef] border border-[#111111]/10 p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="max-w-2xl">
                  <span className="text-[10px] uppercase tracking-[0.25em] font-bold text-[#9A7D3A] block mb-2">
                    Branch Feed Hookup Ready
                  </span>
                  <h3 className="font-aiveritas text-2xl text-[#111111] mb-2">
                    Align Right Realty Carrollwood Office Feed Syncing Upon Final Approval
                  </h3>
                  <p className="text-sm text-[#111111]/70 font-light leading-relaxed">
                    Once brokerage Lofty/IDX approval is finalized, new residential listings from our Align Right Realty Carrollwood office auto-populate right here with Davis &amp; Garnett as your local buyer advisors. Need Carrollwood or Northdale homes today?
                  </p>
                </div>
                <div className="flex flex-wrap gap-3 shrink-0">
                  <Link
                    href="/hub/carrollwood-northdale-homes"
                    className="px-5 py-3 rounded-xl bg-[#111111] text-[#C8A951] hover:bg-[#C8A951] hover:text-[#111111] text-xs font-bold uppercase tracking-widest transition-colors"
                  >
                    Carrollwood &amp; Northdale Hub →
                  </Link>
                  <Link
                    href="/align-right-carrollwood-coverage"
                    className="px-5 py-3 rounded-xl bg-white border border-[#111111]/15 text-[#111111] hover:border-[#C8A951] text-xs font-bold uppercase tracking-widest transition-colors"
                  >
                    Office Coverage Map
                  </Link>
                </div>
              </div>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <Link href="/hub/carrollwood-northdale-homes" className="px-3.5 py-2 rounded-lg bg-[#f5f3ef] border border-[#111111]/10 hover:border-[#C8A951] text-xs font-bold text-[#111111]">
              Carrollwood &amp; Northdale Guide Hub →
            </Link>
            <Link href="/tools/seller-net-proceeds" className="px-3.5 py-2 rounded-lg bg-[#f5f3ef] border border-[#111111]/10 hover:border-[#C8A951] text-xs font-bold text-[#111111] inline-flex items-center gap-1.5">
              <Calculator className="w-3.5 h-3.5 text-[#9A7D3A]" /> Estimate Carrollwood Seller Net Proceeds
            </Link>
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════════════
          PORTFOLIO HUB RAIL 3: CUSTOM COMMERCIAL & CENTRAL FL LAND
         ══════════════════════════════════════════════════════════════════ */}
      <section id="commercial-land" className="py-20 px-6 lg:px-10 bg-[#111111] text-white border-b border-[#C8A951]/25 scroll-mt-24">
        <div className="max-w-screen-xl mx-auto">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 gap-6">
            <div>
              <span className="text-[#C8A951] text-xs uppercase tracking-[0.3em] font-bold block mb-3">
                Custom Commercial &amp; Acreage Advisory
              </span>
              <h2 className="font-aiveritas text-3xl sm:text-5xl text-white mb-3">
                Commercial, Mixed-Use &amp; Land Offerings
              </h2>
              <p className="text-white/75 font-light max-w-2xl text-base leading-relaxed">
                Every commercial and land dossier is individually researched for zoning, utilities, road frontage, and yield. For off-market or external commercial reference assets not listed directly by our team, property information and buyer representation remain available through Mark &amp; Rachael.
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => scrollSlider(commercialRef, "left")}
                className="p-3 rounded-full bg-white/10 text-white border border-white/15 hover:bg-[#C8A951] hover:text-[#111111] transition-colors"
                aria-label="Scroll Commercial and Land Left"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() => scrollSlider(commercialRef, "right")}
                className="p-3 rounded-full bg-white/10 text-white border border-white/15 hover:bg-[#C8A951] hover:text-[#111111] transition-colors"
                aria-label="Scroll Commercial and Land Right"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div
            ref={commercialRef}
            className="flex gap-4 sm:gap-6 overflow-x-auto pb-6 snap-x snap-mandatory"
            style={{ scrollbarWidth: "none" }}
          >
            {commercialAndLandListings.map((item) => (
              <Link
                key={`cre-${item.slug}`}
                href={`/listings/${item.slug}`}
                className="group w-full sm:w-[350px] snap-start snap-always bg-white/5 hover:bg-white/10 rounded-2xl overflow-hidden border border-white/10 hover:border-[#C8A951] transition-all flex flex-col shrink-0"
              >
                <div className="relative h-56 sm:h-52 bg-black">
                  <Image
                    src={resolveListingImage(item)}
                    alt={item.title}
                    fill
                    className="object-cover"
                    unoptimized
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/15 pointer-events-none" />
                  <span className="absolute top-3 left-3 px-2.5 py-1 bg-[#C8A951] text-[#111111] text-[10px] font-bold uppercase tracking-wider rounded">
                    {item.notListedByUs ? "Info Available via D&G" : item.category}
                  </span>
                  <span className="absolute bottom-3 left-3 font-aiveritas text-2xl text-white drop-shadow">
                    {resolveListingPrice(item)}
                  </span>
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#C8A951] mb-1">
                      {item.city}, {item.state} • {item.specs?.zoning || item.specs?.lotSize || item.county}
                    </div>
                    <h3 className="font-aiveritas text-xl text-white mb-2">{item.title}</h3>
                    {item.notListedByUs && (
                      <p className="text-[11px] text-white/60 mb-2">
                        Information available through Davis &amp; Garnett — not listed directly by our team.
                      </p>
                    )}
                  </div>
                  <span className="text-xs font-bold uppercase tracking-wider text-[#C8A951] flex items-center gap-1 pt-3 border-t border-white/10">
                    Open Zoning &amp; Offering Sheet <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link href="/hub/commercial-tampa-bay" className="px-4 py-2.5 rounded-lg bg-[#C8A951] text-[#111111] hover:bg-white text-xs font-bold uppercase tracking-wider transition-colors">
              Tampa Bay Commercial Hub →
            </Link>
            <Link href="/hub/land-acreage-central-florida" className="px-4 py-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold uppercase tracking-wider transition-colors">
              Central FL Land &amp; Acreage Hub →
            </Link>
            <Link href="/tools/cap-rate-calculator" className="px-4 py-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5 transition-colors">
              <Calculator className="w-3.5 h-3.5 text-[#C8A951]" /> Cap Rate Calculator
            </Link>
            <Link href="/tools/1031-deadline-calculator" className="px-4 py-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-bold uppercase tracking-wider transition-colors">
              1031 Deadline Calculator →
            </Link>
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════════════
          COLLECTIVE SECTION 2: 2026 PROVEN TRACK RECORD — RECENT TRANSACTIONS
         ══════════════════════════════════════════════════════════════════ */}
      {soldListings.length > 0 && (
        <section id="sold-track-record" className="py-24 px-6 lg:px-10 bg-[#f5f3ef] border-b border-[#111111]/10 scroll-mt-24">
          <div id="sold-properties" />
          <div className="max-w-screen-xl mx-auto">
            <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-4">
              <div>
                <span className="text-[#9A7D3A] text-xs uppercase tracking-[0.3em] font-bold block mb-3">
                  Proven Results · 2026 Closed Sales
                </span>
                <h2 className="font-aiveritas text-4xl sm:text-5xl text-[#111111]">
                  Recent Sold Properties
                </h2>
              </div>
              <p className="text-[#111111]/70 text-base md:text-[17px] max-w-md font-light leading-relaxed">
                From golf course homes in Bradenton and Land O&apos; Lakes to waterfront properties in Inverness, explore recent sales represented by Mark and Rachael across Tampa Bay and Central Florida.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
              {soldListings.slice(0, visibleSoldCount).map((sold, idx) => (
                <Link
                  key={sold.id}
                  href={`/listings/${sold.slug}`}
                  className={`${
                    !soldExpandedByUser && idx > 0 ? "hidden md:flex" : "flex"
                  } group bg-white rounded-2xl overflow-hidden border border-[#111111]/8 hover:border-[#C8A951]/60 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex-col`}
                >
                  {/* Image */}
                  <div className="relative aspect-[16/10] overflow-hidden bg-[#eae6df]">
                    <Image
                      src={sold.images?.main || "/listings/d-g-residential-1.webp"}
                      alt={sold.title}
                      fill
                      sizes="(max-width: 768px) 100vw, 33vw"
                      className="object-cover transition-transform duration-700 group-hover:scale-105"
                      unoptimized
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/15 pointer-events-none" />

                    <div className="absolute top-3.5 left-3.5 flex flex-wrap gap-1.5">
                      <span className="bg-[#111111] text-[#C8A951] text-[10px] font-bold uppercase tracking-[0.18em] px-2.5 py-1 rounded-sm border border-[#C8A951]/40">
                        Sold · 2026
                      </span>
                      <span className="bg-white/90 text-[#111111] text-[10px] font-bold uppercase tracking-[0.15em] px-2.5 py-1 rounded-sm">
                        {sold.category}
                      </span>
                    </div>

                    <div className="absolute bottom-3.5 left-3.5 right-3.5 flex items-center justify-between text-white">
                      <span className="font-aiveritas text-2xl text-white drop-shadow">
                        {sold.price}
                      </span>
                      {sold.mlsId && (
                        <span className="text-[10px] uppercase tracking-widest text-white/80 bg-black/50 px-2.5 py-1 rounded">
                          MLS# {sold.mlsId}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Card Body */}
                  <div className="p-6 flex flex-col flex-1">
                    <p className="text-[#9A7D3A] text-[10px] font-bold uppercase tracking-[0.2em] mb-1">
                      {sold.neighborhood || sold.county}
                    </p>
                    <h3 className="font-aiveritas text-2xl text-[#111111] group-hover:text-[#9A7D3A] transition-colors mb-1">
                      {sold.title}
                    </h3>
                    <p className="text-xs text-[#111111]/55 flex items-center gap-1 mb-4">
                      <MapPin className="w-3.5 h-3.5 text-[#C8A951]" /> {sold.city}, {sold.state} {sold.zip}
                    </p>

                    <div className="flex flex-wrap gap-4 text-xs text-[#111111]/65 border-t border-[#111111]/8 pt-4 mt-auto">
                      {sold.specs?.beds !== undefined ? (
                        <>
                          <span className="flex items-center gap-1">
                            <Bed className="w-3.5 h-3.5 text-[#C8A951]" /> {sold.specs.beds} Bed
                          </span>
                          <span className="flex items-center gap-1">
                            <Bath className="w-3.5 h-3.5 text-[#C8A951]" /> {sold.specs.baths} Bath
                          </span>
                          <span className="flex items-center gap-1">
                            <Maximize className="w-3.5 h-3.5 text-[#C8A951]" /> {sold.specs.sqft} SqFt
                          </span>
                        </>
                      ) : (
                        <span className="flex items-center gap-1">
                          <Trees className="w-3.5 h-3.5 text-[#C8A951]" /> {sold.specs?.lotSize} ({sold.specs?.sqft} SqFt)
                        </span>
                      )}
                    </div>

                    <div className="mt-4 pt-3 border-t border-[#111111]/6 flex items-center justify-between text-[11px] font-bold uppercase tracking-widest text-[#111111]/60 group-hover:text-[#9A7D3A]">
                      <div className="flex items-center gap-2">
                        <div className="flex -space-x-1.5">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src="/davis-garnett-headshots/mark-davis-avatar-footer.JPG"
                            alt="Mark Davis"
                            className="w-5 h-5 rounded-full object-cover object-top border border-[#C8A951]"
                          />
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src="/davis-garnett-headshots/rachael-garnett-avatar-footer.webp"
                            alt="Rachael Garnett"
                            className="w-5 h-5 rounded-full object-cover object-[center_30%] border border-[#C8A951]"
                          />
                        </div>
                        <span>Mark Davis &amp; Rachael Garnett</span>
                      </div>
                      <span className="flex items-center gap-1">
                        Case Study <ArrowRight className="w-3 h-3" />
                      </span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>

            {(visibleSoldCount < soldListings.length || (!soldExpandedByUser && soldListings.length > 1)) && (
              <div className="mt-14 text-center space-y-3">
                <button
                  type="button"
                  onClick={() => {
                    const isMobileViewport =
                      typeof window !== "undefined" && window.innerWidth < 768;
                    if (!soldExpandedByUser && isMobileViewport) {
                      setSoldExpandedByUser(true);
                      setVisibleSoldCount(Math.min(4, soldListings.length));
                    } else {
                      setSoldExpandedByUser(true);
                      setVisibleSoldCount((prev) => prev + 3);
                    }
                  }}
                  className="inline-flex items-center gap-3 px-8 py-4 bg-[#111] hover:bg-[#ef5728] text-white text-xs font-bold uppercase tracking-widest rounded-xl transition-all shadow-lg hover:shadow-xl hover:-translate-y-0.5 cursor-pointer border border-[#ef5728]/30 group"
                >
                  <span>Load More Sold Properties</span>
                  <ChevronDown className="w-4 h-4 group-hover:translate-y-1 transition-transform" />
                </button>
                <p className="text-[11px] uppercase tracking-widest text-[#111111]/45 font-bold">
                  * Recently Closed
                </p>
              </div>
            )}
          </div>
        </section>
      )}

      {/* ══════════════════════════════════════════════════════════════════
          COLLECTIVE SECTION 3: HOW WE WORK TOGETHER FOR OUR SELLERS & BUYERS
         ══════════════════════════════════════════════════════════════════ */}
      <section id="how-we-work" className="py-24 px-6 lg:px-10 bg-white border-b border-[#111111]/10">
        <div className="max-w-screen-xl mx-auto">
          <div className="max-w-3xl mx-auto text-center mb-16">
            <span className="text-[#9A7D3A] text-xs uppercase tracking-[0.3em] font-bold block mb-3">
              Two Certified Agents on Every Listing
            </span>
            <h2 className="font-aiveritas text-4xl sm:text-5xl text-[#111111] mb-4">
              How Mark &amp; Rachael Represent Your Property
            </h2>
            <p className="text-[#111111]/75 font-light text-base md:text-[17px] lg:text-[18px] leading-relaxed">
              Most agents only handle houses or only handle commercial properties. Because Mark Davis and Rachael Garnett are both certified in residential and commercial real estate, you get two hands-on partners who know how to market your home, building, or land.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            {[
              {
                icon: <Award className="w-7 h-7 text-[#C8A951]" />,
                tag: "01 · Homes, Condos & Waterfront",
                line1: "Standout Photos, 3D Tours",
                line2: "& Smart Local Pricing",
                lead: "Mark Davis, REALTOR® & Rachael Garnett, REALTOR®",
                description:
                  "Every residential listing—from waterfront homes like 'The Vistara' in Bahama Shores to golf course homes in Bradenton and Land O' Lakes—gets professional photography, 3D virtual tours, dedicated property pages, and targeted marketing to local and out-of-state buyers.",
                bullets: [
                  "Upfront home, roof & seawall prep guidance",
                  "Custom property showcase pages & private showings",
                  "Clear neighborhood pricing data to help you net more"
                ]
              },
              {
                icon: <TrendingUp className="w-7 h-7 text-[#C8A951]" />,
                tag: "02 · Commercial & Mixed-Use Properties",
                line1: "Clear Financial Packages",
                line2: "& Direct Buyer Outreach",
                lead: "Mark Davis, REALTOR® & Rachael Garnett, REALTOR®",
                description:
                  "Selling a commercial or mixed-use property—like our two-building listing in Brandon—takes clear numbers. We put together straightforward property packages showing utility setups, zoning uses, traffic counts, and income potential for business owners and investors.",
                bullets: [
                  "Complete property info packets & income breakdowns",
                  "Direct outreach to 1031 exchange buyers & local business owners",
                  "Help with lease terms, zoning checks & inspections"
                ]
              },
              {
                icon: <Compass className="w-7 h-7 text-[#C8A951]" />,
                tag: "03 · Land, Acreage & Off-Market Searches",
                line1: "Zoning Research &",
                line2: "Florida Land Guidance",
                lead: "Mark Davis, REALTOR® & Rachael Garnett, REALTOR®",
                description:
                  "From 79.54-acre highway tracts in Polk County to gated 19.72-acre timberland parcels in Marion County, we help landowners and buyers understand road access, future land use, agricultural tax exemptions, and off-market opportunities.",
                bullets: [
                  "Road frontage, zoning & future land-use checks",
                  "Agricultural (Greenbelt) & timber tax exemption guidance",
                  "Private off-market land searches across Central & West Florida"
                ]
              }
            ].map((pillar) => (
              <div
                key={pillar.line1}
                className="bg-[#fbfbf9] rounded-2xl p-8 border border-[#111111]/8 flex flex-col justify-between hover:border-[#C8A951]/50 transition-colors"
              >
                <div>
                  <div className="w-14 h-14 rounded-2xl bg-[#111111] flex items-center justify-center mb-6">
                    {pillar.icon}
                  </div>
                  <span className="text-[#9A7D3A] text-[10px] font-bold uppercase tracking-[0.25em] block mb-2">
                    {pillar.tag}
                  </span>
                  <h3 className="font-aiveritas text-2xl text-[#111111] mb-2 leading-snug">
                    <span className="block">{pillar.line1}</span>
                    <span className="block">{pillar.line2}</span>
                  </h3>
                  <p className="text-xs font-bold text-[#111111]/55 mb-4">{pillar.lead}</p>
                  <p className="text-[#111111]/75 font-light text-base leading-relaxed mb-6">
                    {pillar.description}
                  </p>
                </div>

                <ul className="space-y-2.5 border-t border-[#111111]/8 pt-5">
                  {pillar.bullets.map((b) => (
                    <li
                      key={b}
                      className="flex items-start gap-2.5 text-xs md:text-sm text-[#111111]/80 font-medium"
                    >
                      <CheckCircle className="w-4 h-4 text-[#C8A951] shrink-0 mt-0.5" />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ══════════════════════════════════════════════════════════════════
          SELF-GUIDED & ESCORTED RESIDENTIAL + COMMERCIAL TOURS SLIDER
         ══════════════════════════════════════════════════════════════════ */}
      <TourSliderSection id="tours" bgClass="bg-white" />

      {/* ══════════════════════════════════════════════════════════════════
          COLLECTIVE SECTION 4: REQUEST A CONFIDENTIAL PROPERTY VALUATION OR PORTFOLIO REVIEW
         ══════════════════════════════════════════════════════════════════ */}
      <section
        id="valuation-request"
        className="py-24 px-6 lg:px-10 bg-[#f5f3ef]"
      >
        <div className="max-w-screen-xl mx-auto grid lg:grid-cols-12 gap-12 items-center">
          {/* Left Column: Advisory Pitch & Direct Contacts */}
          <div className="lg:col-span-5 space-y-6">
            <span className="text-[#9A7D3A] text-xs uppercase tracking-[0.3em] font-bold block">
              Free Property Value Estimate
            </span>
            <h2 className="font-aiveritas text-4xl sm:text-5xl text-[#111111] leading-tight">
              Thinking About Selling Your Home, Building, or Land?
            </h2>
            <p className="text-[#111111]/70 font-light text-base leading-relaxed">
              Curious what your home, commercial property, or Florida acreage could sell for today? Mark Davis and Rachael Garnett put together free, no-pressure market value reports (CMA / BOV) with real local sales numbers.
            </p>

            <div className="space-y-4 pt-2">
              <div className="bg-white p-5 rounded-2xl border border-[#111111]/8 flex items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/davis-garnett-headshots/mark-davis-avatar-footer.JPG"
                    alt="Mark Davis"
                    className="w-14 h-14 rounded-full object-cover object-top border border-[#C8A951] shrink-0"
                  />
                  <div>
                    <p className="font-bold text-[#111111] text-sm">Mark Davis</p>
                    <p className="text-xs text-[#9A7D3A] font-semibold">
                      Commercial &amp; Residential Advisor · FL Lic. BK3209459
                    </p>
                    <p className="text-xs text-[#111111]/55 mt-0.5">mark@davisgarnettsells.com</p>
                  </div>
                </div>
                <a
                  href="tel:941-737-4127"
                  className="px-4 py-2.5 bg-[#111111] text-[#C8A951] text-xs font-bold uppercase tracking-widest rounded-xl hover:bg-[#C8A951] hover:text-[#111111] transition-colors flex items-center gap-1.5 shrink-0"
                >
                  <Phone className="w-3.5 h-3.5" /> 941-737-4127
                </a>
              </div>

              <div className="bg-white p-5 rounded-2xl border border-[#111111]/8 flex items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/davis-garnett-headshots/rachael-garnett-avatar-footer.webp"
                    alt="Rachael Garnett"
                    className="w-14 h-14 rounded-full object-cover object-[center_30%] border border-[#C8A951] shrink-0"
                  />
                  <div>
                    <p className="font-bold text-[#111111] text-sm">Rachael Garnett</p>
                    <p className="text-xs text-[#9A7D3A] font-semibold">
                      Commercial &amp; Residential Advisor · FL Lic. SL3378601
                    </p>
                    <p className="text-xs text-[#111111]/55 mt-0.5">
                      rachael@davisgarnettsells.com
                    </p>
                  </div>
                </div>
                <a
                  href="tel:727-808-3344"
                  className="px-4 py-2.5 bg-[#111111] text-[#C8A951] text-xs font-bold uppercase tracking-widest rounded-xl hover:bg-[#C8A951] hover:text-[#111111] transition-colors flex items-center gap-1.5 shrink-0"
                >
                  <Phone className="w-3.5 h-3.5" /> 727-808-3344
                </a>
              </div>
            </div>
          </div>

          {/* Right Column: Interactive Lead Form Wired to POST /api/leads */}
          <div className="lg:col-span-7">
            <div className="bg-white rounded-3xl p-8 sm:p-10 shadow-lg border border-[#111111]/10">
              {valStatus === "success" ? (
                <div className="py-12 text-center space-y-4">
                  <CheckCircle className="w-14 h-14 text-[#C8A951] mx-auto" />
                  <h3 className="font-aiveritas text-3xl text-[#111111]">
                    Valuation Request Logged
                  </h3>
                  <p className="text-[#111111]/65 text-sm max-w-md mx-auto leading-relaxed">
                    Thank you, {valForm.firstName}. Mark Davis and Rachael Garnett have received your confidential request and will prepare your custom valuation dossier.
                  </p>
                  <button
                    onClick={() => setValStatus("idle")}
                    className="px-6 py-3 bg-[#111111] text-white text-xs font-bold uppercase tracking-widest rounded-xl"
                  >
                    Submit Another Request
                  </button>
                </div>
              ) : (
                <form onSubmit={handleValuationSubmit} className="space-y-4">
                  <div className="flex items-center justify-between border-b border-[#111111]/8 pb-4 mb-2">
                    <div>
                      <span className="text-[#9A7D3A] text-[10px] font-bold uppercase tracking-[0.25em] block">
                        Free Value Estimate
                      </span>
                      <h3 className="font-aiveritas text-2xl text-[#111111]">
                        Request a Property Value Estimate
                      </h3>
                    </div>
                    <ShieldCheck className="w-6 h-6 text-[#C8A951]" />
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-widest text-[#111111]/60 mb-1.5">
                        First Name *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="First Name"
                        value={valForm.firstName}
                        onChange={(e) =>
                          setValForm((f) => ({ ...f, firstName: e.target.value }))
                        }
                        className="w-full px-4 py-3 bg-[#f5f3ef] border border-[#111111]/10 rounded-xl text-sm text-[#111111] focus:outline-none focus:border-[#C8A951]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-widest text-[#111111]/60 mb-1.5">
                        Last Name *
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Last Name"
                        value={valForm.lastName}
                        onChange={(e) =>
                          setValForm((f) => ({ ...f, lastName: e.target.value }))
                        }
                        className="w-full px-4 py-3 bg-[#f5f3ef] border border-[#111111]/10 rounded-xl text-sm text-[#111111] focus:outline-none focus:border-[#C8A951]"
                      />
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-widest text-[#111111]/60 mb-1.5">
                        Email Address *
                      </label>
                      <input
                        type="email"
                        required
                        placeholder="you@company.com"
                        value={valForm.email}
                        onChange={(e) =>
                          setValForm((f) => ({ ...f, email: e.target.value }))
                        }
                        className="w-full px-4 py-3 bg-[#f5f3ef] border border-[#111111]/10 rounded-xl text-sm text-[#111111] focus:outline-none focus:border-[#C8A951]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-widest text-[#111111]/60 mb-1.5">
                        Phone Number *
                      </label>
                      <input
                        type="tel"
                        required
                        placeholder="(813) 000-0000"
                        value={valForm.phone}
                        onChange={(e) =>
                          setValForm((f) => ({ ...f, phone: e.target.value }))
                        }
                        className="w-full px-4 py-3 bg-[#f5f3ef] border border-[#111111]/10 rounded-xl text-sm text-[#111111] focus:outline-none focus:border-[#C8A951]"
                      />
                    </div>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-widest text-[#111111]/60 mb-1.5">
                        Asset Classification
                      </label>
                      <select
                        value={valForm.assetCategory}
                        onChange={(e) =>
                          setValForm((f) => ({ ...f, assetCategory: e.target.value }))
                        }
                        className="w-full px-4 py-3 bg-[#f5f3ef] border border-[#111111]/10 rounded-xl text-sm text-[#111111] focus:outline-none focus:border-[#C8A951]"
                      >
                        <option value="Residential Estate">Luxury Residential / Waterfront</option>
                        <option value="Commercial / Mixed-Use">Commercial / Mixed-Use Asset</option>
                        <option value="Land & Development Acreage">Land & Development Acreage</option>
                        <option value="Multi-Property Portfolio">Multi-Property Portfolio</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] font-bold uppercase tracking-widest text-[#111111]/60 mb-1.5">
                        Consultation Objective
                      </label>
                      <select
                        value={valForm.inquiryType}
                        onChange={(e) =>
                          setValForm((f) => ({ ...f, inquiryType: e.target.value }))
                        }
                        className="w-full px-4 py-3 bg-[#f5f3ef] border border-[#111111]/10 rounded-xl text-sm text-[#111111] focus:outline-none focus:border-[#C8A951]"
                      >
                        <option value="Confidential Property Valuation">
                          Confidential Property Valuation (BOV / CMA)
                        </option>
                        <option value="Exclusive Seller Representation">
                          Exclusive Seller Representation
                        </option>
                        <option value="Buyer / 1031 Acquisition Search">
                          Buyer / 1031 Exchange Acquisition Search
                        </option>
                        <option value="Portfolio Advisory Review">
                          Hold / Sell Portfolio Advisory Review
                        </option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-widest text-[#111111]/60 mb-1.5">
                      Property Street Address or Parcel ID / County
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. St. Petersburg Waterfront, Hwy 60 Brandon, or Polk County Parcel"
                      value={valForm.propertyAddress}
                      onChange={(e) =>
                        setValForm((f) => ({ ...f, propertyAddress: e.target.value }))
                      }
                      className="w-full px-4 py-3 bg-[#f5f3ef] border border-[#111111]/10 rounded-xl text-sm text-[#111111] focus:outline-none focus:border-[#C8A951]"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-widest text-[#111111]/60 mb-1.5">
                      Additional Context or Timeline
                    </label>
                    <textarea
                      rows={3}
                      placeholder="Share any relevant property specifications, target timeline, or questions for Mark & Rachael..."
                      value={valForm.notes}
                      onChange={(e) =>
                        setValForm((f) => ({ ...f, notes: e.target.value }))
                      }
                      className="w-full px-4 py-3 bg-[#f5f3ef] border border-[#111111]/10 rounded-xl text-sm text-[#111111] focus:outline-none focus:border-[#C8A951] resize-none"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={valStatus === "submitting"}
                    className="w-full py-4 bg-[#111111] hover:bg-[#C8A951] hover:text-[#111111] text-white text-xs font-bold uppercase tracking-[0.2em] rounded-xl transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                  >
                    <Send className="w-4 h-4" />
                    {valStatus === "submitting"
                      ? "Transmitting Request..."
                      : "Request Confidential Valuation / Portfolio Review"}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}

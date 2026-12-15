"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { Phone, Mail, MapPin, Lock, ArrowRight, X, ShieldCheck } from "lucide-react";
import DavisGarnettLogo from "@/components/DavisGarnettLogo";

interface UpdatingClientProps {
  initiallyUnlocked?: boolean;
}

export default function UpdatingClient({ initiallyUnlocked = false }: UpdatingClientProps) {
  const [pinModalOpen, setPinModalOpen] = useState(false);
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (pinModalOpen) {
      setError("");
      setPin("");
      const timer = setTimeout(() => inputRef.current?.focus(), 60);
      return () => clearTimeout(timer);
    }
  }, [pinModalOpen]);

  const submitPin = async (code: string) => {
    const cleanPin = code.replace(/\D/g, "").slice(0, 4);
    if (cleanPin.length !== 4 || loading) return;

    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/site-preview-unlock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: cleanPin }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setError(data?.error || "Incorrect PIN.");
        setPin("");
        setLoading(false);
        inputRef.current?.focus();
        return;
      }

      const params = new URLSearchParams(window.location.search);
      const rawRedirect = params.get("redirect") || "";
      const currentPath =
        window.location.pathname && !window.location.pathname.startsWith("/updating")
          ? `${window.location.pathname}${window.location.search}`
          : "/";
      const safeRedirect =
        rawRedirect.startsWith("/") &&
        !rawRedirect.startsWith("//") &&
        !rawRedirect.startsWith("/updating")
          ? rawRedirect
          : currentPath;
      window.location.assign(safeRedirect);
    } catch {
      setError("Could not verify access. Please try again.");
      setLoading(false);
    }
  };

  const handlePinChange = (value: string) => {
    const digits = value.replace(/\D/g, "").slice(0, 4);
    setPin(digits);
    if (error) setError("");
    if (digits.length === 4) {
      void submitPin(digits);
    }
  };

  const handleRelock = async () => {
    await fetch("/api/site-preview-unlock", { method: "DELETE" }).catch(() => {});
    window.location.reload();
  };

  return (
    <div className="min-h-screen relative flex flex-col bg-[#080705] text-white selection:bg-[#D4AF37] selection:text-black overflow-hidden">
      {/* Ambient Background */}
      <div className="pointer-events-none fixed inset-0 z-0">
        <div className="absolute -top-40 right-1/4 w-[680px] h-[680px] rounded-full bg-[#D4AF37]/10 blur-[140px]" />
        <div className="absolute -bottom-48 left-1/5 w-[560px] h-[560px] rounded-full bg-[#D4AF37]/6 blur-[130px]" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(212,175,55,0.08),transparent_55%)]" />
      </div>

      {/* Top Centered Brand Stack: Davis & Garnett + Align Right Below */}
      <header className="relative z-10 w-full max-w-screen-xl mx-auto px-6 sm:px-10 pt-10 pb-2 flex flex-col items-center text-center gap-4">
        <div className="w-56 sm:w-72">
          <DavisGarnettLogo variant="dark" className="w-full h-auto object-contain mx-auto" />
        </div>
        <a
          href="https://alignrightcarrollwood.com/"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex flex-col items-center gap-1.5 opacity-90 hover:opacity-100 transition-opacity"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/align-right-email-logo.png"
            alt="Align Right Realty Carrollwood"
            className="h-10 sm:h-12 w-auto object-contain"
          />
          <span className="text-[10px] uppercase tracking-[0.22em] text-white/45 font-medium">
            Align Right Realty Carrollwood · License BK3401606
          </span>
        </a>
      </header>

      {/* Main Content */}
      <main className="relative z-10 flex-1 flex items-center justify-center px-6 sm:px-10 py-8 sm:py-12">
        <div className="w-full max-w-4xl">
          {initiallyUnlocked && (
            <div className="mb-8 rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 text-[#F6E3B0]">
                <ShieldCheck className="w-4 h-4 text-[#D4AF37] shrink-0" />
                <span>Internal review access is active on this browser.</span>
              </div>
              <div className="flex items-center gap-3">
                <Link
                  href="/"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#D4AF37] px-3 py-1.5 font-semibold text-black hover:bg-[#F6E3B0] transition-colors"
                >
                  Open Website <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                <button
                  type="button"
                  onClick={handleRelock}
                  className="rounded-lg border border-white/15 px-3 py-1.5 text-white/70 hover:text-white hover:border-white/35 transition-colors cursor-pointer"
                >
                  Lock Preview
                </button>
              </div>
            </div>
          )}

          <div className="text-center max-w-2xl mx-auto mb-12 sm:mb-14">
            <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full border border-[#D4AF37]/30 bg-[#D4AF37]/10 mb-6">
              <span className="w-2 h-2 rounded-full bg-[#D4AF37] animate-pulse" />
              <span className="text-[11px] font-semibold uppercase tracking-[0.22em] text-[#D4AF37]">
                Updating Our Website
              </span>
            </div>

            <h1
              className="text-3xl sm:text-5xl font-semibold tracking-tight text-white leading-[1.12] mb-5"
              style={{ fontFamily: "'AIVeritas', var(--font-serif), serif" }}
            >
              Elevating Your Experience Across{" "}
              <span className="text-[#D4AF37]">Tampa Bay Real Estate.</span>
            </h1>

            <p className="text-sm sm:text-base text-white/70 font-light leading-relaxed max-w-xl mx-auto">
              We&apos;re currently conducting an internal review and updating our platform with new advisory access, market tools, and property resources to serve you even better. Our full website will be back shortly.
            </p>
          </div>

          {/* Direct Advisor Contact Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6 mb-8">
            {/* Mark Davis */}
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] backdrop-blur-md p-6 hover:border-[#D4AF37]/35 transition-colors">
              <div className="flex items-center gap-4 mb-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/davis-garnett-headshots/mark-davis-avatar-footer.JPG"
                  alt="Mark Davis"
                  className="w-16 h-16 rounded-full object-cover object-top border border-[#D4AF37]/35 shrink-0"
                />
                <div className="min-w-0">
                  <h2 className="text-xl text-[#D4AF37] font-semibold leading-snug" style={{ fontFamily: "'AIVeritas', var(--font-serif), serif" }}>
                    Mark Davis, REALTOR®
                  </h2>
                  <p className="text-xs text-white/75">
                    Certified Commercial &amp; Residential Agent
                  </p>
                  <p className="text-[10px] uppercase tracking-widest text-white/40 font-semibold mt-0.5">
                    FL License BK3209459
                  </p>
                </div>
              </div>
              <div className="pt-4 border-t border-white/10 flex flex-col gap-2 text-xs sm:text-sm">
                <a
                  href="tel:941-737-4127"
                  className="inline-flex items-center gap-2.5 text-[#D4AF37] hover:text-white transition-colors font-medium"
                >
                  <Phone className="w-3.5 h-3.5 shrink-0" /> 941-737-4127
                </a>
                <a
                  href="mailto:mark@davisgarnettsells.com"
                  className="inline-flex items-center gap-2.5 text-white/70 hover:text-white transition-colors"
                >
                  <Mail className="w-3.5 h-3.5 shrink-0 text-[#D4AF37]/75" /> mark@davisgarnettsells.com
                </a>
              </div>
            </div>

            {/* Rachael Garnett */}
            <div className="rounded-2xl border border-white/10 bg-white/[0.03] backdrop-blur-md p-6 hover:border-[#D4AF37]/35 transition-colors">
              <div className="flex items-center gap-4 mb-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/davis-garnett-headshots/rachael-garnett-avatar-footer.webp"
                  alt="Rachael Garnett"
                  className="w-16 h-16 rounded-full object-cover object-[center_30%] border border-[#D4AF37]/35 shrink-0"
                />
                <div className="min-w-0">
                  <h2 className="text-xl text-[#D4AF37] font-semibold leading-snug" style={{ fontFamily: "'AIVeritas', var(--font-serif), serif" }}>
                    Rachael Garnett, REALTOR®
                  </h2>
                  <p className="text-xs text-white/75">
                    Certified Commercial &amp; Residential Agent
                  </p>
                  <p className="text-[10px] uppercase tracking-widest text-white/40 font-semibold mt-0.5">
                    FL License SL3378601
                  </p>
                </div>
              </div>
              <div className="pt-4 border-t border-white/10 flex flex-col gap-2 text-xs sm:text-sm">
                <a
                  href="tel:727-808-3344"
                  className="inline-flex items-center gap-2.5 text-[#D4AF37] hover:text-white transition-colors font-medium"
                >
                  <Phone className="w-3.5 h-3.5 shrink-0" /> 727-808-3344
                </a>
                <a
                  href="mailto:rachael@davisgarnettsells.com"
                  className="inline-flex items-center gap-2.5 text-white/70 hover:text-white transition-colors"
                >
                  <Mail className="w-3.5 h-3.5 shrink-0 text-[#D4AF37]/75" /> rachael@davisgarnettsells.com
                </a>
              </div>
            </div>
          </div>

          {/* Align Right Realty Carrollwood Office Information */}
          <div className="rounded-2xl border border-white/10 bg-white/[0.025] px-6 py-5 flex flex-col md:flex-row items-center justify-between gap-5 text-xs text-white/65">
            <div className="flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
              <a
                href="https://alignrightcarrollwood.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="shrink-0 hover:opacity-85 transition-opacity"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/align-right-email-logo.png"
                  alt="Align Right Realty Carrollwood"
                  className="h-11 w-auto object-contain"
                />
              </a>
              <div className="space-y-1">
                <p className="text-sm font-semibold text-[#ef5728]">
                  Align Right Realty Carrollwood
                </p>
                <p className="text-white/55">Broker Number BK3401606</p>
                <p className="inline-flex items-center justify-center sm:justify-start gap-1.5 text-white/70">
                  <MapPin className="w-3.5 h-3.5 text-[#D4AF37]/80 shrink-0" />
                  <span>3903 Northdale Blvd Suite 115W, Tampa, FL 33624</span>
                </p>
              </div>
            </div>

            <div className="flex flex-col items-center md:items-end gap-1.5 text-center md:text-right shrink-0">
              <a
                href="tel:813-374-6050"
                className="inline-flex items-center gap-2 text-white/80 hover:text-[#D4AF37] transition-colors font-medium"
              >
                <Phone className="w-3.5 h-3.5 text-[#D4AF37]/80 shrink-0" /> (813) 374-6050
              </a>
              <a
                href="mailto:officeadmin@alignrightcarrollwood.com"
                className="text-white/60 hover:text-white transition-colors break-all sm:break-normal"
              >
                officeadmin@alignrightcarrollwood.com
              </a>
              <a
                href="mailto:list@davisgarnettsells.com"
                className="text-[#D4AF37] hover:text-white uppercase tracking-wider font-semibold transition-colors mt-0.5"
              >
                list@davisgarnettsells.com
              </a>
            </div>
          </div>
        </div>
      </main>

      {/* Subtle Bottom Compliance Footer + Discreet Team Review Trigger */}
      <footer className="relative z-10 w-full max-w-screen-xl mx-auto px-6 sm:px-10 py-6 border-t border-white/10 flex flex-wrap items-center justify-between gap-4 text-[11px] text-white/40">
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/dg-equal-realtor-gold.png"
            alt="REALTOR and Equal Housing Opportunity"
            className="h-6 w-auto object-contain opacity-80"
          />
          <p>
            © {new Date().getFullYear()} Davis &amp; Garnett · An Independent Team Affiliated With Align Right Realty Carrollwood · Equal Housing Opportunity
          </p>
        </div>
        <button
          type="button"
          onClick={() => setPinModalOpen(true)}
          className="inline-flex items-center gap-1.5 text-[11px] text-white/25 hover:text-white/60 transition-colors cursor-pointer focus:outline-none"
          aria-label="Internal review access"
        >
          <Lock className="w-3 h-3" />
          <span>Team Access</span>
        </button>
      </footer>

      {/* Discreet 4-Digit PIN Modal */}
      {pinModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={() => setPinModalOpen(false)}
        >
          <div
            className="w-full max-w-xs rounded-2xl border border-[#D4AF37]/30 bg-[#12100c] p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#D4AF37]" />
                <h3 className="text-sm font-semibold text-white tracking-wide">
                  Internal Review Access
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPinModalOpen(false)}
                className="text-white/40 hover:text-white transition-colors cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-white/55 mb-4">
              Enter your 4-digit access PIN to preview the full site.
            </p>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void submitPin(pin);
              }}
              className="space-y-3"
            >
              <input
                ref={inputRef}
                type="password"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={4}
                pattern="\d{4}"
                value={pin}
                onChange={(e) => handlePinChange(e.target.value)}
                placeholder="••••"
                disabled={loading}
                className="w-full rounded-xl border border-white/15 bg-black/60 px-4 py-3 text-center text-2xl tracking-[0.55em] text-white placeholder:text-white/25 focus:border-[#D4AF37] focus:outline-none"
              />

              {error && (
                <p className="text-xs text-red-400 text-center">{error}</p>
              )}

              <button
                type="submit"
                disabled={loading || pin.length !== 4}
                className="w-full rounded-xl bg-[#D4AF37] py-2.5 text-xs font-bold uppercase tracking-widest text-black hover:bg-[#F6E3B0] disabled:opacity-45 transition-colors cursor-pointer"
              >
                {loading ? "Verifying..." : "Unlock Preview"}
              </button>
            </form>

            <div className="mt-4 pt-3 border-t border-white/10 text-center">
              <Link
                href="/login"
                className="text-[11px] text-white/40 hover:text-[#D4AF37] transition-colors"
              >
                Sign in with team password instead
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


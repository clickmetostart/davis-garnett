'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  Send,
  Phone,
  MessageSquareText,
  Lock,
  ShieldCheck,
  RefreshCw,
} from 'lucide-react';

interface ChatMessage {
  id: string;
  sender: 'client' | 'advisor';
  senderName: string;
  text: string;
  createdAt: string;
}

interface AdvisorInfo {
  name: string;
  title: string;
  phone: string;
  email: string;
}

export default function ClientVipChatPage() {
  const params = useParams<{ token: string }>();
  const token = params?.token ? String(params.token) : '';

  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [clientName, setClientName] = useState('Valued Client');
  const [advisor, setAdvisor] = useState<AdvisorInfo | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const prevCountRef = useRef(0);

  const fetchChat = useCallback(async (silent = false) => {
    if (!token) return;
    if (!silent) setLoading(true);
    try {
      const res = await fetch(`/api/chat/${encodeURIComponent(token)}`, {
        cache: 'no-store',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(
          data?.error || 'This private messaging channel is currently unavailable.'
        );
        return;
      }
      setErrorMsg(null);
      setClientName(data.clientName || 'Valued Client');
      setAdvisor(data.advisor || null);
      setMessages(Array.isArray(data.messages) ? data.messages : []);
    } catch {
      if (!silent) {
        setErrorMsg('Unable to connect right now. Please try again shortly.');
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchChat(false);
    const id = setInterval(() => {
      fetchChat(true);
    }, 5000);
    return () => clearInterval(id);
  }, [fetchChat]);

  useEffect(() => {
    if (messages.length !== prevCountRef.current) {
      prevCountRef.current = messages.length;
      bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  const handleSend = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const text = draft.trim();
    if (!text || sending || !token) return;
    setSending(true);
    try {
      const res = await fetch(`/api/chat/${encodeURIComponent(token)}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data?.error || 'Message could not be delivered.');
        return;
      }
      setDraft('');
      setMessages(Array.isArray(data.messages) ? data.messages : []);
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[100dvh] bg-[#f8fafc] flex flex-col items-center justify-center p-6 text-slate-500">
        <RefreshCw className="w-6 h-6 animate-spin text-[#319795] mb-3" />
        <p className="text-sm font-medium">Opening your private Davis &amp; Garnett line...</p>
      </div>
    );
  }

  if (errorMsg) {
    return (
      <div className="min-h-[100dvh] bg-[#f8fafc] flex items-center justify-center p-5">
        <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-7 shadow-sm text-center">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-600 flex items-center justify-center mx-auto mb-4">
            <Lock className="w-5 h-5" />
          </div>
          <p className="text-[11px] font-bold uppercase tracking-widest text-[#319795] mb-1">
            Davis &amp; Garnett Real Estate
          </p>
          <h1 className="text-xl font-bold text-slate-900 mb-2">
            Direct Chat Unavailable
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed mb-6">{errorMsg}</p>
          <div className="flex flex-col sm:flex-row gap-2.5 justify-center">
            <a
              href="tel:+17278083344"
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#319795] text-white text-sm font-semibold hover:bg-[#2c8583] transition-colors"
            >
              <Phone className="w-4 h-4" /> Call Advisory Team
            </a>
            <Link
              href="/"
              className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 text-sm font-semibold hover:bg-slate-50 transition-colors"
            >
              Visit Website
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const cleanPhone = advisor?.phone?.replace(/[^+\d]/g, '') || '';

  return (
    <div className="h-[100dvh] bg-[#f1f5f9] flex flex-col">
      {/* Sticky Header */}
      <header className="shrink-0 bg-white border-b border-slate-200 px-4 py-3 sm:px-6 shadow-xs">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#e6fffa] text-[#285e61] text-[10px] font-bold uppercase tracking-wider">
                <ShieldCheck className="w-3 h-3" /> Private VIP Line
              </span>
              <span className="text-[11px] text-slate-400 hidden sm:inline">
                Davis &amp; Garnett Real Estate
              </span>
            </div>
            <h1 className="text-base sm:text-lg font-bold text-slate-900 truncate mt-0.5">
              {advisor?.name || 'Davis & Garnett Advisory'}
            </h1>
            <p className="text-xs text-slate-500 truncate">
              Hi {clientName} &middot; {advisor?.title || 'Direct Advisory Thread'}
            </p>
          </div>

          {cleanPhone && (
            <div className="flex items-center gap-2 shrink-0">
              <a
                href={`tel:${cleanPhone}`}
                title="Call Advisor"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 text-xs font-semibold hover:bg-slate-50 transition-colors"
              >
                <Phone className="w-3.5 h-3.5 text-[#319795]" />
                <span className="hidden sm:inline">Call</span>
              </a>
              <a
                href={`sms:${cleanPhone}`}
                title="Text via iMessage / SMS"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 transition-colors"
              >
                <MessageSquareText className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">SMS</span>
              </a>
            </div>
          )}
        </div>
      </header>

      {/* Messages Feed */}
      <main className="flex-1 overflow-y-auto px-3 py-4 sm:px-6">
        <div className="max-w-3xl mx-auto space-y-3">
          {messages.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-6 text-center my-8 shadow-xs">
              <p className="text-sm font-semibold text-slate-800 mb-1">
                Welcome, {clientName}
              </p>
              <p className="text-xs text-slate-500 leading-relaxed max-w-md mx-auto">
                Send a message below anytime to reach {advisor?.name || 'your advisor'} directly.
                Messages appear right inside our advisory desk with instant alerts.
              </p>
            </div>
          ) : (
            messages.map((m) => {
              const isClient = m.sender === 'client';
              return (
                <div
                  key={m.id}
                  className={`flex flex-col ${isClient ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[85%] sm:max-w-[75%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed whitespace-pre-wrap break-words shadow-xs ${
                      isClient
                        ? 'bg-[#319795] text-white rounded-br-md'
                        : 'bg-white text-slate-800 border border-slate-200 rounded-bl-md'
                    }`}
                  >
                    {m.text}
                  </div>
                  <span className="text-[10px] text-slate-400 mt-1 px-1">
                    {isClient ? 'You' : m.senderName} &middot;{' '}
                    {new Date(m.createdAt).toLocaleTimeString([], {
                      hour: 'numeric',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>
      </main>

      {/* Sticky Composer */}
      <footer className="shrink-0 bg-white border-t border-slate-200 px-3 py-3 sm:px-6 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <form
          onSubmit={handleSend}
          className="max-w-3xl mx-auto flex items-end gap-2"
        >
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            rows={1}
            placeholder="Write a message..."
            className="flex-1 resize-none rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#319795] max-h-32"
          />
          <button
            type="submit"
            disabled={sending || !draft.trim()}
            className="shrink-0 inline-flex items-center justify-center gap-1.5 h-10 px-4 rounded-2xl bg-[#319795] text-white text-sm font-semibold hover:bg-[#2c8583] disabled:opacity-50 transition-colors"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">{sending ? 'Sending...' : 'Send'}</span>
          </button>
        </form>
      </footer>
    </div>
  );
}

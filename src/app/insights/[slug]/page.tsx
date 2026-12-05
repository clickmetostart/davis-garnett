import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import ProposalNav from '@/components/ProposalNav';
import SiteFooter from '@/components/SiteFooter';
import { kv_getCmsPosts, kv_getImageReviews } from '@/lib/kv';
import { PORTAL_CONFIG } from '@/lib/portalConfig';

export const dynamic = 'force-dynamic';

export default async function PublicInsightArticlePage(props: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await props.params;
  const [posts, imageReviews] = await Promise.all([
    kv_getCmsPosts(),
    kv_getImageReviews(),
  ]);
  const post = posts.find((p) => p.slug === slug && p.status === 'published');

  if (!post) {
    notFound();
  }

  const reviewRec = imageReviews[`cms:${post.id}`];
  const effectiveHeroImage = reviewRec?.usePlaceholder
    ? '/placeholders/dg-brand-placeholder.webp'
    : reviewRec?.replacementUrl || post.heroImage;

  const sections = post.bodyMarkdown.split(/\n{2,}/).filter(Boolean);
  const mark = PORTAL_CONFIG.advisors.find((a) => a.key === 'mark')!;
  const rachael = PORTAL_CONFIG.advisors.find((a) => a.key === 'rachael')!;

  return (
    <div className="min-h-screen bg-[#fcfbf8] text-[#111111] flex flex-col">
      <ProposalNav />

      <main className="flex-1 max-w-4xl w-full mx-auto px-5 sm:px-8 pt-28 pb-16 space-y-8">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#9A7D3A]">
            <span>{post.contentType.replace('_', ' ')}</span>
            <span>·</span>
            <span>{new Date(post.publishedAt || post.updatedAt).toLocaleDateString()}</span>
            <span>·</span>
            <span>By {post.authorName}</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-serif font-bold text-[#0A1628] leading-tight">
            {post.title}
          </h1>

          {post.excerpt && (
            <p className="text-lg text-gray-600 leading-relaxed">{post.excerpt}</p>
          )}
        </div>

        {effectiveHeroImage && (
          <div className="rounded-2xl overflow-hidden border border-[#D4AF37]/30 shadow-md bg-gray-100">
            <img
              src={effectiveHeroImage}
              alt={post.title}
              className="w-full max-h-[480px] object-cover"
            />
          </div>
        )}

        <article className="bg-white rounded-2xl border border-gray-200 p-6 sm:p-10 shadow-xs space-y-5 leading-relaxed text-gray-800">
          {sections.map((block, idx) => {
            if (block.startsWith('## ')) {
              const [headingLine, ...rest] = block.split('\n');
              return (
                <div key={idx} className="space-y-2 pt-2">
                  <h2 className="text-xl sm:text-2xl font-serif font-bold text-[#0A1628]">
                    {headingLine.replace(/^##\s*/, '')}
                  </h2>
                  {rest.length > 0 && (
                    <p className="text-base text-gray-700 whitespace-pre-line">{rest.join('\n')}</p>
                  )}
                </div>
              );
            }
            return (
              <p key={idx} className="text-base text-gray-700 whitespace-pre-line">
                {block}
              </p>
            );
          })}
        </article>

        <section className="bg-[#0A1628] text-white rounded-2xl p-6 sm:p-8 border-b-4 border-[#D4AF37] flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <div className="text-xs font-bold uppercase tracking-widest text-[#D4AF37]">
              Davis &amp; Garnett Real Estate Advisors
            </div>
            <h3 className="text-xl font-serif font-bold">Have Questions About This Topic?</h3>
            <p className="text-sm text-white/75">
              Call or text Mark Davis ({mark.phone}) or Rachael Garnett ({rachael.phone}).
            </p>
          </div>
          <Link
            href="/contact"
            className="px-6 py-3 rounded-xl bg-[#D4AF37] text-[#0A1628] font-bold text-sm whitespace-nowrap text-center hover:bg-white transition-colors"
          >
            Connect With Us →
          </Link>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}


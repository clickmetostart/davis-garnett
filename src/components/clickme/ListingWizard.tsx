"use client";

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ChevronRight,
  ChevronLeft,
  Check,
  Upload,
  Sparkles,
  Building,
  Home,
  Trees,
  MapPin,
  Search,
  Globe,
  ArrowLeft,
  ArrowRight,
  Trash2,
  Star,
  FileText,
  ExternalLink,
  Copy,
  ShieldCheck,
  AlertTriangle,
  Plus,
} from 'lucide-react';
import type { Listing, ListingAttachment, ListingCategory, ListingImage } from '@/types/listings';
import { compressImageForUpload } from '@/lib/clientImage';
import {
  normalizeListingImages,
  serializeListingImages,
  slugifyListing,
} from '@/lib/listingImages';
import ListingImporterModal from '@/components/ListingImporterModal';

const STAGES = ['Property Details', 'Photos & Docs', 'Visibility & Agent', 'Review & Publish'];

const DOC_TYPES: Record<'Commercial' | 'Residential' | 'Land', string[]> = {
  Commercial: ['Offering Memorandum (PDF)', 'Brochure / Flyer (PDF)', 'Rent Roll (PDF)', 'Floor Plan'],
  Residential: ['Property Disclosure', 'Inspection Report', 'Floor Plan', 'HOA / Survey PDF'],
  Land: ['Survey / Plat Map', 'Zoning / Soil Report', 'Offering Flyer (PDF)', 'Custom Attachment'],
};

function readFileAsBase64(file: File): Promise<{ base64: string; mimeType: string; filename: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const m = result.match(/^data:([^;]+);base64,(.+)$/);
      if (!m) {
        reject(new Error('Could not read file'));
        return;
      }
      resolve({
        mimeType: m[1] || file.type || 'application/pdf',
        base64: m[2],
        filename: file.name || 'document.pdf',
      });
    };
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.readAsDataURL(file);
  });
}

export default function ListingWizard({
  mode,
  listingId,
}: {
  mode: 'add' | 'edit';
  listingId?: string;
}) {
  const router = useRouter();
  const [currentStage, setCurrentStage] = useState(0);
  const [category, setCategory] = useState<ListingCategory | null>(null);
  const [isLoadingData, setIsLoadingData] = useState(mode === 'edit');
  const [loadError, setLoadError] = useState('');

  const [formData, setFormData] = useState<Partial<Listing>>({
    status: 'Draft',
    featured: false,
    showEmail: true,
    showPhone: true,
    primaryContact: 'Mark',
    state: 'FL',
    highlights: ['', '', '', '', '', ''],
    attachments: [],
  });
  const [photos, setPhotos] = useState<ListingImage[]>([]);
  const [factNotes, setFactNotes] = useState('');

  // Media upload state
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const docInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingDocLabel, setPendingDocLabel] = useState('Custom Attachment');
  const [isDraggingPhoto, setIsDraggingPhoto] = useState(false);
  const [uploadingPhotoMsg, setUploadingPhotoMsg] = useState('');
  const [uploadingDocMsg, setUploadingDocMsg] = useState('');
  const [mediaError, setMediaError] = useState('');
  const [manualPhotoUrl, setManualPhotoUrl] = useState('');

  // AI Polish state
  const [isGenerating, setIsGenerating] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiProviderNotice, setAiProviderNotice] = useState('');

  // Folders, Importer, Save state
  const [folders, setFolders] = useState<string[]>([]);
  const [newFolderName, setNewFolderName] = useState('');
  const [showImporter, setShowImporter] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [copiedSlug, setCopiedSlug] = useState(false);
  const [savedResult, setSavedResult] = useState<{
    id: string;
    slug?: string;
    title: string;
    status?: string;
  } | null>(null);

  useEffect(() => {
    fetch('/api/listing-folders')
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setFolders(data);
      })
      .catch(console.error);
  }, []);

  useEffect(() => {
    if (mode !== 'edit' || !listingId) return;
    setIsLoadingData(true);
    fetch('/api/listings')
      .then((res) => res.json())
      .then((data: Listing[]) => {
        const found = Array.isArray(data) ? data.find((l) => l.id === listingId) : undefined;
        if (!found) {
          setLoadError('Listing not found.');
        } else {
          setCategory(found.category || 'Residential');
          const existingHighlights = Array.isArray(found.highlights) ? [...found.highlights] : [];
          while (existingHighlights.length < 6) existingHighlights.push('');
          const anyFound = found as any;
          setFormData({
            ...found,
            highlights: existingHighlights,
            attachments: Array.isArray(found.attachments) ? found.attachments : [],
            propertyDescription: found.propertyDescription || found.description || '',
            streetAddress: found.streetAddress || found.address || '',
            askingPrice: found.askingPrice || found.price || '',
            bedrooms: found.bedrooms || (anyFound.specs?.beds !== undefined ? String(anyFound.specs.beds) : ''),
            bathrooms: found.bathrooms || (anyFound.specs?.baths !== undefined ? String(anyFound.specs.baths) : ''),
            sqFt: found.sqFt || anyFound.specs?.sqft || '',
            lotSize: found.lotSize || anyFound.specs?.lotSize || '',
            yearBuilt: found.yearBuilt || (anyFound.specs?.yearBuilt !== undefined ? String(anyFound.specs.yearBuilt) : ''),
            zoning: found.zoning || anyFound.specs?.zoning || '',
            virtualTourUrl: anyFound.virtualTourUrl || anyFound.matterportUrl || '',
          });
          setPhotos(normalizeListingImages(found.images));
        }
        setIsLoadingData(false);
      })
      .catch(() => {
        setLoadError('Unable to load listing.');
        setIsLoadingData(false);
      });
  }, [mode, listingId]);

  const updateField = (field: keyof Listing, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const updateHighlight = (index: number, value: string) => {
    const next = [...(formData.highlights || ['', '', '', '', '', ''])];
    next[index] = value;
    updateField('highlights', next);
  };

  const createFolder = async () => {
    if (!newFolderName.trim()) return;
    try {
      const res = await fetch('/api/listing-folders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ folder: newFolderName.trim() }),
      });
      const data = await res.json();
      if (data.folders) setFolders(data.folders);
      updateField('folder', newFolderName.trim());
      setNewFolderName('');
    } catch (e) {
      console.error(e);
    }
  };

  const handlePhotoFiles = async (files: FileList | File[]) => {
    const fileArr = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (fileArr.length === 0) return;
    setMediaError('');

    const added: ListingImage[] = [];
    for (let i = 0; i < fileArr.length; i++) {
      setUploadingPhotoMsg(`Uploading photo ${i + 1} of ${fileArr.length}...`);
      try {
        const compressed = await compressImageForUpload(fileArr[i]);
        const res = await fetch('/api/media/upload', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(compressed),
        });
        const data = await res.json();
        if (res.ok && data.url) {
          added.push({
            id: data.id || `img-${Date.now()}-${i}`,
            url: data.url,
            caption: fileArr[i].name,
          });
        } else {
          setMediaError(data.error || `Failed to upload ${fileArr[i].name}`);
        }
      } catch {
        setMediaError(`Error uploading ${fileArr[i].name}`);
      }
    }

    if (added.length > 0) {
      setPhotos((prev) => normalizeListingImages([...prev, ...added]));
    }
    setUploadingPhotoMsg('');
  };

  const handleAddPhotoUrl = () => {
    const url = manualPhotoUrl.trim();
    if (!url) return;
    setMediaError('');
    setPhotos((prev) =>
      normalizeListingImages([
        ...prev,
        { id: `img-url-${Date.now()}`, url },
      ])
    );
    setManualPhotoUrl('');
  };

  const setHeroPhoto = (idx: number) => {
    setPhotos((prev) => {
      if (idx <= 0 || idx >= prev.length) return prev;
      const copy = [...prev];
      const [chosen] = copy.splice(idx, 1);
      return normalizeListingImages([chosen, ...copy]);
    });
  };

  const movePhoto = (idx: number, dir: -1 | 1) => {
    setPhotos((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const copy = [...prev];
      const temp = copy[idx];
      copy[idx] = copy[target];
      copy[target] = temp;
      return normalizeListingImages(copy);
    });
  };

  const removePhoto = (idx: number) => {
    setPhotos((prev) => normalizeListingImages(prev.filter((_, i) => i !== idx)));
  };

  const handleDocUpload = async (file: File) => {
    setMediaError('');
    setUploadingDocMsg(`Uploading ${pendingDocLabel}...`);
    try {
      const payload = file.type.startsWith('image/')
        ? await compressImageForUpload(file)
        : await readFileAsBase64(file);

      const res = await fetch('/api/media/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.ok && data.url) {
        const attachment: ListingAttachment = {
          id: data.id || `doc-${Date.now()}`,
          label: pendingDocLabel,
          url: data.url,
          type: payload.mimeType,
        };
        updateField('attachments', [...(formData.attachments || []), attachment]);
      } else {
        setMediaError(data.error || 'Could not upload document.');
      }
    } catch {
      setMediaError('Error reading document file.');
    } finally {
      setUploadingDocMsg('');
    }
  };

  const handlePolishFacts = async () => {
    setIsGenerating(true);
    setAiError('');
    setAiProviderNotice('');
    try {
      const res = await fetch('/api/generate-description', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category, ...formData, factNotes }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAiError(data.error || 'Enter a few property facts first.');
      } else {
        if (data.propertyDescription !== undefined) {
          updateField('propertyDescription', data.propertyDescription);
        }
        if (data.locationDescription !== undefined) {
          updateField('locationDescription', data.locationDescription);
        }
        if (data.investmentSummary !== undefined) {
          updateField('investmentSummary', data.investmentSummary);
        }
        setAiProviderNotice(
          data.provider === 'gemini'
            ? `Polished strictly from your facts (${data.model || 'Gemini'}). Please verify accuracy before publishing.`
            : 'Organized strictly from your facts. Please verify accuracy before publishing.'
        );
      }
    } catch {
      setAiError('Unable to reach AI copy polisher right now.');
    } finally {
      setIsGenerating(false);
    }
  };

  const saveListing = async (overrideStatus?: Listing['status']) => {
    setIsSaving(true);
    setSaveError('');
    try {
      const nextStatus = overrideStatus || formData.status || 'Draft';
      if (nextStatus === 'Active' && !String(formData.title || formData.streetAddress || '').trim()) {
        setSaveError('Please add a Property Title or Street Address before publishing live.');
        setIsSaving(false);
        return;
      }

      const resolvedSlug =
        slugifyListing(
          formData.slug || formData.title || formData.streetAddress || `listing-${Date.now()}`
        ) || `listing-${Date.now()}`;

      const parsedBeds = formData.bedrooms ? Number(formData.bedrooms) : undefined;
      const parsedBaths = formData.bathrooms ? Number(formData.bathrooms) : undefined;
      const parsedYear = formData.yearBuilt ? Number(formData.yearBuilt) : undefined;

      const payload = {
        ...formData,
        category: category || 'Residential',
        status: nextStatus,
        slug: resolvedSlug,
        highlights: (formData.highlights || []).map((h) => String(h || '').trim()).filter(Boolean),
        images: serializeListingImages(photos),
        price: formData.askingPrice || formData.askingRent || formData.price || '',
        address: formData.streetAddress || formData.address || '',
        description: formData.propertyDescription || formData.description || '',
        matterportUrl: (formData as any).virtualTourUrl || (formData as any).matterportUrl || '',
        specs: {
          ...((formData as any).specs || {}),
          ...(parsedBeds !== undefined && !Number.isNaN(parsedBeds) ? { beds: parsedBeds } : {}),
          ...(parsedBaths !== undefined && !Number.isNaN(parsedBaths) ? { baths: parsedBaths } : {}),
          ...(formData.sqFt || formData.availableSpaceSqFt
            ? { sqft: formData.sqFt || formData.availableSpaceSqFt }
            : {}),
          ...(formData.lotSize ? { lotSize: formData.lotSize } : {}),
          ...(parsedYear !== undefined && !Number.isNaN(parsedYear) ? { yearBuilt: parsedYear } : {}),
          ...(formData.zoning ? { zoning: formData.zoning } : {}),
        },
      };

      const endpoint = mode === 'edit' && listingId ? `/api/listings/${listingId}` : '/api/listings';
      const method = mode === 'edit' && listingId ? 'PUT' : 'POST';

      const res = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setSaveError(data.error || data.message || 'Failed to save listing.');
        return;
      }

      const saved = data.listing || payload;
      setSavedResult({
        id: saved.id || listingId || '',
        slug: saved.slug || resolvedSlug,
        title: saved.title || saved.streetAddress || 'Your Listing',
        status: saved.status || nextStatus,
      });
    } catch {
      setSaveError('Network error while saving listing.');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoadingData) {
    return (
      <div className="flex-1 flex items-center justify-center h-screen bg-[#f9fafb]">
        <div className="text-sm font-bold text-gray-500">Loading listing into builder...</div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center h-screen bg-[#f9fafb] gap-4">
        <div className="text-lg font-bold text-gray-900">{loadError}</div>
        <button
          type="button"
          onClick={() => router.push('/clickme/listings')}
          className="px-5 py-2.5 rounded-xl bg-[#111111] text-white text-xs font-bold cursor-pointer"
        >
          Back to Listings
        </button>
      </div>
    );
  }

  const effectiveSlug =
    slugifyListing(formData.slug || formData.title || formData.streetAddress || '') || 'untitled';

  return (
    <div className="flex-1 bg-[#f9fafb] text-[#111827] min-h-[calc(100vh-57px)] flex flex-col font-sans">
      <ListingImporterModal isOpen={showImporter} onClose={() => setShowImporter(false)} />

      {/* Header & Clickable Stepper */}
      <header className="bg-white border-b border-gray-200 px-6 sm:px-8 py-5 shrink-0">
        <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">
              {mode === 'edit' ? `Edit: ${formData.title || 'Listing'}` : 'New Listing'}
            </h1>
            <p className="text-gray-500 text-xs sm:text-sm">
              Davis &amp; Garnett Listing Builder — build polished property pages independently of Lofty.
            </p>
          </div>
          <div className="flex items-center gap-3">
            {category && (
              <button
                type="button"
                disabled={isSaving}
                onClick={() => saveListing('Draft')}
                className="px-4 py-2 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 text-xs font-bold text-gray-800 disabled:opacity-50 cursor-pointer"
              >
                {isSaving ? 'Saving...' : 'Save Draft'}
              </button>
            )}
            <button
              type="button"
              onClick={() => router.push('/clickme/listings')}
              className="text-xs sm:text-sm font-semibold text-gray-500 hover:text-black cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>

        {category && !savedResult && (
          <div className="max-w-4xl mx-auto mt-6 flex items-center justify-between gap-2">
            {STAGES.map((stage, idx) => {
              const isActive = currentStage === idx;
              const isPast = currentStage > idx;
              return (
                <div key={stage} className="flex items-center flex-1 last:flex-none">
                  <button
                    type="button"
                    onClick={() => setCurrentStage(idx)}
                    className={`flex items-center gap-2 text-left cursor-pointer ${
                      isActive ? 'text-black' : isPast ? 'text-gray-800' : 'text-gray-400'
                    }`}
                  >
                    <div
                      className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold border-2 shrink-0 ${
                        isActive
                          ? 'border-black bg-black text-[#D4AF37]'
                          : isPast
                          ? 'border-gray-900 bg-white text-gray-900'
                          : 'border-gray-300 bg-white text-gray-400'
                      }`}
                    >
                      {isPast ? <Check className="w-3.5 h-3.5" /> : idx + 1}
                    </div>
                    <span className="text-[11px] font-bold uppercase tracking-wider hidden sm:inline">
                      {stage}
                    </span>
                  </button>
                  {idx < STAGES.length - 1 && (
                    <div
                      className={`h-0.5 flex-1 mx-3 ${isPast ? 'bg-gray-900' : 'bg-gray-200'}`}
                    />
                  )}
                </div>
              );
            })}
          </div>
        )}
      </header>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto p-6 sm:p-8">
        {savedResult ? (
          <div className="max-w-2xl mx-auto bg-white rounded-3xl border-2 border-[#D4AF37] p-8 sm:p-10 text-center space-y-6 shadow-xl">
            <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
              <Check className="w-8 h-8" />
            </div>
            <div>
              <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#9A7D3A] block mb-1">
                Listing Saved ({savedResult.status || 'Saved'})
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-gray-900">
                {savedResult.title}
              </h2>
              <p className="text-xs text-gray-500 mt-1">
                {photos.length} photo{photos.length === 1 ? '' : 's'} attached · URL slug:{' '}
                <span className="font-mono">/listings/{savedResult.slug}</span>
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
              {savedResult.slug && savedResult.status !== 'Draft' && (
                <Link
                  href={`/listings/${savedResult.slug}`}
                  target="_blank"
                  className="p-4 rounded-2xl bg-emerald-700 text-white hover:bg-emerald-800 transition-colors"
                >
                  <div className="text-sm font-extrabold flex items-center gap-1.5">
                    View Live Listing <ExternalLink className="w-4 h-4" />
                  </div>
                  <div className="text-xs opacity-85 mt-0.5">/listings/{savedResult.slug}</div>
                </Link>
              )}
              <button
                type="button"
                onClick={() =>
                  router.push(`/clickme/marketing?tab=writer&fromListing=${savedResult.id}`)
                }
                className="p-4 rounded-2xl bg-[#111111] text-white hover:bg-[#D4AF37] hover:text-[#111111] transition-colors cursor-pointer"
              >
                <div className="text-sm font-extrabold">Market This Listing →</div>
                <div className="text-xs opacity-75 mt-0.5">AI post, branded email &amp; social</div>
              </button>
              <button
                type="button"
                onClick={() =>
                  router.push(`/clickme/projects?newFromListing=${savedResult.id}`)
                }
                className="p-4 rounded-2xl bg-[#fdf8eb] border border-[#D4AF37] text-[#9A7D3A] hover:bg-[#D4AF37] hover:text-[#111111] transition-colors cursor-pointer"
              >
                <div className="text-sm font-extrabold">Start Seller Project →</div>
                <div className="text-xs opacity-80 mt-0.5">To-dos, timeline &amp; client portal</div>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSavedResult(null);
                  if (mode === 'add' && savedResult.id) {
                    router.push(`/clickme/listings/edit/${savedResult.id}`);
                  }
                }}
                className="p-4 rounded-2xl bg-white border border-gray-200 hover:border-[#D4AF37] text-gray-900 transition-colors cursor-pointer"
              >
                <div className="text-sm font-extrabold">Keep Editing →</div>
                <div className="text-xs text-gray-500 mt-0.5">Update photos or remarks</div>
              </button>
              <button
                type="button"
                onClick={() => router.push('/clickme/listings')}
                className="p-4 rounded-2xl bg-white border border-gray-200 hover:border-black text-gray-900 transition-colors cursor-pointer"
              >
                <div className="text-sm font-extrabold">All Listings →</div>
                <div className="text-xs text-gray-500 mt-0.5">Return to inventory</div>
              </button>
            </div>
          </div>
        ) : !category ? (
          <div className="flex flex-col items-center justify-center py-12 space-y-8">
            <div className="text-center">
              <h2 className="text-3xl font-bold mb-2">What type of listing?</h2>
              <p className="text-gray-500 text-sm">
                Choose a property category to load tailored fields — or scan/import an existing MLS listing.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              <button
                type="button"
                onClick={() => setCategory('Residential')}
                className="flex flex-col items-center gap-4 p-8 bg-white border border-gray-200 rounded-2xl hover:border-black hover:shadow-xl transition-all w-56 cursor-pointer"
              >
                <div className="w-16 h-16 bg-green-50 text-green-600 rounded-full flex items-center justify-center">
                  <Home className="w-8 h-8" />
                </div>
                <span className="text-lg font-bold">Residential</span>
              </button>
              <button
                type="button"
                onClick={() => setCategory('Commercial')}
                className="flex flex-col items-center gap-4 p-8 bg-white border border-gray-200 rounded-2xl hover:border-black hover:shadow-xl transition-all w-56 cursor-pointer"
              >
                <div className="w-16 h-16 bg-blue-50 text-blue-600 rounded-full flex items-center justify-center">
                  <Building className="w-8 h-8" />
                </div>
                <span className="text-lg font-bold">Commercial</span>
              </button>
              <button
                type="button"
                onClick={() => setCategory('Land')}
                className="flex flex-col items-center gap-4 p-8 bg-white border border-gray-200 rounded-2xl hover:border-black hover:shadow-xl transition-all w-56 cursor-pointer"
              >
                <div className="w-16 h-16 bg-amber-50 text-amber-700 rounded-full flex items-center justify-center">
                  <Trees className="w-8 h-8" />
                </div>
                <span className="text-lg font-bold">Land / Acreage</span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => setShowImporter(true)}
              className="px-6 py-3 rounded-xl bg-[#111111] text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#111111] text-xs font-extrabold inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Search className="w-4 h-4" />
              Or Scan MLS # / Paste URL / Paste MLS Sheet →
            </button>
          </div>
        ) : currentStage === 0 ? (
          /* STAGE 1: PROPERTY DETAILS */
          <div className="max-w-4xl mx-auto space-y-8 pb-16">
            {/* Core Identity */}
            <section className="bg-white p-6 sm:p-8 rounded-2xl border border-gray-200 shadow-xs space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-4">
                <h3 className="text-lg font-bold flex items-center gap-2">
                  <Building className="w-5 h-5 text-gray-400" /> Core Identity
                </h3>
                <div className="flex gap-1.5">
                  {(['Residential', 'Commercial', 'Land'] as const).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(cat)}
                      className={`px-3 py-1 rounded-lg text-xs font-bold border cursor-pointer ${
                        category === cat
                          ? 'bg-[#111111] text-[#D4AF37] border-[#111111]'
                          : 'bg-gray-50 text-gray-600 border-gray-200'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold uppercase text-gray-500 mb-1.5">
                    Listing Title
                  </label>
                  <input
                    type="text"
                    className="w-full p-3 rounded-lg border border-gray-300 text-sm font-semibold"
                    placeholder="e.g. 6100 Bahama Shores Dr S — Waterfront Custom Estate"
                    value={formData.title || ''}
                    onChange={(e) => updateField('title', e.target.value)}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-gray-500 mb-1.5">
                    MLS # (Optional)
                  </label>
                  <input
                    type="text"
                    className="w-full p-3 rounded-lg border border-gray-300 text-sm font-mono"
                    placeholder="e.g. V4951050"
                    value={formData.mlsId || ''}
                    onChange={(e) => updateField('mlsId', e.target.value)}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-gray-500 mb-1.5">
                    County
                  </label>
                  <input
                    type="text"
                    className="w-full p-3 rounded-lg border border-gray-300 text-sm"
                    placeholder="e.g. Hillsborough County, Pinellas County"
                    value={formData.county || ''}
                    onChange={(e) => updateField('county', e.target.value)}
                  />
                </div>

                <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                  <div>
                    <label className="block text-xs font-bold uppercase text-gray-500 mb-1.5">
                      Folder / Category
                    </label>
                    <select
                      className="w-full p-3 rounded-lg border border-gray-300 bg-white text-sm"
                      value={formData.folder || ''}
                      onChange={(e) => updateField('folder', e.target.value)}
                    >
                      <option value="">No Folder (Unassigned)</option>
                      {folders.map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="New folder name..."
                      className="flex-1 p-3 rounded-lg border border-gray-300 text-sm"
                      value={newFolderName}
                      onChange={(e) => setNewFolderName(e.target.value)}
                    />
                    <button
                      type="button"
                      onClick={createFolder}
                      className="bg-black text-white px-4 py-3 rounded-lg font-bold text-xs whitespace-nowrap cursor-pointer"
                    >
                      Add
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-gray-500 mb-1.5">
                    Property Type
                  </label>
                  <select
                    className="w-full p-3 rounded-lg border border-gray-300 bg-white text-sm"
                    value={formData.propertyType || ''}
                    onChange={(e) => updateField('propertyType', e.target.value)}
                  >
                    <option value="">Select...</option>
                    {category === 'Commercial' ? (
                      <>
                        <option>Office</option>
                        <option>Retail</option>
                        <option>Industrial</option>
                        <option>Warehouse</option>
                        <option>Flex/R&amp;D</option>
                        <option>Mixed-Use</option>
                        <option>Multifamily</option>
                        <option>Medical</option>
                        <option>Land</option>
                      </>
                    ) : category === 'Land' ? (
                      <>
                        <option>Residential Lot / Acreage</option>
                        <option>Commercial Land</option>
                        <option>Agricultural / Greenbelt</option>
                        <option>Development Assemblage</option>
                      </>
                    ) : (
                      <>
                        <option>Single Family</option>
                        <option>Condo</option>
                        <option>Townhouse</option>
                        <option>Villa</option>
                        <option>Multi-Family (2-4 units)</option>
                        <option>New Construction</option>
                      </>
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-gray-500 mb-1.5">
                    Transaction Type
                  </label>
                  <select
                    className="w-full p-3 rounded-lg border border-gray-300 bg-white text-sm"
                    value={formData.transactionType || ''}
                    onChange={(e) => updateField('transactionType', e.target.value)}
                  >
                    <option value="">Select...</option>
                    {category === 'Commercial' ? (
                      <>
                        <option>For Sale</option>
                        <option>For Lease</option>
                        <option>For Sale or Lease</option>
                      </>
                    ) : (
                      <>
                        <option>For Sale</option>
                        <option>For Rent</option>
                      </>
                    )}
                  </select>
                </div>
              </div>
            </section>

            {/* Address */}
            <section className="bg-white p-6 sm:p-8 rounded-2xl border border-gray-200 shadow-xs space-y-5">
              <h3 className="text-lg font-bold flex items-center gap-2 border-b pb-4">
                <MapPin className="w-5 h-5 text-gray-400" /> Property Address
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="sm:col-span-2 flex gap-4">
                  <div className="flex-1">
                    <label className="block text-xs font-bold uppercase text-gray-500 mb-1.5">
                      Street Address
                    </label>
                    <input
                      type="text"
                      className="w-full p-3 rounded-lg border border-gray-300 text-sm"
                      value={formData.streetAddress || ''}
                      onChange={(e) => updateField('streetAddress', e.target.value)}
                    />
                  </div>
                  {category === 'Commercial' && (
                    <div className="w-1/3">
                      <label className="block text-xs font-bold uppercase text-gray-500 mb-1.5">
                        Suite / Unit
                      </label>
                      <input
                        type="text"
                        className="w-full p-3 rounded-lg border border-gray-300 text-sm"
                        value={formData.suiteUnit || ''}
                        onChange={(e) => updateField('suiteUnit', e.target.value)}
                      />
                    </div>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-gray-500 mb-1.5">
                    City
                  </label>
                  <input
                    type="text"
                    className="w-full p-3 rounded-lg border border-gray-300 text-sm"
                    value={formData.city || ''}
                    onChange={(e) => updateField('city', e.target.value)}
                  />
                </div>
                <div className="flex gap-3">
                  <div className="w-1/3">
                    <label className="block text-xs font-bold uppercase text-gray-500 mb-1.5">
                      State
                    </label>
                    <input
                      type="text"
                      className="w-full p-3 rounded-lg border border-gray-300 text-sm"
                      value={formData.state || 'FL'}
                      onChange={(e) => updateField('state', e.target.value)}
                    />
                  </div>
                  <div className="w-2/3">
                    <label className="block text-xs font-bold uppercase text-gray-500 mb-1.5">
                      Zip
                    </label>
                    <input
                      type="text"
                      className="w-full p-3 rounded-lg border border-gray-300 text-sm"
                      value={formData.zip || ''}
                      onChange={(e) => updateField('zip', e.target.value)}
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* Details */}
            <section className="bg-white p-6 sm:p-8 rounded-2xl border border-gray-200 shadow-xs space-y-5">
              <h3 className="text-lg font-bold flex items-center gap-2 border-b pb-4">
                <Search className="w-5 h-5 text-gray-400" /> Property Details
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                {category === 'Commercial' ? (
                  <>
                    <div>
                      <label className="block text-xs font-bold uppercase text-gray-500 mb-1.5">
                        Building Size (sq ft)
                      </label>
                      <input
                        type="text"
                        className="w-full p-3 rounded-lg border border-gray-300 text-sm"
                        value={formData.buildingSizeSqFt || ''}
                        onChange={(e) => updateField('buildingSizeSqFt', e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase text-gray-500 mb-1.5">
                        Available Space (sq ft)
                      </label>
                      <input
                        type="text"
                        className="w-full p-3 rounded-lg border border-gray-300 text-sm"
                        value={formData.availableSpaceSqFt || ''}
                        onChange={(e) => updateField('availableSpaceSqFt', e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase text-gray-500 mb-1.5">
                        Lot Size (acres)
                      </label>
                      <input
                        type="text"
                        className="w-full p-3 rounded-lg border border-gray-300 text-sm"
                        value={formData.lotSize || ''}
                        onChange={(e) => updateField('lotSize', e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase text-gray-500 mb-1.5">
                        Zoning
                      </label>
                      <input
                        type="text"
                        className="w-full p-3 rounded-lg border border-gray-300 text-sm"
                        value={formData.zoning || ''}
                        onChange={(e) => updateField('zoning', e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase text-gray-500 mb-1.5">
                        Parking Ratio (/1000)
                      </label>
                      <input
                        type="text"
                        className="w-full p-3 rounded-lg border border-gray-300 text-sm"
                        value={formData.parkingRatio || ''}
                        onChange={(e) => updateField('parkingRatio', e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase text-gray-500 mb-1.5">
                        Clear Height (ft)
                      </label>
                      <input
                        type="text"
                        className="w-full p-3 rounded-lg border border-gray-300 text-sm"
                        value={formData.clearHeightFt || ''}
                        onChange={(e) => updateField('clearHeightFt', e.target.value)}
                      />
                    </div>
                  </>
                ) : category === 'Land' ? (
                  <>
                    <div>
                      <label className="block text-xs font-bold uppercase text-gray-500 mb-1.5">
                        Lot Size / Acreage
                      </label>
                      <input
                        type="text"
                        className="w-full p-3 rounded-lg border border-gray-300 text-sm"
                        value={formData.lotSize || ''}
                        onChange={(e) => updateField('lotSize', e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase text-gray-500 mb-1.5">
                        Zoning
                      </label>
                      <input
                        type="text"
                        className="w-full p-3 rounded-lg border border-gray-300 text-sm"
                        value={formData.zoning || ''}
                        onChange={(e) => updateField('zoning', e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase text-gray-500 mb-1.5">
                        Parcel ID / Folio
                      </label>
                      <input
                        type="text"
                        className="w-full p-3 rounded-lg border border-gray-300 text-sm"
                        value={formData.parcelId || ''}
                        onChange={(e) => updateField('parcelId', e.target.value)}
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <div>
                      <label className="block text-xs font-bold uppercase text-gray-500 mb-1.5">
                        Bedrooms
                      </label>
                      <input
                        type="text"
                        className="w-full p-3 rounded-lg border border-gray-300 text-sm"
                        value={formData.bedrooms || ''}
                        onChange={(e) => updateField('bedrooms', e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase text-gray-500 mb-1.5">
                        Bathrooms
                      </label>
                      <input
                        type="text"
                        className="w-full p-3 rounded-lg border border-gray-300 text-sm"
                        value={formData.bathrooms || ''}
                        onChange={(e) => updateField('bathrooms', e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase text-gray-500 mb-1.5">
                        Square Footage
                      </label>
                      <input
                        type="text"
                        className="w-full p-3 rounded-lg border border-gray-300 text-sm"
                        value={formData.sqFt || ''}
                        onChange={(e) => updateField('sqFt', e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase text-gray-500 mb-1.5">
                        Lot Size
                      </label>
                      <input
                        type="text"
                        className="w-full p-3 rounded-lg border border-gray-300 text-sm"
                        value={formData.lotSize || ''}
                        onChange={(e) => updateField('lotSize', e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase text-gray-500 mb-1.5">
                        Year Built
                      </label>
                      <input
                        type="text"
                        className="w-full p-3 rounded-lg border border-gray-300 text-sm"
                        value={formData.yearBuilt || ''}
                        onChange={(e) => updateField('yearBuilt', e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase text-gray-500 mb-1.5">
                        HOA Fee / Month
                      </label>
                      <input
                        type="text"
                        className="w-full p-3 rounded-lg border border-gray-300 text-sm"
                        value={formData.hoaFee || ''}
                        onChange={(e) => updateField('hoaFee', e.target.value)}
                      />
                    </div>
                  </>
                )}
              </div>
            </section>

            {/* Pricing */}
            <section className="bg-white p-6 sm:p-8 rounded-2xl border border-gray-200 shadow-xs space-y-5">
              <h3 className="text-lg font-bold border-b pb-4">Pricing</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label className="block text-xs font-bold uppercase text-gray-500 mb-1.5">
                    Asking Price / Rent
                  </label>
                  <input
                    type="text"
                    className="w-full p-3 rounded-lg border border-gray-300 font-semibold text-emerald-700 text-sm"
                    placeholder="$0.00"
                    value={formData.askingPrice || formData.askingRent || ''}
                    onChange={(e) => updateField('askingPrice', e.target.value)}
                  />
                </div>
                {category === 'Commercial' && (
                  <>
                    <div>
                      <label className="block text-xs font-bold uppercase text-gray-500 mb-1.5">
                        Cap Rate (%)
                      </label>
                      <input
                        type="text"
                        className="w-full p-3 rounded-lg border border-gray-300 text-sm"
                        value={formData.capRate || ''}
                        onChange={(e) => updateField('capRate', e.target.value)}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase text-gray-500 mb-1.5">
                        Lease Type
                      </label>
                      <select
                        className="w-full p-3 rounded-lg border border-gray-300 bg-white text-sm"
                        value={formData.leaseType || ''}
                        onChange={(e) => updateField('leaseType', e.target.value)}
                      >
                        <option value="">Select...</option>
                        <option>NNN</option>
                        <option>Modified Gross</option>
                        <option>Full Service</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold uppercase text-gray-500 mb-1.5">
                        Net Operating Income (NOI)
                      </label>
                      <input
                        type="text"
                        className="w-full p-3 rounded-lg border border-gray-300 text-sm"
                        value={formData.noi || ''}
                        onChange={(e) => updateField('noi', e.target.value)}
                      />
                    </div>
                  </>
                )}
              </div>
            </section>

            {/* Compliance-First Copy Polisher */}
            <section className="bg-white p-6 sm:p-8 rounded-2xl border border-gray-200 shadow-xs space-y-5">
              <div className="flex flex-wrap justify-between items-center gap-3 border-b pb-4">
                <div>
                  <h3 className="text-lg font-bold flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-[#9A7D3A]" />
                    Descriptions &amp; Verified Highlights
                  </h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Fact-Only AI Polisher — rewrites ONLY facts you provide, never invents details.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handlePolishFacts}
                  disabled={isGenerating}
                  className="bg-[#111111] hover:bg-[#D4AF37] hover:text-[#111111] disabled:opacity-50 text-[#D4AF37] px-4 py-2.5 rounded-xl font-extrabold flex items-center gap-2 transition-colors text-xs cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  {isGenerating ? 'Polishing Verified Facts...' : 'Polish My Facts With AI'}
                </button>
              </div>

              {aiError && (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                  {aiError}
                </div>
              )}

              {aiProviderNotice && (
                <div className="p-3 rounded-xl bg-[#fdf8eb] border border-[#D4AF37]/50 text-xs text-[#7A6128] flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-[#9A7D3A]" />
                  <span>{aiProviderNotice}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[0, 1, 2, 3, 4, 5].map((i) => (
                  <div key={i}>
                    <label className="block text-[11px] font-bold text-gray-500 mb-1 uppercase tracking-wider">
                      Verified Highlight {i + 1}
                    </label>
                    <input
                      type="text"
                      className="w-full p-2.5 rounded-lg border border-gray-300 text-sm"
                      placeholder={i === 0 ? 'e.g. 2024 impact windows & metal roof' : ''}
                      value={formData.highlights?.[i] || ''}
                      onChange={(e) => updateHighlight(i, e.target.value)}
                    />
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-gray-500 mb-1.5">
                  Raw Factual Notes / MLS Remarks to Polish (Optional)
                </label>
                <textarea
                  rows={3}
                  className="w-full p-3 rounded-lg border border-gray-300 text-sm"
                  placeholder="Jot down true seller facts or paste MLS bullet points here, then click Polish My Facts With AI..."
                  value={factNotes}
                  onChange={(e) => setFactNotes(e.target.value)}
                />
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold uppercase text-gray-500 mb-1.5">
                    Property Description
                  </label>
                  <textarea
                    rows={4}
                    className="w-full p-3.5 rounded-lg border border-gray-300 text-sm leading-relaxed"
                    value={formData.propertyDescription || ''}
                    onChange={(e) => updateField('propertyDescription', e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-gray-500 mb-1.5">
                    Location Description
                  </label>
                  <textarea
                    rows={3}
                    className="w-full p-3.5 rounded-lg border border-gray-300 text-sm leading-relaxed"
                    value={formData.locationDescription || ''}
                    onChange={(e) => updateField('locationDescription', e.target.value)}
                  />
                </div>
                {category === 'Commercial' && (
                  <div>
                    <label className="block text-xs font-bold uppercase text-gray-500 mb-1.5">
                      Investment Summary
                    </label>
                    <textarea
                      rows={3}
                      className="w-full p-3.5 rounded-lg border border-gray-300 text-sm leading-relaxed"
                      value={formData.investmentSummary || ''}
                      onChange={(e) => updateField('investmentSummary', e.target.value)}
                    />
                  </div>
                )}
              </div>
            </section>
          </div>
        ) : currentStage === 1 ? (
          /* STAGE 2: PHOTOS & DOCS */
          <div className="max-w-4xl mx-auto space-y-8 pb-16">
            <section className="bg-white p-6 sm:p-8 rounded-2xl border border-gray-200 shadow-xs space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xl font-bold">
                    Property Photos ({photos.length})
                  </h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Photo #1 is the Hero Cover shown on search cards and the top of the property page.
                  </p>
                </div>
                {uploadingPhotoMsg && (
                  <span className="px-3 py-1.5 rounded-full bg-[#fdf8eb] text-[#9A7D3A] text-xs font-bold">
                    {uploadingPhotoMsg}
                  </span>
                )}
              </div>

              {mediaError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
                  {mediaError}
                </div>
              )}

              {/* VISIBLE UPLOADED PHOTO GALLERY */}
              {photos.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                  {photos.map((photo, idx) => (
                    <div
                      key={`${photo.id}-${idx}`}
                      className={`rounded-xl overflow-hidden border bg-gray-50 flex flex-col ${
                        idx === 0 ? 'border-[#D4AF37] ring-2 ring-[#D4AF37]/30' : 'border-gray-200'
                      }`}
                    >
                      <div className="relative aspect-[4/3] bg-gray-200">
                        <img
                          src={photo.url}
                          alt={photo.caption || `Listing photo ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                        {idx === 0 && (
                          <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-[#111111] text-[#D4AF37] text-[10px] font-extrabold uppercase tracking-wider inline-flex items-center gap-1">
                            <Star className="w-3 h-3 fill-current" /> #1 Hero
                          </span>
                        )}
                        <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/65 text-white text-[10px] font-bold">
                          {idx + 1}/{photos.length}
                        </span>
                      </div>
                      <div className="p-2 flex items-center justify-between gap-1 bg-white">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => movePhoto(idx, -1)}
                            title="Move left"
                            className="p-1 rounded border border-gray-200 text-gray-600 hover:bg-gray-100 disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowLeft className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === photos.length - 1}
                            onClick={() => movePhoto(idx, 1)}
                            title="Move right"
                            className="p-1 rounded border border-gray-200 text-gray-600 hover:bg-gray-100 disabled:opacity-30 cursor-pointer"
                          >
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        </div>
                        {idx !== 0 && (
                          <button
                            type="button"
                            onClick={() => setHeroPhoto(idx)}
                            className="px-2 py-1 rounded bg-[#fdf8eb] text-[#9A7D3A] hover:bg-[#D4AF37] hover:text-[#111111] text-[10px] font-bold cursor-pointer"
                          >
                            Set Hero
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => removePhoto(idx)}
                          title="Remove photo"
                          className="p-1 rounded text-gray-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Working Multi-File Upload Zone */}
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  if (e.target.files?.length) {
                    void handlePhotoFiles(e.target.files);
                  }
                  e.target.value = '';
                }}
              />
              <div
                role="button"
                tabIndex={0}
                onClick={() => photoInputRef.current?.click()}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') photoInputRef.current?.click();
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingPhoto(true);
                }}
                onDragLeave={() => setIsDraggingPhoto(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDraggingPhoto(false);
                  if (e.dataTransfer.files?.length) {
                    void handlePhotoFiles(e.dataTransfer.files);
                  }
                }}
                className={`border-2 border-dashed rounded-xl p-10 transition-colors cursor-pointer flex flex-col items-center justify-center text-center ${
                  isDraggingPhoto
                    ? 'border-[#D4AF37] bg-[#fdf8eb]'
                    : 'border-gray-300 bg-gray-50 hover:bg-gray-100'
                }`}
              >
                <Upload className="w-9 h-9 text-[#9A7D3A] mb-3" />
                <p className="font-bold text-gray-800 text-sm">
                  Click to select photos or drag &amp; drop multiple images here
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  JPG, PNG, WEBP — automatically compressed &amp; saved securely for Vercel
                </p>
              </div>

              {/* Add Photo by URL */}
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="url"
                  value={manualPhotoUrl}
                  onChange={(e) => setManualPhotoUrl(e.target.value)}
                  placeholder="Or paste an external photographer photo URL (https://...)"
                  className="flex-1 px-3.5 py-2.5 rounded-xl border border-gray-300 text-xs"
                />
                <button
                  type="button"
                  onClick={handleAddPhotoUrl}
                  className="px-4 py-2.5 rounded-xl bg-gray-100 hover:bg-[#111111] hover:text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Photo URL
                </button>
              </div>

              {/* Video & Virtual Tour */}
              <div className="space-y-4 border-t pt-6">
                <h4 className="font-bold text-base">Video &amp; Virtual Tour Links</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold uppercase text-gray-500 mb-1.5">
                      Walkthrough Video URL (YouTube/Vimeo)
                    </label>
                    <input
                      type="text"
                      className="w-full p-3 rounded-lg border border-gray-300 text-sm"
                      value={formData.walkthroughVideoUrl || ''}
                      onChange={(e) => updateField('walkthroughVideoUrl', e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase text-gray-500 mb-1.5">
                      Matterport / Virtual Tour URL
                    </label>
                    <input
                      type="text"
                      className="w-full p-3 rounded-lg border border-gray-300 text-sm"
                      value={formData.virtualTourUrl || ''}
                      onChange={(e) => updateField('virtualTourUrl', e.target.value)}
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* Attachments & Documents */}
            <section className="bg-white p-6 sm:p-8 rounded-2xl border border-gray-200 shadow-xs space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-xl font-bold">
                    Attachments &amp; Documents ({formData.attachments?.length || 0})
                  </h3>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Upload PDFs or images (OMs, Floor Plans, Disclosures). Click any button below to upload.
                  </p>
                </div>
                {uploadingDocMsg && (
                  <span className="px-3 py-1 rounded-full bg-[#fdf8eb] text-[#9A7D3A] text-xs font-bold">
                    {uploadingDocMsg}
                  </span>
                )}
              </div>

              <input
                ref={docInputRef}
                type="file"
                accept=".pdf,application/pdf,image/*"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) void handleDocUpload(file);
                }}
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {DOC_TYPES[category].map((label) => (
                  <button
                    key={label}
                    type="button"
                    onClick={() => {
                      setPendingDocLabel(label);
                      docInputRef.current?.click();
                    }}
                    className="p-4 border border-gray-200 rounded-xl text-left hover:border-[#D4AF37] hover:bg-[#fdf8eb]/50 font-semibold text-sm flex items-center gap-3 cursor-pointer"
                  >
                    <Upload className="w-4 h-4 text-[#9A7D3A] shrink-0" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>

              {Array.isArray(formData.attachments) && formData.attachments.length > 0 && (
                <div className="space-y-2 pt-2 border-t">
                  {formData.attachments.map((att, idx) => (
                    <div
                      key={`${att.id}-${idx}`}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl bg-gray-50 border border-gray-200 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <FileText className="w-4 h-4 text-[#9A7D3A] shrink-0" />
                        <span className="font-bold text-gray-900 truncate">{att.label}</span>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <a
                          href={att.url}
                          target="_blank"
                          rel="noreferrer"
                          className="font-bold text-blue-600 hover:underline inline-flex items-center gap-1"
                        >
                          Open <ExternalLink className="w-3 h-3" />
                        </a>
                        <button
                          type="button"
                          onClick={() =>
                            updateField(
                              'attachments',
                              (formData.attachments || []).filter((_, i) => i !== idx)
                            )
                          }
                          className="text-gray-400 hover:text-red-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        ) : currentStage === 2 ? (
          /* STAGE 3: VISIBILITY & AGENT */
          <div className="max-w-4xl mx-auto space-y-8 pb-16">
            <section className="bg-white p-6 sm:p-8 rounded-2xl border border-gray-200 shadow-xs space-y-6">
              <h3 className="text-lg font-bold border-b pb-4">Listing Visibility &amp; Status</h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <button
                  type="button"
                  onClick={() => updateField('status', 'Draft')}
                  className={`p-4 rounded-xl border-2 font-bold text-sm cursor-pointer ${
                    formData.status === 'Draft'
                      ? 'border-gray-900 bg-gray-50'
                      : 'border-gray-200 text-gray-500'
                  }`}
                >
                  Draft (Private)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    updateField('status', 'Active');
                    updateField('featured', false);
                  }}
                  className={`p-4 rounded-xl border-2 font-bold text-sm cursor-pointer ${
                    formData.status === 'Active' && !formData.featured
                      ? 'border-blue-600 bg-blue-50 text-blue-800'
                      : 'border-gray-200 text-gray-500'
                  }`}
                >
                  Active
                </button>
                <button
                  type="button"
                  onClick={() => {
                    updateField('status', 'Active');
                    updateField('featured', true);
                  }}
                  className={`p-4 rounded-xl border-2 font-bold text-sm flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                    formData.featured && formData.status === 'Active'
                      ? 'border-[#D4AF37] bg-[#fdf8eb] text-[#9A7D3A]'
                      : 'border-gray-200 text-gray-500'
                  }`}
                >
                  <span className="inline-flex items-center gap-1">
                    <Sparkles className="w-4 h-4" /> Featured Active
                  </span>
                  <span className="text-[10px] font-normal uppercase">Spotlight on Site</span>
                </button>
              </div>

              <div className="flex flex-wrap gap-2 items-center text-xs">
                <span className="font-bold text-gray-500 uppercase">Or mark status:</span>
                {(['Under Contract', 'Sold', 'Leased', 'Rented'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => updateField('status', st)}
                    className={`px-3 py-1.5 rounded-lg font-bold border cursor-pointer ${
                      formData.status === st
                        ? 'bg-[#111111] text-[#D4AF37] border-[#111111]'
                        : 'bg-gray-50 text-gray-600 border-gray-200'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>

              <div className="bg-gray-50 p-5 rounded-xl border border-gray-200 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-xs font-bold uppercase text-gray-600">
                    Public URL Slug
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      updateField(
                        'slug',
                        slugifyListing(formData.streetAddress || formData.title || '')
                      )
                    }
                    className="text-[11px] font-bold text-[#9A7D3A] hover:underline cursor-pointer"
                  >
                    Auto-Generate from Address/Title
                  </button>
                </div>
                <div className="flex items-center">
                  <span className="bg-gray-200 text-gray-600 px-3 py-2.5 rounded-l-lg border border-gray-300 border-r-0 font-mono text-xs hidden sm:inline">
                    davisgarnettsells.com/listings/
                  </span>
                  <input
                    type="text"
                    className="flex-1 p-2.5 rounded-lg sm:rounded-l-none border border-gray-300 font-mono text-xs bg-white"
                    placeholder="e.g. 123-main-st-tampa"
                    value={formData.slug || ''}
                    onChange={(e) => updateField('slug', e.target.value)}
                  />
                </div>
              </div>
            </section>

            <section className="bg-white p-6 sm:p-8 rounded-2xl border border-gray-200 shadow-xs space-y-5">
              <h3 className="text-lg font-bold border-b pb-4">Advisor Assignment</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label className="block text-xs font-bold uppercase text-gray-500 mb-1.5">
                    Primary Advisor
                  </label>
                  <select
                    className="w-full p-3 rounded-lg border border-gray-300 bg-white text-sm"
                    value={formData.primaryContact || 'Mark'}
                    onChange={(e) => updateField('primaryContact', e.target.value)}
                  >
                    <option value="Mark">Mark Davis</option>
                    <option value="Rachael">Rachael Garnett</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-gray-500 mb-1.5">
                    Co-Broker (Optional)
                  </label>
                  <input
                    type="text"
                    className="w-full p-3 rounded-lg border border-gray-300 text-sm"
                    value={formData.coBrokerName || ''}
                    onChange={(e) => updateField('coBrokerName', e.target.value)}
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-6">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.showEmail ?? true}
                    onChange={(e) => updateField('showEmail', e.target.checked)}
                    className="w-4 h-4"
                  />
                  <span className="text-sm font-semibold text-gray-700">Display Email on Listing</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.showPhone ?? true}
                    onChange={(e) => updateField('showPhone', e.target.checked)}
                    className="w-4 h-4"
                  />
                  <span className="text-sm font-semibold text-gray-700">Display Phone on Listing</span>
                </label>
              </div>
            </section>
          </div>
        ) : (
          /* STAGE 4: REVIEW & PUBLISH */
          <div className="max-w-4xl mx-auto space-y-6 pb-16">
            <section className="bg-white p-6 sm:p-8 rounded-2xl border border-gray-200 shadow-xs space-y-6">
              <div className="flex flex-wrap justify-between items-start gap-4 border-b pb-5">
                <div>
                  <span className="bg-gray-100 text-gray-700 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider mb-2 inline-block">
                    {formData.status} {formData.featured ? '• Featured' : ''}{' '}
                    {formData.mlsId ? `• MLS# ${formData.mlsId}` : ''}
                  </span>
                  <h2 className="text-2xl sm:text-3xl font-bold">
                    {formData.title || formData.streetAddress || 'Untitled Listing'}
                  </h2>
                  <p className="text-gray-500 mt-1 flex items-center gap-1 text-sm">
                    <MapPin className="w-4 h-4" />{' '}
                    {[formData.streetAddress, formData.city, formData.state, formData.zip]
                      .filter(Boolean)
                      .join(', ') || 'No address yet'}
                  </p>
                </div>
                <div className="text-left sm:text-right">
                  <div className="text-2xl sm:text-3xl font-bold text-emerald-700">
                    {formData.askingPrice || formData.askingRent || 'Price TBD'}
                  </div>
                  <div className="text-gray-500 text-xs mt-1">
                    {formData.propertyType || category} • {formData.transactionType || 'For Sale'}
                  </div>
                </div>
              </div>

              {/* Photo Strip Preview */}
              {photos.length > 0 ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase text-gray-500">
                      Photos Ready ({photos.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => setCurrentStage(1)}
                      className="text-xs font-bold text-[#9A7D3A] hover:underline cursor-pointer"
                    >
                      Edit Photos →
                    </button>
                  </div>
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {photos.map((p, idx) => (
                      <div
                        key={p.id}
                        className="relative w-28 h-20 rounded-lg overflow-hidden border border-gray-200 shrink-0"
                      >
                        <img src={p.url} alt="" className="w-full h-full object-cover" />
                        {idx === 0 && (
                          <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-black/80 text-[#D4AF37] text-[9px] font-bold uppercase">
                            Hero
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs font-semibold text-amber-900">
                    No photos added yet — you can add photos now or save as a draft and add them later.
                  </span>
                  <button
                    type="button"
                    onClick={() => setCurrentStage(1)}
                    className="px-3 py-1.5 rounded-lg bg-[#111111] text-[#D4AF37] text-xs font-bold cursor-pointer"
                  >
                    ← Go Back to Add Photos
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div>
                  <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">
                    Description
                  </h4>
                  <p className="text-sm text-gray-700 leading-relaxed bg-gray-50 p-4 rounded-xl">
                    {formData.propertyDescription || 'No description provided.'}
                  </p>
                </div>
                <div>
                  <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">
                    Verified Highlights
                  </h4>
                  <ul className="text-sm text-gray-700 space-y-1.5">
                    {(formData.highlights || []).filter(Boolean).length === 0 ? (
                      <li className="text-gray-400 text-xs">No highlights added.</li>
                    ) : (
                      (formData.highlights || []).filter(Boolean).map((h, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <Check className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" /> {h}
                        </li>
                      ))
                    )}
                  </ul>
                </div>
              </div>

              <div className="bg-blue-50 border border-blue-100 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <Globe className="w-5 h-5 text-blue-600" />
                  <div>
                    <span className="block text-[10px] font-bold text-blue-800 uppercase tracking-wider">
                      Public Listing URL
                    </span>
                    <span className="text-xs sm:text-sm text-blue-900 font-mono">
                      davisgarnettsells.com/listings/{effectiveSlug}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(
                        `https://www.davisgarnettsells.com/listings/${effectiveSlug}`
                      );
                      setCopiedSlug(true);
                      setTimeout(() => setCopiedSlug(false), 2000);
                    } catch {
                      // ignore
                    }
                  }}
                  className="text-xs font-bold text-blue-700 bg-white px-4 py-2 rounded-lg border border-blue-200 hover:bg-blue-100 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  {copiedSlug ? 'Copied!' : 'Copy Link'}
                </button>
              </div>
            </section>

            {saveError && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs font-semibold text-red-700">
                {saveError}
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                type="button"
                disabled={isSaving}
                onClick={() => saveListing('Draft')}
                className="flex-1 p-4 rounded-xl border border-gray-300 bg-white font-bold hover:bg-gray-50 transition-colors cursor-pointer"
              >
                Save as Draft
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={() =>
                  saveListing(
                    formData.status === 'Draft' ? 'Active' : (formData.status as Listing['status'])
                  )
                }
                className="flex-[2] p-4 rounded-xl bg-[#111111] text-[#D4AF37] font-extrabold text-base hover:bg-[#D4AF37] hover:text-[#111111] transition-colors flex justify-center items-center gap-2 shadow-lg cursor-pointer"
              >
                <Sparkles className="w-5 h-5" />
                {isSaving
                  ? 'Saving Listing...'
                  : mode === 'edit'
                  ? 'Save Changes & Publish'
                  : 'Publish to Website & Inventory'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Footer Navigation */}
      {category && !savedResult && (
        <footer className="bg-white border-t border-gray-200 px-6 py-4 shrink-0 z-10">
          <div className="max-w-4xl mx-auto flex justify-between items-center">
            <button
              type="button"
              onClick={() => {
                if (currentStage === 0) {
                  if (mode === 'add') setCategory(null);
                  else router.push('/clickme/listings');
                } else {
                  setCurrentStage((c) => c - 1);
                }
              }}
              className="px-5 py-2.5 font-semibold text-sm text-gray-600 hover:text-black flex items-center gap-1.5 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" /> Back
            </button>

            {currentStage < STAGES.length - 1 && (
              <button
                type="button"
                onClick={() => setCurrentStage((c) => c + 1)}
                className="px-7 py-2.5 bg-black text-white rounded-xl font-bold text-sm flex items-center gap-1.5 hover:bg-gray-800 shadow-md cursor-pointer"
              >
                Continue <ChevronRight className="w-4 h-4" />
              </button>
            )}
          </div>
        </footer>
      )}
    </div>
  );
}


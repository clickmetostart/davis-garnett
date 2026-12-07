"use client";

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { UploadCloud, Copy, Trash2, Image as ImageIcon, FileText, Check, Folder, FolderPlus, ChevronLeft, ChevronRight, ArrowLeft, Download, FolderInput, X, Sparkles, Search, PenSquare, Cloud, ExternalLink, Share2, Eye } from 'lucide-react';

interface Asset {
  id: string;
  name: string;
  url: string | null;
  size: number;
  createdAt: string;
  type: string;
  isDirectory: boolean;
}

export default function AssetsLibrary() {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [currentPath, setCurrentPath] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [movingAsset, setMovingAsset] = useState<string | null>(null);
  const [moveDestination, setMoveDestination] = useState<string>('');
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'folders' | 'images' | 'docs'>('all');
  const [lightboxAsset, setLightboxAsset] = useState<Asset | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Google Drive Cloud Folders State
  const [assetSource, setAssetSource] = useState<'brand' | 'drive'>('brand');
  const [driveAccount, setDriveAccount] = useState<'mark' | 'rachael'>('mark');
  const [driveItems, setDriveItems] = useState<any[]>([]);
  const [driveLoading, setDriveLoading] = useState(false);
  const [driveNeedsReconnect, setDriveNeedsReconnect] = useState(false);
  const [driveError, setDriveError] = useState('');
  const [driveBreadcrumbs, setDriveBreadcrumbs] = useState<Array<{ id: string; name: string }>>([]);
  const [driveRootFolder, setDriveRootFolder] = useState<{ id: string; name: string; webViewLink?: string } | null>(null);
  const [driveUploading, setDriveUploading] = useState(false);
  const [driveShareMsg, setDriveShareMsg] = useState('');
  const driveFileInputRef = useRef<HTMLInputElement>(null);

  const loadDriveFolder = async (folderId?: string, accountOverride?: 'mark' | 'rachael') => {
    const acc = accountOverride || driveAccount;
    setDriveLoading(true);
    setDriveError('');
    setDriveNeedsReconnect(false);
    try {
      const qs = new URLSearchParams({ account: acc });
      if (folderId) qs.set('folderId', folderId);
      const res = await fetch(`/api/google/drive?${qs.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        setDriveNeedsReconnect(Boolean(data.needsReconnect));
        setDriveError(data.error || 'Unable to load Google Drive.');
        setDriveItems([]);
      } else {
        setDriveRootFolder(data.rootFolder || null);
        if (!folderId && data.rootFolder) {
          setDriveBreadcrumbs([{ id: data.rootFolder.id, name: data.rootFolder.name }]);
        }
        setDriveItems(Array.isArray(data.items) ? data.items : []);
      }
    } catch {
      setDriveError('Network error loading Google Drive.');
    } finally {
      setDriveLoading(false);
    }
  };

  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.search.includes('source=drive')) {
      setAssetSource('drive');
    }
    fetch('/api/auth/google/status')
      .then((r) => r.json())
      .then((d) => {
        if (d.activeAdvisorKey === 'mark' || d.activeAdvisorKey === 'rachael') {
          setDriveAccount(d.activeAdvisorKey);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (assetSource === 'drive') {
      void loadDriveFolder(undefined, driveAccount);
    }
  }, [assetSource, driveAccount]);

  const fetchAssets = async () => {
    setIsLoading(true);
    try {
      const pathParam = currentPath.join('/');
      const res = await fetch(`/api/assets?path=${encodeURIComponent(pathParam)}`);
      const data = await res.json();
      setAssets(Array.isArray(data) ? data : []);
    } catch (e) {
      console.error("Failed to fetch assets", e);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAssets();
  }, [currentPath]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files || e.target.files.length === 0) return;
    
    setIsUploading(true);
    const file = e.target.files[0];
    const formData = new FormData();
    formData.append('file', file);
    formData.append('path', currentPath.join('/'));

    try {
      const res = await fetch('/api/assets', {
        method: 'POST',
        body: formData
      });
      if (res.ok) {
        await fetchAssets();
      } else {
        alert("Upload failed.");
      }
    } catch (err) {
      console.error(err);
      alert("Error uploading file.");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleCreateFolder = async () => {
    const folderName = prompt('Enter new folder name:');
    if (!folderName) return;

    try {
      const formData = new FormData();
      formData.append('action', 'createFolder');
      formData.append('folderName', folderName);
      formData.append('path', currentPath.join('/'));

      const res = await fetch('/api/assets', {
        method: 'POST',
        body: formData
      });
      if (res.ok) {
        await fetchAssets();
      } else {
        alert("Failed to create folder.");
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleAddPlaceholder = async () => {
    try {
      const formData = new FormData();
      formData.append('action', 'addPlaceholder');
      formData.append('filename', 'dg-brand-placeholder.webp');
      formData.append('path', currentPath.join('/'));

      const res = await fetch('/api/assets', {
        method: 'POST',
        body: formData
      });
      if (res.ok) {
        await fetchAssets();
      } else {
        alert("Failed to add D&G image holder to Brand Assets.");
      }
    } catch (e) {
      console.error(e);
      alert("Error adding D&G image holder.");
    }
  };

  const handleDelete = async (filename: string) => {
    if (!confirm(`Are you sure you want to delete ${filename}?`)) return;

    try {
      const res = await fetch('/api/assets', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filename, path: currentPath.join('/') })
      });
      if (res.ok) {
        await fetchAssets();
      } else {
        alert("Failed to delete.");
      }
    } catch (e) {
      console.error(e);
    }
  };

  const executeMove = async () => {
    if (!movingAsset) return;
    try {
      const res = await fetch('/api/assets', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          filename: movingAsset, 
          currentPath: currentPath.join('/'),
          newPath: moveDestination
        })
      });
      if (res.ok) {
        setMovingAsset(null);
        setMoveDestination('');
        await fetchAssets();
      } else {
        alert("Failed to move file. Ensure the destination folder exists.");
      }
    } catch (e) {
      console.error(e);
      alert("Error moving file.");
    }
  };

  const copyToClipboard = (url: string | null, id: string) => {
    if (!url) return;
    const fullUrl = window.location.origin + url;
    navigator.clipboard.writeText(fullUrl);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleDownload = (url: string | null, name: string) => {
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const formatSize = (bytes: number) => {
    if (bytes === 0) return '--';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / 1048576).toFixed(1) + ' MB';
  };

  const isImage = (type: string) => ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'].includes(type.toLowerCase());

  const filteredBrandAssets = assets.filter((asset) => {
    if (searchTerm.trim() && !asset.name.toLowerCase().includes(searchTerm.toLowerCase())) {
      return false;
    }
    if (typeFilter === 'folders') return asset.isDirectory;
    if (typeFilter === 'images') return !asset.isDirectory && isImage(asset.type);
    if (typeFilter === 'docs') return !asset.isDirectory && !isImage(asset.type);
    return true;
  });

  const lightboxImages = filteredBrandAssets.filter((a) => !a.isDirectory && isImage(a.type) && a.url);
  const lightboxIdx = lightboxAsset ? lightboxImages.findIndex((a) => a.id === lightboxAsset.id) : -1;

  useEffect(() => {
    if (!lightboxAsset) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxAsset(null);
      } else if (e.key === 'ArrowRight' && lightboxImages.length > 1 && lightboxIdx >= 0) {
        setLightboxAsset(lightboxImages[(lightboxIdx + 1) % lightboxImages.length]);
      } else if (e.key === 'ArrowLeft' && lightboxImages.length > 1 && lightboxIdx >= 0) {
        setLightboxAsset(lightboxImages[(lightboxIdx - 1 + lightboxImages.length) % lightboxImages.length]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxAsset, lightboxIdx, lightboxImages]);

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      {/* Move Modal */}
      {movingAsset && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-white p-6 rounded-2xl shadow-2xl max-w-md w-full border border-gray-100">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-bold">Move Asset</h2>
              <button onClick={() => setMovingAsset(null)} className="p-2 hover:bg-gray-100 rounded-full text-gray-500">
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <p className="text-gray-600 mb-4 text-sm">
              Moving <span className="font-semibold text-black">{movingAsset}</span>. Enter the destination folder path relative to the root (e.g., <code>logos</code> or <code>logos/dark</code>). Leave blank to move to root.
            </p>

            <input 
              type="text" 
              value={moveDestination}
              onChange={e => setMoveDestination(e.target.value)}
              placeholder="e.g. properties/luxury"
              className="w-full border border-gray-300 rounded-lg p-3 outline-none focus:border-black focus:ring-1 focus:ring-black mb-6"
            />

            <div className="flex gap-3">
              <button 
                onClick={() => setMovingAsset(null)}
                className="flex-1 py-3 font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button 
                onClick={executeMove}
                className="flex-1 py-3 font-semibold text-white bg-black hover:bg-gray-800 rounded-lg transition-colors shadow-lg shadow-black/20"
              >
                Move Asset
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4 mb-6 pb-4 border-b border-gray-200">
        <div className="inline-flex bg-gray-100 p-1 rounded-xl">
          <button
            type="button"
            onClick={() => setAssetSource('brand')}
            className={`px-4 py-2 rounded-lg text-xs font-extrabold transition-colors cursor-pointer ${
              assetSource === 'brand' ? 'bg-[#111111] text-[#D4AF37]' : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            Website Brand Assets
          </button>
          <button
            type="button"
            onClick={() => setAssetSource('drive')}
            className={`px-4 py-2 rounded-lg text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              assetSource === 'drive' ? 'bg-[#111111] text-[#D4AF37]' : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <Cloud className="w-3.5 h-3.5" /> Google Drive Cloud Folders
          </button>
        </div>

        {assetSource === 'drive' && (
          <div className="flex items-center gap-2">
            {(['mark', 'rachael'] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => {
                  setDriveBreadcrumbs([]);
                  setDriveAccount(k);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                  driveAccount === k
                    ? 'bg-[#111111] text-white border-[#111111]'
                    : 'bg-white text-gray-600 border-gray-200'
                }`}
              >
                {k === 'mark' ? 'Mark Drive' : 'Rachael Drive'}
              </button>
            ))}
          </div>
        )}
      </div>

      {assetSource === 'drive' ? (
        <div className="space-y-6">
          <div className="flex flex-wrap justify-between items-end gap-4">
            <div>
              <h1 className="text-3xl font-bold mb-1">Google Drive Cloud Folders</h1>
              <p className="text-gray-500 text-sm">
                Synced directly to <strong>Davis &amp; Garnett Portal Assets</strong> in Google Drive and shared across Mark &amp; Rachael.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {driveRootFolder?.webViewLink && (
                <a
                  href={driveRootFolder.webViewLink}
                  target="_blank"
                  rel="noreferrer"
                  className="px-4 py-2.5 rounded-lg border border-gray-300 bg-white hover:border-[#D4AF37] text-xs font-bold inline-flex items-center gap-1.5"
                >
                  Open in Google Drive <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
              {!driveNeedsReconnect && (
                <>
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await fetch('/api/google/drive', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          action: 'shareWithPartner',
                          account: driveAccount,
                          folderId: driveRootFolder?.id,
                        }),
                      });
                      const d = await res.json();
                      if (res.ok) setDriveShareMsg(`Shared root folder with ${d.sharedWith}!`);
                    }}
                    className="px-4 py-2.5 rounded-lg border border-[#D4AF37] bg-[#fdf8eb] text-[#9A7D3A] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5" /> Share With Partner
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const name = prompt('New Google Drive folder name:');
                      if (!name?.trim()) return;
                      const parentId = driveBreadcrumbs[driveBreadcrumbs.length - 1]?.id;
                      const res = await fetch('/api/google/drive', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          action: 'createFolder',
                          account: driveAccount,
                          parentId,
                          folderName: name.trim(),
                        }),
                      });
                      if (res.ok) void loadDriveFolder(parentId);
                    }}
                    className="px-4 py-2.5 rounded-lg border border-gray-300 bg-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <FolderPlus className="w-3.5 h-3.5" /> New Folder
                  </button>
                  <input
                    ref={driveFileInputRef}
                    type="file"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      setDriveUploading(true);
                      try {
                        const fd = new FormData();
                        fd.append('file', file);
                        fd.append('account', driveAccount);
                        const currentId = driveBreadcrumbs[driveBreadcrumbs.length - 1]?.id || '';
                        if (currentId) fd.append('parentId', currentId);
                        const res = await fetch('/api/google/drive', { method: 'POST', body: fd });
                        if (res.ok) {
                          void loadDriveFolder(currentId || undefined);
                        } else {
                          const err = await res.json().catch(() => ({}));
                          alert(err.error || 'Drive upload failed');
                        }
                      } finally {
                        setDriveUploading(false);
                      }
                    }}
                  />
                  <button
                    type="button"
                    disabled={driveUploading}
                    onClick={() => driveFileInputRef.current?.click()}
                    className="px-4 py-2.5 rounded-lg bg-[#111111] text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#111111] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <UploadCloud className="w-4 h-4" />
                    {driveUploading ? 'Uploading to Drive...' : 'Upload to Drive'}
                  </button>
                </>
              )}
            </div>
          </div>

          {driveShareMsg && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800">
              {driveShareMsg}
            </div>
          )}

          {driveNeedsReconnect || driveError ? (
            <div className="bg-white rounded-2xl border border-gray-200 p-10 text-center max-w-xl mx-auto space-y-4">
              <Cloud className="w-12 h-12 text-[#D4AF37] mx-auto" />
              <h2 className="text-xl font-bold text-gray-900">
                {driveNeedsReconnect ? 'Connect Google Drive Cloud Folders' : 'Unable to Load Google Drive'}
              </h2>
              <p className="text-sm text-gray-600">{driveError}</p>
              <a
                href={`/api/auth/google?account=${driveAccount}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#111111] text-[#D4AF37] font-extrabold text-xs"
              >
                Connect Google Drive ({driveAccount === 'mark' ? 'mark@' : 'rachael@'}davisgarnettsells.com) →
              </a>
            </div>
          ) : (
            <>
              {/* Breadcrumbs */}
              <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-gray-600 bg-white px-4 py-2.5 rounded-xl border border-gray-200">
                {driveBreadcrumbs.map((bc, idx) => (
                  <React.Fragment key={bc.id}>
                    {idx > 0 && <ChevronRight className="w-3.5 h-3.5 text-gray-400" />}
                    <button
                      type="button"
                      onClick={() => {
                        setDriveBreadcrumbs((prev) => prev.slice(0, idx + 1));
                        void loadDriveFolder(bc.id);
                      }}
                      className={`hover:text-black cursor-pointer ${
                        idx === driveBreadcrumbs.length - 1 ? 'text-black underline' : ''
                      }`}
                    >
                      {bc.name}
                    </button>
                  </React.Fragment>
                ))}
              </div>

              {driveLoading ? (
                <div className="p-12 text-center text-sm text-gray-500">Loading Google Drive files...</div>
              ) : driveItems.length === 0 ? (
                <div className="bg-white rounded-2xl border border-dashed border-gray-300 p-12 text-center text-sm text-gray-500">
                  This Google Drive folder is empty — click <strong>Upload to Drive</strong> or <strong>New Folder</strong> above.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {driveItems.map((item) => (
                    <div
                      key={item.id}
                      className="bg-white rounded-xl border border-gray-200 p-4 flex flex-col justify-between gap-3 hover:border-[#D4AF37] transition-colors"
                    >
                      <div
                        onClick={() => {
                          if (item.isDirectory) {
                            setDriveBreadcrumbs((prev) => [...prev, { id: item.id, name: item.name }]);
                            void loadDriveFolder(item.id);
                          }
                        }}
                        className={item.isDirectory ? 'cursor-pointer' : ''}
                      >
                        <div className="h-28 rounded-lg bg-gray-50 flex items-center justify-center overflow-hidden mb-3">
                          {item.isDirectory ? (
                            <Folder className="w-10 h-10 text-[#D4AF37]" />
                          ) : item.thumbnailLink ? (
                            <img src={item.thumbnailLink} alt={item.name} className="w-full h-full object-cover" />
                          ) : (
                            <FileText className="w-9 h-9 text-gray-400" />
                          )}
                        </div>
                        <div className="font-bold text-sm text-gray-900 truncate" title={item.name}>
                          {item.name}
                        </div>
                        <div className="text-[11px] text-gray-400 mt-0.5">
                          {item.isDirectory ? 'Google Drive Folder' : formatSize(item.size)}
                        </div>
                      </div>
                      <div className="flex items-center justify-between pt-2 border-t border-gray-100 text-xs">
                        {item.webViewLink ? (
                          <a
                            href={item.webViewLink}
                            target="_blank"
                            rel="noreferrer"
                            className="font-bold text-blue-600 hover:underline inline-flex items-center gap-1"
                          >
                            Open <ExternalLink className="w-3 h-3" />
                          </a>
                        ) : (
                          <span />
                        )}
                        <button
                          type="button"
                          onClick={async () => {
                            if (!confirm(`Move "${item.name}" to Google Drive Trash?`)) return;
                            const res = await fetch(
                              `/api/google/drive?fileId=${encodeURIComponent(item.id)}&account=${driveAccount}`,
                              { method: 'DELETE' }
                            );
                            if (res.ok) {
                              const currentId = driveBreadcrumbs[driveBreadcrumbs.length - 1]?.id;
                              void loadDriveFolder(currentId);
                            }
                          }}
                          className="text-gray-400 hover:text-red-600 cursor-pointer"
                          title="Move to Drive Trash"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      ) : (
      <>
      <div className="flex flex-wrap justify-between items-end gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold mb-2">Brand Assets</h1>
          <p className="text-gray-500">Manage your synced public assets, uploaded image replacements, and brand holders.</p>
        </div>
        
        <div className="flex flex-wrap items-center gap-3">
          <Link
            href="/clickme/image-review"
            className="px-4 py-3 rounded-lg font-bold flex items-center gap-2 border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-950 transition-all text-sm"
          >
            <ImageIcon className="w-4 h-4" /> Image Review Queue
          </Link>

          <button
            onClick={handleAddPlaceholder}
            className="px-4 py-3 rounded-lg font-bold flex items-center gap-2 border border-[#D4AF37] bg-[#fdfaf0] hover:bg-[#D4AF37]/20 text-[#111] transition-all text-sm cursor-pointer"
            title="Copy the Davis & Garnett brand placeholder image into this folder"
          >
            <Sparkles className="w-4 h-4 text-[#9A7D3A]" /> Add D&amp;G Image Holder
          </button>

          <button 
            onClick={handleCreateFolder}
            className="px-5 py-3 rounded-lg font-bold flex items-center gap-2 border border-gray-300 hover:bg-gray-50 transition-all text-gray-700 text-sm cursor-pointer"
          >
            <FolderPlus className="w-4 h-4" /> New Folder
          </button>
          
          <div className="relative">
            <input 
              type="file" 
              ref={fileInputRef} 
              onChange={handleUpload} 
              className="hidden" 
              accept="image/*,.pdf,.doc,.docx"
            />
            <button 
              onClick={() => fileInputRef.current?.click()}
              disabled={isUploading}
              className="bg-black hover:bg-gray-800 text-white px-6 py-3 rounded-lg font-bold flex items-center gap-2 shadow-lg shadow-black/20 transition-all disabled:opacity-50 text-sm cursor-pointer"
            >
              <UploadCloud className="w-5 h-5" />
              {isUploading ? 'Uploading...' : 'Upload File'}
            </button>
          </div>
        </div>
      </div>

      {/* Search & Filter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search files & folders..."
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-gray-200 bg-white text-sm"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {[
            { id: 'all', label: 'All' },
            { id: 'folders', label: 'Folders' },
            { id: 'images', label: 'Images' },
            { id: 'docs', label: 'Docs & PDFs' },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setTypeFilter(f.id as any)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                typeFilter === f.id
                  ? 'bg-[#111111] text-white border-[#111111]'
                  : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Breadcrumbs */}
      <div className="flex items-center gap-2 mb-6 text-sm font-semibold text-gray-600 bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
        <button 
          onClick={() => setCurrentPath([])}
          className="hover:text-black hover:underline"
        >
          Root
        </button>
        {currentPath.map((folder, index) => (
          <React.Fragment key={index}>
            <ChevronRight className="w-4 h-4 text-gray-400" />
            <button 
              onClick={() => setCurrentPath(currentPath.slice(0, index + 1))}
              className="hover:text-black hover:underline"
            >
              {folder}
            </button>
          </React.Fragment>
        ))}
      </div>

      {isLoading ? (
        <div className="text-gray-500 font-semibold">Loading assets...</div>
      ) : assets.length === 0 && currentPath.length === 0 ? (
        <div className="text-center py-20 bg-white border border-gray-200 rounded-2xl border-dashed">
          <ImageIcon className="w-12 h-12 text-gray-300 mx-auto mb-4" />
          <h3 className="text-xl font-bold text-gray-700">No assets found</h3>
          <p className="text-gray-500 mt-2">Upload your first brand logo or document above.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-6">
          {currentPath.length > 0 && (
            <div 
              onClick={() => setCurrentPath(currentPath.slice(0, -1))}
              className="bg-white rounded-xl border border-gray-200 flex items-center justify-center hover:border-black cursor-pointer transition-colors p-8 group flex-col gap-2"
            >
              <ArrowLeft className="w-8 h-8 text-gray-400 group-hover:text-black transition-colors" />
              <span className="font-bold text-gray-500 group-hover:text-black transition-colors">Go Back</span>
            </div>
          )}

          {filteredBrandAssets.map((asset) => (
            <div
              key={asset.id}
              className="bg-white rounded-xl border border-gray-200 overflow-hidden hover:shadow-lg transition-all group flex flex-col cursor-pointer"
              onClick={() => {
                if (asset.isDirectory) {
                  setCurrentPath([...currentPath, asset.name]);
                } else if (isImage(asset.type) && asset.url) {
                  setLightboxAsset(asset);
                }
              }}
            >
              <div className="h-40 bg-gray-50 flex items-center justify-center relative p-4 border-b border-gray-100">
                {asset.isDirectory ? (
                  <Folder className="w-20 h-20 text-[#D4AF37]" />
                ) : isImage(asset.type) ? (
                  <img src={asset.url as string} alt={asset.name} className="max-w-full max-h-full object-contain" />
                ) : (
                  <FileText className="w-16 h-16 text-gray-300" />
                )}
                
                {/* Overlay actions (Only for files) */}
                {!asset.isDirectory && (
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 backdrop-blur-[2px]" onClick={e => e.stopPropagation()}>
                    {isImage(asset.type) && asset.url && (
                      <button
                        onClick={() => setLightboxAsset(asset)}
                        className="p-2 bg-[#D4AF37] rounded-full hover:scale-110 transition-transform text-[#111] shadow-lg"
                        title="View Full Size"
                      >
                        <Eye className="w-5 h-5" />
                      </button>
                    )}
                    <button 
                      onClick={() => setMovingAsset(asset.name)}
                      className="p-2 bg-white rounded-full hover:scale-110 transition-transform text-black shadow-lg"
                      title="Move Asset"
                    >
                      <FolderInput className="w-5 h-5" />
                    </button>
                    <button 
                      onClick={() => handleDownload(asset.url, asset.name)}
                      className="p-2 bg-white rounded-full hover:scale-110 transition-transform text-black shadow-lg"
                      title="Download Asset"
                    >
                      <Download className="w-5 h-5" />
                    </button>
                    <button 
                      onClick={() => copyToClipboard(asset.url, asset.id)}
                      className="p-2 bg-white rounded-full hover:scale-110 transition-transform text-black shadow-lg"
                      title="Copy Public URL"
                    >
                      {copiedId === asset.id ? <Check className="w-5 h-5 text-green-600" /> : <Copy className="w-5 h-5" />}
                    </button>
                    <button 
                      onClick={() => handleDelete(asset.name)}
                      className="p-2 bg-red-500 rounded-full hover:scale-110 transition-transform text-white shadow-lg"
                      title="Delete Asset"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </div>
                )}
                {/* Delete button for folders */}
                {asset.isDirectory && (
                   <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3 backdrop-blur-[2px]" onClick={e => e.stopPropagation()}>
                      <button 
                        onClick={() => handleDelete(asset.name)}
                        className="p-2 bg-red-500 rounded-full hover:scale-110 transition-transform text-white shadow-lg"
                        title="Delete Folder"
                      >
                        <Trash2 className="w-5 h-5" />
                      </button>
                   </div>
                )}
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between gap-2.5">
                <div>
                  <p className="font-semibold text-sm truncate" title={asset.name}>{asset.name}</p>
                  <div className="flex justify-between items-center mt-1 text-xs text-gray-500 uppercase font-bold tracking-wider">
                    <span>{asset.isDirectory ? 'Folder' : asset.type}</span>
                    <span>{formatSize(asset.size)}</span>
                  </div>
                </div>
                {/* Touch-friendly always-visible actions */}
                {!asset.isDirectory ? (
                  <div
                    className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-gray-100"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => copyToClipboard(asset.url, asset.id)}
                      className="flex-1 min-h-[38px] px-2.5 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-xs font-bold text-gray-800 inline-flex items-center justify-center gap-1 cursor-pointer"
                    >
                      {copiedId === asset.id ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedId === asset.id ? 'Copied' : 'Copy'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownload(asset.url, asset.name)}
                      className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 text-xs font-semibold text-gray-700 inline-flex items-center justify-center"
                      title="Download"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setMovingAsset(asset.name)}
                      className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-gray-200 hover:bg-gray-50 text-xs font-semibold text-gray-700 inline-flex items-center justify-center"
                      title="Move"
                    >
                      <FolderInput className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(asset.name)}
                      className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-semibold inline-flex items-center justify-center"
                      title="Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <div
                    className="flex justify-end pt-2 border-t border-gray-100"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => handleDelete(asset.name)}
                      className="min-h-[36px] px-2.5 py-1 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" /> Delete Folder
                    </button>
                  </div>
                )}
                {!asset.isDirectory && isImage(asset.type) && asset.url && (
                  <Link
                    href={`/clickme/marketing?tab=writer&image=${encodeURIComponent(asset.url)}`}
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg bg-[#fdf8eb] border border-[#D4AF37]/50 text-[#9A7D3A] hover:bg-[#D4AF37] hover:text-[#111111] text-[11px] font-bold transition-colors"
                  >
                    <PenSquare className="w-3 h-3" /> Use in Marketing
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
      </>
      )}

      {/* Lightbox Image Viewer Modal */}
      {lightboxAsset && lightboxAsset.url && (
        <div
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex flex-col justify-between p-4 sm:p-6"
          onClick={() => setLightboxAsset(null)}
        >
          <div
            className="flex items-center justify-between gap-4 text-white max-w-6xl w-full mx-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="min-w-0">
              <p className="font-bold text-sm sm:text-base truncate">{lightboxAsset.name}</p>
              <p className="text-xs text-white/60 uppercase tracking-wider">
                {lightboxAsset.type} · {formatSize(lightboxAsset.size)}
                {lightboxImages.length > 1 && lightboxIdx >= 0 ? ` · ${lightboxIdx + 1} of ${lightboxImages.length}` : ''}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setLightboxAsset(null)}
              className="p-2.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer shrink-0"
              aria-label="Close lightbox"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div
            className="relative flex-1 flex items-center justify-center my-3 min-h-0"
            onClick={() => setLightboxAsset(null)}
          >
            {lightboxImages.length > 1 && lightboxIdx >= 0 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxAsset(lightboxImages[(lightboxIdx - 1 + lightboxImages.length) % lightboxImages.length]);
                }}
                className="absolute left-1 sm:left-4 p-3 rounded-full bg-black/60 hover:bg-black/85 text-white border border-white/15 transition-colors cursor-pointer z-10"
                aria-label="Previous image"
              >
                <ChevronLeft className="w-6 h-6" />
              </button>
            )}

            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={lightboxAsset.url}
              alt={lightboxAsset.name}
              onClick={(e) => e.stopPropagation()}
              className="max-w-full max-h-[74vh] object-contain rounded-xl shadow-2xl border border-white/10 bg-[#111]"
            />

            {lightboxImages.length > 1 && lightboxIdx >= 0 && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxAsset(lightboxImages[(lightboxIdx + 1) % lightboxImages.length]);
                }}
                className="absolute right-1 sm:right-4 p-3 rounded-full bg-black/60 hover:bg-black/85 text-white border border-white/15 transition-colors cursor-pointer z-10"
                aria-label="Next image"
              >
                <ChevronRight className="w-6 h-6" />
              </button>
            )}
          </div>

          <div
            className="flex flex-wrap items-center justify-center gap-2.5 max-w-3xl w-full mx-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => handleDownload(lightboxAsset.url, lightboxAsset.name)}
              className="px-4 py-2.5 rounded-lg bg-[#D4AF37] hover:bg-white text-[#111] text-xs font-extrabold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Download className="w-4 h-4" /> Download
            </button>
            <button
              type="button"
              onClick={() => copyToClipboard(lightboxAsset.url, lightboxAsset.id)}
              className="px-4 py-2.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              {copiedId === lightboxAsset.id ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              {copiedId === lightboxAsset.id ? 'Copied URL' : 'Copy URL'}
            </button>
            <Link
              href={`/clickme/marketing?tab=writer&image=${encodeURIComponent(lightboxAsset.url)}`}
              className="px-4 py-2.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5 transition-colors"
            >
              <PenSquare className="w-4 h-4 text-[#D4AF37]" /> Use in Marketing
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

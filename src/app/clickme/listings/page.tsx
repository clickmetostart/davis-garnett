"use client";

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Building, Home, MapPin, Search, Plus, Filter, Trash2, Edit, Globe, UploadCloud, Image as ImageIcon } from 'lucide-react';
import { Listing } from '@/types/listings';
import ListingImporterModal from '@/components/ListingImporterModal';
import { getListingPhotoCount, getPrimaryListingImage } from '@/lib/listingImages';

export default function ListingsManagerPage() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | 'Commercial' | 'Residential'>('All');
  const [listings, setListings] = useState<Listing[]>([]);
  const [folders, setFolders] = useState<string[]>([]);
  const [folderFilter, setFolderFilter] = useState<string>('All Folders');
  const [isLoading, setIsLoading] = useState(true);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);

  useEffect(() => {
    fetch('/api/listings')
      .then(res => res.json())
      .then(data => {
        setListings(data);
        setIsLoading(false);
      })
      .catch(err => {
        console.error(err);
        setIsLoading(false);
      });

    fetch('/api/listing-folders')
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) setFolders(data);
      })
      .catch(console.error);
  }, [isImportModalOpen]); // refetch when modal closes

  const handleDeleteListing = async (listing: Listing) => {
    if (!confirm(`Delete "${listing.title || listing.streetAddress || 'this listing'}"?`)) return;
    try {
      const res = await fetch(`/api/listings/${listing.id}`, { method: 'DELETE' });
      if (res.ok) {
        setListings((prev) => prev.filter((l) => l.id !== listing.id));
      } else {
        alert('Unable to delete listing right now.');
      }
    } catch {
      alert('Network error deleting listing.');
    }
  };

  const filteredListings = listings.filter(listing => {
    const matchesSearch = (listing.title || '').toLowerCase().includes(searchQuery.toLowerCase()) || 
                          (listing.city || '').toLowerCase().includes(searchQuery.toLowerCase());
    const matchesCategory = categoryFilter === 'All' || listing.category === categoryFilter;
    const matchesFolder = folderFilter === 'All Folders' || listing.folder === folderFilter || (!listing.folder && folderFilter === 'Unassigned');
    return matchesSearch && matchesCategory && matchesFolder;
  });

  return (
    <div className="flex-1 p-4 sm:p-6 lg:p-8 bg-[#f9fafb] text-[#111827] min-h-screen font-sans">
      <ListingImporterModal isOpen={isImportModalOpen} onClose={() => setIsImportModalOpen(false)} />

      <header className="flex flex-col sm:flex-row sm:justify-between sm:items-end gap-4 mb-6 sm:mb-8">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold mb-1">Listings Manager</h1>
          <p className="text-gray-500 text-sm">Manage your commercial and residential property inventory.</p>
        </div>
        <div className="flex flex-wrap gap-2.5 sm:gap-4">
          <button 
            onClick={() => setIsImportModalOpen(true)}
            className="bg-white border border-gray-300 hover:border-black text-gray-800 px-6 py-3 rounded-lg font-bold flex items-center gap-2 transition-colors shadow-sm cursor-pointer"
          >
            <UploadCloud className="w-5 h-5 text-gray-500" />
            Scan MLS / Import URL
          </button>
          <Link 
            href="/clickme/listings/add" 
            className="bg-black hover:bg-gray-800 text-white px-6 py-3 rounded-lg font-bold flex items-center gap-2 transition-colors shadow-lg"
          >
            <Plus className="w-5 h-5" />
            Add Listing
          </Link>
        </div>
      </header>

      {/* Filters and Search */}
      <div className="flex gap-4 mb-8">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
          <input 
            type="text" 
            placeholder="Search by title, city..." 
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2 rounded-lg border border-gray-200 focus:outline-none focus:ring-2 focus:ring-black/5"
          />
        </div>
        
        <div className="flex bg-white border border-gray-200 rounded-lg overflow-hidden">
          {['All', 'Commercial', 'Residential'].map(cat => (
            <button
              key={cat}
              onClick={() => setCategoryFilter(cat as any)}
              className={`px-4 py-2 text-sm font-semibold transition-colors ${categoryFilter === cat ? 'bg-gray-100 text-black' : 'text-gray-500 hover:bg-gray-50'}`}
            >
              {cat}
            </button>
          ))}
        </div>

        <select 
          value={folderFilter} 
          onChange={(e) => setFolderFilter(e.target.value)}
          className="px-4 py-2 bg-white border border-gray-200 rounded-lg text-sm font-semibold text-gray-600 outline-none focus:ring-2 focus:ring-black/5"
        >
          <option value="All Folders">All Folders</option>
          <option value="Unassigned">Unassigned</option>
          {folders.map(f => (
            <option key={f} value={f}>{f}</option>
          ))}
        </select>
        
        <button className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 rounded-lg text-sm font-semibold text-gray-600 hover:bg-gray-50">
          <Filter className="w-4 h-4" /> Filters
        </button>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-20 text-gray-400">Loading listings...</div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          {filteredListings.map(listing => {
            const heroUrl = getPrimaryListingImage(listing.images);
            const photoCount = getListingPhotoCount(listing.images);
            return (
            <div key={listing.id} className="bg-white border border-gray-200 rounded-xl p-6 flex flex-col md:flex-row gap-6 hover:shadow-xl transition-shadow group">
              {/* Image */}
              <div className="w-full md:w-48 h-48 bg-gray-100 rounded-lg overflow-hidden shrink-0 relative">
                {heroUrl ? (
                  <img src={heroUrl} alt={listing.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-gray-300">
                    <Home className="w-8 h-8" />
                  </div>
                )}
                {listing.featured && (
                  <div className="absolute top-2 left-2 bg-[#D4AF37] text-black text-xs font-bold px-2 py-1 rounded uppercase tracking-wider">
                    Featured
                  </div>
                )}
                {photoCount > 0 && (
                  <div className="absolute top-2 right-2 bg-black/70 text-white text-[10px] font-bold px-2 py-0.5 rounded inline-flex items-center gap-1">
                    <ImageIcon className="w-3 h-3 text-[#D4AF37]" />
                    {photoCount}
                  </div>
                )}
                {listing.folder && (
                  <div className="absolute bottom-2 left-2 bg-black/70 backdrop-blur-md text-white text-[10px] font-bold px-2 py-1 rounded uppercase tracking-wider flex items-center gap-1">
                    <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path></svg>
                    {listing.folder}
                  </div>
                )}
              </div>

              {/* Details */}
              <div className="flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex justify-between items-start mb-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`text-xs font-bold uppercase tracking-wider px-2 py-1 rounded-full ${listing.category === 'Commercial' ? 'bg-blue-100 text-blue-800' : listing.category === 'Land' ? 'bg-amber-100 text-amber-800' : 'bg-green-100 text-green-800'}`}>
                        {listing.category || 'Unknown'}
                      </span>
                      {listing.mlsId && (
                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded-full bg-gray-100 text-gray-700">
                          MLS# {listing.mlsId}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-gray-500 uppercase flex items-center gap-1">
                        <span className={`w-2 h-2 rounded-full block ${listing.status === 'Active' ? 'bg-green-500' : listing.status === 'Draft' ? 'bg-gray-400' : 'bg-yellow-500'}`}></span> {listing.status || 'Draft'}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteListing(listing)}
                        title="Delete listing"
                        className="p-1 text-gray-400 hover:text-red-600 transition-colors rounded-md hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <h3 className="text-xl font-bold mb-1 group-hover:text-[#D4AF37] transition-colors line-clamp-1">{listing.title || 'Untitled Listing'}</h3>
                  <p className="text-sm text-gray-500 flex items-center gap-1 mb-4">
                    <MapPin className="w-3 h-3" /> {listing.streetAddress || 'No Address'}, {listing.city}, {listing.state}
                  </p>

                  <div className="grid grid-cols-2 gap-y-2 text-sm">
                    <div>
                      <span className="text-gray-400 text-xs block uppercase">Price</span>
                      <span className="font-semibold">{listing.askingPrice || listing.askingRent || 'Unpriced'}</span>
                    </div>
                    <div>
                      <span className="text-gray-400 text-xs block uppercase">{listing.category === 'Commercial' ? 'Space' : 'Size'}</span>
                      <span className="font-semibold">{listing.availableSpaceSqFt || listing.sqFt || 'N/A'} {listing.category === 'Commercial' ? 'sq ft' : 'sq ft'}</span>
                    </div>
                    <div>
                      <span className="text-gray-400 text-xs block uppercase">Property Type</span>
                      <span className="font-semibold">{listing.propertyType || 'N/A'}</span>
                    </div>
                    <div>
                      <span className="text-gray-400 text-xs block uppercase">Primary Agent</span>
                      <span className="font-semibold">{listing.primaryContact || 'Unassigned'}</span>
                    </div>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-wrap gap-2 mt-6 pt-4 border-t border-gray-100">
                  <Link href={`/clickme/listings/edit/${listing.id}`} className="flex-1 text-center py-2 px-3 text-xs font-semibold text-gray-600 bg-gray-50 hover:bg-gray-100 rounded-md transition-colors flex justify-center items-center gap-1.5">
                    <Edit className="w-3.5 h-3.5" /> Edit
                  </Link>
                  <Link href={`/clickme/projects?newFromListing=${listing.id}`} className="py-2 px-3 text-xs font-semibold text-[#9A7D3A] bg-[#fdf8eb] hover:bg-[#D4AF37] hover:text-[#111111] rounded-md transition-colors flex justify-center items-center">
                    + Project
                  </Link>
                  <Link href={`/clickme/marketing?fromListing=${listing.id}`} className="py-2 px-3 text-xs font-semibold text-white bg-[#111111] hover:bg-[#D4AF37] hover:text-[#111111] rounded-md transition-colors flex justify-center items-center">
                    Market
                  </Link>
                  {(listing.status === 'Active' || listing.status === 'Sold') && listing.slug && (
                    <Link href={`/listings/${listing.slug}`} target="_blank" className="w-full text-center py-2 text-xs font-semibold text-black bg-gray-100 hover:bg-gray-200 rounded-md transition-colors flex items-center justify-center gap-1">
                      <Globe className="w-3.5 h-3.5" /> View Live
                    </Link>
                  )}
                </div>
              </div>
            </div>
            );
          })}
          {filteredListings.length === 0 && (
            <div className="col-span-full py-20 text-center text-gray-500 border-2 border-dashed border-gray-200 rounded-xl">
              <Building className="w-12 h-12 mx-auto mb-4 text-gray-300" />
              <h3 className="text-lg font-bold text-gray-900">No listings found</h3>
              <p>Try adjusting your search or filters.</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

'use client';
import React, { useState, useEffect, useCallback } from 'react';
import { Search, Star, Eye, Download, X, Clock, Layers, MessageSquare, User, Sparkles } from 'lucide-react';
import Modal from '@/components/ui/Modal';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import { botFlowApi } from '@/lib/api';
import toast from 'react-hot-toast';

export interface MarketTemplate {
  id: string;
  name: string;
  category: string;
  categoryLabel: string;
  description: string;
  difficulty: string;
  setupMinutes: number;
  featured: boolean;
  isNew: boolean;
  free: boolean;
  version: string;
  author: string;
  trigger: string;
  steps: number;
}
interface MarketCategory { key: string; label: string; count: number }
interface PreviewStep { name: string; type: string; text: string; actionTag: string }
interface PreviewTemplate extends MarketTemplate { preview: PreviewStep[]; triggerKeywords: string[] }

interface Props {
  isOpen: boolean;
  onClose: () => void;
  onInstalled: (flowId: string) => void;
}

export default function FlowMarketplace({ isOpen, onClose, onInstalled }: Props) {
  const [templates, setTemplates] = useState<MarketTemplate[]>([]);
  const [categories, setCategories] = useState<MarketCategory[]>([]);
  const [loading, setLoading] = useState(false);
  const [category, setCategory] = useState('all');
  const [search, setSearch] = useState('');
  const [featuredOnly, setFeaturedOnly] = useState(false);
  const [level, setLevel] = useState('all');
  const [price, setPrice] = useState('all');
  const [preview, setPreview] = useState<PreviewTemplate | null>(null);
  const [installTarget, setInstallTarget] = useState<MarketTemplate | null>(null);
  const [installName, setInstallName] = useState('');
  const [installing, setInstalling] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await botFlowApi.marketplace();
      setTemplates(res.data.data.templates || []);
      setCategories(res.data.data.categories || []);
    } catch {
      toast.error('Could not load the marketplace');
    }
    setLoading(false);
  }, []);

  useEffect(() => { if (isOpen) load(); }, [isOpen, load]);

  const clearFilters = () => { setCategory('all'); setSearch(''); setFeaturedOnly(false); setLevel('all'); setPrice('all'); };
  const filtersActive = category !== 'all' || !!search || featuredOnly || level !== 'all' || price !== 'all';

  const visible = templates.filter(t => {
    if (category === 'featured' ? !t.featured : category !== 'all' && t.category !== category) return false;
    if (featuredOnly && !t.featured) return false;
    if (level !== 'all' && t.difficulty !== level) return false;
    if (price === 'free' && !t.free) return false;
    if (price === 'premium' && t.free) return false;
    const q = search.trim().toLowerCase();
    if (q && !`${t.name} ${t.description} ${t.categoryLabel}`.toLowerCase().includes(q)) return false;
    return true;
  });

  const featured = templates.filter(t => t.featured);
  const heading = category === 'all' ? 'All templates' : category === 'featured' ? 'Featured' : (categories.find(c => c.key === category)?.label || 'Templates');

  const openPreview = async (t: MarketTemplate) => {
    try {
      const res = await botFlowApi.marketplaceItem(t.id);
      setPreview(res.data.data);
    } catch {
      toast.error('Could not load the preview');
    }
  };

  const install = async () => {
    if (!installTarget || installing) return;
    setInstalling(true);
    try {
      const res = await botFlowApi.marketplaceInstall(installTarget.id, { name: installName || installTarget.name });
      toast.success(res.data.message || 'Installed as draft');
      setInstallTarget(null);
      setPreview(null);
      onClose();
      onInstalled(res.data.data._id);
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      toast.error(e.response?.data?.message || 'Install failed');
    }
    setInstalling(false);
  };

  const card = (t: MarketTemplate) => (
    <div key={t.id} className="rounded-xl border border-gray-200 bg-white overflow-hidden flex flex-col">
      <div className="p-3 bg-emerald-50/60 border-b border-emerald-100 flex items-center gap-2 flex-wrap">
        <span className="w-7 h-7 rounded-lg bg-white border border-emerald-200 flex items-center justify-center"><Sparkles className="w-3.5 h-3.5 text-emerald-600" /></span>
        <span className="text-[10px] font-semibold text-emerald-800 bg-emerald-100 rounded px-1.5 py-0.5">{t.categoryLabel}</span>
        {t.free && <span className="text-[10px] font-semibold text-gray-700 bg-white border border-gray-200 rounded px-1.5 py-0.5">FREE</span>}
        {t.isNew && <span className="text-[10px] font-semibold text-indigo-700 bg-indigo-100 rounded px-1.5 py-0.5">NEW</span>}
      </div>
      <div className="p-3 space-y-2 flex-1 flex flex-col">
        <h3 className="font-semibold text-gray-900 text-sm">{t.name}</h3>
        <p className="text-xs text-gray-500 line-clamp-3">{t.description}</p>
        <p className="text-[11px] text-gray-400 flex items-center gap-1"><User className="w-3 h-3" /> {t.author} · v{t.version}</p>
        {t.featured && <p className="text-[11px] text-amber-600 flex items-center gap-1"><Star className="w-3 h-3" /> Featured pick</p>}
        <div className="grid grid-cols-2 gap-1.5 text-[11px] text-gray-600">
          <span className="border border-gray-200 rounded px-1.5 py-1 flex items-center gap-1"><Layers className="w-3 h-3" /> Steps: {t.steps}</span>
          <span className="border border-gray-200 rounded px-1.5 py-1 flex items-center gap-1"><MessageSquare className="w-3 h-3" /> {t.trigger}</span>
          <span className="border border-gray-200 rounded px-1.5 py-1 flex items-center gap-1"><Clock className="w-3 h-3" /> Setup: {t.setupMinutes} min</span>
          <span className="border border-gray-200 rounded px-1.5 py-1 capitalize">{t.difficulty}</span>
        </div>
        <div className="flex gap-2 pt-1 mt-auto">
          <button onClick={() => openPreview(t)} className="flex-1 inline-flex items-center justify-center gap-1 text-xs font-medium border border-gray-200 rounded-lg py-2 hover:bg-gray-50"><Eye className="w-3.5 h-3.5" /> Preview</button>
          <button onClick={() => { setInstallTarget(t); setInstallName(t.name); }} className="flex-1 inline-flex items-center justify-center gap-1 text-xs font-semibold text-white bg-indigo-600 rounded-lg py-2 hover:bg-indigo-700"><Download className="w-3.5 h-3.5" /> Use Template</button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <Modal isOpen={isOpen} onClose={onClose} title="Ready-made Marketplace" size="xl">
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-indigo-50 border border-indigo-100 flex-wrap">
            <div>
              <h2 className="font-semibold text-gray-900">Marketplace</h2>
              <p className="text-xs text-gray-600">Browse templates → preview → install as an editable draft. Nothing goes live until you turn the flow Active.</p>
            </div>
            <div className="flex gap-2 text-[11px] font-medium text-gray-700">
              <span className="bg-white border border-gray-200 rounded-full px-2 py-1">{templates.length} templates</span>
              <span className="bg-white border border-gray-200 rounded-full px-2 py-1">{categories.length} categories</span>
            </div>
          </div>

          <div className="flex gap-4 items-start">
            <div className="w-44 shrink-0 border border-gray-200 rounded-xl overflow-hidden">
              <p className="px-3 py-2 text-[10px] font-semibold text-gray-500 bg-gray-50 border-b border-gray-100">CATEGORIES</p>
              <div className="max-h-[50vh] overflow-y-auto">
                {[{ key: 'all', label: 'All', count: templates.length }, { key: 'featured', label: 'Featured', count: featured.length }, ...categories].map(c => (
                  <button key={c.key} onClick={() => setCategory(c.key)}
                    className={`w-full flex items-center justify-between px-3 py-2 text-xs ${category === c.key ? 'bg-indigo-50 text-indigo-700 font-semibold' : 'text-gray-600 hover:bg-gray-50'}`}>
                    <span className="truncate">{c.label}</span>
                    <span className="text-[10px] text-gray-400">{c.count}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 min-w-0 space-y-3">
              <div className="flex items-center gap-2 flex-wrap">
                <div>
                  <p className="font-semibold text-gray-900 text-sm">{heading}</p>
                  <p className="text-[11px] text-gray-500">{visible.length} of {templates.length} templates</p>
                </div>
                <div className="flex-1" />
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-2.5" />
                  <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search templates..."
                    className="text-xs pl-8 pr-3 py-2 rounded-lg border border-gray-200 focus:outline-none focus:ring-1 focus:ring-indigo-500 w-44" />
                </div>
                <button onClick={() => setFeaturedOnly(!featuredOnly)}
                  className={`text-xs px-3 py-2 rounded-lg border ${featuredOnly ? 'bg-indigo-50 border-indigo-300 text-indigo-700 font-semibold' : 'border-gray-200 text-gray-600'}`}>Featured</button>
                <select value={level} onChange={(e) => setLevel(e.target.value)} className="text-xs px-2 py-2 rounded-lg border border-gray-200 bg-white">
                  <option value="all">All levels</option>
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                </select>
                <select value={price} onChange={(e) => setPrice(e.target.value)} className="text-xs px-2 py-2 rounded-lg border border-gray-200 bg-white">
                  <option value="all">Free &amp; Premium</option>
                  <option value="free">Free only</option>
                  <option value="premium">Premium only</option>
                </select>
                {filtersActive && (
                  <button onClick={clearFilters} className="text-xs px-3 py-2 rounded-lg border border-gray-200 text-gray-600 inline-flex items-center gap-1"><X className="w-3 h-3" /> Clear</button>
                )}
              </div>

              {category === 'all' && !filtersActive && !!featured.length && (
                <div className="space-y-2">
                  <p className="text-sm font-semibold text-gray-800 flex items-center gap-1"><Star className="w-4 h-4 text-amber-500" /> Featured templates</p>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{featured.slice(0, 3).map(card)}</div>
                </div>
              )}

              <div className="max-h-[50vh] overflow-y-auto pr-1">
                {loading && <p className="text-sm text-gray-500">Loading marketplace…</p>}
                {!loading && !visible.length && <p className="text-sm text-gray-500">No template matches these filters.</p>}
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{visible.map(card)}</div>
              </div>
            </div>
          </div>
        </div>
      </Modal>

      <Modal isOpen={!!preview} onClose={() => setPreview(null)} title={preview ? `Preview — ${preview.name}` : ''} size="lg">
        {preview && (
          <div className="space-y-3">
            <p className="text-sm text-gray-600">{preview.description}</p>
            <p className="text-xs text-gray-500">{preview.author} · v{preview.version} · {preview.steps} steps · setup {preview.setupMinutes} min · {preview.difficulty}</p>
            {!!preview.triggerKeywords.length && (
              <p className="text-xs text-gray-500">Starts on keywords: {preview.triggerKeywords.join(', ')}</p>
            )}
            <div className="space-y-2 max-h-[45vh] overflow-y-auto">
              {preview.preview.map((s, i) => (
                <div key={i} className="p-3 rounded-lg border border-gray-200">
                  <p className="text-[11px] font-semibold text-gray-500">{i + 1}. {s.name} · {s.type}</p>
                  {!!s.text && <p className="text-sm text-gray-800 mt-1 whitespace-pre-wrap">{s.text}</p>}
                  {!!s.actionTag && <p className="text-xs text-indigo-600 mt-1">Adds label: {s.actionTag}</p>}
                </div>
              ))}
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setPreview(null)}>Close</Button>
              <Button icon={<Download className="w-4 h-4" />} onClick={() => { setInstallTarget(preview); setInstallName(preview.name); }}>Use Template</Button>
            </div>
          </div>
        )}
      </Modal>

      <Modal isOpen={!!installTarget} onClose={() => !installing && setInstallTarget(null)} title={installTarget ? `Install “${installTarget.name}”` : ''}>
        {installTarget && (
          <div className="space-y-3">
            <p className="text-sm text-gray-600">Creates an <b>inactive draft</b> flow in this workspace — nothing is sent until you turn it Active.</p>
            <p className="text-xs text-gray-500">{installTarget.author} · v{installTarget.version} · {installTarget.steps} steps</p>
            <Input label="Flow name" value={installName} onChange={(e) => setInstallName(e.target.value)} />
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setInstallTarget(null)}>Cancel</Button>
              <Button icon={<Download className="w-4 h-4" />} loading={installing} onClick={install}>Install as Draft</Button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}

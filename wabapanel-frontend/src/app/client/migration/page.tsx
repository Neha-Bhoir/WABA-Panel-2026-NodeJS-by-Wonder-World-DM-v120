'use client';
import React, { useState, useEffect, useRef } from 'react';
import { Upload, Download, ArrowRightLeft, FileJson, FileSpreadsheet } from 'lucide-react';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import Input from '@/components/ui/Input';
import Badge from '@/components/ui/Badge';
import { migrationApi } from '@/lib/api';
import toast from 'react-hot-toast';

interface Platform { key: string; label: string }

interface Preview {
  rows: number;
  valid: number;
  skipped: number;
  newContacts: number;
  updates: number;
  tags: string[];
  extraFields: string[];
  sample: { name: string; phone: string; email: string; tags: string[]; stage: string }[];
}

interface Summary {
  contacts: number;
  tags: number;
  stages: number;
  templates: number;
  quickReplies: number;
}

export default function MigrationPage() {
  const [platforms, setPlatforms] = useState<Platform[]>([]);
  const [platform, setPlatform] = useState('generic');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [checking, setChecking] = useState(false);
  const [importing, setImporting] = useState(false);
  const [keepExtraFields, setKeepExtraFields] = useState(true);
  const [importTag, setImportTag] = useState('');
  const [summary, setSummary] = useState<Summary | null>(null);
  const [exporting, setExporting] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    migrationApi.platforms().then((r) => setPlatforms(r.data.data || [])).catch(() => {});
    migrationApi.summary().then((r) => setSummary(r.data.data)).catch(() => {});
  }, []);

  const chooseFile = (f: File | null) => {
    setFile(f);
    setPreview(null);
  };

  const runPreview = async () => {
    if (!file) return toast.error('Choose the export file first');
    setChecking(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('platform', platform);
      const res = await migrationApi.preview(fd);
      setPreview(res.data.data);
    } catch (err: unknown) {
      const error = err as { response?: { data?: { message?: string } } };
      toast.error(error.response?.data?.message || 'Could not read this file');
    }
    setChecking(false);
  };

  const runImport = async () => {
    if (!file) return;
    setImporting(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('platform', platform);
      fd.append('keepExtraFields', String(keepExtraFields));
      if (importTag.trim()) fd.append('importTag', importTag.trim());
      const res = await migrationApi.import(fd);
      const r = res.data.data;
      toast.success(`${r.created} new, ${r.updated} updated${r.failed ? `, ${r.failed} failed` : ''}`);
      setPreview(null);
      setFile(null);
      if (fileRef.current) fileRef.current.value = '';
      migrationApi.summary().then((s) => setSummary(s.data.data)).catch(() => {});
    } catch (err: unknown) {
      const error = err as { response?: { data?: { message?: string } } };
      toast.error(error.response?.data?.message || 'Import failed');
    }
    setImporting(false);
  };

  const download = async (format: 'json' | 'csv') => {
    setExporting(format);
    try {
      const res = await migrationApi.export(format);
      const url = URL.createObjectURL(new Blob([res.data], { type: format === 'json' ? 'application/json' : 'text/csv' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = format === 'json' ? 'workspace-export.json' : 'contacts-export.csv';
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error('Export failed');
    }
    setExporting('');
  };

  return (
    <div className="space-y-6">
      <div className="page-hero">
        <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
          <ArrowRightLeft className="w-6 h-6 text-emerald-600" /> Migration
        </h1>
        <p className="text-gray-500 text-sm mt-1">
          Bring contacts in from another WhatsApp platform, or take your data out — nothing is locked in.
        </p>
      </div>

      <Card>
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Import from another platform</h2>
        <div className="space-y-4">
          <div className="grid md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Where is the data coming from?</label>
              <select value={platform} onChange={(e) => { setPlatform(e.target.value); setPreview(null); }}
                className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm bg-white">
                {platforms.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
              </select>
              <p className="text-xs text-gray-400 mt-1">Column names of that platform are mapped automatically.</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Export file (CSV or JSON)</label>
              <input ref={fileRef} type="file" accept=".csv,.json,text/csv,application/json"
                onChange={(e) => chooseFile(e.target.files?.[0] || null)}
                className="w-full text-sm border border-gray-200 rounded-lg px-3 py-2 bg-white" />
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            <Input label="Tag every imported contact as (optional)" value={importTag}
              onChange={(e) => setImportTag(e.target.value)} placeholder="e.g. migrated-from-wati" />
            <label className="flex items-center gap-2 text-sm text-gray-700 md:mt-7">
              <input type="checkbox" checked={keepExtraFields} onChange={(e) => setKeepExtraFields(e.target.checked)}
                className="rounded border-gray-300" />
              Keep the other platform&apos;s extra columns as custom fields
            </label>
          </div>

          <div className="flex gap-2">
            <Button variant="outline" icon={<Upload className="w-4 h-4" />} loading={checking} onClick={runPreview}>
              Check file
            </Button>
            {preview && (
              <Button loading={importing} onClick={runImport}>
                Import {preview.valid} contacts
              </Button>
            )}
          </div>

          {preview && (
            <div className="space-y-3 border-t border-gray-100 pt-4">
              <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                {[
                  { label: 'Rows in file', value: preview.rows },
                  { label: 'Usable', value: preview.valid },
                  { label: 'New contacts', value: preview.newContacts },
                  { label: 'Will update', value: preview.updates },
                  { label: 'Skipped (no number)', value: preview.skipped },
                ].map((c) => (
                  <div key={c.label} className="rounded-lg bg-gray-50 px-3 py-2">
                    <p className="text-xs text-gray-500">{c.label}</p>
                    <p className="text-lg font-semibold text-gray-900">{c.value}</p>
                  </div>
                ))}
              </div>

              {!!preview.tags.length && (
                <div>
                  <p className="text-sm font-medium text-gray-700 mb-1">Tags found</p>
                  <div className="flex flex-wrap gap-1.5">
                    {preview.tags.map((t) => <Badge key={t} variant="default">{t}</Badge>)}
                  </div>
                </div>
              )}

              {!!preview.extraFields.length && (
                <p className="text-xs text-gray-500">
                  Extra columns: {preview.extraFields.join(', ')}
                  {keepExtraFields ? ' — these will be saved as custom fields.' : ' — these will be ignored.'}
                </p>
              )}

              {!!preview.sample.length && (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-gray-500 border-b border-gray-100">
                        <th className="py-2 pr-3 font-medium">Name</th>
                        <th className="py-2 pr-3 font-medium">Phone</th>
                        <th className="py-2 pr-3 font-medium">Email</th>
                        <th className="py-2 pr-3 font-medium">Tags</th>
                        <th className="py-2 font-medium">Stage</th>
                      </tr>
                    </thead>
                    <tbody>
                      {preview.sample.map((s) => (
                        <tr key={s.phone} className="border-b border-gray-50">
                          <td className="py-2 pr-3 text-gray-900">{s.name || '—'}</td>
                          <td className="py-2 pr-3 text-gray-600">{s.phone}</td>
                          <td className="py-2 pr-3 text-gray-600">{s.email || '—'}</td>
                          <td className="py-2 pr-3 text-gray-600">{s.tags.join(', ') || '—'}</td>
                          <td className="py-2 text-gray-600">{s.stage || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </Card>

      <Card>
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Take your data out</h2>
        <div className="space-y-4">
          <p className="text-sm text-gray-600">
            Download everything in your workspace so it can be moved to another panel or platform.
          </p>
          {summary && (
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              {[
                { label: 'Contacts', value: summary.contacts },
                { label: 'Tags', value: summary.tags },
                { label: 'Stages', value: summary.stages },
                { label: 'Templates', value: summary.templates },
                { label: 'Quick replies', value: summary.quickReplies },
              ].map((c) => (
                <div key={c.label} className="rounded-lg bg-gray-50 px-3 py-2">
                  <p className="text-xs text-gray-500">{c.label}</p>
                  <p className="text-lg font-semibold text-gray-900">{c.value}</p>
                </div>
              ))}
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" icon={<FileJson className="w-4 h-4" />} loading={exporting === 'json'}
              onClick={() => download('json')}>
              Full export (JSON)
            </Button>
            <Button variant="outline" icon={<FileSpreadsheet className="w-4 h-4" />} loading={exporting === 'csv'}
              onClick={() => download('csv')}>
              Contacts (CSV)
            </Button>
            <span className="text-xs text-gray-400 self-center flex items-center gap-1">
              <Download className="w-3 h-3" /> The JSON file can be imported straight back into any WABA Panel workspace.
            </span>
          </div>
        </div>
      </Card>
    </div>
  );
}

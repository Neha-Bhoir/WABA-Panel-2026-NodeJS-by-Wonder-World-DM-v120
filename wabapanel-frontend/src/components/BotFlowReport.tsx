'use client';
import React, { useEffect, useState } from 'react';
import { FileSpreadsheet, FileText, RefreshCw } from 'lucide-react';
import Modal from '@/components/ui/Modal';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Select from '@/components/ui/Select';
import { botFlowApi } from '@/lib/api';
import toast from 'react-hot-toast';

interface ReportRow {
  phone: string; name: string; flows: string;
  botMessages: number; replies: number; firstAt: string; lastAt: string;
}
interface Report {
  totals: { numbers: number; botMessages: number; replies: number; truncated: boolean };
  flows: { name: string; numbers: number; botMessages: number }[];
  rows: ReportRow[];
}

const ymd = (d: Date) => d.toISOString().slice(0, 10);
const shown = (v: string) => (v ? new Date(v).toLocaleString() : '');

export default function BotFlowReport({
  isOpen, onClose, flows,
}: {
  isOpen: boolean;
  onClose: () => void;
  flows: { _id: string; name: string }[];
}) {
  const [from, setFrom] = useState(ymd(new Date(Date.now() - 29 * 86400000)));
  const [to, setTo] = useState(ymd(new Date()));
  const [flowId, setFlowId] = useState('');
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState('');
  const [report, setReport] = useState<Report | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const res = await botFlowApi.report({ from, to, flowId });
      setReport(res.data.data);
    } catch {
      toast.error('Could not load the report');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { if (isOpen) load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [isOpen]);

  const download = async (format: 'excel' | 'pdf') => {
    setExporting(format);
    try {
      const res = await botFlowApi.reportFile({ from, to, flowId, format });
      const type = format === 'pdf'
        ? 'application/pdf'
        : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      const url = URL.createObjectURL(new Blob([res.data], { type }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `bot-flow-number-report-${from}_to_${to}.${format === 'pdf' ? 'pdf' : 'xlsx'}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error('Export failed');
    } finally {
      setExporting('');
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Bot Flow Report (number-wise)" size="xl">
      <div className="space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
          <Input label="From" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          <Input label="To" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          <Select label="Bot flow" value={flowId} onChange={(e) => setFlowId(e.target.value)}
            options={[{ value: '', label: 'All flows' }, ...flows.map((f) => ({ value: f._id, label: f.name }))]} />
          <Button variant="secondary" icon={<RefreshCw className="w-4 h-4" />} onClick={load} disabled={loading}>
            {loading ? 'Loading…' : 'Apply'}
          </Button>
        </div>

        {report && (
          <>
            <div className="grid grid-cols-3 gap-3">
              <div className="p-3 rounded-lg bg-gray-50 border">
                <p className="text-xs text-gray-500">Numbers</p>
                <p className="text-xl font-semibold">{report.totals.numbers}</p>
              </div>
              <div className="p-3 rounded-lg bg-gray-50 border">
                <p className="text-xs text-gray-500">Bot messages</p>
                <p className="text-xl font-semibold">{report.totals.botMessages}</p>
              </div>
              <div className="p-3 rounded-lg bg-gray-50 border">
                <p className="text-xs text-gray-500">Customer replies</p>
                <p className="text-xl font-semibold">{report.totals.replies}</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button icon={<FileSpreadsheet className="w-4 h-4" />} onClick={() => download('excel')} disabled={!!exporting}>
                {exporting === 'excel' ? 'Preparing…' : 'Export Excel'}
              </Button>
              <Button variant="secondary" icon={<FileText className="w-4 h-4" />} onClick={() => download('pdf')} disabled={!!exporting}>
                {exporting === 'pdf' ? 'Preparing…' : 'Export PDF'}
              </Button>
            </div>

            <div className="max-h-[45vh] overflow-auto border rounded-lg">
              <table className="min-w-full text-sm">
                <thead className="bg-gray-50 sticky top-0">
                  <tr className="text-left text-gray-600">
                    <th className="px-3 py-2">Number</th>
                    <th className="px-3 py-2">Name</th>
                    <th className="px-3 py-2">Bot flows</th>
                    <th className="px-3 py-2 text-right">Bot msgs</th>
                    <th className="px-3 py-2 text-right">Replies</th>
                    <th className="px-3 py-2">First activity</th>
                    <th className="px-3 py-2">Last activity</th>
                  </tr>
                </thead>
                <tbody>
                  {report.rows.map((r) => (
                    <tr key={r.phone} className="border-t">
                      <td className="px-3 py-2 font-medium">{r.phone}</td>
                      <td className="px-3 py-2">{r.name}</td>
                      <td className="px-3 py-2 text-gray-600">{r.flows}</td>
                      <td className="px-3 py-2 text-right">{r.botMessages}</td>
                      <td className="px-3 py-2 text-right">{r.replies}</td>
                      <td className="px-3 py-2 text-gray-500">{shown(r.firstAt)}</td>
                      <td className="px-3 py-2 text-gray-500">{shown(r.lastAt)}</td>
                    </tr>
                  ))}
                  {!report.rows.length && (
                    <tr><td colSpan={7} className="px-3 py-6 text-center text-gray-500">No bot flow activity in this period</td></tr>
                  )}
                </tbody>
              </table>
            </div>

            {report.totals.truncated && (
              <p className="text-xs text-amber-600">Showing the most recent 20,000 numbers — narrow the date range for a smaller report.</p>
            )}
            <p className="text-xs text-gray-500">
              Counts only messages sent by bot flows. Older messages sent before this update are counted in the totals but show a blank flow name.
            </p>
          </>
        )}
      </div>
    </Modal>
  );
}

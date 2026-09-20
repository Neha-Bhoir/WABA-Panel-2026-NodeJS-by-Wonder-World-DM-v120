"use client";
import React, { useState, useEffect } from "react";
import { Activity, Database, Download, Trash2, RefreshCw, AlertTriangle, HeartPulse, Lightbulb, Globe, Cloud } from "lucide-react";
import api, { platformApi } from "@/lib/api";
import toast from "react-hot-toast";

interface Health {
  server: { uptime: number; loadAvg: number[]; totalMem: number; freeMem: number; cpus: number; nodeVersion: string };
  db: { state: string };
  disk: { total: string; used: string; available: string; usedPercent: string } | null;
  pm2: { name: string; status: string; uptime: number; restarts: number; memory: number; cpu: number }[];
}
interface Backup { name: string; size: number; createdAt: string; }
// FEAT-04: off-site backup status (secrets are never returned: masked strings / booleans only)
interface BackupCfg {
  enabled: boolean; target: string; time: string; keepLocal: number; keepRemote: number;
  encryptBackups: boolean; encryptionPassphrase: string; alertEmail: string;
  google: { connected: boolean; clientId: string; clientSecret: string; usesLoginClient: boolean; folderId: string; connectedAt: string | null; redirectUri: string };
  running: boolean; lastRunStartedAt: string | null; lastSuccessAt: string | null;
  lastRun: { status: string; target: string; startedAt: string | null; finishedAt: string | null; sizeBytes: number; remoteFileId: string; error: string };
  stale: boolean;
}
const errMsg = (e: unknown, d: string) => (e as { response?: { data?: { message?: string } } })?.response?.data?.message || d;
interface HealthReport {
  generated: string;
  version: string;
  overall_score: number;
  scores: Record<string, number>;
  metrics: Record<string, string>;
  critical: string[];
  warnings: string[];
  recommendations: string[];
}

const fmtBytes = (n: number) => n > 1e9 ? (n / 1e9).toFixed(2) + " GB" : n > 1e6 ? (n / 1e6).toFixed(1) + " MB" : (n / 1e3).toFixed(0) + " KB";
const fmtUptime = (s: number) => { const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60); return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}m`; };

const scoreColor = (n: number) => n >= 90 ? "text-emerald-600" : n >= 75 ? "text-amber-600" : "text-red-600";
const scoreBar = (n: number) => n >= 90 ? "bg-emerald-500" : n >= 75 ? "bg-amber-500" : "bg-red-500";
const CAT_LABELS: Record<string, string> = { cpu: "CPU", memory: "Memory", disk: "Disk", network: "Network", security: "Security", services: "Services", website: "Website", database: "Database" };
const METRIC_GROUPS: { title: string; keys: [string, string][] }[] = [
  { title: "System", keys: [["sys.hostname", "Hostname"], ["sys.os", "OS"], ["sys.distro", "Distribution"], ["sys.kernel", "Kernel"], ["sys.arch", "Architecture"], ["sys.timezone", "Timezone"], ["sys.time", "Server time"], ["sys.uptime", "Uptime"], ["sys.boot", "Last boot"], ["sys.users", "Logged-in users"], ["env.type", "Environment"], ["env.virtualization", "Virtualization"], ["env.cloud", "Cloud"], ["env.panel", "Control panel"], ["env.hosting", "Hosting"]] },
  { title: "CPU", keys: [["cpu.model", "Model"], ["cpu.vendor", "Vendor"], ["cpu.sockets", "Sockets"], ["cpu.cores", "Cores"], ["cpu.threads", "Threads"], ["cpu.usage", "Usage"], ["cpu.load", "Load avg"], ["cpu.freq", "Frequency"], ["cpu.temp", "Temperature"], ["cpu.top", "Top processes"]] },
  { title: "Memory", keys: [["mem.total", "Total"], ["mem.used", "Used"], ["mem.free", "Free"], ["mem.available", "Available"], ["mem.cached", "Cached"], ["mem.buffers", "Buffers"], ["mem.usage", "Usage"], ["mem.swap_total", "Swap total"], ["mem.swap_used", "Swap used"], ["mem.swap_free", "Swap free"]] },
  { title: "Storage", keys: [["disk.total", "Total"], ["disk.used", "Used"], ["disk.free", "Free"], ["disk.usage", "Usage"], ["disk.worst_pct", "Worst mount"], ["disk.inodes", "Inodes"], ["disk.type", "Type"], ["disk.smart", "SMART"], ["disk.raid", "RAID"], ["disk.io", "I/O"], ["disk.mounts", "Mounts"]] },
  { title: "Network", keys: [["net.public_ip", "Public IP"], ["net.private_ip", "Private IP"], ["net.isp", "ISP"], ["net.gateway", "Gateway"], ["net.dns", "DNS"], ["net.connections", "Active conns"], ["net.listen", "Listening ports"], ["net.ping", "Ping"], ["net.loss", "Packet loss"], ["net.speed", "Speed"]] },
  { title: "Security", keys: [["sec.firewall", "Firewall"], ["sec.fail2ban", "Fail2Ban"], ["sec.mac", "SELinux/AppArmor"], ["sec.ssh_port", "SSH port"], ["sec.root_login", "Root login"], ["sec.failed_logins", "Failed SSH (24h)"], ["sec.world_writable", "World-writable"]] },
  { title: "Services", keys: [["svc.report", "Detected"], ["svc.installed", "Installed"], ["svc.down", "Down"], ["svc.node", "Node.js"]] },
  { title: "Software", keys: [["sw.php", "PHP"], ["sw.python", "Python"], ["sw.node", "Node.js"], ["sw.java", "Java"], ["sw.docker", "Docker"], ["sw.git", "Git"], ["sw.composer", "Composer"], ["sw.npm", "npm"]] },
  { title: "Databases", keys: [["db.report", "Status"]] },
  { title: "Containers", keys: [["docker.running", "Running"], ["docker.stopped", "Stopped"], ["docker.images", "Images"], ["docker.volumes", "Volumes"], ["docker.unhealthy", "Unhealthy"], ["k8s.nodes", "K8s nodes"], ["k8s.pods", "K8s pods"]] },
  { title: "Recent Log Errors", keys: [["log.system", "System"], ["log.kernel", "Kernel"], ["log.disk", "Disk"], ["log.nginx", "Nginx"], ["log.apache", "Apache"]] },
];
const hasVal = (v?: string) => !!v && v !== "n/a" && !/^n\/a\b/.test(v) && v.trim() !== "";

// Plain-language meaning + fix for the scanner's findings, so an admin knows whether
// a warning needs action on the server or can be ignored.
const ISSUE_HELP: { match: RegExp; help: string }[] = [
  { match: /no active firewall/i, help: "Server has no firewall enabled. Ask your hosting/server admin to enable UFW or firewalld and allow only ports 22, 80 and 443." },
  { match: /PermitRootLogin/i, help: "SSH allows direct root login. Create a sudo user, then set PermitRootLogin no in /etc/ssh/sshd_config and restart sshd." },
  { match: /failed SSH logins/i, help: "Brute-force attempts on SSH. Install fail2ban and/or move SSH to a non-standard port — the panel itself is unaffected." },
  { match: /world-writable/i, help: "Some files are writable by everyone. Tighten them with chmod o-w on the listed paths." },
  { match: /swap usage high/i, help: "The server is swapping, which makes everything slow. Add RAM or increase the swap file." },
  { match: /memory usage high/i, help: "RAM is nearly full. Restart heavy PM2 processes or upgrade the plan; long-running Node processes usually cause it." },
  { match: /cpu usage high|high load avg/i, help: "CPU is saturated — usually a big broadcast or a backup running. Check the top processes below before upgrading the plan." },
  { match: /disk usage high/i, help: "Disk is filling up. Clear old backups (below), rotate PM2 logs (pm2 flush) and delete unused uploads." },
  { match: /disk\/io errors/i, help: "Kernel reported disk errors — raise a ticket with your hosting provider, data loss is possible." },
  { match: /service .* is not running/i, help: "A system service is stopped. If it is a service the panel does not use (e.g. apache, redis) it can be ignored; otherwise start it with systemctl start <name>." },
  { match: /redis installed but not responding/i, help: "Redis is installed but down. The panel works without it; either start Redis or uninstall it to clear this warning." },
  { match: /ssl for .* expires/i, help: "HTTPS certificate is expiring. Renew it (certbot renew) — otherwise browsers and WhatsApp webhooks will start failing." },
  { match: /packet loss|no private ip/i, help: "Network check could not complete fully. Harmless on most cloud VMs unless the panel is also slow." },
  { match: /curl missing/i, help: "Install curl on the server so the scanner can monitor the site's uptime and SSL." },
  { match: /unhealthy docker/i, help: "A Docker container is unhealthy. Only relevant if you run other apps on this server — the panel does not use Docker." },
];
const issueHelp = (text: string) => ISSUE_HELP.find(i => i.match.test(text))?.help || "";

export default function AdminSystemPage() {
  const [health, setHealth] = useState<Health | null>(null);
  const [backups, setBackups] = useState<Backup[]>([]);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [report, setReport] = useState<HealthReport | null>(null);
  const [repLoading, setRepLoading] = useState(true);
  const [repErr, setRepErr] = useState("");
  const [bcfg, setBcfg] = useState<BackupCfg | null>(null);
  const [bform, setBform] = useState({ enabled: false, time: "02:30", keepLocal: "10", keepRemote: "14", encryptBackups: false, encryptionPassphrase: "", alertEmail: "", clientId: "", clientSecret: "" });
  const [savingB, setSavingB] = useState(false);

  const loadBackup = () => api.get("/platform/admin/backup/settings").then(r => {
    const d: BackupCfg = r.data.data;
    setBcfg(d);
    setBform({ enabled: d.enabled && d.target === "gdrive", time: d.time || "02:30", keepLocal: String(d.keepLocal ?? 10), keepRemote: String(d.keepRemote ?? 14), encryptBackups: !!d.encryptBackups, encryptionPassphrase: "", alertEmail: d.alertEmail || "", clientId: d.google.clientId || "", clientSecret: "" });
  }).catch(() => {});

  const load = () => {
    loadBackup();
    Promise.all([
      platformApi.adminHealth().then(r => setHealth(r.data.data)).catch(() => {}),
      platformApi.adminBackups().then(r => setBackups(r.data.data || [])).catch(() => {}),
    ]).finally(() => setLoading(false));
  };

  const loadReport = (force = false) => {
    setRepLoading(true); setRepErr("");
    platformApi.adminHealthReport(force)
      .then(r => setReport(r.data.data))
      .catch((e: unknown) => setRepErr((e as { response?: { data?: { message?: string } } })?.response?.data?.message || "Health scan failed"))
      .finally(() => setRepLoading(false));
  };

  useEffect(() => { load(); loadReport(false); }, []);

  // Result of the Google OAuth round trip (the callback redirects back here).
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const d = q.get("drive");
    if (d === "connected") toast.success("Google Drive connected");
    else if (d === "error") toast.error(q.get("message") || "Google Drive connection failed");
    if (d) window.history.replaceState(null, "", window.location.pathname);
  }, []);

  const saveBackupCfg = async () => {
    setSavingB(true);
    try {
      await api.put("/platform/admin/backup/settings", {
        enabled: bform.enabled, target: bform.enabled ? "gdrive" : "local", time: bform.time,
        keepLocal: Number(bform.keepLocal), keepRemote: Number(bform.keepRemote), alertEmail: bform.alertEmail,
        encryptBackups: bform.encryptBackups, encryptionPassphrase: bform.encryptionPassphrase,
        clientId: bform.clientId, clientSecret: bform.clientSecret,
      });
      toast.success("Backup settings saved"); loadBackup();
    } catch (e: unknown) { toast.error(errMsg(e, "Save failed")); }
    finally { setSavingB(false); }
  };

  const connectDrive = async () => {
    try { const r = await api.post("/platform/admin/backup/google/connect"); window.location.assign(r.data.data.url); }
    catch (e: unknown) { toast.error(errMsg(e, "Could not start Google sign-in")); }
  };

  const disconnectDrive = async () => {
    if (!confirm("Disconnect Google Drive? Existing files in Drive are kept.")) return;
    try { await api.post("/platform/admin/backup/google/disconnect"); toast.success("Disconnected"); loadBackup(); }
    catch (e: unknown) { toast.error(errMsg(e, "Failed")); }
  };

  const runBackup = async () => {
    setRunning(true);
    try { const r = await platformApi.adminRunBackup(); toast.success(r.data.message || "Backup created"); load(); }
    catch (e: unknown) { toast.error((e as { response?: { data?: { message?: string } } })?.response?.data?.message || "Backup failed"); }
    finally { setRunning(false); }
  };

  const download = async (name: string) => {
    try {
      const r = await platformApi.adminDownloadBackup(name);
      const url = URL.createObjectURL(r.data);
      const a = document.createElement("a"); a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url);
    } catch { toast.error("Download failed"); }
  };

  const removeBackup = async (name: string) => {
    if (!confirm("Delete this backup?")) return;
    try { await platformApi.adminDeleteBackup(name); toast.success("Deleted"); load(); } catch { toast.error("Failed"); }
  };

  const memUsedPct = health ? Math.round(((health.server.totalMem - health.server.freeMem) / health.server.totalMem) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-bold text-gray-900">System Health</h1><p className="text-sm text-gray-500 mt-1">Server status and database backups</p></div>
        <button onClick={load} className="inline-flex items-center gap-2 px-3 py-2 border rounded-lg text-sm text-gray-600 hover:bg-gray-50"><RefreshCw className="w-4 h-4" /> Refresh</button>
      </div>

      {/* Comprehensive server health report */}
      <div className="bg-white rounded-xl border overflow-hidden">
        <div className="px-4 py-3 border-b bg-gray-50 flex items-center justify-between">
          <div className="flex items-center gap-2"><HeartPulse className="w-4 h-4 text-emerald-600" /><h2 className="text-sm font-semibold text-gray-800">Server Health Report</h2>{report && <span className="text-xs text-gray-400">generated {report.generated}</span>}</div>
          <button onClick={() => loadReport(true)} disabled={repLoading} className="inline-flex items-center gap-2 px-3 py-1.5 border rounded-lg text-xs text-gray-600 hover:bg-gray-50 disabled:opacity-50"><RefreshCw className={`w-3.5 h-3.5 ${repLoading ? "animate-spin" : ""}`} /> {repLoading ? "Scanning..." : "Re-scan"}</button>
        </div>

        {repLoading && !report ? (
          <div className="text-center py-10 text-gray-400 text-sm">Running health scan… (this can take ~15s)</div>
        ) : repErr && !report ? (
          <div className="text-center py-10 text-red-500 text-sm">{repErr}</div>
        ) : report ? (
          <div className="p-4 space-y-5">
            {/* Overall score + category scores */}
            <div className="flex flex-col md:flex-row gap-5 items-center">
              <div className="flex flex-col items-center justify-center shrink-0 w-40 h-40 rounded-full border-8 border-gray-100">
                <span className={`text-4xl font-extrabold ${scoreColor(report.overall_score)}`}>{report.overall_score}</span>
                <span className="text-xs text-gray-400 mt-1">/ 100</span>
                <span className={`text-xs font-medium mt-1 ${scoreColor(report.overall_score)}`}>{report.overall_score >= 90 ? "HEALTHY" : report.overall_score >= 75 ? "WARNING" : "CRITICAL"}</span>
              </div>
              <div className="flex-1 w-full grid grid-cols-2 sm:grid-cols-4 gap-3">
                {Object.keys(CAT_LABELS).map(k => (
                  <div key={k} className="border rounded-lg p-3">
                    <div className="flex items-center justify-between"><span className="text-xs text-gray-500">{CAT_LABELS[k]}</span><span className={`text-sm font-bold ${scoreColor(report.scores[k] ?? 0)}`}>{report.scores[k] ?? "—"}</span></div>
                    <div className="mt-2 h-1.5 bg-gray-100 rounded-full overflow-hidden"><div className={`h-full rounded-full ${scoreBar(report.scores[k] ?? 0)}`} style={{ width: `${report.scores[k] ?? 0}%` }} /></div>
                  </div>
                ))}
              </div>
            </div>

            {/* Critical + warnings */}
            {(report.critical.length > 0 || report.warnings.length > 0) && (
              <div className="grid md:grid-cols-2 gap-4">
                <div className="border border-red-200 rounded-lg p-3 bg-red-50/40">
                  <p className="text-xs font-semibold text-red-700 flex items-center gap-1.5 mb-2"><AlertTriangle className="w-3.5 h-3.5" /> Critical Issues ({report.critical.length})</p>
                  {report.critical.length === 0 ? <p className="text-xs text-gray-400">None</p> : <ul className="space-y-1.5">{report.critical.map((c, i) => <li key={i} className="text-xs text-red-700">• {c}{issueHelp(c) && <span className="block text-[11px] text-gray-600 mt-0.5 ml-2">{issueHelp(c)}</span>}</li>)}</ul>}
                </div>
                <div className="border border-amber-200 rounded-lg p-3 bg-amber-50/40">
                  <p className="text-xs font-semibold text-amber-700 flex items-center gap-1.5 mb-2"><AlertTriangle className="w-3.5 h-3.5" /> Warnings ({report.warnings.length})</p>
                  {report.warnings.length === 0 ? <p className="text-xs text-gray-400">None</p> : <ul className="space-y-1.5">{report.warnings.map((w, i) => <li key={i} className="text-xs text-amber-700">• {w}{issueHelp(w) && <span className="block text-[11px] text-gray-600 mt-0.5 ml-2">{issueHelp(w)}</span>}</li>)}</ul>}
                </div>
              </div>
            )}

            {/* Recommendations */}
            {report.recommendations.length > 0 && (
              <div className="border rounded-lg p-3">
                <p className="text-xs font-semibold text-gray-700 flex items-center gap-1.5 mb-2"><Lightbulb className="w-3.5 h-3.5 text-emerald-600" /> Recommendations</p>
                <ul className="space-y-1.5">{report.recommendations.map((r, i) => <li key={i} className="text-xs text-gray-600 leading-relaxed">• {r}</li>)}</ul>
              </div>
            )}

            {/* Websites */}
            {(() => {
              const rows = Object.keys(report.metrics).filter(k => /^web\.row\.\d+$/.test(k)).sort().map(k => report.metrics[k].split("|"));
              if (rows.length === 0) return null;
              return (
                <div className="border rounded-lg overflow-x-auto">
                  <p className="text-xs font-semibold text-gray-700 flex items-center gap-1.5 px-3 py-2 border-b bg-gray-50"><Globe className="w-3.5 h-3.5 text-emerald-600" /> Websites</p>
                  <table className="w-full text-xs">
                    <thead className="bg-gray-50 border-b text-gray-500"><tr><th className="text-left px-3 py-1.5">URL</th><th className="text-left px-3 py-1.5">HTTP</th><th className="text-left px-3 py-1.5">Response</th><th className="text-left px-3 py-1.5">SSL expiry</th><th className="text-left px-3 py-1.5">Issuer</th><th className="text-left px-3 py-1.5">CDN</th></tr></thead>
                    <tbody className="divide-y">
                      {rows.map((c, i) => (
                        <tr key={i}>
                          <td className="px-3 py-1.5 font-medium break-all">{c[0]}</td>
                          <td className="px-3 py-1.5"><span className={/^2|3/.test(c[1]) ? "text-emerald-600" : "text-red-600"}>{c[1]}</span></td>
                          <td className="px-3 py-1.5 text-gray-600">{c[2]}</td>
                          <td className="px-3 py-1.5 text-gray-600">{c[3] && c[3] !== "n/a" ? `${c[3]} days` : "—"}</td>
                          <td className="px-3 py-1.5 text-gray-600">{c[4] || "—"}</td>
                          <td className="px-3 py-1.5 text-gray-600">{c[5] && c[5] !== "none" ? c[5] : "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            })()}

            {/* Detailed metrics */}
            <div className="grid md:grid-cols-2 gap-4">
              {METRIC_GROUPS.map(g => {
                const rows = g.keys.filter(([k]) => hasVal(report.metrics[k]));
                if (rows.length === 0) return null;
                return (
                  <div key={g.title} className="border rounded-lg overflow-hidden">
                    <p className="text-xs font-semibold text-gray-700 px-3 py-2 border-b bg-gray-50">{g.title}</p>
                    <div className="divide-y">
                      {rows.map(([k, label]) => (
                        <div key={k} className="px-3 py-1.5 flex gap-3 text-xs">
                          <span className="text-gray-500 w-32 shrink-0">{label}</span>
                          <span className="text-gray-800 break-all whitespace-pre-wrap flex-1">{report.metrics[k]}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>

      {loading ? <div className="text-center py-10 text-gray-400 text-sm">Loading...</div> : (
        <>
          {/* Health cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-white rounded-xl border p-4"><p className="text-xs text-gray-500">Server Uptime</p><p className="text-lg font-bold text-gray-900 mt-1">{health ? fmtUptime(health.server.uptime) : "—"}</p><p className="text-xs text-gray-400">Node {health?.server.nodeVersion}</p></div>
            <div className="bg-white rounded-xl border p-4"><p className="text-xs text-gray-500">Memory</p><p className="text-lg font-bold text-gray-900 mt-1">{memUsedPct}% used</p><p className="text-xs text-gray-400">{health ? fmtBytes(health.server.totalMem - health.server.freeMem) + " / " + fmtBytes(health.server.totalMem) : ""}</p></div>
            <div className="bg-white rounded-xl border p-4"><p className="text-xs text-gray-500">Disk</p><p className="text-lg font-bold text-gray-900 mt-1">{health?.disk?.usedPercent || "—"} used</p><p className="text-xs text-gray-400">{health?.disk ? `${health.disk.used} / ${health.disk.total} (${health.disk.available} free)` : ""}</p></div>
            <div className="bg-white rounded-xl border p-4"><p className="text-xs text-gray-500">Database</p><p className={`text-lg font-bold mt-1 ${health?.db.state === "connected" ? "text-emerald-600" : "text-red-600"}`}>{health?.db.state || "—"}</p><p className="text-xs text-gray-400">MongoDB</p></div>
          </div>

          {/* PM2 processes */}
          <div className="bg-white rounded-xl border overflow-hidden">
            <div className="px-4 py-3 border-b bg-gray-50 flex items-center gap-2"><Activity className="w-4 h-4 text-emerald-600" /><h2 className="text-sm font-semibold text-gray-800">Processes</h2></div>
            {(health?.pm2 || []).length === 0 ? <p className="text-sm text-gray-400 p-4">Process information unavailable</p> : (
              <div className="overflow-x-auto"><table className="w-full text-sm">
                <thead className="bg-gray-50 border-b"><tr><th className="text-left px-4 py-2 font-medium text-gray-600">Name</th><th className="text-left px-4 py-2 font-medium text-gray-600">Status</th><th className="text-left px-4 py-2 font-medium text-gray-600">Uptime</th><th className="text-left px-4 py-2 font-medium text-gray-600">Restarts</th><th className="text-left px-4 py-2 font-medium text-gray-600">Memory</th><th className="text-left px-4 py-2 font-medium text-gray-600">CPU</th></tr></thead>
                <tbody className="divide-y">
                  {health!.pm2.map(p => (
                    <tr key={p.name}>
                      <td className="px-4 py-2 font-medium">{p.name}</td>
                      <td className="px-4 py-2"><span className={`px-2 py-0.5 rounded-full text-xs font-medium ${p.status === "online" ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700"}`}>{p.status}</span></td>
                      <td className="px-4 py-2 text-gray-600">{p.uptime ? fmtUptime((Date.now() - p.uptime) / 1000) : "—"}</td>
                      <td className="px-4 py-2 text-gray-600">{p.restarts}</td>
                      <td className="px-4 py-2 text-gray-600">{p.memory ? fmtBytes(p.memory) : "—"}</td>
                      <td className="px-4 py-2 text-gray-600">{p.cpu}%</td>
                    </tr>
                  ))}
                </tbody>
              </table></div>
            )}
          </div>

          {/* Backups */}
          <div className="bg-white rounded-xl border overflow-hidden">
            <div className="px-4 py-3 border-b bg-gray-50 flex items-center justify-between">
              <div className="flex items-center gap-2"><Database className="w-4 h-4 text-emerald-600" /><h2 className="text-sm font-semibold text-gray-800">Database Backups</h2><span className="text-xs text-gray-400">(auto daily{bcfg ? ` at ${bcfg.time}, last ${bcfg.keepLocal} kept` : ""})</span></div>
              <button onClick={runBackup} disabled={running} className="px-3 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-medium hover:bg-emerald-700 disabled:opacity-50">{running ? "Running..." : "Backup Now"}</button>
            </div>
            {backups.length === 0 ? <p className="text-sm text-gray-400 p-4">No backups yet — click &quot;Backup Now&quot; to create the first one</p> : (
              <div className="divide-y">
                {backups.map(b => (
                  <div key={b.name} className="px-4 py-2.5 flex items-center justify-between">
                    <div><p className="text-sm font-medium text-gray-800">{b.name}</p><p className="text-xs text-gray-400">{fmtBytes(b.size)} · {new Date(b.createdAt).toLocaleString()}</p></div>
                    <div className="flex items-center gap-3">
                      <button onClick={() => download(b.name)} className="text-gray-500 hover:text-emerald-600"><Download className="w-4 h-4" /></button>
                      <button onClick={() => removeBackup(b.name)} className="text-gray-400 hover:text-red-600"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Off-site backup to Google Drive (FEAT-04) */}
          {bcfg && (
            <div className="bg-white rounded-xl border overflow-hidden">
              <div className="px-4 py-3 border-b bg-gray-50 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2"><Cloud className="w-4 h-4 text-emerald-600" /><h2 className="text-sm font-semibold text-gray-800">Off-site Backup (Google Drive)</h2></div>
                <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${bcfg.running ? "bg-blue-100 text-blue-700" : bcfg.stale ? "bg-red-100 text-red-700" : "bg-emerald-100 text-emerald-700"}`}>
                  {bcfg.running ? "Backup running…" : bcfg.stale ? "No successful backup in the last 26h" : "Healthy"}
                </span>
              </div>
              <div className="p-4 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                  <div><p className="text-xs text-gray-500">Last successful backup</p><p className="font-medium text-gray-800">{bcfg.lastSuccessAt ? new Date(bcfg.lastSuccessAt).toLocaleString() : "Never"}</p></div>
                  <div>
                    <p className="text-xs text-gray-500">Last run</p>
                    <p className={`font-medium ${bcfg.lastRun.status === "failed" ? "text-red-600" : "text-gray-800"}`}>{bcfg.lastRun.status || "—"}{bcfg.lastRun.target ? ` · ${bcfg.lastRun.target === "gdrive" ? "Google Drive" : "local only"}` : ""}{bcfg.lastRun.sizeBytes ? ` · ${fmtBytes(bcfg.lastRun.sizeBytes)}` : ""}</p>
                    {bcfg.lastRun.error && <p className="text-xs text-red-600 break-words">{bcfg.lastRun.error}</p>}
                  </div>
                  <div><p className="text-xs text-gray-500">Google Drive</p><p className={`font-medium ${bcfg.google.connected ? "text-emerald-600" : "text-gray-500"}`}>{bcfg.google.connected ? `Connected${bcfg.google.connectedAt ? " · " + new Date(bcfg.google.connectedAt).toLocaleDateString() : ""}` : "Not connected"}</p></div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <label className="flex items-center gap-2 text-sm md:col-span-3"><input type="checkbox" checked={bform.enabled} onChange={e => setBform({ ...bform, enabled: e.target.checked })} className="rounded text-emerald-600" /> Upload every backup to Google Drive</label>
                  <div><label className="text-xs text-gray-500 block mb-1">Daily backup time (server time)</label><input type="time" value={bform.time} onChange={e => setBform({ ...bform, time: e.target.value })} className="w-full border rounded-lg px-3 py-2 text-sm" /></div>
                  <div><label className="text-xs text-gray-500 block mb-1">Keep on this server</label><input type="number" min={1} max={365} value={bform.keepLocal} onChange={e => setBform({ ...bform, keepLocal: e.target.value })} className="w-full border rounded-lg px-3 py-2 text-sm" /></div>
                  <div><label className="text-xs text-gray-500 block mb-1">Keep in Google Drive</label><input type="number" min={1} max={365} value={bform.keepRemote} onChange={e => setBform({ ...bform, keepRemote: e.target.value })} className="w-full border rounded-lg px-3 py-2 text-sm" /></div>
                  <div><label className="text-xs text-gray-500 block mb-1">Google OAuth Client ID</label><input value={bform.clientId} onChange={e => setBform({ ...bform, clientId: e.target.value })} placeholder={bcfg.google.usesLoginClient ? "Using the Google Login client" : "xxxx.apps.googleusercontent.com"} className="w-full border rounded-lg px-3 py-2 text-sm" /></div>
                  <div><label className="text-xs text-gray-500 block mb-1">Client Secret</label><input type="password" autoComplete="new-password" value={bform.clientSecret} onChange={e => setBform({ ...bform, clientSecret: e.target.value })} placeholder={bcfg.google.clientSecret || "Client secret"} className="w-full border rounded-lg px-3 py-2 text-sm" /></div>
                  <div><label className="text-xs text-gray-500 block mb-1">Failure alert email (default: super admins)</label><input type="email" value={bform.alertEmail} onChange={e => setBform({ ...bform, alertEmail: e.target.value })} className="w-full border rounded-lg px-3 py-2 text-sm" /></div>
                  <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={bform.encryptBackups} onChange={e => setBform({ ...bform, encryptBackups: e.target.checked })} className="rounded text-emerald-600" /> Encrypt the Drive copy (AES-256)</label>
                  <div className="md:col-span-2"><label className="text-xs text-gray-500 block mb-1">Encryption passphrase (keep it safe — needed to restore)</label><input type="password" autoComplete="new-password" value={bform.encryptionPassphrase} onChange={e => setBform({ ...bform, encryptionPassphrase: e.target.value })} placeholder={bcfg.encryptionPassphrase ? "•••• (unchanged)" : "At least 8 characters"} className="w-full border rounded-lg px-3 py-2 text-sm" /></div>
                </div>
                <p className="text-xs text-gray-500">Authorized redirect URI for your Google Cloud OAuth client: <code className="break-all bg-gray-100 px-1 rounded">{bcfg.google.redirectUri}</code>. Publish the consent screen (in &quot;Testing&quot; Google expires the connection after 7 days).</p>
                <div className="flex flex-wrap gap-2">
                  <button onClick={saveBackupCfg} disabled={savingB} className="px-3 py-2 bg-emerald-600 text-white rounded-lg text-sm font-medium hover:bg-emerald-700 disabled:opacity-50 whitespace-nowrap">{savingB ? "Saving..." : "Save settings"}</button>
                  {bcfg.google.connected
                    ? <button onClick={disconnectDrive} className="px-3 py-2 border rounded-lg text-sm text-red-600 hover:bg-red-50 whitespace-nowrap">Disconnect Google Drive</button>
                    : <button onClick={connectDrive} className="px-3 py-2 border rounded-lg text-sm text-gray-700 hover:bg-gray-50 whitespace-nowrap">Connect Google Drive</button>}
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

import { useEffect, useState } from "react";
import { Copy, Download, Link2, RefreshCw } from "lucide-react";
import { Button } from "../../components/ui/button";
import { FormInput } from "../../components/FormComponents";
import Breadcrumb from "../../shared/services/Breadcrumb";
import { getRequest, postRequest } from "../../shared/services/Apiservice";
import { ToastError, ToastSuccess } from "../../shared/services/ToastMsg";

type LinkRow = { token: string; url: string; createdAt: string; expiresAt: string; usedAt?: string | null; status: string };
const saveCsv = (blob: Blob) => { const url = URL.createObjectURL(blob); const a = document.createElement("a"); a.href = url; a.download = "employee-onboarding-links.csv"; a.click(); URL.revokeObjectURL(url); };
export default function OnboardingLinks() {
  const [rows, setRows] = useState<LinkRow[]>([]); const [count, setCount] = useState("1"); const [hours, setHours] = useState("24"); const [busy, setBusy] = useState(false);
  const load = () => getRequest("OnboardingLinks").then(r => setRows(r.data || [])).catch(() => ToastError("Could not load onboarding links"));
  useEffect(() => { load(); }, []);
  const generate = async () => { const n = Number(count), h = Number(hours); if (!Number.isInteger(n) || n < 1 || n > 500 || !Number.isInteger(h) || h < 1 || h > 720) return ToastError("Enter 1–500 links and a validity of 1–720 hours."); setBusy(true); try { const r = await postRequest("OnboardingLinks/Generate", { count: n, validHours: h }); setRows([...r.data, ...rows]); ToastSuccess(`${n} one-use link${n === 1 ? "" : "s"} generated`); } catch (e: any) { ToastError(e.response?.data?.message || "Could not generate links"); } finally { setBusy(false); } };
  const copy = async (url: string) => { try { await navigator.clipboard.writeText(url); ToastSuccess("Link copied"); } catch { ToastError("Could not copy link"); } };
  const download = async () => { try { const r = await getRequest("OnboardingLinks/Download", null, true); saveCsv(new Blob([r.data], { type: "text/csv" })); } catch { ToastError("Could not download links"); } };
  return <div className="page-container"><div className="page-header"><div><Breadcrumb icon={<Link2 size={13} />} items={[{ label: "Onboarding" }, { label: "Form links" }]} /><h1 className="page-title">Employee form links</h1><p className="page-subtitle">Create individual, single-use employee onboarding links with a set expiry.</p></div><Button className="btn btn-outline" onClick={load}><RefreshCw size={15} /> Refresh</Button></div>
    <section className="card p-5 mb-5"><h2 className="card-title mb-3">Generate links</h2><div className="fc-row fc-row-2"><FormInput label="Number of links" type="number" min="1" max="500" value={count} onChange={e => setCount(e.target.value)} hint="Generate one link per employee." /><FormInput label="Validity (hours)" type="number" min="1" max="720" value={hours} onChange={e => setHours(e.target.value)} hint="For example, 6 or 24 hours." /></div><Button className="btn btn-primary mt-3" disabled={busy} onClick={generate}><Link2 size={15} /> Generate</Button></section>
    <section className="card"><div className="card-header"><h2 className="card-title">Generated links</h2><Button className="btn btn-outline" onClick={download}><Download size={15} /> Download CSV</Button></div><div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr><th className="p-3 text-left">Link</th><th className="p-3 text-left">Expires</th><th className="p-3 text-left">Status</th><th className="p-3 text-right">Action</th></tr></thead><tbody>{rows.map(x => <tr className="border-t border-border" key={x.token}><td className="p-3 max-w-[360px] truncate" title={x.url}>{x.url}</td><td className="p-3">{new Date(x.expiresAt).toLocaleString()}</td><td className="p-3"><span className={`badge ${x.status === "Active" ? "badge-green" : x.status === "Used" ? "badge-blue" : "badge-yellow"}`}>{x.status}</span></td><td className="p-3 text-right"><Button variant="ghost" className="icon-btn" aria-label="Copy link" disabled={x.status !== "Active"} onClick={() => copy(x.url)}><Copy size={15} /></Button></td></tr>)}{rows.length === 0 && <tr><td className="p-5 text-muted-foreground" colSpan={4}>No links generated yet.</td></tr>}</tbody></table></div></section>
  </div>;
}

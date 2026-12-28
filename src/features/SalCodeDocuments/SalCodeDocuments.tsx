import { useEffect, useState } from "react";
import { ClipboardList, Download, Eye, FilePlus2, FileText, MessageSquarePlus, NotebookPen, Pencil, Plus, RefreshCw, Trash2, Upload, X } from "lucide-react";
import { Button } from "../../components/ui/button";
import { FormInput, FormTextarea } from "../../components/FormComponents";
import ProTable, { StatusChip } from "../../components/ProTable";
import WorkflowDialog from "../../components/WorkflowDialog";
import Breadcrumb from "../../shared/services/Breadcrumb";
import { deleteRequest, getRequest, postRequest, putRequest } from "../../shared/services/Apiservice";
import { getCookie } from "../../auth/Cookies";
import { ToastError, ToastSuccess } from "../../shared/services/ToastMsg";

const EMPTY_CODE = { code: "", isActive: true };

export default function SalCodeDocuments() {
  const role = getCookie("role");
  const canManage = role === "Admin" || role === "Manager";
  const [codes, setCodes] = useState<any[]>([]);
  const [selected, setSelected] = useState<any>(null);
  const [detail, setDetail] = useState<any>(null);
  const [codeForm, setCodeForm] = useState(EMPTY_CODE);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [codeDialogOpen, setCodeDialogOpen] = useState(false);
  const [detailDialogOpen, setDetailDialogOpen] = useState(false);
  const [activeDetailSection, setActiveDetailSection] = useState("notes");
  const [note, setNote] = useState("");
  const [comment, setComment] = useState("");
  const [reqTitle, setReqTitle] = useState("");
  const [reqDetails, setReqDetails] = useState("");
  const [critical, setCritical] = useState(false);
  const [docTitle, setDocTitle] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [docCritical, setDocCritical] = useState(false);
  const [busy, setBusy] = useState(false);

  const loadCodes = () => getRequest("SalCodeDocuments").then(r => setCodes(r.data || [])).catch(() => ToastError("Could not load SAL codes"));
  const loadDetails = async (row: any) => {
    const result = await getRequest(`SalCodeDocuments/${row.salCodeId}`);
    setSelected(row);
    setDetail(result.data);
  };
  useEffect(() => { void loadCodes(); }, []);

  const run = async (fn: () => Promise<any>, success: string) => {
    setBusy(true);
    try {
      await fn();
      ToastSuccess(success);
      await loadCodes();
      if (selected) await loadDetails(selected);
    } catch (e: any) { ToastError(e.response?.data?.message || "Could not save changes"); }
    finally { setBusy(false); }
  };
  const openCreate = () => { setEditingId(null); setCodeForm(EMPTY_CODE); setCodeDialogOpen(true); };
  const openEdit = (row: any) => { setEditingId(row.salCodeId); setCodeForm({ code: row.code, isActive: row.isActive }); setCodeDialogOpen(true); };
  const closeCodeDialog = () => { setCodeDialogOpen(false); setEditingId(null); setCodeForm(EMPTY_CODE); };
  const saveCode = async () => {
    const value = codeForm.code.trim();
    if (!value) return ToastError("Enter a SAL code.");
    setBusy(true);
    try {
      if (editingId) await putRequest(`SalCodeDocuments/${editingId}`, { code: value, isActive: codeForm.isActive });
      else await postRequest("SalCodeDocuments", { code: value, isActive: true });
      closeCodeDialog();
      await loadCodes();
      if (selected) await loadDetails(selected);
      ToastSuccess(editingId ? "SAL code updated" : "SAL code created");
    } catch (e: any) { ToastError(e.response?.data?.message || "Could not save the SAL code"); }
    finally { setBusy(false); }
  };
  const removeCode = (row: any) => {
    if (!window.confirm(`Delete SAL code ${row.code} and all its related notes, comments, requirements and documents?`)) return;
    setSelected(null); setDetail(null); setDetailDialogOpen(false);
    void run(() => deleteRequest(`SalCodeDocuments/${row.salCodeId}`), "SAL code and related items deleted");
  };

  const addText = (kind: "Notes" | "Comments", value: string, clear: (s: string) => void) => {
    if (!value.trim()) return ToastError(`Enter a ${kind === "Notes" ? "note" : "comment"}.`);
    void run(() => postRequest(`SalCodeDocuments/${selected.salCodeId}/${kind}`, { text: value.trim() }), `${kind.slice(0, -1)} saved`).then(() => clear(""));
  };
  const addRequirement = () => {
    if (!reqTitle.trim()) return ToastError("Enter a requirement title.");
    void run(() => postRequest(`SalCodeDocuments/${selected.salCodeId}/Requirements`, { title: reqTitle.trim(), details: reqDetails.trim() || null, isCritical: critical }), "Requirement saved").then(() => { setReqTitle(""); setReqDetails(""); setCritical(false); });
  };
  const upload = () => {
    if (!docTitle.trim() || !file) return ToastError("Enter a document title and select a file.");
    const fd = new FormData(); fd.append("title", docTitle.trim()); fd.append("isCritical", String(docCritical)); fd.append("file", file);
    void run(() => postRequest(`SalCodeDocuments/${selected.salCodeId}/Documents`, fd), "Document uploaded").then(() => { setDocTitle(""); setFile(null); setDocCritical(false); });
  };
  const download = async (doc: any) => {
    try {
      const result = await getRequest(`SalCodeDocuments/Documents/${doc.documentId}/Download`, null, true);
      const url = URL.createObjectURL(new Blob([result.data], { type: result.headers["content-type"] || doc.contentType }));
      const anchor = document.createElement("a"); anchor.href = url; anchor.download = doc.fileName; anchor.click(); URL.revokeObjectURL(url);
    } catch { ToastError("Download failed"); }
  };
  const deleteDoc = (doc: any) => {
    if (window.confirm("Delete this document?")) void run(() => deleteRequest(`SalCodeDocuments/Documents/${doc.documentId}`), "Document deleted");
  };
  const deleteRelatedItem = (kind: "Notes" | "Comments" | "Requirements", item: any) => {
    const id = kind === "Requirements" ? item.requirementId : item.noteId;
    const label = kind === "Notes" ? "note" : kind === "Comments" ? "comment" : "site requirement";
    if (window.confirm(`Delete this ${label}?`)) {
      void run(() => deleteRequest(`SalCodeDocuments/${kind}/${id}`), `${label[0].toUpperCase()}${label.slice(1)} deleted`);
    }
  };
  const toggleActive = (row: any) => void run(() => putRequest(`SalCodeDocuments/${row.salCodeId}`, { code: row.code, isActive: !row.isActive }), "SAL code status updated");
  const openDetailSection = async (row: any, section: string) => {
    try { await loadDetails(row); setActiveDetailSection(section); setDetailDialogOpen(true); }
    catch { ToastError("Could not load SAL code details"); }
  };

  const columns = [
    { field: "code", label: "SAL Code" },
    { field: "isActive", label: "Status", filterable: true, options: [{ value: "true", label: "Active" }, { value: "false", label: "Inactive" }], accessorFn: (row: any) => String(row.isActive), renderCell: (row: any) => <StatusChip label={row.isActive ? "Active" : "Inactive"} /> },
    { field: "createdAt", label: "Created", valueFormatter: (value: string) => value ? new Date(value).toLocaleDateString() : "—" },
    { field: "createdBy", label: "Created by" },
    { field: "actions", label: "Actions", align: "right", width: canManage ? 340 : 64, renderCell: (row: any) => <div className="flex items-center justify-end gap-1 whitespace-nowrap">
      <Button variant="ghost" type="button" className="icon-btn" aria-label={`View SAL code ${row.code}`} title="View details" onClick={() => { void openDetailSection(row, "notes"); }}><Eye size={14} /></Button>
      {canManage && <><Button variant="ghost" type="button" className="icon-btn" aria-label={`Add note to ${row.code}`} title="Add note" onClick={() => { void openDetailSection(row, "notes"); }}><NotebookPen size={14} /></Button><Button variant="ghost" type="button" className="icon-btn" aria-label={`Add comment to ${row.code}`} title="Add comment" onClick={() => { void openDetailSection(row, "comments"); }}><MessageSquarePlus size={14} /></Button><Button variant="ghost" type="button" className="icon-btn" aria-label={`Add requirement to ${row.code}`} title="Site requirements" onClick={() => { void openDetailSection(row, "requirements"); }}><ClipboardList size={14} /></Button><Button variant="ghost" type="button" className="icon-btn" aria-label={`Add document to ${row.code}`} title="Documents" onClick={() => { void openDetailSection(row, "documents"); }}><FileText size={14} /></Button><Button variant="ghost" type="button" className="icon-btn" aria-label={`Edit SAL code ${row.code}`} title="Edit SAL code" onClick={() => openEdit(row)}><Pencil size={14} /></Button><Button variant="ghost" type="button" className="icon-btn text-[var(--coral)]" aria-label={`Delete SAL code ${row.code}`} title="Delete SAL code and related items" onClick={() => removeCode(row)}><Trash2 size={14} /></Button></>}
    </div> },
  ];

  return <div className="page-container">
    <div className="page-header"><div><Breadcrumb icon={<FilePlus2 size={13} />} items={[{ label: "SAL Code Documents" }]} /><h1 className="page-title">SAL Code Documents</h1><p className="page-subtitle">Internal site requirements, notes and supporting documents.</p></div><div className="flex flex-wrap gap-2"><Button type="button" className="btn btn-outline" onClick={loadCodes}><RefreshCw size={15} /> Refresh</Button>{canManage && <Button type="button" className="btn btn-primary" onClick={openCreate}><Plus size={16} /> Create SAL Code</Button>}</div></div>
    <ProTable title="SAL Code Records" columns={columns} data={codes} multiSelect={false} />

    {codeDialogOpen && <WorkflowDialog title={editingId ? "Edit SAL code" : "Add SAL code"} onClose={closeCodeDialog} busy={busy} width="520px" dismissible>
      <div className="max-w-[520px]"><div className="h-[4px] bg-primary" /><div className="flex items-center justify-between p-5 pb-2"><div><h2 className="text-lg font-semibold">{editingId ? "Edit SAL code" : "Add SAL code"}</h2><p className="mt-1 text-sm text-muted-foreground">Maintain the site code and its active status.</p></div><Button variant="ghost" type="button" className="icon-btn" aria-label="Close SAL code form" onClick={closeCodeDialog}><X size={16} /></Button></div>
        <div className="px-5 py-3"><FormInput label="SAL code" required value={codeForm.code} onChange={e => setCodeForm(prev => ({ ...prev, code: e.target.value }))} placeholder="Example: BNU" maxLength={50} />{editingId && <label className="mt-4 flex items-center gap-2 text-sm"><input type="checkbox" checked={codeForm.isActive} onChange={e => setCodeForm(prev => ({ ...prev, isActive: e.target.checked }))} /> Active</label>}</div>
        <div className="flex justify-end gap-3 border-t border-border p-5"><Button type="button" className="btn btn-outline" onClick={closeCodeDialog}>Cancel</Button><Button type="button" className="btn btn-primary" disabled={busy} onClick={saveCode}>{editingId ? "Save changes" : "Create SAL code"}</Button></div>
      </div>
    </WorkflowDialog>}

    {detailDialogOpen && detail && <WorkflowDialog title={`SAL Code ${detail.code.code}`} onClose={() => setDetailDialogOpen(false)} busy={busy} width="960px" dismissible>
      <div className="flex w-full min-h-0 flex-col overflow-hidden" style={{ height: "min(760px, calc(100dvh - 32px))" }}><div className="h-[4px] shrink-0 bg-primary" /><div className="flex shrink-0 items-start justify-between gap-4 p-5 pb-3"><div><h2 className="text-xl font-semibold">{detail.code.code}</h2><p className="mt-1 text-sm text-muted-foreground">{detail.code.isActive ? "Active" : "Inactive"} · Site-specific information</p></div><div className="flex items-center gap-2">{canManage && <Button type="button" className="btn btn-outline" onClick={() => toggleActive(detail.code)}>{detail.code.isActive ? "Set inactive" : "Set active"}</Button>}<Button variant="ghost" type="button" className="icon-btn" aria-label="Close SAL code details" onClick={() => setDetailDialogOpen(false)}><X size={16} /></Button></div></div>
        <section aria-labelledby="sal-record-information" className="mx-5 mb-4 shrink-0 rounded-lg border border-border bg-muted/20 p-4">
          <h3 id="sal-record-information" className="mb-3 text-sm font-semibold">Record information</h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <div><span className="block text-xs text-muted-foreground">SAL Code</span><strong className="mt-1 block text-sm">{detail.code.code}</strong></div>
            <div><span className="block text-xs text-muted-foreground">Status</span><div className="mt-1"><StatusChip label={detail.code.isActive ? "Active" : "Inactive"} /></div></div>
            <div><span className="block text-xs text-muted-foreground">Created</span><strong className="mt-1 block text-sm">{detail.code.createdAt ? new Date(detail.code.createdAt).toLocaleString() : "—"}</strong></div>
            <div><span className="block text-xs text-muted-foreground">Created by</span><strong className="mt-1 block break-words text-sm">{detail.code.createdBy || "—"}</strong></div>
          </div>
        </section>
        <div className="shrink-0 px-5 pt-2">
          <div role="tablist" aria-label="SAL code details" className="flex flex-wrap gap-2 border-b border-border pb-3">
            {[{ id: "notes", label: "Notes", count: detail.notes?.length || 0 }, { id: "comments", label: "Comments", count: detail.comments?.length || 0 }, { id: "requirements", label: "Site requirements", count: detail.requirements?.length || 0 }, { id: "documents", label: "Documents", count: detail.documents?.length || 0 }].map(tab => <Button key={tab.id} type="button" role="tab" aria-selected={activeDetailSection === tab.id} className={`btn ${activeDetailSection === tab.id ? "btn-primary" : "btn-outline"}`} onClick={() => setActiveDetailSection(tab.id)}>{tab.label}<span className="ml-1 rounded-full bg-background/20 px-2 py-0.5 text-xs">{tab.count}</span></Button>)}
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-5 pt-4">
          {activeDetailSection === "notes" && <section><div className="mb-4"><h3 className="text-lg font-semibold">Notes thread</h3><p className="text-sm text-muted-foreground">Internal notes for {detail.code.code}.</p></div>{canManage && <div className="mb-5 rounded-lg border border-border bg-muted/20 p-4"><FormTextarea label="Add a note" value={note} onChange={e => setNote(e.target.value)} maxLength={2000} placeholder="Write a site note…" /><Button className="btn btn-primary mt-2" disabled={busy} onClick={() => addText("Notes", note, setNote)}><Plus size={14} /> Add note</Button></div>}{detail.notes?.length ? <div className="relative space-y-4 before:absolute before:bottom-3 before:left-[15px] before:top-3 before:w-px before:bg-border">{detail.notes.map((n: any) => <article className="relative pl-10" key={n.noteId}><span className="absolute left-2 top-4 h-4 w-4 rounded-full border-2 border-primary bg-background" /><div className="rounded-lg border border-border bg-card p-4 shadow-sm"><div className="mb-2 flex flex-wrap items-center justify-between gap-2"><strong className="text-sm">{n.createdBy || "Team member"}</strong><div className="flex items-center gap-2"><time className="text-xs text-muted-foreground">{new Date(n.createdAt).toLocaleString()}</time>{canManage && <Button variant="ghost" type="button" className="icon-btn text-[var(--coral)]" aria-label="Delete note" title="Delete note" disabled={busy} onClick={() => deleteRelatedItem("Notes", n)}><Trash2 size={14} /></Button>}</div></div><p className="whitespace-pre-wrap text-sm leading-6">{n.text}</p></div></article>)}</div> : <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No notes have been added yet.</p>}</section>}
          {activeDetailSection === "comments" && <section><div className="mb-4"><h3 className="text-lg font-semibold">Comments thread</h3><p className="text-sm text-muted-foreground">Discussion and updates for {detail.code.code}.</p></div>{canManage && <div className="mb-5 rounded-lg border border-border bg-muted/20 p-4"><FormTextarea label="Add a comment" value={comment} onChange={e => setComment(e.target.value)} maxLength={2000} placeholder="Write a comment…" /><Button className="btn btn-primary mt-2" disabled={busy} onClick={() => addText("Comments", comment, setComment)}><Plus size={14} /> Add comment</Button></div>}{detail.comments?.length ? <div className="relative space-y-4 before:absolute before:bottom-3 before:left-[15px] before:top-3 before:w-px before:bg-border">{detail.comments.map((n: any) => <article className="relative pl-10" key={n.noteId}><span className="absolute left-2 top-4 h-4 w-4 rounded-full border-2 border-primary bg-background" /><div className="rounded-lg border border-border bg-card p-4 shadow-sm"><div className="mb-2 flex flex-wrap items-center justify-between gap-2"><strong className="text-sm">{n.createdBy || "Team member"}</strong><div className="flex items-center gap-2"><time className="text-xs text-muted-foreground">{new Date(n.createdAt).toLocaleString()}</time>{canManage && <Button variant="ghost" type="button" className="icon-btn text-[var(--coral)]" aria-label="Delete comment" title="Delete comment" disabled={busy} onClick={() => deleteRelatedItem("Comments", n)}><Trash2 size={14} /></Button>}</div></div><p className="whitespace-pre-wrap text-sm leading-6">{n.text}</p></div></article>)}</div> : <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No comments have been added yet.</p>}</section>}
          {activeDetailSection === "requirements" && <section><div className="mb-4"><h3 className="text-lg font-semibold">Site requirements</h3><p className="text-sm text-muted-foreground">Documents and conditions required for {detail.code.code}.</p></div>{canManage && <div className="mb-5 rounded-lg border border-border bg-muted/20 p-4"><FormInput label="Requirement" value={reqTitle} onChange={e => setReqTitle(e.target.value)} placeholder="Example: Medical certificate" maxLength={200} /><div className="mt-3"><FormTextarea label="Details" value={reqDetails} onChange={e => setReqDetails(e.target.value)} maxLength={2000} /></div><label className="mt-3 flex items-center gap-2 text-sm"><input type="checkbox" checked={critical} onChange={e => setCritical(e.target.checked)} /> Critical requirement</label><Button className="btn btn-primary mt-3" disabled={busy} onClick={addRequirement}><Plus size={14} /> Add requirement</Button></div>}{detail.requirements?.length ? <div className="grid gap-3 sm:grid-cols-2">{detail.requirements.map((r: any) => <article className="rounded-lg border border-border bg-card p-4" key={r.requirementId}><div className="flex items-start justify-between gap-3"><strong>{r.title}</strong><div className="flex items-center gap-2">{r.isCritical && <span className="badge badge-red shrink-0">Critical</span>}{canManage && <Button variant="ghost" type="button" className="icon-btn text-[var(--coral)]" aria-label={`Delete requirement ${r.title}`} title="Delete requirement" disabled={busy} onClick={() => deleteRelatedItem("Requirements", r)}><Trash2 size={14} /></Button>}</div></div>{r.details && <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">{r.details}</p>}</article>)}</div> : <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No site requirements have been added yet.</p>}</section>}
          {activeDetailSection === "documents" && <section><div className="mb-4"><h3 className="text-lg font-semibold">Required documents</h3><p className="text-sm text-muted-foreground">Site documents for {detail.code.code}.</p></div>{canManage && <div className="mb-5 rounded-lg border border-border bg-muted/20 p-4"><FormInput label="Document title" value={docTitle} onChange={e => setDocTitle(e.target.value)} placeholder="Example: Site induction guide" maxLength={200} /><label className="fc-label mt-3 block">Document file<input className="mt-1 block text-sm" type="file" onChange={e => setFile(e.target.files?.[0] || null)} /></label><label className="mt-3 flex items-center gap-2 text-sm"><input type="checkbox" checked={docCritical} onChange={e => setDocCritical(e.target.checked)} /> Critical document</label><Button className="btn btn-primary mt-3" disabled={busy} onClick={upload}><Upload size={14} /> Upload document</Button></div>}{detail.documents?.length ? <div className="space-y-3">{detail.documents.map((d: any) => <article className="flex items-center justify-between gap-3 rounded-lg border border-border bg-card p-4" key={d.documentId}><div className="flex min-w-0 items-center gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary"><FileText size={18} /></span><div className="min-w-0"><strong className="block truncate text-sm">{d.title}</strong><small className="block truncate text-muted-foreground">{d.fileName}</small>{d.isCritical && <span className="badge badge-red mt-1">Critical</span>}</div></div><div className="flex shrink-0"><Button variant="ghost" className="icon-btn" aria-label={`Download ${d.title}`} onClick={() => download(d)}><Download size={14} /></Button>{canManage && <Button variant="ghost" className="icon-btn text-[var(--coral)]" aria-label={`Delete ${d.title}`} onClick={() => deleteDoc(d)}><Trash2 size={14} /></Button>}</div></article>)}</div> : <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No documents have been uploaded yet.</p>}</section>}
        </div>
      </div>
    </WorkflowDialog>}
  </div>;
}

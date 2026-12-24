import { useEffect, useMemo, useState } from "react";
import { Pencil, Plus, Trash2, Euro, X, RefreshCw } from "lucide-react";
import { Button } from "../../components/ui/button";
import { FormInput, FormSelect, FormTextarea } from "../../components/FormComponents";
import ProTable from "../../components/ProTable";
import WorkflowDialog from "../../components/WorkflowDialog";
import Breadcrumb from "../../shared/services/Breadcrumb";
import { deleteRequest, getRequest, postRequest, putRequest } from "../../shared/services/Apiservice";
import { ToastError, ToastSuccess } from "../../shared/services/ToastMsg";

const EMPTY = { submissionId: "", oneHour: "", fourHours: "", eightHours: "", extraHour: "", weekend: "", notes: "" };
const RATE_FIELDS = [{ label: "Any rate", value: "" }, { label: "1 hour", value: "oneHour" }, { label: "4 hours", value: "fourHours" }, { label: "8 hours", value: "eightHours" }, { label: "Extra hour", value: "extraHour" }, { label: "Weekend", value: "weekend" }];
const EMPTY_FILTER = { employeeId: "", rateField: "", minRate: "", maxRate: "" };

export default function EmployeeRates() {
  const [employees, setEmployees] = useState<any[]>([]);
  const [rows, setRows] = useState<any[]>([]);
  const [form, setForm] = useState(EMPTY);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [filterDraft, setFilterDraft] = useState(EMPTY_FILTER);
  const [filters, setFilters] = useState(EMPTY_FILTER);
  const [busy, setBusy] = useState(false);

  const load = () => getRequest("EmployeeRates").then(r => setRows(r.data || [])).catch(() => ToastError("Could not load internal rates"));
  useEffect(() => {
    getRequest("EmployeeOnboarding/GetAll").then(r => setEmployees(r.data || [])).catch(() => ToastError("Could not load employees"));
    getRequest("EmployeeRates").then(r => setRows(r.data || [])).catch(() => ToastError("Could not load internal rates"));
  }, []);

  const set = (key: string) => (e: any) => setForm(v => ({ ...v, [key]: e.target.value }));
  const reset = () => { setForm(EMPTY); setEditingId(null); };
  const openAdd = () => { reset(); setDialogOpen(true); };
  const save = async () => {
    if (!form.submissionId || [form.oneHour, form.fourHours, form.eightHours, form.extraHour, form.weekend].some(x => x === "" || !Number.isFinite(Number(x)) || Number(x) < 0))
      return ToastError("Choose an employee and enter every rate. Use 0 when a rate does not apply.");
    setBusy(true);
    const body = { submissionId: Number(form.submissionId), oneHour: Number(form.oneHour), fourHours: Number(form.fourHours), eightHours: Number(form.eightHours), extraHour: Number(form.extraHour), weekend: Number(form.weekend), notes: form.notes || null };
    try {
      if (editingId) await putRequest(`EmployeeRates/${editingId}`, body); else await postRequest("EmployeeRates", body);
      reset(); setDialogOpen(false); await load(); ToastSuccess(editingId ? "EUR rate entry updated" : "EUR rate entry saved");
    } catch (e: any) { ToastError(e.response?.data?.message || "Could not save rates"); }
    finally { setBusy(false); }
  };
  const edit = (row: any) => {
    setEditingId(row.rateId);
    setForm({ submissionId: String(row.submissionId), oneHour: String(row.oneHour), fourHours: String(row.fourHours), eightHours: String(row.eightHours), extraHour: String(row.extraHour), weekend: String(row.weekend), notes: row.notes || "" });
    setDialogOpen(true);
  };
  const remove = async (id: number) => {
    try { await deleteRequest(`EmployeeRates/${id}`); await load(); if (editingId === id) reset(); ToastSuccess("Rate entry removed"); }
    catch { ToastError("Could not remove rate entry"); }
  };

  const visibleRows = useMemo(() => rows.map(row => {
    const employee = employees.find(e => String(e.submissionId) === String(row.submissionId));
    return { ...row, employeeName: employee ? `${employee.firstName} ${employee.lastName}`.trim() : `Employee ${row.submissionId}` };
  }).filter(row => {
    if (filters.employeeId && String(row.submissionId) !== filters.employeeId) return false;
    const values = filters.rateField ? [Number(row[filters.rateField])] : [row.oneHour, row.fourHours, row.eightHours, row.extraHour, row.weekend].map(Number);
    if ((filters.minRate !== "" || filters.maxRate !== "") && !values.some(value => (filters.minRate === "" || value >= Number(filters.minRate)) && (filters.maxRate === "" || value <= Number(filters.maxRate)))) return false;
    return true;
  }), [rows, employees, filters]);

  const updateFilter = (key: string) => (event: any) => setFilterDraft(prev => ({ ...prev, [key]: event.target.value }));
  const filterPanel = <div className="fc-row fc-row-2">
    <FormSelect label="Employee" value={filterDraft.employeeId} onChange={updateFilter("employeeId")} options={[{ label: "All employees", value: "" }, ...employees.map(e => ({ label: `${e.firstName} ${e.lastName}`, value: String(e.submissionId) }))]} />
    <FormSelect label="Rate field" value={filterDraft.rateField} onChange={updateFilter("rateField")} options={RATE_FIELDS} />
    <FormInput label="Minimum (€)" type="number" min="0" step="0.01" value={filterDraft.minRate} onChange={updateFilter("minRate")} />
    <FormInput label="Maximum (€)" type="number" min="0" step="0.01" value={filterDraft.maxRate} onChange={updateFilter("maxRate")} />
  </div>;
  const columns = [
    { field: "employeeName", label: "Employee" },
    { field: "oneHour", label: "1 hour (€)", valueFormatter: (value: number) => `€${Number(value).toFixed(2)}`, filterable: true },
    { field: "fourHours", label: "4 hours (€)", valueFormatter: (value: number) => `€${Number(value).toFixed(2)}`, filterable: true },
    { field: "eightHours", label: "8 hours (€)", valueFormatter: (value: number) => `€${Number(value).toFixed(2)}`, filterable: true },
    { field: "extraHour", label: "Extra hour (€)", valueFormatter: (value: number) => `€${Number(value).toFixed(2)}`, filterable: true },
    { field: "weekend", label: "Weekend (€)", valueFormatter: (value: number) => `€${Number(value).toFixed(2)}`, filterable: true },
    { field: "notes", label: "Notes" },
    { field: "actions", label: "Actions", align: "right", width: 96, renderCell: (row: any) => <div className="flex items-center justify-end gap-1 whitespace-nowrap"><Button variant="ghost" className="icon-btn" aria-label={`Edit rate for ${row.employeeName}`} onClick={() => edit(row)}><Pencil size={14} /></Button><Button variant="ghost" className="icon-btn text-[var(--coral)]" aria-label={`Delete rate for ${row.employeeName}`} onClick={() => remove(row.rateId)}><Trash2 size={14} /></Button></div> },
  ];
  const externalFilters = [
    { label: "Employee", value: employees.find(e => String(e.submissionId) === filters.employeeId) ? `${employees.find(e => String(e.submissionId) === filters.employeeId).firstName} ${employees.find(e => String(e.submissionId) === filters.employeeId).lastName}` : "" },
    { label: "Rate field", value: RATE_FIELDS.find(f => f.value === filters.rateField)?.label || "" },
    { label: "Rate range (€)", value: filters.minRate || filters.maxRate ? `${filters.minRate || "0"} to ${filters.maxRate || "∞"}` : "" },
  ];

  return <div className="page-container">
    <div className="page-header"><div><Breadcrumb icon={<Euro size={13} />} items={[{ label: "Onboarding" }, { label: "Rates" }]} /><h1 className="page-title">Internal employee rates</h1><p className="page-subtitle">Management reference only. Employees do not enter or see these rates.</p></div><div className="flex flex-wrap gap-2"><Button type="button" className="btn btn-outline" onClick={load}><RefreshCw size={15} /> Refresh</Button><Button type="button" className="btn btn-primary" onClick={openAdd}><Plus size={16} /> Add rate entry</Button></div></div>
    <ProTable title="Saved rate entries" columns={columns} data={visibleRows} multiSelect={false} filterComponents={filterPanel} onApplyFilters={() => { if (filterDraft.minRate && filterDraft.maxRate && Number(filterDraft.minRate) > Number(filterDraft.maxRate)) return ToastError("Minimum rate cannot be greater than maximum rate."); setFilters(filterDraft); }} onResetFilters={() => { setFilterDraft(EMPTY_FILTER); setFilters(EMPTY_FILTER); }} externalFilters={externalFilters} />
    {dialogOpen && <WorkflowDialog title={editingId ? "Edit rate entry" : "Add rate entry"} onClose={() => { setDialogOpen(false); reset(); }} busy={busy} width="680px" dismissible>
      <div className="max-w-[680px]" onClick={e => e.stopPropagation()}>
        <div className="h-[4px] bg-primary" />
        <div className="flex items-center justify-between p-5 pb-2"><div><h2 className="text-lg font-semibold">{editingId ? "Edit rate entry" : "Add rate entry"}</h2><p className="mt-1 text-sm text-muted-foreground">Currency: EUR. Enter each rate manually; 0 is allowed.</p></div><Button variant="ghost" type="button" className="icon-btn" aria-label="Close rate entry" onClick={() => { setDialogOpen(false); reset(); }}><X size={16} /></Button></div>
        <div className="max-h-[65vh] overflow-y-auto px-5 py-3"><div className="fc-row fc-row-2"><FormSelect label="Employee" required value={form.submissionId} onChange={e => set("submissionId")(e)} options={[{ label: "Select employee", value: "" }, ...employees.map(x => ({ label: `${x.firstName} ${x.lastName}`, value: String(x.submissionId) }))]} /><FormInput label="1 hour · EUR" required type="number" min="0" step="0.01" placeholder="Example: 12.00" value={form.oneHour} onChange={set("oneHour")} /><FormInput label="4 hours · EUR" required type="number" min="0" step="0.01" placeholder="Example: 50.00" value={form.fourHours} onChange={set("fourHours")} /><FormInput label="8 hours · EUR" required type="number" min="0" step="0.01" placeholder="Example: 50.00" value={form.eightHours} onChange={set("eightHours")} /><FormInput label="Extra hour · EUR" required type="number" min="0" step="0.01" placeholder="Example: 30.00" value={form.extraHour} onChange={set("extraHour")} /><FormInput label="Weekend rate · EUR" required type="number" min="0" step="0.01" placeholder="Enter weekend amount" value={form.weekend} onChange={set("weekend")} /></div><div className="mt-3"><FormTextarea label="Management notes" value={form.notes} onChange={set("notes")} maxLength={500} /></div></div>
        <div className="flex justify-end gap-3 border-t border-border p-5"><Button type="button" className="btn btn-outline" onClick={() => { setDialogOpen(false); reset(); }}>Cancel</Button><Button type="button" className="btn btn-primary" disabled={busy} onClick={save}>{editingId ? "Save changes" : "Add rate entry"}</Button></div>
      </div>
    </WorkflowDialog>}
  </div>;
}

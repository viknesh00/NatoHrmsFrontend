import { useEffect, useState } from "react";
import { Ban, Copy, Download, Link2, RefreshCw, Trash2, X } from "lucide-react";
import { Button } from "../../components/ui/button";
import { FormInput } from "../../components/FormComponents";
import ProTable, { StatusChip } from "../../components/ProTable";
import WorkflowDialog from "../../components/WorkflowDialog";
import Breadcrumb from "../../shared/services/Breadcrumb";
import { deleteRequest, getRequest, postRequest } from "../../shared/services/Apiservice";
import { ToastError, ToastSuccess } from "../../shared/services/ToastMsg";

type LinkRow = {
  token: string;
  url: string;
  createdAt: string;
  expiresAt: string;
  usedAt?: string | null;
  status: string;
};

const saveCsv = (blob: Blob) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "employee-onboarding-links.csv";
  a.click();
  URL.revokeObjectURL(url);
};
export default function OnboardingLinks() {
  const [rows, setRows] = useState<LinkRow[]>([]);
  const [count, setCount] = useState("1");
  const [hours, setHours] = useState("24");
  const [busy, setBusy] = useState(false);
  const [generateDialogOpen, setGenerateDialogOpen] = useState(false);

  const load = () =>
    getRequest("OnboardingLinks")
      .then((r) => setRows(r.data || []))
      .catch(() => ToastError("Could not load onboarding links"));

  useEffect(() => {
    load();
  }, []);
  const generate = async () => {
    const n = Number(count),
      h = Number(hours);
    if (
      !Number.isInteger(n) ||
      n < 1 ||
      n > 500 ||
      !Number.isInteger(h) ||
      h < 1 ||
      h > 720
    )
      return ToastError("Enter 1–500 links and a validity of 1–720 hours.");
    setBusy(true);
    try {
      const r = await postRequest("OnboardingLinks/Generate", {
        count: n,
        validHours: h,
      });
      setRows([...r.data, ...rows]);
      setGenerateDialogOpen(false);
      ToastSuccess(`${n} one-use link${n === 1 ? "" : "s"} generated`);
    } catch (e: any) {
      ToastError(e.response?.data?.message || "Could not generate links");
    } finally {
      setBusy(false);
    }
  };
  const copy = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      ToastSuccess("Link copied");
    } catch {
      ToastError("Could not copy link");
    }
  };
  const deactivate = async (token: string) => {
    try {
      await postRequest(`OnboardingLinks/${token}/Deactivate`, {});
      ToastSuccess("Onboarding link deactivated");
      await load();
    } catch (e: any) {
      ToastError(e.response?.data?.message || "Could not deactivate link");
    }
  };
  const remove = async (row: LinkRow) => {
    if (!window.confirm(`Delete the onboarding link for token ${row.token}?`)) return;
    try {
      await deleteRequest(`OnboardingLinks/${row.token}`);
      ToastSuccess("Onboarding link deleted");
      await load();
    } catch (e: any) {
      ToastError(e.response?.data?.message || "Could not delete onboarding link");
    }
  };
  const download = async () => {
    try {
      const r = await getRequest("OnboardingLinks/Download", null, true);
      saveCsv(new Blob([r.data], { type: "text/csv" }));
    } catch {
      ToastError("Could not download links");
    }
  };
  const columns = [
    { field: "url", label: "Onboarding link", maxWidth: 380 },
    {
      field: "expiresAt",
      label: "Expires",
      valueFormatter: (value: string) =>
        value ? new Date(value).toLocaleString() : "—",
      width: 190,
    },
    {
      field: "status",
      label: "Status",
      renderCell: (row: LinkRow) => <StatusChip label={row.status} />,
    },
    {
      field: "actions",
      label: "Actions",
      align: "right",
      width: 152,
      renderCell: (row: LinkRow) => (
        <div className="flex items-center justify-end gap-1 whitespace-nowrap">
          <Button
            variant="ghost"
            type="button"
            className="icon-btn"
            aria-label={`Copy link for ${row.token}`}
            title="Copy link"
            disabled={row.status !== "Active"}
            onClick={() => copy(row.url)}
          >
            <Copy size={15} />
          </Button>
          <Button
            variant="ghost"
            type="button"
            className="icon-btn text-[var(--coral)]"
            aria-label={`Deactivate link ${row.token}`}
            title="Deactivate link"
            disabled={row.status !== "Active"}
            onClick={() => deactivate(row.token)}
          >
            <Ban size={15} />
          </Button>
          <Button
            variant="ghost"
            type="button"
            className="icon-btn text-[var(--coral)]"
            aria-label={`Delete onboarding link ${row.token}`}
            title="Delete link"
            onClick={() => remove(row)}
          >
            <Trash2 size={15} />
          </Button>
        </div>
      ),
    },
  ];
  return (
    <div className="page-container">
      <div className="page-header">
        <div>
          <Breadcrumb
            icon={<Link2 size={13} />}
            items={[{ label: "Onboarding" }, { label: "Form links" }]}
          />
          <h1 className="page-title">Employee form links</h1>
          <p className="page-subtitle">
            Create individual, single-use employee onboarding links with a set
            expiry.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button className="btn btn-outline" onClick={load}>
            <RefreshCw size={15} /> Refresh
          </Button>
          <Button className="btn btn-primary" onClick={() => setGenerateDialogOpen(true)}>
            <Link2 size={15} /> Generate Link
          </Button>
        </div>
      </div>
      <ProTable
        title="Generated links"
        columns={columns}
        data={rows}
        multiSelect={false}
        actions={
          <Button className="btn btn-outline" onClick={download}>
            <Download size={15} /> Download CSV
          </Button>
        }
      />
      {generateDialogOpen && <WorkflowDialog title="Generate employee form links" onClose={() => setGenerateDialogOpen(false)} busy={busy} width="560px" dismissible>
        <div className="max-w-[560px]"><div className="h-[4px] bg-primary" />
          <div className="flex items-center justify-between p-5 pb-2"><div><h2 className="text-lg font-semibold">Generate secure links</h2><p className="mt-1 text-sm text-muted-foreground">Each link can be submitted once and expires after its validity period.</p></div><Button variant="ghost" type="button" className="icon-btn" aria-label="Close generate links" onClick={() => setGenerateDialogOpen(false)}><X size={16} /></Button></div>
          <div className="fc-row fc-row-2 p-5 pt-3"><FormInput label="Number of links" type="number" min="1" max="500" value={count} onChange={e => setCount(e.target.value)} hint="Generate one link per employee." /><FormInput label="Validity (hours)" type="number" min="1" max="720" value={hours} onChange={e => setHours(e.target.value)} hint="For example, 6 or 24 hours." /></div>
          <div className="flex justify-end gap-3 border-t border-border p-5"><Button type="button" className="btn btn-outline" onClick={() => setGenerateDialogOpen(false)}>Cancel</Button><Button type="button" className="btn btn-primary" disabled={busy} onClick={generate}><Link2 size={15} /> Generate Link</Button></div>
        </div>
      </WorkflowDialog>}
    </div>
  );
}

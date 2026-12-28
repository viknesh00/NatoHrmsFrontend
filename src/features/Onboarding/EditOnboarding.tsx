import { cn } from "cn";
import { Checkbox } from "../../components/ui/checkbox";
import { Button } from "../../components/ui/button";
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { UserCheck, FileText, Image as ImageIcon, Download, Eye, Save, X, Plus, Trash2 } from "lucide-react";
import dayjs from "dayjs";
import { deleteRequest, getRequest, postRequest } from "../../shared/services/Apiservice";
import { ToastError, ToastSuccess } from "../../shared/services/ToastMsg";
import LoadingMask from "../../shared/services/LoadingMask";
import Breadcrumb from "../../shared/services/Breadcrumb";
import { FormInput, FormSelect, FormTextarea, FormDate, FormMonth } from "../../components/FormComponents";
import PhoneField, { buildPhone, findCountry, parsePhone } from "../../components/PhoneField";
import SalCodeField from "../../components/SalCodeField";
import FileUploadBox from "../../components/FileUploadBox";
import MultiFileUploadBox from "../../components/MultiFileUploadBox";
import Group from "../../components/GroupCard";
import { getCookie } from "../../auth/Cookies";
import { getSalCodesError, normalizeSalCodes, toSalCodeFieldValue } from "../../shared/salCodes";

const STATUS_OPTIONS = [{ label: "Active", value: "Active" }, { label: "Inactive", value: "Inactive" }];

const EMAIL_STATUS_OPTIONS = [{ label: "Enabled", value: "Enabled" }, { label: "Disabled", value: "Disabled" }];
const SIEMENS_OPTIONS = [{ label: "Yes", value: "Yes" }, { label: "No", value: "No" }];
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NAME_REGEX = /^[\p{L}\p{M}][\p{L}\p{M} '.-]*$/u;
const MAX_FILE_MB = 5;
const FILE_EXT = ["jpg", "jpeg", "png", "pdf"];
const MAX_CERTIFICATES = 10;            // same limits as the public form
const MAX_CERTIFICATES_TOTAL_MB = 5;    // all certificates together

const todayIso = () => dayjs().format("YYYY-MM-DD");
const isoToDmy = (iso) => (iso ? iso.split("-").reverse().join("/") : "");
// calendar month (YYYY-MM) -> MM/YYYY expected by the API
const ymToMy = (ym) => (ym ? ym.split("-").reverse().join("/") : "");

const extOf = (file) => (file?.name?.split(".").pop() || "").toLowerCase();

export default function EditOnboarding() {
  const { id } = useParams();
  const navigate = useNavigate();
  const role = getCookie("role");
  const canEdit = role === "Admin" || role === "Manager";   // Read-only users see the details but cannot change them

  const [loading, setLoading] = useState(false);
  const [record, setRecord] = useState(null);     // original row (for file names / audit info)
  const [form, setForm] = useState(null);
  const [phone, setPhone] = useState({ countryIso: "DE", number: "" });
  const [whatsappOwn, setWhatsapp] = useState({ countryIso: "DE", number: "" });
  const [sameAsMobile, setSameAsMobile] = useState(false);
  // while "Same as mobile number" is ticked, WhatsApp simply follows the mobile number
  const whatsapp = sameAsMobile ? phone : whatsappOwn;
  const [newCopy, setNewCopy] = useState(null);
  const [newPhoto, setNewPhoto] = useState(null);
  const [newPassportDocument, setNewPassportDocument] = useState(null);
  const [employeeCertifications, setEmployeeCertifications] = useState([]);
  const [certificates, setCertificates] = useState([]);          // already stored
  const [removedCertIds, setRemovedCertIds] = useState([]);        // stored ones marked for deletion (applied on save)
  const [newCertificates, setNewCertificates] = useState([]);      // files added in this session (uploaded on save)
  const [errors, setErrors] = useState<Record<string, any>>({});

  useEffect(() => {
    setLoading(true);
    getRequest(`EmployeeOnboarding/Get/${id}`)
      .then((res) => {
        const d = res.data;
        setRecord(d);
        setForm({
          firstName: d.firstName || "", lastName: d.lastName || "",
          dateOfBirth: d.dateOfBirth ? d.dateOfBirth.split("T")[0] : "",
          placeOfBirth: d.placeOfBirth || "", passportNo: d.passportNo || "", passportIssueDate: d.passportIssueDate ? d.passportIssueDate.split("T")[0] : "", passportExpiryDate: d.passportExpiryDate ? d.passportExpiryDate.split("T")[0] : "", salCode: toSalCodeFieldValue(d.salCode),
          personalEmail: d.personalEmail || "", city: d.city || "", country: d.country || "",
          currentAddress: d.currentAddress || "", nConsEmail: d.nConsEmail || "", nConsEmailStatus: d.nConsEmailStatus || "",
          visaType: d.visaType || "", workVisaExpiryDate: d.workVisaExpiryDate ? d.workVisaExpiryDate.split("T")[0] : "",
          hasSiemensIdCard: d.hasSiemensIdCard || "",
          siemensGid: d.siemensGid || "",
          employeeStatus: d.employeeStatus || "Active",
          siemensIdReceivedMonth: d.siemensIdReceivedMonth ? d.siemensIdReceivedMonth.slice(0, 7) : "",
        });
        const mobile = parsePhone(d.mobileNumber);
        const whatsApp = parsePhone(d.whatsAppNumber);
        setPhone(mobile);
        setWhatsapp(whatsApp);
        setSameAsMobile(!!whatsApp.number && whatsApp.countryIso === mobile.countryIso && whatsApp.number === mobile.number);
      })
      .catch((err) => { ToastError(err.response?.data?.message || "Failed to load details"); navigate("/onboarding"); })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  useEffect(() => {
    getRequest(`EmployeeOnboarding/Certificates/${id}`)
      .then((res) => setCertificates(res.data || []))
      .catch(() => ToastError("Could not load the certificates"));
  }, [id]);

  useEffect(() => {
    getRequest(`EmployeeOnboarding/EmployeeCertifications/${id}`)
      .then((res) => setEmployeeCertifications((res.data || []).map((c) => ({ ...c, expiryDate: c.expiryDate?.split("T")[0] || "" }))))
      .catch(() => setEmployeeCertifications([]));
  }, [id]);

  const clearError = (f) => setErrors((p) => (p[f] ? { ...p, [f]: undefined } : p));
  const set = (f) => (e) => { setForm((p) => ({ ...p, [f]: e.target.value })); clearError(f); };

  const pickFile = (field, label, setter) => (file) => {
    if (!FILE_EXT.includes(extOf(file))) { setErrors((p) => ({ ...p, [field]: `${label} must be a JPG, PNG or PDF file.` })); return; }
    if (file.size > MAX_FILE_MB * 1024 * 1024) { setErrors((p) => ({ ...p, [field]: `${label} must not exceed ${MAX_FILE_MB} MB.` })); return; }
    setter(file);
    clearError(field);
  };

  /* ── certificates: add new files / remove stored ones (both applied when "Save changes" is clicked) ── */
  const keptCertificates = certificates.filter((c) => !removedCertIds.includes(c.certificateId));
  const keptBytes = keptCertificates.reduce((sum, c) => sum + (c.fileSize || 0), 0);
  const slotsLeft = Math.max(0, MAX_CERTIFICATES - keptCertificates.length);
  const mbLeft = Math.max(0, MAX_CERTIFICATES_TOTAL_MB - keptBytes / 1024 / 1024);

  const addCertificates = (incoming) => {
    let problem = "";
    let count = newCertificates.length;
    let bytes = newCertificates.reduce((sum, f) => sum + f.size, 0);
    const fitting = [];
    incoming.forEach((file) => {
      if (!FILE_EXT.includes(extOf(file))) { problem = `"${file.name}" is not allowed. Only JPG, PNG or PDF files can be uploaded.`; return; }
      if (count >= slotsLeft) { problem = `A maximum of ${MAX_CERTIFICATES} certificates is allowed (${keptCertificates.length} already stored).`; return; }
      if (keptBytes + bytes + file.size > MAX_CERTIFICATES_TOTAL_MB * 1024 * 1024) { problem = `The total size of all certificates must not exceed ${MAX_CERTIFICATES_TOTAL_MB} MB. "${file.name}" was not added.`; return; }
      fitting.push(file); count += 1; bytes += file.size;
    });
    if (fitting.length) setNewCertificates((prev) => [...prev, ...fitting]);
    setErrors((prev) => ({ ...prev, certificates: problem || undefined }));
  };

  /* ── view / download the stored attachments ── */
  const fetchFile = (type) => getRequest(`EmployeeOnboarding/File/${id}/${type}`, null, true);

  const viewFile = async (type) => {
    try {
      setLoading(true);
      const res = await fetchFile(type);
      const blob = new Blob([res.data], { type: String(res.headers["content-type"] || "application/octet-stream") });
      window.open(window.URL.createObjectURL(blob), "_blank");
    } catch { ToastError("Could not open the file"); } finally { setLoading(false); }
  };

  const downloadFile = async (type, name) => {
    try {
      setLoading(true);
      const res = await fetchFile(type);
      const url = window.URL.createObjectURL(new Blob([res.data], { type: String(res.headers["content-type"]) }));
      const a = document.createElement("a");
      a.href = url; a.download = name || type;
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch { ToastError("Download failed"); } finally { setLoading(false); }
  };

  const removeStoredFile = async (type, label) => {
    if (!window.confirm(`Delete the stored ${label}?`)) return;
    try {
      setLoading(true);
      const endpoint = type === "PassportDocument"
        ? `EmployeeOnboarding/PassportDocument/${id}`
        : `EmployeeOnboarding/File/${id}/${type}`;
      await deleteRequest(endpoint);
      setRecord((current) => ({
        ...current,
        ...(type === "PassportCopy" ? { passportCopyFileName: null } : {}),
        ...(type === "PassportPhoto" ? { passportPhotoFileName: null } : {}),
        ...(type === "PassportDocument" ? { passportDocumentFileName: null } : {}),
      }));
      ToastSuccess(`${label} deleted`);
    } catch (error) {
      ToastError(error.response?.data?.message || `Could not delete ${label}`);
    } finally {
      setLoading(false);
    }
  };

  const fetchCertificate = (c) => getRequest(`EmployeeOnboarding/Certificate/${c.certificateId}`, null, true);

  const viewCertificate = async (c) => {
    try {
      setLoading(true);
      const res = await fetchCertificate(c);
      const blob = new Blob([res.data], { type: res.headers["content-type"] || c.contentType || "application/octet-stream" });
      window.open(window.URL.createObjectURL(blob), "_blank");
    } catch { ToastError("Could not open the file"); } finally { setLoading(false); }
  };

  const downloadCertificate = async (c) => {
    try {
      setLoading(true);
      const res = await fetchCertificate(c);
      const url = window.URL.createObjectURL(new Blob([res.data], { type: String(res.headers["content-type"]) }));
      const a = document.createElement("a");
      a.href = url; a.download = c.fileName;
      document.body.appendChild(a); a.click(); document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch { ToastError("Download failed"); } finally { setLoading(false); }
  };

  /* ── validation ── */
  const validate = () => {
    const e: Record<string, any> = {};
    const v = (k) => (form[k] || "").trim();
    if (!v("firstName")) e.firstName = "First Name is required";
    else if (!NAME_REGEX.test(v("firstName"))) e.firstName = "Enter a valid First Name";
    if (!v("lastName")) e.lastName = "Last Name is required";
    else if (!NAME_REGEX.test(v("lastName"))) e.lastName = "Enter a valid Last Name";
    if (!v("dateOfBirth")) e.dateOfBirth = "Date of Birth is required";
    else if (v("dateOfBirth") > todayIso()) e.dateOfBirth = "Date of Birth cannot be in the future";
    if (!v("placeOfBirth")) e.placeOfBirth = "Place of Birth is required";
    const total = findCountry(phone.countryIso).dial + phone.number;
    if (!phone.number) e.mobileNumber = "Mobile Number is required";
    else if (total.length < 8 || total.length > 15) e.mobileNumber = "Enter a valid mobile number";
    if (!["Active", "Inactive"].includes(v("employeeStatus"))) e.employeeStatus = "Select Active or Inactive";
    if (!v("hasSiemensIdCard")) e.hasSiemensIdCard = "Please select Yes or No";
    else if (v("hasSiemensIdCard") === "Yes") {
      if (!v("siemensIdReceivedMonth")) e.siemensIdReceivedMonth = "Please select the month the ID was received";
      else if (v("siemensIdReceivedMonth") > todayIso().slice(0, 7)) e.siemensIdReceivedMonth = "Month cannot be in the future";
    }
    if (whatsapp.number) {
      const wTotal = (findCountry(whatsapp.countryIso).dial + whatsapp.number).length;
      if (wTotal < 8 || wTotal > 15) e.whatsAppNumber = "Enter a valid WhatsApp number";
    }
    if (!v("passportNo")) e.passportNo = "Passport No. is required";
    else if (!/^[A-Za-z0-9]{6,20}$/.test(v("passportNo"))) e.passportNo = "Passport No. must be 6-20 letters or digits";
    if (!v("passportIssueDate")) e.passportIssueDate = "Passport issue date is required";
    else if (v("passportIssueDate") > todayIso()) e.passportIssueDate = "Passport issue date cannot be in the future";
    if (!v("passportExpiryDate")) e.passportExpiryDate = "Passport expiry date is required";
    else if (v("passportIssueDate") && v("passportExpiryDate") <= v("passportIssueDate")) e.passportExpiryDate = "Passport expiry must be after issue date";
    employeeCertifications.forEach((cert, index) => {
      if (!cert.name?.trim() && !cert.expiryDate && !cert.link?.trim() && !cert.file) return;
      if (cert.link && !/^https?:\/\//i.test(cert.link.trim())) e[`certificationLink${index}`] = "Enter a valid HTTP or HTTPS URL";
    });
    const salCodesError = getSalCodesError(v("salCode"));
    if (salCodesError) e.salCode = salCodesError;
    if (!v("city")) e.city = "City is required";
    if (!v("country")) e.country = "Country is required";
    if (!v("currentAddress")) e.currentAddress = "Current Address is required";
    if (v("nConsEmail") && !EMAIL_REGEX.test(v("nConsEmail"))) e.nConsEmail = "Enter a valid email address";
    if (!v("personalEmail")) e.personalEmail = "Personal Email ID is required";
    else if (!EMAIL_REGEX.test(v("personalEmail"))) e.personalEmail = "Enter a valid email address";
    return e;
  };

  const handleSave = () => {
    if (!canEdit) { ToastError("You do not have permission to edit"); return; }
    const e = validate();
    if (Object.keys(e).length) { setErrors(e); ToastError("Please fix the highlighted fields"); return; }

    const fd = new FormData();
    fd.append("submissionId", id);
    const fields = { ...form, salCode: normalizeSalCodes(form.salCode) };
    Object.keys(fields).forEach((k) => fd.append(k, (["dateOfBirth", "workVisaExpiryDate", "passportIssueDate", "passportExpiryDate"].includes(k)) ? isoToDmy(fields[k]) : k === "siemensIdReceivedMonth" ? (fields.hasSiemensIdCard === "Yes" ? ymToMy(fields[k]) : "") : String(fields[k] ?? "").trim()));
    fd.append("mobileNumber", buildPhone(phone.countryIso, phone.number));
    fd.append("whatsAppNumber", buildPhone(whatsapp.countryIso, whatsapp.number));
    if (newCopy) fd.append("passportCopy", newCopy);
    if (newPhoto) fd.append("passportPhoto", newPhoto);
    if (newPassportDocument) fd.append("passportDocument", newPassportDocument);
    employeeCertifications.filter((cert) => cert.name?.trim() || cert.expiryDate || cert.link?.trim() || cert.file).forEach((cert, index) => {
      fd.append(`employeeCertifications[${index}].Name`, (cert.name || "").trim());
      fd.append(`employeeCertifications[${index}].Link`, (cert.link || "").trim());
      fd.append(`employeeCertifications[${index}].ExpiryDate`, isoToDmy(cert.expiryDate));
      if (cert.file) fd.append("certificates", cert.file);
    });
    newCertificates.forEach((f) => fd.append("certificates", f));
    removedCertIds.forEach((cid) => fd.append("removeCertificateIds", cid));

    setLoading(true);
    postRequest("EmployeeOnboarding/Update", fd)
      .then(() => { ToastSuccess("Details updated successfully"); navigate("/onboarding"); })
      .catch((err) => {
        const data = err.response?.data;
        if (data?.errors && typeof data.errors === "object") setErrors(data.errors);
        ToastError(data?.message || "Failed to update details");
      })
      .finally(() => setLoading(false));
  };

  if (!form) return <LoadingMask loading={loading} />;

  const fileRow = (label, icon, name, type) => (
    <div className="flex items-center gap-[12px] p-[12px_16px] bg-[var(--bg)] mb-[12px] flex-wrap" style={{ border: "1px solid var(--border)", borderRadius: "var(--radius)" }}>
      {icon}
      <div className="min-w-[160px]" style={{ flex: 1 }}>
        <div className="text-[14px] font-semibold text-[var(--text-primary)]" >{label}</div>
        <div className="text-[12px] text-[var(--text-muted)]" style={{ wordBreak: "break-all" }}>{name || "N/A"}</div>
      </div>
      <Button variant="outline" type="button" className={cn("btn btn-outline", "p-[8px_12px]")} onClick={() => viewFile(type)}><Eye size={14} /> View</Button>
      <Button variant="outline" type="button" className={cn("btn btn-outline", "p-[8px_12px]")} onClick={() => downloadFile(type, name)}><Download size={14} /> Download</Button>
    </div>
  );

  return (
    <div>
      <LoadingMask loading={loading} />
      <div className="page-header">
        <div>
          <Breadcrumb icon={<UserCheck size={13} />} items={[{ label: "Onboarding", link: "/onboarding" }, { label: "View / Edit" }]} />
          <h1 className="page-title">{record.firstName} {record.lastName}</h1>
          <p className="page-subtitle">
            Submitted {dayjs(record.submittedAt).format("DD-MM-YYYY HH:mm")}
            {record.consentGiven ? ` · Consent confirmed${record.consentAt ? " on " + dayjs(record.consentAt).format("DD-MM-YYYY HH:mm") : ""}` : " · Consent not recorded"}
            {record.updatedAt ? ` · Last updated ${dayjs(record.updatedAt).format("DD-MM-YYYY HH:mm")} by ${record.updatedBy}` : ""}
          </p>
        </div>
        <Button variant="ghost" type="button" className={cn("icon-btn", "text-[var(--coral)]")} onClick={() => navigate("/onboarding")} ><X size={20} /></Button>
      </div>

      <div className="max-w-[900px] m-[0_auto]" >
        {!canEdit && (
          <div className="mb-[16px] p-[12px_16px] bg-warning-subtle text-warning text-[13px] font-semibold" style={{ borderRadius: "var(--radius)" }}>
            You have view-only access. Contact an Admin or Manager to change these details.
          </div>
        )}
        <fieldset disabled={!canEdit} className="p-[0px] m-[0px] min-w-[0px]" style={{ border: 0 }}>
          <Group title="About you">
            <div className="fc-row fc-row-2">
              <FormInput label="First name" required value={form.firstName} onChange={set("firstName")} error={errors.firstName} maxLength={100} />
              <FormInput label="Last name" required value={form.lastName} onChange={set("lastName")} error={errors.lastName} maxLength={100} />
              <FormDate label="Date of birth" required value={form.dateOfBirth} onChange={set("dateOfBirth")} error={errors.dateOfBirth} max={todayIso()} />
              <FormInput label="Place of birth" required value={form.placeOfBirth} onChange={set("placeOfBirth")} error={errors.placeOfBirth} maxLength={150} />
            </div>
          </Group>

          <Group title="Passport and site">
            <div className="fc-row fc-row-2">
              <FormInput label="Passport number" required value={form.passportNo} onChange={set("passportNo")} error={errors.passportNo} maxLength={20} />
              <FormDate label="Passport issue date" required value={form.passportIssueDate} max={todayIso()} onChange={set("passportIssueDate")} error={errors.passportIssueDate} />
              <FormDate label="Passport expiry date" required value={form.passportExpiryDate} min={form.passportIssueDate || undefined} onChange={set("passportExpiryDate")} error={errors.passportExpiryDate} />
              <SalCodeField value={form.salCode} onChange={set("salCode")} error={errors.salCode} />
              <FormSelect label="Status" required options={STATUS_OPTIONS} value={form.employeeStatus} onChange={set("employeeStatus")} error={errors.employeeStatus} />
              <div><div className="fc-label">Passport status</div><span className={`badge ${!record.passportStatus ? "badge-gray" : record.passportStatus === "Expired" ? "badge-red" : record.passportStatus === "Expiring Soon" ? "badge-yellow" : "badge-green"}`}>{record.passportStatus || "Not set"}</span></div>
            </div>
          </Group>

          <Group title="Right to work">
            <div className="fc-row fc-row-2">
              <FormInput label="Visa / work permit type" value={form.visaType} onChange={set("visaType")} error={errors.visaType} maxLength={100} />
              <FormDate label="Work visa expiry date" value={form.workVisaExpiryDate} onChange={set("workVisaExpiryDate")} error={errors.workVisaExpiryDate} />
              <FormSelect label="Valid Siemens ID card?" required options={[{ label: "Select", value: "" }, ...SIEMENS_OPTIONS]} value={form.hasSiemensIdCard}
                onChange={(e) => { set("hasSiemensIdCard")(e); if (e.target.value !== "Yes") setForm((p) => ({ ...p, siemensIdReceivedMonth: "" })); }} error={errors.hasSiemensIdCard} />
              {form.hasSiemensIdCard === "Yes" && (
                <FormMonth label="Siemens ID received month" required max={todayIso().slice(0, 7)} value={form.siemensIdReceivedMonth} onChange={set("siemensIdReceivedMonth")} error={errors.siemensIdReceivedMonth} />
              )}
              <FormInput label="Siemens GID" value={form.siemensGid} onChange={set("siemensGid")} hint="Optional internal reference; not collected on the public form." maxLength={100} />
            </div>
          </Group>

          <Group title="Contact">
            <div className="fc-row fc-row-2">
              <PhoneField label="Mobile number" required countryIso={phone.countryIso} number={phone.number}
                onChange={(v) => { setPhone(v); clearError("mobileNumber"); }} error={errors.mobileNumber} />
              <FormInput label="N-Cons email ID" type="email" value={form.nConsEmail} onChange={set("nConsEmail")} error={errors.nConsEmail} maxLength={150} />
              <FormSelect label="N-Cons email status" options={[{ label: "Select status", value: "" }, ...EMAIL_STATUS_OPTIONS]} value={form.nConsEmailStatus} onChange={set("nConsEmailStatus")} error={errors.nConsEmailStatus} />
              <div>
                <PhoneField label="WhatsApp number" countryIso={whatsapp.countryIso} number={whatsapp.number}
                  onChange={(v) => { setSameAsMobile(false); setWhatsapp(v); clearError("whatsAppNumber"); }} error={errors.whatsAppNumber} />
                <label className="flex items-center gap-[8px] mt-[8px] text-[13px] text-[var(--text-secondary)] cursor-pointer" >
                  <Checkbox checked={sameAsMobile} onCheckedChange={checked => ((e) => setSameAsMobile(e.target.checked))({ target: { checked: checked === true } })} className="cursor-pointer" />
                  Same as mobile number
                </label>
              </div>
              <FormInput label="Personal email ID" required type="email" value={form.personalEmail} onChange={set("personalEmail")} error={errors.personalEmail} maxLength={150} />
            </div>
          </Group>

          <Group title="Where you are now">
            <div className="fc-row fc-row-2">
              <FormInput label="City" required value={form.city} onChange={set("city")} error={errors.city} maxLength={100} />
              <FormInput label="Country" required value={form.country} onChange={set("country")} error={errors.country} maxLength={100} />
            </div>
            <FormTextarea label="Current address" required value={form.currentAddress} onChange={set("currentAddress")} error={errors.currentAddress} rows={3} maxLength={500} />
          </Group>

        </fieldset>

        <Group title="Documents">
          {fileRow("Passport copy", <FileText size={20} color="var(--primary)" />, record.passportCopyFileName, "PassportCopy")}
          {record.passportCopyFileName && canEdit && <Button type="button" variant="outline" className="btn btn-outline mb-3" onClick={() => removeStoredFile("PassportCopy", "passport copy")}><Trash2 size={14} /> Delete passport copy</Button>}
          {fileRow("Passport-size photo", <ImageIcon size={20} color="var(--primary)" />, record.passportPhotoFileName, "PassportPhoto")}
          {record.passportPhotoFileName && canEdit && <Button type="button" variant="outline" className="btn btn-outline mb-3" onClick={() => removeStoredFile("PassportPhoto", "passport-size photo")}><Trash2 size={14} /> Delete passport photo</Button>}
          {record.passportDocumentFileName && <div className="mb-[12px] flex flex-wrap items-center gap-2 text-[13px] text-[var(--text-secondary)]">Passport document: {record.passportDocumentFileName} <button type="button" className="btn btn-outline" onClick={async () => { const res = await getRequest(`EmployeeOnboarding/PassportDocument/${id}`, null, true); window.open(URL.createObjectURL(new Blob([res.data], { type: String(res.headers["content-type"] || "application/octet-stream") })), "_blank"); }}>View</button>{canEdit && <Button type="button" variant="outline" className="btn btn-outline" onClick={() => removeStoredFile("PassportDocument", "passport document")}><Trash2 size={14} /> Delete</Button>}</div>}
          {canEdit && <>
            <div className="text-[13px] text-[var(--text-muted)] m-[16px_0]" >To replace a document, upload a new file below. Leave empty to keep the current one.</div>
            <FileUploadBox id="edit-copy" label="Replace passport copy" hint="JPG, PNG or PDF · max 5 MB" accept=".jpg,.jpeg,.png,.pdf" file={newCopy}
              error={errors.passportCopy} icon={<FileText />} onSelect={pickFile("passportCopy", "Passport Copy", setNewCopy)} onRemove={() => setNewCopy(null)} optional />
            <FileUploadBox id="edit-photo" label="Replace passport-size photo" hint="JPG, PNG or PDF · max 5 MB" accept=".jpg,.jpeg,.png,.pdf" file={newPhoto}
              error={errors.passportPhoto} icon={<ImageIcon />} onSelect={pickFile("passportPhoto", "Passport-size Photo", setNewPhoto)} onRemove={() => setNewPhoto(null)} optional />
            <FileUploadBox id="edit-passport-document" label="Passport document" hint="JPG, PNG or PDF · max 5 MB" accept=".jpg,.jpeg,.png,.pdf" file={newPassportDocument}
              error={errors.passportDocument} icon={<FileText />} onSelect={pickFile("passportDocument", "Passport document", setNewPassportDocument)} onRemove={() => setNewPassportDocument(null)} optional />
          </>}
        </Group>

        <fieldset disabled={!canEdit} className="p-[0px] m-[0px] min-w-[0px]" style={{ border: 0 }}><Group title="Employee certifications">
          {employeeCertifications.map((cert, index) => <div key={cert.certificationId || index} className="fc-row fc-row-2" style={{ borderBottom: "1px solid var(--border)", paddingBottom: 12, marginBottom: 12 }}>
            <FormInput label="Certification name" value={cert.name || ""} onChange={(e) => setEmployeeCertifications((items) => items.map((x, i) => i === index ? { ...x, name: e.target.value } : x))} error={errors[`certificationName${index}`]} maxLength={150} />
            <FormDate label="Certification expiry date" value={cert.expiryDate || ""} onChange={(e) => setEmployeeCertifications((items) => items.map((x, i) => i === index ? { ...x, expiryDate: e.target.value } : x))} error={errors[`certificationExpiry${index}`]} />
            <FormInput label="Certification link" type="url" value={cert.link || ""} onChange={(e) => setEmployeeCertifications((items) => items.map((x, i) => i === index ? { ...x, link: e.target.value } : x))} error={errors[`certificationLink${index}`]} hint="Optional · https://…" maxLength={2048} />
            <FileUploadBox id={`edit-certification-file-${index}`} label="Certification file" hint="Optional · JPG, PNG or PDF · max 5 MB" accept=".jpg,.jpeg,.png,.pdf" file={cert.file || null} optional icon={<FileText />} onSelect={pickFile(`certificationFile${index}`, "Certification file", (file) => setEmployeeCertifications((items) => items.map((x, i) => i === index ? { ...x, file } : x)))} onRemove={() => setEmployeeCertifications((items) => items.map((x, i) => i === index ? { ...x, file: null } : x))} error={errors[`certificationFile${index}`]} />
            {cert.link && <a className="text-sm text-primary underline" href={cert.link} target="_blank" rel="noreferrer">Open certification link</a>}
            <div className="flex items-end gap-2 pb-1">
              {index === employeeCertifications.length - 1 && <Button type="button" variant="outline" className="btn btn-outline" onClick={() => setEmployeeCertifications((items) => [...items, { name: "", link: "", expiryDate: "" }])}><Plus size={14} /> Add</Button>}
              <Button type="button" variant="outline" className="btn btn-outline" onClick={() => setEmployeeCertifications((items) => items.filter((_, i) => i !== index))}><Trash2 size={14} /> Remove</Button>
              {cert.status && <span className={`badge ${cert.status === "Expired" ? "badge-red" : cert.status === "Expiring Soon" ? "badge-yellow" : "badge-green"}`}>{cert.status}</span>}
            </div>
          </div>)}
          {employeeCertifications.length === 0 && <Button type="button" variant="outline" className="btn btn-outline" onClick={() => setEmployeeCertifications([{ name: "", link: "", expiryDate: "" }])}><Plus size={14} /> Add certification</Button>}
        </Group></fieldset>

        <Group title={`Certificates (${keptCertificates.length}${newCertificates.length ? ` + ${newCertificates.length} new` : ""})`}>
          {certificates.length === 0 ? (
            <div className="text-[13px] text-[var(--text-muted)] mb-[16px]" >No certificates have been uploaded yet.</div>
          ) : certificates.map((c) => {
            const removed = removedCertIds.includes(c.certificateId);
            return (
              <div key={c.certificateId} className="flex items-center gap-[12px] p-[12px_16px] bg-[var(--bg)] mb-[12px] flex-wrap" style={{ border: `1px solid ${removed ? "var(--coral)" : "var(--border)"}`, borderRadius: "var(--radius)", opacity: removed ? 0.6 : 1 }}>
                <FileText size={20} color="var(--primary)" />
                <div className="min-w-[160px]" style={{ flex: 1 }}>
                  <div className="text-[14px] font-semibold text-[var(--text-primary)]" style={{ wordBreak: "break-all", textDecoration: removed ? "line-through" : "none" }}>{c.fileName}</div>
                  <div className="text-[12px]" style={{ color: removed ? "var(--coral)" : "var(--text-muted)" }}>
                    {removed ? "Will be deleted when you save" : `${(c.fileSize / 1024 / 1024).toFixed(2)} MB`}
                  </div>
                </div>
                {!removed && <Button variant="outline" type="button" className={cn("btn btn-outline", "p-[8px_12px]")} onClick={() => viewCertificate(c)}><Eye size={14} /> View</Button>}
                {!removed && <Button variant="outline" type="button" className={cn("btn btn-outline", "p-[8px_12px]")} onClick={() => downloadCertificate(c)}><Download size={14} /> Download</Button>}
                <Button variant="outline" type="button" className={cn("btn btn-outline", "p-[8px_12px]", removed && "text-[var(--primary)]")} onClick={() => setRemovedCertIds((ids) => removed ? ids.filter((cid) => cid !== c.certificateId) : [...ids, c.certificateId])}>{removed ? "Undo remove" : <><Trash2 size={14} /> Remove</>}</Button>
              </div>
            );
          })}

          {/* {canEdit && <MultiFileUploadBox
            id="edit-certificates"
            label="Add certificates"
            hint={`New uploads only · ${slotsLeft} slot${slotsLeft === 1 ? "" : "s"} available after existing certificates · ${mbLeft.toFixed(2)} MB remaining (max ${MAX_CERTIFICATES} files, ${MAX_CERTIFICATES_TOTAL_MB} MB total) · JPG, PNG or PDF`}
            accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
            files={newCertificates}
            max={slotsLeft}
            maxTotalMb={Number(mbLeft.toFixed(2))}
            countLabel={`New files selected: ${newCertificates.length} · ${slotsLeft} upload slot${slotsLeft === 1 ? "" : "s"} available`}
            error={errors.certificates}
            onAdd={addCertificates}
            onRemove={(idx) => { setNewCertificates((prev) => prev.filter((_, k) => k !== idx)); clearError("certificates"); }}
          />} */}
        </Group>

        <div className="flex justify-end gap-[12px] mb-[32px]" >
          <Button variant="outline" type="button" className={cn("btn btn-outline", "min-w-[120px] h-[42px] justify-center")} onClick={() => navigate("/onboarding")}>{canEdit ? "Cancel" : "Back"}</Button>
          {canEdit && <Button variant="default" type="button" className={cn("btn btn-primary", "min-w-[150px] h-[42px] justify-center")} onClick={handleSave} disabled={loading}><Save size={15} /> Save changes</Button>}
        </div>
      </div>
    </div>
  );
}

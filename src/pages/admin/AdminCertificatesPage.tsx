import React, { useState } from "react";
import {
  Award,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  Layers,
  Loader2,
  Pencil,
  Plus,
  QrCode,
  Search,
  Trash2,
  X,
} from "lucide-react";
import {
  useBatchGenerateNepCertificatesMutation,
  useCreateAdminCertificateMutation,
  useDeleteAdminCertificateMutation,
  useGetAdminCertificatesQuery,
  useGetCertificateNepBatchesQuery,
  useLazyGetAdminCertificateQrQuery,
  useUpdateAdminCertificateMutation,
} from "../../store/apiSlice";

export default function AdminCertificatesPage() {
  const [search, setSearch] = useState("");
  const { data, isLoading, refetch } = useGetAdminCertificatesQuery(search);
  const [createCert, { isLoading: isCreating }] = useCreateAdminCertificateMutation();
  const [updateCert, { isLoading: isUpdating }] = useUpdateAdminCertificateMutation();
  const [deleteCert] = useDeleteAdminCertificateMutation();
  const [fetchQr, { isFetching: isLoadingQr }] = useLazyGetAdminCertificateQrQuery();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [certificateNumber, setCertificateNumber] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [description, setDescription] = useState("");
  const [programName, setProgramName] = useState("");
  const [issuedAt, setIssuedAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [status, setStatus] = useState<"ACTIVE" | "REVOKED">("ACTIVE");

  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [qrModal, setQrModal] = useState<{
    certificateNumber: string;
    verifyUrl: string;
    svg: string;
    pngDataUrl: string;
  } | null>(null);

  // Batch NEP Certificate Modal
  const [batchModalOpen, setBatchModalOpen] = useState(false);
  const { data: nepBatchesData, isFetching: nepBatchesLoading } = useGetCertificateNepBatchesQuery(
    undefined,
    { skip: !batchModalOpen }
  );
  const [batchGenerate, { isLoading: isBatchGenerating }] = useBatchGenerateNepCertificatesMutation();
  const [batchId, setBatchId] = useState("");
  const [batchProgramName, setBatchProgramName] = useState("");
  const [batchMentorName, setBatchMentorName] = useState("");
  const [batchCredits, setBatchCredits] = useState("4");
  const [batchHours, setBatchHours] = useState("120");
  const [batchIssuedAt, setBatchIssuedAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [batchError, setBatchError] = useState<string | null>(null);

  const handleBatchGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setBatchError(null);
    if (!batchId) {
      setBatchError("Please select a batch.");
      return;
    }
    try {
      const res = await batchGenerate({
        batchId,
        programName: batchProgramName.trim() || null,
        mentorName: batchMentorName.trim() || null,
        credits: Number(batchCredits) || 4,
        durationHours: Number(batchHours) || 120,
        issuedAt: batchIssuedAt || null,
      }).unwrap();
      setBatchModalOpen(false);
      setFeedback(
        `Batch "${res.batchName}": generated ${res.generated} NEP certificate(s), skipped ${res.skipped} (existing/blank).`
      );
      refetch();
    } catch (err: any) {
      setBatchError(err?.data?.error || err?.data?.message || "Failed to generate batch certificates.");
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setCertificateNumber("");
    setRecipientName("");
    setDescription("");
    setProgramName("");
    setIssuedAt(new Date().toISOString().slice(0, 10));
    setStatus("ACTIVE");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setFeedback(null);
    if (!certificateNumber.trim() || !recipientName.trim() || !description.trim()) {
      setErrorMsg("Certificate number, recipient name, and description are required.");
      return;
    }

    try {
      const payload = {
        certificateNumber: certificateNumber.trim(),
        recipientName: recipientName.trim(),
        description: description.trim(),
        programName: programName.trim() || null,
        issuedAt: issuedAt.trim() || null,
        status,
      };
      if (editingId) {
        await updateCert({ id: editingId, ...payload }).unwrap();
        setFeedback(`Updated certificate ${payload.certificateNumber}.`);
      } else {
        await createCert(payload).unwrap();
        setFeedback(`Added certificate ${payload.certificateNumber}.`);
      }
      resetForm();
      refetch();
    } catch (err: any) {
      setErrorMsg(err?.data?.error || err?.data?.message || "Failed to save certificate.");
    }
  };

  const handleEdit = (c: any) => {
    setEditingId(c.id);
    setCertificateNumber(c.certificateNumber || "");
    setRecipientName(c.recipientName || "");
    setDescription(c.description || "");
    setProgramName(c.programName || "");
    setIssuedAt(c.issuedAt || new Date().toISOString().slice(0, 10));
    setStatus(c.status === "REVOKED" ? "REVOKED" : "ACTIVE");
    setErrorMsg(null);
    setFeedback(null);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDelete = async (c: any) => {
    if (!window.confirm(`Delete certificate ${c.certificateNumber} (${c.recipientName})?`)) {
      return;
    }
    try {
      await deleteCert(c.id).unwrap();
      if (editingId === c.id) resetForm();
      refetch();
    } catch (err: any) {
      setErrorMsg(err?.data?.error || "Failed to delete certificate.");
    }
  };

  const handleOpenQr = async (c: any) => {
    try {
      const res = await fetchQr(c.id).unwrap();
      setQrModal(res);
    } catch (err: any) {
      setErrorMsg(err?.data?.error || "Failed to generate QR code.");
    }
  };

  const handleCopy = (id: string, url: string) => {
    navigator.clipboard.writeText(url);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const downloadDataUrl = (href: string, filename: string) => {
    const a = document.createElement("a");
    a.href = href;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const downloadSvg = (svg: string, filename: string) => {
    const blob = new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    downloadDataUrl(url, filename);
    URL.revokeObjectURL(url);
  };

  const items: any[] = data?.certificates || [];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-600/10 text-blue-600 flex items-center justify-center">
            <Award className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">
              Certificates &amp; Verification QR
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Issue, manage, and generate verification QR codes for{" "}
              <span className="font-mono font-semibold">unisole.org/verify</span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setBatchError(null);
            setBatchModalOpen(true);
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer shadow-xs"
        >
          <Layers className="w-4 h-4" />
          <span>Batch Generate (NEP)</span>
        </button>
      </div>

      {/* Add / Edit Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-5 space-y-4 shadow-xs"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Plus className="w-4 h-4 text-blue-600" />
            {editingId ? "Edit Certificate" : "Add New Certificate"}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-semibold text-slate-500 hover:text-slate-700 cursor-pointer"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
              Certificate Number *
            </label>
            <input
              type="text"
              value={certificateNumber}
              onChange={(e) => setCertificateNumber(e.target.value)}
              placeholder="e.g. UNISOLE-2026-001"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
              required
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
              Student / Recipient Name *
            </label>
            <input
              type="text"
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
              placeholder="e.g. Aarav Sharma"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              required
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
              Program / Course (optional)
            </label>
            <input
              type="text"
              value={programName}
              onChange={(e) => setProgramName(e.target.value)}
              placeholder="e.g. AI Agent Engineering"
              className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                Issue Date
              </label>
              <input
                type="date"
                value={issuedAt}
                onChange={(e) => setIssuedAt(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as "ACTIVE" | "REVOKED")}
                className="w-full px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
              >
                <option value="ACTIVE">ACTIVE</option>
                <option value="REVOKED">REVOKED</option>
              </select>
            </div>
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
            Certificate Description *
          </label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="e.g. Successfully completed the 12-week AI Agent Engineering Bootcamp with hands-on projects in Python, LLMs, and RAG systems."
            className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            required
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            {feedback && (
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600">
                <CheckCircle2 className="w-4 h-4" />
                {feedback}
              </span>
            )}
            {errorMsg && (
              <span className="text-xs font-semibold text-rose-600">{errorMsg}</span>
            )}
          </div>
          <button
            type="submit"
            disabled={isCreating || isUpdating}
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
          >
            {isCreating || isUpdating
              ? "Saving..."
              : editingId
              ? "Update Certificate"
              : "Add Certificate"}
          </button>
        </div>
      </form>

      {/* Search & Registry List */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1120] p-5 space-y-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">
            Issued Certificates ({items.length})
          </h2>
          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search certificate #, name..."
              className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
            />
          </div>
        </div>

        {isLoading ? (
          <p className="text-xs text-slate-500 py-6 text-center">Loading certificates...</p>
        ) : items.length === 0 ? (
          <p className="text-xs text-slate-500 py-8 text-center">
            No certificates found. Add your first certificate above.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="py-2.5 px-3 font-bold">Certificate #</th>
                  <th className="py-2.5 px-3 font-bold">Recipient</th>
                  <th className="py-2.5 px-3 font-bold">Description</th>
                  <th className="py-2.5 px-3 font-bold">Issued</th>
                  <th className="py-2.5 px-3 font-bold">Status</th>
                  <th className="py-2.5 px-3 font-bold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {items.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40">
                    <td className="py-3 px-3 font-mono font-bold text-slate-900 dark:text-white whitespace-nowrap">
                      {c.certificateNumber}
                    </td>
                    <td className="py-3 px-3">
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {c.recipientName}
                      </div>
                      {c.programName && (
                        <div className="text-[11px] text-slate-500">{c.programName}</div>
                      )}
                    </td>
                    <td className="py-3 px-3 text-slate-600 dark:text-slate-300 max-w-md">
                      {c.description}
                    </td>
                    <td className="py-3 px-3 text-slate-500 whitespace-nowrap">
                      {c.issuedAt || "—"}
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          c.status === "ACTIVE"
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : "bg-rose-50 text-rose-700 border border-rose-200"
                        }`}
                      >
                        {c.status}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenQr(c)}
                          disabled={isLoadingQr}
                          title="View & Download QR Code"
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-blue-50 text-blue-600 cursor-pointer"
                        >
                          <QrCode className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopy(c.id, c.verifyUrl)}
                          title="Copy Verification Link"
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 text-slate-600 cursor-pointer"
                        >
                          {copiedId === c.id ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleEdit(c)}
                          title="Edit"
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 text-slate-600 cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(c)}
                          title="Delete"
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-rose-50 text-rose-600 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* QR Code Modal */}
      {qrModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0B1120] rounded-2xl border border-slate-200 dark:border-slate-800 max-w-sm w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Verification QR Code
                </h3>
                <p className="text-xs font-mono text-slate-500">{qrModal.certificateNumber}</p>
              </div>
              <button
                type="button"
                onClick={() => setQrModal(null)}
                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex justify-center p-4 rounded-xl bg-white border border-slate-200">
              <img
                src={qrModal.pngDataUrl}
                alt={`QR for ${qrModal.certificateNumber}`}
                className="w-52 h-52 object-contain"
              />
            </div>

            <a
              href={qrModal.verifyUrl}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-center gap-1.5 text-xs text-blue-600 hover:underline break-all text-center"
            >
              <span>{qrModal.verifyUrl}</span>
              <ExternalLink className="w-3 h-3 shrink-0" />
            </a>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() =>
                  downloadDataUrl(qrModal.pngDataUrl, `${qrModal.certificateNumber}-qr.png`)
                }
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download PNG
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadSvg(qrModal.svg, `${qrModal.certificateNumber}-qr.svg`)
                }
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 text-xs font-bold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Download SVG
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Batch Generate NEP Certificates Modal */}
      {batchModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#0B1120] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Batch Generate NEP 2025 Certificates
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Auto-includes Marks (/100), 4 Credits / 120 Hours, Roll No., &amp; External Mentor.
                </p>
              </div>
              <button
                type="button"
                onClick={() => !isBatchGenerating && setBatchModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleBatchGenerate} className="p-5 space-y-3.5">
              {batchError && (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 text-xs font-semibold text-rose-700">
                  {batchError}
                </div>
              )}

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Select Internship Batch *
                </span>
                <select
                  required
                  value={batchId}
                  onChange={(e) => {
                    const id = e.target.value;
                    setBatchId(id);
                    const found = (nepBatchesData?.batches || []).find((b) => b.id === id);
                    if (found) {
                      if (!batchProgramName && found.pathwayTitle) setBatchProgramName(found.pathwayTitle);
                      if (!batchMentorName && found.mentorName) setBatchMentorName(found.mentorName);
                    }
                  }}
                  className="w-full px-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                >
                  <option value="">
                    {nepBatchesLoading ? "Loading batches..." : "Choose a batch..."}
                  </option>
                  {(nepBatchesData?.batches || []).map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.studentCount} students)
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Program Name (optional override)
                </span>
                <input
                  value={batchProgramName}
                  onChange={(e) => setBatchProgramName(e.target.value)}
                  placeholder="Defaults to batch pathway title"
                  className="w-full px-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  External Mentor Name (optional override)
                </span>
                <input
                  value={batchMentorName}
                  onChange={(e) => setBatchMentorName(e.target.value)}
                  placeholder="Defaults to assigned batch mentor"
                  className="w-full px-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                />
              </label>

              <div className="grid grid-cols-3 gap-2.5">
                <label className="space-y-1">
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Credits
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={batchCredits}
                    onChange={(e) => setBatchCredits(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Hours
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={batchHours}
                    onChange={(e) => setBatchHours(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Issue Date
                  </span>
                  <input
                    type="date"
                    value={batchIssuedAt}
                    onChange={(e) => setBatchIssuedAt(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                  />
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => !isBatchGenerating && setBatchModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isBatchGenerating}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50 cursor-pointer"
                >
                  {isBatchGenerating ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Layers className="w-3.5 h-3.5" />
                  )}
                  <span>Generate for Batch</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}


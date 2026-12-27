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
import { toast } from "sonner";
import {
  useBatchGenerateNepCertificatesMutation,
  useCreateAdminCertificateMutation,
  useDeleteAdminCertificateMutation,
  useGetAdminCertificatesQuery,
  useGetCertificateNepBatchesQuery,
  useLazyGetAdminCertificateQrQuery,
  useUpdateAdminCertificateMutation,
} from "../../store/apiSlice";
import { PageShell, Skeleton, EmptyState } from "../../components/ui/PageShell";
import Button from "../../components/ui/Button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../../components/ui/Dialog";
import { ConfirmDialog } from "../../components/ui/AlertDialog";

const inputClass =
  "w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 transition-colors";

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

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null);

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
      toast.success(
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
    if (!certificateNumber.trim() || !recipientName.trim() || !description.trim()) {
      toast.error("Certificate number, recipient name, and description are required.");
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
        toast.success(`Updated certificate ${payload.certificateNumber}.`);
      } else {
        await createCert(payload).unwrap();
        toast.success(`Added certificate ${payload.certificateNumber}.`);
      }
      resetForm();
      refetch();
    } catch (err: any) {
      toast.error(err?.data?.error || err?.data?.message || "Failed to save certificate.");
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
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteCert(deleteTarget.id).unwrap();
      if (editingId === deleteTarget.id) resetForm();
      toast.success(`Deleted certificate ${deleteTarget.certificateNumber}.`);
      refetch();
    } catch (err: any) {
      toast.error(err?.data?.error || "Failed to delete certificate.");
    } finally {
      setDeleteTarget(null);
    }
  };

  const handleOpenQr = async (c: any) => {
    try {
      const res = await fetchQr(c.id).unwrap();
      setQrModal(res);
    } catch (err: any) {
      toast.error(err?.data?.error || "Failed to generate QR code.");
    }
  };

  const handleCopy = (id: string, url: string) => {
    navigator.clipboard.writeText(url);
    setCopiedId(id);
    toast.success("Verification link copied.");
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
    <PageShell
      title="Certificates & Verification QR"
      description="Issue, manage, and generate verification QR codes for unisole.org/verify."
      className="max-w-6xl"
      actions={
        <Button
          type="button"
          size="sm"
          variant="success"
          icon={Layers}
          onClick={() => {
            setBatchError(null);
            setBatchModalOpen(true);
          }}
        >
          Batch Generate (NEP)
        </Button>
      }
    >
      {/* Add / Edit Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111113] p-5 space-y-4"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50 flex items-center gap-2">
            <Plus className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            {editingId ? "Edit Certificate" : "Add New Certificate"}
          </h2>
          {editingId && (
            <Button type="button" variant="ghost" size="sm" onClick={resetForm}>
              Cancel Edit
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-1">
              Certificate Number *
            </label>
            <input
              type="text"
              value={certificateNumber}
              onChange={(e) => setCertificateNumber(e.target.value)}
              placeholder="e.g. UNISOLE-2026-001"
              className={`${inputClass} font-mono`}
              required
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-1">
              Student / Recipient Name *
            </label>
            <input
              type="text"
              value={recipientName}
              onChange={(e) => setRecipientName(e.target.value)}
              placeholder="e.g. Aarav Sharma"
              className={inputClass}
              required
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-1">
              Program / Course (optional)
            </label>
            <input
              type="text"
              value={programName}
              onChange={(e) => setProgramName(e.target.value)}
              placeholder="e.g. AI Agent Engineering"
              className={inputClass}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                Issue Date
              </label>
              <input
                type="date"
                value={issuedAt}
                onChange={(e) => setIssuedAt(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as "ACTIVE" | "REVOKED")}
                className={inputClass}
              >
                <option value="ACTIVE">ACTIVE</option>
                <option value="REVOKED">REVOKED</option>
              </select>
            </div>
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-1">
            Certificate Description *
          </label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="e.g. Successfully completed the 12-week AI Agent Engineering Bootcamp with hands-on projects in Python, LLMs, and RAG systems."
            className={inputClass}
            required
          />
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <Button type="submit" size="sm" loading={isCreating || isUpdating}>
            {editingId ? "Update Certificate" : "Add Certificate"}
          </Button>
        </div>
      </form>

      {/* Search & Registry List */}
      <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#111113] overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-200/70 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-zinc-950 dark:text-zinc-50 tabular-nums">
            Issued Certificates ({items.length})
          </h2>
          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search certificate #, name..."
              className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 text-xs text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400"
            />
          </div>
        </div>

        {isLoading ? (
          <div className="p-5 space-y-3">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="flex items-center justify-between gap-4">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-4 flex-1 max-w-xs" />
                <Skeleton className="h-5 w-16 rounded-md" />
              </div>
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Award}
              title="No certificates found"
              description="Issue your first certificate using the form above, or try a different search query."
              className="border-0 bg-transparent dark:bg-transparent py-10"
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-zinc-200/70 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-900/40 text-zinc-500 dark:text-zinc-400">
                  <th className="py-2.5 px-4 font-medium">Certificate #</th>
                  <th className="py-2.5 px-4 font-medium">Recipient</th>
                  <th className="py-2.5 px-4 font-medium">Description</th>
                  <th className="py-2.5 px-4 font-medium">Issued</th>
                  <th className="py-2.5 px-4 font-medium">Status</th>
                  <th className="py-2.5 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200/60 dark:divide-zinc-800/70">
                {items.map((c) => (
                  <tr
                    key={c.id}
                    className="hover:bg-zinc-50/80 dark:hover:bg-zinc-800/35 transition-colors"
                  >
                    <td className="py-3 px-4 font-mono font-semibold text-zinc-950 dark:text-zinc-50 whitespace-nowrap">
                      {c.certificateNumber}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-zinc-950 dark:text-zinc-50">
                        {c.recipientName}
                      </div>
                      {c.programName && (
                        <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                          {c.programName}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 text-zinc-600 dark:text-zinc-300 max-w-md">
                      {c.description}
                    </td>
                    <td className="py-3 px-4 text-zinc-500 dark:text-zinc-400 whitespace-nowrap tabular-nums">
                      {c.issuedAt || "—"}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border ${
                          c.status === "ACTIVE"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/25"
                            : "bg-red-50 text-red-700 border-red-200 dark:bg-red-500/10 dark:text-red-300 dark:border-red-500/25"
                        }`}
                      >
                        {c.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleOpenQr(c)}
                          disabled={isLoadingQr}
                          title="View & Download QR Code"
                          className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-indigo-50 hover:border-indigo-200 dark:hover:bg-indigo-500/15 dark:hover:border-indigo-500/30 text-indigo-600 dark:text-indigo-400 transition-colors cursor-pointer"
                        >
                          <QrCode className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopy(c.id, c.verifyUrl)}
                          title="Copy Verification Link"
                          className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-400 transition-colors cursor-pointer"
                        >
                          {copiedId === c.id ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleEdit(c)}
                          title="Edit"
                          className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-400 transition-colors cursor-pointer"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(c)}
                          title="Delete"
                          className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-red-50 hover:border-red-200 dark:hover:bg-red-500/15 dark:hover:border-red-500/30 text-red-600 dark:text-red-400 transition-colors cursor-pointer"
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

      {/* Radix QR Code Dialog */}
      <Dialog open={!!qrModal} onOpenChange={(open) => !open && setQrModal(null)}>
        <DialogContent className="max-w-sm">
          {qrModal && (
            <>
              <DialogHeader>
                <DialogTitle>Verification QR Code</DialogTitle>
                <DialogDescription className="font-mono">
                  {qrModal.certificateNumber}
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-4">
                <div className="flex justify-center p-4 rounded-xl bg-white border border-zinc-200">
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
                  className="flex items-center justify-center gap-1.5 text-xs text-indigo-600 dark:text-indigo-400 hover:underline break-all text-center"
                >
                  <span>{qrModal.verifyUrl}</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>

                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    size="sm"
                    icon={Download}
                    onClick={() =>
                      downloadDataUrl(qrModal.pngDataUrl, `${qrModal.certificateNumber}-qr.png`)
                    }
                  >
                    Download PNG
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    icon={Download}
                    onClick={() =>
                      downloadSvg(qrModal.svg, `${qrModal.certificateNumber}-qr.svg`)
                    }
                  >
                    Download SVG
                  </Button>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Batch Generate NEP Certificates Modal */}
      {batchModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/60 backdrop-blur-xs p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#111113] border border-zinc-200 dark:border-zinc-800 shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-200/70 dark:border-zinc-800">
              <div>
                <h2 className="text-base font-bold text-zinc-950 dark:text-white">
                  Batch Generate NEP 2025 Certificates
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Auto-includes Marks (/100), 4 Credits / 120 Hours, Roll No., &amp; External Mentor.
                </p>
              </div>
              <button
                type="button"
                onClick={() => !isBatchGenerating && setBatchModalOpen(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleBatchGenerate} className="p-5 space-y-3.5">
              {batchError && (
                <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 text-xs font-semibold text-red-700">
                  {batchError}
                </div>
              )}

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">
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
                  className="w-full px-3 py-2 rounded-lg text-xs bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800"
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
                <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                  Program Name (optional override)
                </span>
                <input
                  value={batchProgramName}
                  onChange={(e) => setBatchProgramName(e.target.value)}
                  placeholder="Defaults to batch pathway title"
                  className="w-full px-3 py-2 rounded-lg text-xs bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                  External Mentor Name (optional override)
                </span>
                <input
                  value={batchMentorName}
                  onChange={(e) => setBatchMentorName(e.target.value)}
                  placeholder="Defaults to assigned batch mentor"
                  className="w-full px-3 py-2 rounded-lg text-xs bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800"
                />
              </label>

              <div className="grid grid-cols-3 gap-2.5">
                <label className="space-y-1">
                  <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                    Credits
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={batchCredits}
                    onChange={(e) => setBatchCredits(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg text-xs bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                    Hours
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={batchHours}
                    onChange={(e) => setBatchHours(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg text-xs bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">
                    Issue Date
                  </span>
                  <input
                    type="date"
                    value={batchIssuedAt}
                    onChange={(e) => setBatchIssuedAt(e.target.value)}
                    className="w-full px-2.5 py-2 rounded-lg text-xs bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800"
                  />
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-100 dark:border-zinc-800">
                <Button type="button" variant="outline" size="sm" onClick={() => !isBatchGenerating && setBatchModalOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" variant="success" size="sm" loading={isBatchGenerating} icon={Layers}>
                  Generate for Batch
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Radix Delete Confirmation Dialog */}
      <ConfirmDialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete certificate?"
        description={
          deleteTarget
            ? `This will permanently remove ${deleteTarget.certificateNumber} (${deleteTarget.recipientName}) from the verification registry.`
            : ""
        }
        confirmLabel="Delete"
        variant="danger"
        onConfirm={handleConfirmDelete}
      />
    </PageShell>
  );
}

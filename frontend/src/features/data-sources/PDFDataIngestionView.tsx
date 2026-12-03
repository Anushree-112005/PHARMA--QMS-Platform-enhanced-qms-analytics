import { ModalOverlay } from '../../components/shared/ModalOverlay';
import React, { useState, useEffect, useRef } from 'react';
import {
  UploadCloud,
  FileText,
  CheckCircle2,
  AlertTriangle,
  Clock,
  RefreshCw,
  Search,
  Eye,
  FileCheck,
  ShieldCheck,
  Layers,
  ArrowRight,
  X,
  FileCode,
  Check
} from 'lucide-react';
import { api } from '../../lib/api';

interface PDFDataIngestionViewProps {
  onNavigateTab?: (tab: string) => void;
}

export const PDFDataIngestionView: React.FC<PDFDataIngestionViewProps> = ({ onNavigateTab }) => {
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Upload modal state
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadCategory, setUploadCategory] = useState('Deviation');
  const [uploadSourceSystem, setUploadSourceSystem] = useState('PDF Upload');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<any | null>(null);

  // Detail modal state
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [docDetail, setDocDetail] = useState<any | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchHistory = async () => {
    try {
      setLoading(true);
      const data = await api.getIngestionHistory({
        category: categoryFilter,
        status_filter: statusFilter
      });
      setHistory(data);
    } catch (err: any) {
      console.error('Error fetching ingestion history:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, [categoryFilter, statusFilter]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const f = e.target.files[0];
      if (!f.name.toLowerCase().endsWith('.pdf')) {
        setUploadError('Only official QMS PDF documents (.pdf) are supported.');
        setSelectedFile(null);
        return;
      }
      setSelectedFile(f);
      setUploadError(null);
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      setUploadError('Please select a PDF document to upload.');
      return;
    }

    try {
      setUploading(true);
      setUploadError(null);
      const fd = new FormData();
      fd.append('file', selectedFile);
      fd.append('doc_category', uploadCategory);
      fd.append('source_system', uploadSourceSystem);

      const res = await api.uploadSourceQMSPDF(fd);
      setUploadSuccess(res);
      setSelectedFile(null);
      fetchHistory();
    } catch (err: any) {
      setUploadError(err.message || 'Failed to upload and extract document.');
    } finally {
      setUploading(false);
    }
  };

  const openDocumentDetail = async (id: string) => {
    try {
      setSelectedDocId(id);
      setDetailLoading(true);
      const detail = await api.getIngestionDocumentDetail(id);
      setDocDetail(detail);
    } catch (err) {
      console.error('Error loading document detail:', err);
    } finally {
      setDetailLoading(false);
    }
  };

  const handleVerifyDocument = async (newStatus: string) => {
    if (!selectedDocId) return;
    try {
      await api.validateSourceDocument(selectedDocId, { status: newStatus, notes: 'Analyst verification' });
      openDocumentDetail(selectedDocId);
      fetchHistory();
    } catch (err: any) {
      alert(err.message);
    }
  };

  const filteredHistory = history.filter((item) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      item.filename.toLowerCase().includes(q) ||
      item.doc_code.toLowerCase().includes(q) ||
      item.doc_category.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900">PDF Data Ingestion Pipeline</h1>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
              Multi-Type QMS Parser
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Ingest official QMS Deviation, Investigation, CAPA, Change Control, and BMR PDF reports with automated extraction and normalization.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={fetchHistory}
            className="px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors shadow-2xs"
          >
            <RefreshCw className="w-3.5 h-3.5 text-slate-500" />
            <span>Refresh</span>
          </button>
          <button
            onClick={() => {
              setShowUploadModal(true);
              setUploadSuccess(null);
              setUploadError(null);
            }}
            className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-md text-xs font-medium flex items-center gap-2 transition-colors shadow-2xs cursor-pointer"
          >
            <UploadCloud className="w-4 h-4" />
            <span>Ingest QMS PDF</span>
          </button>
        </div>
      </div>

      {/* Processing Pipeline Stages Card */}
      <div className="bg-slate-50 border border-slate-200 rounded-lg p-4">
        <h3 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-3">AI Document Ingestion Workflow</h3>
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-center">
          <div className="bg-white p-3 rounded border border-slate-200 shadow-2xs">
            <div className="text-[10px] font-bold text-slate-400">STAGE 1</div>
            <div className="text-xs font-semibold text-slate-800 mt-1">1. PDF Receipt</div>
            <p className="text-[10px] text-slate-500 mt-0.5">SHA-256 hash & tamper check</p>
          </div>
          <div className="bg-white p-3 rounded border border-slate-200 shadow-2xs">
            <div className="text-[10px] font-bold text-blue-500">STAGE 2</div>
            <div className="text-xs font-semibold text-slate-800 mt-1">2. Text & OCR</div>
            <p className="text-[10px] text-slate-500 mt-0.5">Native PDF table & text extraction</p>
          </div>
          <div className="bg-white p-3 rounded border border-slate-200 shadow-2xs">
            <div className="text-[10px] font-bold text-indigo-500">STAGE 3</div>
            <div className="text-xs font-semibold text-slate-800 mt-1">3. Field Extraction</div>
            <p className="text-[10px] text-slate-500 mt-0.5">Sections, IDs, dates, root causes</p>
          </div>
          <div className="bg-white p-3 rounded border border-slate-200 shadow-2xs">
            <div className="text-[10px] font-bold text-amber-500">STAGE 4</div>
            <div className="text-xs font-semibold text-slate-800 mt-1">4. Normalization</div>
            <p className="text-[10px] text-slate-500 mt-0.5">ISO dates, units & department mapping</p>
          </div>
          <div className="bg-white p-3 rounded border border-slate-200 shadow-2xs">
            <div className="text-[10px] font-bold text-emerald-500">STAGE 5</div>
            <div className="text-xs font-semibold text-slate-800 mt-1">5. Analytical Record</div>
            <p className="text-[10px] text-slate-500 mt-0.5">Ready for trends & variation analysis</p>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col md:flex-row items-center justify-between gap-3 bg-white p-3 rounded-lg border border-slate-200">
        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="relative w-full md:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search filename, doc code..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-300 rounded-md focus:outline-none focus:ring-1 focus:ring-blue-500"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="text-xs border border-slate-300 rounded-md px-2.5 py-1.5 text-slate-700 bg-white"
          >
            <option value="ALL">All Categories</option>
            <option value="Deviation">Deviation Reports</option>
            <option value="Investigation">Investigation Reports</option>
            <option value="CAPA">CAPA Reports</option>
            <option value="ChangeControl">Change Control Reports</option>
            <option value="BMR">BMR Process Records</option>
            <option value="AnalyticalReport">Analytical QC Reports</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs border border-slate-300 rounded-md px-2.5 py-1.5 text-slate-700 bg-white"
          >
            <option value="ALL">All Statuses</option>
            <option value="Validated">Validated</option>
            <option value="Validation Required">Validation Required</option>
            <option value="Uploaded">Uploaded</option>
            <option value="Rejected">Rejected</option>
          </select>
        </div>

        <div className="text-xs text-slate-500 font-medium">
          Showing {filteredHistory.length} ingested source document{filteredHistory.length === 1 ? '' : 's'}
        </div>
      </div>

      {/* Documents Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold text-slate-600 uppercase tracking-wider">
                <th className="py-2.5 px-4">Document Code</th>
                <th className="py-2.5 px-4">Filename</th>
                <th className="py-2.5 px-4">Category</th>
                <th className="py-2.5 px-4">Source System</th>
                <th className="py-2.5 px-4">Records Extracted</th>
                <th className="py-2.5 px-4">Ingestion Status</th>
                <th className="py-2.5 px-4">Import Date</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    Loading ingested document records...
                  </td>
                </tr>
              ) : filteredHistory.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500">
                    No ingested QMS PDF records found. Click &quot;Ingest QMS PDF&quot; to upload an official report.
                  </td>
                </tr>
              ) : (
                filteredHistory.map((doc) => (
                  <tr key={doc.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 font-mono font-semibold text-blue-600">{doc.doc_code}</td>
                    <td className="py-3 px-4 font-medium text-slate-900 max-w-xs truncate" title={doc.filename}>
                      {doc.filename}
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-700 border border-slate-200">
                        {doc.doc_category}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-600">{doc.source_system}</td>
                    <td className="py-3 px-4 font-medium text-slate-800">{doc.extracted_record_count}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          doc.ingestion_status === 'Validated'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : doc.ingestion_status === 'Validation Required'
                            ? 'bg-amber-50 text-amber-700 border border-amber-200'
                            : 'bg-slate-100 text-slate-700 border border-slate-200'
                        }`}
                      >
                        {doc.ingestion_status === 'Validated' ? (
                          <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                        ) : (
                          <AlertTriangle className="w-3 h-3 text-amber-600" />
                        )}
                        {doc.ingestion_status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-500">
                      {doc.created_at ? new Date(doc.created_at).toLocaleDateString() : '—'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => openDocumentDetail(doc.id)}
                        className="px-2.5 py-1 text-xs font-medium text-blue-600 hover:text-blue-800 hover:bg-blue-50 rounded border border-blue-200 transition-colors"
                      >
                        Inspect Payload
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Upload Modal */}
      {showUploadModal && (
        <ModalOverlay label="Ingest QMS Report PDF" onClose={() => setShowUploadModal(false)}>
          <div className="bg-white rounded-lg border border-slate-200 shadow-xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <UploadCloud className="w-5 h-5 text-blue-600" />
                <h3 className="text-base font-bold text-slate-900">Ingest QMS Report PDF</h3>
              </div>
              <button
                onClick={() => setShowUploadModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-md"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {uploadError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded text-xs text-red-700 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <span>{uploadError}</span>
              </div>
            )}

            {uploadSuccess ? (
              <div className="space-y-4 text-center py-4">
                <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
                  <Check className="w-6 h-6" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-900">Document Extracted Successfully</h4>
                  <p className="text-xs text-slate-500 mt-1">
                    Extracted {uploadSuccess.record_count} record(s) under code{' '}
                    <span className="font-mono font-semibold text-slate-800">{uploadSuccess.doc_code}</span>.
                  </p>
                </div>
                <div className="flex justify-center gap-3 pt-2">
                  <button
                    onClick={() => {
                      setShowUploadModal(false);
                      openDocumentDetail(uploadSuccess.document_id);
                    }}
                    className="px-4 py-2 bg-blue-600 text-white rounded text-xs font-semibold hover:bg-blue-700"
                  >
                    View Extracted Details
                  </button>
                  <button
                    onClick={() => setShowUploadModal(false)}
                    className="px-4 py-2 bg-slate-100 text-slate-700 rounded text-xs font-semibold hover:bg-slate-200"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleUploadSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">QMS Document Category</label>
                  <select
                    value={uploadCategory}
                    onChange={(e) => setUploadCategory(e.target.value)}
                    className="w-full text-xs border border-slate-300 rounded-md p-2 bg-white"
                  >
                    <option value="Deviation">Deviation Report</option>
                    <option value="Investigation">Investigation / RCA Report</option>
                    <option value="CAPA">CAPA Report</option>
                    <option value="ChangeControl">Change Control Report</option>
                    <option value="BMR">Batch Manufacturing Record (BMR)</option>
                    <option value="AnalyticalReport">Analytical Laboratory Report</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Originating Source System</label>
                  <input
                    type="text"
                    value={uploadSourceSystem}
                    onChange={(e) => setUploadSourceSystem(e.target.value)}
                    className="w-full text-xs border border-slate-300 rounded-md p-2"
                    placeholder="e.g. PDF Upload, Plant 1 QMS Export, TrackWise Print"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">PDF File</label>
                  <div
                    onClick={() => fileInputRef.current?.click()}
                    className="border-2 border-dashed border-slate-300 rounded-lg p-6 text-center hover:border-blue-500 cursor-pointer bg-slate-50 transition-colors"
                  >
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                    <FileText className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                    {selectedFile ? (
                      <div>
                        <p className="text-xs font-bold text-slate-900">{selectedFile.name}</p>
                        <p className="text-[10px] text-slate-500 mt-0.5">
                          {(selectedFile.size / 1024).toFixed(1)} KB • Ready for extraction
                        </p>
                      </div>
                    ) : (
                      <div>
                        <p className="text-xs font-semibold text-slate-700">Click to select official QMS PDF</p>
                        <p className="text-[10px] text-slate-500 mt-1">Accepts native PDF reports from external QMS</p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => setShowUploadModal(false)}
                    className="px-3.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded text-xs font-medium"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={uploading || !selectedFile}
                    className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded text-xs font-medium disabled:opacity-50 flex items-center gap-2 cursor-pointer"
                  >
                    {uploading ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Extracting Fields...</span>
                      </>
                    ) : (
                      <span>Upload & Extract</span>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </ModalOverlay>
      )}

      {/* Inspect Payload & Provenance Modal */}
      {selectedDocId && docDetail && (
        <ModalOverlay label="Document Extraction Payload" onClose={() => { setSelectedDocId(null); setDocDetail(null); }}>
          <div className="bg-white rounded-lg border border-slate-200 shadow-xl max-w-2xl w-full p-6 space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <span>Document Extraction Payload</span>
                  <span className="font-mono text-xs px-2 py-0.5 bg-blue-50 text-blue-700 rounded border border-blue-200">
                    {docDetail.doc_code}
                  </span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {docDetail.filename} • {docDetail.doc_category} • Hash: {docDetail.file_hash?.slice(0, 16)}...
                </p>
              </div>
              <button
                onClick={() => {
                  setSelectedDocId(null);
                  setDocDetail(null);
                }}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-4">
              {/* Validation status badge and actions */}
              <div className="flex items-center justify-between p-3 bg-slate-50 rounded border border-slate-200">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-700">Analytical Ingestion Status:</span>
                  <span className="px-2 py-0.5 rounded text-xs font-bold bg-white border border-slate-300 text-slate-800">
                    {docDetail.ingestion_status}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleVerifyDocument('Validated')}
                    className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-xs font-semibold transition-colors"
                  >
                    Confirm Validated
                  </button>
                  <button
                    onClick={() => handleVerifyDocument('Rejected')}
                    className="px-2.5 py-1 bg-red-600 hover:bg-red-700 text-white rounded text-xs font-semibold transition-colors"
                  >
                    Reject
                  </button>
                </div>
              </div>

              {/* Warnings if any */}
              {docDetail.validation_warnings?.length > 0 && (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded text-xs text-amber-800 space-y-1">
                  <div className="font-bold flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                    <span>Extraction Warnings:</span>
                  </div>
                  <ul className="list-disc pl-5 space-y-0.5 text-[11px]">
                    {docDetail.validation_warnings.map((w: string, idx: number) => (
                      <li key={idx}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* JSON Payload viewer */}
              <div>
                <h4 className="text-xs font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                  <FileCode className="w-3.5 h-3.5 text-slate-500" />
                  <span>Normalized Structured Values</span>
                </h4>
                <pre className="bg-slate-50 text-slate-800 p-3 rounded-lg text-[11px] font-mono overflow-x-auto max-h-64 border border-slate-200">
                  {JSON.stringify(docDetail.extracted_payload, null, 2)}
                </pre>
              </div>

              {/* Linked Records */}
              {docDetail.linked_records?.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold text-slate-700 mb-1.5">Downstream Linked Provenance</h4>
                  <div className="space-y-1.5">
                    {docDetail.linked_records.map((r: any, idx: number) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between p-2 bg-white rounded border border-slate-200 text-xs"
                      >
                        <span className="font-mono font-bold text-blue-700">{r.external_id}</span>
                        <span className="text-slate-600">{r.record_type}</span>
                        <span className="px-2 py-0.5 rounded text-[10px] bg-slate-100 text-slate-700">
                          Confidence: {(r.confidence * 100).toFixed(0)}%
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="flex justify-end pt-3 border-t border-slate-200">
              <button
                onClick={() => {
                  setSelectedDocId(null);
                  setDocDetail(null);
                }}
                className="px-4 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded text-xs font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </ModalOverlay>
      )}
    </div>
  );
};


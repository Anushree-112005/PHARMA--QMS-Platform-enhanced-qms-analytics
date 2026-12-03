import { ModalOverlay } from '../../components/shared/ModalOverlay';
import React, { useState, useEffect, useRef } from 'react';
import {
  Upload,
  FileText,
  Search,
  Filter,
  Trash2,
  Eye,
  Sparkles,
  CheckCircle2,
  Database,
  Layers,
  Clock,
  AlertCircle,
  FileCheck,
  FolderArchive,
  ArrowRight,
  RefreshCw,
  X,
  Send,
  Bot,
  User,
  Copy,
  Check,
  ThumbsUp,
  ThumbsDown,
  RotateCcw,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  CheckSquare,
  Square,
  BookOpen,
  MessageSquare,
  HelpCircle,
  Paperclip,
  Table,
  Download,
  FileSpreadsheet,
  Plus,
  History
} from 'lucide-react';
import { api } from '../../lib/api';
import { toast, dialog } from '../../lib/notifications';
import CustomDropdown from '../../components/shared/CustomDropdown';

interface KnowledgeDoc {
  id: string;
  file_name: string;
  file_type: string;
  file_size_bytes: number;
  category: string;
  total_pages: number;
  total_chunks: number;
  status: string;
  content_summary: string;
  created_at: string;
}

interface Citation {
  chunk_id: string;
  document_id: string;
  file_name: string;
  page_number: number;
  section_title: string;
  excerpt: string;
  relevance_score: number;
}

interface StructuredData {
  columns?: string[];
  records: Record<string, any>[];
  total_count: number;
  source_sheet?: string;
  source_row_range?: string;
  disclosures?: string[];
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  citations?: Citation[];
  model_used?: string;
  latency_ms?: number;
  confidence?: number;
  feedback?: number;
  structured_data?: StructuredData | null;
}

export interface ChatSession {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages: ChatMessage[];
  attachedDocIds: string[];
  scopeMode: 'attached_only' | 'library_wide';
}

const SUGGESTED_PROMPTS = [
  {
    title: "Release Specifications",
    desc: "Assay limits, criteria & tests",
    prompt: "What are the approved release specification limits and acceptance criteria in SOP-QC-701?"
  },
  {
    title: "Phase I OOS Checklist",
    desc: "Analytical invalidation steps",
    prompt: "Explain the Phase I laboratory OOS investigation checklist and analyst responsibilities."
  },
  {
    title: "HPLC Preparation",
    desc: "Sample preparation procedure",
    prompt: "How should paracetamol tablet samples be prepared for HPLC assay testing?"
  },
  {
    title: "Compare Documents",
    desc: "Cross-reference specs & results",
    prompt: "Compare the analytical specifications and acceptance limits across the attached documents."
  }
];

interface GroupedSource {
  document_id: string;
  file_name: string;
  pages: number[];
  sections: string[];
  excerpts: string[];
  evidence_count: number;
}

const CATEGORIES = [
  'ALL',
  'Batch Manufacturing Record (BMR)',
  'Certificate of Analysis (COA)',
  'Standard Operating Procedure (SOP)',
  'Regulatory Filing (eCTD)',
  'Deviation Investigation'
];

const INITIAL_WELCOME_MESSAGE: ChatMessage = {
  id: 'welcome',
  role: 'assistant',
  content: "### Welcome to Document Intelligence QA & Multi-Document Analysis\n\nI answer inquiries **strictly and exclusively** based on verified excerpts from your uploaded documents in the Knowledge Center.\n\n- **Multi-Document Scope**: Query library-wide or attach multiple specific documents to compare release specifications, batch records, or procedures.\n- **Spreadsheet Analytics**: Process multi-sheet workbooks (.xlsx) and tables (.csv) with interactive data viewing and CSV export.\n- **Traceable Grounding**: Every answer cites exact document titles, page numbers, sheets, and verifiable excerpts.\n- **Zero Hallucination**: If details are not documented in the selected files, I will explicitly state that the information is absent.",
  timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
};

// =========================================================================
// STRUCTURED DATA TABLE COMPONENT (Paginated, Full Search & CSV Export)
// =========================================================================
interface StructuredDataTableProps {
  data: StructuredData;
}

const StructuredDataTable: React.FC<StructuredDataTableProps> = ({ data }) => {
  const [search, setSearch] = useState('');
  const [pageSize, setPageSize] = useState<number | 'all'>(10);
  const [currentPage, setCurrentPage] = useState(1);

  const records = data.records || [];
  const columns =
    data.columns && data.columns.length > 0
      ? data.columns
      : records.length > 0
      ? Object.keys(records[0])
      : [];

  const filteredRecords = records.filter((rec) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return Object.values(rec).some((val) =>
      String(val ?? '').toLowerCase().includes(q)
    );
  });

  const effectivePageSize = pageSize === 'all' ? filteredRecords.length : pageSize;
  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / (effectivePageSize || 1)));
  const pageToUse = Math.min(currentPage, totalPages);
  const startIndex = (pageToUse - 1) * effectivePageSize;
  const displayedRecords =
    pageSize === 'all'
      ? filteredRecords
      : filteredRecords.slice(startIndex, startIndex + effectivePageSize);

  const handleExportCsv = () => {
    if (!columns.length || !filteredRecords.length) return;
    const header = columns.join(',');
    const rows = filteredRecords.map((r) =>
      columns
        .map((col) => {
          const val = r[col] === null || r[col] === undefined ? '' : String(r[col]);
          return `"${val.replace(/"/g, '""')}"`;
        })
        .join(',')
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${data.source_sheet || 'structured_records'}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="mt-3 rounded-xl border border-slate-200 bg-white text-slate-800 shadow-xs overflow-hidden">
      {/* Table Header Bar */}
      <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 flex-wrap text-xs">
          <Table className="w-4 h-4 text-blue-600" />
          <span className="font-bold text-slate-900">
            Verified Dataset Results ({data.total_count || records.length} matching {(data.total_count || records.length) === 1 ? 'record' : 'records'})
          </span>
          {data.source_sheet && (
            <span className="text-[11px] bg-blue-50 text-blue-700 px-2 py-0.5 rounded-full border border-blue-200 font-medium">
              Sheet: {data.source_sheet}
            </span>
          )}
          {data.source_row_range && (
            <span className="text-[11px] bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded-full border border-emerald-200 font-medium">
              Rows: {data.source_row_range}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {/* Search Input */}
          <div className="relative flex items-center">
            <Search className="w-3 h-3 absolute left-2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Filter records..."
              className="pl-6 pr-2.5 py-1 text-[11px] rounded-lg bg-white border border-slate-200 text-slate-800 placeholder-slate-400 w-32 focus:outline-none focus:border-blue-500"
            />
          </div>

          {/* Export CSV */}
          <button
            onClick={handleExportCsv}
            title="Download full CSV"
            className="px-2.5 py-1 text-[11px] font-bold rounded-lg bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 flex items-center gap-1.5 transition-all shadow-2xs cursor-pointer"
          >
            <Download className="w-3 h-3 text-blue-600" />
            <span>CSV</span>
          </button>
        </div>
      </div>

      {/* Disclosures banner */}
      {data.disclosures && data.disclosures.length > 0 && (
        <div className="px-3.5 py-1.5 bg-amber-50 border-b border-amber-200 text-[11px] text-amber-800 flex items-center gap-2">
          <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
          <span>{data.disclosures.join(' | ')}</span>
        </div>
      )}

      {/* Table Container */}
      <div className="overflow-x-auto max-h-[340px]">
        <table className="w-full border-collapse text-[11.5px] text-left">
          <thead>
            <tr className="bg-slate-50 text-slate-600 sticky top-0 border-b border-slate-200">
              <th className="py-2 px-3 w-10 font-mono text-[10px]">#</th>
              {columns.map((col, idx) => (
                <th key={idx} className="py-2 px-3 font-semibold text-slate-700 whitespace-nowrap">
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 font-mono text-slate-700">
            {displayedRecords.length === 0 ? (
              <tr>
                <td colSpan={columns.length + 1} className="py-6 text-center text-slate-400 font-sans text-xs">
                  No matching records found.
                </td>
              </tr>
            ) : (
              displayedRecords.map((rec, rIdx) => {
                const absoluteIdx = startIndex + rIdx + 1;
                return (
                  <tr key={rIdx} className="hover:bg-slate-50 transition-colors">
                    <td className="py-1.5 px-3 text-[10px] text-slate-400">{absoluteIdx}</td>
                    {columns.map((col, cIdx) => {
                      const val = rec[col];
                      return (
                        <td
                          key={cIdx}
                          className="py-1.5 px-3 whitespace-nowrap max-w-[240px] truncate"
                          title={val !== null && val !== undefined ? String(val) : ''}
                        >
                          {val !== null && val !== undefined ? String(val) : <span className="text-slate-400">—</span>}
                        </td>
                      );
                    })}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Table Pagination Footer */}
      <div className="px-3.5 py-2 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
        <div className="flex items-center gap-3">
          <span>
            Showing {filteredRecords.length > 0 ? startIndex + 1 : 0}–
            {pageSize === 'all'
              ? filteredRecords.length
              : Math.min(startIndex + pageSize, filteredRecords.length)}{' '}
            of {filteredRecords.length} records
          </span>

          <div className="flex items-center gap-1.5">
            <span>Per page:</span>
            {[10, 25, 50, 'all'].map((size) => (
              <button
                key={size}
                onClick={() => {
                  setPageSize(size as any);
                  setCurrentPage(1);
                }}
                className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                  pageSize === size ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {size === 'all' ? 'All' : size}
              </button>
            ))}
          </div>
        </div>

        {pageSize !== 'all' && totalPages > 1 && (
          <div className="flex items-center gap-2">
            <button
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={pageToUse <= 1}
              className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 disabled:text-slate-400 border border-slate-200 text-[10px] cursor-pointer"
            >
              Prev
            </button>
            <span>Page {pageToUse} of {totalPages}</span>
            <button
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={pageToUse >= totalPages}
              className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 disabled:text-slate-400 border border-slate-200 text-[10px] cursor-pointer"
            >
              Next
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export const KnowledgeCenterView: React.FC = () => {
  // Top-level tab navigation inside Knowledge Center
  const [activeTab, setActiveTab] = useState<'repository' | 'chat'>(() => {
    return (localStorage.getItem('pharma_kc_active_tab') as 'repository' | 'chat') || 'repository';
  });

  // Repository State
  const [documents, setDocuments] = useState<KnowledgeDoc[]>([]);
  const [stats, setStats] = useState<any>({
    total_documents: 0,
    total_chunks: 0,
    total_pages: 0,
    categories: []
  });
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Multi-selection state for repository actions
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [isBulkDeleting, setIsBulkDeleting] = useState<boolean>(false);

  // Upload states (Universal formats: PDF, Word, Excel, CSV, PPTX)
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [uploadCategory, setUploadCategory] = useState<string>('Batch Manufacturing Record (BMR)');
  const [uploadFeedback, setUploadFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Document Inspection Modal
  const [inspectDoc, setInspectDoc] = useState<any | null>(null);
  const [inspectLoading, setInspectLoading] = useState<boolean>(false);

  // Dual Search Scope & Multi-Document Attachments
  const [scopeMode, setScopeMode] = useState<'attached_only' | 'library_wide'>(() => {
    const saved = localStorage.getItem('pharma_kc_scope_mode');
    return (saved as 'attached_only' | 'library_wide') || 'library_wide';
  });

  const [attachedDocIds, setAttachedDocIds] = useState<string[]>(() => {
    const saved = localStorage.getItem('pharma_kc_attached_docs');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch {}
    }
    return [];
  });

  const [showAttachModal, setShowAttachModal] = useState<boolean>(false);
  const [attachModalSearch, setAttachModalSearch] = useState<string>('');

  // Chat Sessions & Messages State (Multi-Session with LocalStorage Persistence)
  const [sessions, setSessions] = useState<ChatSession[]>(() => {
    try {
      const saved = localStorage.getItem('pharma_kc_chat_sessions_v3');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {}
    let initialMsgs = [INITIAL_WELCOME_MESSAGE];
    try {
      const legacyMsgs = localStorage.getItem('pharma_kc_chat_messages');
      if (legacyMsgs) {
        const parsedOld = JSON.parse(legacyMsgs);
        if (Array.isArray(parsedOld) && parsedOld.length > 0) initialMsgs = parsedOld;
      }
    } catch {}
    return [{
      id: `session_${Date.now()}`,
      title: 'Current Conversation',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      messages: initialMsgs,
      attachedDocIds: [],
      scopeMode: 'library_wide'
    }];
  });

  const [activeSessionId, setActiveSessionId] = useState<string>(() => {
    return sessions[0]?.id || `session_${Date.now()}`;
  });

  const [showSessionsSidebar, setShowSessionsSidebar] = useState<boolean>(false);
  const [sessionSearch, setSessionSearch] = useState<string>('');

  const activeSession = sessions.find(s => s.id === activeSessionId) || sessions[0] || {
    id: 'default',
    title: 'New Conversation',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    messages: [INITIAL_WELCOME_MESSAGE],
    attachedDocIds: [],
    scopeMode: 'library_wide'
  };

  const messages = activeSession.messages;

  const [inputQuery, setInputQuery] = useState<string>('');
  const [isQuerying, setIsQuerying] = useState<boolean>(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [expandedExcerpts, setExpandedExcerpts] = useState<Record<string, boolean>>({});
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Sync activeTab to localStorage
  useEffect(() => {
    localStorage.setItem('pharma_kc_active_tab', activeTab);
  }, [activeTab]);

  // Persist sessions to localStorage
  useEffect(() => {
    localStorage.setItem('pharma_kc_chat_sessions_v3', JSON.stringify(sessions));
  }, [sessions]);

  // Sync scopeMode and attachedDocIds to localStorage
  useEffect(() => {
    localStorage.setItem('pharma_kc_scope_mode', scopeMode);
  }, [scopeMode]);

  useEffect(() => {
    localStorage.setItem('pharma_kc_attached_docs', JSON.stringify(attachedDocIds));
  }, [attachedDocIds]);

  // Scroll chat to bottom on new messages
  useEffect(() => {
    if (activeTab === 'chat') {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isQuerying, activeTab]);

  // Fetch document repository
  const fetchDocuments = async () => {
    try {
      setLoading(true);
      const data = await api.getKnowledgeDocuments(selectedCategory, searchQuery);
      setDocuments(data.documents || []);
      setStats(data.stats || {});
    } catch (err) {
      console.error("Failed to load knowledge documents", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDocuments();
  }, [selectedCategory]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchDocuments();
  };

  // Upload handler with full support for PDF, Word, Excel, CSV, PPTX
  const handleFileUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;

    try {
      setIsUploading(true);
      setUploadFeedback(null);
      const formData = new FormData();
      for (let i = 0; i < files.length; i++) {
        formData.append('files', files[i]);
      }
      formData.append('category', uploadCategory);

      const res = await api.uploadKnowledgeDocuments(formData);
      setUploadFeedback({
        type: 'success',
        message: `Successfully uploaded and indexed ${res.uploaded?.length || files.length} document(s).`
      });
      await fetchDocuments();
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err: any) {
      setUploadFeedback({
        type: 'error',
        message: `Upload failed: ${err.message || 'Error parsing document'}`
      });
    } finally {
      setIsUploading(false);
    }
  };

  // Single delete
  const handleDelete = async (id: string, name: string) => {
    const ok = await dialog.confirm({
      title: "Delete Document",
      message: `Are you sure you want to delete "${name}" from the Knowledge Center?`,
      confirmText: "Delete Document",
      variant: "danger"
    });
    if (!ok) return;
    try {
      await api.deleteKnowledgeDocument(id);
      setSelectedDocIds(prev => prev.filter(dId => dId !== id));
      setAttachedDocIds(prev => prev.filter(dId => dId !== id));
      await fetchDocuments();
      toast.success(`Document "${name}" deleted.`);
    } catch (err) {
      toast.error("Failed to delete document");
    }
  };

  // Bulk delete
  const handleBulkDelete = async () => {
    if (selectedDocIds.length === 0) return;
    const ok = await dialog.confirm({
      title: "Delete Multiple Documents",
      message: `Are you sure you want to permanently delete ${selectedDocIds.length} selected document(s)? This action cannot be undone.`,
      confirmText: "Delete Selected",
      variant: "danger"
    });
    if (!ok) return;
    try {
      setIsBulkDeleting(true);
      await api.bulkDeleteKnowledgeDocuments(selectedDocIds);
      setAttachedDocIds(prev => prev.filter(id => !selectedDocIds.includes(id)));
      setSelectedDocIds([]);
      await fetchDocuments();
      toast.success(`Successfully deleted ${selectedDocIds.length} document(s).`);
    } catch (err) {
      toast.error("Failed to delete selected documents");
    } finally {
      setIsBulkDeleting(false);
    }
  };

  // Reprocess document
  const handleReprocess = async (id: string, name: string) => {
    try {
      await api.reprocessKnowledgeDocument(id);
      toast.success(`Document "${name}" has been reprocessed and re-indexed.`);
      await fetchDocuments();
    } catch (err) {
      toast.error("Failed to reprocess document");
    }
  };

  // Selection toggle
  const toggleSelectOne = (id: string) => {
    setSelectedDocIds(prev =>
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedDocIds.length === documents.length) {
      setSelectedDocIds([]);
    } else {
      setSelectedDocIds(documents.map(d => d.id));
    }
  };

  // Inspect chunks modal
  const handleInspect = async (id: string) => {
    try {
      setInspectLoading(true);
      const docData = await api.getKnowledgeDocumentDetails(id);
      setInspectDoc(docData);
    } catch (err) {
      toast.error("Failed to load document chunks");
    } finally {
      setInspectLoading(false);
    }
  };

  // Scope handlers
  const toggleScope = () => {
    setScopeMode(prev => (prev === 'attached_only' ? 'library_wide' : 'attached_only'));
  };

  const handleAttach = (docId: string) => {
    setAttachedDocIds(prev => (prev.includes(docId) ? prev : [...prev, docId]));
    setScopeMode('attached_only');
  };

  const handleDetach = (docId: string) => {
    setAttachedDocIds(prev => prev.filter(id => id !== docId));
  };

  // Start chat with single document
  const handleStartChatWithDoc = (docId: string) => {
    setAttachedDocIds([docId]);
    setScopeMode('attached_only');
    setActiveTab('chat');
  };

  // Multi-Document Compare & Chat action from repository
  const handleChatWithSelected = () => {
    if (selectedDocIds.length === 0) return;
    setAttachedDocIds(prev => Array.from(new Set([...prev, ...selectedDocIds])));
    setScopeMode('attached_only');
    setActiveTab('chat');
    if (selectedDocIds.length >= 2) {
      setInputQuery("Compare the specifications, parameters, and findings across the attached documents.");
    }
  };

  // Stop query generation
  const handleStop = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsQuerying(false);
  };

  // Session Management Handlers
  const handleNewChat = () => {
    const freshSession: ChatSession = {
      id: `session_${Date.now()}`,
      title: 'New Conversation',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      messages: [
        {
          ...INITIAL_WELCOME_MESSAGE,
          id: `welcome_${Date.now()}`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ],
      attachedDocIds: [...attachedDocIds],
      scopeMode: scopeMode
    };
    setSessions(prev => [freshSession, ...prev]);
    setActiveSessionId(freshSession.id);
    setInputQuery('');
  };

  const handleClearChat = async () => {
    const ok = await dialog.confirm({
      title: "Clear Chat History",
      message: "Are you sure you want to clear all messages in the current conversation? The welcome greeting will be reset.",
      confirmText: "Clear Messages",
      variant: "warning",
    });
    if (!ok) return;
    const clearedMessages: ChatMessage[] = [
      {
        ...INITIAL_WELCOME_MESSAGE,
        id: `welcome_${Date.now()}`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }
    ];
    setSessions(prev =>
      prev.map(s =>
        s.id === activeSessionId
          ? { ...s, messages: clearedMessages, updatedAt: new Date().toISOString() }
          : s
      )
    );
    toast.info("Conversation messages cleared");
  };

  const handleDeleteChat = async (targetId?: string) => {
    const idToDelete = targetId || activeSessionId;
    const ok = await dialog.confirm({
      title: "Delete Chat Conversation",
      message: "Are you sure you want to delete this chat conversation?",
      confirmText: "Delete Conversation",
      variant: "danger",
    });
    if (!ok) return;
    setSessions(prev => {
      const remaining = prev.filter(s => s.id !== idToDelete);
      if (remaining.length === 0) {
        const fresh: ChatSession = {
          id: `session_${Date.now()}`,
          title: 'New Conversation',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          messages: [
            {
              ...INITIAL_WELCOME_MESSAGE,
              id: `welcome_${Date.now()}`,
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
            }
          ],
          attachedDocIds: [],
          scopeMode: 'library_wide'
        };
        setActiveSessionId(fresh.id);
        return [fresh];
      }
      if (activeSessionId === idToDelete) {
        setActiveSessionId(remaining[0].id);
      }
      return remaining;
    });
    toast.success("Chat conversation deleted");
  };

  const handleSwitchSession = (id: string) => {
    setActiveSessionId(id);
    const target = sessions.find(s => s.id === id);
    if (target) {
      if (target.attachedDocIds) setAttachedDocIds(target.attachedDocIds);
      if (target.scopeMode) setScopeMode(target.scopeMode);
    }
  };

  const handleExportTranscript = () => {
    const current = sessions.find(s => s.id === activeSessionId);
    if (!current) return;
    const header = [
      `# PharmaAI Document Intelligence Chat Transcript`,
      `**Conversation**: ${current.title}`,
      `**Exported Date**: ${new Date().toLocaleString()}`,
      `**Scope**: ${current.scopeMode === 'attached_only' ? `Attached (${current.attachedDocIds?.length || 0} documents)` : 'Library-Wide Scope'}`,
      `\n---\n`
    ].join('\n');

    const body = current.messages.map(m => {
      const roleLabel = m.role === 'user' ? '👤 User' : '🤖 PharmaAI Assistant';
      let sec = `### ${roleLabel} (${m.timestamp})\n\n${m.content}\n`;
      if (m.citations && m.citations.length > 0) {
        sec += `\n**Verified Citations:**\n`;
        m.citations.forEach(c => {
          sec += `- *${c.file_name}* (Page ${c.page_number}, ${c.section_title})\n`;
        });
      }
      return sec;
    }).join('\n---\n\n');

    const blob = new Blob([header + '\n' + body], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chat-transcript-${current.title.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 24)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Chat message send handler
  const handleSendQuery = async (queryOverride?: string) => {
    const q = (queryOverride || inputQuery).trim();
    if (!q || isQuerying) return;

    const userMsg: ChatMessage = {
      id: `usr_${Date.now()}`,
      role: 'user',
      content: q,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setSessions(prev =>
      prev.map(s => {
        if (s.id === activeSessionId) {
          const updatedTitle =
            s.title === 'New Conversation' || s.title === 'Current Conversation'
              ? q.slice(0, 36) + (q.length > 36 ? '...' : '')
              : s.title;
          return {
            ...s,
            title: updatedTitle,
            messages: [...s.messages, userMsg],
            updatedAt: new Date().toISOString()
          };
        }
        return s;
      })
    );
    setInputQuery('');
    setIsQuerying(true);

    const abortController = new AbortController();
    abortControllerRef.current = abortController;

    try {
      // Build conversation history excluding initial welcome message
      const historyTurns = messages
        .filter(m => m.id !== 'welcome' && !m.id.startsWith('welcome_'))
        .slice(-6)
        .map(m => ({ role: m.role, content: m.content }));

      const payload: any = {
        query: q,
        top_k: 8,
        conversation_history: historyTurns
      };

      // Apply Dual Scope: restrict strictly if attached_only mode has attached docs
      if (scopeMode === 'attached_only' && attachedDocIds.length > 0) {
        payload.document_ids = attachedDocIds;
      }

      const res = await api.queryAICenter(payload);

      const aiMsg: ChatMessage = {
        id: `ai_${Date.now()}`,
        role: 'assistant',
        content: res.answer,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        citations: res.citations || [],
        model_used: res.model_used,
        latency_ms: res.latency_ms,
        confidence: res.confidence,
        structured_data: res.structured_data || null
      };

      setSessions(prev =>
        prev.map(s =>
          s.id === activeSessionId
            ? { ...s, messages: [...s.messages, aiMsg], updatedAt: new Date().toISOString() }
            : s
        )
      );
    } catch (err: any) {
      if (abortController.signal.aborted) {
        const abortedMsg: ChatMessage = {
          id: `stop_${Date.now()}`,
          role: 'assistant',
          content: "(Generation stopped by user)",
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        };
        setSessions(prev =>
          prev.map(s =>
            s.id === activeSessionId
              ? { ...s, messages: [...s.messages, abortedMsg], updatedAt: new Date().toISOString() }
              : s
          )
        );
      } else {
        const errMsg: ChatMessage = {
          id: `err_${Date.now()}`,
          role: 'assistant',
          content: `Error processing query: ${err.message || 'The server could not process this document query. Please verify backend connectivity.'}`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        };
        setSessions(prev =>
          prev.map(s =>
            s.id === activeSessionId
              ? { ...s, messages: [...s.messages, errMsg], updatedAt: new Date().toISOString() }
              : s
          )
        );
      }
    } finally {
      setIsQuerying(false);
      abortControllerRef.current = null;
    }
  };

  // Regenerate message
  const handleRegenerate = async (msgId: string) => {
    if (isQuerying) return;
    const msgIndex = messages.findIndex(m => m.id === msgId);
    if (msgIndex === -1) return;
    // Find preceding user message
    for (let i = msgIndex - 1; i >= 0; i--) {
      if (messages[i].role === 'user') {
        const userPrompt = messages[i].content;
        await handleSendQuery(userPrompt);
        break;
      }
    }
  };

  // Feedback handler
  const handleFeedback = (messageId: string, val: number) => {
    setSessions(prev =>
      prev.map(s => {
        if (s.id === activeSessionId) {
          const updatedMsgs = s.messages.map(m => {
            if (m.id === messageId) {
              return { ...m, feedback: m.feedback === val ? undefined : val };
            }
            return m;
          });
          return { ...s, messages: updatedMsgs };
        }
        return s;
      })
    );
  };

  // Copy excerpt or message
  const handleCopy = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Group citations helper
  const groupCitations = (citations: Citation[]): GroupedSource[] => {
    const map: Record<string, GroupedSource> = {};
    citations.forEach(c => {
      const key = c.document_id || c.file_name;
      if (!map[key]) {
        map[key] = {
          document_id: c.document_id,
          file_name: c.file_name,
          pages: [],
          sections: [],
          excerpts: [],
          evidence_count: 0
        };
      }
      if (c.page_number && !map[key].pages.includes(c.page_number)) {
        map[key].pages.push(c.page_number);
      }
      if (c.section_title && !map[key].sections.includes(c.section_title)) {
        map[key].sections.push(c.section_title);
      }
      if (c.excerpt) {
        map[key].excerpts.push(c.excerpt);
      }
      map[key].evidence_count += 1;
    });
    return Object.values(map);
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const isSpreadsheetFile = (fileType: string) => {
    const ft = (fileType || '').toLowerCase();
    return ft === 'xlsx' || ft === 'xls' || ft === 'csv' || ft === 'tsv';
  };

  const suggestions = [
    "Compare the release specifications and test parameters across the attached documents.",
    "List all batches and identify any out-of-specification or outlier values.",
    "Summarize key quality and compliance findings across uploaded files.",
    "Extract all numerical lab results and test acceptance criteria into a comparison table."
  ];

  return (
    <div className="flex flex-col h-[calc(100vh-5.5rem)] min-h-[640px] space-y-3 overflow-hidden">
      {/* 1. Permanent Sticky Top Header: Title & Tab Switcher (Never scrolls away) */}
      <div className="shrink-0 bg-white border border-slate-200/90 rounded-2xl px-5 py-3 shadow-2xs flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <div className="eyebrow-label text-blue-600 font-bold tracking-wider text-[10px] uppercase">
            GxP Document Intelligence · Local-First Grounded AI
          </div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <FolderArchive className="w-5 h-5 text-blue-600" />
            Knowledge Center & Multiple-Document Analysis
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Enterprise document repository with strict local grounding, multi-document comparison, spreadsheet analytics, and verified citations.
          </p>
        </div>

        {/* Permanent Tab Switcher inside Knowledge Center */}
        <div className="flex items-center gap-1.5 bg-slate-100/90 p-1 rounded-xl border border-slate-200 shrink-0">
          <button
            onClick={() => setActiveTab('repository')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
              activeTab === 'repository'
                ? 'bg-white text-blue-700 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            Document Repository
            <span className="px-1.5 py-0.2 rounded-full bg-slate-200 text-[10px] text-slate-700 font-bold">
              {documents.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('chat')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-2 transition-all cursor-pointer ${
              activeTab === 'chat'
                ? 'bg-blue-600 text-white shadow-2xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            Document Intelligence Chat
            {attachedDocIds.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-white/20 text-[10px] font-bold">
                {attachedDocIds.length} attached
              </span>
            )}
          </button>
        </div>
      </div>

      {/* ============================================================== */}
      {/* TAB 1: DOCUMENT REPOSITORY (Library)                           */}
      {/* ============================================================== */}
      {activeTab === 'repository' && (
        <div className="flex-1 min-h-0 overflow-y-auto pr-1 space-y-5">
          {/* Metrics Banner */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-white p-4 rounded-xl border border-hairline shadow-soft flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-indigo-50 border border-indigo-100 flex items-center justify-center text-brand-600">
                <FileText className="w-5 h-5" />
              </div>
              <div>
                <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Total Documents</div>
                <div className="text-xl font-bold text-slate-900">{stats.total_documents}</div>
              </div>
            </div>

            <div className="bg-white p-4 rounded-xl border border-hairline shadow-soft flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600">
                <Database className="w-5 h-5" />
              </div>
              <div>
                <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Indexed Chunks</div>
                <div className="text-xl font-bold text-slate-900">{stats.total_chunks}</div>
              </div>
            </div>

            <div className="bg-white p-4 rounded-xl border border-hairline shadow-soft flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600">
                <Layers className="w-5 h-5" />
              </div>
              <div>
                <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Total Pages</div>
                <div className="text-xl font-bold text-slate-900">{stats.total_pages}</div>
              </div>
            </div>

            <div className="bg-white p-4 rounded-xl border border-hairline shadow-soft flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-purple-50 border border-purple-100 flex items-center justify-center text-purple-600">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Multi-Doc Status</div>
                <div className="text-sm font-bold text-emerald-700 flex items-center gap-1">
                  <CheckCircle2 className="w-4 h-4" /> Ready for QA
                </div>
              </div>
            </div>
          </div>

          {/* Upload Dropzone */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Upload className="w-4 h-4 text-brand-600" />
                  Upload Documents to Knowledge Center
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Supports Batch Records, COAs, SOPs, Validation Protocols, and Regulatory Dossiers.
                </p>
                <p className="text-[11px] text-brand-700 font-semibold mt-1">
                  Supported formats: PDF (.pdf), Word (.docx, .doc), Excel (.xlsx, .xls), CSV (.csv), PowerPoint (.pptx), and text files.
                </p>
              </div>

              <div className="flex items-center gap-3">
                <CustomDropdown
                  value={uploadCategory}
                  onChange={(val) => setUploadCategory(val)}
                  options={CATEGORIES.filter(c => c !== 'ALL').map(c => ({ value: c, label: c }))}
                  size="sm"
                  className="min-w-[170px]"
                />

                <input
                  ref={fileInputRef}
                  type="file"
                  multiple
                  accept=".pdf,.docx,.doc,.pptx,.txt,.md,.xlsx,.xls,.csv,.tsv"
                  onChange={(e) => handleFileUpload(e.target.files)}
                  className="hidden"
                />

                <button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploading}
                  className="px-4 py-2 bg-brand-600 hover:bg-brand-700 disabled:bg-slate-300 text-white rounded-xl text-xs font-bold transition-all shadow-subtle flex items-center gap-2"
                >
                  {isUploading ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      Parsing & Embedding Chunks...
                    </>
                  ) : (
                    <>
                      <Upload className="w-4 h-4" />
                      Select & Upload Files
                    </>
                  )}
                </button>
              </div>
            </div>

            {uploadFeedback && (
              <div className={`p-3 rounded-xl text-xs font-medium flex items-center gap-2 ${
                uploadFeedback.type === 'error'
                  ? 'bg-rose-50 text-rose-800 border border-rose-200'
                  : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
              }`}>
                {uploadFeedback.type === 'error' ? (
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                )}
                <span>{uploadFeedback.message}</span>
              </div>
            )}
          </div>

          {/* Filter Bar & Bulk Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs text-xs">
            <div className="flex flex-wrap items-center gap-2.5 flex-1">
              <form onSubmit={handleSearch} className="relative min-w-[240px]">
                <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search repository by filename or keywords..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-8 pr-3 py-1.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-brand-500 text-xs"
                />
              </form>

              <CustomDropdown
                value={selectedCategory}
                onChange={(val) => setSelectedCategory(val)}
                options={CATEGORIES.map(c => ({ value: c, label: c }))}
                size="sm"
                className="min-w-[170px]"
              />

              <button
                onClick={fetchDocuments}
                className="px-3 py-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-slate-900 bg-slate-50 hover:bg-slate-100 font-semibold"
              >
                Apply Filter
              </button>
            </div>
          </div>

          {/* Multi-Selection Action Bar (appears when 1 or more documents are checked) */}
          {selectedDocIds.length > 0 && (
            <div className="flex items-center justify-between p-3.5 rounded-xl bg-white text-slate-800 shadow-md border border-slate-200 animate-in fade-in">
              <div className="flex items-center gap-3 flex-wrap">
                <span className="text-xs font-bold text-blue-700">
                  {selectedDocIds.length} of {documents.length} documents selected
                </span>
                <button
                  onClick={toggleSelectAll}
                  className="px-2.5 py-1 text-xs font-medium bg-slate-100 hover:bg-slate-200 rounded-lg text-slate-700 border border-slate-200 cursor-pointer"
                >
                  {selectedDocIds.length === documents.length ? 'Deselect All' : 'Select All'}
                </button>
                <button
                  onClick={() => setSelectedDocIds([])}
                  className="text-xs text-slate-500 hover:text-slate-800 underline cursor-pointer"
                >
                  Clear selection
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleChatWithSelected}
                  className="px-3.5 py-1.5 text-xs font-bold bg-brand-600 hover:bg-brand-700 text-white rounded-lg flex items-center gap-1.5 shadow-2xs transition-all"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Compare & Chat Selected ({selectedDocIds.length})</span>
                </button>

                <button
                  onClick={handleBulkDelete}
                  disabled={isBulkDeleting}
                  className="px-3.5 py-1.5 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white rounded-lg flex items-center gap-1.5 transition-all shadow-2xs"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete Selected ({selectedDocIds.length})</span>
                </button>
              </div>
            </div>
          )}

          {/* Documents Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
            {loading ? (
              <div className="p-12 text-center text-slate-500 text-xs">
                <RefreshCw className="w-6 h-6 animate-spin mx-auto text-brand-600 mb-2" />
                Loading repository documents...
              </div>
            ) : documents.length === 0 ? (
              <div className="p-12 text-center text-slate-400 text-xs space-y-2">
                <FileText className="w-8 h-8 mx-auto text-slate-300" />
                <p className="font-semibold text-slate-600">No documents found matching the filter.</p>
                <p>Upload Batch Manufacturing Records, COAs, or Spreadsheets to begin.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-600 font-bold uppercase tracking-wider text-[10px]">
                      <th className="py-3 px-3 w-10 text-center">
                        <input
                          type="checkbox"
                          checked={documents.length > 0 && selectedDocIds.length === documents.length}
                          onChange={toggleSelectAll}
                          className="rounded border-slate-300 text-brand-600 focus:ring-brand-500 cursor-pointer"
                        />
                      </th>
                      <th className="py-3 px-4">Title & Filename</th>
                      <th className="py-3 px-4">Category</th>
                      <th className="py-3 px-4">Size & Pages</th>
                      <th className="py-3 px-4">Indexed Chunks</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {documents.map((doc) => {
                      const isSelected = selectedDocIds.includes(doc.id);
                      const isSpreadsheet = isSpreadsheetFile(doc.file_type);

                      return (
                        <tr
                          key={doc.id}
                          className={`hover:bg-slate-50/80 transition-colors ${
                            isSelected ? 'bg-indigo-50/30' : ''
                          }`}
                        >
                          <td className="py-3 px-3 text-center">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => toggleSelectOne(doc.id)}
                              className="rounded border-slate-300 text-brand-600 focus:ring-brand-500 cursor-pointer"
                            />
                          </td>
                          <td className="py-3 px-4 font-semibold text-slate-900">
                            <div className="flex items-center gap-2.5">
                              <div className={`p-1.5 rounded-lg shrink-0 ${
                                isSpreadsheet
                                  ? 'bg-emerald-50 text-emerald-600 border border-emerald-100'
                                  : 'bg-indigo-50 text-brand-600 border border-indigo-100'
                              }`}>
                                {isSpreadsheet ? (
                                  <FileSpreadsheet className="w-4 h-4" />
                                ) : (
                                  <FileText className="w-4 h-4" />
                                )}
                              </div>
                              <div className="min-w-0">
                                <span className="font-bold text-slate-900 block truncate" title={doc.file_name}>
                                  {doc.file_name}
                                </span>
                                <span className="text-[10px] text-slate-400 font-mono block">
                                  {doc.file_type.toUpperCase()} · Uploaded {doc.created_at ? new Date(doc.created_at).toLocaleDateString() : 'Recently'}
                                </span>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <span className="font-medium text-slate-800 block">{doc.category}</span>
                          </td>
                          <td className="py-3 px-4 text-slate-600">
                            <span>{formatFileSize(doc.file_size_bytes)}</span>
                            <span className="text-slate-400 mx-1">·</span>
                            <span>{doc.total_pages} {doc.total_pages === 1 ? 'page' : 'pages'}</span>
                          </td>
                          <td className="py-3 px-4">
                            <span className="font-mono font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                              {doc.total_chunks} chunks
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                              doc.status === 'INDEXED'
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                : 'bg-amber-50 text-amber-700 border-amber-200'
                            }`}>
                              {doc.status === 'INDEXED' && <Check className="w-3 h-3 text-emerald-600" />}
                              {doc.status}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => handleStartChatWithDoc(doc.id)}
                                className="px-2.5 py-1 rounded-lg bg-brand-50 hover:bg-brand-100 text-brand-700 border border-brand-200 font-bold text-[11px] flex items-center gap-1 transition-all shadow-2xs"
                                title="Attach this document and chat"
                              >
                                <Sparkles className="w-3 h-3" />
                                Chat
                              </button>

                              <button
                                onClick={() => handleInspect(doc.id)}
                                className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors"
                                title="Inspect Extracted Chunks"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>

                              <button
                                onClick={() => handleReprocess(doc.id, doc.file_name)}
                                className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors"
                                title="Reprocess & Re-embed"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                              </button>

                              <button
                                onClick={() => handleDelete(doc.id, doc.file_name)}
                                className="p-1.5 rounded-lg border border-slate-200 text-rose-600 hover:bg-rose-50 transition-colors"
                                title="Delete document"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 2: DOCUMENT INTELLIGENCE CHAT & MULTI-DOC QA               */}
      {/* ============================================================== */}
      {activeTab === 'chat' && (
        <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs overflow-hidden flex flex-col flex-1 min-h-0">
          {/* Chat Header & Scope Controls (Sticky inside Chat Panel) */}
          <div className="p-3 bg-slate-50/90 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shrink-0">
            {/* Left: Saved Sessions & Scope Selector */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setShowSessionsSidebar(prev => !prev)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all shadow-2xs cursor-pointer ${
                  showSessionsSidebar
                    ? 'bg-blue-50 text-blue-700 border border-blue-200'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
                title="Toggle Saved Chat Sessions"
              >
                <History className="w-3.5 h-3.5 text-blue-600" />
                <span>Chat Sessions ({sessions.length})</span>
              </button>

              <button
                onClick={toggleScope}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                  scopeMode === 'attached_only'
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
                title="Toggle between Attached Documents Only and Library-Wide Scope"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>{scopeMode === 'attached_only' ? `Attached (${attachedDocIds.length})` : 'Library-Wide Scope'}</span>
              </button>

              <button
                onClick={() => setShowAttachModal(true)}
                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-white border border-slate-200 text-blue-700 hover:bg-blue-50 flex items-center gap-1.5 transition-all shadow-2xs cursor-pointer"
              >
                <Paperclip className="w-3.5 h-3.5" />
                <span>Manage Attached ({attachedDocIds.length})</span>
              </button>
            </div>

            {/* Right: + New Chat, Clear Chat, Delete Chat, Export */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={handleNewChat}
                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white flex items-center gap-1.5 transition-all shadow-2xs cursor-pointer"
                title="Start a new chat conversation"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Chat</span>
              </button>

              <button
                onClick={handleClearChat}
                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 flex items-center gap-1.5 transition-all shadow-2xs cursor-pointer"
                title="Clear messages in this conversation"
              >
                <RotateCcw className="w-3.5 h-3.5 text-slate-500" />
                <span>Clear Chat</span>
              </button>

              <button
                onClick={() => handleDeleteChat()}
                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white border border-rose-200 text-rose-600 hover:bg-rose-50 flex items-center gap-1.5 transition-all shadow-2xs cursor-pointer"
                title="Delete this conversation session"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Chat</span>
              </button>

              <button
                onClick={handleExportTranscript}
                className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white border border-slate-200 text-slate-600 hover:bg-slate-50 flex items-center gap-1.5 transition-all shadow-2xs cursor-pointer"
                title="Export conversation transcript as Markdown"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export</span>
              </button>
            </div>
          </div>

          {/* Attached Documents Pills Bar */}
          {attachedDocIds.length > 0 && (
            <div className="px-4 py-2 bg-indigo-50/60 border-b border-indigo-100 flex items-center gap-2 overflow-x-auto text-xs shrink-0">
              <span className="text-[10px] font-bold text-indigo-700 tracking-wider uppercase shrink-0">
                ATTACHED ({attachedDocIds.length}):
              </span>
              {attachedDocIds.map((docId) => {
                const doc = documents.find((d) => d.id === docId);
                const isSpreadsheet = doc ? isSpreadsheetFile(doc.file_type) : false;
                return (
                  <div
                    key={docId}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-white border border-indigo-200 text-indigo-900 shadow-2xs shrink-0"
                  >
                    {isSpreadsheet ? (
                      <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <FileText className="w-3.5 h-3.5 text-blue-600" />
                    )}
                    <span className="max-w-[170px] truncate" title={doc?.file_name || docId}>
                      {doc?.file_name || 'Document'}
                    </span>
                    <button
                      onClick={() => handleDetach(docId)}
                      className="text-slate-400 hover:text-rose-600 p-0.5 rounded transition-colors"
                      title="Detach this document"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                );
              })}
              <button
                onClick={() => setShowAttachModal(true)}
                className="text-[11px] font-bold text-blue-600 hover:text-blue-800 flex items-center gap-0.5 shrink-0 px-2 py-0.5 rounded border border-dashed border-blue-300 hover:bg-blue-50"
              >
                <Plus className="w-3 h-3" />
                Attach More
              </button>
            </div>
          )}

          {/* Chat Body: Sidebar + Messages Stream */}
          <div className="flex-1 min-h-0 flex overflow-hidden">
            {/* Collapsible Saved Sessions Sidebar */}
            {showSessionsSidebar && (
              <aside className="w-72 bg-slate-50/80 border-r border-slate-200 flex flex-col shrink-0 overflow-hidden">
                <div className="p-3 border-b border-slate-200/80 flex items-center justify-between bg-white">
                  <div className="flex items-center gap-1.5">
                    <History className="w-3.5 h-3.5 text-blue-600" />
                    <span className="text-xs font-bold text-slate-900">Conversations</span>
                    <span className="px-1.5 py-0.2 rounded-full bg-slate-100 text-[10px] text-slate-600 font-bold">
                      {sessions.length}
                    </span>
                  </div>
                  <button
                    onClick={handleNewChat}
                    className="p-1 rounded-md bg-blue-50 text-blue-700 hover:bg-blue-100 transition-colors"
                    title="New Chat"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Session search */}
                <div className="p-2 border-b border-slate-200/60 bg-white">
                  <div className="relative">
                    <Search className="w-3 h-3 absolute left-2.5 top-2.5 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Search past chats..."
                      value={sessionSearch}
                      onChange={(e) => setSessionSearch(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg pl-7 pr-2 py-1 text-xs text-slate-700 placeholder:text-slate-400 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>

                {/* Sessions list */}
                <div className="flex-1 overflow-y-auto p-2 space-y-1">
                  {sessions
                    .filter(s => !sessionSearch || s.title.toLowerCase().includes(sessionSearch.toLowerCase()))
                    .map((s) => {
                      const isActive = s.id === activeSessionId;
                      return (
                        <div
                          key={s.id}
                          onClick={() => handleSwitchSession(s.id)}
                          className={`group w-full flex items-center justify-between p-2 rounded-xl text-left transition-all cursor-pointer border ${
                            isActive
                              ? 'bg-blue-50/80 border-blue-200 text-blue-900 shadow-2xs'
                              : 'bg-white border-slate-200/70 text-slate-700 hover:bg-slate-100/60'
                          }`}
                        >
                          <div className="min-w-0 flex-1 pr-2">
                            <p className="text-xs font-bold truncate leading-tight">
                              {s.title}
                            </p>
                            <div className="flex items-center gap-1.5 mt-1 text-[10px] text-slate-400">
                              <span>{new Date(s.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric' })}</span>
                              <span>•</span>
                              <span>{s.messages.length} msg{s.messages.length === 1 ? '' : 's'}</span>
                            </div>
                          </div>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteChat(s.id);
                            }}
                            className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded transition-all"
                            title="Delete conversation"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                      );
                    })}
                </div>
              </aside>
            )}

            {/* Active Chat Message Stream & Bottom Input */}
            <div className="flex-1 min-w-0 flex flex-col h-full overflow-hidden">
              {/* Messages Body */}
              <div className="flex-1 p-5 overflow-y-auto space-y-5 min-h-0">
                {/* Suggested prompt pills for quick start if chat is new */}
                {messages.length <= 1 && (
                  <div className="my-2 p-4 bg-slate-50/80 rounded-2xl border border-slate-200/80">
                    <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-3 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                      Suggested Starter Inquiries
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {SUGGESTED_PROMPTS.map((p, idx) => (
                        <button
                          key={idx}
                          onClick={() => handleSendQuery(p.prompt)}
                          className="p-3 rounded-xl border border-slate-200 bg-white hover:bg-blue-50/50 hover:border-blue-200 text-left transition-all group shadow-2xs cursor-pointer"
                        >
                          <div className="font-bold text-xs text-slate-800 group-hover:text-blue-700 flex items-center justify-between">
                            <span>{p.title}</span>
                            <ArrowRight className="w-3 h-3 text-slate-400 group-hover:text-blue-600 transition-transform group-hover:translate-x-0.5" />
                          </div>
                          <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">
                            {p.desc}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {messages.map((m) => {
                  const isAssistant = m.role === 'assistant';
                  const groupedSources = isAssistant && m.citations ? groupCitations(m.citations) : [];

                  return (
                    <div
                      key={m.id}
                      className={`flex gap-3 ${isAssistant ? 'justify-start' : 'justify-end'}`}
                    >
                      {isAssistant && (
                        <div className="w-8 h-8 rounded-full bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center shrink-0 mt-0.5">
                          <Bot className="w-4 h-4" />
                        </div>
                      )}

                      <div className={`max-w-[85%] space-y-2 ${isAssistant ? 'text-slate-900' : 'text-white'}`}>
                        {/* Message Bubble */}
                        <div
                          className={`p-4 rounded-2xl text-xs leading-relaxed shadow-2xs ${
                            isAssistant
                              ? 'bg-slate-50 border border-slate-200/90 text-slate-800'
                              : 'bg-blue-600 text-white ml-auto'
                          }`}
                        >
                          {/* Markdown-style formatted text */}
                          <div className="whitespace-pre-wrap space-y-1 font-sans">
                            {m.content}
                          </div>

                          {/* Assistant Response Meta & Controls */}
                          {isAssistant && m.id !== 'welcome' && (
                            <div className="mt-3 pt-2.5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-400">
                              <div className="flex items-center gap-2">
                                <span>{m.timestamp}</span>
                                {m.latency_ms && <span>· {m.latency_ms}ms</span>}
                                {m.confidence !== undefined && (
                                  <span className="font-semibold text-emerald-700">
                                    · {(m.confidence * 100).toFixed(0)}% Confidence
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-1.5">
                                <button
                                  onClick={() => handleCopy(m.id, m.content)}
                                  className="p-1 hover:text-slate-700 transition-colors"
                                  title="Copy response"
                                >
                                  {copiedId === m.id ? (
                                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                                  ) : (
                                    <Copy className="w-3.5 h-3.5" />
                                  )}
                                </button>
                                <button
                                  onClick={() => handleRegenerate(m.id)}
                                  className="p-1 hover:text-slate-700 transition-colors"
                                  title="Regenerate response"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => handleFeedback(m.id, 1)}
                                  className={`p-1 transition-colors ${
                                    m.feedback === 1 ? 'text-emerald-600 font-bold' : 'hover:text-slate-700'
                                  }`}
                                  title="Helpful response"
                                >
                                  <ThumbsUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => handleFeedback(m.id, -1)}
                                  className={`p-1 transition-colors ${
                                    m.feedback === -1 ? 'text-rose-600 font-bold' : 'hover:text-slate-700'
                                  }`}
                                  title="Unhelpful response"
                                >
                                  <ThumbsDown className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          )}
                        </div>

                        {/* Interactive Structured Data Table (when query returns dataset or spreadsheet records) */}
                        {isAssistant && m.structured_data && (
                          <StructuredDataTable data={m.structured_data} />
                        )}

                        {/* Grouped Sources & Citations Component */}
                        {isAssistant && groupedSources.length > 0 && (
                          <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden mt-2">
                            <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs font-bold text-slate-700">
                              <span className="flex items-center gap-1.5">
                                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                Verified Sources ({groupedSources.length} document{groupedSources.length === 1 ? '' : 's'})
                              </span>
                            </div>

                            <div className="p-3 space-y-2.5">
                              {groupedSources.map((group, gIdx) => {
                                const isExcerptsOpen = !!expandedExcerpts[`${m.id}_${group.file_name}`];

                                return (
                                  <div
                                    key={gIdx}
                                    className="p-2.5 rounded-lg border border-slate-100 bg-slate-50/50 space-y-1.5"
                                  >
                                    <div className="flex items-center justify-between gap-2">
                                      <div className="flex items-center gap-2">
                                        <FileText className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                                        <span className="font-bold text-slate-900 text-xs">
                                          {group.file_name}
                                        </span>
                                      </div>

                                      <div className="flex items-center gap-1.5">
                                        {group.document_id && (
                                          <button
                                            onClick={() => handleInspect(group.document_id)}
                                            className="text-[10px] font-bold text-blue-600 hover:text-blue-800 flex items-center gap-0.5"
                                          >
                                            Inspect Chunks
                                            <ExternalLink className="w-2.5 h-2.5" />
                                          </button>
                                        )}
                                      </div>
                                    </div>

                                    {/* Location & Sheet Badges */}
                                    <div className="flex flex-wrap items-center gap-1.5">
                                      {group.pages.map((p, pIdx) => (
                                        <span
                                          key={pIdx}
                                          className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-indigo-50 text-indigo-700 border border-indigo-200"
                                        >
                                          Page {p}
                                        </span>
                                      ))}
                                      {group.sections.slice(0, 3).map((s, sIdx) => (
                                        <span
                                          key={sIdx}
                                          className="px-2 py-0.5 rounded text-[10px] font-medium bg-slate-200/70 text-slate-700 truncate max-w-[220px]"
                                          title={s}
                                        >
                                          {s}
                                        </span>
                                      ))}
                                    </div>

                                    {/* Verbatim Excerpts Toggle */}
                                    {group.excerpts.length > 0 && (
                                      <div>
                                        <button
                                          onClick={() => {
                                            const key = `${m.id}_${group.file_name}`;
                                            setExpandedExcerpts(prev => ({ ...prev, [key]: !prev[key] }));
                                          }}
                                          className="text-[10px] font-bold text-slate-500 hover:text-slate-800 flex items-center gap-1 mt-1"
                                        >
                                          {isExcerptsOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                                          {isExcerptsOpen ? 'Hide Verbatim Source Excerpts' : `View ${group.excerpts.length} Verbatim Excerpt(s)`}
                                        </button>

                                        {isExcerptsOpen && (
                                          <div className="mt-2 space-y-1.5 pl-2 border-l-2 border-blue-300">
                                            {group.excerpts.map((exc, eIdx) => (
                                              <div
                                                key={eIdx}
                                                className="p-2 rounded bg-white border border-slate-200 text-[11px] font-mono text-slate-700 leading-relaxed italic"
                                              >
                                                "{exc}"
                                              </div>
                                            ))}
                                          </div>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>

                      {!isAssistant && (
                        <div className="w-8 h-8 rounded-full bg-slate-800 text-white flex items-center justify-center shrink-0 mt-0.5 font-bold text-xs">
                          <User className="w-4 h-4" />
                        </div>
                      )}
                    </div>
                  );
                })}

                {isQuerying && (
                  <div className="flex gap-3 justify-start items-center">
                    <div className="w-8 h-8 rounded-full bg-blue-50 border border-blue-200 text-blue-700 flex items-center justify-center shrink-0">
                      <Bot className="w-4 h-4 animate-spin" />
                    </div>
                    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-600 flex items-center gap-2">
                      <RefreshCw className="w-3.5 h-3.5 animate-spin text-blue-600" />
                      Retrieving evidence chunks & synthesizing multi-document response...
                    </div>
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>

              {/* Chat Input Bar (Pinned at bottom of active chat panel) */}
              <div className="p-3.5 border-t border-slate-200 bg-white shrink-0">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleSendQuery();
                  }}
                  className="flex items-center gap-2"
                >
                  <input
                    type="text"
                    placeholder={
                      scopeMode === 'attached_only' && attachedDocIds.length > 0
                        ? `Ask a question strictly comparing or analyzing ${attachedDocIds.length} attached document(s)...`
                        : "Ask any question across the entire Knowledge Center repository..."
                    }
                    value={inputQuery}
                    onChange={(e) => setInputQuery(e.target.value)}
                    disabled={isQuerying}
                    className="flex-1 px-4 py-2 text-xs border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-50"
                  />

                  {isQuerying ? (
                    <button
                      type="button"
                      onClick={handleStop}
                      className="px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold transition-all shadow-subtle flex items-center gap-1.5"
                    >
                      <X className="w-3.5 h-3.5" />
                      Stop
                    </button>
                  ) : (
                    <button
                      type="submit"
                      disabled={!inputQuery.trim()}
                      className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white text-xs font-bold transition-all shadow-subtle flex items-center gap-1.5 cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Ask
                    </button>
                  )}
                </form>
                <div className="flex items-center justify-between text-[10px] text-slate-400 mt-2 px-1">
                  <span>Strict RAG Mode: Answers are verified against indexed document chunks with zero hallucination.</span>
                  <span>
                    Scope: {scopeMode === 'attached_only' ? `Attached (${attachedDocIds.length} docs)` : 'Library-Wide'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 1: MANAGE ATTACHED DOCUMENTS (Multi-Document Selection)  */}
      {/* ============================================================== */}
      {showAttachModal && (
        <ModalOverlay label="Manage Attached Documents" onClose={() => setShowAttachModal(false)}>
          <div className="bg-white rounded-2xl max-w-xl w-full border border-slate-200 shadow-xl overflow-hidden flex flex-col max-h-[80vh] animate-in fade-in zoom-in-95 duration-150">
            <div className="p-4 border-b border-slate-200 flex items-center justify-between bg-slate-50/70">
              <div className="flex items-center gap-2">
                <Paperclip className="w-4 h-4 text-brand-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  Manage Attached Documents ({attachedDocIds.length} attached)
                </h3>
              </div>
              <button
                onClick={() => setShowAttachModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 border-b border-slate-100 bg-white flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  value={attachModalSearch}
                  onChange={(e) => setAttachModalSearch(e.target.value)}
                  placeholder="Search documents by filename or category..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-brand-500"
                />
              </div>
              <button
                onClick={() => {
                  if (attachedDocIds.length === documents.length) {
                    setAttachedDocIds([]);
                  } else {
                    setAttachedDocIds(documents.map(d => d.id));
                  }
                }}
                className="px-2.5 py-1.5 text-[11px] font-bold text-brand-700 bg-brand-50 hover:bg-brand-100 rounded-lg border border-brand-200 whitespace-nowrap"
              >
                {attachedDocIds.length === documents.length ? 'Detach All' : 'Attach All'}
              </button>
            </div>

            <div className="p-4 overflow-y-auto divide-y divide-slate-100 flex-1 space-y-1">
              {documents.length === 0 ? (
                <p className="text-center text-xs text-slate-400 py-6">No documents in repository.</p>
              ) : (
                documents
                  .filter(d =>
                    !attachModalSearch ||
                    d.file_name.toLowerCase().includes(attachModalSearch.toLowerCase()) ||
                    d.category.toLowerCase().includes(attachModalSearch.toLowerCase())
                  )
                  .map(doc => {
                    const isAttached = attachedDocIds.includes(doc.id);
                    const isSpreadsheet = isSpreadsheetFile(doc.file_type);
                    return (
                      <div
                        key={doc.id}
                        onClick={() => {
                          if (isAttached) {
                            setAttachedDocIds(prev => prev.filter(id => id !== doc.id));
                          } else {
                            setAttachedDocIds(prev => [...prev, doc.id]);
                          }
                        }}
                        className={`py-2 px-3 rounded-lg flex items-center justify-between cursor-pointer transition-colors ${
                          isAttached ? 'bg-indigo-50/50 text-brand-900 font-semibold' : 'hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={isAttached}
                            onChange={() => {}}
                            className="rounded border-slate-300 text-brand-600 focus:ring-brand-500 cursor-pointer"
                          />
                          {isSpreadsheet ? (
                            <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" />
                          ) : (
                            <FileText className="w-4 h-4 text-brand-600 shrink-0" />
                          )}
                          <div className="min-w-0">
                            <span className="text-xs block truncate font-medium text-slate-900">{doc.file_name}</span>
                            <span className="text-[10px] text-slate-400 block">{doc.category} · {doc.total_chunks} chunks</span>
                          </div>
                        </div>

                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                          isAttached ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-500'
                        }`}>
                          {isAttached ? 'Attached' : 'Attach'}
                        </span>
                      </div>
                    );
                  })
              )}
            </div>

            <div className="p-3 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
              <span className="text-xs text-slate-500">
                {attachedDocIds.length} of {documents.length} selected for focused QA
              </span>
              <button
                onClick={() => {
                  if (attachedDocIds.length > 0) {
                    setScopeMode('attached_only');
                  }
                  setShowAttachModal(false);
                }}
                className="px-4 py-1.5 text-xs font-bold bg-brand-600 hover:bg-brand-700 text-white rounded-lg shadow-2xs"
              >
                Done
              </button>
            </div>
          </div>
        </ModalOverlay>
      )}

      {/* ============================================================== */}
      {/* MODAL 2: DOCUMENT CHUNKS INSPECTION                             */}
      {/* ============================================================== */}
      {inspectDoc && (
        <ModalOverlay label="Document Chunks Inspection" onClose={() => setInspectDoc(null)}>
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-4xl w-full max-h-[85vh] flex flex-col overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex items-center justify-between bg-slate-50/70">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-indigo-50 text-brand-600">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">{inspectDoc.file_name}</h3>
                  <p className="text-xs text-slate-500">
                    Category: {inspectDoc.category} · {inspectDoc.total_pages} Pages · {inspectDoc.total_chunks} Chunks
                  </p>
                </div>
              </div>
              <button
                onClick={() => setInspectDoc(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 text-xs">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-slate-900 text-xs">
                  Extracted & Indexed Text Chunks ({inspectDoc.chunks?.length || 0})
                </h4>
                <button
                  onClick={() => {
                    handleStartChatWithDoc(inspectDoc.id);
                    setInspectDoc(null);
                  }}
                  className="px-3 py-1 rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-bold text-xs flex items-center gap-1"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Chat with this Document
                </button>
              </div>

              <div className="space-y-3">
                {inspectDoc.chunks?.map((chunk: any) => (
                  <div
                    key={chunk.id}
                    className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2"
                  >
                    <div className="flex items-center justify-between text-[11px] font-bold text-slate-700">
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded font-mono bg-indigo-50 text-indigo-700 border border-indigo-200">
                          Page {chunk.page_number}
                        </span>
                        <span>{chunk.section_title}</span>
                      </div>
                      <span className="text-slate-400 font-mono text-[10px]">
                        Chunk #{chunk.chunk_index + 1}
                      </span>
                    </div>

                    <div className="p-2.5 bg-white rounded-lg border border-slate-200 font-mono text-[11px] text-slate-800 leading-relaxed whitespace-pre-wrap">
                      {chunk.content}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </ModalOverlay>
      )}
    </div>
  );
};

export default KnowledgeCenterView;

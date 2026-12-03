import { ModalOverlay } from '../../components/shared/ModalOverlay';
import { SpecificationReview } from '../workspace/SpecificationReview';
import { download as downloadAuthenticated } from '../../lib/workspace';
import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  FileText,
  UploadCloud,
  CheckCircle,
  AlertTriangle,
  XCircle,
  Layers,
  GitCompare,
  Filter,
  Download,
  RefreshCw,
  Trash2,
  ExternalLink,
  ShieldCheck,
  Eye,
  HelpCircle,
  AlertOctagon,
  Search,
  Plus,
  ArrowRight,
  Clock,
  Sparkles,
  Link as LinkIcon,
  Check,
  X,
  FileCheck,
  Archive,
  FolderArchive,
  RotateCcw,
  SlidersHorizontal,
  BookOpen,
  Info,
  ChevronRight,
  ChevronDown,
  LayoutGrid,
  ListFilter,
  FileSpreadsheet,
  Building2,
  Calendar,
  CheckSquare,
  Cpu
} from 'lucide-react';
import { api } from '../../lib/api';
import { toast, dialog } from '../../lib/notifications';
import { SpecDocumentLibraryItem, SpecRequirementItem, VariantFindingItem } from '../../lib/types';
import CustomDropdown from '../../components/shared/CustomDropdown';

export const VariantAnalysisView: React.FC<{ onNavigateTab?: (tab: string) => void }> = ({ onNavigateTab }) => {
  // Session State
  const [sessions, setSessions] = useState<any[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [sessionData, setSessionData] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'spec' | 'inputs' | 'results'>('spec');

  // Modal State: New Session
  const [showNewSessionModal, setShowNewSessionModal] = useState(false);
  const [newSessionTitle, setNewSessionTitle] = useState('');
  const [newSessionNotes, setNewSessionNotes] = useState('');
  const [newSessionSpecId, setNewSessionSpecId] = useState<string>('');
  const [newSessionError, setNewSessionError] = useState<string | null>(null);
  const [creatingSession, setCreatingSession] = useState(false);

  // =========================================================================
  // TAB 1: SPECIFICATION DOCUMENT LIBRARY STATE
  // =========================================================================
  const [specLibrary, setSpecLibrary] = useState<SpecDocumentLibraryItem[]>([]);
  const [loadingSpecs, setLoadingSpecs] = useState(false);
  const [specSearch, setSpecSearch] = useState('');
  const [specCategoryFilter, setSpecCategoryFilter] = useState('ALL');
  const [specStatusFilter, setSpecStatusFilter] = useState('ALL');
  const [specSortBy, setSpecSortBy] = useState<'date_desc' | 'date_asc' | 'name_asc' | 'reqs_desc'>('date_desc');
  const [showArchivedSpecs, setShowArchivedSpecs] = useState(false);

  // Spec Details Modal
  const [selectedSpecDetails, setSelectedSpecDetails] = useState<any | null>(null);
  const [loadingSpecDetails, setLoadingSpecDetails] = useState(false);

  // Spec Upload Modal
  const [showUploadSpecModal, setShowUploadSpecModal] = useState(false);
  const [uploadCategory, setUploadCategory] = useState('Finished Product Specification');
  const [uploadProductName, setUploadProductName] = useState('');
  const [uploadDocName, setUploadDocName] = useState('');
  const [specFilesToUpload, setSpecFilesToUpload] = useState<File[]>([]);
  const [specUploading, setSpecUploading] = useState(false);
  const [specUploadError, setSpecUploadError] = useState<string | null>(null);
  const [specUploadSuccess, setSpecUploadSuccess] = useState<string | null>(null);
  const specFileInputRef = useRef<HTMLInputElement>(null);

  // =========================================================================
  // TAB 2: INPUT DOCUMENTS STATE (Scalable to 100+ documents)
  // =========================================================================
  const [inputsUploading, setInputsUploading] = useState(false);
  const [inputsError, setInputsError] = useState<string | null>(null);
  const inputsFileInputRef = useRef<HTMLInputElement>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [inputDocsSearch, setInputDocsSearch] = useState('');
  const [inputDocsStatusFilter, setInputDocsStatusFilter] = useState('ALL');
  const [inputDocsPage, setInputDocsPage] = useState(1);
  const INPUT_DOCS_PAGE_SIZE = 10;

  // =========================================================================
  // TAB 3: VARIANT ANALYSIS RESULTS STATE
  // =========================================================================
  const [resultsViewMode, setResultsViewMode] = useState<'by_document' | 'matrix' | 'table'>('by_document');
  const [selectedDocFilter, setSelectedDocFilter] = useState('ALL');
  const [matrixData, setMatrixData] = useState<any | null>(null);
  const [findings, setFindings] = useState<VariantFindingItem[]>([]);
  const [loadingFindings, setLoadingFindings] = useState(false);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Matrix pagination for 100+ documents
  const [matrixSearch, setMatrixSearch] = useState('');
  const [matrixOnlyVariations, setMatrixOnlyVariations] = useState(false);
  const [matrixDocPage, setMatrixDocPage] = useState(1);
  const MATRIX_DOCS_PER_PAGE = 6;

  // Collapsible cards state in by_document view: default is false (all cards collapsed initially)
  const [expandedDocs, setExpandedDocs] = useState<Record<string, boolean>>({});

  const toggleDocExpand = (docName: string) => {
    setExpandedDocs((prev) => ({
      ...prev,
      [docName]: !prev[docName]
    }));
  };

  const handleExpandAll = () => {
    const allExpanded: Record<string, boolean> = {};
    findingsGroupedByDocument.forEach((g) => {
      allExpanded[g.docName] = true;
    });
    setExpandedDocs(allExpanded);
  };

  const handleCollapseAll = () => {
    setExpandedDocs({});
  };

  // Review & Link to QMS Modal State
  const [selectedFindingForReview, setSelectedFindingForReview] = useState<any | null>(null);
  const [reviewDecision, setReviewDecision] = useState<'Confirmed' | 'Rejected' | 'Under Review'>('Confirmed');
  const [reviewComments, setReviewComments] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const [selectedFindingForQMS, setSelectedFindingForQMS] = useState<any | null>(null);
  const [qmsEventId, setQmsEventId] = useState('');
  const [qmsEventType, setQmsEventType] = useState('Deviation');
  const [submittingQMS, setSubmittingQMS] = useState(false);
  const [qmsSuccessMsg, setQmsSuccessMsg] = useState<string | null>(null);

  // AI Batch Comparative Intelligence State
  const [aiComparison, setAiComparison] = useState<any | null>(null);
  const [loadingAIComparison, setLoadingAIComparison] = useState(false);
  const [aiComparisonError, setAiComparisonError] = useState<string | null>(null);
  const [aiComparisonExpanded, setAiComparisonExpanded] = useState(true);

  const handleGenerateAIBatchComparison = async () => {
    const targetSessionId = selectedSessionId || sessionData?.id;
    if (!targetSessionId) return;
    try {
      setLoadingAIComparison(true);
      setAiComparisonError(null);
      const res = await api.getAIBatchComparison(targetSessionId);
      setAiComparison(res);
      setAiComparisonExpanded(true);
    } catch (err: any) {
      setAiComparisonError(err.message || 'Failed to generate AI batch comparison.');
    } finally {
      setLoadingAIComparison(false);
    }
  };

  // =========================================================================
  // LIFECYCLE & DATA LOADERS
  // =========================================================================
  useEffect(() => {
    loadSessions();
    loadSpecLibrary();
  }, []);

  const loadSessions = async (autoSelectId?: string) => {
    try {
      setLoading(true);
      const list = await api.getVariantSessions();
      setSessions(list || []);

      const targetId = autoSelectId || (list.length > 0 ? list[0].id : null);
      if (targetId) {
        setSelectedSessionId(targetId);
        await loadSessionDetails(targetId);
      } else {
        setSessionData(null);
        setLoading(false);
      }
    } catch (err: any) {
      console.error('Failed to load sessions:', err);
      setLoading(false);
    }
  };

  const loadSessionDetails = async (sessionId: string) => {
    try {
      setLoading(true);
      const details = await api.getVariantSession(sessionId);
      setSessionData(details);
      setLoading(false);

      if (details.status === 'COMPLETED') {
        loadMatrixAndFindings(sessionId);
      }
    } catch (err: any) {
      console.error('Failed to load session details:', err);
      setLoading(false);
    }
  };

  const loadSpecLibrary = async () => {
    try {
      setLoadingSpecs(true);
      const list = await api.getSpecifications({ include_archived: showArchivedSpecs });
      setSpecLibrary(list || []);
      setLoadingSpecs(false);
    } catch (err: any) {
      console.error('Failed to load specification library:', err);
      setLoadingSpecs(false);
    }
  };

  useEffect(() => {
    loadSpecLibrary();
  }, [showArchivedSpecs]);

  const loadMatrixAndFindings = async (sessionId: string) => {
    try {
      setLoadingFindings(true);
      const [m, f] = await Promise.all([
        api.getComparisonMatrix(sessionId),
        api.getVariantFindings(sessionId, {
          document_id: selectedDocFilter,
          status: statusFilter,
          search: searchQuery
        })
      ]);
      setMatrixData(m);
      setFindings(f || []);
      setLoadingFindings(false);

      // Pre-load AI batch comparison for instant display
      if (f && f.length > 0) {
        api.getAIBatchComparison(sessionId).then((comp) => {
          setAiComparison(comp);
        }).catch((e) => {
          console.warn('Pre-fetching AI batch comparison warning:', e);
        });
      }
    } catch (err: any) {
      console.error('Failed to load matrix and findings:', err);
      setLoadingFindings(false);
    }
  };

  useEffect(() => {
    if (selectedSessionId && sessionData?.status === 'COMPLETED') {
      loadMatrixAndFindings(selectedSessionId);
    }
  }, [selectedDocFilter, statusFilter, searchQuery, selectedSessionId]);

  // =========================================================================
  // ACTIONS: SESSIONS & SPECIFICATION SELECTION
  // =========================================================================
  const handleCreateSession = async () => {
    if (!newSessionTitle.trim()) {
      setNewSessionError('Please enter a session title.');
      return;
    }
    setNewSessionError(null);
    setCreatingSession(true);
    try {
      const res = await api.createVariantSession({
        title: newSessionTitle.trim(),
        notes: newSessionNotes.trim() || undefined,
        spec_id: newSessionSpecId || undefined
      });
      setShowNewSessionModal(false);
      setNewSessionTitle('');
      setNewSessionNotes('');
      setNewSessionSpecId('');
      setCreatingSession(false);
      await loadSessions(res.id);
      setActiveTab(newSessionSpecId ? 'inputs' : 'spec');
    } catch (err: any) {
      setCreatingSession(false);
      setNewSessionError(err.message || 'Failed to create session');
    }
  };

  const handleSuggestSessionTitle = () => {
    const now = new Date();
    const dateStr = now.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
    const selectedSpec = specLibrary.find((s) => s.id === newSessionSpecId);
    if (selectedSpec) {
      setNewSessionTitle(`${selectedSpec.product_name || selectedSpec.document_name || selectedSpec.filename} Release Audit - ${dateStr}`);
    } else {
      setNewSessionTitle(`Batch Release Verification - ${dateStr}`);
    }
  };

  const handleSelectSpecForSession = async (specId: string) => {
    if (!selectedSessionId) {
      const spec = specLibrary.find((s) => s.id === specId);
      const title = `Analysis - ${spec?.document_name || spec?.filename || 'New Session'}`;
      try {
        const res = await api.createVariantSession({
          title,
          spec_id: specId
        });
        await loadSessions(res.id);
        setActiveTab('inputs');
        toast.success(`Created analysis session: "${title}"`);
      } catch (err: any) {
        toast.error(`Failed to create session: ${err.message}`);
      }
      return;
    }

    try {
      setLoading(true);
      await api.selectSpecificationForSession(selectedSessionId, specId);
      await loadSessionDetails(selectedSessionId);
      setLoading(false);
      setActiveTab('inputs');
      toast.success('Specification linked to session');
    } catch (err: any) {
      toast.error(`Failed to select specification: ${err.message}`);
      setLoading(false);
    }
  };

  const handleViewSpecDetails = async (specId: string) => {
    try {
      setLoadingSpecDetails(true);
      const details = await api.getSpecification(specId);
      setSelectedSpecDetails(details);
      setLoadingSpecDetails(false);
    } catch (err: any) {
      toast.error(`Failed to load specification details: ${err.message}`);
      setLoadingSpecDetails(false);
    }
  };

  const handleArchiveSpec = async (specId: string) => {
    const ok = await dialog.confirm({
      title: 'Archive Specification',
      message: 'Are you sure you want to archive this specification? It will be moved to the archive registry.',
      confirmText: 'Archive',
      variant: 'warning'
    });
    if (!ok) return;

    try {
      await api.archiveSpecification(specId);
      await loadSpecLibrary();
      if (selectedSpecDetails?.id === specId) {
        setSelectedSpecDetails(null);
      }
      toast.success('Specification archived successfully');
    } catch (err: any) {
      toast.error(`Archive operation failed: ${err.message}`);
    }
  };

  const handleRetrySpec = async (specId: string) => {
    try {
      await api.retrySpecification(specId);
      await loadSpecLibrary();
      toast.success('Specification re-extraction completed successfully!');
    } catch (err: any) {
      toast.error(`Retry failed: ${err.message}`);
    }
  };

  // =========================================================================
  // ACTIONS: SPECIFICATION UPLOAD TO LIBRARY
  // =========================================================================
  const handleSpecFileSelection = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    // Check unsupported file formats
    const invalidFiles = files.filter((f) => {
      const ext = f.name.split('.').pop()?.toLowerCase();
      return ext !== 'pdf' && ext !== 'docx' && ext !== 'doc';
    });

    if (invalidFiles.length > 0) {
      setSpecUploadError(
        `Unsupported file format detected: "${invalidFiles[0].name}". Only PDF (.pdf) and Word (.docx, .doc) files are allowed. Spreadsheets (Excel .xlsx, .xls, CSV) and images are strictly rejected.`
      );
      e.target.value = '';
      return;
    }

    setSpecUploadError(null);
    setSpecFilesToUpload(files);

    // Auto-fill title from filename if empty
    if (!uploadDocName.trim() && files[0]) {
      const cleanName = files[0].name.replace(/\.[^/.]+$/, '').replace(/_/g, ' ');
      setUploadDocName(cleanName);
    }
  };

  const handleExecuteSpecUpload = async () => {
    if (specFilesToUpload.length === 0) {
      setSpecUploadError('Please choose at least one PDF or Word specification file.');
      return;
    }

    try {
      setSpecUploading(true);
      setSpecUploadError(null);
      const formData = new FormData();
      specFilesToUpload.forEach((f) => formData.append('files', f));
      if (uploadCategory) formData.append('category', uploadCategory);
      if (uploadProductName.trim()) formData.append('product_name', uploadProductName.trim());
      if (uploadDocName.trim()) formData.append('document_name', uploadDocName.trim());

      const res = await api.uploadSpecifications(formData);
      setSpecUploading(false);
      setSpecUploadSuccess(`Successfully uploaded and indexed ${res.length} specification document(s)!`);
      setSpecFilesToUpload([]);
      setUploadProductName('');
      setUploadDocName('');
      if (specFileInputRef.current) specFileInputRef.current.value = '';

      await loadSpecLibrary();
      setTimeout(() => {
        setSpecUploadSuccess(null);
        setShowUploadSpecModal(false);
      }, 1500);
    } catch (err: any) {
      setSpecUploadError(err.message || 'Specification upload failed.');
      setSpecUploading(false);
    }
  };

  // =========================================================================
  // ACTIONS: INPUT DOCUMENTS (TAB 2)
  // =========================================================================
  const handleInputUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0 || !selectedSessionId) return;

    // Reject non-PDF/Word
    const invalidFiles = files.filter((f) => {
      const ext = f.name.split('.').pop()?.toLowerCase();
      return ext !== 'pdf' && ext !== 'docx' && ext !== 'doc';
    });
    if (invalidFiles.length > 0) {
      setInputsError(
        `Unsupported file format: "${invalidFiles[0].name}". Only PDF (.pdf) and Word (.docx, .doc) files are allowed for input documents. Excel (.xlsx, .xls) and CSV (.csv) files are strictly rejected.`
      );
      if (inputsFileInputRef.current) inputsFileInputRef.current.value = '';
      return;
    }

    try {
      setInputsUploading(true);
      setInputsError(null);
      const formData = new FormData();
      files.forEach((f) => formData.append('files', f));

      await api.uploadInputDocuments(selectedSessionId, formData);
      await loadSessionDetails(selectedSessionId);
      setInputsUploading(false);
      if (inputsFileInputRef.current) inputsFileInputRef.current.value = '';
    } catch (err: any) {
      setInputsError(err.message || 'Failed to upload input documents.');
      setInputsUploading(false);
    }
  };

  const handleDeleteInput = async (inputId: string) => {
    if (!selectedSessionId) return;
    const ok = await dialog.confirm({
      title: 'Remove Input Document',
      message: 'Are you sure you want to remove this input document from the analysis session?',
      confirmText: 'Remove',
      variant: 'danger'
    });
    if (!ok) return;
    try {
      await api.deleteInputDocument(selectedSessionId, inputId);
      await loadSessionDetails(selectedSessionId);
      if (sessionData?.status === 'COMPLETED') {
        loadMatrixAndFindings(selectedSessionId);
      }
      toast.success('Input document removed from session');
    } catch (err: any) {
      toast.error(`Delete failed: ${err.message}`);
    }
  };

  // =========================================================================
  // ACTIONS: RUN ANALYSIS (TAB 2 -> TAB 3)
  // =========================================================================
  const handleRunAnalysis = async () => {
    if (!selectedSessionId) return;
    try {
      setAnalyzing(true);
      await api.runVariantAnalysis(selectedSessionId);
      await loadSessionDetails(selectedSessionId);
      await loadMatrixAndFindings(selectedSessionId);
      setAnalyzing(false);
      setActiveTab('results');
      toast.success('Variant analysis completed successfully');
    } catch (err: any) {
      toast.error(`Variant Analysis failed: ${err.message}`);
      setAnalyzing(false);
    }
  };

  // =========================================================================
  // ACTIONS: REVIEW DECISION & QMS LINKING
  // =========================================================================
  const handleSaveReview = async () => {
    if (!selectedFindingForReview) return;
    try {
      setSubmittingReview(true);
      await api.recordReviewDecision(selectedFindingForReview.id, {
        decision: reviewDecision,
        comments: reviewComments
      });
      setSubmittingReview(false);
      setSelectedFindingForReview(null);
      setReviewComments('');
      toast.success('Review decision submitted');
      if (selectedSessionId) loadMatrixAndFindings(selectedSessionId);
    } catch (err: any) {
      toast.error(`Review submission failed: ${err.message}`);
      setSubmittingReview(false);
    }
  };

  const handleLinkQMS = async () => {
    if (!selectedFindingForQMS || !qmsEventId.trim()) return;
    try {
      setSubmittingQMS(true);
      await api.linkFindingToQMS(selectedFindingForQMS.id, {
        qms_event_id: qmsEventId.trim(),
        event_type: qmsEventType
      });
      setSubmittingQMS(false);
      setQmsSuccessMsg(`Finding linked to ${qmsEventType} record ${qmsEventId.trim()}!`);
      toast.success(`Finding linked to ${qmsEventType} record ${qmsEventId.trim()}`);
      setTimeout(() => {
        setQmsSuccessMsg(null);
        setSelectedFindingForQMS(null);
        setQmsEventId('');
        if (selectedSessionId) loadMatrixAndFindings(selectedSessionId);
      }, 1500);
    } catch (err: any) {
      toast.error(`Failed to link QMS event: ${err.message}`);
      setSubmittingQMS(false);
    }
  };

  // =========================================================================
  // FILTERED & SORTED SPECIFICATION LIBRARY
  // =========================================================================
  const filteredSpecs = useMemo(() => {
    return specLibrary
      .filter((spec) => {
        const matchesSearch =
          specSearch === '' ||
          spec.document_name?.toLowerCase().includes(specSearch.toLowerCase()) ||
          spec.filename?.toLowerCase().includes(specSearch.toLowerCase()) ||
          spec.product_name?.toLowerCase().includes(specSearch.toLowerCase());
        const matchesCategory =
          specCategoryFilter === 'ALL' || spec.category === specCategoryFilter;
        const matchesStatus =
          specStatusFilter === 'ALL' || spec.extraction_status === specStatusFilter;
        return matchesSearch && matchesCategory && matchesStatus;
      })
      .sort((a, b) => {
        if (specSortBy === 'date_desc') return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        if (specSortBy === 'date_asc') return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
        if (specSortBy === 'name_asc') return (a.document_name || a.filename).localeCompare(b.document_name || b.filename);
        if (specSortBy === 'reqs_desc') return b.total_requirements - a.total_requirements;
        return 0;
      });
  }, [specLibrary, specSearch, specCategoryFilter, specStatusFilter, specSortBy]);

  const specDoc = sessionData?.specification;
  const inputDocs = sessionData?.input_documents || [];
  const metrics = sessionData?.summary_metrics || {};

  // Status Badge Helper
  const getStatusBadge = (status?: string, category?: string) => {
    const s = status || (category === 'Match' ? 'PASS' : category === 'Variation' ? 'FAIL' : 'REVIEW');
    switch (s) {
      case 'PASS':
        return 'bg-emerald-50 text-emerald-800 border-emerald-300 font-extrabold';
      case 'FAIL':
        return 'bg-rose-50 text-rose-800 border-rose-300 font-extrabold';
      case 'REVIEW':
        return 'bg-amber-50 text-amber-800 border-amber-300 font-extrabold';
      case 'MISSING':
        return 'bg-rose-50 text-rose-700 border-rose-200 font-bold';
      case 'INCONCLUSIVE':
        return 'bg-slate-100 text-slate-700 border-slate-300 font-bold';
      case 'ADDITIONAL':
        return 'bg-blue-50 text-blue-700 border-blue-300 font-bold';
      default:
        return 'bg-slate-100 text-slate-700 border-slate-300';
    }
  };

  // Helper to extract clean delta/difference strings
  const extractDeltaInfo = (explanation?: string, status?: string) => {
    if (!explanation) return null;
    const deltaMatch = explanation.match(/([+-]\d+(?:\.\d+)?\s*[a-zA-Z%°/]*\s*(?:above|below)[^.)]+)/i);
    if (deltaMatch) return deltaMatch[1].trim();
    const parenMatch = explanation.match(/\(([+-]\d+(?:\.\d+)?[^)]+)\)/);
    if (parenMatch) return parenMatch[1].trim();
    if (explanation.includes('Specification limit breached')) return 'Limit Breached';
    if (explanation.includes('Acceptance criteria exceeded')) return 'Criteria Exceeded';
    if (explanation.includes('Compliant') || explanation.includes('fully satisfied') || explanation.includes('Within specification') || explanation.includes('In spec')) return '✓ In Specification Limits';
    if (explanation.includes('absent from') || explanation.includes('Missing')) return '✗ Missing from Record';
    return null;
  };

  // =========================================================================
  // GROUP FINDINGS BY INPUT DOCUMENT (SOLVES "WHICH INPUT FILE" PROBLEM)
  // =========================================================================
  const findingsGroupedByDocument = useMemo(() => {
    const groups: Record<string, { docName: string; docId?: string; findings: VariantFindingItem[]; passCount: number; failCount: number; reviewCount: number }> = {};

    for (const f of findings) {
      const docName = f.input_doc_name || 'Unnamed Input Document';
      if (!groups[docName]) {
        groups[docName] = {
          docName,
          docId: (f as any).input_document_id,
          findings: [],
          passCount: 0,
          failCount: 0,
          reviewCount: 0
        };
      }
      groups[docName].findings.push(f);
      const evalStat = f.status || (f.finding_category === 'Match' ? 'PASS' : f.finding_category === 'Variation' ? 'FAIL' : 'REVIEW');
      if (evalStat === 'PASS') groups[docName].passCount += 1;
      else if (evalStat === 'FAIL') groups[docName].failCount += 1;
      else groups[docName].reviewCount += 1;
    }

    return Object.values(groups);
  }, [findings]);

  // Documents list for Tab 2 with search & pagination (supports 100+ documents)
  const filteredInputDocs = useMemo(() => {
    return inputDocs.filter((d: any) => {
      const matchesSearch = !inputDocsSearch.trim() || d.filename.toLowerCase().includes(inputDocsSearch.toLowerCase());
      const matchesStatus = inputDocsStatusFilter === 'ALL' || d.processing_status === inputDocsStatusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [inputDocs, inputDocsSearch, inputDocsStatusFilter]);

  const paginatedInputDocs = useMemo(() => {
    const start = (inputDocsPage - 1) * INPUT_DOCS_PAGE_SIZE;
    return filteredInputDocs.slice(start, start + INPUT_DOCS_PAGE_SIZE);
  }, [filteredInputDocs, inputDocsPage]);

  const totalInputDocPages = Math.ceil(filteredInputDocs.length / INPUT_DOCS_PAGE_SIZE) || 1;

  // Filtered documents in Consolidated Matrix (supports 100+ documents)
  const matrixFilteredDocuments = useMemo(() => {
    if (!matrixData?.documents) return [];
    return matrixData.documents.filter((doc: any) => {
      const matchesSearch = !matrixSearch.trim() || doc.filename.toLowerCase().includes(matrixSearch.toLowerCase());
      if (!matchesSearch) return false;
      if (matrixOnlyVariations) {
        // Check if this document has at least one FAIL cell
        const hasFail = matrixData.requirements?.some((req: any) => {
          const cell = matrixData.matrix?.[req.req_code]?.[doc.id];
          return cell?.status === 'FAIL' || cell?.category === 'Variation';
        });
        return hasFail;
      }
      return true;
    });
  }, [matrixData, matrixSearch, matrixOnlyVariations]);

  const paginatedMatrixDocuments = useMemo(() => {
    const start = (matrixDocPage - 1) * MATRIX_DOCS_PER_PAGE;
    return matrixFilteredDocuments.slice(start, start + MATRIX_DOCS_PER_PAGE);
  }, [matrixFilteredDocuments, matrixDocPage]);

  const totalMatrixDocPages = Math.ceil(matrixFilteredDocuments.length / MATRIX_DOCS_PER_PAGE) || 1;

  return (
    <div className="p-6 space-y-6 max-w-7xl mx-auto">
      {/* 1. Header & Workspace Session Control */}
      <div className="bg-white px-6 py-5 rounded-2xl border border-slate-200/90 shadow-2xs flex flex-col xl:flex-row xl:items-center justify-between gap-5">
        {/* Left: Module Title & Scope Metadata */}
        <div className="flex items-center gap-4 min-w-0">
          <div className="w-11 h-11 rounded-xl bg-indigo-50 border border-indigo-100/80 text-indigo-600 shadow-2xs flex items-center justify-center shrink-0">
            <GitCompare className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                Specification-Based Multi-Document Variant Analysis
              </h1>
              <span className="inline-flex items-center text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200/70 tracking-wider shrink-0">
                21 CFR Part 11
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Authoritative Reference Specification Library • Multi-BMR / COA Comparison Engine • High-Fidelity Delta Analysis
            </p>
          </div>
        </div>

        {/* Right: Active Workspace Session & Action */}
        <div className="flex items-center gap-3 shrink-0 self-start xl:self-center">
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider shrink-0 hidden sm:inline">
              Session:
            </span>
            <CustomDropdown
              value={selectedSessionId || ''}
              onChange={(id) => {
                setSelectedSessionId(id);
                loadSessionDetails(id);
              }}
              options={sessions.map((s) => ({
                value: s.id,
                label: `${s.session_code}: ${s.title}`,
                badge: s.status,
                sublabel: `Session ${s.session_code}`
              }))}
              searchable={true}
              placeholder="Select active analysis session..."
              className="min-w-[240px] max-w-[340px]"
              align="right"
            />
          </div>

          <button
            onClick={() => {
              setNewSessionTitle('');
              setNewSessionNotes('');
              setNewSessionSpecId(specDoc?.id || '');
              setShowNewSessionModal(true);
            }}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-all shadow-sm hover:shadow-md shrink-0 cursor-pointer"
            title="Create a new audit workspace session"
          >
            <Plus className="w-4 h-4" />
            New Session
          </button>
        </div>
      </div>

      {/* 2. Platform-Based Navigation Sub-Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white px-4 py-2.5 rounded-2xl border border-slate-200/90 shadow-2xs">
        {/* Segmented Platform Tabs */}
        <div className="flex items-center gap-1.5 p-1 bg-slate-100/90 rounded-xl border border-slate-200/80 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTab('spec')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'spec'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            <span>Specification Library</span>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
              activeTab === 'spec' ? 'bg-indigo-100 text-indigo-800' : 'bg-slate-200 text-slate-700'
            }`}>
              {specLibrary.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('inputs')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer whitespace-nowrap ${
              activeTab === 'inputs'
                ? 'bg-white text-indigo-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>Input Batch Records</span>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
              activeTab === 'inputs' ? 'bg-indigo-100 text-indigo-800' : 'bg-slate-200 text-slate-700'
            }`}>
              {inputDocs.length}
            </span>
            {specDoc && (
              <span className="w-2 h-2 rounded-full bg-emerald-500" title="Baseline specification attached" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              if (sessionData?.status === 'COMPLETED') setActiveTab('results');
            }}
            disabled={sessionData?.status !== 'COMPLETED'}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
              sessionData?.status !== 'COMPLETED'
                ? 'text-slate-300 cursor-not-allowed opacity-60'
                : activeTab === 'results'
                ? 'bg-white text-indigo-700 shadow-xs cursor-pointer'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/50 cursor-pointer'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            <span>Variant Analysis Results</span>
            {sessionData?.status === 'COMPLETED' ? (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                {findings.length || metrics.total_findings || 0} Findings
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-200/70 text-slate-500">
                Pending Run
              </span>
            )}
          </button>
        </div>

        {/* Right: Active Scope Context Badge */}
        <div className="hidden md:flex items-center gap-2 text-xs text-slate-500 pr-1">
          {specDoc ? (
            <div className="flex items-center gap-2 bg-emerald-50/70 border border-emerald-200/80 px-3 py-1.5 rounded-xl">
              <span className="text-[10px] font-bold uppercase text-emerald-700">Active Spec:</span>
              <span className="font-semibold text-slate-800 max-w-[200px] truncate" title={specDoc.document_name || specDoc.filename}>
                {specDoc.document_name || specDoc.filename}
              </span>
              <span className="text-[10px] font-extrabold bg-white text-emerald-800 px-1.5 py-0.2 rounded border border-emerald-200">
                {specDoc.total_requirements} reqs
              </span>
            </div>
          ) : (
            <span className="text-[11px] text-amber-700 bg-amber-50 px-2.5 py-1 rounded-xl border border-amber-200/80">
              No Reference Specification Selected
            </span>
          )}
        </div>
      </div>

      {/* ============================================================== */}
      {/* TAB 1: SPECIFICATION DOCUMENT LIBRARY */}
      {/* ============================================================== */}
      {activeTab === 'spec' && (
        <div className="space-y-6">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-indigo-600" />
                  Authoritative Specification Repository
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Authoritative Quality Specifications with AI-extracted numbered clauses, acceptance criteria thresholds, test methods, and units.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowUploadSpecModal(true)}
                  className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-all shadow-md flex items-center gap-1.5"
                >
                  <UploadCloud className="w-4 h-4" />
                  Upload Specification Document
                </button>
              </div>
            </div>

            {/* Filter Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 text-xs">
              <div className="flex flex-wrap items-center gap-2 flex-1">
                <div className="relative min-w-[220px]">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Search specifications by name, product, or lot..."
                    value={specSearch}
                    onChange={(e) => setSpecSearch(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 text-xs"
                  />
                </div>

                <CustomDropdown
                  value={specCategoryFilter}
                  onChange={(val) => setSpecCategoryFilter(val)}
                  options={[
                    { value: 'ALL', label: 'All Categories' },
                    { value: 'Finished Product Specification', label: 'Finished Product' },
                    { value: 'In-Process Specification', label: 'In-Process Control' },
                    { value: 'API Release Specification', label: 'API Release' },
                    { value: 'Raw Material Specification', label: 'Raw Material' },
                  ]}
                  size="sm"
                  className="min-w-[150px]"
                />

                <CustomDropdown
                  value={specSortBy}
                  onChange={(val: any) => setSpecSortBy(val)}
                  options={[
                    { value: 'date_desc', label: 'Newest Uploads' },
                    { value: 'name_asc', label: 'Name (A-Z)' },
                    { value: 'reqs_desc', label: 'Most Requirements' },
                  ]}
                  size="sm"
                  className="min-w-[150px]"
                />
              </div>

              <span className="text-slate-500 font-semibold text-xs">
                Showing {filteredSpecs.length} of {specLibrary.length} specifications
              </span>
            </div>
          </div>

          {/* Specifications Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
            {loadingSpecs ? (
              <div className="p-12 text-center text-slate-400 text-xs flex items-center justify-center gap-2">
                <RefreshCw className="w-4 h-4 animate-spin text-indigo-600" />
                Loading authoritative specification repository...
              </div>
            ) : filteredSpecs.length === 0 ? (
              <div className="p-12 text-center text-slate-500 space-y-2">
                <BookOpen className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-xs font-bold text-slate-700">No specifications found matching current filter</p>
                <p className="text-[11px] text-slate-400">Upload a PDF or Word specification document above to begin</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-4">Specification Document</th>
                      <th className="py-3 px-4">Category & Material</th>
                      <th className="py-3 px-4">Format & Version</th>
                      <th className="py-3 px-4">Indexed Requirements</th>
                      <th className="py-3 px-4">Extraction Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {filteredSpecs.map((spec) => {
                      const isActiveInCurrentSession = specDoc?.id === spec.id;
                      return (
                        <tr key={spec.id} className={`hover:bg-slate-50/70 transition-colors ${isActiveInCurrentSession ? 'bg-indigo-50/30' : ''}`}>
                          <td className="py-3 px-4 font-semibold text-slate-900">
                            <div className="flex items-center gap-2">
                              <FileText className="w-4 h-4 text-indigo-600 shrink-0" />
                              <div>
                                <span className="font-bold text-slate-900 block">{spec.document_name || spec.filename}</span>
                                <span className="text-[10px] text-slate-400 font-mono block mt-0.5">{spec.filename}</span>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <span className="font-medium text-slate-800 block">{spec.category}</span>
                            <span className="text-[10px] text-slate-500 block">{spec.product_name || 'All Products'}</span>
                          </td>
                          <td className="py-3 px-4">
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700 uppercase font-mono mr-1.5">
                              {spec.file_type}
                            </span>
                            <span className="text-[11px] text-slate-500 font-semibold">v{spec.version}</span>
                          </td>
                          <td className="py-3 px-4">
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-indigo-50 text-indigo-700 border border-indigo-200 shadow-2xs">
                              {spec.total_requirements} Requirements
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold ${
                              spec.extraction_status === 'SUCCESS' ? 'bg-emerald-100 text-emerald-800' :
                              spec.extraction_status === 'PROCESSING' ? 'bg-blue-100 text-blue-800' :
                              'bg-rose-100 text-rose-800'
                            }`}>
                              {spec.extraction_status === 'SUCCESS' && <Check className="w-3 h-3 text-emerald-600" />}
                              {spec.extraction_status}
                            </span>
                            <span className="block mt-1 text-[11px] text-slate-600">{spec.approval_status === 'APPROVED' ? 'Approved for analysis' : 'Awaiting independent approval'}</span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                onClick={() => handleViewSpecDetails(spec.id)}
                                className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold shadow-2xs"
                                title="Inspect Extracted Requirements"
                              >
                                View Specs
                              </button>

                              {spec.extraction_status === 'SUCCESS' && (
                                <button
                                  onClick={() => {
                                    if (spec.approval_status === "APPROVED") {
                                      handleSelectSpecForSession(spec.id);
                                    } else {
                                      handleViewSpecDetails(spec.id);
                                    }
                                  }}
                                  disabled={isActiveInCurrentSession}
                                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-all shadow-2xs ${
                                    isActiveInCurrentSession
                                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-default'
                                      : spec.approval_status === 'APPROVED'
                                      ? 'bg-indigo-600 hover:bg-indigo-700 text-white'
                                      : 'bg-amber-600 hover:bg-amber-700 text-white'
                                  }`}
                                >
                                  {isActiveInCurrentSession
                                    ? 'Active Spec'
                                    : spec.approval_status === 'APPROVED'
                                    ? 'Use in Analysis'
                                    : 'Review & Approve'}
                                </button>
                              )}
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
      {/* TAB 2: INPUT DOCUMENTS (Scalable to 100+ documents) */}
      {/* ============================================================== */}
      {activeTab === 'inputs' && (
        <div className="space-y-6">
          {/* Selected Reference Specification Banner */}
          {specDoc ? (
            <div className="bg-emerald-50/50 p-5 rounded-2xl border border-emerald-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-emerald-100 text-emerald-700 shrink-0">
                  <FileCheck className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-black uppercase text-emerald-700">Authoritative Baseline Specification</span>
                    <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-white text-emerald-800 border border-emerald-200">
                      v{specDoc.version}
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 mt-0.5">
                    {specDoc.document_name || specDoc.filename}
                  </h3>
                  <div className="flex items-center gap-3 text-xs text-slate-500 mt-0.5">
                    <span>Category: {specDoc.category}</span>
                    <span>•</span>
                    <span className="font-bold text-emerald-700">{specDoc.total_requirements} Traceable Requirements Indexed</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => setActiveTab('spec')}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-all shadow-2xs"
                >
                  Change Specification
                </button>
                <button
                  onClick={handleRunAnalysis}
                  disabled={analyzing || inputDocs.filter((d: any) => d.processing_status === 'SUCCESS').length === 0}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-xs font-bold transition-all shadow-md flex items-center gap-1.5"
                >
                  {analyzing ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      Evaluating Variations...
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      Run Variant Analysis ({inputDocs.length} Docs)
                    </>
                  )}
                </button>
              </div>
            </div>
          ) : (
            <div className="bg-amber-50 p-5 rounded-2xl border border-amber-200 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
                <div>
                  <h4 className="text-xs font-bold text-amber-900">No Reference Specification Selected</h4>
                  <p className="text-[11px] text-amber-700 mt-0.5">
                    Please select an authoritative specification from the Specification Library before evaluating batch documents.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setActiveTab('spec')}
                className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold transition-all shrink-0"
              >
                Go to Specification Library
              </button>
            </div>
          )}

          {/* Upload Dropzone */}
          <div className="bg-white p-6 rounded-2xl border-2 border-dashed border-indigo-200 hover:border-indigo-400 transition-colors text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-indigo-50 border border-indigo-100 flex items-center justify-center mx-auto text-indigo-600">
              <UploadCloud className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Upload Input Documents for Multi-Document Comparison</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Upload Finished Product Batch Manufacturing Records (BMRs), Certificates of Analysis (COAs), or Dossiers.
              </p>
              <p className="text-[11px] text-indigo-600 font-bold mt-1">
                Supports bulk upload of 1 to 100+ documents. Formats: PDF (.pdf) and Word (.docx, .doc) only. Spreadsheets (.xlsx, .csv) are rejected.
              </p>
            </div>

            {inputsError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs font-medium max-w-lg mx-auto">
                {inputsError}
              </div>
            )}

            <input
              ref={inputsFileInputRef}
              type="file"
              multiple
              accept=".pdf,.docx,.doc"
              onChange={handleInputUpload}
              className="hidden"
            />

            <button
              onClick={() => inputsFileInputRef.current?.click()}
              disabled={inputsUploading || !selectedSessionId}
              className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-all shadow-md inline-flex items-center gap-2"
            >
              {inputsUploading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  Parsing Batch Documents & In-Process Readings...
                </>
              ) : (
                <>
                  <UploadCloud className="w-4 h-4" />
                  Select & Upload Batch Documents
                </>
              )}
            </button>
          </div>

          {/* Attached Documents Table with Search & Scalability for 100+ files */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
            <div className="p-4 border-b border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-xs font-bold text-slate-900">
                  Attached Input Documents ({inputDocs.length})
                </h3>
                <p className="text-[11px] text-slate-500">Each document is evaluated independently against baseline requirements</p>
              </div>

              {/* Search & Filter for 100+ documents */}
              {inputDocs.length > 5 && (
                <div className="flex items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-2.5 top-2 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Filter attached files..."
                      value={inputDocsSearch}
                      onChange={(e) => {
                        setInputDocsSearch(e.target.value);
                        setInputDocsPage(1);
                      }}
                      className="pl-7 pr-3 py-1 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 w-44"
                    />
                  </div>
                </div>
              )}
            </div>

            {inputDocs.length === 0 ? (
              <div className="p-8 text-center text-slate-400 text-xs">
                No input documents attached to this session yet. Upload files above to begin comparison.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 px-4">Filename</th>
                      <th className="py-2.5 px-4">Format</th>
                      <th className="py-2.5 px-4">Pages</th>
                      <th className="py-2.5 px-4">Extraction Status</th>
                      <th className="py-2.5 px-4">Compliance Status</th>
                      <th className="py-2.5 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {paginatedInputDocs.map((doc: any) => (
                      <tr key={doc.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-2.5 px-4 font-mono font-semibold text-slate-900">
                          <div className="flex items-center gap-2">
                            <FileText className="w-4 h-4 text-indigo-500 shrink-0" />
                            <span>{doc.filename}</span>
                          </div>
                        </td>
                        <td className="py-2.5 px-4 font-bold uppercase text-[10px] text-slate-500">
                          {doc.file_type}
                        </td>
                        <td className="py-2.5 px-4 text-slate-600 font-medium">
                          {doc.total_pages} {doc.total_pages === 1 ? 'page' : 'pages'}
                        </td>
                        <td className="py-2.5 px-4">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            doc.processing_status === 'SUCCESS' ? 'bg-emerald-100 text-emerald-800' :
                            'bg-red-100 text-red-800'
                          }`}>
                            {doc.processing_status}
                          </span>
                        </td>
                        <td className="py-2.5 px-4">
                          {doc.document_metrics?.overall_status ? (
                            <span className="font-semibold text-slate-800 text-[11px]">
                              {doc.document_metrics.matched_requirements} Conforming, {doc.document_metrics.variations} Variations
                            </span>
                          ) : (
                            <span className="text-slate-400 text-[11px]">Ready for evaluation</span>
                          )}
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <button
                            onClick={() => handleDeleteInput(doc.id)}
                            className="p-1 text-slate-400 hover:text-red-600 rounded transition-colors"
                            title="Remove document"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination for 100+ documents in Tab 2 */}
            {totalInputDocPages > 1 && (
              <div className="p-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 bg-slate-50/50">
                <span>
                  Showing {(inputDocsPage - 1) * INPUT_DOCS_PAGE_SIZE + 1} to {Math.min(inputDocsPage * INPUT_DOCS_PAGE_SIZE, filteredInputDocs.length)} of {filteredInputDocs.length} documents
                </span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => setInputDocsPage((p) => Math.max(1, p - 1))}
                    disabled={inputDocsPage === 1}
                    className="px-2.5 py-1 rounded border border-slate-300 disabled:opacity-40 font-semibold"
                  >
                    Previous
                  </button>
                  <span className="px-2 font-bold text-slate-700">
                    {inputDocsPage} / {totalInputDocPages}
                  </span>
                  <button
                    onClick={() => setInputDocsPage((p) => Math.min(totalInputDocPages, p + 1))}
                    disabled={inputDocsPage === totalInputDocPages}
                    className="px-2.5 py-1 rounded border border-slate-300 disabled:opacity-40 font-semibold"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* TAB 3: VARIANT ANALYSIS RESULTS (CLEAN, PROPERLY ALIGNED UI) */}
      {/* ============================================================== */}
      {activeTab === 'results' && sessionData?.status === 'COMPLETED' && (
        <div className="space-y-6">
          {/* Top Compliance Summary Card */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-indigo-600" />
                  Variant Analysis Compliance Summary
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Evaluated {inputDocs.length} batch document(s) against reference specification requirements.
                </p>
              </div>

              {/* View Switcher: 3 Purpose-Built Modes */}
              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                <button
                  onClick={() => setResultsViewMode('by_document')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    resultsViewMode === 'by_document' ? 'bg-white text-indigo-600 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  By Input Document
                </button>
                <button
                  onClick={() => setResultsViewMode('matrix')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    resultsViewMode === 'matrix' ? 'bg-white text-indigo-600 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Consolidated Matrix (100+ Docs)
                </button>
                <button
                  onClick={() => setResultsViewMode('table')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                    resultsViewMode === 'table' ? 'bg-white text-indigo-600 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  All Findings Table
                </button>
              </div>
            </div>

            {/* Standard 21 CFR Part 11 Metric Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-7 gap-3 pt-2 border-t border-slate-100">
              <div className="bg-emerald-50/60 p-3 rounded-xl border border-emerald-200 text-center">
                <span className="text-[10px] font-black uppercase text-emerald-800 block">PASS</span>
                <span className="text-xl font-black text-emerald-700">{metrics.total_pass ?? metrics.total_matches ?? 0}</span>
                <span className="text-[9px] text-emerald-600 block mt-0.5 font-medium">In Spec Limits</span>
              </div>

              <div className="bg-rose-50/60 p-3 rounded-xl border border-rose-200 text-center">
                <span className="text-[10px] font-black uppercase text-rose-800 block">FAIL</span>
                <span className="text-xl font-black text-rose-700">{metrics.total_fail ?? metrics.total_variations ?? 0}</span>
                <span className="text-[9px] text-rose-600 block mt-0.5 font-medium">Out of Limit</span>
              </div>

              <div className="bg-amber-50/60 p-3 rounded-xl border border-amber-200 text-center">
                <span className="text-[10px] font-black uppercase text-amber-800 block">REVIEW</span>
                <span className="text-xl font-black text-amber-700">
                  {metrics.total_review ?? 0}
                </span>
                <span className="text-[9px] text-amber-600 block mt-0.5 font-medium">Review Advised</span>
              </div>

              <div className="bg-rose-50/60 p-3 rounded-xl border border-rose-200 text-center">
                <span className="text-[10px] font-black uppercase text-rose-800 block">MISSING</span>
                <span className="text-xl font-black text-rose-700">{metrics.total_missing ?? 0}</span>
                <span className="text-[9px] text-rose-600 block mt-0.5 font-medium">Not in Document</span>
              </div>

              <div className="bg-slate-100/70 p-3 rounded-xl border border-slate-200 text-center">
                <span className="text-[10px] font-black uppercase text-slate-800 block">INCONCLUSIVE</span>
                <span className="text-xl font-black text-slate-700">{metrics.total_inconclusive ?? 0}</span>
                <span className="text-[9px] text-slate-500 block mt-0.5 font-medium">Unresolved</span>
              </div>

              <div className="bg-blue-50/60 p-3 rounded-xl border border-blue-200 text-center">
                <span className="text-[10px] font-black uppercase text-blue-800 block">ADDITIONAL</span>
                <span className="text-xl font-black text-blue-700">{metrics.total_additional ?? 0}</span>
                <span className="text-[9px] text-blue-600 block mt-0.5 font-medium">Novel Parameters</span>
              </div>

              <div className="bg-purple-50/60 p-3 rounded-xl border border-purple-200 text-center">
                <span className="text-[10px] font-black uppercase text-purple-800 block">VARIATION RATE</span>
                <span className="text-xl font-black text-purple-700">{metrics.variation_rate ?? 0}%</span>
                <span className="text-[9px] text-purple-600 block mt-0.5 font-medium">Confirmed FAIL rate</span>
              </div>
            </div>
          </div>

          {/* ============================================================== */}
          {/* VIEW MODE 1: BY INPUT DOCUMENT (SOLVES "WHICH INPUT FILE")     */}
          {/* ============================================================== */}
          {resultsViewMode === 'by_document' && (
            <div className="space-y-6">
              {/* ============================================================== */}
              {/* AI BATCH COMPARATIVE INTELLIGENCE & QUALITY RANKING            */}
              {/* ============================================================== */}
              <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
                {/* Header Bar */}
                <div className="p-4 bg-gradient-to-r from-blue-50/70 via-indigo-50/30 to-white border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-xl bg-blue-100 border border-blue-200 text-blue-700 shrink-0">
                      <Sparkles className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-xs font-black tracking-wider uppercase text-slate-800 font-mono">
                          AI Batch Comparative Intelligence & Quality Ranking
                        </h3>
                        <span className="text-[9px] font-mono px-2 py-0.5 rounded-full border bg-emerald-50 text-emerald-700 border-emerald-200">
                          Local Engine: qwen2.5:1.5b
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Multi-batch parameter drift, quality tier ranking & root cause process insights
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleGenerateAIBatchComparison}
                      disabled={loadingAIComparison}
                      className={`px-3.5 py-1.5 text-xs font-bold rounded-xl flex items-center gap-1.5 shadow-2xs transition-all cursor-pointer ${
                        loadingAIComparison
                          ? 'bg-blue-300 text-white cursor-not-allowed border border-blue-300'
                          : 'bg-blue-600 hover:bg-blue-700 text-white border border-blue-600'
                      }`}
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${loadingAIComparison ? 'animate-spin' : ''}`} />
                      {loadingAIComparison
                        ? 'Analyzing Batches with AI...'
                        : aiComparison
                        ? 'Re-Evaluate Batches'
                        : 'Generate AI Batch Comparison'}
                    </button>

                    {aiComparison && (
                      <button
                        onClick={() => setAiComparisonExpanded(!aiComparisonExpanded)}
                        className="p-1.5 text-slate-400 hover:text-slate-700 rounded transition-colors cursor-pointer"
                        title={aiComparisonExpanded ? 'Collapse AI panel' : 'Expand AI panel'}
                      >
                        {aiComparisonExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                      </button>
                    )}
                  </div>
                </div>

                {/* Loading State */}
                {loadingAIComparison && (
                  <div className="p-8 flex flex-col items-center justify-center space-y-3 bg-slate-50/50">
                    <div className="relative">
                      <Cpu className="w-9 h-9 text-blue-600 animate-pulse" />
                      <div className="absolute inset-0 rounded-full border-2 border-blue-600 border-t-transparent animate-spin"></div>
                    </div>
                    <div className="text-center">
                      <p className="text-xs font-black text-slate-800 font-mono">
                        Evaluating batch variations and ranking conformance via Qwen 2.5 1.5B...
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Quantifying parameter deltas across batch files, isolating systemic vs acute drifts.
                      </p>
                    </div>
                  </div>
                )}

                {/* Error Banner */}
                {aiComparisonError && !loadingAIComparison && (
                  <div className="p-4 bg-rose-50 border-b border-rose-200 flex items-start gap-2.5">
                    <AlertOctagon className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <div className="flex-1">
                      <h4 className="text-xs font-bold text-rose-900">AI Comparison Unavailable</h4>
                      <p className="text-[11px] text-rose-700 mt-0.5">{aiComparisonError}</p>
                    </div>
                    <button
                      onClick={handleGenerateAIBatchComparison}
                      className="text-[11px] font-semibold text-rose-700 bg-white hover:bg-rose-100 px-2.5 py-1 rounded border border-rose-300 shadow-2xs cursor-pointer"
                    >
                      Retry
                    </button>
                  </div>
                )}

                {/* Pre-generation Callout */}
                {!aiComparison && !loadingAIComparison && !aiComparisonError && (
                  <div className="p-6 text-center bg-slate-50/40">
                    <p className="text-xs text-slate-600 max-w-xl mx-auto leading-relaxed">
                      Use the local AI engine to evaluate <strong>which batch is better</strong>, quantify exact parameter-by-parameter differences (Compression Force, Hardness, Weight Uniformity RSD, Disintegration), and generate root cause process insights.
                    </p>
                    <button
                      onClick={handleGenerateAIBatchComparison}
                      className="mt-3 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-2xs inline-flex items-center gap-2 cursor-pointer transition-all"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Generate AI Batch Comparison & Ranking
                    </button>
                  </div>
                )}

                {/* Expanded AI Intelligence Content */}
                {aiComparison && !loadingAIComparison && aiComparisonExpanded && (
                  <div className="p-5 space-y-5 bg-white text-xs">
                    {/* 1. Best Batch Hero Highlight */}
                    <div className="p-4 rounded-xl bg-gradient-to-br from-emerald-50/80 via-blue-50/30 to-white border border-emerald-200 shadow-2xs">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-emerald-200/60 pb-2 mb-2.5">
                        <div className="flex items-center gap-2">
                          <span className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-mono text-[10px] font-black tracking-wider uppercase flex items-center gap-1.5 shadow-2xs">
                            🏆 Top Ranked: {aiComparison.best_batch.batch_number}
                          </span>
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                            {aiComparison.best_batch.tier}
                          </span>
                        </div>
                        <span className="text-xs font-black text-emerald-800 font-mono">
                          Process Conformance: {aiComparison.best_batch.conformance_rate}
                        </span>
                      </div>
                      <p className="text-[12px] font-medium text-slate-800 leading-relaxed">
                        {aiComparison.best_batch.why_better}
                      </p>
                      {aiComparison.executive_summary && (
                        <div className="mt-3 pt-2.5 border-t border-emerald-100 text-[11px] text-slate-600 leading-relaxed">
                          <strong className="text-slate-800">Executive Comparative Assessment:</strong> {aiComparison.executive_summary}
                        </div>
                      )}
                    </div>

                    {/* 2. Batch Quality Rankings Grid */}
                    <div>
                      <h4 className="text-[11px] font-black uppercase tracking-wider text-slate-700 font-mono mb-2.5 flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5 text-blue-600" />
                        Batch Quality Tier & Conformance Breakdown ({aiComparison.batch_rankings?.length || 0} Lots)
                      </h4>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        {aiComparison.batch_rankings?.map((b: any, idx: number) => {
                          const isRank1 = b.rank === 1;
                          const isHighRisk = b.fail_count >= 4;
                          return (
                            <div
                              key={idx}
                              className={`p-3.5 rounded-xl border transition-all shadow-2xs flex flex-col justify-between ${
                                isRank1
                                  ? 'bg-emerald-50/40 border-emerald-300'
                                  : isHighRisk
                                  ? 'bg-rose-50/40 border-rose-300'
                                  : 'bg-amber-50/40 border-amber-300'
                              }`}
                            >
                              <div>
                                <div className="flex items-center justify-between mb-2">
                                  <span
                                    className={`px-2 py-0.5 rounded text-[10px] font-black font-mono uppercase ${
                                      isRank1
                                        ? 'bg-emerald-600 text-white'
                                        : isHighRisk
                                        ? 'bg-rose-600 text-white'
                                        : 'bg-amber-600 text-white'
                                    }`}
                                  >
                                    Rank #{b.rank}
                                  </span>
                                  <span className="text-xs font-black font-mono text-slate-900">
                                    {b.conformance_rate} Conformance
                                  </span>
                                </div>
                                <h5 className="font-mono font-bold text-xs text-slate-900 truncate" title={b.batch_name}>
                                  {b.batch_number}
                                </h5>
                                <span className="text-[10px] text-slate-500 font-mono block truncate mt-0.5">
                                  {b.batch_name}
                                </span>

                                <div className="mt-2.5 flex items-center gap-2 text-[11px]">
                                  <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold">
                                    {b.pass_count} Passing
                                  </span>
                                  <span
                                    className={`px-2 py-0.5 rounded font-bold ${
                                      b.fail_count > 0 ? 'bg-rose-100 text-rose-800' : 'bg-slate-100 text-slate-600'
                                    }`}
                                  >
                                    {b.fail_count} OOS Variations
                                  </span>
                                </div>

                                {b.failures && b.failures.length > 0 && (
                                  <div className="mt-2.5 space-y-1">
                                    <span className="text-[10px] font-bold text-slate-500 uppercase block font-mono">
                                      Flagged Deviations ({b.failures.length}):
                                    </span>
                                    {b.failures.slice(0, 3).map((f: any, fIdx: number) => {
                                      const isDoc = f.is_doc_note;
                                      return (
                                        <div
                                          key={fIdx}
                                          className={`text-[10px] flex items-center gap-1 font-mono ${
                                            isDoc ? 'text-amber-700' : 'text-rose-700 font-semibold'
                                          }`}
                                          title={f.display_note || f.delta}
                                        >
                                          {isDoc ? (
                                            <Info className="w-3 h-3 text-amber-500 shrink-0" />
                                          ) : (
                                            <XCircle className="w-3 h-3 text-rose-600 shrink-0" />
                                          )}
                                          <span className="truncate">
                                            {f.param}: {f.observed} {isDoc ? '(Doc Note: Meets limit)' : `(Spec: ${f.expected})`}
                                          </span>
                                        </div>
                                      );
                                    })}
                                    {b.failures.length > 3 && (
                                      <span className="text-[10px] text-slate-400 font-mono block">
                                        +{b.failures.length - 3} more variations
                                      </span>
                                    )}
                                  </div>
                                )}
                              </div>

                              <div className="mt-3 pt-2.5 border-t border-slate-200/70 text-[11px]">
                                <span className="text-[10px] font-bold uppercase text-slate-500 block font-mono">
                                  Advisory QA Disposition:
                                </span>
                                <span className="font-semibold text-slate-800 text-[11px]">
                                  {b.qa_verdict}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* 3. Parameter-by-Parameter Cross-Batch Difference Table */}
                    {aiComparison.parameter_comparison && (
                      <div>
                        <h4 className="text-[11px] font-black uppercase tracking-wider text-slate-700 font-mono mb-2 flex items-center gap-1.5">
                          <GitCompare className="w-3.5 h-3.5 text-blue-600" />
                          Parameter-by-Parameter Cross-Batch Variance Matrix
                        </h4>
                        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                          <table className="w-full text-left text-xs border-collapse">
                            <thead className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200">
                              <tr>
                                <th className="py-2.5 px-3">Parameter & In-Process Clause</th>
                                <th className="py-2.5 px-3">Authorized Spec</th>
                                {aiComparison.batch_rankings?.map((b: any, bIdx: number) => (
                                  <th key={bIdx} className="py-2.5 px-3 font-mono">
                                    {b.batch_number}
                                  </th>
                                ))}
                                <th className="py-2.5 px-3 min-w-[240px]">Process Drift / Plain-English Explanation</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-slate-700">
                              {aiComparison.parameter_comparison.map((p: any, pIdx: number) => {
                                return (
                                  <tr key={pIdx} className={p.has_variance ? 'bg-amber-50/20' : 'hover:bg-slate-50/50'}>
                                    <td className="py-2 px-3 font-semibold text-slate-900">{p.parameter}</td>
                                    <td className="py-2 px-3 font-mono text-[11px] text-slate-600">{p.expected || 'Specified'}</td>
                                    {aiComparison.batch_rankings?.map((b: any, bIdx: number) => {
                                      const reading = p.readings?.[b.batch_number];
                                      const isPass = reading?.status === 'PASS';
                                      const isDoc = reading?.is_doc_note;
                                      return (
                                        <td key={bIdx} className="py-2 px-3 whitespace-nowrap">
                                          <span
                                            className={`font-mono text-[11px] font-bold px-2 py-0.5 rounded ${
                                              isPass
                                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                                : isDoc
                                                ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                                : 'bg-rose-50 text-rose-800 border border-rose-200'
                                            }`}
                                            title={isDoc ? 'Meets numeric specification limit' : ''}
                                          >
                                            {reading?.observed || 'N/A'}
                                            {isDoc && ' *'}
                                          </span>
                                        </td>
                                      );
                                    })}
                                    <td className="py-2 px-3 text-[11px] text-slate-600">
                                      {p.plain_explanation ? (
                                        <span className={p.has_variance ? 'text-slate-800 font-medium' : 'text-slate-500'}>
                                          {p.plain_explanation}
                                        </span>
                                      ) : p.has_variance ? (
                                        <span className="text-amber-800 font-medium flex items-center gap-1">
                                          <AlertTriangle className="w-3 h-3 text-amber-600 shrink-0" />
                                          Cross-batch variance detected
                                        </span>
                                      ) : (
                                        <span className="text-slate-400 font-mono text-[10px]">Consistent across lots</span>
                                      )}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}

                    {/* 4. Cross-Batch Differences Analysis Cards */}
                    {aiComparison.cross_batch_differences && aiComparison.cross_batch_differences.length > 0 && (
                      <div className="space-y-2">
                        <h4 className="text-[11px] font-black uppercase tracking-wider text-slate-700 font-mono flex items-center gap-1.5">
                          <CheckCircle className="w-3.5 h-3.5 text-blue-600" />
                          Key Technical Divergences Across Lots
                        </h4>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                          {aiComparison.cross_batch_differences.map((diff: any, dIdx: number) => (
                            <div key={dIdx} className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                              <span className="text-[10px] font-black font-mono uppercase text-blue-700 block">
                                {diff.parameter}
                              </span>
                              <p className="text-[11px] text-slate-700 mt-1 leading-relaxed">
                                {diff.comparison}
                              </p>
                              {diff.impact && (
                                <div className="mt-2 text-[10px] text-rose-700 font-medium">
                                  <strong>Impact:</strong> {diff.impact}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* 5. Root Cause Engineering & Advisory QA Actions */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-2">
                      {/* Root Cause Insights */}
                      <div className="p-3.5 rounded-xl bg-slate-50/80 border border-slate-200">
                        <h4 className="text-[11px] font-bold text-slate-800 uppercase tracking-wider font-mono flex items-center gap-1.5 mb-2">
                          <Info className="w-3.5 h-3.5 text-blue-600" />
                          Process Engineering & Formulation Insights
                        </h4>
                        <p className="text-[11px] text-slate-700 leading-relaxed font-sans">
                          {aiComparison.root_cause_engineering_insights}
                        </p>
                      </div>

                      {/* Advisory QA Recommendations */}
                      <div className="p-3.5 rounded-xl bg-blue-50/40 border border-blue-200/70">
                        <h4 className="text-[11px] font-bold text-slate-800 uppercase tracking-wider font-mono flex items-center gap-1.5 mb-2">
                          <CheckSquare className="w-3.5 h-3.5 text-emerald-600" />
                          Recommended QA Investigative & Corrective Actions
                        </h4>
                        <ul className="space-y-1.5 list-disc list-inside text-[11px] text-slate-700">
                          {aiComparison.recommended_qa_actions?.map((act: string, aIdx: number) => (
                            <li key={aIdx} className="leading-relaxed">{act}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Document Selector Strip (Quickly jump to any file) */}
              <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <span className="text-[10px] font-black uppercase text-indigo-700 block tracking-wider">Select Input Document to Inspect</span>
                    <p className="text-xs text-slate-500 mt-0.5">Filter by specific batch record or view all documents grouped</p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleExpandAll}
                      className="px-2.5 py-1 text-[11px] font-bold text-indigo-600 hover:text-indigo-800 bg-indigo-50 hover:bg-indigo-100 rounded-lg transition-all"
                    >
                      Expand All
                    </button>
                    <button
                      onClick={handleCollapseAll}
                      className="px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-lg transition-all"
                    >
                      Collapse All
                    </button>

                    {/* Search for 100+ documents */}
                    {findingsGroupedByDocument.length > 3 && (
                      <div className="relative ml-2">
                        <Search className="w-3.5 h-3.5 absolute left-2.5 top-2 text-slate-400" />
                        <input
                          type="text"
                          placeholder="Search batch filename..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          className="pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 w-52"
                        />
                      </div>
                    )}
                  </div>
                </div>

                {/* Document Selector Pills */}
                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                  <button
                    onClick={() => setSelectedDocFilter('ALL')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                      selectedDocFilter === 'ALL'
                        ? 'bg-indigo-600 text-white shadow-2xs'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                    }`}
                  >
                    <span>All Attached Documents</span>
                    <span className="px-1.5 py-0.2 rounded-full bg-white/20 text-[10px]">
                      {findingsGroupedByDocument.length}
                    </span>
                  </button>

                  {findingsGroupedByDocument.map((group) => {
                    const isSelected = selectedDocFilter === group.docName;
                    const hasFail = group.failCount > 0;
                    return (
                      <button
                        key={group.docName}
                        onClick={() => {
                          const next = isSelected ? 'ALL' : group.docName;
                          setSelectedDocFilter(next);
                          if (!isSelected) {
                            setExpandedDocs((prev) => ({ ...prev, [group.docName]: true }));
                          }
                        }}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 border ${
                          isSelected
                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs'
                            : hasFail
                            ? 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100/70'
                            : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100/70'
                        }`}
                      >
                        <FileText className="w-3.5 h-3.5 shrink-0" />
                        <span className="font-mono truncate max-w-[180px]">{group.docName}</span>
                        {hasFail ? (
                          <span className={`px-1.5 py-0.2 rounded text-[10px] font-black ${isSelected ? 'bg-rose-200 text-rose-900' : 'bg-rose-100 text-rose-800'}`}>
                            {group.failCount} FAIL
                          </span>
                        ) : (
                          <span className={`px-1.5 py-0.2 rounded text-[10px] font-black ${isSelected ? 'bg-emerald-200 text-emerald-900' : 'bg-emerald-100 text-emerald-800'}`}>
                            PASS
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Render Document Cards (Initially Collapsed, Click to Expand) */}
              {findingsGroupedByDocument
                .filter((group) => selectedDocFilter === 'ALL' || selectedDocFilter === group.docName)
                .map((group) => {
                  const isExpanded = expandedDocs[group.docName] || false;
                  const hasFail = group.failCount > 0;

                  return (
                    <div key={group.docName} className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden transition-all">
                      {/* PROMINENT DOCUMENT HEADER (Clickable to Expand / Collapse) */}
                      <div
                        onClick={() => toggleDocExpand(group.docName)}
                        className={`p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 cursor-pointer select-none transition-colors ${
                          isExpanded ? 'border-b bg-slate-50/70' : 'hover:bg-slate-50/70'
                        } ${
                          hasFail ? 'bg-rose-50/30 border-rose-200' : 'bg-emerald-50/30 border-emerald-200'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div className={`p-2.5 rounded-xl shrink-0 ${
                            hasFail ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'
                          }`}>
                            <FileText className="w-5 h-5" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-[10px] font-black uppercase text-slate-500 tracking-wider">Evaluation Result for Batch File</span>
                              <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase ${
                                hasFail ? 'bg-rose-100 text-rose-900 border border-rose-300' : 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                              }`}>
                                {hasFail ? `FAIL (${group.failCount} Variations / OOS)` : 'PASS (All Within Specification)'}
                              </span>
                            </div>
                            <h3 className="text-sm font-black text-slate-900 font-mono mt-0.5">
                              {group.docName}
                            </h3>
                          </div>
                        </div>

                        {/* Summary Badges & Toggle */}
                        <div className="flex items-center gap-2">
                          <span className="px-3 py-1.5 rounded-xl bg-emerald-100 text-emerald-800 font-bold text-xs">
                            {group.passCount} Conforming
                          </span>
                          {group.failCount > 0 && (
                            <span className="px-3 py-1.5 rounded-xl bg-rose-100 text-rose-800 font-bold text-xs">
                              {group.failCount} Out of Spec
                            </span>
                          )}
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleDocExpand(group.docName);
                            }}
                            className={`p-2 rounded-xl border transition-all shadow-2xs flex items-center justify-center ${
                              isExpanded
                                ? 'bg-indigo-600 text-white border-indigo-600'
                                : 'bg-white hover:bg-slate-100 text-slate-500 border-slate-200'
                            }`}
                            title={isExpanded ? 'Click to collapse parameters' : 'Click to expand parameters table'}
                          >
                            {isExpanded ? (
                              <ChevronDown className="w-4 h-4 text-white" />
                            ) : (
                              <ChevronRight className="w-4 h-4 text-slate-600" />
                            )}
                          </button>
                        </div>
                      </div>

                      {/* PARAMETERS TABLE FOR THIS SPECIFIC DOCUMENT (Only shown after clicking expand!) */}
                      {isExpanded && (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs border-collapse">
                            <thead className="bg-slate-50/80 text-slate-700 font-bold border-b border-slate-200">
                              <tr>
                                <th className="py-2.5 px-3 w-[200px]">Clause & Parameter</th>
                                <th className="py-2.5 px-3 w-[160px]">Authorized Spec Limit</th>
                                <th className="py-2.5 px-3 w-[140px]">Observed Reading</th>
                                <th className="py-2.5 px-3 w-[100px]">Status</th>
                                <th className="py-2.5 px-3 min-w-[260px]">Delta / How Much Differed</th>
                                <th className="py-2.5 px-3 w-[110px] text-right">Governance</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 text-slate-700">
                              {group.findings.map((f) => {
                                const evalStatus = f.status || (f.finding_category === 'Match' ? 'PASS' : f.finding_category === 'Variation' ? 'FAIL' : 'REVIEW');
                                const deltaTag = extractDeltaInfo(f.difference_explanation, evalStatus);

                                return (
                                  <tr key={f.id} className="hover:bg-slate-50/70 transition-colors">
                                    {/* Clause & Parameter */}
                                    <td className="py-2.5 px-3 align-middle">
                                      <div className="flex items-center gap-1.5 mb-0.5">
                                        <span className="font-mono text-slate-600 text-[10px] font-bold px-1.5 py-0.2 rounded bg-slate-100 border border-slate-200">
                                          {f.req_code}
                                        </span>
                                      </div>
                                      <span className="text-slate-900 font-semibold text-xs leading-snug">
                                        {f.clause_ref?.replace(/^Item\s+\d+:\s*/, '') || f.clause_ref}
                                      </span>
                                    </td>

                                    {/* Authorized Spec Limit */}
                                    <td className="py-2.5 px-3 align-middle">
                                      <span className="font-mono font-medium text-slate-800 text-xs">
                                        {f.expected_value || f.spec_text}
                                      </span>
                                    </td>

                                    {/* Observed Reading */}
                                    <td className="py-2.5 px-3 align-middle">
                                      {f.observed_value && f.observed_value !== 'Missing / Not reported' ? (
                                        evalStatus === 'FAIL' ? (
                                          <span className="font-mono font-bold text-xs px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 inline-block">
                                            {f.observed_value}
                                          </span>
                                        ) : (
                                          <span className="font-mono font-semibold text-xs text-slate-900">
                                            {f.observed_value}
                                          </span>
                                        )
                                      ) : (
                                        <span className="text-slate-400 italic text-xs">Missing</span>
                                      )}
                                    </td>

                                    {/* Status Badge */}
                                    <td className="py-2.5 px-3 align-middle">
                                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold border ${
                                        evalStatus === 'PASS' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                                        evalStatus === 'FAIL' ? 'bg-rose-50 text-rose-700 border-rose-200' :
                                        evalStatus === 'REVIEW' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                                        'bg-slate-50 text-slate-700 border-slate-200'
                                      }`}>
                                        {evalStatus === 'PASS' && <Check className="w-3 h-3 text-emerald-600" />}
                                        {evalStatus === 'FAIL' && <AlertOctagon className="w-3 h-3 text-rose-600" />}
                                        {evalStatus === 'REVIEW' && <AlertTriangle className="w-3 h-3 text-amber-600" />}
                                        {evalStatus === 'MISSING' && <X className="w-3 h-3 text-rose-500" />}
                                        {evalStatus === 'INCONCLUSIVE' && <HelpCircle className="w-3 h-3 text-slate-500" />}
                                        {evalStatus}
                                      </span>
                                    </td>

                                    {/* Delta / How Much Differed */}
                                    <td className="py-2.5 px-3 align-middle">
                                      {evalStatus === 'PASS' ? (
                                        <span className="text-xs text-emerald-700 font-medium inline-flex items-center gap-1.5">
                                          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> In Limits
                                        </span>
                                      ) : evalStatus === 'FAIL' ? (
                                        <div className="space-y-1">
                                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-bold bg-rose-100 text-rose-800 border border-rose-200">
                                            <AlertTriangle className="w-3 h-3 text-rose-600 shrink-0" />
                                            {deltaTag || 'Out of Specification'}
                                          </span>
                                          <p className="text-[11px] text-rose-900 leading-snug font-medium">
                                            {f.difference_explanation}
                                          </p>
                                        </div>
                                      ) : (
                                        <div className="space-y-0.5">
                                          <span className="text-xs text-amber-700 font-medium inline-flex items-center gap-1">
                                            <AlertTriangle className="w-3 h-3 text-amber-600 shrink-0" /> Review Advised
                                          </span>
                                          {f.difference_explanation && (
                                            <p className="text-[11px] text-slate-600 leading-snug">{f.difference_explanation}</p>
                                          )}
                                        </div>
                                      )}
                                    </td>

                                    {/* Actions */}
                                    <td className="py-2.5 px-3 text-right align-middle">
                                      <div className="flex items-center justify-end gap-1.5">
                                        <button
                                          onClick={() => {
                                            setSelectedFindingForReview(f);
                                            setReviewDecision(f.review_status === 'Pending Review' ? 'Confirmed' : (f.review_status as any));
                                            setReviewComments(f.review_comments || '');
                                          }}
                                          className="px-2.5 py-1 rounded border border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-900 text-[11px] font-medium transition-colors"
                                        >
                                          {f.review_status}
                                        </button>

                                        {evalStatus === 'FAIL' && (
                                          <button
                                            onClick={() => setSelectedFindingForQMS(f)}
                                            className="p-1 rounded text-rose-600 hover:bg-rose-50 border border-rose-200 transition-colors"
                                            title="Link to QMS Quality Event"
                                          >
                                            <LinkIcon className="w-3.5 h-3.5" />
                                          </button>
                                        )}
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
                  );
                })}
            </div>
          )}

          {/* ============================================================== */}
          {/* VIEW MODE 2: CONSOLIDATED CROSS-DOCUMENT MATRIX (100+ DOCS)     */}
          {/* ============================================================== */}
          {resultsViewMode === 'matrix' && matrixData && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs p-5 space-y-4">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Consolidated Multi-Document Comparison Matrix
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Each row represents a unique specification requirement. Columns represent each input batch record. Parameter names are never repeated.
                  </p>
                </div>

                {/* Search & Filter for 100+ documents in matrix */}
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-2.5 top-2 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Search 100+ documents..."
                      value={matrixSearch}
                      onChange={(e) => {
                        setMatrixSearch(e.target.value);
                        setMatrixDocPage(1);
                      }}
                      className="pl-7 pr-3 py-1 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 w-48"
                    />
                  </div>

                  <button
                    onClick={() => {
                      setMatrixOnlyVariations(!matrixOnlyVariations);
                      setMatrixDocPage(1);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-all ${
                      matrixOnlyVariations
                        ? 'bg-rose-50 text-rose-800 border-rose-300 shadow-2xs'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {matrixOnlyVariations ? '✓ Showing Variations Only' : 'Filter: Variations Only'}
                  </button>
                </div>
              </div>

              {/* Matrix Table with Sticky Column */}
              <div className="overflow-x-auto border border-slate-200 rounded-xl relative">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200 sticky top-0 z-10">
                    <tr>
                      {/* Sticky Header: Requirement & Target */}
                      <th className="py-3 px-4 border-r border-slate-200 min-w-[260px] sticky left-0 bg-slate-50 z-20 shadow-xs">
                        <div className="flex items-center justify-between">
                          <span>Authorized Requirement & Limit</span>
                          <span className="text-[10px] text-indigo-600 font-mono uppercase">Baseline</span>
                        </div>
                      </th>

                      {/* Document Columns */}
                      {paginatedMatrixDocuments.map((d: any) => (
                        <th key={d.id} className="py-3 px-4 border-r border-slate-200 min-w-[240px]">
                          <div className="flex items-center gap-2">
                            <FileText className="w-4 h-4 text-indigo-600 shrink-0" />
                            <div className="min-w-0">
                              <span className="font-mono text-xs text-slate-900 font-bold block truncate" title={d.filename}>
                                {d.filename}
                              </span>
                              <span className="text-[10px] text-slate-400 font-normal">
                                Batch Record
                              </span>
                            </div>
                          </div>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {matrixData.requirements?.map((req: any) => (
                      <tr key={req.id} className="hover:bg-slate-50/50 transition-colors">
                        {/* 1. Sticky Requirement Column */}
                        <td className="py-3.5 px-4 border-r border-slate-200 align-top bg-slate-50/90 sticky left-0 z-10 shadow-xs">
                          <div className="space-y-1.5">
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-extrabold text-indigo-700 text-xs px-2 py-0.5 rounded bg-indigo-50 border border-indigo-200">
                                {req.req_code}
                              </span>
                              <span className="font-bold text-slate-900 text-xs">
                                {req.parameter}
                              </span>
                            </div>

                            <div className="p-2 rounded-lg bg-indigo-50/80 border border-indigo-200 font-mono font-black text-indigo-950 text-xs flex items-center justify-between">
                              <span>{req.expected_value || req.spec_text}</span>
                              {req.unit && <span className="text-indigo-600 font-bold ml-1">{req.unit}</span>}
                            </div>
                          </div>
                        </td>

                        {/* 2. Document Data Cells */}
                        {paginatedMatrixDocuments.map((d: any) => {
                          const cell = matrixData.matrix?.[req.req_code]?.[d.id];
                          const cellStatus = cell?.status || (cell?.category === 'Match' ? 'PASS' : cell?.category === 'Variation' ? 'FAIL' : cell ? 'REVIEW' : 'MISSING');
                          const deltaText = extractDeltaInfo(cell?.difference_explanation, cellStatus);

                          return (
                            <td key={d.id} className="py-3 px-4 border-r border-slate-200 align-top">
                              {cell ? (
                                <div className="space-y-1.5 text-left">
                                  {/* Status Badge */}
                                  <div className="flex items-center justify-start">
                                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${getStatusBadge(cellStatus)}`}>
                                      {cellStatus === 'PASS' && <Check className="w-3 h-3 text-emerald-600" />}
                                      {cellStatus === 'FAIL' && <AlertOctagon className="w-3 h-3 text-rose-600" />}
                                      {cellStatus === 'REVIEW' && <AlertTriangle className="w-3 h-3 text-amber-600" />}
                                      {cellStatus === 'MISSING' && <X className="w-3 h-3 text-rose-500" />}
                                      {cellStatus}
                                    </span>
                                  </div>

                                  {/* Observed Reading Box */}
                                  <div className={`p-1.5 rounded-lg border font-mono text-xs font-bold ${
                                    cellStatus === 'FAIL'
                                      ? 'bg-rose-50 text-rose-950 border-rose-300'
                                      : 'bg-slate-50 text-slate-900 border-slate-200'
                                  }`}>
                                    <span className="text-[9px] uppercase tracking-wider font-bold text-slate-400 block">Observed:</span>
                                    <span>{cell.observed_value || 'Missing'}</span>
                                  </div>

                                  {/* Delta / Difference Box */}
                                  {cellStatus === 'FAIL' && (
                                    <div className="p-1.5 rounded-lg bg-rose-100 text-rose-950 border border-rose-300 text-[10px]">
                                      <span className="font-black text-rose-900 block">{deltaText || 'Breached'}</span>
                                      <p className="text-[10px] text-rose-800 leading-snug line-clamp-2 mt-0.5">
                                        {cell.difference_explanation}
                                      </p>
                                    </div>
                                  )}

                                  {cellStatus === 'PASS' && (
                                    <span className="text-[10px] font-semibold text-emerald-700 block">
                                      ✓ In Specification Limits
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <span className="text-[10px] text-slate-300 font-mono text-center block">-</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination for 100+ documents in Matrix */}
              {totalMatrixDocPages > 1 && (
                <div className="flex items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-100">
                  <span>
                    Showing document columns {(matrixDocPage - 1) * MATRIX_DOCS_PER_PAGE + 1} to {Math.min(matrixDocPage * MATRIX_DOCS_PER_PAGE, matrixFilteredDocuments.length)} of {matrixFilteredDocuments.length}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => setMatrixDocPage((p) => Math.max(1, p - 1))}
                      disabled={matrixDocPage === 1}
                      className="px-2.5 py-1 rounded border border-slate-300 disabled:opacity-40 font-semibold"
                    >
                      ← Previous {MATRIX_DOCS_PER_PAGE}
                    </button>
                    <span className="px-2 font-bold text-slate-700">
                      Page {matrixDocPage} of {totalMatrixDocPages}
                    </span>
                    <button
                      onClick={() => setMatrixDocPage((p) => Math.min(totalMatrixDocPages, p + 1))}
                      disabled={matrixDocPage === totalMatrixDocPages}
                      className="px-2.5 py-1 rounded border border-slate-300 disabled:opacity-40 font-semibold"
                    >
                      Next {MATRIX_DOCS_PER_PAGE} →
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ============================================================== */}
          {/* VIEW MODE 3: ALL FINDINGS FLAT TABLE (WELL-ALIGNED)            */}
          {/* ============================================================== */}
          {resultsViewMode === 'table' && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs space-y-4 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 text-xs">
                <div className="flex items-center gap-3">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Search parameters, evidence..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 min-w-[200px]"
                    />
                  </div>

                  <CustomDropdown
                    value={statusFilter}
                    onChange={(val) => setStatusFilter(val)}
                    options={[
                      { value: 'ALL', label: 'All Statuses' },
                      { value: 'PASS', label: 'PASS', badge: 'PASS' },
                      { value: 'FAIL', label: 'FAIL', badge: 'FAIL' },
                      { value: 'REVIEW', label: 'REVIEW', badge: 'REVIEW' },
                      { value: 'MISSING', label: 'MISSING', badge: 'MISSING' },
                    ]}
                    size="sm"
                    className="min-w-[130px]"
                  />
                </div>

                <span className="text-slate-500 font-semibold text-xs">
                  Showing {findings.length} total evaluations
                </span>
              </div>

              {/* Table with Input Document Name as the FIRST column! */}
              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200">
                    <tr>
                      <th className="py-3 px-3 w-[220px]">Input Batch Record</th>
                      <th className="py-3 px-3 w-[150px]">Parameter</th>
                      <th className="py-3 px-3 w-[160px]">Authorized Spec Limit</th>
                      <th className="py-3 px-3 w-[130px]">Observed Reading</th>
                      <th className="py-3 px-3 w-[100px]">Status</th>
                      <th className="py-3 px-3 min-w-[240px]">How Much Differed (Delta / Variance)</th>
                      <th className="py-3 px-3 w-[110px] text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {findings.map((f) => {
                      const evalStatus = f.status || (f.finding_category === 'Match' ? 'PASS' : f.finding_category === 'Variation' ? 'FAIL' : 'REVIEW');
                      const deltaTag = extractDeltaInfo(f.difference_explanation, evalStatus);
                      return (
                        <tr key={f.id} className="hover:bg-slate-50/70 transition-colors">
                          {/* Column 1: Source Document Name (Crystal clear!) */}
                          <td className="py-3 px-3 align-top">
                            <span className="font-mono text-xs font-bold text-slate-900 block truncate" title={f.input_doc_name}>
                              {f.input_doc_name}
                            </span>
                            <span className="text-[10px] text-slate-400 font-mono block mt-0.5">{f.input_location}</span>
                          </td>

                          {/* Parameter */}
                          <td className="py-3 px-3 font-semibold text-slate-900 align-top">
                            <span className="font-mono text-indigo-700 block text-[10px] font-bold px-1.5 py-0.5 rounded bg-indigo-50 border border-indigo-200 w-fit mb-1">{f.req_code}</span>
                            <span className="text-slate-900 font-bold block">{f.clause_ref?.replace(/^Item\s+\d+:\s*/, '')}</span>
                          </td>

                          {/* Spec Limit */}
                          <td className="py-3 px-3 align-top">
                            <div className="p-2 rounded-lg bg-indigo-50/90 border border-indigo-200 font-mono font-bold text-indigo-950 text-xs">
                              {f.expected_value || f.spec_text}
                            </div>
                          </td>

                          {/* Observed Reading */}
                          <td className="py-3 px-3 align-top">
                            <div className={`p-2 rounded-lg font-mono font-bold text-xs border ${
                              evalStatus === 'FAIL' ? 'bg-rose-50 text-rose-950 border-rose-300' :
                              evalStatus === 'PASS' ? 'bg-emerald-50 text-emerald-950 border-emerald-300' :
                              'bg-slate-50 text-slate-900 border-slate-200'
                            }`}>
                              {f.observed_value || 'Missing'}
                            </div>
                          </td>

                          {/* Status */}
                          <td className="py-3 px-3 align-top">
                            <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] border shadow-2xs ${getStatusBadge(evalStatus)}`}>
                              {evalStatus === 'PASS' && <Check className="w-3 h-3 text-emerald-600" />}
                              {evalStatus === 'FAIL' && <AlertOctagon className="w-3 h-3 text-rose-600" />}
                              {evalStatus === 'REVIEW' && <AlertTriangle className="w-3 h-3 text-amber-600" />}
                              {evalStatus === 'MISSING' && <X className="w-3 h-3 text-rose-500" />}
                              {evalStatus}
                            </span>
                          </td>

                          {/* Delta */}
                          <td className="py-3 px-3 align-top">
                            <div className="space-y-1">
                              {evalStatus === 'FAIL' && (
                                <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-black bg-rose-100 text-rose-900 border border-rose-300">
                                  <AlertTriangle className="w-3 h-3 text-rose-600 shrink-0" />
                                  <span>{deltaTag || 'Limit Breached'}</span>
                                </div>
                              )}
                              {evalStatus === 'PASS' && (
                                <div className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-900 border border-emerald-300">
                                  <Check className="w-3 h-3 text-emerald-600 shrink-0" />
                                  <span>In Specification Limits</span>
                                </div>
                              )}
                              <p className="text-[11px] text-slate-700 leading-snug">
                                {f.difference_explanation}
                              </p>
                            </div>
                          </td>

                          {/* Actions */}
                          <td className="py-3 px-3 text-right align-top">
                            <button
                              onClick={() => {
                                setSelectedFindingForReview(f);
                                setReviewDecision(f.review_status === 'Pending Review' ? 'Confirmed' : (f.review_status as any));
                                setReviewComments(f.review_comments || '');
                              }}
                              className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold"
                            >
                              {f.review_status}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL 1: CREATE NEW ANALYSIS SESSION (EXPLAINS PURPOSE CLEARLY) */}
      {/* ============================================================== */}
      {showNewSessionModal && (
        <ModalOverlay label="Create Quality Analysis Session" onClose={() => { setShowNewSessionModal(false); setNewSessionError(null); }}>
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-indigo-50 text-indigo-600">
                  <GitCompare className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Create Quality Analysis Session</h3>
                  <p className="text-[11px] text-slate-500">Audit workspace for comparing specification against batch documents</p>
                </div>
              </div>
              <button
                onClick={() => {
                  setShowNewSessionModal(false);
                  setNewSessionError(null);
                }}
                className="p-1 rounded text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Educational Banner Explaining Purpose */}
            <div className="p-3 bg-indigo-50/70 rounded-xl border border-indigo-100 text-xs text-indigo-900 space-y-1">
              <span className="font-bold block flex items-center gap-1.5 text-indigo-800">
                <Info className="w-3.5 h-3.5 text-indigo-600" />
                What is an Analysis Session?
              </span>
              <p className="text-[11px] text-indigo-700 leading-snug">
                An <strong>Analysis Session</strong> is a controlled audit campaign. It pairs an authoritative Quality Specification (such as In-Process or Release Specification) with 1 to 100+ Batch Manufacturing Records (BMRs) or COAs to evaluate acceptance limits and 21 CFR Part 11 variations.
              </p>
            </div>

            {newSessionError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs font-medium flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{newSessionError}</span>
              </div>
            )}

            <div className="space-y-3.5 text-xs">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-slate-700 font-semibold">Session Title *</label>
                  <button
                    type="button"
                    onClick={handleSuggestSessionTitle}
                    className="text-[10px] font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-1"
                  >
                    <Sparkles className="w-3 h-3" />
                    Auto-Suggest Title
                  </button>
                </div>
                <input
                  type="text"
                  placeholder="e.g. Paracetamol Tablets Batch Release Verification"
                  value={newSessionTitle}
                  onChange={(e) => {
                    setNewSessionTitle(e.target.value);
                    if (newSessionError) setNewSessionError(null);
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Baseline Reference Specification (Optional)</label>
                <CustomDropdown
                  value={newSessionSpecId}
                  onChange={(val) => setNewSessionSpecId(val)}
                  options={[
                    { value: '', label: 'None (Pick later from Specification Library)' },
                    ...specLibrary
                      .filter((s) => s.extraction_status === 'SUCCESS' && s.approval_status === 'APPROVED')
                      .map((s) => ({
                        value: s.id,
                        label: s.document_name || s.filename,
                        badge: `v${s.version}`,
                        sublabel: `${s.total_requirements} Indexed Requirements`
                      }))
                  ]}
                  placeholder="Select baseline specification..."
                  className="w-full"
                  searchable={true}
                />
                <p className="text-[10px] text-slate-400 mt-1">
                  You can also select or upload specifications anytime from Specification Library.
                </p>
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Audit Notes / Scope (Optional)</label>
                <textarea
                  rows={2}
                  placeholder="e.g. Commercial batch validation campaign for batches 001-003..."
                  value={newSessionNotes}
                  onChange={(e) => setNewSessionNotes(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                onClick={() => {
                  setShowNewSessionModal(false);
                  setNewSessionError(null);
                }}
                disabled={creatingSession}
                className="px-3.5 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-semibold text-xs"
              >
                Cancel
              </button>
              <button
                onClick={handleCreateSession}
                disabled={creatingSession || !newSessionTitle.trim()}
                className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-xs font-bold transition-all shadow-md flex items-center gap-1.5"
              >
                {creatingSession ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    Creating Workspace...
                  </>
                ) : (
                  <>
                    <Plus className="w-3.5 h-3.5" />
                    Create Session & Begin Audit
                  </>
                )}
              </button>
            </div>
          </div>
        </ModalOverlay>
      )}

      {/* ============================================================== */}
      {/* MODAL 2: UPLOAD SPECIFICATION (FRICTIONLESS & CLEAN)           */}
      {/* ============================================================== */}
      {showUploadSpecModal && (
        <ModalOverlay label="Upload Authoritative Specification" onClose={() => setShowUploadSpecModal(false)}>
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-indigo-50 text-indigo-600">
                  <UploadCloud className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Upload Authoritative Specification</h3>
                  <p className="text-[11px] text-slate-500">AI automatically indexes numbered clauses, limits, units, & methods</p>
                </div>
              </div>
              <button
                onClick={() => setShowUploadSpecModal(false)}
                className="p-1 rounded text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {specUploadError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs font-medium">
                {specUploadError}
              </div>
            )}

            {specUploadSuccess && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs font-bold flex items-center gap-2">
                <Check className="w-4 h-4 text-emerald-600" />
                {specUploadSuccess}
              </div>
            )}

            <div className="space-y-3.5 text-xs">
              {/* Document File Selector */}
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Select Specification Document *</label>
                <input
                  ref={specFileInputRef}
                  type="file"
                  multiple
                  accept=".pdf,.docx,.doc"
                  onChange={handleSpecFileSelection}
                  className="w-full text-xs text-slate-500 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100"
                />
                <p className="text-[10px] text-slate-400 mt-1">
                  Permitted formats: PDF (.pdf) and Word (.docx, .doc) only. Spreadsheets (.xlsx, .csv) are strictly rejected.
                </p>
              </div>

              {specFilesToUpload.length > 0 && (
                <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-200">
                  <span className="text-[10px] font-bold text-slate-600 uppercase block mb-1">
                    Selected File ({specFilesToUpload.length})
                  </span>
                  <ul className="space-y-1 font-mono text-[11px] text-slate-700">
                    {specFilesToUpload.map((f, idx) => (
                      <li key={idx} className="truncate font-bold">
                        • {f.name} ({(f.size / 1024).toFixed(1)} KB)
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Title auto-filled from filename */}
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Specification Document Title</label>
                <input
                  type="text"
                  placeholder="Defaults to filename if left empty"
                  value={uploadDocName}
                  onChange={(e) => setUploadDocName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Specification Category</label>
                <CustomDropdown
                  value={uploadCategory}
                  onChange={(val) => setUploadCategory(val)}
                  options={[
                    { value: 'Finished Product Specification', label: 'Finished Product Specification' },
                    { value: 'In-Process Specification', label: 'In-Process Control Specification' },
                    { value: 'API Release Specification', label: 'API Release Specification' },
                    { value: 'Raw Material Specification', label: 'Raw Material Specification' },
                    { value: 'USP / Ph. Eur. Monograph', label: 'USP / Ph. Eur. Monograph' },
                  ]}
                  className="w-full"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Product or Material Name (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Paracetamol Tablets 500mg, Atorvastatin API"
                  value={uploadProductName}
                  onChange={(e) => setUploadProductName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                onClick={() => setShowUploadSpecModal(false)}
                className="px-3.5 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-semibold text-xs"
              >
                Cancel
              </button>
              <button
                onClick={handleExecuteSpecUpload}
                disabled={specUploading || specFilesToUpload.length === 0}
                className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-xs font-bold transition-all shadow-md flex items-center gap-1.5"
              >
                {specUploading ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    Extracting Traceable Limits...
                  </>
                ) : (
                  <>
                    <UploadCloud className="w-3.5 h-3.5" />
                    Upload & Extract Requirements
                  </>
                )}
              </button>
            </div>
          </div>
        </ModalOverlay>
      )}

      {/* ============================================================== */}
      {/* MODAL 3: SPECIFICATION DETAILS & EXTRACTED REQUIREMENTS */}
      {/* ============================================================== */}
      {selectedSpecDetails && (
        <ModalOverlay label="Specification Details" onClose={() => setSelectedSpecDetails(null)}>
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-4xl w-full max-h-[85vh] flex flex-col overflow-hidden">
            <div className="p-5 border-b border-slate-200 flex items-center justify-between bg-slate-50/70">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-xl bg-indigo-50 text-indigo-600">
                  <BookOpen className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {selectedSpecDetails.document_name || selectedSpecDetails.filename} (v{selectedSpecDetails.version})
                  </h3>
                  <p className="text-xs text-slate-500">
                    Category: {selectedSpecDetails.category} • Material: {selectedSpecDetails.product_name || 'N/A'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setSelectedSpecDetails(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200">
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-bold">Filename</span>
                  <span className="font-mono text-slate-800">{selectedSpecDetails.filename}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-bold">Format & Size</span>
                  <span className="font-semibold text-slate-800">
                    {selectedSpecDetails.file_type?.toUpperCase()} • {(selectedSpecDetails.file_size_bytes / 1024).toFixed(1)} KB
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-bold">Total Pages</span>
                  <span className="font-semibold text-slate-800">{selectedSpecDetails.total_pages}</span>
                </div>
                <div>
                  <span className="text-slate-400 block text-[10px] uppercase font-bold">Indexed Requirements</span>
                  <span className="font-bold text-indigo-700">{selectedSpecDetails.total_requirements} Limits</span>
                </div>
              </div>

              <div>
                <h4 className="font-bold text-slate-900 text-xs mb-2">
                  Traceable Acceptance Criteria & Limits ({selectedSpecDetails.requirements?.length || 0})
                </h4>
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200">
                      <tr>
                        <th className="py-2.5 px-3">Req Code</th>
                        <th className="py-2.5 px-3">Parameter / Clause</th>
                        <th className="py-2.5 px-3">Expected Value / Criteria</th>
                        <th className="py-2.5 px-3">Unit</th>
                        <th className="py-2.5 px-3">Operator</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-slate-700">
                      {selectedSpecDetails.requirements?.map((req: any) => (
                        <tr key={req.id} className="hover:bg-slate-50/70">
                          <td className="py-2.5 px-3 font-mono font-bold text-indigo-700">
                            {req.req_code}
                          </td>
                          <td className="py-2.5 px-3 font-semibold text-slate-900">
                            {req.parameter || req.clause_ref}
                          </td>
                          <td className="py-2.5 px-3 font-mono font-bold text-slate-800">
                            {req.expected_value || req.spec_text}
                          </td>
                          <td className="py-2.5 px-3 text-slate-500 font-mono">
                            {req.unit || '—'}
                          </td>
                          <td className="py-2.5 px-3 font-mono font-bold text-[10px] text-indigo-600">
                            {req.operator}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <SpecificationReview spec={selectedSpecDetails} onRefresh={() => { handleViewSpecDetails(selectedSpecDetails.id); loadSpecLibrary(); }} />
            <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
              <a
                href="#"
                onClick={e => { e.preventDefault(); downloadAuthenticated(api.getSpecificationDownloadUrl(selectedSpecDetails.id), selectedSpecDetails.filename).catch(err => setSpecUploadError(err.message)); }}
                className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-semibold transition-all inline-flex items-center gap-1.5 shadow-2xs"
                download
              >
                <Download className="w-3.5 h-3.5" />
                Download Original Document
              </a>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setSelectedSpecDetails(null)}
                  className="px-3 py-1.5 rounded-lg text-slate-600 hover:bg-slate-200 transition-all font-semibold"
                >
                  Close
                </button>
                <button
                  onClick={() => {
                    handleSelectSpecForSession(selectedSpecDetails.id);
                    setSelectedSpecDetails(null);
                  }}
                  className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold transition-all shadow-2xs"
                >
                  Select for Current Analysis
                </button>
              </div>
            </div>
          </div>
        </ModalOverlay>
      )}

      {/* ============================================================== */}
      {/* MODAL 4: REVIEW DECISION */}
      {/* ============================================================== */}
      {selectedFindingForReview && (
        <ModalOverlay label="Human Reviewer Decision" onClose={() => setSelectedFindingForReview(null)}>
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-slate-900">Record Human Reviewer Decision</h3>
              <button onClick={() => setSelectedFindingForReview(null)} className="p-1 rounded text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-1">
              <span className="font-mono text-indigo-600 font-bold block">{selectedFindingForReview.req_code}</span>
              <p className="font-semibold text-slate-900">{selectedFindingForReview.difference_explanation}</p>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Decision</label>
                <CustomDropdown
                  value={reviewDecision}
                  onChange={(val: any) => setReviewDecision(val)}
                  options={[
                    { value: 'Confirmed', label: 'Confirmed (Accepted Variation)', badge: 'Confirmed' },
                    { value: 'Rejected', label: 'Rejected (Not a Valid Variation)', badge: 'Rejected' },
                    { value: 'Under Review', label: 'Under Review (Requires Technical Clarification)', badge: 'Under Review' },
                  ]}
                  className="w-full"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Review Comments</label>
                <textarea
                  rows={3}
                  placeholder="Document justification, scientific rationale, or SOP references for audit compliance..."
                  value={reviewComments}
                  onChange={(e) => setReviewComments(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                onClick={() => setSelectedFindingForReview(null)}
                className="px-3 py-1.5 rounded-lg text-slate-600 hover:bg-slate-100 font-semibold text-xs"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveReview}
                disabled={submittingReview}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-all shadow-2xs"
              >
                {submittingReview ? 'Saving...' : 'Save Decision'}
              </button>
            </div>
          </div>
        </ModalOverlay>
      )}

      {/* ============================================================== */}
      {/* MODAL 5: LINK TO QMS */}
      {/* ============================================================== */}
      {selectedFindingForQMS && (
        <ModalOverlay label="Link to QMS Quality Event" onClose={() => setSelectedFindingForQMS(null)}>
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-slate-900">Link Variation to QMS Quality Event</h3>
              <button onClick={() => setSelectedFindingForQMS(null)} className="p-1 rounded text-slate-400 hover:text-slate-700">
                <X className="w-4 h-4" />
              </button>
            </div>

            {qmsSuccessMsg && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 text-xs font-bold">
                {qmsSuccessMsg}
              </div>
            )}

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Quality Event Number or ID</label>
                <input
                  type="text"
                  placeholder="e.g. QEV-2026-088"
                  value={qmsEventId}
                  onChange={(e) => setQmsEventId(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Target Quality Record Type</label>
                <CustomDropdown
                  value={qmsEventType}
                  onChange={(val) => setQmsEventType(val)}
                  options={[
                    { value: 'Deviation', label: 'Deviation', badge: 'Deviation' },
                    { value: 'OOS', label: 'Out of Specification (OOS)', badge: 'OOS' },
                    { value: 'Investigation', label: 'Formal Investigation', badge: 'Investigation' },
                    { value: 'CAPA', label: 'CAPA Record', badge: 'CAPA' },
                  ]}
                  className="w-full"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <button
                onClick={() => setSelectedFindingForQMS(null)}
                className="px-3 py-1.5 rounded-lg text-slate-600 hover:bg-slate-100 font-semibold text-xs"
              >
                Cancel
              </button>
              <button
                onClick={handleLinkQMS}
                disabled={submittingQMS || !qmsEventId.trim()}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:bg-slate-300 disabled:cursor-not-allowed text-white text-xs font-bold transition-all shadow-2xs"
              >
                {submittingQMS ? 'Linking...' : 'Link to Record'}
              </button>
            </div>
          </div>
        </ModalOverlay>
      )}
    </div>
  );
};

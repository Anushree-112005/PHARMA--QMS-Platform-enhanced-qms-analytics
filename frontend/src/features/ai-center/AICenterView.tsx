import React, { useState, useEffect, useRef } from 'react';
import {
  Sparkles,
  Send,
  Bot,
  User,
  FileText,
  Search,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Layers,
  ArrowRight,
  RefreshCw,
  ExternalLink,
  BookOpen,
  Filter,
  CheckCheck,
  ChevronDown,
  Info,
  RotateCcw,
  Copy,
  Check
} from 'lucide-react';
import { api } from '../../lib/api';

interface Citation {
  chunk_id: string;
  document_id: string;
  file_name: string;
  page_number: number;
  section_title: string;
  excerpt: string;
  relevance_score: number;
}

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  citations?: Citation[];
  model_used?: string;
  latency_ms?: number;
  confidence?: number;
}

interface AICenterViewProps {
  initialDocumentId?: string;
  onNavigateToKnowledge?: () => void;
}

const AVAILABLE_MODELS = [
  { id: 'gpt-oss:120b', label: 'gpt-oss:120b (Deep Reasoning & Root Cause)', role: 'Deep Analysis' },
  { id: 'nemotron-3-nano:30b', label: 'nemotron-3-nano:30b (High-Speed Extraction)', role: 'Fast Extraction' },
  { id: 'gpt-oss:20b', label: 'gpt-oss:20b (Quick Classification & Routing)', role: 'Low Latency' },
  { id: 'nemotron-3-super', label: 'nemotron-3-super (Regulatory & Dossiers)', role: 'Dossiers' },
  { id: 'nemotron-3-ultra', label: 'nemotron-3-ultra (APQR & Long Context)', role: '1M Context' },
  { id: 'gemma4:31b', label: 'gemma4:31b (Scanned Records & Multimodal)', role: 'Vision & Scans' },
];

export const AICenterView: React.FC<AICenterViewProps> = ({ initialDocumentId, onNavigateToKnowledge }) => {
  const [documents, setDocuments] = useState<any[]>([]);
  const [selectedDocId, setSelectedDocId] = useState<string>(initialDocumentId || 'ALL');
  const [selectedModel, setSelectedModel] = useState<string>('gpt-oss:120b');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  
  const initialWelcomeMessage: Message = {
    id: 'welcome',
    role: 'assistant',
    content: "Welcome to the **AI Center**. I answer inquiries **strictly and exclusively** based on verified excerpts from your uploaded documents in the Knowledge Center.\n\nAsk questions about any uploaded document — resumes, technical specifications, spreadsheets, certificates, procedures, or agreements. Every response cites the exact document title, page, and section. If details are not available in your uploaded documents, I will explicitly state that the information is not documented.",
    timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  };

  const [messages, setMessages] = useState<Message[]>([initialWelcomeMessage]);
  const [inputQuery, setInputQuery] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    api.getKnowledgeDocuments()
      .then(res => setDocuments(res.documents || []))
      .catch(console.error);
  }, []);

  useEffect(() => {
    if (initialDocumentId) {
      setSelectedDocId(initialDocumentId);
    }
  }, [initialDocumentId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const handleCopyExcerpt = (id: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleClearChat = () => {
    setMessages([
      {
        ...initialWelcomeMessage,
        id: `welcome_${Date.now()}`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      }
    ]);
  };

  const handleSend = async (queryText?: string) => {
    const q = (queryText || inputQuery).trim();
    if (!q || isLoading) return;

    const userMsg: Message = {
      id: `usr_${Date.now()}`,
      role: 'user',
      content: q,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setMessages(prev => [...prev, userMsg]);
    setInputQuery('');
    setIsLoading(true);

    try {
      const historyTurns = messages
        .filter(m => m.id !== 'welcome' && !m.id.startsWith('welcome_'))
        .slice(-6)
        .map(m => ({ role: m.role, content: m.content }));

      const payload: any = {
        query: q,
        model: selectedModel,
        top_k: 5,
        conversation_history: historyTurns
      };
      if (selectedDocId !== 'ALL') {
        payload.document_ids = [selectedDocId];
      }

      const res = await api.queryAICenter(payload);

      const aiMsg: Message = {
        id: `ai_${Date.now()}`,
        role: 'assistant',
        content: res.answer,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        citations: res.citations || [],
        model_used: res.model_used,
        latency_ms: res.latency_ms,
        confidence: res.confidence
      };

      setMessages(prev => [...prev, aiMsg]);
    } catch (err: any) {
      const errMsg: Message = {
        id: `err_${Date.now()}`,
        role: 'assistant',
        content: `Sorry, an error occurred while querying the AI models: ${err.message || 'Network error'}`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setMessages(prev => [...prev, errMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  // Build dynamic suggested queries based on available documents
  const suggestedQueries = React.useMemo(() => {
    const defaultQueries = [
      "Which batches used MCC-L-2290, and did they all pass?",
      "Does supplier lot MCC-L-2290 meet all QC acceptance criteria?",
      "What is the pH and bulk density recorded for lot MCC-L-2290?",
      "Why was the lot not caught at goods receipt?"
    ];
    return defaultQueries;
  }, [documents]);

  const renderContentWithMarkdown = (text: string) => {
    const lines = text.split('\n');
    return lines.map((line, idx) => {
      // Bold rendering
      let processed = line;
      const parts: React.ReactNode[] = [];
      let lastIdx = 0;
      const regex = /\*\*(.*?)\*\*/g;
      let match;
      while ((match = regex.exec(line)) !== null) {
        if (match.index > lastIdx) {
          parts.push(line.substring(lastIdx, match.index));
        }
        parts.push(<strong key={`${idx}-${match.index}`} className="font-semibold text-slate-900">{match[1]}</strong>);
        lastIdx = match.index + match[0].length;
      }
      if (lastIdx < line.length) {
        parts.push(line.substring(lastIdx));
      }

      if (line.startsWith('> ')) {
        return (
          <blockquote key={idx} className="border-l-2 border-brand-400 pl-3 py-1 my-1.5 italic text-slate-700 bg-brand-50/40 rounded-r text-[11px]">
            {parts.length > 0 ? parts : line.slice(2)}
          </blockquote>
        );
      }
      if (line.startsWith('- ') || line.startsWith('* ')) {
        return (
          <div key={idx} className="flex items-start gap-2 ml-1 my-1 text-slate-800">
            <span className="w-1.5 h-1.5 rounded-full bg-brand-500 mt-1.5 shrink-0" />
            <span>{parts.length > 0 ? parts : line.slice(2)}</span>
          </div>
        );
      }
      if (line.trim() === '') {
        return <div key={idx} className="h-2" />;
      }
      return <p key={idx} className="my-1 leading-relaxed text-slate-800">{parts.length > 0 ? parts : line}</p>;
    });
  };

  return (
    <div className="space-y-4 h-[calc(100vh-6.5rem)] flex flex-col">
      {/* Top Banner */}
      <div className="pb-3 border-b border-hairline flex flex-col md:flex-row md:items-center justify-between gap-3 shrink-0">
        <div>
          <div className="eyebrow-label">GxP Grounded Intelligence · Document Question & Answering</div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-brand-600" />
            AI Center
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Real-time inference grounded strictly in uploaded Knowledge Center documents with exact page and section citations.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleClearChat}
            className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-rose-600 bg-white border border-hairline rounded-lg shadow-subtle hover:bg-rose-50 flex items-center gap-1.5 transition-colors"
            title="Reset conversation"
          >
            <RotateCcw className="w-3.5 h-3.5 text-slate-500 group-hover:text-rose-600" />
            Clear Chat
          </button>

          {onNavigateToKnowledge && (
            <button
              onClick={onNavigateToKnowledge}
              className="px-3 py-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-white border border-hairline rounded-lg shadow-subtle hover:bg-slate-50 flex items-center gap-1.5"
            >
              <BookOpen className="w-3.5 h-3.5 text-slate-500" />
              Manage Knowledge Center Docs
            </button>
          )}
        </div>
      </div>

      {/* Main Workspace (Split Pane) */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-5 min-h-0">
        {/* Left Side: Scope & Model Controls */}
        <div className="lg:col-span-4 bg-white rounded-xl border border-hairline p-5 shadow-soft flex flex-col space-y-5 overflow-y-auto">
          {/* Document Scope Filter */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-brand-600" />
              Document Scope
            </label>
            <select
              value={selectedDocId}
              onChange={(e) => setSelectedDocId(e.target.value)}
              className="w-full text-xs font-medium bg-slate-50 border border-hairline rounded-lg p-2 text-slate-800 focus:outline-none focus:ring-1 focus:ring-brand-500"
            >
              <option value="ALL">All Knowledge Center Documents ({documents.length} files)</option>
              {documents.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.file_name} ({d.category ? d.category.split(' ')[0] : 'Document'})
                </option>
              ))}
            </select>
            <span className="text-[11px] text-slate-400">
              {selectedDocId === 'ALL'
                ? 'Retrieving context across entire Knowledge Center.'
                : 'Scoping query strictly to selected file.'}
            </span>
          </div>

          {/* Model Selector */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-brand-600" />
              AI Inference Model
            </label>
            <select
              value={selectedModel}
              onChange={(e) => setSelectedModel(e.target.value)}
              className="w-full text-xs font-medium bg-slate-50 border border-hairline rounded-lg p-2 text-slate-800 focus:outline-none focus:ring-1 focus:ring-brand-500 font-mono"
            >
              {AVAILABLE_MODELS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
            <span className="text-[11px] text-slate-400">
              High-throughput Ollama execution with multi-level fallback.
            </span>
          </div>

          {/* Recommended Question Prompts */}
          <div className="space-y-2 pt-2 border-t border-hairline flex-1">
            <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
              <Search className="w-3.5 h-3.5 text-slate-400" />
              Suggested Grounded Queries
            </label>
            {documents.length === 0 ? (
              <div className="p-4 bg-slate-50 rounded-xl border border-dashed border-slate-300 text-center space-y-2">
                <p className="text-xs text-slate-500">
                  No documents found in Knowledge Center.
                </p>
                {onNavigateToKnowledge && (
                  <button
                    onClick={onNavigateToKnowledge}
                    className="px-3 py-1.5 text-xs font-bold text-white bg-brand-600 hover:bg-brand-700 rounded-lg shadow-subtle inline-flex items-center gap-1.5 transition-colors"
                  >
                    Upload Documents Now
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-1.5">
                {suggestedQueries.map((q, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleSend(q)}
                    className="w-full text-left text-xs p-2.5 rounded-lg border border-hairline bg-slate-50/70 hover:bg-indigo-50/40 hover:border-brand-300 text-slate-700 hover:text-brand-900 transition-all leading-snug group flex items-start gap-1.5"
                  >
                    <ArrowRight className="w-3 h-3 text-slate-400 group-hover:text-brand-600 shrink-0 mt-0.5" />
                    <span className="line-clamp-2">{q}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Compliance Assurance Box */}
          <div className="p-3 bg-emerald-50/70 rounded-xl border border-emerald-200 text-emerald-800 text-xs space-y-1">
            <div className="font-bold flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              100% Strict Document Grounding
            </div>
            <p className="text-[11px] text-emerald-700 leading-relaxed">
              Every response is strictly verified against excerpts from your uploaded files. If a detail is missing or unrelated to the document, the AI will not guess, speculate, or provide outside trivia.
            </p>
          </div>
        </div>

        {/* Right Side: Chat & Citations Pane */}
        <div className="lg:col-span-8 bg-white rounded-xl border border-hairline shadow-soft flex flex-col overflow-hidden min-h-0">
          {/* Chat Messages Log */}
          <div className="flex-1 p-5 overflow-y-auto space-y-4">
            {messages.map((msg) => {
              const hasCitations = msg.citations && msg.citations.length > 0;
              return (
                <div
                  key={msg.id}
                  className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  {msg.role === 'assistant' && (
                    <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-brand-200 text-brand-600 flex items-center justify-center shrink-0 mt-0.5">
                      <Bot className="w-4 h-4" />
                    </div>
                  )}

                  <div className={`max-w-[85%] space-y-2.5 ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                    {/* Message Bubble */}
                    <div
                      className={`p-4 rounded-2xl text-xs leading-relaxed ${
                        msg.role === 'user'
                          ? 'bg-brand-600 text-white shadow-soft rounded-tr-none'
                          : 'bg-slate-50 border border-hairline text-slate-800 rounded-tl-none space-y-2.5'
                      }`}
                    >
                      {/* Assistant Header Badge: Grounded vs Not Documented */}
                      {msg.role === 'assistant' && msg.id !== 'welcome' && (
                        <div className="flex items-center justify-between pb-1.5 border-b border-slate-200/60 text-[10px]">
                          {hasCitations ? (
                            <span className="flex items-center gap-1 font-bold text-emerald-700 bg-emerald-100/60 px-2 py-0.5 rounded-full">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              Grounded Document Response
                            </span>
                          ) : (
                            <span className="flex items-center gap-1 font-semibold text-amber-700 bg-amber-100/80 px-2 py-0.5 rounded-full">
                              <AlertTriangle className="w-3 h-3 text-amber-600" />
                              Details Not Found in Documents
                            </span>
                          )}
                          {msg.latency_ms && (
                            <span className="text-slate-400 font-mono">
                              {msg.latency_ms} ms
                            </span>
                          )}
                        </div>
                      )}

                      {/* Content */}
                      <div className="font-sans">
                        {msg.role === 'user' ? msg.content : renderContentWithMarkdown(msg.content)}
                      </div>

                      {/* Metadata pill for assistant */}
                      {msg.role === 'assistant' && msg.id !== 'welcome' && msg.latency_ms && (
                        <div className="pt-2 mt-2 border-t border-slate-200/70 flex items-center flex-wrap gap-3 text-[10px] text-slate-500 font-mono">
                          <span>Model: <strong className="text-slate-700">{msg.model_used}</strong></span>
                          <span>Latency: <strong className="text-emerald-700">{msg.latency_ms} ms</strong></span>
                          {msg.confidence !== undefined && (
                            <span>Confidence: <strong className={msg.confidence > 0 ? "text-brand-700" : "text-amber-600"}>{(msg.confidence * 100).toFixed(0)}%{msg.confidence === 0 ? " (No Evidence)" : ""}</strong></span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className={`text-[10px] text-slate-400 px-1 ${msg.role === 'user' ? 'text-right' : 'text-left'}`}>
                      {msg.timestamp}
                    </div>
                  </div>

                  {msg.role === 'user' && (
                    <div className="w-8 h-8 rounded-lg bg-slate-200 text-slate-700 flex items-center justify-center shrink-0 mt-0.5">
                      <User className="w-4 h-4" />
                    </div>
                  )}
                </div>
              );
            })}

            {isLoading && (
              <div className="flex gap-3 items-start animate-pulse">
                <div className="w-8 h-8 rounded-lg bg-indigo-50 border border-brand-200 text-brand-600 flex items-center justify-center shrink-0">
                  <Bot className="w-4 h-4" />
                </div>
                <div className="bg-slate-50 border border-hairline p-4 rounded-2xl text-xs text-slate-600 rounded-tl-none space-y-2">
                  <div className="flex items-center gap-2 font-medium text-brand-700">
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    Analyzing question & synthesizing answer with {selectedModel}...
                  </div>
                  <div className="h-2 bg-slate-200 rounded w-48 animate-pulse"></div>
                  <div className="h-2 bg-slate-200 rounded w-64 animate-pulse"></div>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Chat Input Bar */}
          <div className="p-4 border-t border-hairline bg-slate-50/50">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSend();
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                placeholder="Ask any question about your uploaded documents (e.g., test results, lot release, acceptance criteria)..."
                value={inputQuery}
                onChange={(e) => setInputQuery(e.target.value)}
                disabled={isLoading}
                className="flex-1 bg-white border border-hairline rounded-xl px-4 py-2.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-brand-500 shadow-subtle"
              />
              <button
                type="submit"
                disabled={!inputQuery.trim() || isLoading}
                className="px-4 py-2.5 bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-soft flex items-center gap-1.5 transition-colors shrink-0"
              >
                <span>Ask AI</span>
                <Send className="w-3.5 h-3.5" />
              </button>
            </form>
            <div className="flex items-center justify-between text-[11px] text-slate-400 mt-2 px-1">
              <span>Grounding: <strong>PostgreSQL Chunk Index</strong> · Active Inference Engine</span>
              <span>21 CFR Part 11 Audit Trail Active</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

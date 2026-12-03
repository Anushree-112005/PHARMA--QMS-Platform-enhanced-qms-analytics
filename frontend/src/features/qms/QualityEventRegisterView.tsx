import React, { useState, useEffect } from 'react';
import {
  FileText,
  Search,
  Filter,
  Plus,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Shield,
  Clock,
  AlertTriangle,
  CheckCircle,
  ExternalLink,
  Sparkles,
  GitBranch,
  Layers,
  ArrowUpDown
} from 'lucide-react';
import { api } from '../../lib/api';
import { RecordDetailModal } from './RecordDetailModal';
import { CreateEventModal } from './CreateEventModal';

export const QualityEventRegisterView: React.FC<{ onNavigateTab?: (tab: string) => void }> = ({ onNavigateTab }) => {
  const [events, setEvents] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(15);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('ALL');
  const [eventType, setEventType] = useState('ALL');
  const [severity, setSeverity] = useState('ALL');
  const [department, setDepartment] = useState('ALL');
  const [year, setYear] = useState('ALL');
  const [isOverdueOnly, setIsOverdueOnly] = useState(false);

  // Modal states
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);

  const loadEvents = () => {
    setLoading(true);
    const params: Record<string, any> = {
      page,
      page_size: pageSize
    };
    if (search.trim()) params.search = search.trim();
    if (status !== 'ALL') params.status = status;
    if (eventType !== 'ALL') params.event_type = eventType;
    if (severity !== 'ALL') params.severity = severity;
    if (department !== 'ALL') params.department = department;
    if (year !== 'ALL') params.year = parseInt(year);
    if (isOverdueOnly) params.is_overdue = true;

    api.getQualityEvents(params)
      .then(res => {
        setEvents(res.items || []);
        setTotal(res.total || 0);
        setTotalPages(res.total_pages || 1);
        setLoading(false);
      })
      .catch(err => {
        console.error('Error fetching quality events:', err);
        setLoading(false);
      });
  };

  useEffect(() => {
    loadEvents();
  }, [page, status, eventType, severity, department, year, isOverdueOnly]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    loadEvents();
  };

  const handleQuickFilter = (st: string) => {
    setStatus(st);
    setPage(1);
  };

  return (
    <div className="space-y-4 max-w-7xl mx-auto">
      
      {/* 1. Header & Title */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-200 pb-3.5">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-lg font-bold text-slate-900 tracking-tight">Quality Event Register</h1>
            <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200 font-mono">
              {total} Total Records
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Centralized GxP Intake & Investigation Register • CDSCO Revised Schedule M, 21 CFR 211 & Part 11
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowCreateModal(true)}
            className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded font-medium text-xs shadow-2xs flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Log Quality Event
          </button>
        </div>
      </div>

      {/* 2. Quick Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 pb-2">
        <button
          onClick={() => handleQuickFilter('ALL')}
          className={`px-3 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
            status === 'ALL'
              ? 'bg-slate-900 text-white shadow-2xs'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          All Events ({total})
        </button>
        <button
          onClick={() => handleQuickFilter('Triage')}
          className={`px-3 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
            status === 'Triage'
              ? 'bg-slate-900 text-white shadow-2xs'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          Triage Queue
        </button>
        <button
          onClick={() => handleQuickFilter('Under Investigation')}
          className={`px-3 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
            status === 'Under Investigation'
              ? 'bg-blue-700 text-white shadow-2xs'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          Active Investigations
        </button>
        <button
          onClick={() => handleQuickFilter('CAPA In Progress')}
          className={`px-3 py-1 rounded text-xs font-medium transition-colors cursor-pointer ${
            status === 'CAPA In Progress'
              ? 'bg-indigo-700 text-white shadow-2xs'
              : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
          }`}
        >
          CAPA In Progress
        </button>
        <button
          onClick={() => setIsOverdueOnly(!isOverdueOnly)}
          className={`px-3 py-1 rounded text-xs font-medium transition-colors cursor-pointer flex items-center gap-1 ${
            isOverdueOnly
              ? 'bg-red-600 text-white shadow-2xs'
              : 'bg-white text-red-600 border border-red-200 hover:bg-red-50'
          }`}
        >
          <AlertTriangle className="w-3.5 h-3.5" /> Overdue Only
        </button>
      </div>

      {/* 3. Search and Multi-Select Filters */}
      <div className="bg-white p-3 rounded-md border border-slate-200 shadow-2xs space-y-2.5">
        <form onSubmit={handleSearchSubmit} className="flex gap-2">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by Event #, Title, Batch #, or Product..."
              className="w-full text-xs pl-8 pr-3 py-1.5 border border-slate-300 rounded bg-white focus:outline-hidden focus:ring-1 focus:ring-blue-600 focus:border-blue-600 font-medium"
            />
          </div>
          <button
            type="submit"
            className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded text-xs font-medium transition-colors cursor-pointer shadow-2xs"
          >
            Search
          </button>
        </form>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2 border-t border-slate-100 text-xs">
          <div>
            <label className="block text-[10px] font-semibold text-slate-500 uppercase mb-1">Status</label>
            <select
              value={status}
              onChange={(e) => { setStatus(e.target.value); setPage(1); }}
              className="w-full text-xs border border-slate-300 rounded px-2 py-1 bg-white focus:ring-1 focus:ring-blue-600"
            >
              <option value="ALL">All Statuses</option>
              <option value="Triage">Triage</option>
              <option value="Open">Open</option>
              <option value="Under Investigation">Under Investigation</option>
              <option value="CAPA In Progress">CAPA In Progress</option>
              <option value="Pending Effectiveness">Pending Effectiveness</option>
              <option value="Closed">Closed</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-semibold text-slate-500 uppercase mb-1">Event Type</label>
            <select
              value={eventType}
              onChange={(e) => { setEventType(e.target.value); setPage(1); }}
              className="w-full text-xs border border-slate-300 rounded px-2 py-1 bg-white focus:ring-1 focus:ring-blue-600"
            >
              <option value="ALL">All Event Types</option>
              <option value="Deviation">Deviation</option>
              <option value="OOS">Out of Specification (OOS)</option>
              <option value="Complaint">Customer Complaint</option>
              <option value="Excursion">Environmental Excursion</option>
              <option value="Audit Finding">Audit Finding</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-semibold text-slate-500 uppercase mb-1">Severity</label>
            <select
              value={severity}
              onChange={(e) => { setSeverity(e.target.value); setPage(1); }}
              className="w-full text-xs border border-slate-300 rounded px-2 py-1 bg-white focus:ring-1 focus:ring-blue-600"
            >
              <option value="ALL">All Severities</option>
              <option value="Critical">Critical (15d SLA)</option>
              <option value="Major">Major (30d SLA)</option>
              <option value="Minor">Minor (45d SLA)</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-semibold text-slate-500 uppercase mb-1">Department</label>
            <select
              value={department}
              onChange={(e) => { setDepartment(e.target.value); setPage(1); }}
              className="w-full text-xs border border-slate-300 rounded px-2 py-1 bg-white focus:ring-1 focus:ring-blue-600"
            >
              <option value="ALL">All Departments</option>
              <option value="Production">Production</option>
              <option value="Quality Control">Quality Control</option>
              <option value="Quality Assurance">Quality Assurance</option>
              <option value="Packaging">Packaging</option>
              <option value="Engineering">Engineering</option>
            </select>
          </div>

          <div>
            <label className="block text-[10px] font-semibold text-slate-500 uppercase mb-1">Year</label>
            <select
              value={year}
              onChange={(e) => { setYear(e.target.value); setPage(1); }}
              className="w-full text-xs border border-slate-300 rounded px-2 py-1 bg-white focus:ring-1 focus:ring-blue-600"
            >
              <option value="ALL">All Years</option>
              <option value="2026">2026</option>
              <option value="2025">2025</option>
              <option value="2024">2024</option>
              <option value="2023">2023</option>
            </select>
          </div>
        </div>
      </div>

      {/* 4. Events Register Table */}
      <div className="bg-white rounded-md border border-slate-200 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-700">
            <thead className="bg-slate-50 text-[11px] font-semibold text-slate-600 uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-3.5">Event #</th>
                <th className="py-2.5 px-3">Type</th>
                <th className="py-2.5 px-3">Title & Summary</th>
                <th className="py-2.5 px-3">Severity</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Product / Batch</th>
                <th className="py-2.5 px-3">Reported</th>
                <th className="py-2.5 px-3">Due Date</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {events.map((item) => (
                <tr
                  key={item.id}
                  onClick={() => setSelectedEventId(item.id)}
                  className="hover:bg-blue-50/50 transition-colors cursor-pointer group"
                >
                  <td className="py-2.5 px-3.5 font-mono font-bold text-blue-700">{item.event_no}</td>
                  <td className="py-2.5 px-3">
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                      {item.event_type}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 max-w-sm truncate text-slate-900 font-semibold">
                    {item.title}
                  </td>
                  <td className="py-2.5 px-3">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                      item.severity === 'Critical' ? 'bg-red-50 text-red-700 border-red-200' :
                      item.severity === 'Major' ? 'bg-amber-50 text-amber-700 border-amber-200' :
                      'bg-blue-50 text-blue-700 border-blue-200'
                    }`}>
                      {item.severity}
                    </span>
                  </td>
                  <td className="py-2.5 px-3">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-semibold border ${
                      item.status === 'Closed' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' :
                      item.status === 'Triage' ? 'bg-slate-100 text-slate-700 border-slate-300' :
                      item.status === 'Under Investigation' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                      'bg-amber-50 text-amber-700 border-amber-200'
                    }`}>
                      {item.status}
                    </span>
                  </td>
                  <td className="py-2.5 px-3">
                    <span className="text-slate-900 font-medium block">{item.product_name || 'N/A'}</span>
                    <span className="font-mono text-[10px] text-slate-400">{item.batch_no || 'Lot # N/A'}</span>
                  </td>
                  <td className="py-2.5 px-3 text-slate-500 font-mono text-[11px]">{item.reported_date}</td>
                  <td className="py-2.5 px-3">
                    <span className={item.is_overdue ? 'text-red-600 font-bold flex items-center gap-1 font-mono text-[11px]' : 'text-slate-600 font-mono text-[11px]'}>
                      {item.is_overdue && <Clock className="w-3 h-3 text-red-600 shrink-0" />}
                      {item.target_due_date}
                    </span>
                    {item.extension_count > 0 && (
                      <span className="text-[9px] text-blue-700 bg-blue-50 px-1 py-0.2 rounded font-semibold ml-1 border border-blue-200">
                        +{item.extension_count} ext
                      </span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedEventId(item.id);
                      }}
                      className="px-2 py-1 bg-white hover:bg-slate-100 border border-slate-200 rounded text-[11px] font-semibold text-slate-700 group-hover:border-blue-300 transition-colors cursor-pointer shadow-2xs"
                    >
                      Inspect →
                    </button>
                  </td>
                </tr>
              ))}

              {events.length === 0 && !loading && (
                <tr>
                  <td colSpan={9} className="py-12 text-center text-slate-400">
                    No quality events found matching the active search/filter criteria.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="px-4 py-2.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between text-xs text-slate-500">
          <span>
            Showing page <strong className="text-slate-900">{page}</strong> of <strong className="text-slate-900">{totalPages}</strong> ({total} total records)
          </span>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="p-1 rounded border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 transition-colors cursor-pointer shadow-2xs"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="p-1 rounded border border-slate-300 bg-white hover:bg-slate-50 disabled:opacity-40 transition-colors cursor-pointer shadow-2xs"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Record Detail Modal */}
      {selectedEventId && (
        <RecordDetailModal
          eventId={selectedEventId}
          onClose={() => setSelectedEventId(null)}
          onTransitionStatus={loadEvents}
        />
      )}

      {/* Create Event Modal */}
      {showCreateModal && (
        <CreateEventModal
          onClose={() => setShowCreateModal(false)}
          onCreated={loadEvents}
          onNavigateTab={onNavigateTab}
        />
      )}

    </div>
  );
};

import { ModalOverlay } from '../../components/shared/ModalOverlay';
import React, { useState, useEffect } from 'react';
import {
  X,
  Shield,
  Clock,
  AlertTriangle,
  CheckCircle,
  FileText,
  Activity,
  Layers,
  ArrowRight,
  GitBranch,
  Calendar,
  Building,
  User,
  Tag,
  CheckSquare,
  AlertCircle,
  FileCheck
} from 'lucide-react';
import { api } from '../../lib/api';
import { toast } from '../../lib/notifications';

interface RecordDetailModalProps {
  eventId: string;
  onClose: () => void;
  onTransitionStatus?: () => void;
}

export const RecordDetailModal: React.FC<RecordDetailModalProps> = ({
  eventId,
  onClose,
  onTransitionStatus
}) => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [transitioning, setTransitioning] = useState(false);
  const [transitionReason, setTransitionReason] = useState('');
  const [targetStatus, setTargetStatus] = useState('');

  useEffect(() => {
    setLoading(true);
    api.getQualityEventDetail(eventId)
      .then(res => {
        setData(res);
        setLoading(false);
      })
      .catch(err => {
        setError(err.message || 'Failed to load record details');
        setLoading(false);
      });
  }, [eventId]);

  const handleStatusTransition = async () => {
    if (!targetStatus || !transitionReason) return;
    try {
      setTransitioning(true);
      await api.transitionEventStatus(eventId, {
        new_status: targetStatus,
        reason: transitionReason
      });
      setTransitioning(false);
      setTargetStatus('');
      setTransitionReason('');
      toast.success('Status updated successfully.');
      if (onTransitionStatus) onTransitionStatus();
      onClose();
    } catch (err: any) {
      setTransitioning(false);
      toast.error('Error updating status: ' + err.message);
    }
  };

  if (loading) {
    return (
      <ModalOverlay label="Quality event details" onClose={onClose}>
        <div className="bg-white rounded-md p-6 max-w-sm w-full shadow-lg border border-slate-200 text-center">
          <Activity className="w-6 h-6 text-blue-600 animate-spin mx-auto mb-2" />
          <p className="text-xs font-semibold text-slate-700">Loading Quality Event Dossier...</p>
        </div>
      </ModalOverlay>
    );
  }

  if (error || !data) {
    return (
      <ModalOverlay label="Quality event details" onClose={onClose}>
        <div className="bg-white rounded-md p-5 max-w-sm w-full shadow-lg border border-slate-200 text-center">
          <AlertTriangle className="w-8 h-8 text-red-500 mx-auto mb-2" />
          <h3 className="text-sm font-bold text-slate-900">Unable to Load Record</h3>
          <p className="text-xs text-slate-500 mt-1 mb-3">{error || 'Record not found'}</p>
          <button
            onClick={onClose}
            className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded text-xs cursor-pointer shadow-2xs"
          >
            Close
          </button>
        </div>
      </ModalOverlay>
    );
  }

  const { event, linked_investigation, linked_rca, linked_capa, linked_lab_test, extensions } = data;

  const severityBadge = (sev: string) => {
    if (sev === 'Critical') return 'bg-red-50 text-red-700 border-red-200';
    if (sev === 'Major') return 'bg-amber-50 text-amber-700 border-amber-200';
    return 'bg-blue-50 text-blue-700 border-blue-200';
  };

  const statusBadge = (st: string) => {
    if (st === 'Closed') return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    if (st === 'Triage') return 'bg-slate-100 text-slate-700 border-slate-300';
    if (st === 'Under Investigation') return 'bg-blue-50 text-blue-700 border-blue-200';
    if (st === 'CAPA In Progress') return 'bg-indigo-50 text-indigo-700 border-indigo-200';
    return 'bg-amber-50 text-amber-700 border-amber-200';
  };

  return (
    <ModalOverlay label="Quality event details" onClose={onClose}>
      <div className="bg-white rounded-lg shadow-xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden border border-slate-300 animate-in fade-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white shrink-0 shadow-2xs">
              <FileCheck className="w-4 h-4 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                  {event.event_no}
                </span>
                <span className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${severityBadge(event.severity)}`}>
                  {event.severity}
                </span>
                <span className={`px-2 py-0.5 rounded text-[11px] font-semibold border ${statusBadge(event.status)}`}>
                  {event.status}
                </span>
                {event.is_overdue && (
                  <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-red-100 text-red-800 border border-red-300 flex items-center gap-1 font-mono">
                    <Clock className="w-3 h-3" /> Overdue
                  </span>
                )}
              </div>
              <h2 className="text-sm font-bold text-slate-900 mt-0.5">{event.title}</h2>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-5 overflow-y-auto space-y-4 text-xs text-slate-700">
          
          {/* Metadata Grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 bg-slate-50/80 p-3.5 rounded-md border border-slate-200">
            <div>
              <span className="text-slate-500 font-semibold block text-[10px] uppercase">Event Type</span>
              <span className="font-bold text-slate-900">{event.event_type}</span>
            </div>
            <div>
              <span className="text-slate-500 font-semibold block text-[10px] uppercase">Department</span>
              <span className="font-bold text-slate-900">{event.department}</span>
            </div>
            <div>
              <span className="text-slate-500 font-semibold block text-[10px] uppercase">Site / Facility</span>
              <span className="font-bold text-slate-900">{event.site_name}</span>
            </div>
            <div>
              <span className="text-slate-500 font-semibold block text-[10px] uppercase">Product Name</span>
              <span className="font-bold text-slate-900">{event.product_name || 'N/A'}</span>
            </div>
            <div>
              <span className="text-slate-500 font-semibold block text-[10px] uppercase">Batch Number</span>
              <span className="font-bold font-mono text-slate-900">{event.batch_no || 'N/A'}</span>
            </div>
            <div>
              <span className="text-slate-500 font-semibold block text-[10px] uppercase">Reported Date</span>
              <span className="font-bold font-mono text-slate-900">{event.reported_date}</span>
            </div>
            <div>
              <span className="text-slate-500 font-semibold block text-[10px] uppercase">Target Due Date</span>
              <span className="font-bold font-mono text-slate-900">{event.target_due_date}</span>
            </div>
            <div>
              <span className="text-slate-500 font-semibold block text-[10px] uppercase">Extensions</span>
              <span className="font-bold text-slate-900">{event.extension_count || 0} approved</span>
            </div>
          </div>

          {/* Immediate Containment & Triage */}
          <div className="space-y-3">
            <div>
              <h4 className="font-bold text-slate-900 text-xs flex items-center gap-1.5 mb-1">
                <Shield className="w-3.5 h-3.5 text-blue-600" /> Immediate Containment Actions Taken
              </h4>
              <div className="p-2.5 bg-amber-50/70 border border-amber-200 rounded text-amber-900 font-medium">
                {event.immediate_containment || 'No immediate physical quarantine required.'}
              </div>
            </div>

            <div>
              <h4 className="font-bold text-slate-900 text-xs flex items-center gap-1.5 mb-1">
                <FileText className="w-3.5 h-3.5 text-blue-600" /> Initial Triage & Risk Assessment
              </h4>
              <div className="p-2.5 bg-slate-50 border border-slate-200 rounded text-slate-700">
                {event.triage_assessment || 'Standard assessment logged under SOP-QA-101.'}
              </div>
            </div>
          </div>

          {/* Linked Originating QC Lab Test Analysis */}
          {linked_lab_test && (
            <div className="border border-red-200 bg-red-50/20 rounded-md p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-red-100 text-red-800 border border-red-200 font-mono">
                    LAB TEST OOS
                  </span>
                  <h4 className="font-bold text-slate-900 text-xs">Originating Analytical Result: {linked_lab_test.cqa_name}</h4>
                </div>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold font-mono bg-red-600 text-white">
                  {linked_lab_test.reading} {linked_lab_test.unit} (Limit: {linked_lab_test.lsl} - {linked_lab_test.usl} {linked_lab_test.unit})
                </span>
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2 pt-1 text-[11px] bg-white p-2.5 rounded border border-red-100">
                <div>
                  <span className="text-slate-500 font-semibold block text-[10px]">Sample ID</span>
                  <span className="font-mono font-bold text-slate-800">{linked_lab_test.sample_id || 'N/A'}</span>
                </div>
                <div>
                  <span className="text-slate-500 font-semibold block text-[10px]">Analytical Method</span>
                  <span className="font-bold text-slate-800">{linked_lab_test.test_method || 'HPLC'}</span>
                </div>
                <div>
                  <span className="text-slate-500 font-semibold block text-[10px]">Governing SOP</span>
                  <span className="font-bold text-blue-700">{linked_lab_test.sop_number} ({linked_lab_test.sop_version})</span>
                </div>
                <div>
                  <span className="text-slate-500 font-semibold block text-[10px]">Equipment / Analyst</span>
                  <span className="font-bold text-slate-800">{linked_lab_test.equipment_name || 'HPLC-04'} • {linked_lab_test.analyst}</span>
                </div>
              </div>
              {linked_lab_test.raw_data_summary && (
                <p className="text-[11px] text-slate-600 italic">Raw Data: {linked_lab_test.raw_data_summary}</p>
              )}
            </div>
          )}

          {/* Linked Phase I/II Investigation */}
          {linked_investigation ? (
            <div className="border border-blue-200 bg-blue-50/30 rounded-md p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800 border border-blue-200 font-mono">
                    {linked_investigation.investigation_no}
                  </span>
                  <h4 className="font-bold text-blue-900 text-xs">{linked_investigation.title}</h4>
                </div>
                <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-white border border-blue-300 text-blue-700">
                  {linked_investigation.status}
                </span>
              </div>
              <p className="text-slate-600 text-[11px]">{linked_investigation.findings_summary || 'Investigation active in manufacturing area.'}</p>
              <div className="grid grid-cols-3 gap-2 pt-1 text-[11px]">
                <div>
                  <span className="text-slate-500 font-semibold block text-[10px]">Test Parameter</span>
                  <span className="font-bold text-slate-800">{linked_investigation.test_parameter || 'N/A'}</span>
                </div>
                <div>
                  <span className="text-slate-500 font-semibold block text-[10px]">Initial Result</span>
                  <span className="font-bold text-red-600 font-mono">{linked_investigation.initial_result || 'N/A'}</span>
                </div>
                <div>
                  <span className="text-slate-500 font-semibold block text-[10px]">Lot Disposition</span>
                  <span className="font-bold text-blue-700">{linked_investigation.lot_disposition || 'Quarantine'}</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="border border-dashed border-slate-200 rounded-md p-3 text-center text-slate-400 text-xs bg-slate-50/50">
              No formal Phase I/II investigation linked to this quality event.
            </div>
          )}

          {/* Linked Root Cause Analysis (RCA) */}
          {linked_rca && (
            <div className="border border-slate-200 bg-slate-50/60 rounded-md p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-200 text-slate-800 font-mono">
                    {linked_rca.rca_no}
                  </span>
                  <h4 className="font-bold text-slate-900 text-xs">{linked_rca.methodology}: {linked_rca.primary_category}</h4>
                </div>
                <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-white border border-slate-300 text-slate-700">
                  {linked_rca.status}
                </span>
              </div>
              <div className="p-2.5 bg-white border border-slate-200 rounded">
                <span className="text-[10px] font-bold text-slate-500 uppercase block mb-0.5">Root Cause Statement</span>
                <p className="text-slate-800 font-medium">{linked_rca.root_cause_statement}</p>
              </div>
            </div>
          )}

          {/* Linked Corrective & Preventive Action (CAPA) */}
          {linked_capa && (
            <div className="border border-emerald-200 bg-emerald-50/30 rounded-md p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 font-mono">
                    {linked_capa.capa_no}
                  </span>
                  <h4 className="font-bold text-emerald-900 text-xs">{linked_capa.title}</h4>
                </div>
                <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-white border border-emerald-300 text-emerald-700">
                  {linked_capa.status}
                </span>
              </div>
              <p className="text-slate-700 text-[11px] font-medium">{linked_capa.action_plan}</p>
              {linked_capa.effectiveness_check && (
                <div className="text-[10px] text-slate-500 bg-white p-2 rounded border border-emerald-100">
                  <span className="font-bold text-emerald-800">Effectiveness Verification:</span> {linked_capa.effectiveness_check}
                </div>
              )}
            </div>
          )}

          {/* Status Transition & Part 11 Electronic Signature Box */}
          {event.status !== 'Closed' && (
            <div className="border border-slate-200 bg-slate-50 rounded-md p-3.5 space-y-2.5">
              <h4 className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                <GitBranch className="w-3.5 h-3.5 text-blue-600" /> Advance Workflow / Status Transition
              </h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">Target Status</label>
                  <select
                    value={targetStatus}
                    onChange={(e) => setTargetStatus(e.target.value)}
                    className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white focus:outline-hidden focus:ring-1 focus:ring-blue-600"
                  >
                    <option value="">Select next workflow state...</option>
                    <option value="Open">Open (Assign Investigator)</option>
                    <option value="Under Investigation">Under Investigation</option>
                    <option value="CAPA In Progress">CAPA In Progress</option>
                    <option value="Pending Effectiveness">Pending Effectiveness Verification</option>
                    <option value="Closed">Closed (Formal GxP Signoff)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">21 CFR Part 11 Justification Reason *</label>
                  <input
                    type="text"
                    value={transitionReason}
                    onChange={(e) => setTransitionReason(e.target.value)}
                    placeholder="Enter mandatory justification reason..."
                    className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white focus:outline-hidden focus:ring-1 focus:ring-blue-600"
                  >
                  </input>
                </div>
              </div>
              <div className="flex justify-end pt-1">
                <button
                  onClick={handleStatusTransition}
                  disabled={!targetStatus || !transitionReason || transitioning}
                  className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white font-medium rounded text-xs shadow-2xs transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  {transitioning ? 'Signing & Updating...' : 'Sign & Advance Workflow'}
                </button>
              </div>
            </div>
          )}

        </div>

        {/* Footer */}
        <div className="px-5 py-2.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between shrink-0">
          <span className="text-[10px] text-slate-500 font-mono">
            GxP Controlled Quality Record • Append-Only Audit Trail Active
          </span>
          <button
            onClick={onClose}
            className="px-3 py-1 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 font-semibold rounded text-xs transition-colors cursor-pointer shadow-2xs"
          >
            Close Dossier
          </button>
        </div>

      </div>
    </ModalOverlay>
  );
};

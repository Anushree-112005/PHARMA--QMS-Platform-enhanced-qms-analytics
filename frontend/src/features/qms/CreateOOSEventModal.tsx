import React, { useState } from 'react';
import { X, AlertOctagon, Shield, FileText, CheckCircle } from 'lucide-react';
import { ModalOverlay } from '../../components/shared/ModalOverlay';
import { api } from '../../lib/api';

interface CreateOOSEventModalProps {
  test: any;
  onClose: () => void;
  onSuccess: (result: { event: any; investigation: any }) => void;
}

export const CreateOOSEventModal: React.FC<CreateOOSEventModalProps> = ({
  test,
  onClose,
  onSuccess
}) => {
  const defaultTitle = `Out of Specification (OOS) - ${test.cqa_name} ${test.reading}${test.unit || '%'} in ${test.product_name || 'Product'} (Batch #${test.batch_no || 'N/A'})`;
  const [title, setTitle] = useState(defaultTitle);
  const [severity, setSeverity] = useState('Major');
  const [department, setDepartment] = useState('Quality Control');
  const [containment, setContainment] = useState(
    'Affected batch segregated in physical quarantine; ERP electronic quality hold lock applied. Phase I Laboratory Investigation initiated prior to manufacturing disposition.'
  );
  const [triageAssessment, setTriageAssessment] = useState(
    `Initial triage confirmed analytical result ${test.reading}${test.unit || '%'} violates specification [${test.lsl} - ${test.usl} ${test.unit || '%'}]. Traceability established with sample ${test.sample_id || 'N/A'} and SOP ${test.sop_number || 'SOP-QC-701'}.`
  );
  const [justificationReason, setJustificationReason] = useState(
    'Mandatory GxP intake registration of confirmed OOS laboratory test result under CDSCO Revised Schedule M and FDA OOS Guidance.'
  );
  
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !justificationReason) {
      setError('Title and 21 CFR Part 11 justification are required.');
      return;
    }

    try {
      setSubmitting(true);
      setError(null);
      const res = await api.createOOSEventFromLabTest(test.id, {
        title,
        severity,
        department,
        immediate_containment: containment,
        triage_assessment: triageAssessment,
        justification_reason: justificationReason
      });
      setSubmitting(false);
      onSuccess(res);
      onClose();
    } catch (err: any) {
      setSubmitting(false);
      setError(err.message || 'Failed to create OOS event from lab test.');
    }
  };

  return (
    <ModalOverlay label="Create OOS Quality Event" onClose={onClose}>
      <div className="bg-white rounded-lg shadow-2xl max-w-xl w-full max-h-[92vh] flex flex-col overflow-hidden border border-red-200 animate-in fade-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="px-5 py-3.5 border-b border-red-200 bg-red-50/50 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded bg-red-600 text-white flex items-center justify-center">
              <AlertOctagon className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-red-950">Initiate OOS Quality Event & Investigation</h2>
              <p className="text-[11px] text-red-700 font-mono">
                Direct Lab-to-QMS Traceability • 21 CFR 211.192
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded flex items-center justify-center text-slate-400 hover:text-slate-700 hover:bg-slate-200 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-3.5 text-xs">
          {error && (
            <div className="p-2.5 bg-red-50 border border-red-200 rounded text-red-700 text-xs">
              {error}
            </div>
          )}

          {/* Test Linkage Summary Box */}
          <div className="bg-slate-50 border border-slate-200 rounded-md p-3 space-y-2">
            <span className="text-[10px] font-bold text-slate-600 uppercase tracking-wider block">
              Originating Lab Test Data (Auto-Linked)
            </span>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-[11px]">
              <div>
                <span className="text-slate-500 block text-[10px]">Product</span>
                <span className="font-bold text-slate-900">{test.product_name || 'Paracetamol Tablet'}</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px]">Batch #</span>
                <span className="font-bold font-mono text-slate-900">{test.batch_no || 'PCM-2026-101'}</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px]">CQA / Spec Range</span>
                <span className="font-semibold text-slate-800">{test.cqa_name} [{test.lsl} - {test.usl} {test.unit || '%'}]</span>
              </div>
              <div>
                <span className="text-slate-500 block text-[10px]">Observed Result</span>
                <span className="font-bold font-mono text-red-600 bg-red-50 px-1.5 py-0.5 rounded border border-red-200">
                  {test.reading} {test.unit || '%'} (OOS)
                </span>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              Event Title / Description Summary *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white font-medium focus:ring-1 focus:ring-blue-600"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Severity Classification *</label>
              <select
                value={severity}
                onChange={(e) => setSeverity(e.target.value)}
                className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white font-semibold"
              >
                <option value="Critical">Critical (15-Day Resolution SLA)</option>
                <option value="Major">Major (30-Day Resolution SLA)</option>
                <option value="Minor">Minor (45-Day Resolution SLA)</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Originating Department</label>
              <input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              Immediate Containment Actions *
            </label>
            <textarea
              rows={2}
              required
              value={containment}
              onChange={(e) => setContainment(e.target.value)}
              className="w-full text-xs border border-slate-300 rounded p-2 bg-white"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              Initial Triage & Potential CQA Impact Assessment
            </label>
            <textarea
              rows={2}
              value={triageAssessment}
              onChange={(e) => setTriageAssessment(e.target.value)}
              className="w-full text-xs border border-slate-300 rounded p-2 bg-white"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold text-slate-700 mb-1">
              21 CFR Part 11 Electronic Submission Justification *
            </label>
            <input
              type="text"
              required
              value={justificationReason}
              onChange={(e) => setJustificationReason(e.target.value)}
              className="w-full text-xs border border-slate-300 rounded px-2.5 py-1.5 bg-white focus:ring-1 focus:ring-blue-600"
            />
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 rounded text-xs font-semibold cursor-pointer shadow-2xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-1.5 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white rounded text-xs font-semibold shadow-2xs cursor-pointer flex items-center gap-1.5"
            >
              {submitting ? 'Generating Event & Investigation...' : 'Create OOS Event & Open Investigation →'}
            </button>
          </div>
        </form>

      </div>
    </ModalOverlay>
  );
};


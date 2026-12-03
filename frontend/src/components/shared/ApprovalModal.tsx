import { ModalOverlay } from './ModalOverlay';
import React, { useState } from 'react';
import { ShieldCheck, X } from 'lucide-react';

interface ApprovalModalProps {
  isOpen: boolean;
  onClose: () => void;
  recTitle: string;
  recAction: string;
  recId: string;
  onConfirm: (decision: 'APPROVED' | 'REJECTED', reason: string) => Promise<void>;
}

export const ApprovalModal: React.FC<ApprovalModalProps> = ({
  isOpen,
  onClose,
  recTitle,
  recAction,
  recId,
  onConfirm
}) => {
  const [reason, setReason] = useState("");
  const [decision, setDecision] = useState<'APPROVED' | 'REJECTED'>('APPROVED');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) return;
    setIsSubmitting(true);
    try {
      await onConfirm(decision, reason);
      onClose();
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ModalOverlay label="Electronic signature approval" onClose={onClose}>
      <div className="bg-white rounded-xl border border-hairline shadow-elevated max-w-lg w-full overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="bg-slate-50 border-b border-hairline px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2 text-slate-900 font-semibold text-base">
            <ShieldCheck className="w-5 h-5 text-brand-600" />
            21 CFR Part 11 Electronic Signature
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X className="w-5 h-5" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs space-y-1">
            <div className="text-slate-500 font-semibold uppercase tracking-wider">Proposed Action</div>
            <div className="text-slate-900 font-medium text-sm">{recTitle}</div>
            <div className="text-slate-600">{recAction}</div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
              Signatory Decision
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setDecision('APPROVED')}
                className={`py-2 px-3 rounded-lg border text-sm font-semibold transition-all ${
                  decision === 'APPROVED'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-300 ring-2 ring-emerald-500/20'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                ✓ Approve Action
              </button>
              <button
                type="button"
                onClick={() => setDecision('REJECTED')}
                className={`py-2 px-3 rounded-lg border text-sm font-semibold transition-all ${
                  decision === 'REJECTED'
                    ? 'bg-red-50 text-red-700 border-red-300 ring-2 ring-red-500/20'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                ✕ Reject Action
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
              Electronic Signature Reason (Required by GxP)
            </label>
            <textarea
              required
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="State regulatory justification, risk assessment basis, or mitigation plan..."
              className="w-full text-sm rounded-lg border border-slate-300 px-3 py-2 text-slate-800 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-brand-500"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-600 hover:text-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || !reason.trim()}
              className="px-5 py-2 text-sm font-semibold text-white bg-brand-600 hover:bg-brand-700 disabled:opacity-50 rounded-lg shadow-sm"
            >
              {isSubmitting ? "Signing..." : "Sign & Record Audit Entry"}
            </button>
          </div>
        </form>
      </div>
    </ModalOverlay>
  );
};

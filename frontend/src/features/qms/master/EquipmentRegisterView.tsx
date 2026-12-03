import React, { useState, useEffect } from 'react';
import {
  Wrench, Plus, Search, RefreshCw, CheckCircle2,
  Clock, AlertTriangle, X, ShieldCheck, Calendar, Activity
} from 'lucide-react';
import { api } from '../../../lib/api';
import { toast } from '../../../lib/notifications';
import { ModalOverlay } from '../../../components/shared/ModalOverlay';

export const EquipmentRegisterView: React.FC<{ onNavigateTab?: (tab: string) => void }> = ({ onNavigateTab }) => {
  const [equipments, setEquipments] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [search, setSearch] = useState<string>('');
  const [showAddModal, setShowAddModal] = useState<boolean>(false);

  const [formData, setFormData] = useState({
    name: '',
    serial_no: '',
    equipment_type: 'High Performance Liquid Chromatograph',
    line_id: 'line_tablet_01',
    calibration_due_date: ''
  });
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchEquipments = async () => {
    setLoading(true);
    try {
      const data = await api.getMasterEquipments();
      setEquipments(data || []);
    } catch (err: any) {
      toast.error('Failed to load equipments: ' + (err.message || 'Error'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEquipments();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.serial_no) {
      toast.warning('Equipment name and serial number are required');
      return;
    }
    setIsSubmitting(true);
    try {
      await api.createMasterEquipment(formData);
      toast.success(`Equipment ${formData.name} registered successfully`);
      setShowAddModal(false);
      setFormData({
        name: '',
        serial_no: '',
        equipment_type: 'High Performance Liquid Chromatograph',
        line_id: 'line_tablet_01',
        calibration_due_date: ''
      });
      fetchEquipments();
    } catch (err: any) {
      toast.error('Failed to register equipment: ' + (err.message || 'Error'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const filtered = equipments.filter(eq => {
    const q = search.toLowerCase();
    return (
      eq.name?.toLowerCase().includes(q) ||
      eq.serial_no?.toLowerCase().includes(q) ||
      eq.equipment_type?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-indigo-50 text-indigo-600 rounded-xl border border-indigo-100">
            <Wrench className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">Equipment & Instrument Register</h1>
            <p className="text-xs text-slate-500 font-medium">GMP Calibration, Maintenance Schedule, and Qualification Status</p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={fetchEquipments}
            className="p-2 text-slate-500 hover:text-slate-700 bg-slate-50 hover:bg-slate-100 rounded-xl border border-slate-200 transition-all cursor-pointer"
            title="Refresh"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-all shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Register Equipment</span>
          </button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="flex items-center justify-between gap-3 bg-slate-50/60 p-3 rounded-xl border border-slate-200">
        <div className="relative w-full sm:w-96">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search equipment name, serial number, type..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-200 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
          />
        </div>
        <div className="text-xs text-slate-500 font-medium">
          Total Instruments: <span className="font-bold text-slate-800">{filtered.length}</span>
        </div>
      </div>

      {/* Equipment Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {loading ? (
          <div className="col-span-full py-12 text-center text-slate-400 font-medium">
            Loading equipment records...
          </div>
        ) : filtered.length === 0 ? (
          <div className="col-span-full py-12 text-center text-slate-400 font-medium">
            No equipment found matching criteria.
          </div>
        ) : (
          filtered.map((eq) => (
            <div key={eq.id} className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs hover:border-slate-300 transition-all flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-xs font-bold text-slate-900 leading-snug">{eq.name}</h3>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                    eq.status === 'CALIBRATED'
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-amber-50 text-amber-700 border border-amber-200'
                  }`}>
                    {eq.status}
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 font-mono mt-1">Serial: {eq.serial_no}</p>
                <p className="text-[11px] text-slate-600 mt-0.5">{eq.equipment_type}</p>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px]">
                <div className="flex items-center gap-1.5 text-slate-500">
                  <Calendar className="w-3.5 h-3.5 text-slate-400" />
                  <span>Cal. Due: <strong className="text-slate-800">{eq.calibration_due_date || 'N/A'}</strong></span>
                </div>
                <button
                  onClick={() => onNavigateTab?.('qms-calibration')}
                  className="text-blue-600 hover:text-blue-800 font-bold hover:underline cursor-pointer"
                >
                  Metrology History &rarr;
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Add Modal */}
      {showAddModal && (
        <ModalOverlay label="Register Equipment" onClose={() => setShowAddModal(false)}>
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full overflow-hidden">
            <div className="flex items-center justify-between p-4 border-b border-slate-100 bg-slate-50/50">
              <div className="flex items-center gap-2">
                <Wrench className="w-4 h-4 text-blue-600" />
                <h3 className="text-sm font-bold text-slate-900">Register Instrument or Machine</h3>
              </div>
              <button
                onClick={() => setShowAddModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block text-slate-700 font-semibold mb-1">Equipment / Instrument Name *</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. HPLC-05 (Waters Alliance e2695)"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Serial / Asset Number *</label>
                <input
                  type="text"
                  required
                  value={formData.serial_no}
                  onChange={(e) => setFormData({ ...formData, serial_no: e.target.value })}
                  placeholder="e.g. WAT-HPLC-9942"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 font-mono"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Equipment Type</label>
                <input
                  type="text"
                  value={formData.equipment_type}
                  onChange={(e) => setFormData({ ...formData, equipment_type: e.target.value })}
                  placeholder="e.g. High Performance Liquid Chromatograph"
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-semibold mb-1">Next Calibration Due Date</label>
                <input
                  type="date"
                  value={formData.calibration_due_date}
                  onChange={(e) => setFormData({ ...formData, calibration_due_date: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-3.5 py-2 text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 text-white bg-blue-600 hover:bg-blue-700 rounded-xl font-bold transition-all shadow-xs cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? 'Registering...' : 'Save Equipment'}
                </button>
              </div>
            </form>
          </div>
        </ModalOverlay>
      )}
    </div>
  );
};


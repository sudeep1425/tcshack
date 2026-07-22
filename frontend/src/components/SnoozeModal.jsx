import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Clock, X, Check } from 'lucide-react';

export default function SnoozeModal({ alert, isOpen, onClose, onSnoozeConfirm }) {
  const [selectedPreset, setSelectedPreset] = useState(30);
  const [customMinutes, setCustomMinutes] = useState('');
  const [snoozedBy, setSnoozedBy] = useState('Operator');
  const [loading, setLoading] = useState(false);

  if (!isOpen || !alert) return null;

  const presets = [
    { label: '30 Minutes', value: 30 },
    { label: '2 Hours', value: 120 },
    { label: '4 Hours', value: 240 },
    { label: '24 Hours', value: 1440 },
  ];

  const handleConfirm = async () => {
    const mins = customMinutes ? parseInt(customMinutes, 10) : selectedPreset;
    if (!mins || mins <= 0) return;

    setLoading(true);
    await onSnoozeConfirm(alert.id, mins, snoozedBy);
    setLoading(false);
    onClose();
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-2xl overflow-hidden text-slate-900"
        >
          {/* Header */}
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
            <div className="flex items-center gap-2 text-sky-700 font-bold">
              <Clock className="w-5 h-5 text-sky-600" />
              <span>Snooze Alert #{alert.id}</span>
            </div>
            <button
              onClick={onClose}
              className="text-slate-400 hover:text-slate-600 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body */}
          <div className="p-6 space-y-5">
            <div>
              <p className="text-xs text-slate-500 uppercase tracking-wider font-mono font-semibold">Target Alert</p>
              <p className="text-slate-800 font-semibold mt-1">
                {alert.alert_type} alert on <span className="text-sky-700 font-bold">{alert.service_name}</span> ({alert.severity_label})
              </p>
            </div>

            {/* Presets */}
            <div>
              <label className="block text-xs font-mono text-slate-500 uppercase tracking-wider mb-2 font-semibold">
                Snooze Duration
              </label>
              <div className="grid grid-cols-2 gap-2">
                {presets.map((preset) => (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() => {
                      setSelectedPreset(preset.value);
                      setCustomMinutes('');
                    }}
                    className={`px-3 py-2.5 text-xs font-semibold rounded-lg border transition-all flex items-center justify-between ${
                      selectedPreset === preset.value && !customMinutes
                        ? 'bg-sky-50 border-sky-300 text-sky-800 shadow-sm'
                        : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span>{preset.label}</span>
                    {selectedPreset === preset.value && !customMinutes && (
                      <Check className="w-3.5 h-3.5 text-sky-600" />
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Custom Minutes */}
            <div>
              <label className="block text-xs font-mono text-slate-500 uppercase tracking-wider mb-1 font-semibold">
                Or Custom Minutes
              </label>
              <input
                type="number"
                min="1"
                max="10080"
                placeholder="e.g. 45"
                value={customMinutes}
                onChange={(e) => setCustomMinutes(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 text-slate-900 text-sm rounded-lg px-3 py-2 focus:outline-none focus:border-sky-500 transition-colors"
              />
            </div>

            {/* Snoozed By */}
            <div>
              <label className="block text-xs font-mono text-slate-500 uppercase tracking-wider mb-1 font-semibold">
                Snoozed By
              </label>
              <input
                type="text"
                value={snoozedBy}
                onChange={(e) => setSnoozedBy(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 text-slate-900 text-sm rounded-lg px-3 py-2 focus:outline-none focus:border-sky-500 transition-colors"
              />
            </div>
          </div>

          {/* Footer */}
          <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 flex items-center justify-end gap-3">
            <button
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleConfirm}
              disabled={loading}
              className="px-4 py-2 text-xs font-bold bg-sky-600 hover:bg-sky-500 text-white rounded-lg transition-all shadow-md flex items-center gap-2"
            >
              <Clock className="w-4 h-4" />
              <span>{loading ? 'Snoozing...' : 'Confirm Snooze'}</span>
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}

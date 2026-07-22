import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { SlidersHorizontal, X, Save, RotateCcw, Info } from 'lucide-react';

export default function SettingsPanel({ isOpen, onClose, apiBase, onWeightsSaved, showToast }) {
  const [impactWeight, setImpactWeight] = useState(0.40);
  const [urgencyWeight, setUrgencyWeight] = useState(0.35);
  const [corrWeight, setCorrWeight] = useState(0.25);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [simImpact, setSimImpact] = useState(85);
  const [simUrgency, setSimUrgency] = useState(70);
  const [simCorr, setSimCorr] = useState(60);

  useEffect(() => {
    if (isOpen) {
      fetchWeights();
    }
  }, [isOpen]);

  const fetchWeights = async () => {
    setLoading(true);
    try {
      const res = await fetch(`${apiBase}/config/scoring-weights`);
      if (res.ok) {
        const data = await res.json();
        setImpactWeight(data.impact_weight);
        setUrgencyWeight(data.urgency_weight);
        setCorrWeight(data.correlation_weight);
      }
    } catch (err) {
      console.error("Error loading scoring weights:", err);
    } finally {
      setLoading(false);
    }
  };

  const normalizeAndSet = (changed, val) => {
    val = Math.max(0, Math.min(1.0, val));
    const remaining = 1.0 - val;

    if (changed === 'impact') {
      const currentOthers = urgencyWeight + corrWeight;
      if (currentOthers > 0) {
        setImpactWeight(val);
        setUrgencyWeight((urgencyWeight / currentOthers) * remaining);
        setCorrWeight((corrWeight / currentOthers) * remaining);
      } else {
        setImpactWeight(val);
        setUrgencyWeight(remaining / 2);
        setCorrWeight(remaining / 2);
      }
    } else if (changed === 'urgency') {
      const currentOthers = impactWeight + corrWeight;
      if (currentOthers > 0) {
        setUrgencyWeight(val);
        setImpactWeight((impactWeight / currentOthers) * remaining);
        setCorrWeight((corrWeight / currentOthers) * remaining);
      } else {
        setUrgencyWeight(val);
        setImpactWeight(remaining / 2);
        setCorrWeight(remaining / 2);
      }
    } else if (changed === 'corr') {
      const currentOthers = impactWeight + urgencyWeight;
      if (currentOthers > 0) {
        setCorrWeight(val);
        setImpactWeight((impactWeight / currentOthers) * remaining);
        setUrgencyWeight((urgencyWeight / currentOthers) * remaining);
      } else {
        setCorrWeight(val);
        setImpactWeight(remaining / 2);
        setUrgencyWeight(remaining / 2);
      }
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch(`${apiBase}/config/scoring-weights`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          impact_weight: impactWeight,
          urgency_weight: urgencyWeight,
          correlation_weight: corrWeight
        })
      });
      if (res.ok) {
        const updated = await res.json();
        showToast("Scoring weights saved! Alerts re-scored.", "success");
        if (onWeightsSaved) onWeightsSaved(updated);
        onClose();
      } else {
        showToast("Failed to save scoring weights", "error");
      }
    } catch (err) {
      console.error("Save error:", err);
      showToast("Network error saving weights", "error");
    } finally {
      setSaving(false);
    }
  };

  const resetDefaults = () => {
    setImpactWeight(0.40);
    setUrgencyWeight(0.35);
    setCorrWeight(0.25);
  };

  const previewScore = Math.round(
    (simImpact * impactWeight) +
    (simUrgency * urgencyWeight) +
    (simCorr * corrWeight)
  );

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 overflow-hidden bg-slate-900/30 backdrop-blur-sm flex justify-end">
        <motion.div
          initial={{ x: '100%' }}
          animate={{ x: 0 }}
          exit={{ x: '100%' }}
          transition={{ type: 'spring', damping: 25, stiffness: 200 }}
          className="w-full max-w-md bg-white border-l border-slate-200 h-full flex flex-col shadow-2xl text-slate-900"
        >
          {/* Header */}
          <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50">
            <div className="flex items-center gap-2 text-sky-700 font-bold">
              <SlidersHorizontal className="w-5 h-5 text-sky-600" />
              <span>Scoring Engine Configuration</span>
            </div>
            <button
              onClick={onClose}
              className="text-slate-400 hover:text-slate-600 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            <div className="bg-sky-50 border border-sky-200 rounded-lg p-3.5 flex items-start gap-3">
              <Info className="w-5 h-5 text-sky-600 shrink-0 mt-0.5" />
              <p className="text-xs text-sky-900 leading-relaxed font-medium">
                Adjust scoring weights below. Weights automatically normalize to sum to 1.00 (100%). Saving will re-score all active alerts.
              </p>
            </div>

            {/* Sliders */}
            <div className="space-y-5">
              <div>
                <div className="flex justify-between text-xs font-mono text-slate-700 mb-1.5 font-semibold">
                  <span className="text-rose-700">Impact Weight</span>
                  <span>{(impactWeight * 100).toFixed(0)}% ({impactWeight.toFixed(2)})</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.01"
                  value={impactWeight}
                  onChange={(e) => normalizeAndSet('impact', parseFloat(e.target.value))}
                  className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-rose-600"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-mono text-slate-700 mb-1.5 font-semibold">
                  <span className="text-amber-700">Urgency Weight</span>
                  <span>{(urgencyWeight * 100).toFixed(0)}% ({urgencyWeight.toFixed(2)})</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.01"
                  value={urgencyWeight}
                  onChange={(e) => normalizeAndSet('urgency', parseFloat(e.target.value))}
                  className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-amber-600"
                />
              </div>

              <div>
                <div className="flex justify-between text-xs font-mono text-slate-700 mb-1.5 font-semibold">
                  <span className="text-emerald-700">Historical Outage Weight</span>
                  <span>{(corrWeight * 100).toFixed(0)}% ({corrWeight.toFixed(2)})</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.01"
                  value={corrWeight}
                  onChange={(e) => normalizeAndSet('corr', parseFloat(e.target.value))}
                  className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-emerald-600"
                />
              </div>
            </div>

            <div className="flex items-center justify-between text-xs font-mono px-3.5 py-2 bg-slate-100 rounded-lg border border-slate-200 font-semibold">
              <span className="text-slate-600">Total Weight Sum:</span>
              <span className="text-sky-700 font-bold">
                {((impactWeight + urgencyWeight + corrWeight) * 100).toFixed(0)}%
              </span>
            </div>

            {/* Live Preview Simulator */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-mono text-slate-700 uppercase tracking-wider font-bold">
                  Live Score Preview
                </span>
                <span className={`text-lg font-bold font-mono px-2.5 py-0.5 rounded border ${
                  previewScore >= 75 ? 'bg-rose-100 text-rose-800 border-rose-300' :
                  previewScore >= 50 ? 'bg-amber-100 text-amber-800 border-amber-300' :
                  'bg-emerald-100 text-emerald-800 border-emerald-300'
                }`}>
                  {previewScore} / 100
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[10px] font-mono text-slate-500 font-semibold mb-1">Impact Score</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={simImpact}
                    onChange={(e) => setSimImpact(Number(e.target.value))}
                    className="w-full bg-white border border-slate-300 rounded text-xs px-2 py-1 text-slate-900 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono text-slate-500 font-semibold mb-1">Urgency Score</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={simUrgency}
                    onChange={(e) => setSimUrgency(Number(e.target.value))}
                    className="w-full bg-white border border-slate-300 rounded text-xs px-2 py-1 text-slate-900 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono text-slate-500 font-semibold mb-1">Hist Weight</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={simCorr}
                    onChange={(e) => setSimCorr(Number(e.target.value))}
                    className="w-full bg-white border border-slate-300 rounded text-xs px-2 py-1 text-slate-900 font-mono"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 flex items-center justify-between gap-3">
            <button
              onClick={resetDefaults}
              className="px-3 py-2 text-xs text-slate-500 hover:text-slate-800 font-semibold transition-colors flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
            <div className="flex items-center gap-2">
              <button
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-slate-500 hover:text-slate-800"
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="px-4 py-2 text-xs font-bold bg-sky-600 hover:bg-sky-500 text-white rounded-lg transition-all shadow-md flex items-center gap-2"
              >
                <Save className="w-4 h-4" />
                <span>{saving ? 'Saving...' : 'Save & Re-score'}</span>
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}

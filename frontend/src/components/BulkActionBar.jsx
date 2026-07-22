import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CheckCircle2, CheckSquare, Clock, ShieldOff, X } from 'lucide-react';

export default function BulkActionBar({ selectedCount, onBulkAction, onClearSelection }) {
  if (selectedCount <= 0) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ y: 50, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 50, opacity: 0 }}
        className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 bg-white/95 border border-slate-300 backdrop-blur-md rounded-2xl shadow-2xl px-5 py-3 flex items-center gap-4 text-slate-800"
      >
        <div className="flex items-center gap-2">
          <span className="bg-sky-600 text-white text-xs font-bold font-mono px-2.5 py-0.5 rounded-full shadow-sm">
            {selectedCount}
          </span>
          <span className="text-xs font-bold text-slate-700">Selected</span>
        </div>

        <div className="h-4 w-px bg-slate-300" />

        <div className="flex items-center gap-2">
          <button
            onClick={() => onBulkAction('acknowledge')}
            className="px-3 py-1.5 text-xs font-semibold bg-amber-50 border border-amber-200 text-amber-800 hover:bg-amber-100 rounded-lg transition-all flex items-center gap-1.5"
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-amber-600" />
            <span>Acknowledge All</span>
          </button>

          <button
            onClick={() => onBulkAction('resolve')}
            className="px-3 py-1.5 text-xs font-semibold bg-emerald-50 border border-emerald-200 text-emerald-800 hover:bg-emerald-100 rounded-lg transition-all flex items-center gap-1.5"
          >
            <CheckSquare className="w-3.5 h-3.5 text-emerald-600" />
            <span>Resolve All</span>
          </button>

          <button
            onClick={() => onBulkAction('snooze', 30)}
            className="px-3 py-1.5 text-xs font-semibold bg-sky-50 border border-sky-200 text-sky-800 hover:bg-sky-100 rounded-lg transition-all flex items-center gap-1.5"
          >
            <Clock className="w-3.5 h-3.5 text-sky-600" />
            <span>Snooze All (30m)</span>
          </button>

          <button
            onClick={() => onBulkAction('suppress')}
            className="px-3 py-1.5 text-xs font-semibold bg-rose-50 border border-rose-200 text-rose-800 hover:bg-rose-100 rounded-lg transition-all flex items-center gap-1.5"
          >
            <ShieldOff className="w-3.5 h-3.5 text-rose-600" />
            <span>Suppress All</span>
          </button>
        </div>

        <div className="h-4 w-px bg-slate-300" />

        <button
          onClick={onClearSelection}
          className="text-xs text-slate-500 hover:text-slate-800 font-semibold transition-colors flex items-center gap-1"
        >
          <X className="w-3.5 h-3.5" />
          <span>Clear</span>
        </button>
      </motion.div>
    </AnimatePresence>
  );
}

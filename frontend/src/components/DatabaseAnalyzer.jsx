import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Database, UploadCloud, FileText, CheckCircle2, AlertTriangle,
  Layers, Table, Sparkles, ArrowRight, Download, RefreshCw,
  FileSpreadsheet, ShieldAlert, Check, Server
} from 'lucide-react';

export default function DatabaseAnalyzer({ apiBase, onIngestSuccess, showToast }) {
  const [file, setFile] = useState(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisData, setAnalysisData] = useState(null);
  const [selectedRows, setSelectedRows] = useState([]);
  const [ingesting, setIngesting] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);

  const fileInputRef = useRef(null);

  // File Upload Handler
  const handleFileUpload = async (uploadFile) => {
    if (!uploadFile) return;
    setFile(uploadFile);
    setAnalyzing(true);
    setAnalysisData(null);
    setSelectedRows([]);

    const formData = new FormData();
    formData.append("file", uploadFile);

    try {
      const res = await fetch(`${apiBase}/database/upload`, {
        method: "POST",
        body: formData,
      });

      if (!res.ok) {
        throw new Error("Failed to analyze database file");
      }

      const data = await res.json();
      setAnalysisData(data);
      // Select all records by default
      if (data.parsed_records) {
        setSelectedRows(data.parsed_records.map((_, i) => i));
      }
      showToast?.(`Successfully analyzed database file: ${uploadFile.name}`, "success");
    } catch (err) {
      console.error("Error analyzing database:", err);
      showToast?.(`Error analyzing file: ${err.message}`, "error");
    } finally {
      setAnalyzing(false);
    }
  };

  // Load Sample Database File
  const handleLoadSample = async () => {
    setAnalyzing(true);
    setAnalysisData(null);
    setSelectedRows([]);

    try {
      const sampleRes = await fetch(`${apiBase}/database/sample`);
      const blob = await sampleRes.blob();
      const sampleFile = new File([blob], "sample_incidents.db", { type: "application/octet-stream" });
      setFile(sampleFile);

      const formData = new FormData();
      formData.append("file", sampleFile);

      const res = await fetch(`${apiBase}/database/upload`, {
        method: "POST",
        body: formData,
      });

      if (res.ok) {
        const data = await res.json();
        setAnalysisData(data);
        if (data.parsed_records) {
          setSelectedRows(data.parsed_records.map((_, i) => i));
        }
        showToast?.("Sample database file loaded & analyzed!", "success");
      }
    } catch (err) {
      console.error("Error loading sample database:", err);
      showToast?.("Failed to load sample database", "error");
    } finally {
      setAnalyzing(false);
    }
  };

  // Drag and Drop Events
  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragOver(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileUpload(e.dataTransfer.files[0]);
    }
  };

  // Toggle Row Selection
  const toggleRowSelection = (idx) => {
    if (selectedRows.includes(idx)) {
      setSelectedRows(selectedRows.filter((i) => i !== idx));
    } else {
      setSelectedRows([...selectedRows, idx]);
    }
  };

  const toggleSelectAll = () => {
    if (!analysisData || !analysisData.parsed_records) return;
    if (selectedRows.length === analysisData.parsed_records.length) {
      setSelectedRows([]);
    } else {
      setSelectedRows(analysisData.parsed_records.map((_, i) => i));
    }
  };

  // Ingest Selected Records to Queue
  const handleIngestSelected = async () => {
    if (!analysisData || selectedRows.length === 0) return;
    setIngesting(true);

    const recordsToIngest = selectedRows.map((i) => analysisData.parsed_records[i]);

    try {
      const res = await fetch(`${apiBase}/database/ingest-parsed`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ records: recordsToIngest }),
      });

      if (res.ok) {
        const result = await res.json();
        showToast?.(`Ingested ${result.count} records from database into active queue!`, "success");
        if (onIngestSuccess) onIngestSuccess();
      } else {
        showToast?.("Failed to ingest database records", "error");
      }
    } catch (err) {
      console.error("Ingest error:", err);
      showToast?.("Error during record ingestion", "error");
    } finally {
      setIngesting(false);
    }
  };

  const formatBytes = (bytes) => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="glass-panel p-6 rounded-2xl bg-white/70 backdrop-blur-lg border border-indigo-100 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-indigo-600 font-semibold mb-1">
            <Database className="w-5 h-5" />
            <span>Database File Inspector & AI Analyzer</span>
          </div>
          <h2 className="text-2xl font-bold text-slate-900">Upload & Inspect External Database Files</h2>
          <p className="text-slate-500 text-sm mt-1">
            Upload SQLite <code className="bg-slate-100 px-1.5 py-0.5 rounded text-indigo-700 font-mono">.db</code>, <code className="bg-slate-100 px-1.5 py-0.5 rounded text-indigo-700 font-mono">.sqlite</code>, <code className="bg-slate-100 px-1.5 py-0.5 rounded text-indigo-700 font-mono">.csv</code>, or <code className="bg-slate-100 px-1.5 py-0.5 rounded text-indigo-700 font-mono">.json</code> data files to parse schema structures, extract incident metrics, and trigger AI risk triage.
          </p>
        </div>

        <button
          onClick={handleLoadSample}
          disabled={analyzing}
          className="flex items-center gap-2 px-4 py-2.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 rounded-xl text-sm font-semibold transition-all border border-indigo-200/60 shadow-sm shrink-0"
        >
          <Sparkles className="w-4 h-4 text-indigo-600" />
          <span>Load Sample Database</span>
        </button>
      </div>

      {/* Upload Zone */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`glass-panel border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all ${
          isDragOver
            ? "border-indigo-500 bg-indigo-50/60 shadow-md scale-[1.01]"
            : "border-slate-300 hover:border-indigo-400 hover:bg-slate-50/50"
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".db,.sqlite,.sqlite3,.csv,.json,.sql"
          className="hidden"
          onChange={(e) => e.target.files && handleFileUpload(e.target.files[0])}
        />

        <div className="flex flex-col items-center justify-center space-y-3">
          <div className="p-4 bg-indigo-100/70 text-indigo-600 rounded-2xl">
            <UploadCloud className="w-8 h-8" />
          </div>
          <div>
            <p className="text-base font-semibold text-slate-800">
              Drag & Drop your database file here, or <span className="text-indigo-600 underline">browse</span>
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Supports SQLite Database (<code className="font-mono text-slate-700">.db, .sqlite</code>), CSV (<code className="font-mono text-slate-700">.csv</code>), JSON (<code className="font-mono text-slate-700">.json</code>), or SQL dumps up to 50MB
            </p>
          </div>
        </div>
      </div>

      {/* Loading Spinner */}
      {analyzing && (
        <div className="glass-panel p-8 rounded-2xl text-center space-y-3">
          <div className="inline-block animate-spin text-indigo-600">
            <RefreshCw className="w-8 h-8" />
          </div>
          <p className="text-slate-700 font-semibold">Inspecting Database File & Executing AI Analysis...</p>
          <p className="text-slate-400 text-xs">Reading schema tables, parsing records, and generating priority risk matrix</p>
        </div>
      )}

      {/* Analysis Results */}
      {analysisData && !analyzing && (
        <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} className="space-y-6">
          {/* Metadata Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="glass-panel p-4 rounded-xl border border-slate-200/80 bg-white/70">
              <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">File Metadata</span>
              <div className="flex items-center gap-2 mt-2">
                <FileSpreadsheet className="w-5 h-5 text-indigo-600 shrink-0" />
                <div className="truncate">
                  <p className="text-sm font-bold text-slate-800 truncate">{analysisData.filename}</p>
                  <p className="text-xs text-slate-500">{formatBytes(analysisData.file_size_bytes)} • {analysisData.file_type}</p>
                </div>
              </div>
            </div>

            <div className="glass-panel p-4 rounded-xl border border-slate-200/80 bg-white/70">
              <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">Database Tables</span>
              <div className="flex items-center gap-2 mt-2">
                <Table className="w-5 h-5 text-indigo-600 shrink-0" />
                <div>
                  <p className="text-sm font-bold text-slate-800">{analysisData.tables_count} Table(s)</p>
                  <p className="text-xs text-slate-500 truncate">{analysisData.table_names.join(", ")}</p>
                </div>
              </div>
            </div>

            <div className="glass-panel p-4 rounded-xl border border-slate-200/80 bg-white/70">
              <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">Total Records Parsed</span>
              <div className="flex items-center gap-2 mt-2">
                <Layers className="w-5 h-5 text-emerald-600 shrink-0" />
                <div>
                  <p className="text-sm font-bold text-slate-800">{analysisData.total_records} Rows</p>
                  <p className="text-xs text-slate-500">{analysisData.schema_fields.length} Column Fields Detected</p>
                </div>
              </div>
            </div>

            <div className="glass-panel p-4 rounded-xl border border-slate-200/80 bg-white/70">
              <span className="text-xs font-medium text-slate-400 uppercase tracking-wider">Risk Level</span>
              <div className="flex items-center gap-2 mt-2">
                <ShieldAlert className="w-5 h-5 text-rose-600 shrink-0" />
                <div>
                  <p className="text-sm font-bold text-slate-800">
                    {analysisData.risk_summary.CRITICAL} Critical / {analysisData.risk_summary.HIGH} High
                  </p>
                  <p className="text-xs text-rose-600 font-semibold">Priority Triage Recommended</p>
                </div>
              </div>
            </div>
          </div>

          {/* AI Insights Card */}
          <div className="glass-panel p-5 rounded-2xl bg-gradient-to-r from-indigo-900 to-slate-900 text-white shadow-md space-y-2">
            <div className="flex items-center gap-2 text-indigo-300 font-semibold text-xs uppercase tracking-wider">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span>AI Diagnostic Executive Summary</span>
            </div>
            <p className="text-slate-100 text-sm leading-relaxed font-normal">{analysisData.ai_insights}</p>
            <div className="flex flex-wrap items-center gap-2 pt-2 text-xs text-indigo-200">
              <span className="bg-indigo-800/60 border border-indigo-600/40 px-2.5 py-1 rounded-full">
                Columns: {analysisData.schema_fields.join(", ")}
              </span>
            </div>
          </div>

          {/* Parsed Data Table Section */}
          <div className="glass-panel rounded-2xl overflow-hidden border border-slate-200 shadow-sm bg-white/80">
            <div className="p-4 border-b border-slate-200 bg-slate-50/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-bold text-slate-800 text-base">Parsed Database Records</h3>
                <p className="text-xs text-slate-500">Select database items to ingest into active dashboard triage queue</p>
              </div>

              <div className="flex items-center gap-3">
                <span className="text-xs text-slate-600 font-medium">
                  {selectedRows.length} of {analysisData.parsed_records.length} Selected
                </span>

                <button
                  onClick={handleIngestSelected}
                  disabled={ingesting || selectedRows.length === 0}
                  className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl text-xs font-semibold shadow-sm transition-all"
                >
                  {ingesting ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <ArrowRight className="w-4 h-4" />
                  )}
                  <span>Ingest Selected to Dashboard</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100/80 text-slate-600 font-semibold border-b border-slate-200">
                    <th className="p-3 w-10 text-center">
                      <input
                        type="checkbox"
                        checked={selectedRows.length === analysisData.parsed_records.length}
                        onChange={toggleSelectAll}
                        className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                      />
                    </th>
                    <th className="p-3">Alert Type</th>
                    <th className="p-3">Target Service</th>
                    <th className="p-3">Metric Value</th>
                    <th className="p-3">Severity</th>
                    <th className="p-3">Predicted Risk</th>
                    <th className="p-3">Timestamp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {analysisData.parsed_records.map((item, idx) => (
                    <tr
                      key={idx}
                      onClick={() => toggleRowSelection(idx)}
                      className={`hover:bg-indigo-50/40 cursor-pointer transition-colors ${
                        selectedRows.includes(idx) ? "bg-indigo-50/30" : ""
                      }`}
                    >
                      <td className="p-3 text-center" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={selectedRows.includes(idx)}
                          onChange={() => toggleRowSelection(idx)}
                          className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                        />
                      </td>
                      <td className="p-3 font-semibold text-slate-800">{item.alert_type}</td>
                      <td className="p-3 font-mono text-slate-700">{item.service_name}</td>
                      <td className="p-3 font-mono text-slate-800">{item.metric_value}%</td>
                      <td className="p-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                            item.severity_label === "Critical"
                              ? "bg-rose-100 text-rose-700"
                              : item.severity_label === "High"
                              ? "bg-amber-100 text-amber-700"
                              : "bg-sky-100 text-sky-700"
                          }`}
                        >
                          {item.severity_label}
                        </span>
                      </td>
                      <td className="p-3">
                        <span
                          className={`font-bold ${
                            item.risk_level === "CRITICAL"
                              ? "text-rose-600"
                              : item.risk_level === "HIGH"
                              ? "text-amber-600"
                              : "text-slate-600"
                          }`}
                        >
                          {item.predicted_composite_score} ({item.risk_level})
                        </span>
                      </td>
                      <td className="p-3 text-slate-500 font-mono text-[11px]">{item.timestamp}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}

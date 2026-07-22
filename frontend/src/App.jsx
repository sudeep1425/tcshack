import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  XAxis, YAxis, Tooltip, ResponsiveContainer, AreaChart, Area, ReferenceLine
} from 'recharts';
import {
  Activity, ShieldAlert, CheckCircle2, Clock, TrendingUp,
  Search, Terminal, Bookmark, GitCommit, Settings, Upload, Map
} from 'lucide-react';

import AlertCard from './components/AlertCard';
import SnoozeModal from './components/SnoozeModal';
import SettingsPanel from './components/SettingsPanel';
import BulkActionBar from './components/BulkActionBar';
import ServiceDependencyGraph from './components/ServiceDependencyGraph';
import DatabaseAnalyzer from './components/DatabaseAnalyzer';

const API_BASE = "http://localhost:8000/api";
const WS_BASE = "ws://localhost:8000/ws/alerts";

export default function App() {
  const [activeViewMode, setActiveViewMode] = useState("dashboard"); // dashboard | analyzer | topology
  const [alerts, setAlerts] = useState([]);
  const [stats, setStats] = useState({
    alerts_triaged: 0,
    total_time_saved_minutes: 0,
    percentage_saved: 0,
    manual_triage_minutes_per_alert: 5.0,
    ai_triage_minutes_per_alert: 0.5
  });
  const [trends, setTrends] = useState([]);
  const [deployEvents, setDeployEvents] = useState([]);
  const [savedViews, setSavedViews] = useState([]);
  const [wsConnected, setWsConnected] = useState(false);
  const [toast, setToast] = useState(null);

  // Selection state for Bulk Actions
  const [selectedAlertIds, setSelectedAlertIds] = useState([]);

  // Modals & Panels state
  const [snoozeModalAlert, setSnoozeModalAlert] = useState(null);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [showSaveViewModal, setShowSaveViewModal] = useState(false);
  const [newViewName, setNewViewName] = useState('');

  // Simulation form state
  const [simType, setSimType] = useState("Database");
  const [simValue, setSimValue] = useState(98.5);
  const [simService, setSimService] = useState("auth-service");
  const [simSeverity, setSimSeverity] = useState("Critical");
  const [simulating, setSimulating] = useState(false);

  // Filter state
  const [filterStatus, setFilterStatus] = useState("open"); // open | acknowledged | resolved | snoozed
  const [filterSeverity, setFilterSeverity] = useState("");
  const [filterService, setFilterService] = useState("");
  const [filterType, setFilterType] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  const wsRef = useRef(null);

  // Fetch alerts list
  const fetchAlerts = async () => {
    try {
      const params = new URLSearchParams();
      if (filterStatus) params.append("status", filterStatus);
      if (filterSeverity) params.append("severity", filterSeverity);
      if (filterService) params.append("service", filterService);
      if (filterType) params.append("alert_type", filterType);

      const res = await fetch(`${API_BASE}/alerts?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setAlerts(data);
      }
    } catch (err) {
      console.error("Error fetching alerts:", err);
    }
  };

  // Fetch stats, trends & deploy events
  const fetchAuxData = async () => {
    try {
      const [resStats, resTrends, resDeploys, resViews] = await Promise.all([
        fetch(`${API_BASE}/stats/efficiency`),
        fetch(`${API_BASE}/stats/trends`),
        fetch(`${API_BASE}/events/deployments`),
        fetch(`${API_BASE}/views`)
      ]);
      if (resStats.ok) setStats(await resStats.json());
      if (resTrends.ok) setTrends(await resTrends.json());
      if (resDeploys.ok) setDeployEvents(await resDeploys.json());
      if (resViews.ok) setSavedViews(await resViews.json());
    } catch (err) {
      console.error("Error fetching auxiliary data:", err);
    }
  };

  const showToast = (message, type = "info") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  // WebSocket Connection
  const connectWebSocket = () => {
    const ws = new WebSocket(WS_BASE);
    wsRef.current = ws;

    ws.onopen = () => {
      setWsConnected(true);
      showToast("Real-time telemetry stream connected", "success");
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === "ALERT_ADDED") {
          showToast(`Ingested ${msg.alert.alert_type} alert on ${msg.alert.service_name}`, "warning");
          fetchAlerts();
          fetchAuxData();
        } else if (msg.type === "ALERT_STATUS_CHANGED") {
          showToast(`Alert #${msg.alert.id} status updated`, "info");
          fetchAlerts();
          fetchAuxData();
        } else if (msg.type === "BATCH_ADDED" || msg.type === "BATCH_UPDATED") {
          showToast(`Batch update applied`, "success");
          fetchAlerts();
          fetchAuxData();
        } else if (msg.type === "CONFIG_UPDATED") {
          showToast(`Scoring config updated — alerts re-scored`, "info");
          fetchAlerts();
        }
      } catch (e) {
        console.error("WebSocket message parse error:", e);
      }
    };

    ws.onclose = () => {
      setWsConnected(false);
      setTimeout(connectWebSocket, 5000);
    };
  };

  useEffect(() => {
    fetchAlerts();
    fetchAuxData();
    connectWebSocket();

    return () => {
      if (wsRef.current) wsRef.current.close();
    };
  }, [filterStatus, filterSeverity, filterService, filterType]);

  // Alert Handlers
  const handleSnoozeConfirm = async (alertId, durationMinutes, snoozedBy) => {
    try {
      const res = await fetch(`${API_BASE}/alerts/${alertId}/snooze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ duration_minutes: durationMinutes, snoozed_by: snoozedBy })
      });
      if (res.ok) {
        showToast(`Alert #${alertId} snoozed for ${durationMinutes} minutes`, "info");
        fetchAlerts();
      }
    } catch (err) {
      console.error("Snooze error:", err);
    }
  };

  const handleAssign = async (alertId, assignee) => {
    try {
      const res = await fetch(`${API_BASE}/alerts/${alertId}/assign`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assignee })
      });
      if (res.ok) {
        showToast(`Alert #${alertId} assigned to ${assignee}`, "success");
        fetchAlerts();
      }
    } catch (err) {
      console.error("Assign error:", err);
    }
  };

  const handleEscalate = async (alertId, target) => {
    try {
      const res = await fetch(`${API_BASE}/alerts/${alertId}/escalate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target })
      });
      if (res.ok) {
        showToast(`Alert #${alertId} escalated to ${target}`, "warning");
        fetchAlerts();
      }
    } catch (err) {
      console.error("Escalate error:", err);
    }
  };

  const handleStatusUpdate = async (alertId, newStatus) => {
    try {
      const res = await fetch(`${API_BASE}/alerts/${alertId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus })
      });
      if (res.ok) {
        showToast(`Alert #${alertId} marked as ${newStatus}`, "success");
        fetchAlerts();
        fetchAuxData();
      }
    } catch (err) {
      console.error("Status update error:", err);
    }
  };

  const handleCreateTicket = async (alertId) => {
    try {
      const res = await fetch(`${API_BASE}/alerts/${alertId}/create-ticket`, {
        method: "POST"
      });
      if (res.ok) {
        const ticket = await res.json();
        showToast(`Created ticket ${ticket.ticket_id} for Alert #${alertId}`, "success");
        fetchAlerts();
      }
    } catch (err) {
      console.error("Ticket error:", err);
    }
  };

  const handleRemediate = async (alertId, action) => {
    try {
      const res = await fetch(`${API_BASE}/alerts/${alertId}/remediate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action })
      });
      if (res.ok) {
        const data = await res.json();
        showToast(data.message, "success");
        fetchAlerts();
      }
    } catch (err) {
      console.error("Remediation error:", err);
    }
  };

  const handleBulkAction = async (action, durationMinutes) => {
    if (selectedAlertIds.length === 0) return;
    try {
      const res = await fetch(`${API_BASE}/alerts/bulk-action`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ids: selectedAlertIds,
          action,
          duration_minutes: durationMinutes || 30
        })
      });
      if (res.ok) {
        showToast(`Applied bulk action '${action}' to ${selectedAlertIds.length} alerts`, "success");
        setSelectedAlertIds([]);
        fetchAlerts();
        fetchAuxData();
      }
    } catch (err) {
      console.error("Bulk action error:", err);
    }
  };

  const handleSaveCurrentView = async () => {
    if (!newViewName) return;
    const filterObj = {
      status: filterStatus,
      severity: filterSeverity,
      service: filterService,
      alert_type: filterType
    };
    try {
      const res = await fetch(`${API_BASE}/views`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newViewName, filters: JSON.stringify(filterObj) })
      });
      if (res.ok) {
        showToast(`Saved filter view '${newViewName}'`, "success");
        setNewViewName('');
        setShowSaveViewModal(false);
        fetchAuxData();
      }
    } catch (err) {
      console.error("Save view error:", err);
    }
  };

  const applySavedView = (view) => {
    try {
      const filters = JSON.parse(view.filters);
      if (filters.status !== undefined) setFilterStatus(filters.status);
      if (filters.severity !== undefined) setFilterSeverity(filters.severity);
      if (filters.service !== undefined) setFilterService(filters.service);
      if (filters.alert_type !== undefined) setFilterType(filters.alert_type);
      showToast(`Applied view: ${view.name}`, "info");
    } catch (err) {
      console.error("Error applying view filters:", err);
    }
  };

  const submitSimulation = async (e) => {
    e.preventDefault();
    setSimulating(true);
    try {
      const res = await fetch(`${API_BASE}/alerts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          alert_type: simType,
          metric_value: parseFloat(simValue),
          service_name: simService,
          severity_label: simSeverity
        })
      });
      if (res.ok) {
        showToast(`Alert created and scored!`, "success");
        fetchAlerts();
      }
    } catch (err) {
      console.error("Simulation error:", err);
    } finally {
      setSimulating(false);
    }
  };

  const filteredAlerts = alerts.filter(a => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      a.service_name.toLowerCase().includes(query) ||
      a.alert_type.toLowerCase().includes(query)
    );
  });

  const toggleSelectAlert = (id) => {
    if (selectedAlertIds.includes(id)) {
      setSelectedAlertIds(selectedAlertIds.filter(i => i !== id));
    } else {
      setSelectedAlertIds([...selectedAlertIds, id]);
    }
  };

  const selectAllFiltered = () => {
    if (selectedAlertIds.length === filteredAlerts.length) {
      setSelectedAlertIds([]);
    } else {
      setSelectedAlertIds(filteredAlerts.map(a => a.id));
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans flex flex-col">
      {/* Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className={`fixed top-4 right-4 z-50 px-4 py-3 rounded-xl shadow-xl border text-xs font-bold flex items-center gap-2.5 backdrop-blur-md ${toast.type === "success" ? "bg-emerald-50 text-emerald-900 border-emerald-300" :
                toast.type === "warning" ? "bg-amber-50 text-amber-900 border-amber-300" :
                  "bg-sky-50 text-sky-900 border-sky-300"
              }`}
          >
            <Activity className="w-4 h-4 shrink-0 text-sky-600" />
            <span>{toast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header Bar */}
      <header className="border-b border-slate-200 bg-white/90 backdrop-blur-md px-6 py-4 flex items-center justify-between sticky top-0 z-30 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-sky-100 border border-sky-200 text-sky-700">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-lg font-extrabold tracking-tight bg-gradient-to-r from-sky-700 to-indigo-700 bg-clip-text text-transparent">
              Alert Intelligence Platform
            </h1>
            <p className="text-xs text-slate-500 font-mono font-medium">
              AI Scoring & Analytics Dashboard
            </p>
          </div>
        </div>

        {/* Navigation Mode Switcher & Tools */}
        <div className="flex items-center gap-3">
          <div className="bg-slate-100 p-1 rounded-xl border border-slate-200 flex items-center gap-1">
            <button
              onClick={() => setActiveViewMode("dashboard")}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 ${activeViewMode === "dashboard"
                  ? "bg-white text-sky-900 shadow-sm border border-slate-200"
                  : "text-slate-600 hover:text-slate-900"
                }`}
            >
              <Activity className="w-3.5 h-3.5 text-sky-600" />
              <span>Alert Queue</span>
            </button>

            <button
              onClick={() => setActiveViewMode("topology")}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 ${activeViewMode === "topology"
                  ? "bg-white text-sky-900 shadow-sm border border-slate-200"
                  : "text-slate-600 hover:text-slate-900"
                }`}
            >
              <Map className="w-3.5 h-3.5 text-sky-600" />
              <span>Dependency Graph</span>
            </button>

            <button
              onClick={() => setActiveViewMode("analyzer")}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-1.5 ${activeViewMode === "analyzer"
                  ? "bg-white text-sky-900 shadow-sm border border-slate-200"
                  : "text-slate-600 hover:text-slate-900"
                }`}
            >
              <Upload className="w-3.5 h-3.5 text-sky-600" />
              <span>Database Analyzer</span>
            </button>
          </div>

          {/* WebSocket Status pill */}
          <div className={`px-2.5 py-1 rounded-full border text-[11px] font-mono font-semibold flex items-center gap-1.5 ${wsConnected
              ? "bg-emerald-50 text-emerald-800 border-emerald-300"
              : "bg-amber-50 text-amber-800 border-amber-300 animate-pulse"
            }`}>
            <div className={`w-2 h-2 rounded-full ${wsConnected ? "bg-emerald-500" : "bg-amber-500"}`} />
            <span>{wsConnected ? "LIVE TELEMETRY" : "CONNECTING..."}</span>
          </div>

          {/* Settings Config Button */}
          <button
            onClick={() => setIsSettingsOpen(true)}
            className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-slate-700 hover:text-sky-700 transition-colors shadow-sm"
            title="Scoring Weights Settings"
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Main Body */}
      <main className="flex-1 p-6 max-w-[1600px] w-full mx-auto space-y-6">
        {activeViewMode === "analyzer" && (
          <DatabaseAnalyzer apiBase={API_BASE} showToast={showToast} />
        )}

        {activeViewMode === "topology" && (
          <ServiceDependencyGraph
            alerts={alerts}
            selectedService={filterService}
            onSelectService={(service) => {
              setFilterService(service);
              setActiveViewMode("dashboard");
            }}
          />
        )}

        {activeViewMode === "dashboard" && (
          <>
            {/* KPI Cards Row */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between shadow-sm">
                <div>
                  <p className="text-[11px] font-mono uppercase tracking-wider text-slate-500 font-bold">Triaged Alerts</p>
                  <p className="text-2xl font-extrabold text-slate-900 mt-0.5">{stats.alerts_triaged}</p>
                </div>
                <div className="p-3 rounded-lg bg-sky-50 border border-sky-200 text-sky-600">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between shadow-sm">
                <div>
                  <p className="text-[11px] font-mono uppercase tracking-wider text-slate-500 font-bold">Triage Speed</p>
                  <p className="text-2xl font-extrabold text-emerald-700 mt-0.5">{stats.ai_triage_minutes_per_alert}m / alert</p>
                  <p className="text-[10px] text-slate-500 font-medium">vs {stats.manual_triage_minutes_per_alert}m manual</p>
                </div>
                <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-600">
                  <Clock className="w-5 h-5" />
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between shadow-sm">
                <div>
                  <p className="text-[11px] font-mono uppercase tracking-wider text-slate-500 font-bold">SRE Hours Saved</p>
                  <p className="text-2xl font-extrabold text-indigo-700 mt-0.5">
                    {Math.round(stats.total_time_saved_minutes)} mins
                  </p>
                  <p className="text-[10px] text-slate-500 font-medium">({stats.percentage_saved.toFixed(0)}% gain)</p>
                </div>
                <div className="p-3 rounded-lg bg-indigo-50 border border-indigo-200 text-indigo-600">
                  <TrendingUp className="w-5 h-5" />
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between shadow-sm">
                <div>
                  <p className="text-[11px] font-mono uppercase tracking-wider text-slate-500 font-bold">Deploy Events (24h)</p>
                  <p className="text-2xl font-extrabold text-amber-700 mt-0.5">{deployEvents.length}</p>
                  <p className="text-[10px] text-slate-500 font-medium">Recorded telemetry commits</p>
                </div>
                <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-600">
                  <GitCommit className="w-5 h-5" />
                </div>
              </div>
            </div>

            {/* Main Content Layout */}
            <div className="grid grid-cols-1 xl:grid-cols-4 gap-6">
              <div className="xl:col-span-3 space-y-4">
                {/* Status Tabs & Saved Views Bar */}
                <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3 shadow-sm">
                  {/* Status Tabs matching exact status colors */}
                  <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg border border-slate-200">
                    {[
                      { id: 'open', label: 'Open', activeBg: 'bg-sky-600 text-white' },
                      { id: 'acknowledged', label: 'Acknowledged', activeBg: 'bg-amber-600 text-white' },
                      { id: 'resolved', label: 'Resolved', activeBg: 'bg-emerald-600 text-white' },
                      { id: 'snoozed', label: 'Snoozed ⏰', activeBg: 'bg-purple-600 text-white' }
                    ].map((tab) => (
                      <button
                        key={tab.id}
                        onClick={() => setFilterStatus(tab.id)}
                        className={`px-3 py-1.5 text-xs font-bold rounded-md transition-all ${filterStatus === tab.id
                            ? `${tab.activeBg} shadow-sm`
                            : 'text-slate-600 hover:text-slate-900'
                          }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    {savedViews.length > 0 && (
                      <div className="relative">
                        <select
                          onChange={(e) => {
                            const view = savedViews.find(v => v.id === Number(e.target.value));
                            if (view) applySavedView(view);
                          }}
                          defaultValue=""
                          className="bg-slate-50 border border-slate-300 text-slate-800 text-xs rounded-lg px-2.5 py-1.5 font-mono font-semibold focus:outline-none"
                        >
                          <option value="" disabled>Load Saved View...</option>
                          {savedViews.map((v) => (
                            <option key={v.id} value={v.id}>{v.name}</option>
                          ))}
                        </select>
                      </div>
                    )}

                    <button
                      onClick={() => setShowSaveViewModal(true)}
                      className="px-3 py-1.5 text-xs font-mono font-semibold bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-700 rounded-lg flex items-center gap-1.5 transition-colors"
                    >
                      <Bookmark className="w-3.5 h-3.5 text-amber-600" />
                      <span>Save Filter</span>
                    </button>
                  </div>
                </div>

                {/* Filters & Search Row */}
                <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3 shadow-sm">
                  <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                    <Search className="w-4 h-4 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Search alerts by service or type..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="bg-transparent border-none text-slate-900 text-xs placeholder-slate-400 focus:outline-none w-full font-mono"
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      value={filterSeverity}
                      onChange={(e) => setFilterSeverity(e.target.value)}
                      className="bg-slate-50 border border-slate-300 text-slate-800 text-xs rounded-lg px-2.5 py-1.5 font-mono font-medium"
                    >
                      <option value="">All Severities</option>
                      <option value="Critical">Critical</option>
                      <option value="High">High</option>
                      <option value="Medium">Medium</option>
                      <option value="Low">Low</option>
                    </select>

                    <select
                      value={filterType}
                      onChange={(e) => setFilterType(e.target.value)}
                      className="bg-slate-50 border border-slate-300 text-slate-800 text-xs rounded-lg px-2.5 py-1.5 font-mono font-medium"
                    >
                      <option value="">All Types</option>
                      <option value="Database">Database</option>
                      <option value="CPU">CPU</option>
                      <option value="Memory">Memory</option>
                      <option value="Disk">Disk</option>
                      <option value="API">API</option>
                      <option value="Network">Network</option>
                    </select>

                    <button
                      onClick={selectAllFiltered}
                      className="px-2.5 py-1.5 text-xs font-mono font-semibold bg-slate-100 hover:bg-slate-200 border border-slate-300 text-slate-700 rounded-lg"
                    >
                      {selectedAlertIds.length === filteredAlerts.length && filteredAlerts.length > 0 ? "Deselect All" : "Select All"}
                    </button>
                  </div>
                </div>

                {/* Alerts List */}
                <div className="space-y-3">
                  {filteredAlerts.length === 0 ? (
                    <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-slate-500 font-mono text-xs shadow-sm">
                      No alerts match the active filter parameters.
                    </div>
                  ) : (
                    filteredAlerts.map((alert) => (
                      <AlertCard
                        key={alert.id}
                        alert={alert}
                        isSelected={selectedAlertIds.includes(alert.id)}
                        onToggleSelect={() => toggleSelectAlert(alert.id)}
                        onOpenSnoozeModal={(a) => setSnoozeModalAlert(a)}
                        onAssign={handleAssign}
                        onEscalate={handleEscalate}
                        onCreateTicket={handleCreateTicket}
                        onRemediate={handleRemediate}
                        onUpdateStatus={handleStatusUpdate}
                      />
                    ))
                  )}
                </div>
              </div>

              {/* Right Column: Simulation Form & Trend Chart */}
              <div className="space-y-6">
                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4 shadow-sm">
                  <div className="flex items-center gap-2 text-sky-800 font-bold text-sm border-b border-slate-100 pb-2">
                    <Terminal className="w-4 h-4 text-sky-600" />
                    <span>Simulate Telemetry Alert</span>
                  </div>

                  <form onSubmit={submitSimulation} className="space-y-3">
                    <div>
                      <label className="block text-[10px] font-mono text-slate-500 uppercase tracking-wider mb-1 font-bold">
                        Alert Type
                      </label>
                      <select
                        value={simType}
                        onChange={(e) => setSimType(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-300 text-slate-900 text-xs rounded-lg px-3 py-2 font-mono font-medium"
                      >
                        <option value="Database">Database</option>
                        <option value="CPU">CPU</option>
                        <option value="Memory">Memory</option>
                        <option value="Disk">Disk</option>
                        <option value="API">API</option>
                        <option value="Network">Network</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[10px] font-mono text-slate-500 uppercase tracking-wider mb-1 font-bold">
                        Target Service
                      </label>
                      <select
                        value={simService}
                        onChange={(e) => setSimService(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-300 text-slate-900 text-xs rounded-lg px-3 py-2 font-mono font-medium"
                      >
                        <option value="auth-service">auth-service</option>
                        <option value="payment-service">payment-service</option>
                        <option value="order-service">order-service</option>
                        <option value="inventory-service">inventory-service</option>
                        <option value="recommendation-service">recommendation-service</option>
                        <option value="notification-service">notification-service</option>
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[10px] font-mono text-slate-500 uppercase tracking-wider mb-1 font-bold">
                          Metric Value
                        </label>
                        <input
                          type="number"
                          step="0.1"
                          value={simValue}
                          onChange={(e) => setSimValue(e.target.value)}
                          className="w-full bg-slate-50 border border-slate-300 text-slate-900 text-xs rounded-lg px-3 py-2 font-mono font-medium"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] font-mono text-slate-500 uppercase tracking-wider mb-1 font-bold">
                          Severity
                        </label>
                        <select
                          value={simSeverity}
                          onChange={(e) => setSimSeverity(e.target.value)}
                          className="w-full bg-slate-50 border border-slate-300 text-slate-900 text-xs rounded-lg px-3 py-2 font-mono font-medium"
                        >
                          <option value="Critical">Critical</option>
                          <option value="High">High</option>
                          <option value="Medium">Medium</option>
                          <option value="Low">Low</option>
                        </select>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={simulating}
                      className="w-full mt-2 py-2 bg-sky-600 hover:bg-sky-500 text-white font-bold text-xs rounded-lg transition-all shadow-md flex items-center justify-center gap-2"
                    >
                      <Terminal className="w-3.5 h-3.5" />
                      <span>{simulating ? "Scoring Alert..." : "Inject Telemetry Alert"}</span>
                    </button>
                  </form>
                </div>

                {/* 24h Trend Chart with Matching Colors */}
                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 shadow-sm">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <div className="flex items-center gap-2 text-indigo-800 font-bold text-sm">
                      <Activity className="w-4 h-4 text-indigo-600" />
                      <span>Alert Volume Trend (24h)</span>
                    </div>
                    <div className="flex items-center gap-3 text-[10px] font-bold">
                      <span className="flex items-center gap-1 text-purple-700">
                        <span className="w-2 h-2 rounded bg-purple-600" /> Database
                      </span>
                      <span className="flex items-center gap-1 text-sky-700">
                        <span className="w-2 h-2 rounded bg-sky-600" /> CPU
                      </span>
                    </div>
                  </div>

                  <div className="h-48 w-full">
                    {trends.length === 0 ? (
                      <div className="w-full h-full flex items-center justify-center text-xs text-slate-400">
                        Loading trend data...
                      </div>
                    ) : (
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={trends} margin={{ top: 10, right: 10, left: -25, bottom: 0 }}>
                          <defs>
                            <linearGradient id="colorDb" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#9333ea" stopOpacity={0.25} />
                              <stop offset="95%" stopColor="#9333ea" stopOpacity={0} />
                            </linearGradient>
                            <linearGradient id="colorCpu" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#0284c7" stopOpacity={0.25} />
                              <stop offset="95%" stopColor="#0284c7" stopOpacity={0} />
                            </linearGradient>
                          </defs>
                          <XAxis dataKey="time_bucket" tick={{ fill: '#64748b', fontSize: 10 }} axisLine={false} tickLine={false} />
                          <YAxis tick={{ fill: '#64748b', fontSize: 10 }} axisLine={false} tickLine={false} />
                          <Tooltip contentStyle={{ backgroundColor: '#ffffff', borderColor: '#cbd5e1', borderRadius: '8px', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }} labelStyle={{ color: '#0f172a', fontWeight: 'bold' }} />
                          <Area type="monotone" dataKey="Database" stroke="#9333ea" strokeWidth={1.5} fillOpacity={1} fill="url(#colorDb)" />
                          <Area type="monotone" dataKey="CPU" stroke="#0284c7" strokeWidth={1.5} fillOpacity={1} fill="url(#colorCpu)" />
                          {deployEvents.slice(0, 3).map((dep, idx) => (
                            <ReferenceLine
                              key={idx}
                              x={trends[Math.min(idx * 2 + 1, trends.length - 1)]?.time_bucket}
                              stroke="#d97706"
                              strokeDasharray="3 3"
                              label={{ value: dep.commit_hash, fill: '#b45309', fontSize: 9, position: 'top' }}
                            />
                          ))}
                        </AreaChart>
                      </ResponsiveContainer>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
      </main>

      <BulkActionBar
        selectedCount={selectedAlertIds.length}
        onBulkAction={handleBulkAction}
        onClearSelection={() => setSelectedAlertIds([])}
      />

      <SnoozeModal
        alert={snoozeModalAlert}
        isOpen={Boolean(snoozeModalAlert)}
        onClose={() => setSnoozeModalAlert(null)}
        onSnoozeConfirm={handleSnoozeConfirm}
      />

      <SettingsPanel
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        apiBase={API_BASE}
        showToast={showToast}
        onWeightsSaved={() => fetchAlerts()}
      />

      {showSaveViewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm bg-white border border-slate-200 rounded-xl p-5 space-y-4 shadow-2xl text-slate-900">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Bookmark className="w-4 h-4 text-amber-600" />
              <span>Save Current Filter Preset</span>
            </h3>
            <input
              type="text"
              placeholder="e.g. Critical DB Alerts"
              value={newViewName}
              onChange={(e) => setNewViewName(e.target.value)}
              className="w-full bg-slate-50 border border-slate-300 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setShowSaveViewModal(false)}
                className="px-3 py-1.5 text-xs text-slate-500 hover:text-slate-800 font-semibold"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveCurrentView}
                className="px-3 py-1.5 text-xs font-bold bg-amber-600 hover:bg-amber-500 text-white rounded-lg shadow-sm"
              >
                Save Preset
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="border-t border-slate-200 px-6 py-4 text-center text-xs text-slate-500 font-mono bg-white mt-auto">
        Antigravity Alert Intelligence Platform • Dynamic AI Priority Engine
      </footer>
    </div>
  );
}

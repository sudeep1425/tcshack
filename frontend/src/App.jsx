import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, AreaChart, Area
} from 'recharts';
import {
  AlertCircle, Activity, ShieldAlert, Cpu, Database, Network, HardDrive,
  CheckCircle2, Play, RefreshCw, Layers, Clock, TrendingUp,
  SlidersHorizontal, Search, Terminal, AlertTriangle, Eye, Check, Info
} from 'lucide-react';

const API_BASE = "http://localhost:8000/api";
const WS_BASE = "ws://localhost:8000/ws/alerts";

export default function App() {
  const [alerts, setAlerts] = useState([]);
  const [stats, setStats] = useState({
    alerts_triaged: 0,
    total_time_saved_minutes: 0,
    percentage_saved: 0,
    manual_triage_minutes_per_alert: 5.0,
    ai_triage_minutes_per_alert: 0.5
  });
  const [trends, setTrends] = useState([]);
  const [wsConnected, setWsConnected] = useState(false);
  const [selectedAlert, setSelectedAlert] = useState(null);
  const [toast, setToast] = useState(null);
  
  // Simulation form state
  const [simType, setSimType] = useState("Database");
  const [simValue, setSimValue] = useState(98.5);
  const [simService, setSimService] = useState("auth-service");
  const [simSeverity, setSimSeverity] = useState("Critical");
  const [simulating, setSimulating] = useState(false);

  // Filters state
  const [filterStatus, setFilterStatus] = useState("open");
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

  // Fetch stats and trends
  const fetchStatsAndTrends = async () => {
    try {
      const [resStats, resTrends] = await Promise.all([
        fetch(`${API_BASE}/stats/efficiency`),
        fetch(`${API_BASE}/stats/trends`)
      ]);
      if (resStats.ok) setStats(await resStats.json());
      if (resTrends.ok) setTrends(await resTrends.json());
    } catch (err) {
      console.error("Error fetching stats/trends:", err);
    }
  };

  // Trigger Toast Notification
  const showToast = (message, type = "info") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  // Setup WebSocket connection with reconnection logic
  const connectWebSocket = () => {
    console.log("Connecting WebSocket...");
    const ws = new WebSocket(WS_BASE);
    wsRef.current = ws;

    ws.onopen = () => {
      setWsConnected(true);
      showToast("Real-time alert sync active", "success");
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        console.log("WS Event received:", msg);
        
        if (msg.type === "ALERT_ADDED") {
          showToast(`New Alert Ingested: ${msg.alert.alert_type} on ${msg.alert.service_name}`, "warning");
          fetchAlerts();
          fetchStatsAndTrends();
        } else if (msg.type === "ALERT_STATUS_CHANGED") {
          showToast(`Alert #${msg.alert.id} status updated to ${msg.alert.status}`, "info");
          fetchAlerts();
          fetchStatsAndTrends();
        } else if (msg.type === "BATCH_ADDED") {
          showToast(`Batch of ${msg.alerts.length} alerts processed`, "success");
          fetchAlerts();
          fetchStatsAndTrends();
        }
      } catch (e) {
        console.error("Error parsing socket data:", e);
      }
    };

    ws.onclose = () => {
      setWsConnected(false);
      // Retry connection after 5 seconds
      setTimeout(connectWebSocket, 5000);
    };

    ws.onerror = (err) => {
      console.error("WebSocket error:", err);
      ws.close();
    };
  };

  useEffect(() => {
    fetchAlerts();
    fetchStatsAndTrends();
    connectWebSocket();

    return () => {
      if (wsRef.current) wsRef.current.close();
    };
  }, [filterStatus, filterSeverity, filterService, filterType]);

  // Handle status update (Acknowledge / Resolve)
  const updateStatus = async (alertId, newStatus) => {
    try {
      const res = await fetch(`${API_BASE}/alerts/${alertId}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus })
      });
      if (res.ok) {
        const updated = await res.json();
        if (selectedAlert && selectedAlert.id === alertId) {
          setSelectedAlert(updated);
        }
        fetchAlerts();
        fetchStatsAndTrends();
      }
    } catch (err) {
      console.error("Error updating alert status:", err);
    }
  };

  // Submit Simulated Alert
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
        const newAlert = await res.json();
        setSelectedAlert(newAlert);
      }
    } catch (err) {
      console.error("Error submitting simulation:", err);
    } finally {
      setSimulating(false);
    }
  };

  // Filter alerts by search query matching service name or alert type
  const filteredAlerts = alerts.filter(a => {
    if (!searchQuery) return true;
    const query = searchQuery.toLowerCase();
    return (
      a.service_name.toLowerCase().includes(query) ||
      a.alert_type.toLowerCase().includes(query)
    );
  });

  // Get Alert Icon helper
  const getAlertIcon = (type) => {
    switch (type.toLowerCase()) {
      case "cpu": return <Cpu className="w-5 h-5 text-indigo-400" />;
      case "memory": return <Layers className="w-5 h-5 text-fuchsia-400" />;
      case "disk": return <HardDrive className="w-5 h-5 text-emerald-400" />;
      case "database": return <Database className="w-5 h-5 text-rose-400" />;
      case "api": return <Activity className="w-5 h-5 text-amber-400" />;
      case "network": return <Network className="w-5 h-5 text-cyan-400" />;
      default: return <AlertCircle className="w-5 h-5 text-slate-400" />;
    }
  };

  // Get Priority Colors for Badges
  const getPriorityStyle = (rank, score) => {
    if (!rank) return { text: "Resolved", bg: "bg-slate-800 text-slate-400 border-slate-700" };
    if (score >= 85) return { text: `P${rank} • CRITICAL`, bg: "bg-red-500/20 text-red-400 border-red-500/40 glow-red" };
    if (score >= 70) return { text: `P${rank} • HIGH`, bg: "bg-orange-500/20 text-orange-400 border-orange-500/40" };
    if (score >= 55) return { text: `P${rank} • MEDIUM`, bg: "bg-yellow-500/20 text-yellow-400 border-yellow-500/40" };
    return { text: `P${rank} • LOW`, bg: "bg-green-500/20 text-green-400 border-green-500/40" };
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#070a13] relative overflow-hidden selection:bg-indigo-500 selection:text-white">
      {/* Visual background ambient blobs */}
      <div className="absolute top-[-20%] left-[-10%] w-[500px] h-[500px] rounded-full bg-indigo-500/5 blur-[120px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[600px] h-[600px] rounded-full bg-fuchsia-500/5 blur-[120px] pointer-events-none" />

      {/* Floating toast notification */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            className={`fixed top-6 right-6 z-50 flex items-center gap-3 px-4 py-3 rounded-lg border shadow-xl ${
              toast.type === "warning" ? "bg-red-950/80 text-red-200 border-red-800" :
              toast.type === "success" ? "bg-emerald-950/80 text-emerald-200 border-emerald-800" :
              "bg-slate-900/90 text-slate-100 border-slate-800"
            } glass-panel`}
          >
            <AlertCircle className="w-5 h-5 animate-pulse" />
            <span className="text-sm font-medium">{toast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header bar */}
      <header className="glass-panel border-b border-white/5 sticky top-0 z-40 px-6 py-4 flex flex-wrap justify-between items-center gap-4">
        <div className="flex items-center gap-3">
          <div className="bg-indigo-600/25 p-2 rounded-lg border border-indigo-500/30">
            <ShieldAlert className="w-6 h-6 text-indigo-400" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight bg-gradient-to-r from-slate-100 to-slate-300 bg-clip-text text-transparent">
              Prioritization Assistant
            </h1>
            <p className="text-xs text-slate-400 font-medium">Performance Engineering Alert Intelligence</p>
          </div>
        </div>

        {/* Search & System Indicators */}
        <div className="flex items-center gap-4">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search alert or service..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9 pr-4 py-2 w-64 text-sm rounded-lg glass-input focus:ring-1 focus:ring-indigo-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-900/60 border border-white/5 text-xs font-semibold">
            <span className={`w-2.5 h-2.5 rounded-full ${wsConnected ? 'bg-indigo-400 live-pulse' : 'bg-red-500 animate-pulse'}`} />
            <span className="text-slate-300">{wsConnected ? "Streaming Sync Active" : "Disconnected"}</span>
          </div>

          <button
            onClick={() => { fetchAlerts(); fetchStatsAndTrends(); }}
            className="p-2 rounded-lg hover:bg-white/5 text-slate-400 hover:text-slate-100 transition-colors border border-white/5"
            title="Reload metrics"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main dashboard body */}
      <main className="flex-1 grid grid-cols-1 xl:grid-cols-4 gap-6 p-6 overflow-y-auto">
        {/* Left column: Controls, Filters & Simulation */}
        <div className="xl:col-span-1 flex flex-col gap-6">
          {/* Quick Filters */}
          <div className="glass-panel rounded-xl p-5 flex flex-col gap-4">
            <div className="flex items-center gap-2 pb-2 border-b border-white/5">
              <SlidersHorizontal className="w-4 h-4 text-indigo-400" />
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-200">Alert Filters</h2>
            </div>
            
            {/* Status Tabs */}
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-950/80 rounded-lg border border-white/5">
              {["open", "acknowledged", "resolved"].map((st) => (
                <button
                  key={st}
                  onClick={() => setFilterStatus(st)}
                  className={`text-xs py-1.5 rounded capitalize font-medium transition-all ${
                    filterStatus === st
                      ? "bg-indigo-600/30 text-indigo-300 border border-indigo-500/20"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            {/* Select options */}
            <div className="flex flex-col gap-3">
              <div>
                <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">Severity</label>
                <select
                  value={filterSeverity}
                  onChange={(e) => setFilterSeverity(e.target.value)}
                  className="w-full text-xs p-2 rounded-lg glass-input focus:ring-1 focus:ring-indigo-500"
                >
                  <option value="">All Severities</option>
                  <option value="Critical">Critical</option>
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </select>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">Service</label>
                <select
                  value={filterService}
                  onChange={(e) => setFilterService(e.target.value)}
                  className="w-full text-xs p-2 rounded-lg glass-input focus:ring-1 focus:ring-indigo-500"
                >
                  <option value="">All Services</option>
                  <option value="payment-service">payment-service</option>
                  <option value="auth-service">auth-service</option>
                  <option value="order-service">order-service</option>
                  <option value="inventory-service">inventory-service</option>
                  <option value="recommendation-service">recommendation-service</option>
                  <option value="notification-service">notification-service</option>
                </select>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block mb-1">Alert Category</label>
                <select
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value)}
                  className="w-full text-xs p-2 rounded-lg glass-input focus:ring-1 focus:ring-indigo-500"
                >
                  <option value="">All Categories</option>
                  <option value="CPU">CPU</option>
                  <option value="Memory">Memory</option>
                  <option value="Disk">Disk</option>
                  <option value="Database">Database</option>
                  <option value="API">API</option>
                  <option value="Network">Network</option>
                </select>
              </div>
            </div>
          </div>

          {/* Quick Alert Simulator */}
          <div className="glass-panel rounded-xl p-5 flex flex-col gap-4">
            <div className="flex items-center gap-2 pb-2 border-b border-white/5">
              <Terminal className="w-4 h-4 text-brandPink" />
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-200">Alert Simulator</h2>
            </div>

            <form onSubmit={submitSimulation} className="flex flex-col gap-3">
              <div>
                <label className="text-[11px] font-semibold text-slate-400 block mb-1">Alert Type</label>
                <select
                  value={simType}
                  onChange={(e) => {
                    setSimType(e.target.value);
                    if (e.target.value === "API") setSimValue(1250);
                    else if (e.target.value === "Network") setSimValue(4.5);
                    else setSimValue(92.5);
                  }}
                  className="w-full text-xs p-2 rounded-lg glass-input focus:ring-1 focus:ring-indigo-500"
                >
                  <option value="Database">Database</option>
                  <option value="CPU">CPU</option>
                  <option value="Memory">Memory</option>
                  <option value="Disk">Disk</option>
                  <option value="API">API Latency</option>
                  <option value="Network">Network Packet Loss</option>
                </select>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-slate-400 block mb-1">
                  Metric Value ({simType === "API" ? "ms" : simType === "Network" ? "% loss" : "%"})
                </label>
                <input
                  type="number"
                  step="0.1"
                  value={simValue}
                  onChange={(e) => setSimValue(e.target.value)}
                  className="w-full text-xs p-2 rounded-lg glass-input focus:ring-1 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-slate-400 block mb-1">Triggering Service</label>
                <select
                  value={simService}
                  onChange={(e) => setSimService(e.target.value)}
                  className="w-full text-xs p-2 rounded-lg glass-input focus:ring-1 focus:ring-indigo-500"
                >
                  <option value="auth-service">auth-service (Criticality: 1.4)</option>
                  <option value="payment-service">payment-service (Criticality: 1.5)</option>
                  <option value="order-service">order-service (Criticality: 1.2)</option>
                  <option value="inventory-service">inventory-service (Criticality: 1.1)</option>
                  <option value="recommendation-service">recommendation-service (Criticality: 0.8)</option>
                  <option value="notification-service">notification-service (Criticality: 0.7)</option>
                </select>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-slate-400 block mb-1">Severity</label>
                <select
                  value={simSeverity}
                  onChange={(e) => setSimSeverity(e.target.value)}
                  className="w-full text-xs p-2 rounded-lg glass-input focus:ring-1 focus:ring-indigo-500"
                >
                  <option value="Critical">Critical</option>
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={simulating}
                className="w-full mt-2 py-2 rounded-lg bg-gradient-to-r from-indigo-600 to-indigo-700 hover:from-indigo-500 hover:to-indigo-600 text-xs font-semibold text-white transition-all shadow-lg hover:shadow-indigo-500/10 flex items-center justify-center gap-2 border border-indigo-500/30"
              >
                <Play className="w-3.5 h-3.5" />
                {simulating ? "Prioritizing..." : "Inject Alert"}
              </button>
            </form>
          </div>
        </div>

        {/* Middle column: Alerts List (Animated queue) */}
        <div className="xl:col-span-2 flex flex-col gap-4">
          <div className="flex justify-between items-center border-b border-white/5 pb-2">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-200 flex items-center gap-2">
              <Activity className="w-4 h-4 text-indigo-400 animate-pulse" />
              Prioritized Alert Queue ({filteredAlerts.length})
            </h2>
            <p className="text-xs text-slate-400 font-medium">Sorted by composite score</p>
          </div>

          <div className="flex flex-col gap-3 max-h-[75vh] overflow-y-auto pr-1">
            <AnimatePresence mode="popLayout">
              {filteredAlerts.length === 0 ? (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="glass-card rounded-xl p-8 text-center text-slate-500 text-sm font-medium"
                >
                  No active alerts matching the current filters.
                </motion.div>
              ) : (
                filteredAlerts.map((alert) => {
                  const ps = alert.priority_score || {};
                  const isSelected = selectedAlert && selectedAlert.id === alert.id;
                  const score = ps.composite_score || 0;
                  const badge = getPriorityStyle(ps.rank, score);

                  return (
                    <motion.div
                      layoutId={`alert-card-${alert.id}`}
                      key={alert.id}
                      onClick={() => setSelectedAlert(alert)}
                      className={`glass-card rounded-xl p-4 cursor-pointer flex flex-col gap-3 relative ${
                        isSelected ? 'ring-1 ring-indigo-500/40 bg-slate-900/60' : ''
                      }`}
                    >
                      <div className="flex justify-between items-start gap-4">
                        <div className="flex items-center gap-3">
                          <div className="p-2 rounded-lg bg-slate-950 border border-white/5">
                            {getAlertIcon(alert.alert_type)}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-slate-200 text-sm">{alert.alert_type} Failure</span>
                              <span className="text-slate-500 font-medium">•</span>
                              <span className="text-xs text-slate-400 font-medium">{alert.service_name}</span>
                            </div>
                            <p className="text-xs text-slate-500 font-medium mt-0.5">
                              Metric Value: <span className="text-slate-300 font-bold">{alert.metric_value.toFixed(1)}</span>
                            </p>
                          </div>
                        </div>

                        <span className={`text-[10px] px-2 py-1 rounded-full font-bold border ${badge.bg}`}>
                          {badge.text}
                        </span>
                      </div>

                      {/* Snippet reasoning if not fully selected */}
                      {!isSelected && ps.llm_reasoning && (
                        <p className="text-xs text-slate-400 line-clamp-1 border-t border-white/5 pt-2 italic">
                          "{ps.llm_reasoning}"
                        </p>
                      )}

                      {/* Expanded View */}
                      {isSelected && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: "auto" }}
                          className="border-t border-white/5 pt-3 mt-1 flex flex-col gap-3"
                        >
                          <div className="grid grid-cols-3 gap-2 text-center bg-slate-950/60 p-2.5 rounded-lg border border-white/5">
                            <div>
                              <span className="text-[10px] text-slate-500 uppercase tracking-wider block font-semibold">Impact</span>
                              <span className="text-xs font-bold text-slate-300">{ps.impact_score}/100</span>
                            </div>
                            <div>
                              <span className="text-[10px] text-slate-500 uppercase tracking-wider block font-semibold">Urgency</span>
                              <span className="text-xs font-bold text-slate-300">{ps.urgency_score}/100</span>
                            </div>
                            <div>
                              <span className="text-[10px] text-slate-500 uppercase tracking-wider block font-semibold">History Outage</span>
                              <span className="text-xs font-bold text-slate-300">{ps.historical_weight}%</span>
                            </div>
                          </div>

                          <div>
                            <h4 className="text-[11px] uppercase tracking-wider text-slate-500 font-bold mb-1">AI Score Rationale</h4>
                            <p className="text-xs text-slate-300 leading-relaxed font-medium bg-slate-950/40 p-2 rounded border border-white/5">
                              {ps.llm_reasoning || "Analyzing score metrics..."}
                            </p>
                          </div>

                          <div>
                            <h4 className="text-[11px] uppercase tracking-wider text-slate-500 font-bold mb-1">Recommended Action</h4>
                            <div className="flex items-center gap-2 bg-indigo-950/20 text-indigo-300 p-2.5 rounded border border-indigo-900/30 text-xs font-semibold">
                              <Info className="w-4 h-4 shrink-0" />
                              <span>{ps.recommended_action || "Run standard troubleshooting guide."}</span>
                            </div>
                          </div>

                          {/* Quick controls */}
                          <div className="flex justify-end gap-2 mt-2 pt-2 border-t border-white/5">
                            {alert.status === "open" && (
                              <button
                                onClick={(e) => { e.stopPropagation(); updateStatus(alert.id, "acknowledged"); }}
                                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-slate-200 border border-white/10 flex items-center gap-1.5"
                              >
                                <Eye className="w-3.5 h-3.5" /> Acknowledge
                              </button>
                            )}
                            {alert.status !== "resolved" && (
                              <button
                                onClick={(e) => { e.stopPropagation(); updateStatus(alert.id, "resolved"); }}
                                className="px-3 py-1.5 rounded-lg bg-emerald-600/30 hover:bg-emerald-600/50 text-[11px] font-semibold text-emerald-300 border border-emerald-500/20 flex items-center gap-1.5"
                              >
                                <Check className="w-3.5 h-3.5" /> Resolve Alert
                              </button>
                            )}
                          </div>
                        </motion.div>
                      )}
                    </motion.div>
                  );
                })
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Right column: Analytics, Savings & Comparisons */}
        <div className="xl:col-span-1 flex flex-col gap-6">
          {/* Triage Efficiency Card */}
          <div className="glass-panel rounded-xl p-5 flex flex-col gap-4 relative overflow-hidden">
            <div className="absolute top-0 right-0 p-3 opacity-5">
              <TrendingUp className="w-24 h-24 text-indigo-400" />
            </div>

            <div className="flex items-center gap-2 pb-2 border-b border-white/5">
              <TrendingUp className="w-4 h-4 text-emerald-400" />
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-200">Triage Efficiency</h2>
            </div>

            <div className="flex flex-col gap-3">
              <div>
                <span className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider block">Total Alerts Triaged</span>
                <span className="text-3xl font-extrabold bg-gradient-to-r from-emerald-400 to-indigo-400 bg-clip-text text-transparent">
                  {stats.alerts_triaged}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <span className="text-[9px] text-slate-500 font-semibold block uppercase">Manual Triage</span>
                  <span className="text-xs font-bold text-slate-300">{stats.manual_triage_minutes_per_alert} mins</span>
                </div>
                <div>
                  <span className="text-[9px] text-slate-500 font-semibold block uppercase">AI-Ranked Triage</span>
                  <span className="text-xs font-bold text-indigo-400">{stats.ai_triage_minutes_per_alert} mins</span>
                </div>
              </div>

              <div className="bg-slate-950 p-3 rounded-lg border border-white/5 mt-2">
                <span className="text-[10px] text-slate-400 block font-semibold">Total SRE Hours Saved</span>
                <span className="text-lg font-bold text-emerald-400">
                  {Math.round(stats.total_time_saved_minutes)} mins (~{roundToOneDecimal(stats.total_time_saved_minutes / 60)} hrs)
                </span>
                <span className="text-xs text-slate-500 block mt-0.5">
                  ({stats.percentage_saved.toFixed(0)}% faster response pipeline)
                </span>
              </div>
            </div>
          </div>

          {/* Active Trends Chart */}
          <div className="glass-panel rounded-xl p-5 flex flex-col gap-4">
            <div className="flex items-center gap-2 pb-2 border-b border-white/5">
              <Activity className="w-4 h-4 text-indigo-400" />
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-200">Alert Volume (24h)</h2>
            </div>

            <div className="h-44 w-full">
              {trends.length === 0 ? (
                <div className="w-full h-full flex items-center justify-center text-xs text-slate-500 font-medium">
                  Loading charts...
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={trends} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
                    <defs>
                      <linearGradient id="colorDb" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#ef4444" stopOpacity={0.2}/>
                        <stop offset="95%" stopColor="#ef4444" stopOpacity={0}/>
                      </linearGradient>
                      <linearGradient id="colorCpu" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#6366f1" stopOpacity={0.2}/>
                        <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                      </linearGradient>
                    </defs>
                    <XAxis dataKey="time_bucket" tick={{ fill: '#64748b', fontSize: 10 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: '#64748b', fontSize: 10 }} axisLine={false} tickLine={false} />
                    <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '8px' }} labelStyle={{ color: '#f1f5f9' }} />
                    <Area type="monotone" dataKey="Database" stroke="#ef4444" strokeWidth={1.5} fillOpacity={1} fill="url(#colorDb)" />
                    <Area type="monotone" dataKey="CPU" stroke="#6366f1" strokeWidth={1.5} fillOpacity={1} fill="url(#colorCpu)" />
                  </AreaChart>
                </ResponsiveContainer>
              )}
            </div>
            <div className="flex justify-center gap-4 text-[10px] font-bold text-slate-400">
              <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded bg-rose-500" /> Database</span>
              <span className="flex items-center gap-1.5"><span className="w-2 h-2 rounded bg-indigo-500" /> CPU</span>
            </div>
          </div>
        </div>
      </main>

      {/* Footer bar */}
      <footer className="glass-panel border-t border-white/5 px-6 py-3.5 text-center text-xs text-slate-500 font-medium flex justify-between">
        <span>Performance Engineering Alert prioritization dashboard</span>
        <span>© 2026 Antigravity IDE SRE Suite</span>
      </footer>
    </div>
  );
}

function roundToOneDecimal(num) {
  return Math.round(num * 10) / 10;
}

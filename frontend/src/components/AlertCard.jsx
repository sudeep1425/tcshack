import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertCircle, Cpu, Database, Network, HardDrive, Activity, AlertTriangle,
  Clock, UserCheck, ExternalLink, CheckCircle2, ChevronDown, ChevronUp,
  Wrench, ShieldAlert, FileText, GitCommit, Layers, Play, Eye, Check
} from 'lucide-react';

export default function AlertCard({
  alert,
  isSelected,
  onToggleSelect,
  onOpenSnoozeModal,
  onAssign,
  onEscalate,
  onCreateTicket,
  onRemediate,
  onUpdateStatus,
  teamMembers = ["Alice Chen", "Bob Kumar", "Carlos Diaz", "Diana Lee", "Ethan Park"],
  remediationOptions = {
    CPU: ["Restart pod", "Scale horizontally", "Kill top process"],
    Memory: ["Force GC", "Restart service", "Increase memory limit"],
    Disk: ["Clear log files", "Rotate logs", "Expand volume"],
    Database: ["Restart DB pool", "Kill long queries", "Fail over to replica"],
    API: ["Clear cache", "Restart API gateway", "Enable circuit breaker"],
    Network: ["Flush DNS", "Restart network interface", "Failover backup link"]
  }
}) {
  const [expanded, setExpanded] = useState(false);
  const [showAssignDropdown, setShowAssignDropdown] = useState(false);
  const [showRemediateDropdown, setShowRemediateDropdown] = useState(false);

  const getAlertIcon = (type) => {
    switch (type?.toLowerCase()) {
      case 'cpu': return <Cpu className="w-4 h-4 text-sky-600" />;
      case 'database': return <Database className="w-4 h-4 text-purple-600" />;
      case 'memory': return <Activity className="w-4 h-4 text-indigo-600" />;
      case 'disk': return <HardDrive className="w-4 h-4 text-emerald-600" />;
      case 'api': return <Activity className="w-4 h-4 text-blue-600" />;
      case 'network': return <Network className="w-4 h-4 text-amber-600" />;
      default: return <AlertTriangle className="w-4 h-4 text-rose-600" />;
    }
  };

  const getIconBackground = (type) => {
    switch (type?.toLowerCase()) {
      case 'cpu': return 'bg-sky-50 border-sky-200';
      case 'database': return 'bg-purple-50 border-purple-200';
      case 'memory': return 'bg-indigo-50 border-indigo-200';
      case 'disk': return 'bg-emerald-50 border-emerald-200';
      case 'api': return 'bg-blue-50 border-blue-200';
      case 'network': return 'bg-amber-50 border-amber-200';
      default: return 'bg-rose-50 border-rose-200';
    }
  };

  const getSeverityBadge = (severity) => {
    switch (severity?.toLowerCase()) {
      case 'critical':
        return 'bg-rose-50 text-rose-700 border-rose-200/80 font-semibold';
      case 'high':
        return 'bg-amber-50 text-amber-700 border-amber-200/80 font-semibold';
      case 'medium':
        return 'bg-slate-100 text-slate-700 border-slate-200 font-medium';
      default:
        return 'bg-slate-50 text-slate-600 border-slate-200 font-normal';
    }
  };

  const getScoreBadgeColor = (score) => {
    if (score >= 75) return 'bg-rose-50 text-rose-700 border-rose-200 font-bold';
    if (score >= 50) return 'bg-amber-50 text-amber-700 border-amber-200 font-semibold';
    return 'bg-emerald-50 text-emerald-700 border-emerald-200 font-semibold';
  };

  const isSnoozed = alert.snoozed_until && new Date(alert.snoozed_until) > new Date();
  const optionsForType = remediationOptions[alert.alert_type] || ["Restart service", "Clear cache"];

  const getSnoozeCountdown = () => {
    if (!isSnoozed) return null;
    const diffMs = new Date(alert.snoozed_until) - new Date();
    const diffMins = Math.max(1, Math.ceil(diffMs / (1000 * 60)));
    if (diffMins > 60) {
      return `${Math.floor(diffMins / 60)}h ${diffMins % 60}m remaining`;
    }
    return `${diffMins}m remaining`;
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.98 }}
      className={`bg-white border rounded-xl p-4 transition-all duration-200 shadow-sm hover:shadow ${
        isSelected
          ? 'border-sky-400 bg-sky-50/30 ring-1 ring-sky-300/40'
          : isSnoozed
          ? 'border-purple-200/60 bg-purple-50/20 opacity-75'
          : alert.priority_score?.composite_score >= 80
          ? 'border-rose-200 hover:border-rose-300 bg-rose-50/10'
          : 'border-slate-200/90 hover:border-slate-300'
      }`}
    >
      {/* Top Row */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <input
            type="checkbox"
            checked={isSelected}
            onChange={onToggleSelect}
            className="w-4 h-4 rounded border-slate-300 bg-slate-50 text-sky-600 focus:ring-sky-400 cursor-pointer"
          />

          {alert.priority_score?.rank && alert.status === 'open' && !isSnoozed && (
            <span className={`text-xs font-mono font-bold px-2.5 py-0.5 rounded-full border ${
              alert.priority_score.rank === 1
                ? 'bg-rose-50 text-rose-700 border-rose-200'
                : 'bg-slate-100 text-slate-600 border-slate-200'
            }`}>
              #{alert.priority_score.rank}
            </span>
          )}

          <div className="flex items-center gap-2.5">
            <div className={`p-2 rounded-lg border ${getIconBackground(alert.alert_type)}`}>
              {getAlertIcon(alert.alert_type)}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-800 text-sm">{alert.service_name}</span>
                <span className={`text-[10px] font-mono px-2 py-0.5 rounded border ${getSeverityBadge(alert.severity_label)}`}>
                  {alert.severity_label}
                </span>
                {alert.group_count > 1 && (
                  <span className="text-[10px] font-mono bg-indigo-50 text-indigo-700 border border-indigo-200/80 px-2 py-0.5 rounded flex items-center gap-1 font-medium">
                    <Layers className="w-3 h-3 text-indigo-500" />
                    <span>{alert.group_count} grouped</span>
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500 mt-0.5 font-medium">
                {alert.alert_type} metric: <span className="font-mono text-slate-700 font-semibold">{alert.metric_value}</span>
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          {isSnoozed && (
            <div className="flex items-center gap-1.5 text-xs font-mono bg-purple-50 text-purple-700 border border-purple-200/80 px-2.5 py-1 rounded-lg font-semibold">
              <Clock className="w-3.5 h-3.5 text-purple-500" />
              <span>{getSnoozeCountdown()}</span>
            </div>
          )}

          {alert.priority_score && (
            <div className="text-right">
              <div className={`text-xs font-bold font-mono px-2 py-0.5 rounded border ${getScoreBadgeColor(alert.priority_score.composite_score)}`}>
                {alert.priority_score.composite_score}
                <span className="text-[10px] font-normal text-slate-400"> /100</span>
              </div>
              <p className="text-[9px] font-mono text-slate-400 uppercase tracking-wider font-semibold mt-0.5">Score</p>
            </div>
          )}
        </div>
      </div>

      {/* Action Toolbar */}
      <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {/* Quick Status Action Buttons: Acknowledge & Resolve */}
          {alert.status === "open" && onUpdateStatus && (
            <button
              onClick={() => onUpdateStatus(alert.id, "acknowledged")}
              className="text-xs font-mono bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-800 px-2.5 py-1 rounded-lg flex items-center gap-1.5 transition-colors font-semibold shadow-sm"
              title="Acknowledge alert"
            >
              <Eye className="w-3.5 h-3.5 text-amber-600" />
              <span>Acknowledge</span>
            </button>
          )}

          {alert.status !== "resolved" && onUpdateStatus ? (
            <button
              onClick={() => onUpdateStatus(alert.id, "resolved")}
              className="text-xs font-mono bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 px-2.5 py-1 rounded-lg flex items-center gap-1.5 transition-colors font-semibold shadow-sm"
              title="Resolve alert"
            >
              <Check className="w-3.5 h-3.5 text-emerald-600" />
              <span>Resolve</span>
            </button>
          ) : (
            <span className="text-xs font-mono bg-emerald-50 text-emerald-800 border border-emerald-200 px-2.5 py-1 rounded-lg flex items-center gap-1.5 font-bold">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              <span>Resolved</span>
            </span>
          )}

          {/* Assignee */}
          <div className="relative">
            <button
              onClick={() => setShowAssignDropdown(!showAssignDropdown)}
              className="text-xs font-mono bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-600 px-2.5 py-1 rounded-lg flex items-center gap-1.5 transition-colors font-medium"
            >
              <UserCheck className="w-3.5 h-3.5 text-slate-500" />
              <span>{alert.assignee || "Unassigned"}</span>
              <ChevronDown className="w-3 h-3 text-slate-400" />
            </button>

            {showAssignDropdown && (
              <div className="absolute left-0 mt-1 w-44 bg-white border border-slate-200 rounded-lg shadow-lg z-30 py-1">
                <p className="text-[10px] font-mono text-slate-400 px-3 py-1 border-b border-slate-100 uppercase tracking-wider font-semibold">
                  Assign to member
                </p>
                {teamMembers.map((member) => (
                  <button
                    key={member}
                    onClick={() => {
                      onAssign(alert.id, member);
                      setShowAssignDropdown(false);
                    }}
                    className={`w-full text-left px-3 py-1.5 text-xs hover:bg-slate-50 transition-colors ${
                      alert.assignee === member ? 'text-sky-700 font-semibold bg-sky-50/50' : 'text-slate-600'
                    }`}
                  >
                    {member}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Snooze Button */}
          <button
            onClick={() => onOpenSnoozeModal(alert)}
            className="text-xs font-mono bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-600 px-2.5 py-1 rounded-lg flex items-center gap-1.5 transition-colors font-medium"
          >
            <Clock className="w-3.5 h-3.5 text-purple-500" />
            <span>Snooze</span>
          </button>

          {/* Escalate PagerDuty */}
          <button
            onClick={() => onEscalate(alert.id, "PagerDuty On-Call Tier 2")}
            className={`text-xs font-mono px-2.5 py-1 rounded-lg flex items-center gap-1.5 transition-colors border font-medium ${
              alert.escalated_to
                ? 'bg-rose-50 text-rose-700 border-rose-200 font-semibold'
                : 'bg-slate-50 hover:bg-slate-100 border-slate-200 text-slate-600'
            }`}
          >
            <ShieldAlert className="w-3.5 h-3.5 text-rose-500" />
            <span>{alert.escalated_to ? `Escalated` : `Escalate`}</span>
          </button>

          {/* Jira Ticket Chip */}
          {alert.linked_ticket_id ? (
            <a
              href={alert.linked_ticket_url}
              target="_blank"
              rel="noreferrer"
              className="text-xs font-mono bg-blue-50 text-blue-700 border border-blue-200/80 px-2.5 py-1 rounded-lg flex items-center gap-1.5 hover:bg-blue-100 transition-colors font-semibold"
            >
              <FileText className="w-3.5 h-3.5 text-blue-500" />
              <span>{alert.linked_ticket_id}</span>
              <ExternalLink className="w-3 h-3 text-blue-500" />
            </a>
          ) : (
            <button
              onClick={() => onCreateTicket(alert.id)}
              className="text-xs font-mono bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-600 px-2.5 py-1 rounded-lg flex items-center gap-1.5 transition-colors font-medium"
            >
              <FileText className="w-3.5 h-3.5 text-blue-500" />
              <span>+ Jira</span>
            </button>
          )}

          {/* One-Click Remediation Dropdown */}
          <div className="relative">
            <button
              onClick={() => setShowRemediateDropdown(!showRemediateDropdown)}
              className="text-xs font-mono bg-emerald-50/80 hover:bg-emerald-100/80 border border-emerald-200/80 text-emerald-700 px-2.5 py-1 rounded-lg flex items-center gap-1.5 transition-colors font-semibold"
            >
              <Wrench className="w-3.5 h-3.5 text-emerald-600" />
              <span>Remediate</span>
              <ChevronDown className="w-3 h-3 text-emerald-500" />
            </button>

            {showRemediateDropdown && (
              <div className="absolute left-0 mt-1 w-48 bg-white border border-slate-200 rounded-lg shadow-lg z-30 py-1">
                <p className="text-[10px] font-mono text-slate-400 px-3 py-1 border-b border-slate-100 uppercase tracking-wider font-semibold">
                  Remediation Action
                </p>
                {optionsForType.map((action) => (
                  <button
                    key={action}
                    onClick={() => {
                      onRemediate(alert.id, action);
                      setShowRemediateDropdown(false);
                    }}
                    className="w-full text-left px-3 py-1.5 text-xs text-slate-700 hover:bg-emerald-50 hover:text-emerald-700 transition-colors flex items-center gap-2"
                  >
                    <Play className="w-3 h-3 text-emerald-500" />
                    <span>{action}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Expand Details Button */}
        <button
          onClick={() => setExpanded(!expanded)}
          className="text-xs font-mono text-slate-400 hover:text-slate-600 flex items-center gap-1 transition-colors px-2 py-1 font-medium"
        >
          <span>{expanded ? 'Hide' : 'RCA & Rationale'}</span>
          {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Expanded Details Drawer */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mt-3 pt-3 border-t border-slate-100 space-y-2.5"
          >
            {alert.priority_score && (
              <div className="bg-slate-50 border border-slate-200/80 rounded-lg p-3 space-y-2">
                <div className="flex items-center gap-2 text-slate-700 text-xs font-mono font-semibold">
                  <AlertCircle className="w-4 h-4 text-sky-600" />
                  <span>Gemini AI Rationale & Root Cause Analysis</span>
                </div>

                {alert.priority_score.root_cause && (
                  <div className="text-xs text-amber-900 bg-amber-50/80 border border-amber-200/80 rounded p-2 font-mono">
                    <strong className="text-amber-800">Root Cause Hypothesis:</strong> {alert.priority_score.root_cause}
                  </div>
                )}

                <p className="text-xs text-slate-600 leading-relaxed font-normal">
                  {alert.priority_score.llm_reasoning}
                </p>

                {alert.priority_score.recommended_action && (
                  <div className="text-xs text-emerald-800 font-mono flex items-center gap-1.5 pt-1">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span><strong>Recommended Action:</strong> {alert.priority_score.recommended_action}</span>
                  </div>
                )}
              </div>
            )}

            {alert.recent_deploy_commit && (
              <div className="flex items-center gap-2 text-xs font-mono bg-indigo-50/50 border border-indigo-200/60 rounded-lg px-3 py-1.5 text-indigo-900 font-medium">
                <GitCommit className="w-3.5 h-3.5 text-indigo-500" />
                <span>Recent Deploy Commit: <strong>{alert.recent_deploy_commit}</strong></span>
                {alert.related_events && (
                  <span className="text-indigo-700">({alert.related_events})</span>
                )}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

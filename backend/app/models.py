from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, Boolean, Text
from sqlalchemy.orm import relationship
from datetime import datetime
from app.core.database import Base

# Hard-coded team members for demo (no auth needed)
TEAM_MEMBERS = ["Alice Chen", "Bob Kumar", "Carlos Diaz", "Diana Lee", "Ethan Park"]

REMEDIATION_ACTIONS = {
    "CPU":      ["Restart pod", "Scale horizontally", "Kill top process"],
    "Memory":   ["Force GC", "Restart service", "Increase memory limit"],
    "Disk":     ["Clear log files", "Rotate logs", "Expand volume"],
    "Database": ["Restart DB pool", "Kill long queries", "Fail over to replica"],
    "API":      ["Clear cache", "Restart API gateway", "Enable circuit breaker"],
    "Network":  ["Flush DNS", "Restart network interface", "Failover to backup link"],
}


class Alert(Base):
    __tablename__ = "alerts"

    id = Column(Integer, primary_key=True, index=True)
    alert_type = Column(String, index=True)       # CPU, Memory, Disk, Database, API, Network
    metric_value = Column(Float)
    service_name = Column(String, index=True)
    severity_label = Column(String)               # Low, Medium, High, Critical
    timestamp = Column(DateTime, default=datetime.utcnow)
    status = Column(String, default="open")       # open, acknowledged, resolved

    # ── Snooze ──────────────────────────────────────────────────────────────
    snoozed_until = Column(DateTime, nullable=True)
    snoozed_by = Column(String, nullable=True)

    # ── Assignment & Escalation ──────────────────────────────────────────────
    assignee = Column(String, nullable=True)
    escalated_to = Column(String, nullable=True)
    escalation_status = Column(String, nullable=True)  # pending / sent / acknowledged

    # ── Alert grouping / de-dup ─────────────────────────────────────────────
    group_id = Column(String, nullable=True, index=True)
    group_count = Column(Integer, default=1)

    # ── Jira (mocked) ────────────────────────────────────────────────────────
    linked_ticket_id = Column(String, nullable=True)
    linked_ticket_url = Column(String, nullable=True)

    # ── Remediation log (stored as JSON text) ────────────────────────────────
    remediation_log = Column(Text, nullable=True)

    # ── Synthetic deploy / event context for LLM ────────────────────────────
    recent_deploy_commit = Column(String, nullable=True)
    related_events = Column(Text, nullable=True)  # JSON text

    priority_score = relationship(
        "PriorityScore", back_populates="alert",
        uselist=False, cascade="all, delete-orphan"
    )


class PriorityScore(Base):
    __tablename__ = "priority_scores"

    id = Column(Integer, primary_key=True, index=True)
    alert_id = Column(Integer, ForeignKey("alerts.id"), unique=True)
    impact_score = Column(Float)
    urgency_score = Column(Float)
    historical_weight = Column(Float)
    composite_score = Column(Float)
    rank = Column(Integer, nullable=True)
    llm_reasoning = Column(String, nullable=True)
    root_cause = Column(String, nullable=True)       # NEW: AI root-cause hypothesis
    recommended_action = Column(String, nullable=True)
    confidence = Column(Float, nullable=True)
    generated_at = Column(DateTime, default=datetime.utcnow)

    alert = relationship("Alert", back_populates="priority_score")


class HistoricalIncident(Base):
    __tablename__ = "historical_incidents"

    id = Column(Integer, primary_key=True, index=True)
    alert_type = Column(String, index=True)
    severity = Column(String)
    resolved_in_minutes = Column(Integer)
    system_failed = Column(Boolean, default=False)
    notes = Column(String, nullable=True)


class ScoringConfig(Base):
    """Single-row table holding the active scoring weights."""
    __tablename__ = "scoring_config"

    id = Column(Integer, primary_key=True, index=True)
    impact_weight = Column(Float, default=0.40)
    urgency_weight = Column(Float, default=0.35)
    correlation_weight = Column(Float, default=0.25)
    updated_at = Column(DateTime, default=datetime.utcnow)


class SavedView(Base):
    """User-saved filter presets."""
    __tablename__ = "saved_views"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String)
    filters = Column(Text)   # JSON: { status, severity, service, alert_type }
    created_at = Column(DateTime, default=datetime.utcnow)


class DeployEvent(Base):
    """Synthetic deployment events for the timeline overlay."""
    __tablename__ = "deploy_events"

    id = Column(Integer, primary_key=True, index=True)
    service = Column(String, index=True)
    commit_hash = Column(String)
    timestamp = Column(DateTime, default=datetime.utcnow)
    description = Column(String)

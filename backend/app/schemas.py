from pydantic import BaseModel, Field
from datetime import datetime
from typing import Optional, List, Any

# ── Priority Score ────────────────────────────────────────────────────────────
class PriorityScoreBase(BaseModel):
    impact_score: float
    urgency_score: float
    historical_weight: float
    composite_score: float
    rank: Optional[int] = None
    llm_reasoning: Optional[str] = None
    root_cause: Optional[str] = None
    recommended_action: Optional[str] = None
    confidence: Optional[float] = None

class PriorityScoreResponse(PriorityScoreBase):
    id: int
    alert_id: int
    generated_at: datetime
    class Config:
        from_attributes = True

# ── Alert ─────────────────────────────────────────────────────────────────────
class AlertBase(BaseModel):
    alert_type: str = Field(..., description="CPU, Memory, Disk, Database, API, or Network")
    metric_value: float
    service_name: str
    severity_label: str

class AlertCreate(AlertBase):
    timestamp: Optional[datetime] = None

class StatusUpdate(BaseModel):
    status: str

class AlertResponse(AlertBase):
    id: int
    timestamp: datetime
    status: str
    # Snooze
    snoozed_until: Optional[datetime] = None
    snoozed_by: Optional[str] = None
    # Assignment
    assignee: Optional[str] = None
    escalated_to: Optional[str] = None
    escalation_status: Optional[str] = None
    # Grouping
    group_id: Optional[str] = None
    group_count: int = 1
    # Jira
    linked_ticket_id: Optional[str] = None
    linked_ticket_url: Optional[str] = None
    # Remediation
    remediation_log: Optional[str] = None
    # Deploy context
    recent_deploy_commit: Optional[str] = None
    related_events: Optional[str] = None
    # Scores
    priority_score: Optional[PriorityScoreResponse] = None

    class Config:
        from_attributes = True

# ── Batch ─────────────────────────────────────────────────────────────────────
class AlertBatchCreate(BaseModel):
    alerts: List[AlertCreate]

class AlertBatchResponse(BaseModel):
    count: int
    alerts: List[AlertResponse]

# ── Snooze ────────────────────────────────────────────────────────────────────
class SnoozeRequest(BaseModel):
    duration_minutes: int = Field(..., ge=1, le=10080)  # max 1 week
    snoozed_by: Optional[str] = "System"

# ── Assignment / Escalation ───────────────────────────────────────────────────
class AssignRequest(BaseModel):
    assignee: str

class EscalateRequest(BaseModel):
    target: str

# ── Bulk Actions ──────────────────────────────────────────────────────────────
class BulkActionRequest(BaseModel):
    ids: List[int]
    action: str  # acknowledge / resolve / snooze / suppress
    duration_minutes: Optional[int] = 30  # for snooze bulk

# ── Jira Ticket ───────────────────────────────────────────────────────────────
class TicketResponse(BaseModel):
    ticket_id: str
    url: str
    system: str = "Jira"

# ── Remediation ───────────────────────────────────────────────────────────────
class RemediateRequest(BaseModel):
    action: str

class RemediateResponse(BaseModel):
    success: bool
    action: str
    simulated: bool = True
    message: str

# ── Scoring Config ────────────────────────────────────────────────────────────
class ScoringWeights(BaseModel):
    impact_weight: float = Field(..., ge=0.0, le=1.0)
    urgency_weight: float = Field(..., ge=0.0, le=1.0)
    correlation_weight: float = Field(..., ge=0.0, le=1.0)

class ScoringWeightsResponse(ScoringWeights):
    id: int
    updated_at: datetime
    class Config:
        from_attributes = True

# ── Saved Views ───────────────────────────────────────────────────────────────
class SavedViewCreate(BaseModel):
    name: str
    filters: str  # JSON string

class SavedViewResponse(BaseModel):
    id: int
    name: str
    filters: str
    created_at: datetime
    class Config:
        from_attributes = True

# ── Deploy Events ─────────────────────────────────────────────────────────────
class DeployEventResponse(BaseModel):
    id: int
    service: str
    commit_hash: str
    timestamp: datetime
    description: str
    class Config:
        from_attributes = True

# ── Analytics ─────────────────────────────────────────────────────────────────
class TrendPoint(BaseModel):
    time_bucket: str
    CPU: int = 0
    Memory: int = 0
    Disk: int = 0
    Database: int = 0
    API: int = 0
    Network: int = 0

class EfficiencyStats(BaseModel):
    manual_triage_minutes_per_alert: float = 5.0
    ai_triage_minutes_per_alert: float = 0.5
    alerts_triaged: int
    total_time_saved_minutes: float
    percentage_saved: float

# ── Database Analyzer ─────────────────────────────────────────────────────────
class ParsedRecordItem(BaseModel):
    id: Optional[int] = None
    alert_type: str
    metric_value: float
    service_name: str
    severity_label: str
    timestamp: Optional[str] = None
    predicted_composite_score: Optional[float] = None
    risk_level: Optional[str] = None

class DatabaseAnalysisResponse(BaseModel):
    filename: str
    file_size_bytes: int
    file_type: str
    tables_count: int
    table_names: List[str]
    total_records: int
    schema_fields: List[str]
    risk_summary: dict
    ai_insights: str
    parsed_records: List[ParsedRecordItem]

class IngestParsedRequest(BaseModel):
    records: List[ParsedRecordItem]

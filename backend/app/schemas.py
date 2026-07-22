from pydantic import BaseModel, Field
from datetime import datetime
from typing import Optional, List

# Priority Score schemas
class PriorityScoreBase(BaseModel):
    impact_score: float
    urgency_score: float
    historical_weight: float
    composite_score: float
    rank: Optional[int] = None
    llm_reasoning: Optional[str] = None
    recommended_action: Optional[str] = None
    confidence: Optional[float] = None

class PriorityScoreCreate(PriorityScoreBase):
    alert_id: int

class PriorityScoreResponse(PriorityScoreBase):
    id: int
    alert_id: int
    generated_at: datetime

    class Config:
        from_attributes = True

# Alert schemas
class AlertBase(BaseModel):
    alert_type: str = Field(..., description="CPU, Memory, Disk, Database, API, or Network")
    metric_value: float = Field(..., description="Value of the metric trigger")
    service_name: str = Field(..., description="Name of the service that triggered it")
    severity_label: str = Field(..., description="Low, Medium, High, or Critical")

class AlertCreate(AlertBase):
    timestamp: Optional[datetime] = None

class StatusUpdate(BaseModel):
    status: str

class AlertResponse(AlertBase):
    id: int
    timestamp: datetime
    status: str
    priority_score: Optional[PriorityScoreResponse] = None

    class Config:
        from_attributes = True

# Batch ingestion/response schema
class AlertBatchCreate(BaseModel):
    alerts: List[AlertCreate]

class AlertBatchResponse(BaseModel):
    count: int
    alerts: List[AlertResponse]

# Analytics Stats schemas
class TrendPoint(BaseModel):
    time_bucket: str
    CPU: int = 0
    Memory: int = 0
    Disk: int = 0
    Database: int = 0
    API: int = 0
    Network: int = 0

class EfficiencyStats(BaseModel):
    manual_triage_minutes_per_alert: float = 3.0 # Average time to manually scan & triage an alert
    ai_triage_minutes_per_alert: float = 0.2     # AI time to triage
    alerts_triaged: int
    total_time_saved_minutes: float
    percentage_saved: float

from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, Boolean
from sqlalchemy.orm import relationship
from datetime import datetime
from app.core.database import Base

class Alert(Base):
    __tablename__ = "alerts"

    id = Column(Integer, primary_key=True, index=True)
    alert_type = Column(String, index=True) # CPU, Memory, Disk, Database, API, Network
    metric_value = Column(Float)
    service_name = Column(String, index=True)
    severity_label = Column(String) # Low, Medium, High, Critical
    timestamp = Column(DateTime, default=datetime.utcnow)
    status = Column(String, default="open") # open, acknowledged, resolved

    # Relationship to priority score
    priority_score = relationship("PriorityScore", back_populates="alert", uselist=False, cascade="all, delete-orphan")

class PriorityScore(Base):
    __tablename__ = "priority_scores"

    id = Column(Integer, primary_key=True, index=True)
    alert_id = Column(Integer, ForeignKey("alerts.id"), unique=True)
    impact_score = Column(Float)
    urgency_score = Column(Float)
    historical_weight = Column(Float)
    composite_score = Column(Float) # The 0-100 value driving rank order
    rank = Column(Integer, nullable=True) # Current position in active queue
    llm_reasoning = Column(String, nullable=True)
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

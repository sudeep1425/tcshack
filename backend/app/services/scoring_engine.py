from sqlalchemy.orm import Session
from app.core.config import settings
from app.models import HistoricalIncident

def calculate_impact_score(severity: str, service_name: str) -> float:
    # 1. Base score from severity label
    severity_map = {
        "critical": 100.0,
        "high": 70.0,
        "medium": 40.0,
        "low": 15.0
    }
    base_score = severity_map.get(severity.lower(), 10.0)
    
    # 2. Multiply by service criticality
    criticality = settings.get_service_criticality(service_name)
    
    # Cap impact score at 100
    impact = min(base_score * criticality, 100.0)
    return round(impact, 2)

def calculate_urgency_score(alert_type: str, metric_value: float) -> float:
    # Scale metric_value relative to its standard critical thresholds
    # to yield a score out of 100.
    urgency = 0.0
    
    a_type = alert_type.lower()
    if a_type == "cpu":
        # 100% is the failure limit
        urgency = (metric_value / 100.0) * 100.0
    elif a_type == "memory":
        # 100% is the failure limit
        urgency = (metric_value / 100.0) * 100.0
    elif a_type == "disk":
        # 100% is the failure limit
        urgency = (metric_value / 100.0) * 100.0
    elif a_type == "database":
        # Usually percentage connection pool or DB CPU. 100% limit.
        urgency = (metric_value / 100.0) * 100.0
    elif a_type == "api":
        # Metric is latency in ms. Let's assume 1000ms or higher is critical (100 score).
        # Scale: 1000ms -> 100 score, 500ms -> 50 score
        urgency = (metric_value / 1000.0) * 100.0
    elif a_type == "network":
        # Metric is either packet loss (e.g. 5%) or latency.
        # Let's assume percentage packet loss where 10% packet loss -> 100 score.
        urgency = (metric_value / 10.0) * 100.0
    else:
        # Generic fallback
        urgency = metric_value if metric_value <= 100.0 else 100.0
        
    # Clamp between 0.0 and 100.0
    urgency = max(0.0, min(urgency, 100.0))
    return round(urgency, 2)

def calculate_historical_weight(db: Session, alert_type: str, severity: str) -> float:
    if db is None:
        # Default weights based on general statistics
        defaults = {
            ("database", "critical"): 90.0,
            ("database", "high"): 70.0,
            ("database", "medium"): 30.0,
            ("api", "critical"): 60.0,
            ("api", "high"): 60.0,
            ("api", "medium"): 15.0,
            ("network", "critical"): 50.0,
            ("network", "high"): 50.0,
            ("disk", "critical"): 45.0,
            ("cpu", "critical"): 25.0,
            ("memory", "critical"): 25.0,
        }
        return defaults.get((alert_type.lower(), severity.lower()), 15.0)

    try:
        # Query matching historical incidents
        total_matching = db.query(HistoricalIncident).filter(
            HistoricalIncident.alert_type == alert_type,
            HistoricalIncident.severity == severity
        ).count()
        
        if total_matching == 0:
            # Fallback to general type statistics
            total_matching_type = db.query(HistoricalIncident).filter(
                HistoricalIncident.alert_type == alert_type
            ).count()
            if total_matching_type == 0:
                return 15.0 # baseline
            
            failures_type = db.query(HistoricalIncident).filter(
                HistoricalIncident.alert_type == alert_type,
                HistoricalIncident.system_failed == True
            ).count()
            return round((failures_type / total_matching_type) * 100.0, 2)
            
        failures = db.query(HistoricalIncident).filter(
            HistoricalIncident.alert_type == alert_type,
            HistoricalIncident.severity == severity,
            HistoricalIncident.system_failed == True
        ).count()
        
        return round((failures / total_matching) * 100.0, 2)
    except Exception:
        return 15.0

def calculate_composite_score(impact: float, urgency: float, historical_weight: float) -> float:
    score = (
        settings.IMPACT_WEIGHT * impact +
        settings.URGENCY_WEIGHT * urgency +
        settings.HISTORICAL_WEIGHT * historical_weight
    )
    return round(score, 2)

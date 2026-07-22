import json
import re
from datetime import datetime
from sqlalchemy.orm import Session
from google import genai
from google.genai import types
from app.core.config import settings
from app.models import Alert, PriorityScore, HistoricalIncident


# ---------- helpers ----------

def _json_safe(obj):
    """Recursively convert any dict value that's a datetime to an ISO string."""
    if isinstance(obj, dict):
        return {k: _json_safe(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [_json_safe(v) for v in obj]
    if isinstance(obj, datetime):
        return obj.isoformat()
    return obj


def get_historical_context(db: Session, alert_type: str, severity: str) -> str:
    if db is None:
        return "No historical incident database available."
    try:
        incidents = (
            db.query(HistoricalIncident)
            .filter(
                HistoricalIncident.alert_type == alert_type,
                HistoricalIncident.severity == severity,
            )
            .all()
        )
        if not incidents:
            return (
                f"No direct historical data found for {severity} {alert_type} alerts."
            )

        total = len(incidents)
        failures = sum(1 for i in incidents if i.system_failed)
        avg_time = sum(i.resolved_in_minutes for i in incidents) / total

        return (
            f"Historically, there are {total} incidents matching '{alert_type}' "
            f"with severity '{severity}'. Of these, {failures} "
            f"({round(failures / total * 100, 1)}%) caused system outages. "
            f"Average resolution time was {round(avg_time, 1)} minutes."
        )
    except Exception as e:
        return f"Error retrieving historical context: {str(e)}"


def generate_fallback_rationale(alert: Alert, priority_score: PriorityScore) -> dict:
    """High-quality template reasoning when Gemini is unavailable."""
    score = priority_score.composite_score
    if score >= 85:
        rank = 5
    elif score >= 70:
        rank = 4
    elif score >= 55:
        rank = 3
    elif score >= 35:
        rank = 2
    else:
        rank = 1

    actions = {
        "database": (
            f"Investigate active connection counts and lock contentions "
            f"in {alert.service_name}."
        ),
        "cpu": (
            f"Scale pods/instances or identify runaway processes "
            f"on {alert.service_name}."
        ),
        "memory": (
            f"Check for memory leaks or JVM garbage-collection pauses "
            f"in {alert.service_name}."
        ),
        "disk": (
            f"Verify log rotation policies or clear temporary storage folders "
            f"in {alert.service_name}."
        ),
        "api": (
            "Examine upstream network latencies, database locks, or external "
            "API dependencies."
        ),
        "network": (
            "Review transit routers, load-balancer throughput, or packet-loss "
            "statistics on the VPC interface."
        ),
    }
    recommended_action = actions.get(
        alert.alert_type.lower(),
        f"Review service logs and system metrics for {alert.service_name}.",
    )

    reasoning = (
        f"This {alert.alert_type} alert (value: {alert.metric_value}) on "
        f"{alert.service_name} received a composite score of {score}/100. "
        f"Impact score: {priority_score.impact_score} (severity: {alert.severity_label}), "
        f"urgency score: {priority_score.urgency_score}. Historical correlation to "
        f"system failures for this type is {priority_score.historical_weight}%."
    )

    return {
        "priority_rank": rank,
        "reasoning": reasoning,
        "recommended_action": recommended_action,
        "confidence": 0.80,
    }


# ---------- main public function ----------

def generate_llm_rationale(
    db: Session, alert: Alert, priority_score: PriorityScore
) -> dict:
    """Call Gemini to generate a human-readable rationale for the alert score."""

    if not settings.GEMINI_API_KEY:
        print("[LLM] No GEMINI_API_KEY found — using fallback rationale.")
        return generate_fallback_rationale(alert, priority_score)

    try:
        client = genai.Client(api_key=settings.GEMINI_API_KEY)

        hist_context = get_historical_context(db, alert.alert_type, alert.severity_label)
        service_criticality = settings.get_service_criticality(alert.service_name)

        prompt = f"""You are a Site Reliability Engineering (SRE) assistant.
You are given an incoming system alert, its computed impact and urgency scores, \
and historical incident data.
Your job is to explain the priority in plain language and recommend one immediate action.

Respond ONLY with a valid JSON object. No markdown. No explanation outside the JSON.

Schema:
{{
  "priority_rank": <integer 1-5, where 5 is most critical>,
  "reasoning": "<2-3 plain-language sentences citing severity, service criticality, \
metric value, and historical data>",
  "recommended_action": "<one concrete operational recommendation>",
  "confidence": <float 0.0-1.0>
}}

Alert Details:
- Type: {alert.alert_type}
- Metric Value: {alert.metric_value}
- Service: {alert.service_name} (criticality multiplier: {service_criticality})
- Severity: {alert.severity_label}

Computed Scores:
- Impact Score:  {priority_score.impact_score}/100
- Urgency Score: {priority_score.urgency_score}/100
- Historical Outage Probability: {priority_score.historical_weight}%

Historical Context:
{hist_context}

Generate the JSON now:"""

        response = client.models.generate_content(
            model="gemini-2.5-flash",
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                temperature=0.2,
            ),
        )

        text = response.text.strip()
        # Strip accidental markdown fences
        text = re.sub(r"^```(?:json)?\s*", "", text)
        text = re.sub(r"\s*```$", "", text)

        data = json.loads(text)

        required_keys = ["priority_rank", "reasoning", "recommended_action", "confidence"]
        if all(k in data for k in required_keys):
            print(
                f"[LLM] Gemini rationale generated for alert {alert.id} "
                f"(confidence: {data['confidence']})"
            )
            return data

        raise ValueError(f"Missing keys in Gemini response: {list(data.keys())}")

    except Exception as e:
        print(f"[LLM] Gemini API error: {e} — falling back to template rationale.")
        return generate_fallback_rationale(alert, priority_score)

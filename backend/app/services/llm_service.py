import json
import re
from sqlalchemy.orm import Session
import google.generativeai as genai
from app.core.config import settings
from app.models import Alert, PriorityScore, HistoricalIncident

def get_historical_context(db: Session, alert_type: str, severity: str) -> str:
    if db is None:
        return "No historical incident database available."
        
    try:
        # Get count of outages vs non-outages
        incidents = db.query(HistoricalIncident).filter(
            HistoricalIncident.alert_type == alert_type,
            HistoricalIncident.severity == severity
        ).all()
        
        if not incidents:
            return f"No direct historical data found for {severity} {alert_type} alerts."
            
        total = len(incidents)
        failures = sum(1 for i in incidents if i.system_failed)
        avg_time = sum(i.resolved_in_minutes for i in incidents) / total
        
        context = (
            f"Historically, there are {total} incidents matching '{alert_type}' with severity '{severity}'. "
            f"Of these, {failures} ({round(failures/total*100, 1)}%) caused system outages. "
            f"Average resolution time was {round(avg_time, 1)} minutes."
        )
        return context
    except Exception as e:
        return f"Error retrieving historical context: {str(e)}"

def generate_fallback_rationale(alert: Alert, priority_score: PriorityScore, db: Session = None) -> dict:
    """Generates a high-quality template-based reasoning if Gemini is unavailable."""
    # Map composite score to 1-5 rank
    # 0-35: 1 (Low), 35-55: 2 (Minor), 55-70: 3 (Medium), 70-85: 4 (High), 85-100: 5 (Critical)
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

    type_lower = alert.alert_type.lower()
    
    # Custom template recommendations based on type
    actions = {
        "database": f"Investigate active connection counts and lock contentions in {alert.service_name}.",
        "cpu": f"Scale pods/instances or identify runaway processes on {alert.service_name}.",
        "memory": f"Check for memory leaks or JVM garbage collection pauses in {alert.service_name}.",
        "disk": f"Verify log rotation policies or clear temporary storage folders in {alert.service_name}.",
        "api": f"Examine upstream network latencies, database locks, or external API dependencies.",
        "network": f"Review transit routers, load balancer throughput, or packet loss statistics on the VPC interface."
    }
    recommended_action = actions.get(type_lower, f"Review service logs and system metrics for {alert.service_name}.")

    reasoning = (
        f"This alert for {alert.alert_type} (value: {alert.metric_value}) on {alert.service_name} "
        f"is prioritised with a composite score of {score}/100. This reflects an impact score of "
        f"{priority_score.impact_score} (based on severity {alert.severity_label}) and an urgency score "
        f"of {priority_score.urgency_score}. Historical correlation to system failures for this type is "
        f"{priority_score.historical_weight}%."
    )

    return {
        "priority_rank": rank,
        "reasoning": reasoning,
        "recommended_action": recommended_action,
        "confidence": 0.80
    }

def generate_llm_rationale(db: Session, alert: Alert, priority_score: PriorityScore) -> dict:
    # If API key is not configured, immediately use fallback
    if not settings.GEMINI_API_KEY:
        return generate_fallback_rationale(alert, priority_score, db)
        
    try:
        # Configure Gemini
        genai.configure(api_key=settings.GEMINI_API_KEY)
        model = genai.GenerativeModel("gemini-2.5-flash")
        
        hist_context = get_historical_context(db, alert.alert_type, alert.severity_label)
        
        system_prompt = (
            "You are a Site Reliability Engineering (SRE) assistant. "
            "You are given an incoming alert, its computed impact and urgency scores, and historical incident correlation data.\n"
            "Your task is to write a natural language explanation of the priority and recommend an immediate action.\n"
            "Respond ONLY with a valid JSON object matching this schema:\n"
            "{\n"
            '  "priority_rank": int (1 to 5, where 5 is most critical),\n'
            '  "reasoning": "string (2-3 concise sentences explaining the priority score based on severity, service criticality, metric urgency, and history)",\n'
            '  "recommended_action": "string (one concise operational troubleshooting recommendation)",\n'
            '  "confidence": float (0.0 to 1.0 representing logic confidence)\n'
            "}\n"
            "Do not include any Markdown wraps (like ```json) in your response, return raw JSON string."
        )
        
        user_prompt = (
            f"Alert Type: {alert.alert_type}\n"
            f"Metric Value: {alert.metric_value}\n"
            f"Service Name: {alert.service_name} (Criticality Multiplier: {settings.get_service_criticality(alert.service_name)})\n"
            f"Severity Label: {alert.severity_label}\n"
            f"Computed Scores:\n"
            f"- Impact Score: {priority_score.impact_score}/100\n"
            f"- Urgency Score: {priority_score.urgency_score}/100\n"
            f"- Historical Outage Probability: {priority_score.historical_weight}%\n"
            f"Historical Context:\n{hist_context}\n\n"
            f"Generate the priority rationale JSON:"
        )
        
        # Combine system and user prompts
        full_prompt = f"{system_prompt}\n\nUser Input:\n{user_prompt}"
        
        response = model.generate_content(
            full_prompt,
            generation_config={"response_mime_type": "application/json"}
        )
        
        # Parse the JSON response
        text = response.text.strip()
        
        # Sometimes model wraps it in markdown blocks anyway
        if text.startswith("```"):
            # Strip ```json and ```
            text = re.sub(r"^```(?:json)?\n", "", text)
            text = re.sub(r"\n```$", "", text)
            
        data = json.loads(text)
        
        # Validate keys
        required_keys = ["priority_rank", "reasoning", "recommended_action", "confidence"]
        if all(k in data for k in required_keys):
            return data
            
        raise ValueError("Missing keys in LLM JSON response")
        
    except Exception as e:
        print(f"Error calling Gemini: {str(e)}")
        # Fall back gracefully so system never crashes
        return generate_fallback_rationale(alert, priority_score, db)

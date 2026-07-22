import csv
import os
import random
from datetime import datetime, timedelta

def main():
    os.makedirs("data", exist_ok=True)
    
    # 1. Generate historical_incidents.csv
    incident_types = ["CPU", "Memory", "Disk", "Database", "API", "Network"]
    severities = ["Low", "Medium", "High", "Critical"]
    services = ["payment-service", "auth-service", "notification-service", "order-service", "recommendation-service", "inventory-service"]
    
    historical_file = os.path.join("data", "historical_incidents.csv")
    print(f"Generating {historical_file}...")
    
    historical_data = []
    # Let's generate 200 incidents
    for i in range(1, 201):
        alert_type = random.choice(incident_types)
        severity = random.choice(severities)
        
        # Determine system failure probability based on type and severity
        fail_prob = 0.05
        if alert_type == "Database":
            if severity == "Critical":
                fail_prob = 0.90
            elif severity == "High":
                fail_prob = 0.70
            elif severity == "Medium":
                fail_prob = 0.30
        elif alert_type == "API":
            if severity in ["Critical", "High"]:
                fail_prob = 0.60
            else:
                fail_prob = 0.15
        elif alert_type == "Network":
            if severity in ["Critical", "High"]:
                fail_prob = 0.50
        elif alert_type == "Disk":
            if severity == "Critical":
                fail_prob = 0.45
        elif alert_type == "CPU" or alert_type == "Memory":
            if severity == "Critical":
                fail_prob = 0.25
        
        system_failed = random.random() < fail_prob
        
        # Resolved in minutes logic
        if system_failed:
            resolved_in_minutes = random.randint(45, 240)
        else:
            resolved_in_minutes = random.randint(5, 60)
            
        # Write notes
        service = random.choice(services)
        notes = ""
        if system_failed:
            notes = f"Service outage triggered by {alert_type} failure on {service}. Customer impact occurred."
        else:
            notes = f"Routine alert for {alert_type} usage on {service}. Mitigated without user-facing outage."
            
        historical_data.append({
            "id": i,
            "alert_type": alert_type,
            "severity": severity,
            "resolved_in_minutes": resolved_in_minutes,
            "system_failed": int(system_failed),
            "notes": notes
        })
        
    with open(historical_file, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=["id", "alert_type", "severity", "resolved_in_minutes", "system_failed", "notes"])
        writer.writeheader()
        writer.writerows(historical_data)
        
    # 2. Generate synthetic_alerts.csv
    active_alerts_file = os.path.join("data", "synthetic_alerts.csv")
    print(f"Generating {active_alerts_file}...")
    
    active_alerts = [
        # Crucial database alert that should rank high
        {"alert_type": "Database", "metric_value": 98.5, "service_name": "auth-service", "severity_label": "Critical", "status": "open"},
        {"alert_type": "Database", "metric_value": 92.0, "service_name": "payment-service", "severity_label": "High", "status": "open"},
        # CPU/Memory alerts
        {"alert_type": "CPU", "metric_value": 95.2, "service_name": "recommendation-service", "severity_label": "High", "status": "open"},
        {"alert_type": "CPU", "metric_value": 85.0, "service_name": "notification-service", "severity_label": "Medium", "status": "open"},
        {"alert_type": "Memory", "metric_value": 91.1, "service_name": "order-service", "severity_label": "High", "status": "open"},
        {"alert_type": "Memory", "metric_value": 78.4, "service_name": "inventory-service", "severity_label": "Medium", "status": "open"},
        # API latency alert
        {"alert_type": "API", "metric_value": 450.0, "service_name": "payment-service", "severity_label": "Critical", "status": "open"},
        {"alert_type": "API", "metric_value": 120.0, "service_name": "order-service", "severity_label": "Medium", "status": "open"},
        # Network packet loss/latency
        {"alert_type": "Network", "metric_value": 5.2, "service_name": "auth-service", "severity_label": "High", "status": "open"},
        {"alert_type": "Network", "metric_value": 0.8, "service_name": "recommendation-service", "severity_label": "Low", "status": "open"},
        # Disk usage
        {"alert_type": "Disk", "metric_value": 99.1, "service_name": "inventory-service", "severity_label": "Critical", "status": "open"},
        {"alert_type": "Disk", "metric_value": 72.3, "service_name": "notification-service", "severity_label": "Low", "status": "open"},
    ]
    
    # Add a timestamp to them
    base_time = datetime.now() - timedelta(minutes=30)
    for i, alert in enumerate(active_alerts):
        # Stagger alerts over the last 30 minutes
        timestamp = base_time + timedelta(minutes=i*2)
        alert["timestamp"] = timestamp.isoformat()
        
    with open(active_alerts_file, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=["alert_type", "metric_value", "service_name", "severity_label", "status", "timestamp"])
        writer.writeheader()
        writer.writerows(active_alerts)
        
    print("Done generating synthetic data.")

if __name__ == "__main__":
    main()

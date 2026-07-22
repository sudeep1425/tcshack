import os
import sqlite3
import csv
import json
import io
import tempfile
from typing import Dict, Any, List
from datetime import datetime

def parse_and_analyze_db_file(file_content: bytes, filename: str) -> Dict[str, Any]:
    """
    Parses an uploaded database file (.db, .sqlite, .csv, .json, .sql),
    extracts schema, row counts, risk metrics, and generates AI diagnostic summaries.
    """
    ext = os.path.splitext(filename)[1].lower()
    file_size = len(file_content)

    tables_count = 1
    table_names = ["records"]
    schema_fields = []
    parsed_records: List[Dict[str, Any]] = []

    if ext in [".db", ".sqlite", ".sqlite3"]:
        file_type = "SQLite Database"
        # Write to temporary file for sqlite3 engine access
        with tempfile.NamedTemporaryFile(delete=False, suffix=ext) as tmp:
            tmp.write(file_content)
            tmp_path = tmp.name

        try:
            conn = sqlite3.connect(tmp_path)
            cursor = conn.cursor()
            
            # Fetch tables
            cursor.execute("SELECT name FROM sqlite_master WHERE type='table';")
            tables = cursor.fetchall()
            table_names = [t[0] for t in tables if not t[0].startswith("sqlite_")]
            tables_count = len(table_names)

            if not table_names:
                table_names = ["main"]

            target_table = table_names[0]
            cursor.execute(f"PRAGMA table_info({target_table});")
            columns_info = cursor.fetchall()
            schema_fields = [c[1] for c in columns_info]

            cursor.execute(f"SELECT * FROM {target_table} LIMIT 500;")
            rows = cursor.fetchall()

            for row in rows:
                row_dict = dict(zip(schema_fields, row))
                parsed_records.append(standardize_record(row_dict))

            conn.close()
        finally:
            if os.path.exists(tmp_path):
                os.remove(tmp_path)

    elif ext == ".csv":
        file_type = "CSV Database Export"
        content_str = file_content.decode("utf-8", errors="ignore")
        reader = csv.DictReader(io.StringIO(content_str))
        schema_fields = reader.fieldnames or []
        for idx, row in enumerate(reader):
            if idx >= 500:
                break
            parsed_records.append(standardize_record(row))
        table_names = ["csv_records"]

    elif ext == ".json":
        file_type = "JSON Data Store"
        content_str = file_content.decode("utf-8", errors="ignore")
        data = json.loads(content_str)
        if isinstance(data, dict):
            # Check if wrapped in key
            data = data.get("alerts") or data.get("incidents") or data.get("records") or [data]
        
        if isinstance(data, list) and len(data) > 0:
            schema_fields = list(data[0].keys()) if isinstance(data[0], dict) else ["val"]
            for row in data[:500]:
                if isinstance(row, dict):
                    parsed_records.append(standardize_record(row))
        table_names = ["json_records"]

    else:
        # Fallback text / SQL script
        file_type = f"{ext.upper().replace('.', '')} File"
        content_str = file_content.decode("utf-8", errors="ignore")
        lines = [line.strip() for line in content_str.splitlines() if line.strip()]
        schema_fields = ["raw_entry"]
        table_names = ["sql_statements"]
        for idx, line in enumerate(lines[:100]):
            parsed_records.append({
                "alert_type": "Database",
                "metric_value": 75.0,
                "service_name": "db-query",
                "severity_label": "Medium",
                "timestamp": datetime.utcnow().isoformat(),
                "predicted_composite_score": 60.0,
                "risk_level": "MEDIUM"
            })

    # Risk metrics calculation
    risk_summary = {
        "CRITICAL": 0,
        "HIGH": 0,
        "MEDIUM": 0,
        "LOW": 0
    }

    critical_services = {}

    for rec in parsed_records:
        score = rec.get("predicted_composite_score", 50.0)
        svc = rec.get("service_name", "unknown")

        if score >= 80:
            risk_summary["CRITICAL"] += 1
            critical_services[svc] = critical_services.get(svc, 0) + 1
        elif score >= 65:
            risk_summary["HIGH"] += 1
        elif score >= 45:
            risk_summary["MEDIUM"] += 1
        else:
            risk_summary["LOW"] += 1

    # AI Diagnostic summary construction
    total = len(parsed_records)
    crit_count = risk_summary["CRITICAL"]
    high_count = risk_summary["HIGH"]
    top_svc = max(critical_services, key=critical_services.get) if critical_services else "core-services"

    if crit_count > 0 or high_count > 0:
        ai_insights = (
            f"Analyzed {total} records from '{filename}'. Identified {crit_count} Critical and {high_count} High priority "
            f"incidents inside database. Primary service risk concentration detected in '{top_svc}'. "
            f"Recommend immediate automated batch triage and incident response."
        )
    else:
        ai_insights = (
            f"Successfully parsed database file '{filename}' with {total} records across {tables_count} table(s). "
            f"Database health appears stable with low baseline severity scores. Ready for queue ingestion."
        )

    return {
        "filename": filename,
        "file_size_bytes": file_size,
        "file_type": file_type,
        "tables_count": tables_count,
        "table_names": table_names,
        "total_records": len(parsed_records),
        "schema_fields": schema_fields,
        "risk_summary": risk_summary,
        "ai_insights": ai_insights,
        "parsed_records": parsed_records
    }

def standardize_record(raw: Dict[str, Any]) -> Dict[str, Any]:
    """Normalizes raw database table columns into standardized Alert schema fields."""
    # Find alert type
    alert_type = str(
        raw.get("alert_type") or raw.get("type") or raw.get("category") or raw.get("metric_name") or "Database"
    )
    if "cpu" in alert_type.lower():
        alert_type = "CPU"
    elif "mem" in alert_type.lower():
        alert_type = "Memory"
    elif "disk" in alert_type.lower():
        alert_type = "Disk"
    elif "api" in alert_type.lower():
        alert_type = "API"
    elif "net" in alert_type.lower():
        alert_type = "Network"
    else:
        alert_type = "Database"

    # Find metric value
    val_raw = raw.get("metric_value") or raw.get("value") or raw.get("metric") or raw.get("utilization") or 75.0
    try:
        metric_value = float(val_raw)
    except (ValueError, TypeError):
        metric_value = 75.0

    # Find service name
    service_name = str(
        raw.get("service_name") or raw.get("service") or raw.get("host") or raw.get("app") or "backend-db"
    )

    # Find severity
    severity = str(
        raw.get("severity_label") or raw.get("severity") or raw.get("level") or raw.get("priority") or "High"
    ).capitalize()
    if severity not in ["Critical", "High", "Medium", "Low", "Info"]:
        severity = "High" if metric_value > 85 else "Medium"

    # Estimate composite score
    base_impact = 90.0 if severity == "Critical" else (75.0 if severity == "High" else (50.0 if severity == "Medium" else 30.0))
    predicted_score = round(min(99.9, (base_impact * 0.5) + (metric_value * 0.5)), 1)

    if predicted_score >= 80:
        risk_level = "CRITICAL"
    elif predicted_score >= 65:
        risk_level = "HIGH"
    elif predicted_score >= 45:
        risk_level = "MEDIUM"
    else:
        risk_level = "LOW"

    timestamp = str(raw.get("timestamp") or raw.get("time") or raw.get("created_at") or datetime.utcnow().isoformat())

    return {
        "alert_type": alert_type,
        "metric_value": metric_value,
        "service_name": service_name,
        "severity_label": severity,
        "timestamp": timestamp,
        "predicted_composite_score": predicted_score,
        "risk_level": risk_level
    }

def generate_sample_database_file() -> bytes:
    """Generates an in-memory SQLite database file pre-populated with sample incident records."""
    mem_db = sqlite3.connect(":memory:")
    cursor = mem_db.cursor()

    cursor.execute("""
        CREATE TABLE incident_alerts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            alert_type TEXT,
            metric_value REAL,
            service_name TEXT,
            severity_label TEXT,
            timestamp TEXT,
            status TEXT
        )
    """)

    sample_data = [
        ("Database", 96.8, "postgresql-primary", "Critical", datetime.utcnow().isoformat(), "open"),
        ("CPU", 92.4, "auth-service", "Critical", datetime.utcnow().isoformat(), "open"),
        ("Memory", 88.1, "redis-cache", "High", datetime.utcnow().isoformat(), "open"),
        ("API", 78.5, "payment-gateway", "High", datetime.utcnow().isoformat(), "open"),
        ("Disk", 94.0, "analytics-db", "Critical", datetime.utcnow().isoformat(), "open"),
        ("Network", 62.3, "ingress-router", "Medium", datetime.utcnow().isoformat(), "open"),
        ("Database", 45.0, "read-replica-01", "Low", datetime.utcnow().isoformat(), "open"),
    ]

    cursor.executemany("""
        INSERT INTO incident_alerts (alert_type, metric_value, service_name, severity_label, timestamp, status)
        VALUES (?, ?, ?, ?, ?, ?)
    """, sample_data)

    mem_db.commit()

    # Dump SQLite binary buffer
    tmp_file = tempfile.NamedTemporaryFile(delete=False, suffix=".db")
    tmp_file.close()

    disk_conn = sqlite3.connect(tmp_file.name)
    mem_db.backup(disk_conn)
    disk_conn.close()
    mem_db.close()

    with open(tmp_file.name, "rb") as f:
        data = f.read()

    if os.path.exists(tmp_file.name):
        os.remove(tmp_file.name)

    return data

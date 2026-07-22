import pytest
from app.services.db_analyzer import parse_and_analyze_db_file, generate_sample_database_file

def test_generate_and_parse_sample_database():
    # 1. Generate sample database binary
    db_bytes = generate_sample_database_file()
    assert len(db_bytes) > 0

    # 2. Parse sample database
    analysis = parse_and_analyze_db_file(db_bytes, "test_sample.db")

    assert analysis["filename"] == "test_sample.db"
    assert analysis["file_type"] == "SQLite Database"
    assert analysis["total_records"] > 0
    assert "CRITICAL" in analysis["risk_summary"]
    assert len(analysis["parsed_records"]) > 0

def test_parse_csv_database():
    csv_content = b"alert_type,metric_value,service_name,severity_label\nDatabase,95 text,payment-service,Critical\nCPU,88.2,auth-service,High\n"
    analysis = parse_and_analyze_db_file(csv_content, "alerts_export.csv")

    assert analysis["filename"] == "alerts_export.csv"
    assert analysis["file_type"] == "CSV Database Export"
    assert analysis["total_records"] == 2
    assert analysis["parsed_records"][0]["alert_type"] == "Database"

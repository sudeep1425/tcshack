from app.services.scoring_engine import (
    calculate_impact_score,
    calculate_urgency_score,
    calculate_historical_weight,
    calculate_composite_score
)

def test_calculate_impact_score():
    # auth-service criticality is 1.4. Impact capped at 100.
    assert calculate_impact_score("Critical", "auth-service") == 100.0
    # base is 70.0, multiplier for payment-service is 1.5. 70 * 1.5 = 105.0 -> capped at 100.
    assert calculate_impact_score("High", "payment-service") == 100.0
    # base is 40.0, multiplier for payment-service is 1.5. 40 * 1.5 = 60.0.
    assert calculate_impact_score("Medium", "payment-service") == 60.0
    # base is 15.0, multiplier for notification-service is 0.7. 15 * 0.7 = 10.5
    assert calculate_impact_score("Low", "notification-service") == 10.5
    # unknown service falls back to 1.0. 70 * 1.0 = 70.0
    assert calculate_impact_score("High", "unknown-service") == 70.0

def test_calculate_urgency_score():
    # CPU scales directly (percent)
    assert calculate_urgency_score("CPU", 95.0) == 95.0
    # Clamped at 100
    assert calculate_urgency_score("CPU", 110.0) == 100.0
    # API scales 1000ms -> 100
    assert calculate_urgency_score("API", 500.0) == 50.0
    assert calculate_urgency_score("API", 1500.0) == 100.0
    # Network scales 10% -> 100
    assert calculate_urgency_score("Network", 2.5) == 25.0
    assert calculate_urgency_score("Network", 0.0) == 0.0

def test_calculate_historical_weight_defaults():
    # Test fallback weights when DB session is None
    assert calculate_historical_weight(None, "Database", "Critical") == 90.0
    assert calculate_historical_weight(None, "CPU", "Critical") == 25.0
    assert calculate_historical_weight(None, "Unknown", "Unknown") == 15.0

def test_calculate_composite_score():
    # composite = 0.40 * impact + 0.35 * urgency + 0.25 * historical
    # 0.40*80 + 0.35*60 + 0.25*50 = 32 + 21 + 12.5 = 65.5
    assert calculate_composite_score(80.0, 60.0, 50.0) == 65.5
    # 0.40*100 + 0.35*100 + 0.25*100 = 100
    assert calculate_composite_score(100.0, 100.0, 100.0) == 100.0

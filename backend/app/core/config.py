import os
from dotenv import load_dotenv

# Load .env file from backend directory
load_dotenv(dotenv_path=os.path.join(os.path.dirname(__file__), "..", "..", ".env"))

class Settings:
    PROJECT_NAME: str = "Performance Engineering Alert Prioritization Assistant"
    DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite:///./alerts.db")
    
    # Gemini Configuration
    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")
    
    # Scoring weights (must sum to 1.0)
    IMPACT_WEIGHT: float = 0.40
    URGENCY_WEIGHT: float = 0.35
    HISTORICAL_WEIGHT: float = 0.25
    
    # Service criticality weights
    SERVICE_CRITICALITY = {
        "payment-service": 1.5,
        "auth-service": 1.4,
        "order-service": 1.2,
        "inventory-service": 1.1,
        "recommendation-service": 0.8,
        "notification-service": 0.7
    }
    
    def get_service_criticality(self, service_name: str) -> float:
        return self.SERVICE_CRITICALITY.get(service_name.lower(), 1.0)

settings = Settings()

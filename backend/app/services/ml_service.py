import sys
import os
import re
from app.core.config import settings

# Hybrid import strategy to use the ML models
ML_PATH = os.path.abspath(os.path.join(os.path.dirname(__file__), settings.ML_DIR))
sys.path.append(ML_PATH)

try:
    from inference.predict import RealTimeInference
except ImportError:
    # This might happen in development if paths are tricky, but adding to sys.path should work
    print(f"Warning: Could not import RealTimeInference from {ML_PATH}")
    RealTimeInference = None

class MLService:
    _instance = None
    
    def __new__(cls):
        if cls._instance is None:
            cls._instance = super(MLService, cls).__new__(cls)
            cls._instance._init_detector()
        return cls._instance

    def _init_detector(self):
        if RealTimeInference is None:
            self.detector = None
            return
            
        self.detector = RealTimeInference(
            lstm_model_path=os.path.join(ML_PATH, "models/lstm_model.h5"),
            prophet_model_path=os.path.join(ML_PATH, "models/prophet_model.pkl"),
            event_mapping_path=os.path.join(ML_PATH, "models/event_mapping.pkl"),
            templates_path=os.path.join(ML_PATH, "data/templates.csv")
        )
        
        # Regex patterns for parsing (duplicated from parser.py for reliability)
        self.regex_patterns = [
            (r'blk_-?\d+', 'blk_<*>'),
            (r'\d+\.\d+\.\d+\.\d+', 'IP'),
            (r'/\d+\.\d+\.\d+\.\d+:\d+', 'Source/Dest'),
            (r'\b\d+\b', '<*>')
        ]

    def parse_message(self, message):
        template = message
        for pattern, replacement in self.regex_patterns:
            template = re.sub(pattern, replacement, template)
        return template

    def _heuristic_check(self, message: str) -> float:
        """Fallback for logs the ML model doesn't recognize."""
        msg_upper = message.upper()
        if any(w in msg_upper for w in ["ERROR", "CRITICAL", "FATAL", "FAILURE", "TIMEOUT"]):
            return 0.9
        if any(w in msg_upper for w in ["WARN", "WARNING", "SLOW"]):
            return 0.45
        return 0.0

    async def predict_combined(self, message: str, timestamp=None, sequence=None):
        if not self.detector:
            return 0.0, False, "Unknown"
        
        event_id = self.detector._get_event_id(message)
        
        # 1. ML-Based Scores
        lstm_score = 0.0
        lstm_anomaly = False
        if event_id != "Unknown":
            current_seq = sequence if sequence else [event_id]
            lstm_score, lstm_anomaly = self.detector.predict_lstm_anomaly(current_seq)
            
        # 2. Heuristic-Based Score (Critical for unknown production logs)
        heuristic_score = self._heuristic_check(message)
        
        # 3. Prophet Score (Time-Series)
        prophet_anomaly = False
        if timestamp:
            prophet_anomaly = self.detector.predict_prophet_anomaly(timestamp, 1)
            
        # 4. Final Combination
        # We take the max of ML and Heuristic for robustness
        prophet_score = 1.0 if prophet_anomaly else 0.0
        ml_score = 0.7 * lstm_score + 0.3 * prophet_score
        
        final_score = max(ml_score, heuristic_score)
        
        # Final Label
        is_anomaly = final_score > 0.5 or lstm_anomaly or prophet_anomaly
        
        return final_score, is_anomaly, event_id

ml_service = MLService()

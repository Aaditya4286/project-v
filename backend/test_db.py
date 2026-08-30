import os
import sys
sys.path.append(os.path.dirname(os.path.abspath(__file__)))
if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8")

from app.db import (
    record_price_point,
    get_price_history_summary,
    save_price_alert,
    save_scam_report,
    get_scam_flags_count,
    save_telemetry_event,
    get_db_analytics_summary
)

def test_db_layer():
    print("--- 1. Testing Price History Tracking ---")
    test_url = "https://www.amazon.in/dp/B07PR1CL3S?ref=sr_1_1&tag=test"
    record_price_point(test_url, "boAt Rockerz 450", "₹1,499", "₹3,990", "Amazon")
    record_price_point(test_url, "boAt Rockerz 450", "₹1,299", "₹3,990", "Amazon")
    
    summary = get_price_history_summary(test_url, "₹1,399")
    print("Price Summary:", summary)
    assert summary["data_points_count"] >= 2, "Expected at least 2 price points"
    assert "₹1,299" in summary["lowest_price"], f"Expected lowest price ₹1,299, got {summary['lowest_price']}"
    print("[PASS] Price history tracking verified.")

    print("\n--- 2. Testing Price Alert Subscription ---")
    alert_res = save_price_alert(
        email="shopper@example.com",
        url=test_url,
        title="boAt Rockerz 450",
        target_price=1199.0,
        current_price_display="₹1,399"
    )
    print("Alert Res:", alert_res)
    assert alert_res["success"] is True
    print("[PASS] Price alert subscription verified.")

    print("\n--- 3. Testing Scam Reporting Persistence ---")
    flags = save_scam_report({
        "url": test_url,
        "title": "boAt Rockerz 450",
        "seller": "Fake Merchant",
        "reason": "Counterfeit / Fake Item",
        "install_id": "test_install_123"
    })
    print("Flag count returned:", flags)
    assert get_scam_flags_count(test_url) >= 1
    print("[PASS] Scam reporting verified.")

    print("\n--- 4. Testing Analytics Summary ---")
    save_telemetry_event({"event_type": "install", "install_id": "test_inst_1", "platform": "Win"})
    analytics = get_db_analytics_summary()
    print("Analytics Summary:", analytics)
    assert analytics["total_events"] >= 1
    assert analytics["total_alerts"] >= 1
    print("[PASS] Analytics summary verified.")

    print("\n==========================================")
    print("ALL DATABASE INTEGRATION TESTS PASSED!")
    print("==========================================")

if __name__ == "__main__":
    test_db_layer()

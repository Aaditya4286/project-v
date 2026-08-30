"""Database layer for Vishwa AI.
Provides persistent storage using local SQLite (vishwa.db) with optional Supabase Cloud synchronization.
"""

import os
import sqlite3
import re
import time
import json
import logging
import urllib.request
import urllib.parse
from typing import Optional, Dict, Any, List

logger = logging.getLogger("vishwa-ai-db")

# Paths
DB_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DB_PATH = os.path.join(DB_DIR, "vishwa.db")

# Supabase Cloud Config (optional, read from environment)
SUPABASE_URL = os.getenv("SUPABASE_URL", "").rstrip("/")
SUPABASE_KEY = os.getenv("SUPABASE_KEY", "") or os.getenv("SUPABASE_SERVICE_ROLE_KEY", "")

def get_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, timeout=10.0)
    conn.row_factory = sqlite3.Row
    return conn

def init_db():
    """Initializes SQLite schema if not already created."""
    with get_connection() as conn:
        cursor = conn.cursor()
        
        # 1. Price History Table
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS price_history (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                clean_url TEXT NOT NULL,
                raw_url TEXT,
                title TEXT,
                price_numeric REAL,
                price_display TEXT,
                mrp_display TEXT,
                store TEXT,
                recorded_at REAL NOT NULL
            );
        """)
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_ph_clean_url ON price_history(clean_url);")

        # 2. Price Alerts Subscriptions Table
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS price_alerts (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                email TEXT NOT NULL,
                clean_url TEXT NOT NULL,
                raw_url TEXT,
                title TEXT,
                target_price REAL,
                current_price_display TEXT,
                is_active INTEGER DEFAULT 1,
                created_at REAL NOT NULL
            );
        """)
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_pa_email ON price_alerts(email);")
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_pa_clean_url ON price_alerts(clean_url);")

        # 3. Community Scam Reports Table
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS scam_reports (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                clean_url TEXT NOT NULL,
                raw_url TEXT,
                title TEXT,
                seller TEXT,
                reason TEXT,
                comments TEXT,
                install_id TEXT,
                created_at REAL NOT NULL
            );
        """)
        cursor.execute("CREATE INDEX IF NOT EXISTS idx_sr_clean_url ON scam_reports(clean_url);")

        # 4. Telemetry Events Table
        cursor.execute("""
            CREATE TABLE IF NOT EXISTS telemetry_events (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                event_type TEXT NOT NULL,
                install_id TEXT,
                platform TEXT,
                domain TEXT,
                score INTEGER,
                created_at REAL NOT NULL
            );
        """)
        conn.commit()
    logger.info(f"Database initialized at: {DB_PATH}")

# Clean URL helper
def clean_product_url(url: str) -> str:
    """Normalizes URL by stripping query tracking strings (e.g. ref=, tag=, affid=) for stable lookup."""
    try:
        parsed = urllib.parse.urlparse(url)
        # Strip tracking query params
        path = parsed.path.rstrip("/")
        return f"{parsed.netloc}{path}".lower()
    except Exception:
        return url.strip().lower()

def extract_numeric_price(price_str: Optional[str]) -> Optional[float]:
    if not price_str:
        return None
    try:
        clean = re.sub(r'[^\d.]', '', price_str)
        val = float(clean)
        return val if val > 0 else None
    except Exception:
        return None

# --- Price History Operations ---

def record_price_point(url: str, title: str, price_display: str, mrp_display: Optional[str] = None, store: str = ""):
    """Records a product price snapshot into the database."""
    clean_url = clean_product_url(url)
    num_price = extract_numeric_price(price_display)
    now = time.time()

    # Save to SQLite
    try:
        with get_connection() as conn:
            cursor = conn.cursor()
            # Avoid duplicate recordings within 1 hour for the same price
            cursor.execute("""
                SELECT recorded_at, price_numeric FROM price_history 
                WHERE clean_url = ? 
                ORDER BY recorded_at DESC LIMIT 1
            """, (clean_url,))
            last_row = cursor.fetchone()
            
            should_insert = True
            if last_row:
                last_time = last_row["recorded_at"]
                last_num = last_row["price_numeric"]
                if (now - last_time < 3600) and (last_num == num_price):
                    should_insert = False

            if should_insert:
                cursor.execute("""
                    INSERT INTO price_history (clean_url, raw_url, title, price_numeric, price_display, mrp_display, store, recorded_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """, (clean_url, url, title, num_price, price_display, mrp_display or "", store, now))
                conn.commit()
    except Exception as e:
        logger.error(f"Error saving price history: {e}")

    # Optional Supabase Sync
    if SUPABASE_URL and SUPABASE_KEY:
        _sync_to_supabase("price_history", {
            "clean_url": clean_url,
            "raw_url": url,
            "title": title[:200],
            "price_numeric": num_price,
            "price_display": price_display,
            "mrp_display": mrp_display or "",
            "store": store,
            "recorded_at": now
        })

def get_price_history_summary(url: str, current_price_str: Optional[str] = None) -> Dict[str, Any]:
    """Computes price statistics (lowest, highest, average, trend) from recorded history."""
    clean_url = clean_product_url(url)
    curr_num = extract_numeric_price(current_price_str)

    try:
        with get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("""
                SELECT price_numeric, price_display, recorded_at 
                FROM price_history 
                WHERE clean_url = ? AND price_numeric IS NOT NULL 
                ORDER BY recorded_at ASC
            """, (clean_url,))
            rows = cursor.fetchall()
            
            if not rows and curr_num:
                return {
                    "lowest_price": current_price_str or "N/A",
                    "highest_price": current_price_str or "N/A",
                    "average_price": current_price_str or "N/A",
                    "data_points_count": 1,
                    "trend": "Baseline Recorded",
                    "is_all_time_low": True
                }
            
            prices = [r["price_numeric"] for r in rows if r["price_numeric"]]
            if curr_num and curr_num not in prices:
                prices.append(curr_num)
                
            if not prices:
                return {
                    "lowest_price": current_price_str or "N/A",
                    "highest_price": current_price_str or "N/A",
                    "average_price": current_price_str or "N/A",
                    "data_points_count": 0,
                    "trend": "Checking...",
                    "is_all_time_low": False
                }

            min_p = min(prices)
            max_p = max(prices)
            avg_p = sum(prices) / len(prices)
            
            # Format display
            lowest_str = f"₹{min_p:,.0f}" if "₹" in (current_price_str or "") else f"{min_p:,.2f}"
            highest_str = f"₹{max_p:,.0f}" if "₹" in (current_price_str or "") else f"{max_p:,.2f}"
            avg_str = f"₹{avg_p:,.0f}" if "₹" in (current_price_str or "") else f"{avg_p:,.2f}"
            
            is_low = (curr_num is not None) and (curr_num <= min_p)
            
            trend = "Stable"
            if len(prices) >= 2:
                if curr_num and curr_num < avg_p * 0.95:
                    trend = "Price Dropped Recently"
                elif curr_num and curr_num > avg_p * 1.05:
                    trend = "Price Inflated Recently"

            return {
                "lowest_price": lowest_str,
                "highest_price": highest_str,
                "average_price": avg_str,
                "data_points_count": len(prices),
                "trend": trend,
                "is_all_time_low": is_low
            }
    except Exception as e:
        logger.error(f"Error computing price history: {e}")
        return {
            "lowest_price": current_price_str or "N/A",
            "highest_price": current_price_str or "N/A",
            "average_price": current_price_str or "N/A",
            "data_points_count": 0,
            "trend": "Available",
            "is_all_time_low": False
        }

# --- Price Alert Operations ---

def save_price_alert(email: str, url: str, title: str, target_price: Optional[float], current_price_display: str) -> Dict[str, Any]:
    """Registers a user subscription for price drop notifications."""
    clean_url = clean_product_url(url)
    now = time.time()
    
    if not target_price:
        curr = extract_numeric_price(current_price_display)
        target_price = (curr * 0.9) if curr else 0.0

    alert_id = None
    try:
        with get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("""
                INSERT INTO price_alerts (email, clean_url, raw_url, title, target_price, current_price_display, is_active, created_at)
                VALUES (?, ?, ?, ?, ?, ?, 1, ?)
            """, (email.strip().lower(), clean_url, url, title, target_price, current_price_display, now))
            conn.commit()
            alert_id = cursor.lastrowid
    except Exception as e:
        logger.error(f"Error saving price alert: {e}")

    if SUPABASE_URL and SUPABASE_KEY:
        _sync_to_supabase("price_alerts", {
            "email": email.strip().lower(),
            "clean_url": clean_url,
            "raw_url": url,
            "title": title[:200],
            "target_price": target_price,
            "current_price_display": current_price_display,
            "is_active": 1,
            "created_at": now
        })

    return {
        "success": True,
        "alert_id": alert_id,
        "message": f"Price alert activated! We will notify {email} when price drops to or below ₹{target_price:,.0f}."
    }

# --- Scam Reports & Telemetry Operations ---

def save_scam_report(report_data: Dict[str, Any]) -> int:
    clean_url = clean_product_url(report_data.get("url", ""))
    now = time.time()

    with get_connection() as conn:
        cursor = conn.cursor()
        cursor.execute("""
            INSERT INTO scam_reports (clean_url, raw_url, title, seller, reason, comments, install_id, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            clean_url,
            report_data.get("url", ""),
            report_data.get("title", ""),
            report_data.get("seller", ""),
            report_data.get("reason", ""),
            report_data.get("comments", ""),
            report_data.get("install_id", ""),
            now
        ))
        conn.commit()
        
        # Count total reports for this clean URL
        cursor.execute("SELECT COUNT(*) FROM scam_reports WHERE clean_url = ?", (clean_url,))
        total_flags = cursor.fetchone()[0]

    if SUPABASE_URL and SUPABASE_KEY:
        _sync_to_supabase("scam_reports", {
            "clean_url": clean_url,
            "raw_url": report_data.get("url", ""),
            "title": (report_data.get("title") or "")[:200],
            "seller": report_data.get("seller", ""),
            "reason": report_data.get("reason", ""),
            "comments": report_data.get("comments", ""),
            "install_id": report_data.get("install_id", ""),
            "created_at": now
        })

    return total_flags

def get_scam_flags_count(url: str) -> int:
    clean_url = clean_product_url(url)
    try:
        with get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("SELECT COUNT(*) FROM scam_reports WHERE clean_url = ?", (clean_url,))
            row = cursor.fetchone()
            return row[0] if row else 0
    except Exception:
        return 0

def save_telemetry_event(event_data: Dict[str, Any]):
    now = time.time()
    try:
        with get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("""
                INSERT INTO telemetry_events (event_type, install_id, platform, domain, score, created_at)
                VALUES (?, ?, ?, ?, ?, ?)
            """, (
                event_data.get("event_type", "unknown"),
                event_data.get("install_id", ""),
                event_data.get("platform", ""),
                event_data.get("domain", ""),
                event_data.get("score"),
                now
            ))
            conn.commit()
    except Exception as e:
        logger.error(f"Error saving telemetry event: {e}")

    if SUPABASE_URL and SUPABASE_KEY:
        _sync_to_supabase("telemetry_events", {
            "event_type": event_data.get("event_type", "unknown"),
            "install_id": event_data.get("install_id", ""),
            "platform": event_data.get("platform", ""),
            "domain": event_data.get("domain", ""),
            "score": event_data.get("score"),
            "created_at": now
        })

def get_db_analytics_summary() -> Dict[str, Any]:
    """Aggregates all persistent records for executive dashboard."""
    try:
        with get_connection() as conn:
            cursor = conn.cursor()
            cursor.execute("SELECT COUNT(*) FROM telemetry_events")
            total_events = cursor.fetchone()[0]
            
            cursor.execute("SELECT COUNT(DISTINCT install_id) FROM telemetry_events WHERE install_id IS NOT NULL AND install_id != ''")
            total_installs = cursor.fetchone()[0]

            cursor.execute("SELECT COUNT(*) FROM telemetry_events WHERE event_type = 'scan'")
            total_scans = cursor.fetchone()[0]

            cursor.execute("SELECT COUNT(*) FROM scam_reports")
            total_reports = cursor.fetchone()[0]

            cursor.execute("SELECT COUNT(*) FROM price_alerts WHERE is_active = 1")
            total_alerts = cursor.fetchone()[0]

            cursor.execute("SELECT COUNT(*) FROM price_history")
            total_price_points = cursor.fetchone()[0]

            cursor.execute("""
                SELECT clean_url, title, seller, reason, created_at 
                FROM scam_reports 
                ORDER BY created_at DESC LIMIT 10
            """)
            recent_reports = [dict(r) for r in cursor.fetchall()]

            return {
                "total_events": total_events,
                "total_installs": total_installs,
                "total_scans": total_scans,
                "total_reports": total_reports,
                "total_alerts": total_alerts,
                "total_price_points": total_price_points,
                "recent_reports": recent_reports,
                "database_mode": "Supabase Cloud + Local SQLite" if (SUPABASE_URL and SUPABASE_KEY) else "Local SQLite (Ready for Supabase)"
            }
    except Exception as e:
        logger.error(f"Error fetching DB analytics: {e}")
        return {
            "total_events": 0,
            "total_installs": 0,
            "total_scans": 0,
            "total_reports": 0,
            "total_alerts": 0,
            "total_price_points": 0,
            "recent_reports": [],
            "database_mode": "Local SQLite"
        }

# --- Optional Supabase PostgREST Background Sync ---

def _sync_to_supabase(table: str, data: Dict[str, Any]):
    """Async/background sync to Supabase REST endpoint without blocking."""
    if not (SUPABASE_URL and SUPABASE_KEY):
        return
    
    def _post():
        try:
            url = f"{SUPABASE_URL}/rest/v1/{table}"
            req_data = json.dumps(data).encode("utf-8")
            req = urllib.request.Request(
                url,
                data=req_data,
                headers={
                    "apikey": SUPABASE_KEY,
                    "Authorization": f"Bearer {SUPABASE_KEY}",
                    "Content-Type": "application/json",
                    "Prefer": "return=minimal"
                },
                method="POST"
            )
            with urllib.request.urlopen(req, timeout=3.0) as resp:
                pass
        except Exception as err:
            logger.debug(f"Supabase sync notice for {table}: {err}")

    import threading
    threading.Thread(target=_post, daemon=True).start()

# Initialize tables automatically when imported
init_db()

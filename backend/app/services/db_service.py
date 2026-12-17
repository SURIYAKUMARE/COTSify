"""SQLite persistence layer for users, projects, shops, and catalog overrides."""
from __future__ import annotations

import hashlib
import hmac
import json
import secrets
import sqlite3
import uuid
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

import jwt

from app.core.config import settings

DATA_DIR = Path(__file__).resolve().parent.parent / "data"
DATA_DIR.mkdir(parents=True, exist_ok=True)
DB_PATH = DATA_DIR / "cotsify.db"


def _connect() -> sqlite3.Connection:
    conn = sqlite3.connect(str(DB_PATH), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def _hash_password(password: str, salt: Optional[str] = None) -> str:
    salt = salt or secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 120_000)
    return f"{salt}${dk.hex()}"


def _verify_password(password: str, stored_hash: str) -> bool:
    if "$" not in stored_hash:
        return False
    salt, expected_hex = stored_hash.split("$", 1)
    actual_hex = hashlib.pbkdf2_hmac(
        "sha256", password.encode("utf-8"), salt.encode("utf-8"), 120_000
    ).hex()
    return hmac.compare_digest(actual_hex, expected_hex)


def _get_jwt_secret() -> str:
    if settings.JWT_SECRET.strip():
        return settings.JWT_SECRET.strip()
    with _connect() as conn:
        row = conn.execute("SELECT value FROM app_meta WHERE key = 'jwt_secret'").fetchone()
        if row:
            return row["value"]
        secret = secrets.token_urlsafe(48)
        conn.execute("INSERT OR REPLACE INTO app_meta (key, value) VALUES ('jwt_secret', ?)", (secret,))
        conn.commit()
        return secret


def init_db() -> None:
    with _connect() as conn:
        conn.executescript(
            """
            CREATE TABLE IF NOT EXISTS app_meta (
                key TEXT PRIMARY KEY,
                value TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS users (
                id TEXT PRIMARY KEY,
                email TEXT UNIQUE NOT NULL,
                full_name TEXT NOT NULL,
                password_hash TEXT NOT NULL,
                role TEXT NOT NULL DEFAULT 'user',
                avatar_url TEXT,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS projects (
                id TEXT PRIMARY KEY,
                user_id TEXT NOT NULL,
                project_title TEXT NOT NULL,
                analysis_json TEXT NOT NULL,
                bookmarked_json TEXT NOT NULL DEFAULT '[]',
                status TEXT NOT NULL DEFAULT 'planning',
                notes TEXT NOT NULL DEFAULT '',
                estimated_cost REAL,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );

            CREATE INDEX IF NOT EXISTS idx_projects_user ON projects(user_id);

            CREATE TABLE IF NOT EXISTS shops (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                address TEXT NOT NULL,
                city TEXT NOT NULL DEFAULT '',
                phone TEXT NOT NULL DEFAULT '',
                maps_url TEXT NOT NULL DEFAULT '',
                rating REAL NOT NULL DEFAULT 4.2,
                category TEXT NOT NULL DEFAULT 'Electronics',
                lat REAL,
                lng REAL,
                active INTEGER NOT NULL DEFAULT 1,
                created_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS catalog_overrides (
                product_id TEXT PRIMARY KEY,
                overrides_json TEXT NOT NULL,
                updated_at TEXT NOT NULL
            );
            """
        )

        # Ensure default admin account exists for admin console
        admin_email = settings.ADMIN_EMAIL.strip().lower()
        existing = conn.execute("SELECT id FROM users WHERE email = ?", (admin_email,)).fetchone()
        if not existing:
            conn.execute(
                """
                INSERT INTO users (id, email, full_name, password_hash, role, created_at)
                VALUES (?, ?, ?, ?, 'admin', ?)
                """,
                (
                    str(uuid.uuid4()),
                    admin_email,
                    "COTsify Admin",
                    _hash_password(settings.ADMIN_PASSWORD),
                    datetime.now(timezone.utc).isoformat(),
                ),
            )
        conn.commit()


init_db()


# ── JWT Helpers ───────────────────────────────────────────────────────────────
def create_access_token(user: Dict[str, Any], expires_days: int = 14) -> str:
    payload = {
        "sub": user["id"],
        "email": user["email"],
        "role": user.get("role", "user"),
        "exp": datetime.now(timezone.utc) + timedelta(days=expires_days),
    }
    return jwt.encode(payload, _get_jwt_secret(), algorithm="HS256")


def decode_access_token(token: str) -> Optional[Dict[str, Any]]:
    try:
        return jwt.decode(token, _get_jwt_secret(), algorithms=["HS256"])
    except Exception:
        return None


def _user_dict(row: sqlite3.Row) -> Dict[str, Any]:
    return {
        "id": row["id"],
        "email": row["email"],
        "full_name": row["full_name"],
        "role": row["role"],
        "avatar_url": row["avatar_url"],
        "provider": "local" if row["role"] != "guest" else "guest",
        "created_at": row["created_at"],
    }


# ── User Operations ───────────────────────────────────────────────────────────
def create_user(email: str, password: str, full_name: Optional[str] = None) -> Dict[str, Any]:
    email_clean = email.strip().lower()
    if len(password) < 6:
        raise ValueError("Password must be at least 6 characters")

    name = (full_name or "").strip() or email_clean.split("@")[0]
    now = datetime.now(timezone.utc).isoformat()
    uid = str(uuid.uuid4())

    with _connect() as conn:
        exists = conn.execute("SELECT id FROM users WHERE email = ?", (email_clean,)).fetchone()
        if exists:
            raise ValueError("An account with this email already exists. Please sign in.")
        conn.execute(
            """
            INSERT INTO users (id, email, full_name, password_hash, role, created_at)
            VALUES (?, ?, ?, ?, 'user', ?)
            """,
            (uid, email_clean, name, _hash_password(password), now),
        )
        conn.commit()
        row = conn.execute("SELECT * FROM users WHERE id = ?", (uid,)).fetchone()
        return _user_dict(row)


def authenticate_user(email: str, password: str) -> Optional[Dict[str, Any]]:
    email_clean = email.strip().lower()
    with _connect() as conn:
        row = conn.execute("SELECT * FROM users WHERE email = ?", (email_clean,)).fetchone()
        if not row or not _verify_password(password, row["password_hash"]):
            return None
        return _user_dict(row)


def create_guest_user(name: Optional[str] = None) -> Dict[str, Any]:
    uid = str(uuid.uuid4())
    guest_email = f"guest-{uid[:8]}@cotsify.local"
    display = (name or "").strip() or "Guest Builder"
    now = datetime.now(timezone.utc).isoformat()
    with _connect() as conn:
        conn.execute(
            """
            INSERT INTO users (id, email, full_name, password_hash, role, created_at)
            VALUES (?, ?, ?, ?, 'guest', ?)
            """,
            (uid, guest_email, display, _hash_password(secrets.token_hex(16)), now),
        )
        conn.commit()
        row = conn.execute("SELECT * FROM users WHERE id = ?", (uid,)).fetchone()
        return _user_dict(row)


def get_user_by_id(user_id: str) -> Optional[Dict[str, Any]]:
    with _connect() as conn:
        row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        return _user_dict(row) if row else None


def update_user_profile(
    user_id: str, full_name: Optional[str] = None, avatar_url: Optional[str] = None
) -> Optional[Dict[str, Any]]:
    with _connect() as conn:
        row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        if not row:
            return None
        new_name = full_name.strip() if full_name is not None and full_name.strip() else row["full_name"]
        new_avatar = avatar_url if avatar_url is not None else row["avatar_url"]
        conn.execute(
            "UPDATE users SET full_name = ?, avatar_url = ? WHERE id = ?",
            (new_name, new_avatar, user_id),
        )
        conn.commit()
        updated = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
        return _user_dict(updated)


def reset_user_password(email: str, new_password: str) -> bool:
    email_clean = email.strip().lower()
    if len(new_password) < 6:
        raise ValueError("Password must be at least 6 characters")
    with _connect() as conn:
        row = conn.execute("SELECT id, role FROM users WHERE email = ?", (email_clean,)).fetchone()
        if not row or row["role"] == "admin":
            return False
        conn.execute(
            "UPDATE users SET password_hash = ? WHERE id = ?",
            (_hash_password(new_password), row["id"]),
        )
        conn.commit()
        return True


def list_users_summary() -> List[Dict[str, Any]]:
    with _connect() as conn:
        rows = conn.execute(
            """
            SELECT u.id, u.email, u.full_name, u.role, u.created_at,
                   COUNT(p.id) AS project_count,
                   SUM(CASE WHEN p.status = 'completed' THEN 1 ELSE 0 END) AS completed_count,
                   SUM(CASE WHEN p.status IN ('in-progress', 'in_progress') THEN 1 ELSE 0 END) AS in_progress_count
            FROM users u
            LEFT JOIN projects p ON p.user_id = u.id
            GROUP BY u.id
            ORDER BY u.created_at DESC
            """
        ).fetchall()
        return [
            {
                "id": r["id"],
                "email": r["email"],
                "full_name": r["full_name"],
                "role": r["role"],
                "created_at": r["created_at"],
                "project_count": r["project_count"] or 0,
                "completed_count": r["completed_count"] or 0,
                "in_progress_count": r["in_progress_count"] or 0,
            }
            for r in rows
        ]


# ── Project Operations ────────────────────────────────────────────────────────
def _project_dict(row: sqlite3.Row) -> Dict[str, Any]:
    return {
        "id": row["id"],
        "user_id": row["user_id"],
        "project_title": row["project_title"],
        "analysis": json.loads(row["analysis_json"]),
        "bookmarked_components": json.loads(row["bookmarked_json"] or "[]"),
        "status": row["status"],
        "notes": row["notes"],
        "estimated_cost": row["estimated_cost"],
        "created_at": row["created_at"],
        "updated_at": row["updated_at"],
    }


def save_project(
    user_id: str,
    project_title: str,
    analysis: Dict[str, Any],
    bookmarked_components: Optional[List[str]] = None,
    status: str = "planning",
    notes: str = "",
    estimated_cost: Optional[float] = None,
) -> Dict[str, Any]:
    now = datetime.now(timezone.utc).isoformat()
    bookmarks = bookmarked_components or []
    with _connect() as conn:
        existing = conn.execute(
            "SELECT * FROM projects WHERE user_id = ? AND lower(project_title) = lower(?)",
            (user_id, project_title.strip()),
        ).fetchone()

        if existing:
            pid = existing["id"]
            conn.execute(
                """
                UPDATE projects
                SET analysis_json = ?, bookmarked_json = ?, status = ?, notes = ?,
                    estimated_cost = ?, updated_at = ?
                WHERE id = ?
                """,
                (
                    json.dumps(analysis),
                    json.dumps(bookmarks),
                    status or existing["status"],
                    notes if notes else existing["notes"],
                    estimated_cost if estimated_cost is not None else existing["estimated_cost"],
                    now,
                    pid,
                ),
            )
        else:
            pid = str(uuid.uuid4())
            conn.execute(
                """
                INSERT INTO projects
                (id, user_id, project_title, analysis_json, bookmarked_json, status, notes, estimated_cost, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    pid,
                    user_id,
                    project_title.strip(),
                    json.dumps(analysis),
                    json.dumps(bookmarks),
                    status or "planning",
                    notes or "",
                    estimated_cost,
                    now,
                    now,
                ),
            )
        conn.commit()
        row = conn.execute("SELECT * FROM projects WHERE id = ?", (pid,)).fetchone()
        return _project_dict(row)


def get_user_projects(user_id: str) -> List[Dict[str, Any]]:
    with _connect() as conn:
        rows = conn.execute(
            "SELECT * FROM projects WHERE user_id = ? ORDER BY updated_at DESC",
            (user_id,),
        ).fetchall()
        return [_project_dict(r) for r in rows]


def update_project(
    project_id: str,
    user_id: str,
    updates: Dict[str, Any],
) -> Optional[Dict[str, Any]]:
    now = datetime.now(timezone.utc).isoformat()
    with _connect() as conn:
        row = conn.execute(
            "SELECT * FROM projects WHERE id = ? AND user_id = ?",
            (project_id, user_id),
        ).fetchone()
        if not row:
            return None

        status = updates.get("status", row["status"])
        notes = updates.get("notes", row["notes"])
        analysis_json = json.dumps(updates["analysis"]) if "analysis" in updates and updates["analysis"] is not None else row["analysis_json"]
        bookmarked_json = json.dumps(updates["bookmarked_components"]) if "bookmarked_components" in updates and updates["bookmarked_components"] is not None else row["bookmarked_json"]
        estimated_cost = updates.get("estimated_cost", row["estimated_cost"])

        conn.execute(
            """
            UPDATE projects
            SET status = ?, notes = ?, analysis_json = ?, bookmarked_json = ?, estimated_cost = ?, updated_at = ?
            WHERE id = ? AND user_id = ?
            """,
            (status, notes, analysis_json, bookmarked_json, estimated_cost, now, project_id, user_id),
        )
        conn.commit()
        updated = conn.execute("SELECT * FROM projects WHERE id = ?", (project_id,)).fetchone()
        return _project_dict(updated)


def delete_project(project_id: str, user_id: str) -> bool:
    with _connect() as conn:
        cur = conn.execute(
            "DELETE FROM projects WHERE id = ? AND user_id = ?",
            (project_id, user_id),
        )
        conn.commit()
        return cur.rowcount > 0


# ── Shop Operations ───────────────────────────────────────────────────────────
def get_shops(active_only: bool = False) -> List[Dict[str, Any]]:
    with _connect() as conn:
        sql = "SELECT * FROM shops"
        if active_only:
            sql += " WHERE active = 1"
        sql += " ORDER BY created_at DESC"
        rows = conn.execute(sql).fetchall()
        return [
            {
                "id": r["id"],
                "name": r["name"],
                "address": r["address"],
                "city": r["city"],
                "phone": r["phone"],
                "maps_url": r["maps_url"],
                "rating": r["rating"],
                "category": r["category"],
                "lat": r["lat"],
                "lng": r["lng"],
                "active": bool(r["active"]),
                "created_at": r["created_at"],
            }
            for r in rows
        ]


def upsert_shop(data: Dict[str, Any], shop_id: Optional[str] = None) -> Dict[str, Any]:
    now = datetime.now(timezone.utc).isoformat()
    sid = shop_id or str(uuid.uuid4())
    with _connect() as conn:
        existing = conn.execute("SELECT id FROM shops WHERE id = ?", (sid,)).fetchone()
        if existing:
            conn.execute(
                """
                UPDATE shops
                SET name = ?, address = ?, city = ?, phone = ?, maps_url = ?,
                    rating = ?, category = ?, lat = ?, lng = ?, active = ?
                WHERE id = ?
                """,
                (
                    data.get("name", ""),
                    data.get("address", ""),
                    data.get("city", ""),
                    data.get("phone", ""),
                    data.get("maps_url", ""),
                    float(data.get("rating", 4.2)),
                    data.get("category", "Electronics"),
                    data.get("lat"),
                    data.get("lng"),
                    1 if data.get("active", True) else 0,
                    sid,
                ),
            )
        else:
            conn.execute(
                """
                INSERT INTO shops (id, name, address, city, phone, maps_url, rating, category, lat, lng, active, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    sid,
                    data.get("name", ""),
                    data.get("address", ""),
                    data.get("city", ""),
                    data.get("phone", ""),
                    data.get("maps_url", ""),
                    float(data.get("rating", 4.2)),
                    data.get("category", "Electronics"),
                    data.get("lat"),
                    data.get("lng"),
                    1 if data.get("active", True) else 0,
                    now,
                ),
            )
        conn.commit()
        r = conn.execute("SELECT * FROM shops WHERE id = ?", (sid,)).fetchone()
        return {
            "id": r["id"],
            "name": r["name"],
            "address": r["address"],
            "city": r["city"],
            "phone": r["phone"],
            "maps_url": r["maps_url"],
            "rating": r["rating"],
            "category": r["category"],
            "lat": r["lat"],
            "lng": r["lng"],
            "active": bool(r["active"]),
            "created_at": r["created_at"],
        }


def delete_shop(shop_id: str) -> bool:
    with _connect() as conn:
        cur = conn.execute("DELETE FROM shops WHERE id = ?", (shop_id,))
        conn.commit()
        return cur.rowcount > 0


# ── Catalog Overrides ─────────────────────────────────────────────────────────
def get_catalog_overrides() -> Dict[str, Dict[str, Any]]:
    with _connect() as conn:
        rows = conn.execute("SELECT product_id, overrides_json FROM catalog_overrides").fetchall()
        return {r["product_id"]: json.loads(r["overrides_json"]) for r in rows}


def save_catalog_override(product_id: str, data: Dict[str, Any]) -> Dict[str, Any]:
    now = datetime.now(timezone.utc).isoformat()
    with _connect() as conn:
        existing = conn.execute(
            "SELECT overrides_json FROM catalog_overrides WHERE product_id = ?",
            (product_id,),
        ).fetchone()
        merged = json.loads(existing["overrides_json"]) if existing else {}
        merged.update({k: v for k, v in data.items() if v is not None})
        conn.execute(
            "INSERT OR REPLACE INTO catalog_overrides (product_id, overrides_json, updated_at) VALUES (?, ?, ?)",
            (product_id, json.dumps(merged), now),
        )
        conn.commit()
        return merged


def delete_catalog_override(product_id: str) -> None:
    with _connect() as conn:
        conn.execute("DELETE FROM catalog_overrides WHERE product_id = ?", (product_id,))
        conn.commit()


def clear_catalog_overrides() -> None:
    with _connect() as conn:
        conn.execute("DELETE FROM catalog_overrides")
        conn.commit()


def get_platform_stats() -> Dict[str, Any]:
    with _connect() as conn:
        users_count = conn.execute("SELECT COUNT(*) FROM users WHERE role != 'admin'").fetchone()[0]
        projects_count = conn.execute("SELECT COUNT(*) FROM projects").fetchone()[0]
        shops_count = conn.execute("SELECT COUNT(*) FROM shops").fetchone()[0]
        overrides_count = conn.execute("SELECT COUNT(*) FROM catalog_overrides").fetchone()[0]
        status_rows = conn.execute("SELECT status, COUNT(*) as cnt FROM projects GROUP BY status").fetchall()
        status_map = {r["status"]: r["cnt"] for r in status_rows}
        return {
            "users_count": users_count,
            "projects_count": projects_count,
            "shops_count": shops_count,
            "overrides_count": overrides_count,
            "project_statuses": {
                "planning": status_map.get("planning", 0),
                "in_progress": status_map.get("in-progress", 0) + status_map.get("in_progress", 0),
                "completed": status_map.get("completed", 0),
            },
        }

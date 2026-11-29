from pathlib import Path
from datetime import datetime, timezone
from uuid import uuid4
from contextlib import closing

import sqlite3
import json


def now():
    return datetime.now(timezone.utc).isoformat()


class CaseStore:

    def __init__(self, path):

        self.path = Path(path)
        self.path.parent.mkdir(
            parents=True, exist_ok=True
        )

        with closing(self.connect()) as db:

            db.execute("PRAGMA journal_mode=WAL")

            db.execute("""
                CREATE TABLE IF NOT EXISTS cases (
                    id TEXT PRIMARY KEY,
                    created_at TEXT NOT NULL,
                    updated_at TEXT NOT NULL,
                    source TEXT NOT NULL,
                    prediction TEXT NOT NULL,
                    priority TEXT NOT NULL,
                    status TEXT NOT NULL,
                    notes TEXT NOT NULL,
                    evidence TEXT NOT NULL
                )
            """)

            db.commit()

    def connect(self):

        db = sqlite3.connect(
            self.path,
            timeout=10
        )

        db.row_factory = sqlite3.Row

        return db

    def create(self, record, result, source):

        case_id = uuid4().hex
        timestamp = now()

        evidence = json.dumps(
            {
                "input": record,
                "analysis": result
            },
            allow_nan=False
        )

        with closing(self.connect()) as db:

            db.execute("""
                INSERT INTO cases VALUES
                (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """, (
                case_id,
                timestamp,
                timestamp,
                source,
                result["prediction"],
                result["review_priority"],
                "Open",
                "",
                evidence
            ))

            db.commit()

        return self.get(case_id)

    def get(self, case_id):

        with closing(self.connect()) as db:

            row = db.execute(
                "SELECT * FROM cases WHERE id=?",
                (case_id,)
            ).fetchone()

        if row is None:
            return None

        result = dict(row)

        result["evidence"] = json.loads(
            result["evidence"]
        )

        return result

    def list(self, limit=50, offset=0,
             priority=None, status=None):

        conditions = []
        parameters = []

        if priority:
            conditions.append("priority=?")
            parameters.append(priority)

        if status:
            conditions.append("status=?")
            parameters.append(status)

        where = (
            " WHERE " + " AND ".join(conditions)
            if conditions else ""
        )

        with closing(self.connect()) as db:

            total = db.execute(
                "SELECT COUNT(*) FROM cases" + where,
                parameters
            ).fetchone()[0]

            rows = db.execute(
                """
                SELECT id, created_at, updated_at,
                       source, prediction, priority,
                       status, notes
                FROM cases
                """ + where +
                " ORDER BY created_at DESC LIMIT ? OFFSET ?",
                parameters + [limit, offset]
            ).fetchall()

        return {
            "total": total,
            "items": [dict(row) for row in rows]
        }

    def update(self, case_id, status, notes):

        with closing(self.connect()) as db:

            cursor = db.execute("""
                UPDATE cases
                SET status=?, notes=?, updated_at=?
                WHERE id=?
            """, (
                status, notes, now(), case_id
            ))

            db.commit()

            if cursor.rowcount == 0:
                return None

        return self.get(case_id)

    def delete(self, case_id):

        with closing(self.connect()) as db:

            cursor = db.execute(
                "DELETE FROM cases WHERE id=?",
                (case_id,)
            )

            db.commit()

            return cursor.rowcount > 0

    def summary(self):

        with closing(self.connect()) as db:

            total = db.execute(
                "SELECT COUNT(*) FROM cases"
            ).fetchone()[0]

            priorities = db.execute("""
                SELECT priority, COUNT(*) AS count
                FROM cases GROUP BY priority
            """).fetchall()

            predictions = db.execute("""
                SELECT prediction, COUNT(*) AS count
                FROM cases GROUP BY prediction
            """).fetchall()

            statuses = db.execute("""
                SELECT status, COUNT(*) AS count
                FROM cases GROUP BY status
            """).fetchall()

        return {
            "total": total,
            "priorities": {
                row["priority"]: row["count"]
                for row in priorities
            },
            "predictions": {
                row["prediction"]: row["count"]
                for row in predictions
            },
            "statuses": {
                row["status"]: row["count"]
                for row in statuses
            }
        }

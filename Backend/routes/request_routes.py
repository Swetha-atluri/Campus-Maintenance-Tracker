
from flask import Blueprint, jsonify, request
import mysql.connector

try:
    from db import get_db_connection
except ImportError:
    from Backend.db import get_db_connection

request_bp = Blueprint("requests", __name__)

ALLOWED_STATUSES = ("open", "in_progress", "resolved")


def _close_db(cursor, connection):
    """Safely close database cursor and connection."""
    if cursor is not None:
        cursor.close()
    if connection is not None and connection.is_connected():
        connection.close()


# 1. CREATE MAINTENANCE REQUEST (POST)
@request_bp.route("/requests", methods=["POST"])
def create_request():
    """Validate input and create a new maintenance request in MySQL."""
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({"error": "Valid JSON body is required"}), 400

    location = data.get("location")
    description = data.get("description")

    if not isinstance(location, str) or not location.strip():
        return jsonify({"error": "Location is required"}), 400

    if not isinstance(description, str) or not description.strip():
        return jsonify({"error": "Description is required"}), 400

    location = location.strip()
    description = description.strip()

    if len(location) > 100:
        return jsonify({"error": "Location must not exceed 100 characters"}), 400

    if len(description) > 255:
        return jsonify({"error": "Description must not exceed 255 characters"}), 400

    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor()

        cursor.execute(
            """
            INSERT INTO maintenance_requests (location, description)
            VALUES (%s, %s)
            """,
            (location, description),
        )

        connection.commit()
        request_id = cursor.lastrowid

        return jsonify({
            "message": "Request created successfully",
            "request_id": request_id,
            "request": {
                "request_id": request_id,
                "location": location,
                "description": description,
                "status": "open",
            },
        }), 201

    except mysql.connector.Error:
        if connection is not None and connection.is_connected():
            connection.rollback()
        return jsonify({"error": "Failed to save maintenance request to database"}), 500

    finally:
        _close_db(cursor, connection)


# 2. GET ALL REQUESTS / FILTER BY STATUS (GET)
@request_bp.route("/requests", methods=["GET"])
def get_requests():
    """Retrieve all maintenance requests, optionally filtered by status."""
    status = request.args.get("status", "").strip()

    if status and status not in ALLOWED_STATUSES:
        return jsonify({
            "error": "Status filter must be open, in_progress or resolved"
        }), 400

    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor(dictionary=True)

        if status:
            cursor.execute(
                """
                SELECT request_id, location, description, status
                FROM maintenance_requests
                WHERE status = %s
                ORDER BY request_id DESC
                """,
                (status,),
            )
        else:
            cursor.execute(
                """
                SELECT request_id, location, description, status
                FROM maintenance_requests
                ORDER BY request_id DESC
                """
            )

        requests = cursor.fetchall()
        return jsonify(requests), 200

    except mysql.connector.Error:
        return jsonify({"error": "Failed to fetch maintenance requests from database"}), 500

    finally:
        _close_db(cursor, connection)


# 3. UPDATE REQUEST STATUS (PATCH)
@request_bp.route("/requests/<int:request_id>/status", methods=["PATCH"])
def update_status(request_id):
    """Update the status of an existing maintenance request."""
    if request_id <= 0:
        return jsonify({"error": "Request not found"}), 404

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({"error": "Valid JSON body is required"}), 400

    status = data.get("status")

    if not isinstance(status, str) or status not in ALLOWED_STATUSES:
        return jsonify({
            "error": "Status must be open, in_progress or resolved"
        }), 400

    connection = None
    cursor = None

    try:
        connection = get_db_connection()
        cursor = connection.cursor()

        cursor.execute(
            """
            UPDATE maintenance_requests
            SET status = %s
            WHERE request_id = %s
            """,
            (status, request_id),
        )

        if cursor.rowcount == 0:
            cursor.execute(
                "SELECT request_id FROM maintenance_requests WHERE request_id = %s",
                (request_id,),
            )

            if cursor.fetchone() is None:
                return jsonify({"error": "Request not found"}), 404

        connection.commit()

        return jsonify({
            "message": "Request status updated successfully",
            "request_id": request_id,
            "status": status,
        }), 200

    except mysql.connector.Error:
        if connection is not None and connection.is_connected():
            connection.rollback()
        return jsonify({"error": "Failed to update request status in database"}), 500

    finally:
        _close_db(cursor, connection)

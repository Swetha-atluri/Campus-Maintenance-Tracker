import threading

import mysql.connector
import psycopg2
from psycopg2.extras import RealDictCursor

try:
    from config import Config
except ImportError:
    from Backend.config import Config

DB_ERRORS = (mysql.connector.Error, psycopg2.Error)

_pg_schema_lock = threading.Lock()
_pg_schema_initialized = False


def _ensure_postgres_schema(connection):
    """Ensure the maintenance_requests table exists in PostgreSQL without altering existing rows."""
    global _pg_schema_initialized
    if _pg_schema_initialized:
        return

    with _pg_schema_lock:
        if _pg_schema_initialized:
            return
        cursor = connection.cursor()
        try:
            cursor.execute(
                """
                CREATE TABLE IF NOT EXISTS maintenance_requests (
                    request_id SERIAL PRIMARY KEY,
                    location VARCHAR(100) NOT NULL,
                    description VARCHAR(255) NOT NULL,
                    status VARCHAR(20) NOT NULL DEFAULT 'open'
                )
                """
            )
            connection.commit()
            _pg_schema_initialized = True
        finally:
            cursor.close()


def get_db_connection():
    """Create and return a database connection (PostgreSQL if DATABASE_URL is set, else MySQL)."""
    if Config.is_postgres():
        connection = psycopg2.connect(Config.DATABASE_URL)
        _ensure_postgres_schema(connection)
        return connection

    return mysql.connector.connect(
        host=Config.MYSQL_HOST,
        port=Config.MYSQL_PORT,
        user=Config.MYSQL_USER,
        password=Config.MYSQL_PASSWORD,
        database=Config.MYSQL_DATABASE,
    )


def get_dict_cursor(connection):
    """Return a dictionary-row cursor compatible with the active database backend."""
    if Config.is_postgres():
        return connection.cursor(cursor_factory=RealDictCursor)
    return connection.cursor(dictionary=True)


def insert_maintenance_request(cursor, location, description):
    """Insert a maintenance request and return the generated request_id."""
    if Config.is_postgres():
        cursor.execute(
            """
            INSERT INTO maintenance_requests (location, description)
            VALUES (%s, %s)
            RETURNING request_id
            """,
            (location, description),
        )
        return cursor.fetchone()[0]

    cursor.execute(
        """
        INSERT INTO maintenance_requests (location, description)
        VALUES (%s, %s)
        """,
        (location, description),
    )
    return cursor.lastrowid


def is_connection_open(connection):
    """Safely check whether a MySQL or PostgreSQL connection is still open."""
    if connection is None:
        return False
    if hasattr(connection, "is_connected"):
        return connection.is_connected()
    return getattr(connection, "closed", 1) == 0

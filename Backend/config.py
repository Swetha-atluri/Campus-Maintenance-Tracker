import os
from dotenv import load_dotenv

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
load_dotenv(os.path.join(BASE_DIR, ".env"))


def _normalize_database_url(raw_url):
    """Normalize Render/Heroku postgres:// URLs for psycopg2 compatibility."""
    url = (raw_url or "").strip()
    if url.startswith("postgres://"):
        return "postgresql://" + url[len("postgres://"):]
    return url


class Config:
    """Application and database configuration loaded from environment variables."""

    DATABASE_URL = _normalize_database_url(os.getenv("DATABASE_URL", ""))

    MYSQL_HOST = os.getenv("DB_HOST", "localhost")
    MYSQL_PORT = int(os.getenv("DB_PORT", "3306"))
    MYSQL_USER = os.getenv("DB_USER", "root")
    MYSQL_PASSWORD = os.getenv("DB_PASSWORD", "")
    MYSQL_DATABASE = os.getenv("DB_NAME", "campus_maintenance")

    @classmethod
    def is_postgres(cls):
        """Return True when DATABASE_URL is configured for PostgreSQL."""
        return bool(cls.DATABASE_URL)

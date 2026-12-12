import mysql.connector

try:
    from config import Config
except ImportError:
    from Backend.config import Config


def get_db_connection():
    """Create and return a new MySQL database connection."""
    return mysql.connector.connect(
        host=Config.MYSQL_HOST,
        port=Config.MYSQL_PORT,
        user=Config.MYSQL_USER,
        password=Config.MYSQL_PASSWORD,
        database=Config.MYSQL_DATABASE,
    )
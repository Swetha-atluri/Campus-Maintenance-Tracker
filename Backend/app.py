
from flask import Flask, jsonify, render_template, request

try:
    from routes.request_routes import request_bp
except ImportError:
    from Backend.routes.request_routes import request_bp

app = Flask(__name__)

# Register API routes
app.register_blueprint(request_bp, url_prefix="/api")


# Display frontend
@app.route("/")
def home():
    """Render the CampusCare maintenance dashboard."""
    return render_template("index.html")


@app.errorhandler(404)
def handle_not_found(error):
    """Return JSON 404 responses for API endpoints."""
    if request.path.startswith("/api/"):
        return jsonify({"error": "Endpoint not found"}), 404
    return error


@app.errorhandler(405)
def handle_method_not_allowed(error):
    """Return JSON 405 responses for API endpoints."""
    if request.path.startswith("/api/"):
        return jsonify({"error": "Method not allowed"}), 405
    return error


@app.errorhandler(500)
def handle_internal_error(error):
    """Return JSON 500 responses for API endpoints."""
    if request.path.startswith("/api/"):
        return jsonify({"error": "Internal server error"}), 500
    return error


if __name__ == "__main__":
    app.run(debug=True)

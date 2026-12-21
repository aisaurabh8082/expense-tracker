
"""Handle user login, authentication and logout."""

from flask import (
    Blueprint,
    flash,
    redirect,
    render_template,
    request,
    url_for,
    session
)

from werkzeug.security import check_password_hash
from database import get_db_connection


# Create login blueprint.
login_bp = Blueprint("login", __name__)


# Render login page.
@login_bp.route("/login", methods=["GET"])
def login():

    # Redirect authenticated users to dashboard.
    if "user_id" in session:
        return redirect(url_for("dashboard.dashboard"))

    return render_template("login.html")


# Authenticate user credentials.
@login_bp.route("/login", methods=["POST"])
def login_user():

    email = request.form.get("email", "").strip().lower()
    password = request.form.get("password", "")

    # Validate required fields.
    if not email or not password:
        flash("Email and password are required!")
        return redirect(url_for("login.login"))

    # Open database connection.
    conn = get_db_connection()

    try:

        # Retrieve registered user by email.
        user = conn.execute(
            """
            SELECT id, full_name, email, password_hash
            FROM users
            WHERE email = ?
            """,
            (email,)
        ).fetchone()

    finally:
        conn.close()

    # Validate user credentials.
    if user is None or not check_password_hash(
        user["password_hash"], password
    ):
        flash("Invalid email or password!")
        return redirect(url_for("login.login"))

    # Clear previous session data.
    session.clear()

    # Create authenticated user session.
    session["user_id"] = user["id"]
    session["full_name"] = user["full_name"]
    session["email"] = user["email"]

    # Navigate to dashboard.
    return redirect(url_for("dashboard.dashboard"))


# Logout authenticated user.
@login_bp.route("/logout", methods=["GET"])
def logout():

    # Remove all session data.
    session.clear()

    return redirect(url_for("login.login"))

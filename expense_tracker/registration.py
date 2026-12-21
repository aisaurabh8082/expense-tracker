
"""Main Flask application and user registration."""

import os
import re
import sqlite3

from flask import (
    Flask,
    flash,
    redirect,
    render_template,
    request,
    url_for,
    session
)

from werkzeug.security import generate_password_hash

from database import (
    get_db_connection,
    initialize_database
)

# Import application blueprints.
from login import login_bp
from dashboard import dashboard_bp
from transactions import transactions_bp
from budget import budget_bp
from forgot_password import forgot_password_bp
from profile import profile_bp


# Initialize Flask application.
app = Flask(
    __name__,
    static_folder="static",
    template_folder="templates"
)


# Configure application secret key.
app.secret_key = os.environ["SECRET_KEY"]


# Register application blueprints.
app.register_blueprint(login_bp)
app.register_blueprint(dashboard_bp)
app.register_blueprint(transactions_bp)
app.register_blueprint(budget_bp)
app.register_blueprint(forgot_password_bp)
app.register_blueprint(profile_bp)


# Application entry route.
@app.route("/", methods=["GET"])
def home():

    # Redirect authenticated users to dashboard.
    if "user_id" in session:
        return redirect(url_for("dashboard.dashboard"))

    return redirect(url_for("login.login"))


# Render registration page.
@app.route("/register", methods=["GET"])
def register():

    return render_template("register.html")


# Register a new user.
@app.route("/register", methods=["POST"])
def register_user():

    # Retrieve and normalize form data.
    full_name = request.form.get("full_name", "").strip()
    email = request.form.get("email", "").strip().lower()
    mobile = request.form.get("mobile", "").strip()

    password = request.form.get("password", "")
    confirm_password = request.form.get("confirm_password", "")

    # Validate full name.
    if not full_name:
        flash("Full name is required!")
        return redirect(url_for("register"))

    # Validate email address.
    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email):
        flash("Please enter a valid email address!")
        return redirect(url_for("register"))

    # Validate Indian mobile number.
    if not re.fullmatch(r"[6-9]\d{9}", mobile):
        flash("Please enter a valid 10-digit mobile number!")
        return redirect(url_for("register"))

    # Validate password length.
    if len(password) < 8:
        flash("Password must contain at least 8 characters!")
        return redirect(url_for("register"))

    # Validate password confirmation.
    if password != confirm_password:
        flash("Passwords do not match!")
        return redirect(url_for("register"))

    # Generate secure password hash.
    hashed_password = generate_password_hash(password)

    # Open database connection.
    conn = get_db_connection()

    try:

        # Insert new user into database.
        conn.execute(
            """
            INSERT INTO users (
                full_name,
                email,
                mobile,
                password_hash
            )
            VALUES (?, ?, ?, ?)
            """,
            (
                full_name,
                email,
                mobile,
                hashed_password
            )
        )

        conn.commit()

        message = "Registration successful!"

    except sqlite3.IntegrityError:

        message = "Email already registered!"

    finally:

        conn.close()

    return message


# Start Flask application.
if __name__ == "__main__":

    initialize_database()

    app.run(debug=True)

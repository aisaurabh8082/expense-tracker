"""Flask application for registering expense-tracker users.

This module provides the registration page and stores validated form data in
a local SQLite database.
"""

# Regular expressions provide email/mobile validation; os supplies secret-key access.
import re
import os

# Flask handles HTTP routing and form rendering; SQLite persists user records.
import sqlite3
from flask import Flask, flash, redirect, render_template, request, url_for
from werkzeug.security import generate_password_hash
from flask import session
from werkzeug.security import check_password_hash
from flask import (
    Flask,
    flash,
    redirect,
    render_template,
    request,
    url_for,
    session
)


# Create the Flask application and tell it where static and template files live.
app = Flask(
    __name__,
    static_folder="static",
    template_folder="templates"
)

# Store secret-session data only with a key supplied by the environment.
app.secret_key = os.environ["SECRET_KEY"]


def get_db_connection():
    """Open the SQLite database and return rows as named, dictionary-like objects."""
    # Relative paths resolve the database beside the application's working directory.
    conn = sqlite3.connect("database.db")

    # sqlite3.Row lets code read fields by name instead of numeric column indexes.
    conn.row_factory = sqlite3.Row
    return conn


def create_table():
    """Create the users table if it does not already exist."""
    # Obtain a connection before issuing any SQL statements.
    conn = get_db_connection()

    # CREATE TABLE IF NOT EXISTS makes startup safe on repeated application runs.
    conn.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            full_name TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            mobile TEXT NOT NULL,
            password_hash TEXT NOT NULL
        )
    """)

    # Commit the schema change and release the database connection.
    conn.commit()
    conn.close()

@app.route("/", methods=["GET"])
def home():

    if "user_id" in session:
        return redirect(url_for("dashboard"))

    return redirect(url_for("login"))


@app.route("/login", methods=["GET"])
def login():
    return render_template("login.html")

@app.route("/login", methods=["POST"])
def login_user():

    email = request.form.get("email", "").strip().lower()
    password = request.form.get("password", "")

    # Validate empty fields
    if not email or not password:
        flash("Email and password are required!")
        return redirect(url_for("login"))

    conn = get_db_connection()

    try:
        # Find user by email
        user = conn.execute(
            "SELECT * FROM users WHERE email = ?",
            (email,)
        ).fetchone()

    finally:
        conn.close()

    # Validate email and password
    if user is None or not check_password_hash(
        user["password_hash"], password
    ):
        flash("Invalid email or password!")
        return redirect(url_for("login"))

    # Create user session after successful validation
    session.clear()

    session["user_id"] = user["id"]
    session["full_name"] = user["full_name"]
    session["email"] = user["email"]

    # Navigate to dashboard
    return redirect(url_for("dashboard"))

    
@app.route("/register", methods=["GET"])
def register():
    """Render the registration form for a browser's initial GET request."""
    return render_template("register.html")

# @app.route("/dashboard", methods=["GET"])
# def dashboard():

#     if "user_id" not in session:
#         return redirect(url_for("login"))

#     return "Login successful! Welcome to Expense Tracker."

@app.route("/dashboard", methods=["GET"])
def dashboard():

    # Check whether the user is logged in
    if "user_id" not in session:
        return redirect(url_for("login"))

    # Get logged-in user's full name
    user_name = session.get("full_name", "User")

    # Render dashboard page
    return render_template(
        "dashboard.html",
        user_name=user_name
    )
@app.route("/logout", methods=["GET"])
def logout():

    session.clear()

    return redirect(url_for("login"))


@app.route("/register", methods=["POST"])
def register_user():
    """Read, validate, and save registration details submitted by the user."""

    # Remove accidental surrounding whitespace from text fields.
    full_name = request.form.get("full_name", "").strip()

    # Normalize the email to lowercase so address lookup and uniqueness are consistent.
    email = request.form.get("email", "").strip().lower()
    mobile = request.form.get("mobile", "").strip()

    # Passwords are kept separate while validating and confirming the submitted value.
    password = request.form.get("password", "")
    confirm_password = request.form.get("confirm_password", "")

    # Reject an empty name before performing any database operation.
    if not full_name:
        flash("Full name is required!")

        # Send the user back to the form route, where the flash message can be shown.
        return redirect(url_for("register"))

    # Require one text segment, @, another segment, dot, and a final segment.
    if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email):
        flash("Please enter a valid email address!")
        return redirect(url_for("register"))

    # Indian mobile validation requires an initial 6-9 digit and nine more digits.
    if not re.fullmatch(r"[6-9]\d{9}", mobile):
        flash("Please enter a valid 10-digit mobile number!")
        return redirect(url_for("register"))

    # Enforce a minimum password length before attempting to store the account.
    if len(password) < 8:
        flash("Password must contain at least 8 characters!")
        return redirect(url_for("register"))

    # A misspelled confirmation must not silently create the account.
    if password != confirm_password:
        flash("Passwords do not match!")
        return redirect(url_for("register"))

    # Hash the password using Werkzeug's secure default algorithm and salt handling.
    hashed_password = generate_password_hash(password)

    # Open the database only after all submitted fields pass validation.
    conn = get_db_connection()

    try:
        # Insert the new account using placeholders to avoid SQL injection.
        conn.execute(
            """
            INSERT INTO users (full_name, email, mobile, password_hash)
            VALUES (?, ?, ?, ?)
            """,
            (full_name, email, mobile, hashed_password)
        )

        # Commit makes the new row permanent; otherwise it could roll back on close.
        conn.commit()
        message = "Registration successful!"

    except sqlite3.IntegrityError:
        # The users.email column is UNIQUE, so this commonly indicates duplicate registration.
        message = "Email already registered!"

    finally:
        # Always release the database connection, whether insert succeeds or fails.
        conn.close()

    # Return a plain success or duplicate-email message to the HTTP response.
    return message


# Run this block only when registration.py is executed directly, not when imported.
if __name__ == "__main__":
    # Initialize the database schema before starting the web development server.
    create_table()

    # Debug mode enables automatic reload and a detailed development error page.
    app.run(debug=True)
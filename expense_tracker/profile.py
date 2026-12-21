import re

from flask import (
    Blueprint,
    render_template,
    session,
    redirect,
    url_for,
    request,
    jsonify
)

from database import get_db_connection
from database import get_db_connection

profile_bp = Blueprint("profile", __name__)


@profile_bp.route("/profile", methods=["GET"])
def profile():

    # Check whether the user is logged in.
    user_id = session.get("user_id")

    if not user_id:
        return redirect(url_for("login.login"))

    # Connect to the database.
    conn = get_db_connection()

    try:

        # Fetch currently logged-in user information.
        user = conn.execute(
            """
            SELECT id, full_name, email, mobile
            FROM users
            WHERE id = ?
            """,
            (user_id,)
        ).fetchone()

    finally:
        conn.close()

    # Handle unavailable user information.
    if user is None:
        session.clear()
        return redirect(url_for("login.login"))

    # Generate profile initials dynamically.
    initials = "".join(
        name[0].upper()
        for name in user["full_name"].split()[:2]
    )

    # Pass user information to the HTML page.
    return render_template(
        "profile.html",
        user=user,
        initials=initials
    )


@profile_bp.route("/api/profile", methods=["PUT"])
def update_profile():

    # Get the currently logged-in user ID.
    user_id = session.get("user_id")

    if not user_id:
        return jsonify({
            "success": False,
            "message": "Please log in again."
        }), 401

    # Get updated information from the frontend.
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({
            "success": False,
            "message": "Invalid request data."
        }), 400

    full_name = data.get("full_name")
    mobile = data.get("mobile")

    if not isinstance(full_name, str) or not isinstance(mobile, str):
        return jsonify({
            "success": False,
            "message": "Invalid profile information."
        }), 400

    full_name = full_name.strip()
    mobile = mobile.strip()

    # Validate full name.
    if not full_name or len(full_name) > 100:
        return jsonify({
            "success": False,
            "message": "Please enter a valid full name."
        }), 400

    # Validate Indian mobile number.
    if not re.fullmatch(r"[6-9][0-9]{9}", mobile):
        return jsonify({
            "success": False,
            "message": "Please enter a valid 10-digit mobile number."
        }), 400

    # Connect to the database.
    conn = get_db_connection()

    try:

        # Check whether the mobile number belongs to another user.
        existing_user = conn.execute(
            """
            SELECT id
            FROM users
            WHERE mobile = ? AND id != ?
            """,
            (mobile, user_id)
        ).fetchone()

        if existing_user:
            return jsonify({
                "success": False,
                "message": "This mobile number is already registered."
            }), 409

        # Update the currently logged-in user's information.
        cursor = conn.execute(
            """
            UPDATE users
            SET full_name = ?,
                mobile = ?
            WHERE id = ?
            """,
            (full_name, mobile, user_id)
        )

        if cursor.rowcount == 0:
            return jsonify({
                "success": False,
                "message": "User not found."
            }), 404

        # Save changes permanently.
        conn.commit()

        # Update the session name used by the dashboard.
        session["user_name"] = full_name

        return jsonify({
            "success": True,
            "message": "Profile updated successfully.",
            "user": {
                "full_name": full_name,
                "mobile": mobile
            }
        }), 200

    except Exception:

        conn.rollback()

        return jsonify({
            "success": False,
            "message": "Unable to update profile."
        }), 500

    finally:

        conn.close()

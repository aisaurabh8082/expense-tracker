
"""Handle forgot password, OTP verification and password reset."""

import re
import time
import secrets
import sqlite3

from flask import (
    Blueprint,
    current_app,
    flash,
    redirect,
    render_template,
    request,
    session,
    url_for
)

from werkzeug.security import (
    generate_password_hash,
    check_password_hash
)

from database import get_db_connection


# Create forgot password blueprint.
forgot_password_bp = Blueprint(
    "forgot_password",
    __name__
)


# OTP and password reset configuration.
OTP_EXPIRY_SECONDS = 300
OTP_RESEND_SECONDS = 60
MAX_OTP_ATTEMPTS = 5
RESET_EXPIRY_SECONDS = 300

# Indicates that the OTP has been verified.
OTP_VERIFIED = -1


# Clear password recovery session.
def clear_reset_session():

    session.pop("reset_verified", None)
    session.pop("reset_verified_at", None)
    session.pop("reset_user_id", None)
    session.pop("reset_mobile", None)
    session.pop("reset_token", None)
    session.pop("requested_user_id", None)


# Validate password reset session.
def is_reset_session_valid():

    verified = session.get("reset_verified", False)
    verified_at = session.get("reset_verified_at", 0)
    user_id = session.get("reset_user_id")
    mobile = session.get("reset_mobile")
    token = session.get("reset_token")

    return (
        verified
        and user_id is not None
        and bool(mobile)
        and bool(token)
        and 0 <= time.time() - verified_at < RESET_EXPIRY_SECONDS
    )


# Generate a secure 6-digit OTP.
def generate_otp():

    return str(secrets.randbelow(900000) + 100000)


# Render forgot password page.
@forgot_password_bp.route(
    "/forgot-password",
    methods=["GET"]
)
def forgot_password():

    return render_template("forgot_password.html")



# Validate account details and generate OTP.
@forgot_password_bp.route(
    "/send-otp",
    methods=["POST"]
)
def send_otp():

    # Retrieve email and mobile number from HTML form.
    email = request.form.get("email", "").strip().lower()
    mobile = request.form.get("mobile", "").strip()

    # Clear previous recovery session.
    clear_reset_session()

    # Validate email address.
    if not re.fullmatch(
        r"[^@\s]+@[^@\s]+\.[^@\s]+",
        email
    ) or len(email) > 254:

        flash("Please enter a valid email address!")

        return redirect(
            url_for("forgot_password.forgot_password")
        )

    # Validate mobile number.
    if not re.fullmatch(r"[6-9][0-9]{9}", mobile):

        flash("Please enter a valid 10-digit mobile number!")

        return redirect(
            url_for("forgot_password.forgot_password")
        )

    # Currently supported for local development only.
    if not current_app.debug:

        flash("SMS service is not configured.")

        return redirect(
            url_for("forgot_password.forgot_password")
        )

    current_time = int(time.time())

    # Open database connection.
    conn = get_db_connection()

    try:

        conn.execute("BEGIN IMMEDIATE")

        # Validate email and mobile number.
        # Both must belong to the same registered user.
        user = conn.execute(
            """
            SELECT id, email, mobile
            FROM users
            WHERE email = ?
            AND mobile = ?
            """,
            (
                email,
                mobile
            )
        ).fetchone()

        # Check previous OTP request.
        previous_otp = conn.execute(
            """
            SELECT created_at
            FROM password_reset_otps
            WHERE mobile = ?
            """,
            (mobile,)
        ).fetchone()

        # Prevent frequent OTP requests.
        if previous_otp and (
            current_time - previous_otp["created_at"]
            < OTP_RESEND_SECONDS
        ):

            flash(
                "Please wait 60 seconds before "
                "requesting another OTP."
            )

            return redirect(
                url_for("forgot_password.forgot_password")
            )

        # Generate and hash OTP.
        otp = generate_otp()
        otp_hash = generate_password_hash(otp)

        # Identify the matched user.
        user_id = user["id"] if user else None

        # Store OTP and associated user ID.
        conn.execute(
            """
            INSERT INTO password_reset_otps (
                mobile,
                user_id,
                otp_hash,
                created_at,
                expires_at,
                attempts
            )
            VALUES (?, ?, ?, ?, ?, 0)

            ON CONFLICT(mobile) DO UPDATE SET
                user_id = excluded.user_id,
                otp_hash = excluded.otp_hash,
                created_at = excluded.created_at,
                expires_at = excluded.expires_at,
                attempts = 0
            """,
            (
                mobile,
                user_id,
                otp_hash,
                current_time,
                current_time + OTP_EXPIRY_SECONDS
            )
        )

        conn.commit()

        # Generate terminal output only for a matched account.
        if user is not None:

            print(f"Development OTP: {otp}")

    except sqlite3.Error:

        conn.rollback()

        current_app.logger.exception(
            "Unable to generate OTP."
        )

        flash("Something went wrong. Please try again.")

        return redirect(
            url_for("forgot_password.forgot_password")
        )

    finally:

        conn.close()

    # Store mobile number and matched user ID in session.
    session["reset_mobile"] = mobile
    session["requested_user_id"] = user_id

    # Generic message prevents account enumeration.
    flash(
        "If the email address and mobile number match "
        "a registered account, an OTP will be generated."
    )

    return redirect(
        url_for("forgot_password.verify_otp")
    )



# Render OTP verification page.
@forgot_password_bp.route(
    "/verify-otp",
    methods=["GET"]
)
def verify_otp():

    mobile = session.get("reset_mobile")

    if not mobile:

        return redirect(
            url_for("forgot_password.forgot_password")
        )

    if is_reset_session_valid():

        return redirect(
            url_for("forgot_password.reset_password")
        )

    # Mask mobile number for privacy.
    masked_mobile = "******" + mobile[-4:]

    return render_template(
        "verify_otp.html",
        mobile=masked_mobile
    )


# Validate submitted OTP.
@forgot_password_bp.route(
    "/verify-otp",
    methods=["POST"]
)
def verify_otp_submit():

    mobile = session.get("reset_mobile")
    otp = request.form.get("otp", "").strip()

    if not mobile:

        return redirect(
            url_for("forgot_password.forgot_password")
        )

    # Validate OTP format.
    if not re.fullmatch(r"[0-9]{6}", otp):

        flash("Please enter a valid 6-digit OTP!")

        return redirect(
            url_for("forgot_password.verify_otp")
        )

    conn = get_db_connection()

    try:

        conn.execute("BEGIN IMMEDIATE")

        # Retrieve stored OTP details.
        otp_data = conn.execute(
            """
            SELECT *
            FROM password_reset_otps
            WHERE mobile = ?
            """,
            (mobile,)
        ).fetchone()

        # Check OTP availability.
        if not otp_data:

            flash("Please request a new OTP.")

            return redirect(
                url_for("forgot_password.forgot_password")
            )

        # Prevent reuse of verified OTP.
        if otp_data["attempts"] == OTP_VERIFIED:

            flash("OTP has already been used.")

            return redirect(
                url_for("forgot_password.forgot_password")
            )

        # Check OTP expiration.
        if time.time() >= otp_data["expires_at"]:

            flash("OTP has expired. Please request a new OTP.")

            return redirect(
                url_for("forgot_password.forgot_password")
            )

        # Check maximum verification attempts.
        if otp_data["attempts"] >= MAX_OTP_ATTEMPTS:

            flash("Maximum OTP attempts reached.")

            return redirect(
                url_for("forgot_password.forgot_password")
            )

        # Verify OTP.
        is_valid = check_password_hash(
            otp_data["otp_hash"],
            otp
        )

        if (
            not is_valid
            or otp_data["user_id"] is None
            or otp_data["user_id"] != session.get("requested_user_id")
        ):

            # Increase failed verification attempts.
            conn.execute(
                """
                UPDATE password_reset_otps
                SET attempts = attempts + 1
                WHERE mobile = ?
                """,
                (mobile,)
            )

            conn.commit()

            flash("Invalid OTP!")

            return redirect(
                url_for("forgot_password.verify_otp")
            )

        # Generate single-use password reset token.
        reset_token = secrets.token_urlsafe(32)

        verified_at = int(time.time())

        # Replace used OTP with hashed reset token.
        conn.execute(
            """
            UPDATE password_reset_otps
            SET otp_hash = ?,
                expires_at = ?,
                attempts = ?
            WHERE mobile = ?
            """,
            (
                generate_password_hash(reset_token),
                verified_at + RESET_EXPIRY_SECONDS,
                OTP_VERIFIED,
                mobile
            )
        )

        conn.commit()

    finally:

        conn.close()

    # IMPORTANT:
    # This code must be outside the finally block.
    # It executes only after successful OTP verification.

    session["reset_verified"] = True
    session["reset_verified_at"] = verified_at
    session["reset_user_id"] = otp_data["user_id"]
    session["reset_token"] = reset_token

    flash("Mobile number verified successfully!")

    return redirect(
        url_for("forgot_password.reset_password")
    )


# Render reset password page.
@forgot_password_bp.route(
    "/reset-password",
    methods=["GET"]
)
def reset_password():

    # Validate password reset session.
    if not is_reset_session_valid():

        clear_reset_session()

        flash(
            "Verification expired. Please verify "
            "your mobile number again."
        )

        return redirect(
            url_for("forgot_password.forgot_password")
        )

    return render_template("reset_password.html")


# Validate and update password in database.
@forgot_password_bp.route(
    "/reset-password",
    methods=["POST"]
)
def reset_password_submit():

    # Validate password reset authorization.
    if not is_reset_session_valid():

        clear_reset_session()

        flash(
            "Verification expired. Please verify "
            "your mobile number again."
        )

        return redirect(
            url_for("forgot_password.forgot_password")
        )

    # Retrieve verified user details.
    user_id = session.get("reset_user_id")
    mobile = session.get("reset_mobile")
    reset_token = session.get("reset_token")

    # Retrieve passwords from HTML form.
    password = request.form.get("password", "")
    confirm_password = request.form.get(
        "confirm_password", ""
    )

    # Validate empty fields.
    if not password or not confirm_password:

        flash("Both password fields are required!")

        return redirect(
            url_for("forgot_password.reset_password")
        )

    # Validate minimum password length.
    if len(password) < 8:

        flash(
            "Password must contain at least 8 characters!"
        )

        return redirect(
            url_for("forgot_password.reset_password")
        )

    # Validate maximum password length.
    if len(password) > 128:

        flash("Password cannot exceed 128 characters!")

        return redirect(
            url_for("forgot_password.reset_password")
        )

    # Validate password confirmation.
    if password != confirm_password:

        flash("Passwords do not match!")

        return redirect(
            url_for("forgot_password.reset_password")
        )

    # Generate secure password hash.
    hashed_password = generate_password_hash(password)

    conn = get_db_connection()

    try:

        conn.execute("BEGIN IMMEDIATE")

        # Retrieve server-side reset authorization.
        reset_data = conn.execute(
            """
            SELECT *
            FROM password_reset_otps
            WHERE mobile = ?
            AND user_id = ?
            AND attempts = ?
            """,
            (
                mobile,
                user_id,
                OTP_VERIFIED
            )
        ).fetchone()

        # Validate single-use reset token.
        if (
            not reset_data
            or time.time() >= reset_data["expires_at"]
            or not check_password_hash(
                reset_data["otp_hash"],
                reset_token
            )
        ):

            clear_reset_session()

            flash("Invalid or expired password reset request.")

            return redirect(
                url_for("forgot_password.forgot_password")
            )

        # Update password for the verified user.
        result = conn.execute(
            """
            UPDATE users
            SET password_hash = ?
            WHERE id = ?
            AND mobile = ?
            """,
            (
                hashed_password,
                user_id,
                mobile
            )
        )

        # Check whether password update was successful.
        if result.rowcount != 1:

            conn.rollback()

            clear_reset_session()

            flash("Unable to reset password.")

            return redirect(
                url_for("forgot_password.forgot_password")
            )

        # Remove used password reset authorization.
        conn.execute(
            """
            DELETE FROM password_reset_otps
            WHERE mobile = ?
            """,
            (mobile,)
        )

        # Save both changes in a single transaction.
        conn.commit()

    except sqlite3.Error:

        conn.rollback()

        current_app.logger.exception(
            "Password reset failed."
        )

        flash(
            "Unable to update password. Please try again."
        )

        return redirect(
            url_for("forgot_password.reset_password")
        )

    finally:

        conn.close()

    # Clear session after successful password reset.
    session.clear()

    # Display success message.
    flash(
        "Password reset successfully! "
        "Please login with your new password."
    )

    # Navigate back to login page.
    return redirect(
        url_for("login.login")
    )

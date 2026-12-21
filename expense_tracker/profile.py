import re
import os
import uuid

from flask import (
    Blueprint,
    render_template,
    session,
    redirect,
    url_for,
    request,
    jsonify,
    current_app
)

from database import get_db_connection


from pathlib import Path

from PIL import Image, ImageOps, UnidentifiedImageError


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
            SELECT id, full_name, email, mobile, profile_picture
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

def delete_profile_picture(relative_path):

    if not relative_path:
        return

    upload_folder = (
        Path(current_app.static_folder)
        / "uploads"
        / "profile_pictures"
    ).resolve()

    image_path = (
        Path(current_app.static_folder)
        / relative_path
    ).resolve()

    # Only delete files inside the profile picture folder.
    if image_path.parent == upload_folder:

        try:
            image_path.unlink(missing_ok=True)

        except OSError:
            current_app.logger.exception(
                "Unable to remove old profile picture."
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


@profile_bp.route("/api/profile/photo", methods=["POST"])
def upload_profile_picture():

    user_id = session.get("user_id")

    if not user_id:

        return jsonify({
            "success": False,
            "message": "Please log in again."
        }), 401


    # Check whether an image was selected.

    photo = request.files.get("photo")

    if not photo or not photo.filename:

        return jsonify({
            "success": False,
            "message": "Please select a profile picture."
        }), 400


    # Validate image size (maximum 5 MB).

    photo.stream.seek(0, os.SEEK_END)

    file_size = photo.stream.tell()

    photo.stream.seek(0)

    if file_size > 5 * 1024 * 1024:

        return jsonify({
            "success": False,
            "message": "Image size must be less than 5 MB."
        }), 400


    # Create the upload folder automatically.

    upload_folder = (
        Path(current_app.static_folder)
        / "uploads"
        / "profile_pictures"
    )

    upload_folder.mkdir(
        parents=True,
        exist_ok=True
    )


    # Generate a unique image filename.

    filename = f"{uuid.uuid4().hex}.jpg"

    image_path = upload_folder / filename

    relative_path = (
        f"uploads/profile_pictures/{filename}"
    )


    # Validate and resize the uploaded image.

    try:

        with Image.open(photo.stream) as image:

            if image.format not in {"JPEG", "PNG", "WEBP"}:

                return jsonify({
                    "success": False,
                    "message": "Only JPG, PNG and WEBP images are allowed."
                }), 400

            if image.width * image.height > 20_000_000:

                return jsonify({
                    "success": False,
                    "message": "Image dimensions are too large."
                }), 400

            image = ImageOps.exif_transpose(image)

            image = image.convert("RGB")

            image = ImageOps.fit(
                image,
                (400, 400),
                method=Image.Resampling.LANCZOS
            )

            image.save(
                image_path,
                format="JPEG",
                quality=90
            )

    except (
        UnidentifiedImageError,
        Image.DecompressionBombError,
        OSError,
        ValueError
    ):

        delete_profile_picture(relative_path)

        return jsonify({
            "success": False,
            "message": "Please select a valid image."
        }), 400


    # Save the image path into the database.

    conn = get_db_connection()

    try:

        user = conn.execute(
            """
            SELECT profile_picture
            FROM users
            WHERE id = ?
            """,
            (user_id,)
        ).fetchone()

        if user is None:

            delete_profile_picture(relative_path)

            return jsonify({
                "success": False,
                "message": "User not found."
            }), 404


        old_picture = user["profile_picture"]


        conn.execute(
            """
            UPDATE users
            SET profile_picture = ?
            WHERE id = ?
            """,
            (relative_path, user_id)
        )

        conn.commit()

    except Exception:

        conn.rollback()

        delete_profile_picture(relative_path)

        current_app.logger.exception(
            "Profile picture update failed."
        )

        return jsonify({
            "success": False,
            "message": "Unable to upload profile picture."
        }), 500

    finally:

        conn.close()


    # Remove the previous image after saving successfully.

    delete_profile_picture(old_picture)


    return jsonify({
        "success": True,
        "message": "Profile picture updated successfully.",
        "profile_picture": url_for(
            "static",
            filename=relative_path
        )
    }), 200


@profile_bp.route("/api/profile/photo", methods=["DELETE"])
def remove_profile_picture():

    user_id = session.get("user_id")

    if not user_id:

        return jsonify({
            "success": False,
            "message": "Please log in again."
        }), 401


    conn = get_db_connection()

    try:

        user = conn.execute(
            """
            SELECT profile_picture
            FROM users
            WHERE id = ?
            """,
            (user_id,)
        ).fetchone()


        if user is None:

            return jsonify({
                "success": False,
                "message": "User not found."
            }), 404


        old_picture = user["profile_picture"]


        conn.execute(
            """
            UPDATE users
            SET profile_picture = NULL
            WHERE id = ?
            """,
            (user_id,)
        )

        conn.commit()

    except Exception:

        conn.rollback()

        current_app.logger.exception(
            "Profile picture removal failed."
        )

        return jsonify({
            "success": False,
            "message": "Unable to remove profile picture."
        }), 500

    finally:

        conn.close()


    delete_profile_picture(old_picture)


    return jsonify({
        "success": True,
        "message": "Profile picture removed successfully."
    }), 200


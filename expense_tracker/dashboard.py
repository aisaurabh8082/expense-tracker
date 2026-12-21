
from flask import (
    Blueprint,
    render_template,
    session,
    redirect,
    url_for,
    jsonify,
    request
)

from datetime import date, datetime
from database import get_db_connection


# ================= DASHBOARD BLUEPRINT =================

dashboard_bp = Blueprint("dashboard", __name__)


# ================= DASHBOARD PAGE =================

@dashboard_bp.route("/dashboard", methods=["GET"])
def dashboard():

    # Check whether the user is logged in.

    if "user_id" not in session:

        return redirect(url_for("login.login"))


    # Get logged-in user's ID.

    user_id = session["user_id"]


    # Fetch logged-in user's information from the database.

    conn = get_db_connection()

    try:

        user = conn.execute("""
            SELECT
                full_name,
                profile_picture
            FROM users
            WHERE id = ?
        """, (user_id,)).fetchone()

    finally:

        conn.close()


    # Redirect to login if the user does not exist.

    if user is None:

        session.clear()

        return redirect(url_for("login.login"))


    # Render dashboard with dynamic user information.

    return render_template(
        "dashboard.html",
        user_name=user["full_name"],
        profile_picture=user["profile_picture"]
    )


# ================= DASHBOARD DATA API =================

@dashboard_bp.route("/api/dashboard", methods=["GET"])
def get_dashboard_data():

    # Check user authentication.

    if "user_id" not in session:

        return jsonify({
            "error": "Unauthorized"
        }), 401


    user_id = session["user_id"]


    # Get selected month from frontend.

    selected_month = request.args.get(
        "month",
        date.today().strftime("%Y-%m")
    )


    # Validate selected month.

    try:

        month_date = datetime.strptime(
            selected_month,
            "%Y-%m"
        )

        if month_date.strftime("%Y-%m") != selected_month:

            raise ValueError("Invalid month format")

    except ValueError:

        return jsonify({
            "error": "Invalid month. Use YYYY-MM format."
        }), 400


    month = month_date.month

    year = month_date.year


    # Connect to the database.

    conn = get_db_connection()

    try:

        # ================= TOTAL INCOME =================

        income = conn.execute("""
            SELECT COALESCE(SUM(amount), 0)
            FROM transactions
            WHERE user_id = ?
            AND transaction_type = 'income'
            AND substr(transaction_date, 1, 7) = ?
        """, (user_id, selected_month)).fetchone()[0]


        # ================= TOTAL EXPENSES =================

        expenses = conn.execute("""
            SELECT COALESCE(SUM(amount), 0)
            FROM transactions
            WHERE user_id = ?
            AND transaction_type = 'expense'
            AND substr(transaction_date, 1, 7) = ?
        """, (user_id, selected_month)).fetchone()[0]


        # ================= MONTHLY BUDGET =================

        budget_row = conn.execute("""
            SELECT amount
            FROM budgets
            WHERE user_id = ?
            AND month = ?
            AND year = ?
        """, (user_id, month, year)).fetchone()


        monthly_budget = (
            budget_row["amount"] if budget_row else 0
        )


        # ================= EXPENSE CATEGORIES =================

        categories = conn.execute("""
            SELECT category, SUM(amount) AS total
            FROM transactions
            WHERE user_id = ?
            AND transaction_type = 'expense'
            AND substr(transaction_date, 1, 7) = ?
            GROUP BY category
        """, (user_id, selected_month)).fetchall()


        # ================= MONTHLY TRANSACTIONS =================

        transactions = conn.execute("""
            SELECT *
            FROM transactions
            WHERE user_id = ?
            AND substr(transaction_date, 1, 7) = ?
            ORDER BY transaction_date DESC, id DESC
        """, (user_id, selected_month)).fetchall()


        # ================= DASHBOARD RESPONSE =================

        return jsonify({

            "selected_month": selected_month,

            "total_income": income / 100,

            "total_expenses": expenses / 100,

            "total_balance": (income - expenses) / 100,

            "monthly_expenses": expenses / 100,

            "monthly_budget": monthly_budget / 100,

            "budget_is_set": budget_row is not None,

            "remaining_budget": (
                (monthly_budget - expenses) / 100
                if budget_row else 0
            ),

            "categories": {
                row["category"]: row["total"] / 100
                for row in categories
            },

            "transactions": [
                {
                    "id": row["id"],
                    "type": row["transaction_type"],
                    "amount": row["amount"] / 100,
                    "category": row["category"],
                    "date": row["transaction_date"],
                    "description": row["description"]
                }
                for row in transactions
            ]

        })

    finally:

        conn.close()

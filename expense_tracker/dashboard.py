from flask import (
    Blueprint,
    render_template,
    session,
    redirect,
    url_for
)

from flask import jsonify
from datetime import date
from database import get_db_connection

# Create dashboard blueprint
dashboard_bp = Blueprint("dashboard", __name__)


@dashboard_bp.route("/dashboard", methods=["GET"])
def dashboard():

    # Check whether the user is logged in
    if "user_id" not in session:

        return redirect(url_for("login"))

    # Get logged-in user's name
    user_name = session.get("full_name", "User")

    return render_template(
        "dashboard.html",
        user_name=user_name
    )


@dashboard_bp.route("/api/dashboard", methods=["GET"])
def get_dashboard_data():

    if "user_id" not in session:
        return jsonify({"error": "Unauthorized"}), 401

    user_id = session["user_id"]

    today = date.today()

    conn = get_db_connection()

    try:

        # Calculate total income
        income = conn.execute("""
            SELECT COALESCE(SUM(amount), 0)
            FROM transactions
            WHERE user_id = ?
            AND transaction_type = 'income'
        """, (user_id,)).fetchone()[0]

        # Calculate total expenses
        expenses = conn.execute("""
            SELECT COALESCE(SUM(amount), 0)
            FROM transactions
            WHERE user_id = ?
            AND transaction_type = 'expense'
        """, (user_id,)).fetchone()[0]

        # Calculate current month's expenses
        monthly_expenses = conn.execute("""
            SELECT COALESCE(SUM(amount), 0)
            FROM transactions
            WHERE user_id = ?
            AND transaction_type = 'expense'
            AND substr(transaction_date, 1, 7) = ?
        """, (
            user_id,
            today.strftime("%Y-%m")
        )).fetchone()[0]

        # Get monthly budget
        budget_row = conn.execute("""
            SELECT amount
            FROM budgets
            WHERE user_id = ?
            AND month = ?
            AND year = ?
        """, (
            user_id,
            today.month,
            today.year
        )).fetchone()

        monthly_budget = (
            budget_row["amount"] if budget_row else 0
        )

        # Calculate category-wise expenses
        categories = conn.execute("""
            SELECT category, SUM(amount) AS total
            FROM transactions
            WHERE user_id = ?
            AND transaction_type = 'expense'
            GROUP BY category
        """, (user_id,)).fetchall()

        # Get all transactions
        transactions = conn.execute("""
            SELECT *
            FROM transactions
            WHERE user_id = ?
            ORDER BY transaction_date DESC, id DESC
        """, (user_id,)).fetchall()

        return jsonify({
            "total_income": income / 100,
            "total_expenses": expenses / 100,
            "total_balance": (income - expenses) / 100,

            "monthly_expenses": monthly_expenses / 100,
            "monthly_budget": monthly_budget / 100,
            "budget_is_set": budget_row is not None,

            "remaining_budget": (
                (monthly_budget - monthly_expenses) / 100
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
                    "payment_method": row["payment_method"],
                    "description": row["description"]
                }
                for row in transactions
            ]
        })

    finally:
        conn.close()

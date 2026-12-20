
from datetime import date
from decimal import Decimal, InvalidOperation

from flask import Blueprint, request, jsonify, session
from database import get_db_connection


budget_bp = Blueprint("budget", __name__)


@budget_bp.route("/api/budget", methods=["PUT"])
def update_budget():

    if "user_id" not in session:
        return jsonify({"error": "Unauthorized"}), 401

    user_id = session["user_id"]

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({"error": "Invalid request"}), 400

    today = date.today()

    try:

        amount = Decimal(str(data.get("amount")))

        if not amount.is_finite():
            raise ValueError()

        if amount <= 0 or amount > Decimal("1000000000"):
            raise ValueError()

        if amount * 100 != (amount * 100).to_integral_value():
            raise ValueError()

        amount_paise = int(amount * 100)

    except (InvalidOperation, ValueError, TypeError):

        return jsonify({
            "error": "Invalid budget amount"
        }), 400

    conn = get_db_connection()

    try:

        conn.execute("""
            INSERT INTO budgets (
                user_id,
                amount,
                month,
                year
            )
            VALUES (?, ?, ?, ?)

            ON CONFLICT(user_id, month, year)
            DO UPDATE SET amount = excluded.amount
        """, (
            user_id,
            amount_paise,
            today.month,
            today.year
        ))

        conn.commit()

        return jsonify({
            "message": "Budget saved successfully"
        })

    finally:
        conn.close()

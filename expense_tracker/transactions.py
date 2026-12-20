
from datetime import date
from decimal import Decimal, InvalidOperation

from flask import Blueprint, request, jsonify, session
from database import get_db_connection


transactions_bp = Blueprint("transactions", __name__)


# Add a new transaction
@transactions_bp.route("/api/transactions", methods=["POST"])
def add_transaction():

    # Check login session
    if "user_id" not in session:
        return jsonify({"error": "Unauthorized"}), 401

    user_id = session["user_id"]

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({"error": "Invalid request"}), 400

    transaction_type = data.get("type")
    category = str(data.get("category") or "").strip()
    description = str(data.get("description") or "").strip()
    payment_method = str(data.get("payment_method") or "")
    transaction_date = data.get("date") or date.today().isoformat()

    # Validate transaction type
    if transaction_type not in ("income", "expense"):
        return jsonify({"error": "Invalid transaction type"}), 400

    # Validate category
    if not category:
        return jsonify({"error": "Category is required"}), 400

    # Validate amount and convert rupees to paise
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
        return jsonify({"error": "Invalid amount"}), 400

    # Validate transaction date
    try:
        transaction_date = date.fromisoformat(
            transaction_date
        ).isoformat()

    except (ValueError, TypeError):
        return jsonify({"error": "Invalid date"}), 400

    conn = get_db_connection()

    try:

        cursor = conn.execute("""
            INSERT INTO transactions (
                user_id,
                transaction_type,
                amount,
                category,
                transaction_date,
                payment_method,
                description
            )
            VALUES (?, ?, ?, ?, ?, ?, ?)
        """, (
            user_id,
            transaction_type,
            amount_paise,
            category,
            transaction_date,
            payment_method,
            description
        ))

        conn.commit()

        return jsonify({
            "message": "Transaction added successfully",
            "id": cursor.lastrowid
        }), 201

    finally:
        conn.close()

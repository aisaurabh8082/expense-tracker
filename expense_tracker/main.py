

from flask import app

from expense_tracker.registration import create_table


if __name__ == "__main__":
    create_table()
    app.run(debug=True)
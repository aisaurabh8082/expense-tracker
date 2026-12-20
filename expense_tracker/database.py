
import sqlite3

def connect_database():
    connection = sqlite3.connect("expense.db")

    print("Database connected successfully!")

    return connection


db = connect_database()

db.close()

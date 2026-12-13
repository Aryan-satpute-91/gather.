from sqlite3 import Connection


class UserRepository:
    def __init__(self, connection: Connection):
        self.connection = connection

    def by_id(self, user_id: str):
        return self.connection.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()

    def by_email(self, email: str):
        return self.connection.execute("SELECT * FROM users WHERE email = ?", (email,)).fetchone()

    def insert(self, user: dict) -> bool:
        return bool(self.connection.execute(
            """INSERT INTO users (id, name, email, password_hash, role, created_at)
               VALUES (:id, :name, :email, :password_hash, :role, :created_at)
               ON CONFLICT(email) DO NOTHING""", user,
        ).rowcount)

    def update_password(self, user_id: str, previous_hash: str, new_hash: str) -> None:
        self.connection.execute(
            "UPDATE users SET password_hash = ? WHERE id = ? AND password_hash = ?",
            (new_hash, user_id, previous_hash),
        )

    def delete(self, user_id: str) -> None:
        self.connection.execute("DELETE FROM users WHERE id = ?", (user_id,))

    def session_revoked(self, token_digest: str) -> bool:
        return self.connection.execute(
            "SELECT 1 FROM revoked_sessions WHERE token_digest = ?", (token_digest,),
        ).fetchone() is not None

    def revoke_session(self, token_digest: str, expires_at: int, now: int) -> None:
        self.connection.execute("DELETE FROM revoked_sessions WHERE expires_at <= ?", (now,))
        self.connection.execute(
            "INSERT OR IGNORE INTO revoked_sessions (token_digest, expires_at) VALUES (?, ?)",
            (token_digest, expires_at),
        )

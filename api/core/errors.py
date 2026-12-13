class DomainError(Exception):
    """An expected rule violation that is safe to return to the caller."""

    def __init__(self, message: str, status: int = 400, *, code: str | None = None):
        super().__init__(message)
        self.message = message
        self.status = status
        self.code = code

from __future__ import annotations


class NkedgeError(Exception):
    pass


class ApiError(NkedgeError):
    def __init__(self, status: int, message: str) -> None:
        super().__init__(f"{status}: {message}")
        self.status = status
        self.message = message


class EngineError(NkedgeError):
    def __init__(self, code: str, message: str) -> None:
        super().__init__(f"{code}: {message}")
        self.code = code
        self.message = message


class EngineNotFound(NkedgeError):
    pass

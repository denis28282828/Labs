__all__ = ["validate_deadline", "is_expired"]

from datetime import datetime


def validate_deadline(deadline: str) -> bool:
    if not isinstance(deadline, str):
        return False
    try:
        datetime.fromisoformat(deadline)
        return True
    except (ValueError, TypeError):
        return False


def is_expired(deadline: str) -> bool:
    if not validate_deadline(deadline):
        return False
    return datetime.now() > datetime.fromisoformat(deadline)

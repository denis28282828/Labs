from datetime import datetime, timedelta, timezone

import os
import jwt
from flask import jsonify, request

SECRET_KEY = os.environ.get(
    "SECRET_KEY",
    "dev-secret-key-kotoraya-dlinnee-32-simvolov",
)

def make_token(user):
    payload = {
        "sub": user["username"],
        "role": user["role"],
        "group": user.get("group"),
        "exp": datetime.now(timezone.utc) + timedelta(hours=8),
    }
    return jwt.encode(payload, SECRET_KEY, algorithm="HS256")


def auth_required(roles=None):
    def wrapper(fn):
        def inner(*args, **kwargs):
            header = request.headers.get("Authorization", "")
            if not header.startswith("Bearer "):
                return jsonify({"message": "Требуется авторизация"}), 401
            try:
                payload = jwt.decode(header[7:], SECRET_KEY, algorithms=["HS256"])
            except jwt.ExpiredSignatureError:
                return jsonify({"message": "Токен истёк"}), 401
            except jwt.InvalidTokenError:
                return jsonify({"message": "Неверный токен"}), 401
            if roles and payload.get("role") not in roles:
                return jsonify({"message": "Недостаточно прав"}), 403
            return fn(payload, *args, **kwargs)
        inner.__name__ = fn.__name__
        return inner
    return wrapper

import os

from datetime import datetime, timezone
from flask import Flask, jsonify, request, send_from_directory
from flask_cors import CORS

from auth import auth_required, make_token
from storage import load_data, save_data
from checks import *

import uuid

UPLOAD_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)
app = Flask(__name__)
CORS(app, origins=["http://localhost:3000"])

@app.post("/api/login")
def login():
    body = request.get_json(silent=True) or {}
    username = body.get("username")
    password = body.get("password")
    if not username or not password:
        return jsonify({"message": "Нужны логин и пароль"}), 400

    data = load_data()
    user = next((u for u in data["users"] if u["username"] == username), None)
    if user is None or user["password"] != password:
        return jsonify({"message": "Неверный логин или пароль"}), 401

    return jsonify({"access_token": make_token(user), "role": user["role"]})


@app.get("/api/labs")
@auth_required()
def get_labs(payload):
    data = load_data()
    if payload["role"] == "student":
        labs = [l for l in data["labs"] if l["group"] == payload.get("group")]
    else:
        labs = data["labs"]
    return jsonify(labs)

MAX_ATTEMPTS = 3

@app.post("/api/submit")
@auth_required(roles=["student"])
def submit_work(payload):
    lab_id = request.form.get("lab_id", type=int)
    comment = request.form.get("comment", "").strip()
    file = request.files.get("file")

    if lab_id is None:
        return jsonify({"message": "Нужен lab_id"}), 400
    if file is None or file.filename == "":
        return jsonify({"message": "Прикрепите файл работы"}), 400

    username = payload.get("username") or payload.get("sub")
    if not username:
        return jsonify({"message": "Не удалось определить пользователя"}), 401

    data = load_data()
    lab = next((l for l in data["labs"] if l["id"] == lab_id), None)
    if lab is None:
        return jsonify({"message": "Лабораторная не найдена"}), 404
    if lab["group"] != payload.get("group"):
        return jsonify({"message": "Нет доступа к этой лабораторной"}), 403
    if lab.get("deadline") and is_expired(lab["deadline"]):
        return jsonify({"message": "Срок сдачи истёк"}), 400

    sub = next(
        (s for s in data["submissions"]
         if s["username"] == username and s["lab_id"] == lab_id),
        None,
    )
    if sub is not None and sub.get("attempts", 1) >= MAX_ATTEMPTS:
        return jsonify({"message": "Превышен лимит попыток (3)"}), 403

    orig_name = (file.filename or "работа").strip()
    ext = os.path.splitext(orig_name)[1][:20]
    stored_name = f"{username}_{uuid.uuid4().hex[:8]}{ext}"
    file.save(os.path.join(UPLOAD_DIR, stored_name))

    if sub is None:
        sub = {
            "id": max((s["id"] for s in data["submissions"]), default=0) + 1,
            "lab_id": lab_id,
            "username": username,
            "comment": comment,
            "file_name": orig_name,
            "stored_name": stored_name,
            "submitted_at": datetime.now(timezone.utc).isoformat(),
            "status": "на проверке",
            "grade": None,
            "attempts": 1,
            "history": [],
        }
        data["submissions"].append(sub)
    else:
        sub["comment"] = comment
        sub["file_name"] = orig_name
        sub["stored_name"] = stored_name
        sub["submitted_at"] = datetime.now(timezone.utc).isoformat()
        sub["status"] = "на проверке"
        sub["grade"] = None
        sub["attempts"] = sub.get("attempts", 1) + 1

    save_data(data)
    return jsonify({"message": "Работа сдана", "submission": sub}), 201


@app.get("/api/submissions")
@auth_required()
def get_submissions(payload):
    data = load_data()
    if payload["role"] == "student":
        return jsonify([s for s in data["submissions"]
                        if s["username"] == payload["sub"]])
    return jsonify(data["submissions"])

@app.post("/api/labs")
@auth_required(roles=["teacher"])
def create_lab(payload):
    body = request.get_json(silent=True) or {}
    title = body.get("title", "").strip()
    subject = body.get("subject", "").strip()
    group = body.get("group", "").strip()
    deadline = body.get("deadline", "").strip()
    if not all([title, subject, group, deadline]):
        return jsonify({"message": "Заполните все поля"}), 400

    data = load_data()
    lab = {
        "id": max((l["id"] for l in data["labs"]), default=0) + 1,
        "title": title,
        "subject": subject,
        "group": group,
        "deadline": deadline,
    }
    data["labs"].append(lab)
    save_data(data)
    return jsonify({"message": "Лабораторная добавлена", "lab": lab})

@app.post("/api/submissions/<int:sub_id>/grade")
@auth_required(roles=["teacher"])
def set_grade(payload, sub_id):
    body = request.get_json(silent=True) or {}
    grade = body.get("grade", request.form.get("grade", type=int))
    try:
        grade = int(grade)
    except (TypeError, ValueError):
        grade = None
    if grade is None or not 2 <= grade <= 5:
        return jsonify({"message": "Оценка должна быть от 2 до 5"}), 400
    
    teacher = payload.get("username") or payload.get("sub")
    data = load_data()
    sub = next((s for s in data["submissions"] if s["id"] == sub_id), None)
    if sub is None:
        return jsonify({"message": "Работа не найдена"}), 404

    sub["grade"] = grade
    sub["status"] = "оценена"
    sub.setdefault("history", []).append({
        "grade": grade,
        "changed_by": teacher,
        "at": datetime.now(timezone.utc).isoformat(),
    })

    save_data(data)
    return jsonify({"message": "Оценка выставлена", "submission": sub})


@app.get("/api/submissions/<int:sub_id>/file")
@auth_required(roles=["teacher"])
def download_submission(payload, sub_id):
    data = load_data()
    sub = next((s for s in data["submissions"] if s["id"] == sub_id), None)
    if sub is None or not sub.get("stored_name"):
        return jsonify({"message": "Файл не найден"}), 404
    return send_from_directory(
        UPLOAD_DIR, sub["stored_name"],
        as_attachment=True, download_name=sub.get("file_name", sub["stored_name"]),
    )


if __name__ == "__main__":
    app.run(debug=True, port=5000)

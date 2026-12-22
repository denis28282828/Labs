"use client";

const BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

export function getToken() {
    if (typeof window === "undefined") return null;
    return localStorage.getItem("token");
}

export function setToken(token) {
    if (typeof window === "undefined") return;
    if (token === null) localStorage.removeItem("token");
    else localStorage.setItem("token", token);
}

export function getRole() {
    if (typeof window === "undefined") return null;
    return localStorage.getItem("role");
}

export function setRole(role) {
    if (typeof window === "undefined") return;
    if (role === null) localStorage.removeItem("role");
    localStorage.setItem("role", role);
}


async function request(path, { method = "GET", body, isForm = false } = {}) {
    const headers = { Authorization: `Bearer ${getToken()}` };
    if (!isForm) headers["Content-Type"] = "application/json";

    const res = await fetch(`${BASE}${path}`, {
        method,
        headers,
        body: isForm ? body : body || undefined,
    });

    if (!res.ok) {
        let message = "Ошибка запроса";
        try {
            const data = await res.json();
            if (data && data.message) message = data.message;
        } catch { }
        throw new Error(message);
    }
    return res.json();
}

export const api = {
    login: async (username, password) => {
        const data = await fetch(`${BASE}/api/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ username, password }),
        }).then((r) => {
            if (!r.ok) throw new Error("Неверный логин или пароль");
            return r.json();
        });
        setToken(data.access_token);
        setRole(data.role);

        return data;
    },

    getLabs: () => request("/api/labs"),

    createLab: (lab) =>
        request("/api/labs", {
            method: "POST",
            body: JSON.stringify(lab),
        }),

    getSubmissions: () => request("/api/submissions"),

    submitWork: (labId, file, comment) => {
        const fd = new FormData();
        fd.append("lab_id", labId);
        fd.append("comment", comment || "");
        fd.append("file", file);
        return request("/api/submit", { method: "POST", body: fd, isForm: true });
    },

    setGrade: (submissionId, grade) =>
        request(`/api/submissions/${submissionId}/grade`, {
            method: "POST",
            body: JSON.stringify({ grade }),
        }),

    downloadSubmission: async (submissionId, fileName) => {
        const res = await fetch(
            `${BASE}/api/submissions/${submissionId}/file`,
            { headers: { Authorization: `Bearer ${getToken()}` } }
        );
        if (!res.ok) throw new Error("Не удалось скачать файл");
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = fileName || `submission_${submissionId}`;
        a.click();
        URL.revokeObjectURL(url);
    },

};

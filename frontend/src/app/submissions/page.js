"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, getToken, setToken, getRole, setRole } from "@/lib/api";

export default function SubmissionsPage() {
  const router = useRouter();
  const [subs, setSubs] = useState([]);
  const [labs, setLabs] = useState([]);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const role = getRole();

  useEffect(() => {
    if (!getToken() || role !== "teacher") {
      router.replace("/");
      return;
    }
    Promise.all([api.getSubmissions(), api.getLabs()])
      .then(([subsData, labsData]) => {
        setSubs(subsData);
        setLabs(labsData);
      })
      .catch((e) => setError(e.message));
  }, [router, role]);

  function labTitle(labId) {
    const lab = labs.find((l) => l.id === labId);
    return lab ? lab.title : `Лаба №${labId}`;
  }

  async function handleGrade(subId, grade) {
    setError("");
    setMsg("");
    try {
      await api.setGrade(subId, grade);
      setMsg(`Работа №${subId} оценена на ${grade}`);
      setSubs(await api.getSubmissions());
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <main className="mx-auto max-w-3xl p-6">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">Сданные работы</h1>
        <button
          onClick={() => {
            setToken(null);
            setRole(null);
            router.replace("/");
          }}
          className="rounded border px-3 py-1 text-sm hover:bg-gray-100"
        >
          Выйти
        </button>
      </div>

      {error && (
        <p className="mb-4 rounded bg-red-100 p-2 text-sm text-red-700">{error}</p>
      )}
      {msg && (
        <p className="mb-4 rounded bg-green-100 p-2 text-sm text-green-700">{msg}</p>
      )}

      <ul className="space-y-3">
        {subs.map((sub) => (
          <li
            key={sub.id}
            className="rounded-xl bg-white p-4 shadow-sm"
          >
                        <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-medium">{labTitle(sub.lab_id)}</p>
                <p className="text-sm text-gray-500">
                  Студент: {sub.username} ·{" "}
                  {new Date(sub.submitted_at).toLocaleString("ru-RU")}
                </p>
                              <button
                onClick={() =>
                  api
                    .downloadSubmission(sub.id, sub.file_name)
                    .catch((e) => setError(e.message))
                }
                className="mt-2 rounded border border-gray-200 px-3 py-1 text-sm hover:bg-gray-50"
              >
                Скачать: {sub.file_name}
              </button>

              </div>
              {sub.status === "оценена" ? (
                <span className="shrink-0 rounded-full bg-green-100 px-3 py-1 text-sm text-green-700">
                  Оценка: {sub.grade}
                </span>
              ) : (
                <div className="flex shrink-0 items-center gap-2">
                  {[2, 3, 4, 5].map((g) => (
                    <button
                      key={g}
                      onClick={() => handleGrade(sub.id, g)}
                      className="rounded bg-blue-600 px-2.5 py-1 text-sm text-white hover:bg-blue-700"
                    >
                      {g}
                    </button>
                  ))}
                </div>
              )}

              
            </div>
            {sub.comment && (
              <p className="mt-2 text-sm text-gray-600">
                Комментарий: {sub.comment}
              </p>
            )}
          </li>
        ))}
      </ul>

      {!error && subs.length === 0 && (
        <p className="text-gray-500">Пока никто ничего не сдал.</p>
      )}
    </main>
  );
}

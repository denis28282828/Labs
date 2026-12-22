"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, getToken, setToken, getRole, setRole } from "@/lib/api";

export default function LabsPage() {
  const router = useRouter();
  const [labs, setLabs] = useState([]);
  const [subs, setSubs] = useState([]);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const role = getRole();

  useEffect(() => {
    if (!getToken()) {
      router.replace("/");
      return;
    }
    Promise.all([
      api.getLabs(),
      role === "student" ? api.getSubmissions() : Promise.resolve([]),
    ])
      .then(([labsData, subsData]) => {
        setLabs(labsData);
        setSubs(subsData);
      })
      .catch((e) => setError(e.message));
  }, [router, role]);

  function submissionFor(labId) {
    return subs.find((s) => s.lab_id === labId);
  }

  function deadlineStatus(deadline) {
    const expired = new Date(deadline).getTime() < Date.now();
    const days = Math.ceil((new Date(deadline).getTime() - Date.now()) / 86400000);
    if (expired) return { text: "Просрочено", cls: "bg-red-100 text-red-700", expired: true };
    if (days <= 3)
      return { text: `Осталось ${days} дн.`, cls: "bg-yellow-100 text-yellow-800", expired: false };
    return { text: `Осталось ${days} дн.`, cls: "bg-green-100 text-green-700", expired: false };
  }

  async function handleSend(labId, file) {
    setError("");
    setMsg("");
    try {
      await api.submitWork(labId, file, "Сдаю работу");
      setMsg(`Работа №${labId} сдана`);
      setSubs(await api.getSubmissions());
    } catch (e) {
      setError(e.message);
    }
  }

  return (
    <main className="mx-auto max-w-3xl p-6">
      <div className="mb-2 flex justify-center gap-2">
        {role === "teacher" && (
          <button
            onClick={() => router.push("/submissions")}
            className="rounded bg-blue-600 px-3 py-1 text-sm text-white hover:bg-blue-700"
          >
            Сданные работы
          </button>
        )}
        <button
          onClick={() => {
            setToken(null);
            setRole(null);
            router.replace("/");
          }}
          className="rounded bg-blue-600 px-3 py-1 text-sm text-white hover:bg-blue-700"
        >
          Выйти
        </button>
      </div>

      <h1 className="mb-6 text-center text-2xl font-bold">Лабораторные работы</h1>

      {role === "teacher" && (
        <form
          className="mb-6 grid grid-cols-2 gap-2"
          onSubmit={async (e) => {
            e.preventDefault();
            const form = e.currentTarget;
            const fd = new FormData(form);
            try {
              await api.createLab({
                title: fd.get("title"),
                subject: fd.get("subject"),
                group: fd.get("group"),
                deadline: fd.get("deadline"),
              });
              form.reset();
              const res = await api.getLabs();
              setLabs(res);
              setMsg("Лабораторная добавлена");
            } catch (err) {
              setError(err.message);
            }
          }}
        >
          <input name="title" placeholder="Название" className="rounded border px-2 py-1" />
          <input name="subject" placeholder="Предмет" className="rounded border px-2 py-1" />
          <input name="group" placeholder="Группа" className="rounded border px-2 py-1" />
          <input name="deadline" type="datetime-local" className="rounded border px-2 py-1" />
          <button className="col-span-2 rounded bg-blue-600 px-3 py-1.5 text-sm text-white hover:bg-blue-700">
            Добавить
          </button>
        </form>
      )}

      {error && (
        <p className="mb-4 rounded bg-red-100 p-2 text-sm text-red-700">{error}</p>
      )}
      {msg && (
        <p className="mb-4 rounded bg-green-100 p-2 text-sm text-green-700">{msg}</p>
      )}

      <ul className="space-y-3">
        {labs.map((lab) => {
          const st = deadlineStatus(lab.deadline);
          const sub = submissionFor(lab.id);
          return (
            <li
              key={lab.id}
              className="flex items-center justify-between rounded-xl bg-white p-4 shadow-sm ring-1 ring-gray-100 transition hover:shadow-md"
            >
              <div>
                <p className="font-medium">{lab.title}</p>
                <p className="text-sm text-gray-500">
                  {lab.subject} · до {new Date(lab.deadline).toLocaleString("ru-RU")}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className={`rounded-full px-3 py-1 text-sm ${st.cls}`}>
                  {st.text}
                </span>
                                {role === "student" &&
                  (sub ? (
                    sub.status === "оценена" ? (
                      <>
                        <span className="rounded-full bg-green-100 px-3 py-1 text-sm text-green-700">
                          Оценка: {sub.grade}
                        </span>
                        <span className="rounded-full bg-gray-100 px-3 py-1 text-sm text-gray-600">
                          Попытка {sub.attempts ?? 1}/3
                        </span>
                        {!st.expired && (
                          <label className="cursor-pointer rounded bg-blue-600 px-3 py-1 text-sm text-white hover:bg-blue-700">
                            Пересдать
                            <input
                              type="file"
                              className="hidden"
                              onChange={(e) => {
                                const f = e.target.files?.[0];
                                if (f) handleSend(lab.id, f);
                                e.target.value = "";
                              }}
                            />
                          </label>
                        )}
                      </>
                    ) : (
                      <>
                        <span className="rounded-full bg-yellow-100 px-3 py-1 text-sm text-yellow-800">
                          На проверке
                        </span>
                        <span className="rounded-full bg-gray-100 px-3 py-1 text-sm text-gray-600">
                          Попытка {sub.attempts ?? 1}/3
                        </span>
                      </>
                    )
                  ) : (
                    !st.expired && (
                      <label className="cursor-pointer rounded bg-blue-600 px-3 py-1 text-sm text-white hover:bg-blue-700">
                        Сдать
                        <input
                          type="file"
                          className="hidden"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) handleSend(lab.id, f);
                            e.target.value = "";
                          }}
                        />
                      </label>
                    )
                  ))}
              </div>
            </li>
          );
        })}
      </ul>

      {!error && labs.length === 0 && (
        <p className="text-gray-500">Лабораторных пока нет.</p>
      )}
    </main>
  );
}

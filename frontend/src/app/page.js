"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, setToken, setRole } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await api.login(username, password);
      setToken(data.access_token);
      setToken(data.access_token);
      setRole(data.role);
      router.replace("/labs");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка входа");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-100">
      <form
        onSubmit={handleSubmit}
        className="w-96 rounded-xl bg-white p-8 shadow-md"
      >
        <h1 className="mb-6 text-center text-2xl font-bold">
          Учёт лабораторных работ
        </h1>
        {error && (
          <p className="mb-4 rounded bg-red-100 p-2 text-center text-sm text-red-700">
            {error}
          </p>
        )}
        <label className="mb-1 block text-sm text-gray-700">Логин</label>
        <input
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          className="mb-4 w-full rounded border p-2 outline-none focus:border-blue-500"
          required
        />
        <label className="mb-1 block text-sm text-gray-700">Пароль</label>
        <input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="mb-6 w-full rounded border p-2 outline-none focus:border-blue-500"
          required
        />
        <button
          disabled={loading}
          className="w-full rounded bg-blue-600 py-2 text-white hover:bg-blue-700 disabled:opacity-50"
        >
          {loading ? "Входим..." : "Войти"}
        </button>
      </form>
    </main>
  );
}

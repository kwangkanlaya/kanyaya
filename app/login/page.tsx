"use client";

import { useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient, isSupabaseConfigured } from "../client";

const USERNAME_AUTH_DOMAIN = "users.kanyaya.invalid";

function normalizeUsername(value: string) {
  const username = value.trim().normalize("NFKC").toLowerCase();
  return /^[\p{L}\p{N}][\p{L}\p{N}._-]{2,31}$/u.test(username)
    ? username
    : null;
}

function usernameAuthEmail(username: string) {
  const identifier = Array.from(new TextEncoder().encode(username), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  return `${identifier}@${USERNAME_AUTH_DOMAIN}`;
}

function LoginForm() {
  const router = useRouter();
  const supabase = useMemo(() => {
    if (typeof window === "undefined" || !isSupabaseConfigured) {
      return null;
    }
    return createClient();
  }, []);
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");

    if (!supabase) {
      setErrorMessage("ระบบล็อกอินยังไม่ได้ตั้งค่า Supabase");
      return;
    }

    const normalizedUsername = normalizeUsername(username);
    if (!normalizedUsername) {
      setErrorMessage(
        "ชื่อผู้ใช้ต้องมี 3-32 ตัวอักษร และเริ่มด้วยตัวอักษรหรือตัวเลข",
      );
      return;
    }

    setSubmitting(true);

    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: usernameAuthEmail(normalizedUsername),
          password,
          options: {
            data: { username: normalizedUsername },
          },
        });

        if (error) {
          const message = error.message.toLowerCase();
          setErrorMessage(
            message.includes("user already registered")
              ? "ชื่อผู้ใช้นี้มีบัญชีแล้ว กรุณาเข้าสู่ระบบด้วยรหัสผ่านเดิม"
              : message.includes("email rate limit exceeded")
                ? "Supabase จำกัดการสมัครหรือส่งอีเมลชั่วคราว ตรวจว่า Authentication → Providers → Email ปิด Confirm email แล้วรอให้ rate limit หมดก่อนลองใหม่"
                : error.message,
          );
          return;
        }

        if (!data.session) {
          setErrorMessage(
            data.user?.identities?.length === 0
              ? "ชื่อผู้ใช้นี้มีบัญชีแล้ว กรุณาเข้าสู่ระบบ"
              : "Supabase ยังเปิดการยืนยันอีเมลอยู่ กรุณาปิด Confirm email ก่อนสมัครด้วยชื่อผู้ใช้",
          );
          return;
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: usernameAuthEmail(normalizedUsername),
          password,
        });

        if (error) {
          setErrorMessage(
            error.message.toLowerCase().includes("invalid login credentials")
              ? "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง หากยังสมัครไม่สำเร็จ กรุณาสมัครสมาชิกก่อนเข้าสู่ระบบ"
              : error.message,
          );
          return;
        }
      }

      router.replace("/");
      router.refresh();
    } catch (error) {
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "เกิดข้อผิดพลาด กรุณาลองอีกครั้ง",
      );
    } finally {
      setSubmitting(false);
    }
  }

  function changeMode(nextMode: "login" | "signup") {
    setMode(nextMode);
    setErrorMessage("");
  }

  return (
    <main className="auth-screen">
      <section className="auth-card">
        <p className="auth-brand">SUKHOTHAI TRAVEL GUIDE</p>
        <h1>{mode === "login" ? "เข้าสู่ระบบ" : "สมัครสมาชิก"}</h1>
        <p className="auth-description">
          {mode === "login"
            ? "เข้าสู่ระบบเพื่อเริ่มต้นเดินทางสำรวจสุโขทัย"
            : "สร้างบัญชีด้วยชื่อผู้ใช้และรหัสผ่าน ไม่ต้องใช้อีเมล"}
        </p>

        {!isSupabaseConfigured && (
          <p className="auth-error" role="alert">
            ยังไม่ได้ตั้งค่า Supabase ให้เพิ่ม NEXT_PUBLIC_SUPABASE_URL และ
            NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ใน Project Settings แล้ว Deploy
            ใหม่
          </p>
        )}

        <form className="auth-form" onSubmit={handleSubmit}>
          <label className="auth-field" htmlFor="username">
            ชื่อผู้ใช้
            <input
              id="username"
              type="text"
              autoComplete="username"
              minLength={3}
              maxLength={32}
              placeholder="3-32 ตัวอักษร"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              required
            />
          </label>

          <label className="auth-field" htmlFor="password">
            รหัสผ่าน
            <input
              id="password"
              type="password"
              autoComplete={mode === "signup" ? "new-password" : "current-password"}
              minLength={mode === "signup" ? 6 : undefined}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </label>

          <button
            className="auth-submit"
            type="submit"
            disabled={submitting || !isSupabaseConfigured}
          >
            {submitting
              ? "กำลังดำเนินการ..."
              : mode === "signup"
                ? "สมัครสมาชิก"
                : "เข้าสู่ระบบ"}
          </button>
        </form>

        {errorMessage && (
          <p className="auth-error" role="alert">
            {errorMessage}
          </p>
        )}

        <button
          className="auth-switch"
          type="button"
          onClick={() => changeMode(mode === "login" ? "signup" : "login")}
          disabled={submitting}
        >
          {mode === "login"
            ? "ยังไม่มีบัญชี? สมัครด้วยชื่อผู้ใช้"
            : "มีบัญชีแล้ว? เข้าสู่ระบบ"}
        </button>
      </section>
    </main>
  );
}

export default function LoginPage() {
  return <LoginForm />;
}

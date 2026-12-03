"use client";

import { FormEvent, Suspense, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient, isSupabaseConfigured } from "../client";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const supabase = useMemo(() => {
    if (typeof window === "undefined" || !isSupabaseConfigured) {
      return null;
    }
    return createClient();
  }, []);
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [notice, setNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");
    setNotice("");

    if (!supabase) {
      setErrorMessage("ระบบล็อกอินยังไม่ได้ตั้งค่า Supabase");
      return;
    }

    setSubmitting(true);

    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: new URL(
              "/auth/callback",
              window.location.origin,
            ).toString(),
          },
        });

        if (error) {
          setErrorMessage(error.message);
        } else if (data.session) {
          router.replace("/");
          router.refresh();
        } else {
          setNotice("สมัครสมาชิกแล้ว กรุณาตรวจสอบอีเมลเพื่อยืนยันบัญชี");
        }
        return;
      }

      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        setErrorMessage(error.message);
        return;
      }

      router.replace("/");
      router.refresh();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "เกิดข้อผิดพลาด กรุณาลองอีกครั้ง",
      );
    } finally {
      setSubmitting(false);
    }
  }

  function changeMode(nextMode: "login" | "signup") {
    setMode(nextMode);
    setErrorMessage("");
    setNotice("");
  }

  return (
    <main className="auth-screen">
      <section className="auth-card">
        <p className="auth-brand">SUKHOTHAI TRAVEL GUIDE</p>
        <h1>{mode === "login" ? "เข้าสู่ระบบ" : "สมัครสมาชิก"}</h1>
        <p className="auth-description">
          {mode === "login"
            ? "เข้าสู่ระบบเพื่อเริ่มต้นเดินทางสำรวจสุโขทัย"
            : "สร้างบัญชีเพื่อใช้งานคู่มือท่องเที่ยวสุโขทัย"}
        </p>

        {!isSupabaseConfigured && (
          <p className="auth-error" role="alert">
            ยังไม่ได้ตั้งค่า Supabase บน Vercel ให้เพิ่ม NEXT_PUBLIC_SUPABASE_URL
            และ NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ใน Project Settings
            แล้ว Deploy ใหม่
          </p>
        )}

        <form className="auth-form" onSubmit={handleSubmit}>
          <label className="auth-field" htmlFor="email">
            อีเมล
            <input
              id="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </label>

          <label className="auth-field" htmlFor="password">
            รหัสผ่าน
            <input
              id="password"
              type="password"
              autoComplete={
                mode === "login" ? "current-password" : "new-password"
              }
              minLength={6}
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
              : mode === "login"
                ? "เข้าสู่ระบบ"
                : "สมัครสมาชิก"}
          </button>
        </form>

        {errorMessage && (
          <p className="auth-error" role="alert">
            {errorMessage}
          </p>
        )}
        {searchParams.get("authError") === "confirmation" && (
          <p className="auth-error" role="alert">
            ยืนยันอีเมลไม่สำเร็จ กรุณาสมัครสมาชิกอีกครั้งหรือติดต่อผู้ดูแลระบบ
          </p>
        )}
        {notice && (
          <p className="auth-notice" role="status">
            {notice}
          </p>
        )}

        <button
          className="auth-switch"
          type="button"
          onClick={() => changeMode(mode === "login" ? "signup" : "login")}
        >
          {mode === "login"
            ? "ยังไม่มีบัญชี? สมัครสมาชิก"
            : "มีบัญชีแล้ว? เข้าสู่ระบบ"}
        </button>
      </section>
    </main>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<main className="auth-screen">กำลังโหลด...</main>}>
      <LoginForm />
    </Suspense>
  );
}

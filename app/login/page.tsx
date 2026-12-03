"use client";

import { Suspense, useMemo, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient, isSupabaseConfigured } from "../client";

type LoginMethod = "username" | "phone" | "email";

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

function normalizePhoneNumber(value: string) {
  const phone = value.trim().replace(/[\s()-]/g, "");

  if (/^\+[1-9]\d{7,14}$/.test(phone)) {
    return phone;
  }

  if (/^0\d{8,9}$/.test(phone)) {
    return `+66${phone.slice(1)}`;
  }

  return null;
}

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
  const [loginMethod, setLoginMethod] = useState<LoginMethod>("username");
  const [username, setUsername] = useState("");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [notice, setNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const usesUsernameAuth = mode === "signup" || loginMethod === "username";
  const usesPhoneAuth = mode === "login" && loginMethod === "phone";

  async function sendPhoneOtp() {
    setErrorMessage("");
    setNotice("");

    if (!supabase) {
      setErrorMessage("ระบบล็อกอินยังไม่ได้ตั้งค่า Supabase");
      return;
    }

    const normalizedPhone = normalizePhoneNumber(phone);
    if (!normalizedPhone) {
      setErrorMessage(
        "กรุณากรอกเบอร์โทรให้ถูกต้อง เช่น 0812345678 หรือ +66812345678",
      );
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.auth.signInWithOtp({
        phone: normalizedPhone,
        options: {
          shouldCreateUser: false,
        },
      });

      if (error) {
        setErrorMessage(error.message);
        return;
      }

      setPhone(normalizedPhone);
      setOtp("");
      setOtpSent(true);
      setNotice("หากเบอร์นี้มีบัญชี ระบบจะส่งรหัสยืนยันทาง SMS");
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "ส่งรหัสยืนยันไม่สำเร็จ",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");
    setNotice("");

    if (!supabase) {
      setErrorMessage("ระบบล็อกอินยังไม่ได้ตั้งค่า Supabase");
      return;
    }

    if (usesPhoneAuth && !otpSent) {
      await sendPhoneOtp();
      return;
    }

    setSubmitting(true);

    try {
      if (usesPhoneAuth) {
        const normalizedPhone = normalizePhoneNumber(phone);
        if (!normalizedPhone) {
          setErrorMessage("กรุณากรอกเบอร์โทรให้ถูกต้อง");
          return;
        }

        const { error } = await supabase.auth.verifyOtp({
          phone: normalizedPhone,
          token: otp.trim(),
          type: "sms",
        });

        if (error) {
          setErrorMessage(error.message);
          return;
        }
      } else if (usesUsernameAuth) {
        const normalizedUsername = normalizeUsername(username);
        if (!normalizedUsername) {
          setErrorMessage(
            "ชื่อผู้ใช้ต้องมี 3-32 ตัวอักษร และเริ่มด้วยตัวอักษรหรือตัวเลข",
          );
          return;
        }

        if (mode === "signup") {
          const { data, error } = await supabase.auth.signUp({
            email: usernameAuthEmail(normalizedUsername),
            password,
            options: {
              data: { username: normalizedUsername },
            },
          });

          if (error) {
            setErrorMessage(
              error.message.toLowerCase().includes("email rate limit exceeded")
                ? "Supabase ยังส่งอีเมลยืนยันอยู่ กรุณาปิด Confirm email ที่ Authentication → Providers → Email แล้วรอให้ข้อจำกัดการส่งอีเมลหมดก่อนลองใหม่"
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
            setErrorMessage(error.message);
            return;
          }
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (error) {
          setErrorMessage(error.message);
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
    if (nextMode === "signup") {
      setLoginMethod("username");
    }
    setOtpSent(false);
    setOtp("");
    setErrorMessage("");
    setNotice("");
  }

  function changeLoginMethod(nextMethod: LoginMethod) {
    setLoginMethod(nextMethod);
    setOtpSent(false);
    setOtp("");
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
            : "สร้างบัญชีด้วยชื่อผู้ใช้และรหัสผ่าน ไม่ต้องใช้อีเมล"}
        </p>

        {!isSupabaseConfigured && (
          <p className="auth-error" role="alert">
            ยังไม่ได้ตั้งค่า Supabase ให้เพิ่ม NEXT_PUBLIC_SUPABASE_URL และ
            NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ใน Project Settings แล้ว Deploy
            ใหม่
          </p>
        )}

        {mode === "login" && (
          <div className="auth-method-switch" aria-label="วิธีเข้าสู่ระบบ">
            <button
              type="button"
              aria-pressed={loginMethod === "username"}
              className={loginMethod === "username" ? "active" : ""}
              onClick={() => changeLoginMethod("username")}
            >
              ชื่อผู้ใช้
            </button>
            <button
              type="button"
              aria-pressed={loginMethod === "phone"}
              className={loginMethod === "phone" ? "active" : ""}
              onClick={() => changeLoginMethod("phone")}
            >
              เบอร์โทร
            </button>
            <button
              type="button"
              aria-pressed={loginMethod === "email"}
              className={loginMethod === "email" ? "active" : ""}
              onClick={() => changeLoginMethod("email")}
            >
              อีเมลเดิม
            </button>
          </div>
        )}

        <form className="auth-form" onSubmit={handleSubmit}>
          {usesUsernameAuth ? (
            <>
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
                  autoComplete={
                    mode === "signup" ? "new-password" : "current-password"
                  }
                  minLength={mode === "signup" ? 6 : undefined}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />
              </label>
            </>
          ) : usesPhoneAuth ? (
            <>
              <label className="auth-field" htmlFor="phone">
                เบอร์โทรศัพท์
                <input
                  id="phone"
                  type="tel"
                  autoComplete="tel"
                  placeholder="0812345678 หรือ +66812345678"
                  value={phone}
                  onChange={(event) => {
                    setPhone(event.target.value);
                    setOtpSent(false);
                    setOtp("");
                    setNotice("");
                  }}
                  required
                />
              </label>

              {otpSent && (
                <label className="auth-field" htmlFor="otp">
                  รหัส OTP
                  <input
                    id="otp"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    value={otp}
                    onChange={(event) => setOtp(event.target.value)}
                    required
                  />
                </label>
              )}
            </>
          ) : (
            <>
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
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                />
              </label>
            </>
          )}

          <button
            className="auth-submit"
            type="submit"
            disabled={submitting || !isSupabaseConfigured}
          >
            {submitting
              ? "กำลังดำเนินการ..."
              : usesPhoneAuth
                ? otpSent
                  ? "ยืนยันรหัส OTP"
                  : "ส่งรหัสเข้าสู่ระบบ"
                : mode === "signup"
                  ? "สมัครสมาชิก"
                  : "เข้าสู่ระบบ"}
          </button>
        </form>

        {otpSent && usesPhoneAuth && (
          <button
            className="auth-switch"
            type="button"
            onClick={() => void sendPhoneOtp()}
            disabled={submitting || !isSupabaseConfigured}
          >
            ส่งรหัสอีกครั้ง
          </button>
        )}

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
  return (
    <Suspense fallback={<main className="auth-screen">กำลังโหลด...</main>}>
      <LoginForm />
    </Suspense>
  );
}

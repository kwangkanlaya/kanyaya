"use client";

import { Suspense, useMemo, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient, isSupabaseConfigured } from "../client";

type LoginMethod = "phone" | "email";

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
  const [loginMethod, setLoginMethod] = useState<LoginMethod>("phone");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [notice, setNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const usesPhoneAuth = mode === "signup" || loginMethod === "phone";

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
          shouldCreateUser: mode === "signup",
        },
      });

      if (error) {
        setErrorMessage(error.message);
        return;
      }

      setPhone(normalizedPhone);
      setOtp("");
      setOtpSent(true);
      setNotice(
        mode === "signup"
          ? "ส่งรหัสยืนยันทาง SMS แล้ว กรุณากรอกรหัสเพื่อสร้างบัญชี"
          : "หากเบอร์นี้มีบัญชี ระบบจะส่งรหัสยืนยันทาง SMS",
      );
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
      setLoginMethod("phone");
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
            : "สมัครด้วยเบอร์โทรศัพท์ ไม่ต้องใช้อีเมล"}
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
              aria-pressed={loginMethod === "phone"}
              className={loginMethod === "phone" ? "active" : ""}
              onClick={() => changeLoginMethod("phone")}
            >
              เบอร์โทรศัพท์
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
          {usesPhoneAuth ? (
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
                  : mode === "signup"
                    ? "ส่งรหัสเพื่อสมัครสมาชิก"
                    : "ส่งรหัสเข้าสู่ระบบ"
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
            ? "ยังไม่มีบัญชี? สมัครด้วยเบอร์โทร"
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

import type { Metadata } from "next";
import { LoginFrame } from "./LoginFrame";
import { PasswordForm } from "./PasswordForm";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <LoginFrame>
      <h1 className="text-2xl font-extrabold">Sign in</h1>
      <PasswordForm />
      <p className="rounded-lg bg-brand-soft px-4 py-3 text-sm leading-relaxed text-muted">
        Don&apos;t know the password? Ask the VP of Chapter Operations. It changes at the start of every semester.
      </p>
    </LoginFrame>
  );
}

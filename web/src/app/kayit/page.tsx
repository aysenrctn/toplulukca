import { AuthForm } from "@/components/auth-form";

export const metadata = { title: "Hesap aç" };

export default function SignupPage() {
  return <AuthForm mode="signup" />;
}

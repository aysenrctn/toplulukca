import { AuthForm } from "@/components/auth-form";

export const metadata = { title: "Giriş yap" };

export default function LoginPage() {
  return <AuthForm mode="login" />;
}

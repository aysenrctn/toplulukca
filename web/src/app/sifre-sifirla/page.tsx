import { AuthForm } from "@/components/auth-form";

export const metadata = { title: "Şifreni sıfırla" };

export default function ResetPasswordPage() {
  return <AuthForm mode="reset" />;
}

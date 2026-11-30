import AuthForm from "@/components/auth/AuthForm";
import { requestPasswordReset } from "@/app/actions/auth";

export default function ForgotPasswordPage() {
  return <AuthForm mode="reset" action={requestPasswordReset}/>;
}

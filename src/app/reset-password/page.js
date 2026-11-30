import { Suspense } from "react";
import AuthForm from "@/components/auth/AuthForm";
import { updatePassword } from "@/app/actions/auth";
import { getCurrentUser } from "@/lib/access";
import RouteLoading from "@/components/ui/RouteLoading";

export default function ResetPasswordPage() {
  return <Suspense fallback={<RouteLoading auth/>}><ResetPasswordContent/></Suspense>;
}

async function ResetPasswordContent() {
  await getCurrentUser();
  return <AuthForm mode="set-password" action={updatePassword}/>;
}

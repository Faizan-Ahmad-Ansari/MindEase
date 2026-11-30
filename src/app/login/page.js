import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/auth";
import { homeForUser } from "@/lib/access";
import AuthForm from "@/components/auth/AuthForm";
import { signIn } from "@/app/actions/auth";
import RouteLoading from "@/components/ui/RouteLoading";

export default function LoginPage({ searchParams }) {
  return <Suspense fallback={<RouteLoading auth/>}><LoginContent searchParams={searchParams}/></Suspense>;
}

async function LoginContent({ searchParams }) {
  await connection();
  const session = await auth();
  if (session?.user) redirect(homeForUser(session.user));
  const params = await searchParams;
  const notice = params?.registered === "1"
    ? "Account created. Sign in with your new credentials."
    : params?.deleted === "1"
      ? "Your account and associated data have been deleted."
      : "";
  return <AuthForm mode="login" action={signIn} notice={notice}/>;
}

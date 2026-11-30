import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/auth";
import { homeForUser } from "@/lib/access";
import AuthForm from "@/components/auth/AuthForm";
import { signUp } from "@/app/actions/auth";
import RouteLoading from "@/components/ui/RouteLoading";

export default function RegisterPage({ searchParams }) {
  return <Suspense fallback={<RouteLoading auth/>}><RegisterContent searchParams={searchParams}/></Suspense>;
}

async function RegisterContent({ searchParams }) {
  await connection();
  const session = await auth();
  if (session?.user) redirect(homeForUser(session.user));
  const params = await searchParams;
  const initialRole = params?.role === "therapist" ? "therapist" : "patient";
  return <AuthForm mode="register" action={signUp} initialRole={initialRole}/>;
}

import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { auth } from "@/auth";
import { homeForUser } from "@/lib/access";
import LandingPage from "@/components/landing/LandingPage";
import RouteLoading from "@/components/ui/RouteLoading";

export default function HomePage() {
  return <Suspense fallback={<RouteLoading/>}><HomeContent/></Suspense>;
}

async function HomeContent() {
  await connection();
  const session = await auth();
  if (session?.user) redirect(homeForUser(session.user));
  return <LandingPage/>;
}

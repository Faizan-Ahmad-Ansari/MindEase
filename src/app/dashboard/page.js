import { Suspense } from "react";
import { redirect } from "next/navigation";
import Dashboard from "@/components/dashboard/Dashboard";
import { getCurrentUser, homeForUser } from "@/lib/access";
import { getDashboardData } from "@/lib/data/dashboard";
import RouteLoading from "@/components/ui/RouteLoading";

export default function DashboardPage() {
  return <Suspense fallback={<RouteLoading/>}><DashboardContent/></Suspense>;
}

async function DashboardContent() {
  const user = await getCurrentUser();
  if (user.role !== "patient") redirect(homeForUser(user));
  const data = await getDashboardData(user);
  return <Dashboard data={data} connected today={new Date().toISOString()}/>;
}

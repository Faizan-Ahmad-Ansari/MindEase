import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { ExternalLink, Shield, HeartHandshake } from "lucide-react";
import { auth } from "@/auth";
import WorkspaceShell from "@/components/layout/WorkspaceShell";
import RouteLoading from "@/components/ui/RouteLoading";

export default function HelpPage() {
  return <Suspense fallback={<RouteLoading/>}><HelpContent/></Suspense>;
}

async function HelpContent() {
  await connection();
  const session = await auth();
  const patientNav = session?.user?.role === "patient";
  return <WorkspaceShell title="Help and support" subtitle="Find help with your account and access verified crisis support resources." patientNav={patientNav} therapistNav={session?.user?.role === "therapist"} activePath="/help"><div className="resource-grid"><section className="workspace-card help-card"><span className="help-icon"><HeartHandshake size={20}/></span><h2>Immediate emotional support</h2><p>If you need support now, Find A Helpline lists services by country and topic. Choose resources based on your location.</p><a className="workspace-submit" href="https://findahelpline.com/en" target="_blank" rel="noreferrer">Find support near you <ExternalLink size={14}/></a></section><section className="workspace-card help-card"><span className="help-icon"><Shield size={20}/></span><h2>Account and privacy</h2><p>Your journal entries are private to your account. Session summaries appear only when your therapist has authorized sharing.</p><Link className="text-action" href="/settings">Review profile settings</Link></section></div></WorkspaceShell>;
}

import { Suspense } from "react";
import WorkspaceShell from "@/components/layout/WorkspaceShell";
import ProfileForm from "@/components/forms/ProfileForm";
import DeleteAccountForm from "@/components/forms/DeleteAccountForm";
import { getPatientContext } from "@/lib/data/patient";
import RouteLoading from "@/components/ui/RouteLoading";

export default function SettingsPage() {
  return <Suspense fallback={<RouteLoading/>}><SettingsContent/></Suspense>;
}

async function SettingsContent() {
  const { connected, profile, user } = await getPatientContext();
  return <WorkspaceShell patientNav={profile.role === "patient"} therapistNav={profile.role === "therapist"} activePath="/settings" title="Profile and settings" subtitle="Manage your account and private wellness details."><section className="workspace-card narrow-workspace-card"><ProfileForm profile={profile} email={user.email}/></section><section className="workspace-card account-delete-card"><h2>Delete account</h2><p>Your account and its associated personal data can be permanently removed.</p><DeleteAccountForm/></section></WorkspaceShell>;
}

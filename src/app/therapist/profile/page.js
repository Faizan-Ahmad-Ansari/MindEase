import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ArrowLeft, BadgeCheck, Clock3, Compass, Eye, Languages, MessageCircle } from "lucide-react";
import Link from "next/link";
import WorkspaceShell from "@/components/layout/WorkspaceShell";
import TherapistProfileForm from "@/components/forms/TherapistProfileForm";
import RouteLoading from "@/components/ui/RouteLoading";
import { getCurrentUser, homeForUser } from "@/lib/access";
import connectToDatabase from "@/lib/mongodb";
import TherapistProfile from "@/models/TherapistProfile";

export default function TherapistProfilePage() {
  return <Suspense fallback={<RouteLoading/>}><TherapistProfileContent/></Suspense>;
}

async function TherapistProfileContent() {
  const user = await getCurrentUser();
  if (user.role !== "therapist") redirect(homeForUser(user));
  await connectToDatabase();

  const record = await TherapistProfile.findOne({ userId: user.id }).lean();
  const profile = record ? {
    publicName: String(record.publicName || ""),
    specialization: String(record.specialization || ""),
    biography: String(record.biography || ""),
    areasOfSupport: String(record.areasOfSupport || ""),
    therapeuticApproach: String(record.therapeuticApproach || ""),
    languages: String(record.languages || ""),
    firstSession: String(record.firstSession || ""),
    yearsExperience: Number(record.yearsExperience || 0),
    sessionDurationMinutes: Number(record.sessionDurationMinutes || 50),
    acceptingBookings: record.acceptingBookings !== false,
  } : null;
  const complete = Boolean(profile?.publicName && profile?.specialization);
  const visibilityLabel = !complete ? "Profile incomplete" : profile.acceptingBookings ? "Visible to patients" : "Bookings paused";
  const visibilityClass = !complete ? "is-incomplete" : profile.acceptingBookings ? "is-visible" : "is-paused";
  const publicName = profile?.publicName || user.name || "Your name";

  return <WorkspaceShell therapistNav title="Public therapist profile" subtitle="Manage what patients see before they request a consultation.">
    <div className="therapist-profile-page-grid">
      <section className="workspace-card therapist-profile-form-card">
        <div className="therapist-panel-heading"><div><span className="workspace-kicker">YOUR PRACTICE DETAILS</span><h2>Profile and availability</h2></div><span className={`therapist-profile-state ${visibilityClass}`}><i/>{visibilityLabel}</span></div>
        <p className="therapist-profile-intro">A complete profile helps patients understand your approach and choose the right support. Your account email and phone stay private.</p>
        <TherapistProfileForm profile={profile} userName={user.name}/>
      </section>

      <aside className="therapist-profile-preview-column">
        <section className="workspace-card therapist-public-preview">
          <div className="therapist-preview-top"><span><Eye size={15}/> PATIENT PREVIEW</span><span className="therapist-preview-avatar">{publicName.slice(0, 1).toUpperCase()}</span></div>
          <h2>{publicName}</h2>
          <span className="specialization-tag">{profile?.specialization || "Your specialization"}</span>
          <p>{profile?.biography || "Your biography will appear here after you add an introduction to your practice."}</p>
          <div className="therapist-preview-meta"><span><BadgeCheck size={15}/>{profile?.yearsExperience || 0} years experience</span><span><Clock3 size={15}/>{profile?.sessionDurationMinutes || 50} minute private text sessions</span></div>
          <div className="therapist-preview-details">
            <section><h3><Compass size={15}/> Areas I can help with</h3><p>{profile?.areasOfSupport || "Add the concerns you support, such as anxiety, stress, or grief."}</p></section>
            <section><h3><MessageCircle size={15}/> How I work</h3><p>{profile?.therapeuticApproach || "Add your therapeutic approach so patients know what working with you may feel like."}</p></section>
            <section><h3><Languages size={15}/> Languages</h3><p>{profile?.languages || "Add the languages you can use in a session."}</p></section>
            <section><h3>What to expect in the first session</h3><p>{profile?.firstSession || "Explain how you start and what a patient can expect when they first talk with you."}</p></section>
          </div>
        </section>
        <Link className="therapist-back-dashboard" href="/therapist"><ArrowLeft size={15}/> Back to therapist dashboard</Link>
      </aside>
    </div>
  </WorkspaceShell>;
}

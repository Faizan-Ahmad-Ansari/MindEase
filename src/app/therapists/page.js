import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { auth } from "@/auth";
import connectToDatabase from "@/lib/mongodb";
import TherapistProfile from "@/models/TherapistProfile";
import User from "@/models/User";
import WorkspaceShell from "@/components/layout/WorkspaceShell";
import RouteLoading from "@/components/ui/RouteLoading";

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export default function TherapistsPage({ searchParams }) {
  return <Suspense fallback={<RouteLoading/>}><TherapistsContent searchParams={searchParams}/></Suspense>;
}

async function TherapistsContent({ searchParams }) {
  await connection();
  const [session, params] = await Promise.all([auth(), searchParams]);
  const query = typeof params?.q === "string" ? params.q.trim().slice(0, 80) : "";
  const searchTerm = query.replace(/^@/, "");
  await connectToDatabase();

  const profileFilter = { acceptingBookings: { $ne: false } };
  if (searchTerm) {
    const searchRegex = new RegExp(escapeRegex(searchTerm), "i");
    const usernameMatches = await User.find({ role: "therapist", username: searchRegex }).distinct("_id");
    profileFilter.$or = [
      { publicName: searchRegex },
      { specialization: searchRegex },
      { biography: searchRegex },
      { areasOfSupport: searchRegex },
      { therapeuticApproach: searchRegex },
      { languages: searchRegex },
      ...(usernameMatches.length ? [{ userId: { $in: usernameMatches } }] : []),
    ];
  }

  const therapists = await TherapistProfile.find(profileFilter).sort({ publicName: 1 }).limit(100).lean();
  const therapistUsers = therapists.length
    ? await User.find({ _id: { $in: therapists.map((therapist) => therapist.userId) }, role: "therapist" }).select("_id username").lean()
    : [];
  const usernameByUserId = new Map(therapistUsers.map((user) => [user._id.toString(), user.username]));

  return <WorkspaceShell patientNav={session?.user?.role === "patient"} therapistNav={session?.user?.role === "therapist"} activePath="/therapists" title="Find a therapist" subtitle="Search therapist names, usernames, and areas of practice.">
    <form action="/therapists" method="get" className="therapist-search">
      <label htmlFor="therapist-query">Search by name or username</label>
      <div><input id="therapist-query" name="q" type="search" maxLength="80" defaultValue={query} placeholder="Name, @username, or specialization"/><button className="workspace-submit" type="submit">Search</button></div>
      {query && <Link className="text-action" href="/therapists">Clear search</Link>}
    </form>
    {therapists.length ? <div className="therapist-grid">{therapists.map((therapist) => {
      const username = usernameByUserId.get(therapist.userId.toString());
      return <article className="workspace-card therapist-card" key={therapist._id.toString()}>
        <div className="therapist-avatar-large">{therapist.publicName.slice(0, 1).toUpperCase()}</div>
        <div><h2>{therapist.publicName}</h2>{username && <span className="therapist-username">@{username}</span>}<span className="specialization-tag">{therapist.specialization}</span></div>
        <p>{therapist.biography || "Learn about this therapist’s areas of support and approach."}</p>
        <div className="therapist-patient-facts">
          <div><strong>Areas of support</strong><span>{therapist.areasOfSupport || therapist.specialization}</span></div>
          <div><strong>Approach</strong><span>{therapist.therapeuticApproach || "Ask about their approach when you connect."}</span></div>
          <div><strong>Languages</strong><span>{therapist.languages || "Ask which languages are available."}</span></div>
          <div><strong>First session</strong><span>{therapist.firstSession || "Your first conversation is a chance to share what support you’re looking for."}</span></div>
        </div>
        <small>{therapist.yearsExperience} years of experience · {therapist.sessionDurationMinutes} minute private text consultations</small>
        {session?.user?.role === "patient"
          ? <Link href={`/appointments?therapist=${therapist.userId.toString()}`} className="workspace-submit">Request text consultation</Link>
          : session?.user?.role === "therapist"
            ? <Link href="/therapist" className="workspace-submit">Open therapist workspace</Link>
            : <Link href="/login" className="workspace-submit">Sign in to request a consultation</Link>}
      </article>;
    })}</div> : <div className="workspace-card"><h2>{query ? "No matching therapists" : "No therapist profiles yet"}</h2><p className="empty-copy">{query ? "Try another name, username, or area of practice." : session?.user?.role === "patient" ? "No therapist account is registered in this app yet. Sign out, create a separate account with the Therapist role, then sign back in here to request a session." : session?.user?.role === "therapist" ? "Your therapist profile is not available yet. Open your workspace to complete it." : "Therapists will appear here after creating an account."}</p>{!query && session?.user?.role === "therapist" ? <Link href="/therapist" className="text-action">Open therapist workspace</Link> : !query && !session?.user && <Link href="/register?role=therapist" className="text-action">Create a therapist account</Link>}</div>}
  </WorkspaceShell>;
}

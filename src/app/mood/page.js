import { Suspense } from "react";
import { redirect } from "next/navigation";
import WorkspaceShell from "@/components/layout/WorkspaceShell";
import MoodEntryForm from "@/components/forms/MoodEntryForm";
import { getCurrentUser } from "@/lib/access";
import connectToDatabase from "@/lib/mongodb";
import MoodEntry from "@/models/MoodEntry";
import RouteLoading from "@/components/ui/RouteLoading";

export default function MoodPage() {
  return <Suspense fallback={<RouteLoading/>}><MoodContent/></Suspense>;
}

async function MoodContent() {
  const user = await getCurrentUser();
  if (user.role !== "patient") redirect("/");
  await connectToDatabase();
  const entries = await MoodEntry.find({ patientId: user.id }).sort({ recordedAt: -1 }).limit(30).lean();
  return <WorkspaceShell patientNav activePath="/mood" title="Mood tracking" subtitle="Check in with yourself and notice patterns over time."><div className="workspace-columns"><section className="workspace-card"><h2>Today&apos;s check-in</h2><MoodEntryForm/></section><section className="workspace-card"><h2>Recent mood entries</h2>{entries.length ? <div className="entry-list">{entries.map((entry) => <article className="entry-row" key={entry._id.toString()}><span className="score-pill">{entry.moodScore}/10</span><div><strong>{entry.moodLabel}</strong><p>{entry.notes || "No note added."}</p><small>{new Date(entry.recordedAt).toLocaleString()}</small></div></article>)}</div> : <p className="empty-copy">No mood entries yet. Your check-ins will appear here.</p>}</section></div></WorkspaceShell>;
}

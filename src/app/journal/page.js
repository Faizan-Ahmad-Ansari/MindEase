import { Suspense } from "react";
import { redirect } from "next/navigation";
import WorkspaceShell from "@/components/layout/WorkspaceShell";
import JournalForm from "@/components/forms/JournalForm";
import { deleteJournalEntry } from "@/app/actions/wellness";
import { getCurrentUser } from "@/lib/access";
import connectToDatabase from "@/lib/mongodb";
import JournalEntry from "@/models/JournalEntry";
import RouteLoading from "@/components/ui/RouteLoading";

export default function JournalPage() {
  return <Suspense fallback={<RouteLoading/>}><JournalContent/></Suspense>;
}

async function JournalContent() {
  const user = await getCurrentUser();
  if (user.role !== "patient") redirect("/");
  await connectToDatabase();
  const entries = await JournalEntry.find({ patientId: user.id }).sort({ entryDate: -1 }).limit(50).lean();
  return <WorkspaceShell patientNav activePath="/journal" title="Private journal" subtitle="A quiet space to write and reflect. Your entries are visible only to you."><div className="workspace-columns journal-columns"><section className="workspace-card"><h2>New entry</h2><JournalForm/></section><section className="workspace-card"><h2>Recent entries</h2>{entries.length ? <div className="entry-list">{entries.map((entry) => <article className="journal-entry" key={entry._id.toString()}><div className="journal-entry-head"><div><h3>{entry.title}</h3><small>{new Date(entry.entryDate).toLocaleDateString()}</small></div><form action={deleteJournalEntry}><input type="hidden" name="id" value={entry._id.toString()}/><button className="text-action">Delete</button></form></div><p className="journal-body">{entry.body}</p></article>)}</div> : <p className="empty-copy">Your private writing will appear here.</p>}</section></div></WorkspaceShell>;
}

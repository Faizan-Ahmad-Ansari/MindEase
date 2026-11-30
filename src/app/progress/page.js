import { Suspense } from "react";
import Link from "next/link";
import RouteLoading from "@/components/ui/RouteLoading";
import WorkspaceShell from "@/components/layout/WorkspaceShell";
import connectToDatabase from "@/lib/mongodb";
import { requireRole } from "@/lib/access";
import MoodEntry from "@/models/MoodEntry";
import WellnessGoal from "@/models/WellnessGoal";
import Appointment from "@/models/Appointment";
import ExerciseAssignment from "@/models/ExerciseAssignment";

export default function ProgressPage() {
  return <Suspense fallback={<RouteLoading/>}><ProgressContent/></Suspense>;
}

async function ProgressContent() {
  const user = await requireRole("patient");
  await connectToDatabase();
  const since = new Date();
  since.setDate(since.getDate() - 6);
  since.setHours(0, 0, 0, 0);
  const [moods, goals, sessions, exerciseCount] = await Promise.all([
    MoodEntry.find({ patientId: user.id, recordedAt: { $gte: since } }).sort({ recordedAt: 1 }).lean(),
    WellnessGoal.find({ patientId: user.id }).sort({ createdAt: -1 }).limit(8).lean(),
    Appointment.countDocuments({ patientId: user.id, status: "completed" }),
    ExerciseAssignment.countDocuments({ patientId: user.id }),
  ]);
  const average = moods.length ? Math.round(moods.reduce((sum, mood) => sum + mood.moodScore, 0) / moods.length * 10) : 0;
  const completedGoals = goals.filter((goal) => goal.progress === 100).length;
  const days = Array.from({ length: 7 }, (_, index) => {
    const day = new Date(since);
    day.setDate(since.getDate() + index);
    const entries = moods.filter((mood) => new Date(mood.recordedAt).toDateString() === day.toDateString());
    const score = entries.length ? Math.round(entries.reduce((sum, mood) => sum + mood.moodScore, 0) / entries.length * 10) : 0;
    return { label: day.toLocaleDateString("en", { weekday: "short" }), score, count: entries.length };
  });
  return <WorkspaceShell patientNav activePath="/progress" title="Your progress" subtitle="A clear view of the wellness steps you have taken recently."><div className="workspace-columns"><section className="workspace-card"><h2>Last seven days</h2><p className="empty-copy">Mood scores are averaged for each day. Only your own entries are shown.</p>{moods.length ? <div className="progress-week-chart" role="img" aria-label="Mood score averages over the last seven days">{days.map((day) => <div className="progress-week-column" key={day.label}><span className="progress-week-value">{day.count ? `${day.score}%` : "–"}</span><div className="progress-week-track"><i style={{ height: `${day.score}%` }}/></div><span>{day.label}</span></div>)}</div> : <p className="empty-copy">No mood check-ins this week yet. <Link href="/mood">Log your mood</Link> to start seeing patterns.</p>}</section><section className="workspace-card"><h2>At a glance</h2><div className="progress-summary-grid"><article><strong>{average ? `${average}%` : "—"}</strong><span>Average mood this week</span></article><article><strong>{completedGoals}/{goals.length}</strong><span>Goals completed</span></article><article><strong>{sessions}</strong><span>Completed consultations</span></article><article><strong>{exerciseCount}</strong><span>Active practices</span></article></div></section></div><section className="workspace-card progress-goals"><div className="workspace-title"><h2>Goal progress</h2><Link href="/goals" className="text-action">Manage goals</Link></div>{goals.length ? <div className="goal-list">{goals.map((goal) => <article className="goal-row" key={goal._id.toString()}><div className="goal-row-title"><div><h3>{goal.title}</h3><p>{goal.description || "A goal you set for yourself."}</p></div><strong>{goal.progress}%</strong></div><div className="progress-track"><span style={{ width: `${goal.progress}%` }}/></div></article>)}</div> : <p className="empty-copy">Add a small goal to track progress here. <Link href="/goals">Create a goal</Link></p>}</section></WorkspaceShell>;
}

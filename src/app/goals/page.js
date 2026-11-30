import { Suspense } from "react";
import { redirect } from "next/navigation";
import WorkspaceShell from "@/components/layout/WorkspaceShell";
import GoalForm from "@/components/forms/GoalForm";
import { getCurrentUser } from "@/lib/access";
import connectToDatabase from "@/lib/mongodb";
import WellnessGoal from "@/models/WellnessGoal";
import { updateGoalProgress } from "@/app/actions/wellness";
import RouteLoading from "@/components/ui/RouteLoading";

export default function GoalsPage() {
  return <Suspense fallback={<RouteLoading/>}><GoalsContent/></Suspense>;
}

async function GoalsContent() {
  const user = await getCurrentUser();
  if (user.role !== "patient") redirect("/");
  await connectToDatabase();
  const goals = await WellnessGoal.find({ patientId: user.id }).sort({ createdAt: -1 }).lean();
  return <WorkspaceShell patientNav activePath="/goals" title="Wellness goals" subtitle="Choose small, meaningful steps and track your own progress."><div className="workspace-columns"><section className="workspace-card"><h2>Add a goal</h2><GoalForm/></section><section className="workspace-card"><h2>Your goals</h2>{goals.length ? <div className="goal-list">{goals.map((goal) => <article className="goal-row" key={goal._id.toString()}><div className="goal-row-title"><div><h3>{goal.title}</h3><p>{goal.description || "A goal you set for yourself."}</p></div><strong>{goal.progress}%</strong></div><div className="progress-track"><span style={{ width: `${goal.progress}%` }}/></div><div className="goal-row-bottom"><span>{goal.dueOn ? `Due ${new Date(goal.dueOn).toLocaleDateString()}` : "No target date"}</span><form action={updateGoalProgress} className="goal-update"><label htmlFor={`progress-${goal._id}`}>Progress</label><select id={`progress-${goal._id}`} name="progress" defaultValue={goal.progress}><option value="0">0%</option><option value="25">25%</option><option value="50">50%</option><option value="75">75%</option><option value="100">100%</option></select><input type="hidden" name="id" value={goal._id.toString()}/><button className="text-action">Save</button></form></div></article>)}</div> : <p className="empty-copy">Your goals will appear here after you add one.</p>}</section></div></WorkspaceShell>;
}

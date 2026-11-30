import { Suspense } from "react";
import WorkspaceShell from "@/components/layout/WorkspaceShell";
import RouteLoading from "@/components/ui/RouteLoading";
import { AssignExerciseForm, ExerciseProgressForm } from "@/components/forms/ExerciseForms";
import connectToDatabase from "@/lib/mongodb";
import { requireRole } from "@/lib/access";
import Exercise from "@/models/Exercise";
import ExerciseAssignment from "@/models/ExerciseAssignment";

export default function ExercisesPage() {
  return <Suspense fallback={<RouteLoading/>}><ExercisesContent/></Suspense>;
}

async function ExercisesContent() {
  const user = await requireRole("patient");
  await connectToDatabase();
  const [assignments, catalog] = await Promise.all([
    ExerciseAssignment.find({ patientId: user.id }).populate("exerciseId", "title description category instructions").sort({ createdAt: -1 }).lean(),
    Exercise.find({ published: true }).sort({ title: 1 }).lean(),
  ]);
  const assignedIds = new Set(assignments.map((item) => item.exerciseId?._id?.toString()).filter(Boolean));
  return <WorkspaceShell patientNav activePath="/exercises" title="Wellness exercises" subtitle="Choose a practice and record your own progress over time."><div className="exercise-page-grid"><section className="workspace-card"><h2>My exercises</h2>{assignments.length ? <div className="goal-list">{assignments.map((assignment) => { const exercise = assignment.exerciseId; if (!exercise) return null; const progress = { completion_percent: assignment.completionPercent, minutes_spent: assignment.minutesSpent }; return <article className="goal-row" key={assignment._id.toString()}><div className="goal-row-title"><div><h3>{exercise.title}</h3><p>{exercise.description}</p></div><strong>{progress.completion_percent}%</strong></div><div className="progress-track"><span style={{ width: `${progress.completion_percent}%` }}/></div><p className="exercise-category-label">{exercise.category}</p>{exercise.instructions?.length > 0 && <ol className="exercise-instructions">{exercise.instructions.map((instruction, index) => <li key={`${index}-${instruction}`}>{instruction}</li>)}</ol>}<ExerciseProgressForm assignment={{ id: assignment._id.toString() }} progress={progress}/></article>; })}</div> : <p className="empty-copy">You have not added any practices yet. Choose one from the library to begin.</p>}</section><section className="workspace-card"><h2>Practice library</h2>{catalog.length ? <div className="resource-list">{catalog.map((exercise) => <article className="resource-list-row" key={exercise._id.toString()}><div><span className="specialization-tag">{exercise.category}</span><h3>{exercise.title}</h3><p>{exercise.description}</p>{exercise.instructions?.length > 0 && <details className="resource-content"><summary>See the steps</summary><ol className="exercise-instructions">{exercise.instructions.map((instruction, index) => <li key={`${index}-${instruction}`}>{instruction}</li>)}</ol></details>}</div>{assignedIds.has(exercise._id.toString()) ? <span className="completed-label">Added</span> : <AssignExerciseForm exerciseId={exercise._id.toString()}/>}</article>)}</div> : <p className="empty-copy">No practices have been published yet.</p>}</section></div></WorkspaceShell>;
}

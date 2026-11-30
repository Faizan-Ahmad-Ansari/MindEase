"use client";

import { saveExerciseProgress, assignExercise } from "@/app/actions/wellness";

export function ExerciseProgressForm({ assignment, progress = {} }) {
  return <form action={saveExerciseProgress} className="exercise-update-form"><input type="hidden" name="assignment_id" value={assignment.id}/><label>Completion <select name="completion_percent" defaultValue={progress.completion_percent || 0}>{[0,25,50,75,100].map((value) => <option key={value} value={value}>{value}%</option>)}</select></label><label>Minutes today <input type="number" name="minutes_spent" min="0" max="10000" defaultValue="0"/></label><button className="workspace-submit">Save progress</button></form>;
}

export function AssignExerciseForm({ exerciseId }) {
  return <form action={assignExercise}><input type="hidden" name="exercise_id" value={exerciseId}/><button className="workspace-submit">Add to my exercises</button></form>;
}

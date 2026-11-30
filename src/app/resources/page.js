import { Suspense } from "react";
import WorkspaceShell from "@/components/layout/WorkspaceShell";
import RouteLoading from "@/components/ui/RouteLoading";
import { markResourceComplete } from "@/app/actions/wellness";
import connectToDatabase from "@/lib/mongodb";
import { requireRole } from "@/lib/access";
import Resource from "@/models/Resource";
import ResourceProgress from "@/models/ResourceProgress";

export default function ResourcesPage() {
  return <Suspense fallback={<RouteLoading/>}><ResourcesContent/></Suspense>;
}

async function ResourcesContent() {
  const user = await requireRole("patient");
  await connectToDatabase();
  const [resources, progress] = await Promise.all([
    Resource.find({ published: true }).sort({ category: 1, title: 1 }).lean(),
    ResourceProgress.find({ patientId: user.id, completedAt: { $ne: null } }).select("resourceId").lean(),
  ]);
  const completed = new Set(progress.map((item) => item.resourceId.toString()));
  return <WorkspaceShell patientNav activePath="/resources" title="Learning resources" subtitle="Explore short, self-guided wellness topics at your own pace.">{resources.length ? <div className="resource-grid">{resources.map((resource) => <article className="workspace-card resource-card" key={resource._id.toString()}><span className="specialization-tag">{resource.category}</span><h2>{resource.title}</h2><p>{resource.description}</p>{resource.body && <details className="resource-content"><summary>Read this guide</summary><p>{resource.body}</p></details>}{resource.contentUrl && <a href={resource.contentUrl} target="_blank" rel="noreferrer" className="text-action">Open resource</a>}{completed.has(resource._id.toString()) ? <p className="completed-label">Completed</p> : <form action={markResourceComplete}><input type="hidden" name="resource_id" value={resource._id.toString()}/><button className="workspace-submit">Mark complete</button></form>}</article>)}</div> : <div className="workspace-card"><h2>No resources published yet</h2><p className="empty-copy">Learning topics will appear here when added to the resource library.</p></div>}</WorkspaceShell>;
}

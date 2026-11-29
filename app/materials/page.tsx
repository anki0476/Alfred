import { WorkspaceHeader } from "../../components/WorkspaceHeader";
import { MaterialsLibrary } from "../../components/MaterialsLibrary";

export default function MaterialsPage() {
  return <div className="app-shell"><WorkspaceHeader active="/materials" /><main id="main-content" className="main"><MaterialsLibrary /></main></div>;
}

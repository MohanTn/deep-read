import DocList from "./home/doc_list/page";
import DocumentView from "./reader/document_view/page";
import { useHashRoute } from "./useHashRoute";

export default function App() {
  const route = useHashRoute();
  return route.name === "doc" ? <DocumentView key={route.id} docId={route.id} /> : <DocList />;
}

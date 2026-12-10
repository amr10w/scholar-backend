import ResearchContainer from "@/src/features/research/ResearchContainer";
import { TabType } from "@/src/features/research/Research.type";
import CatalogPage from "@/src/components/catalog/CatalogPage";
import { HUBS } from "@/src/components/hub";

export default async function ResearchPage(
  props: Readonly<{
    searchParams?: Promise<{ [key: string]: string | string[] | undefined }>;
  }>,
) {
  const searchParams = await props.searchParams;
  const tab = searchParams?.tab;
  const activeTab: TabType =
    tab === "papers" || tab === "publications" || tab === "projects"
      ? tab
      : tab === "researchers"
        ? "researchers"
        : searchParams?.paper
          ? "papers"
          : searchParams?.publication
            ? "publications"
            : searchParams?.project
              ? "projects"
              : "researchers";

  return (
    <CatalogPage
      title={HUBS.research.title}
      description={HUBS.research.description}
    >
      <ResearchContainer activeTab={activeTab} />
    </CatalogPage>
  );
}

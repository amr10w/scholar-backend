import ResearchContainer from "@/src/features/research/ResearchContainer";
import { TabType } from "@/src/features/research/Research.type";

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

  return <ResearchContainer activeTab={activeTab} />;
}

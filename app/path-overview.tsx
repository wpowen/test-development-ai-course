"use client";

import { SolutionDirectory } from "./solution-view";
import type { TutorialPage } from "../content/course";

export function PathOverview({ pages, modules }: {
  pages: readonly TutorialPage[];
  modules: readonly { id: string }[];
}) {
  return (
    <main className="reader reader-wide path-view">
      <div className="reader-inner">
        <SolutionDirectory moduleCount={modules.length} topicCount={pages.length} />
      </div>
    </main>
  );
}

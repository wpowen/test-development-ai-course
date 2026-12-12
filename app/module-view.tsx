"use client";

import { moduleOverviews } from "../content/module-overviews";
import type { TutorialPage } from "../content/course";
import type { readerModule } from "../content/site";
import type { GlossaryEntry } from "../content/glossary";
import { GlossaryText } from "./glossary-interaction";
import { CourseVisual } from "./course-visual";
import { VisualWorkbench, getVisualDesignForSrc } from "./visual-workbench";
import { ModuleMasterArchitectureWorkbench } from "./lifecycle-architecture";
import { SolutionBody } from "./solution-view";
import { ModuleRfcBlueprintCard, PlanHeader } from "./rfc-blueprint";
import { MODULE_ARCH_BY_ID } from "../content/module-architectures";
import { getReaderDiagram } from "./reader-diagram";

type Props = {
  module: ReturnType<typeof readerModule>;
  pages: TutorialPage[];
  completed?: readonly string[];
  archive: boolean;
  onOpenPage: (pageId: string) => void;
  onOpenPath: () => void;
  onOpenTerm: (entry: GlossaryEntry) => void;
};

export function ModuleOverviewView({ archive, module, pages, completed = [], onOpenPage, onOpenPath, onOpenTerm }: Props) {
  const overview = moduleOverviews[module.id];
  if (!overview) return null;

  const byId = new Map(pages.map((page) => [page.id, page]));
  const completedSet = new Set(completed);
  const diagram = getReaderDiagram(overview.panorama.src);

  return (
    <main className="reader reader-wide module-view">
      <div className="reader-inner">
        <div className="design-topline">
          <button className="crumb-link" onClick={onOpenPath}>← 方案目录</button>
          <PlanHeader id={module.id} moduleId={module.id} note="" />
        </div>
        <SolutionBody key={module.id} id={module.id} />
        {archive && <>
        <details className="design-extra">
          <summary>实施附录 · 流程图、工具对比与排期</summary>
        <section className="module-panorama">
          <p className="eyebrow">{MODULE_ARCH_BY_ID[module.id] ? `${module.title} · 流程总览和 ${MODULE_ARCH_BY_ID[module.id].stages.length} 张分步图` : "全景：架构与流程"}</p>
          {diagram && <p className="diagram-question"><GlossaryText text={diagram.question} onOpen={onOpenTerm} /></p>}
          {MODULE_ARCH_BY_ID[module.id] ? (
            <ModuleMasterArchitectureWorkbench key={module.id} moduleId={module.id} onOpenPage={onOpenPage} />
          ) : getVisualDesignForSrc(overview.panorama.src) ? (
            <VisualWorkbench key={module.id} src={overview.panorama.src} diagram={diagram} />
          ) : (
            <CourseVisual
              key={module.id}
              visualSrc={overview.panorama.src}
              visualAlt={overview.panorama.alt}
              diagram={diagram}
              fallbackCaption={<GlossaryText text={module.subtitle} onOpen={onOpenTerm} />}
            />
          )}
        </section>

        <ModuleRfcBlueprintCard moduleId={module.id} />

        </details>
        <details className="design-extra">
          <summary>相关资料 · {pages.length} 个专题和离线演示</summary>
        <section className="module-logic">
          <h2>建议先看什么</h2>
          {overview.logic.map((paragraph) => <p key={paragraph}><GlossaryText text={paragraph} onOpen={onOpenTerm} /></p>)}
        </section>

        <section className="module-stages">
          <h2>专题索引</h2>
          <p className="section-note">
            按要核对的业务问题查找材料。每项演示的数据和判定范围单独说明。
          </p>
          <ol>
            {overview.stages.map((stage, index) => (
              <li key={stage.name} className="module-stage">
                <div className="stage-head">
                  <b>{String(index + 1).padStart(2, "0")}</b>
                  <div>
                    <h3><GlossaryText text={stage.name} onOpen={onOpenTerm} /></h3>
                    <p className="stage-question"><GlossaryText text={stage.question} onOpen={onOpenTerm} /></p>
                  </div>
                </div>
                <p className="stage-output"><span>完成后交给下一步的材料</span><GlossaryText text={stage.output} onOpen={onOpenTerm} /></p>
                <div className="stage-pages">
                  {stage.pages.map((pageId) => {
                    const page = byId.get(pageId);
                    if (!page) return null;
                    return (
                      <button key={pageId} className="stage-page" onClick={() => onOpenPage(pageId)}>
                        <span className="page-number">{String(page.display_number).padStart(2, "0")}</span>
                        <span className="page-name">{page.title}<small>{page.id} · {page.artifact}</small></span>
                        {completedSet.has(pageId) && <span className="p03-pill tone-green">已读</span>}
                      </button>
                    );
                  })}
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="module-boundary">
          <h2>适用边界</h2>
          <ul>{overview.boundary.map((item) => <li key={item}><GlossaryText text={item} onOpen={onOpenTerm} /></li>)}</ul>
        </section>
        </details>
        </>}
      </div>
    </main>
  );
}

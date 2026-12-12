"use client";

/**
 * 模块全景视图 —— 站点的「总」层。
 *
 * 读者从侧栏点模块标题进到这里，先看清整个模块由哪几段组成、每段交出什么、
 * 为什么是这个顺序，再决定进哪一页。此前站点只有「分」层：点开就是某一页的
 * 细节，模块本身没有落点。
 *
 * 内容全部来自 content/module-overviews.ts，由
 * scripts/build-module-overviews.py 从 methodology/module-overviews.json 投影。
 * 阶段与页面的对应关系由 scripts/validate-content.ts 强制校验，改一边漏一边会构建失败。
 */

import { moduleOverviews } from "../content/module-overviews";
import type { TutorialPage } from "../content/course";
import type { readerModule } from "../content/site";
import type { GlossaryEntry } from "../content/glossary";
import { GlossaryText } from "./glossary-interaction";
import { CourseVisual } from "./course-visual";
import { VisualWorkbench, getVisualDesignForSrc } from "./visual-workbench";
import { ModuleMasterArchitectureWorkbench } from "./lifecycle-architecture";
import { ModuleRfcBlueprintCard } from "./rfc-blueprint";
import { MODULE_ARCH_BY_ID } from "../content/module-architectures";
import { getReaderDiagram } from "./reader-diagram";

type Props = {
  module: ReturnType<typeof readerModule>;
  pages: TutorialPage[];
  completed?: readonly string[];
  onOpenPage: (pageId: string) => void;
  onOpenPath: () => void;
  onOpenTerm: (entry: GlossaryEntry) => void;
};

export function ModuleOverviewView({ module, pages, completed = [], onOpenPage, onOpenPath, onOpenTerm }: Props) {
  const overview = moduleOverviews[module.id];
  if (!overview) return null;

  const byId = new Map(pages.map((page) => [page.id, page]));
  const completedSet = new Set(completed);
  const doneCount = pages.filter((p) => completedSet.has(p.id)).length;
  const diagram = getReaderDiagram(overview.panorama.src);

  return (
    <main className="reader reader-wide module-view">
      <div className="reader-inner">
        <div className="breadcrumb">
          <button type="button" className="crumb-link" onClick={onOpenPath}>课程路径</button>
          <span>›</span>
          <span>{module.id}</span>
        </div>

        <p className="eyebrow">{module.id} · {pages.length} 节课 · {overview.stages.length} 个学习阶段 · 已完成 {doneCount}/{pages.length}</p>
        <h1><GlossaryText text={module.title} onOpen={onOpenTerm} /></h1>
        <p className="lead"><GlossaryText text={module.subtitle} onOpen={onOpenTerm} /></p>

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

        <section className="module-logic">
          <h2>建议先看什么</h2>
          {overview.logic.map((paragraph) => <p key={paragraph}><GlossaryText text={paragraph} onOpen={onOpenTerm} /></p>)}
        </section>

        <section className="module-stages">
          <h2>按阶段选课</h2>
          <p className="section-note">
            每个阶段列出了要解决的问题和要交的材料。跳着学时，先检查有没有缺少前面步骤的记录。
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
                        <span className="page-name">{page.title}<small>{page.duration} · {page.artifact}</small></span>
                        {completedSet.has(pageId) && <span className="p03-pill tone-green">已完成</span>}
                      </button>
                    );
                  })}
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section className="module-boundary">
          <h2>本模块不涉及的内容</h2>
          <ul>{overview.boundary.map((item) => <li key={item}><GlossaryText text={item} onOpen={onOpenTerm} /></li>)}</ul>
        </section>
      </div>
    </main>
  );
}

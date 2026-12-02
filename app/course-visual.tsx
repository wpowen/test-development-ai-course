"use client";

import { useRef, useState, type ReactNode } from "react";
import type { ReaderDiagram } from "./reader-diagram";

type Props = {
  visualSrc: string;
  visualAlt: string;
  diagram?: ReaderDiagram;
  fallbackCaption: ReactNode;
};

export function CourseVisual({ visualSrc, visualAlt, diagram, fallbackCaption }: Props) {
  const [expanded, setExpanded] = useState(false);
  const scroll = useRef<HTMLAnchorElement>(null);
  const src = diagram?.src ?? visualSrc;
  const alt = diagram?.alt ?? visualAlt;
  const List = diagram?.ordered ? "ol" : "ul";

  function toggleZoom() {
    if (expanded && scroll.current) scroll.current.scrollLeft = 0;
    setExpanded(!expanded);
  }

  return (
    <figure
      className="course-visual"
      data-semantic-diagram={diagram ? "true" : undefined}
      data-expanded={expanded ? "" : undefined}
      aria-label={diagram?.title}
    >
      {diagram && <div className="diagram-controls">
        <button type="button" data-diagram-zoom="" aria-pressed={expanded} onClick={toggleZoom}>
          {expanded ? "适合屏幕" : "放大图"}
        </button>
      </div>}
      <a ref={scroll} href={src} target="_blank" rel="noreferrer" aria-label={`打开高清原图：${alt}`}>
        {/* eslint-disable-next-line @next/next/no-img-element -- local SVG architecture diagrams are already static assets; preserve direct SVG loading and browser-native zoom */}
        <img src={src} alt={alt} loading="lazy" decoding="async" />
      </a>
      <figcaption>
        {diagram ? <>
          <span className="diagram-caption">{diagram.caption}</span>
          <details className="diagram-reading">
            <summary>读图文字版</summary>
            <List>
              {diagram.rows.map((row, index) => <li key={index}>{row}</li>)}
            </List>
          </details>
        </> : <>{fallbackCaption} 手机端可在图内左右滑动，点击图片可打开高清原图。</>}
      </figcaption>
    </figure>
  );
}

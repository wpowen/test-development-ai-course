import { checks } from "../fieldwork/index.ts";
import type { TestMethod } from "./types.ts";
import M00 from "./TD-M00.ts";
import M01 from "./TD-M01.ts";
import M02 from "./TD-M02.ts";
import M03 from "./TD-M03.ts";
import M04 from "./TD-M04.ts";
import M05 from "./TD-M05.ts";
import M06 from "./TD-M06.ts";
import M07 from "./TD-M07.ts";
import M08 from "./TD-M08.ts";
import M09 from "./TD-M09.ts";
import M10 from "./TD-M10.ts";
import M11 from "./TD-M11.ts";
import M12 from "./TD-M12.ts";

export const methods: Record<string, TestMethod> = {
  ...M00, ...M01, ...M02, ...M03, ...M04, ...M05, ...M06, ...M07, ...M08, ...M09, ...M10, ...M11, ...M12,
};

export function readerTopic<T extends { id: string; title: string; summary: string }>(page: T) {
  const method = methods[page.id];
  return { ...page, title: method.title, summary: method.scope, artifact: method.delivery, checkpoint: checks[page.id].title };
}

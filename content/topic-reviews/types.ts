export type TopicReview = {
  title: string;
  situation: string;
  analysis: string;
  action: string;
  check: {
    scope: string;
    good: Record<string, unknown>;
    bad: Record<string, unknown>;
    missing: Record<string, unknown>;
    python: string;
  };
};

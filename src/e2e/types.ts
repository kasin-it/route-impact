/**
 * The parts of e2e's public types (https://github.com/e2e-inc/e2e, `e2e` on npm)
 * this integration uses, declared locally so `route-impact` doesn't depend on
 * `e2e`. They match e2e 0.26.x (`packages/e2e/src/run-types.ts`).
 */

export interface TestFilterCandidate {
  readonly id: string;
  readonly file: string;
  readonly titlePath: readonly string[];
  readonly tags: readonly string[];
  readonly setupFile?: string;
  readonly setupFiles?: readonly string[];
}

export interface TestFilterChanges {
  readonly base: string;
  readonly root: string;
  readonly files: readonly string[];
}

export interface TestFilterContext {
  readonly projectRoot: string;
  readonly changes: TestFilterChanges;
  readonly configFile?: string | undefined;
  readonly signal: AbortSignal;
  log(line: string): void;
  redact(text: string): string;
}

export interface TestFilterResult {
  readonly exclude: Readonly<Record<string, string>>;
  readonly relevance?: Readonly<Record<string, number>>;
  readonly note?: string;
}

export interface TestFilter {
  readonly name: string;
  readonly filter: (
    tests: readonly TestFilterCandidate[],
    context: TestFilterContext,
  ) => TestFilterResult | Promise<TestFilterResult>;
}

/** The slice of e2e's `report-1` document (`report.json`) the indexer reads. */
export interface E2EReport {
  schemaVersion?: string | number;
  run: {
    results?: readonly E2EResult[];
  };
}

export interface E2EResult {
  testId: string;
  file: string;
  titlePath?: readonly string[];
  tags?: readonly string[];
  source?: { file: string; line: number; column?: number };
  status: 'passed' | 'flaky' | 'failed' | 'timed-out' | 'interrupted' | 'skipped' | string;
  kind?: string;
  attempts?: ReadonlyArray<{
    status?: string;
    steps?: readonly E2EStep[];
  }>;
}

export interface E2EStep {
  api?: string;
  label?: string;
  kind?: string;
  screen?: { location?: string };
  events?: ReadonlyArray<{ kind?: string; detail?: string }>;
}

/** One `trace-1` replay-cache file from `.e2e/cache/`. Internal to e2e; read defensively. */
export interface E2ECacheEntry {
  schemaVersion?: string;
  payload?: {
    recordedFor?: { testId?: string };
    startPath?: string;
    endPath?: string;
    actions?: Array<{ name?: string; url?: string }>;
  };
}

/** A pair from `npx e2e list --reporter json`. */
export interface E2EListPair {
  id: string;
  file: string;
  tags?: readonly string[];
  kind?: string;
  source?: { file: string; line: number };
  titlePath?: readonly string[];
}

export interface FinishedRunLike {
  readonly report: E2EReport;
  readonly projectRoot: string;
  readonly outputDir?: string;
}

export interface ReporterLike {
  readonly name: string;
  onRunFinished?(
    run: FinishedRunLike,
    signal: AbortSignal,
  ): Promise<ReadonlyArray<{ label: string; text: string }> | void>;
}

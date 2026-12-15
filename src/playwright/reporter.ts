import fs from 'node:fs';
import path from 'node:path';
import type { FullConfig, Reporter, Suite } from '@playwright/test/reporter';
import type { PlaywrightSuite } from './selection.ts';

const relative = (root: string, file: string) => path.relative(root, file).split(path.sep).join('/');

/** Used for both live discovery (--list) and recording a full run. */
export default class RouteReporter implements Reporter {
  private config?: FullConfig;
  private suite?: Suite;

  onBegin(config: FullConfig, suite: Suite) {
    this.config = config;
    this.suite = suite;
  }

  onError(error: { message?: string }) {
    process.stderr.write((error.message ?? 'Playwright error') + '\n');
  }

  onEnd() {
    const config = this.config;
    if (!config || !this.suite) return;
    const required = new Set(config.projects.flatMap((p) => [...p.dependencies, p.teardown]));
    const report: PlaywrightSuite = {
      configFile: config.configFile && relative(process.cwd(), config.configFile),
      sharded: !!config.shard,
      tests: this.suite.allTests().map((test) => {
        const [, project, , ...titles] = test.titlePath();
        const result = test.results[0];
        const attachment = result?.attachments.find((a) => a.name === 'route-impact:paths')?.body;
        const recorded = attachment && JSON.parse(attachment.toString('utf8'));
        return {
          id: test.id,
          file: relative(process.cwd(), test.location.file),
          listFile: relative(config.rootDir, test.location.file),
          project: project ?? '',
          titles,
          tags: test.tags,
          required: required.has(project ?? ''),
          paths: recorded?.paths ?? [],
          complete: test.results.length === 1 && result?.status === 'passed' && recorded?.complete === true,
        };
      }),
    };
    fs.writeFileSync(process.env.ROUTE_IMPACT_PW_REPORT!, JSON.stringify(report));
  }
}

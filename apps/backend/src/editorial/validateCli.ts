import {
  loadCinemaAssetsPack,
  loadEditorialPack,
  validateEditorialPack,
} from './validator';

function argValue(name: string): string | undefined {
  const idx = process.argv.indexOf(name);
  return idx >= 0 ? process.argv[idx + 1] : undefined;
}

function main(): void {
  const dateArg = argValue('--date');
  const now = dateArg ? new Date(dateArg) : new Date();
  if (Number.isNaN(now.getTime())) {
    console.error(`[editorial:validate] Invalid --date "${dateArg}"`);
    process.exit(1);
  }

  const rawEntries = loadEditorialPack();
  const rawCinema = loadCinemaAssetsPack();
  const report = validateEditorialPack(rawEntries, rawCinema, { now });

  const regions = new Set(
    report.publishableEntries.map(
      (e) => e.location.state ?? (e.location.scope === 'india' ? 'India' : 'Unknown')
    )
  );

  if (process.argv.includes('--json')) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(
      `[editorial:validate] evaluatedAt=${report.evaluatedAt} total=${report.totalEntries} ` +
        `publishable=${report.publishableCount} rejected=${report.rejectedCount} ` +
        `expired=${report.expiredCount} withdrawn=${report.withdrawnCount} ` +
        `cinemaAssets=${report.cinemaAssetCount} regions=${[...regions].join(',')}`
    );
    for (const err of report.cinemaErrors) {
      console.error(`  [cinema:${err.entryId}] ${err.code}: ${err.message}`);
    }
    for (const r of report.results) {
      for (const err of r.errors) {
        console.error(`  [${r.entryId}] ${err.code}: ${err.message}`);
      }
      for (const warn of r.warnings) {
        console.warn(`  [${r.entryId}] ${warn.code}: ${warn.message}`);
      }
    }
  }

  if (report.rejectedCount > 0 || report.cinemaErrors.length > 0) {
    process.exit(1);
  }
}

main();

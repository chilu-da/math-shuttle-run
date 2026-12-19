import {VERSION} from './math.mjs?v=r7';
import {bucket, compare} from './records.mjs';

// Use the stored history only. An older daily high score can outlive that history
// as a badge, but has no corresponding run to open in the ranking.
export function rankRuns(runs, {mode='normal', version=VERSION}={}) {
  const target = bucket({mode, version});
  const rows = runs.filter(r => r?.state === 'gameOver' && r.version &&
    /^\d+$/.test(r.score) && Number.isSafeInteger(r.level) && Number.isSafeInteger(r.correct) &&
    bucket(r) === target);
  rows.sort((a,b) => compare(a,b) || compare(a,b,'date'));
  let rank = 0;
  return rows.map((run,index) => {
    if (index === 0 || compare(run,rows[index-1]) !== 0) rank=index+1;
    return {rank,run};
  });
}

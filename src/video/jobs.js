// The video being made, if any (section 20), kept outside every view.
//
// The season page re-renders itself whenever anything asks, and a job held in
// its closure would be dropped by the first redraw while the encoder carried on
// with nobody to report to. So the job lives here, the page draws whatever this
// says, and a page that is rebuilt mid-video simply draws it again.
//
// **One at a time.** Filming is CPU-bound in the page's own thread; two at once
// would each take twice as long and finish no sooner.

import { recordDay, DEFAULT_RESOLUTION } from './record.js';
import { downloadBlob } from '../storage/transfer.js';

let job = null;
const listeners = new Set();

function changed() {
  for (const listener of listeners) {
    try { listener(job); } catch (error) { console.error('[video] a listener failed', error); }
  }
}

/** Called with the job whenever it moves; returns the unsubscribe. */
export function onVideoChange(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The current or last job, or null. */
export function videoJob() {
  return job;
}

/** The job for one day, if the current or last one is for it. */
export function videoJobFor(seasonId, dayNumber) {
  return job && job.seasonId === seasonId && job.dayNumber === Number(dayNumber) ? job : null;
}

/** Whether a video is being made right now. */
export function filmingNow() {
  return job?.state === 'running';
}

/**
 * Starts filming a day and, when it is done, hands the browser the file.
 *
 * The download is automatic — "without user's interaction" is the point — so
 * it happens outside the click that started it. A browser may ask before a
 * second such download from the same page; the finished job keeps its file so
 * the page can offer it again (`saveVideoAgain`).
 */
export function startVideo(seasonId, dayNumber, { download = downloadBlob, resolution = DEFAULT_RESOLUTION } = {}) {
  if (filmingNow()) return job;
  // The previous file goes: a video is derived and never stored, and holding
  // every one made in this visit would be tens of megabytes kept for nothing.
  const controller = new AbortController();
  job = {
    seasonId, dayNumber: Number(dayNumber), resolution, state: 'running', done: 0,
    startedAt: Date.now(), controller, message: null, name: null, blob: null, stats: null,
  };
  const mine = job;
  changed();
  recordDay({
    seasonId, dayNumber, resolution,
    signal: controller.signal,
    onProgress: ({ done }) => { mine.done = done; changed(); },
  }).then(({ blob, name, stats }) => {
    Object.assign(mine, { state: 'done', done: 1, blob, name, stats, finishedAt: Date.now() });
    download(blob, name);
  }).catch((error) => {
    const cancelled = error?.name === 'AbortError';
    Object.assign(mine, {
      state: cancelled ? 'cancelled' : 'failed',
      message: cancelled ? null : error?.message ?? String(error),
      finishedAt: Date.now(),
    });
  }).finally(changed);
  return job;
}

/** Stops the video being made. The half-made file is thrown away. */
export function cancelVideo() {
  if (filmingNow()) job.controller.abort();
}

/** Offers a finished file again, for a browser that held the first download back. */
export function saveVideoAgain({ download = downloadBlob } = {}) {
  if (job?.state === 'done' && job.blob) download(job.blob, job.name);
}

// Adds up a run from GPS fixes. `run` is plain data, so it survives a page reload.
const Run = (() => {
  const WORST_ACCURACY = 35; // meters. Fixes less certain than this are ignored
  const SHORTEST_STEP = 15;  // meters. Smaller moves are GPS wobble until they add up
  const TOP_SPEED = 7.5;     // meters per second. Faster is a car, a bike or a GPS jump
  const METERS_PER_MILE = 1609.344;

  function metersBetween(a, b) {
    const rad = Math.PI / 180;
    const h = Math.sin((b.lat - a.lat) * rad / 2) ** 2
      + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin((b.lon - a.lon) * rad / 2) ** 2;
    return 2 * 6371000 * Math.asin(Math.sqrt(h));
  }

  // fix = { lat, lon, accuracy, time }. The clock starts at the first good fix (run = null).
  // After a gap (locked phone, other app) the straight line is added, which never overstates the run.
  function step(run, fix) {
    if (!(fix.accuracy <= WORST_ACCURACY)) return run;
    if (!run) return { at: fix.time, miles: 0, last: fix };
    const meters = metersBetween(run.last, fix), seconds = (fix.time - run.last.time) / 1000;
    if (seconds <= 0 || meters < Math.max(SHORTEST_STEP, fix.accuracy)) return run;
    const counted = meters / seconds <= TOP_SPEED ? meters / METERS_PER_MILE : 0;
    return { ...run, miles: run.miles + counted, last: fix };
  }

  // Average minutes per mile since the start
  const pace = (run, time) => (time - run.at) / 60000 / run.miles;
  return { step, pace, WORST_ACCURACY };
})();
if (typeof module !== "undefined") module.exports = Run;

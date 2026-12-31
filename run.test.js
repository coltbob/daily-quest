// Run with: node run.test.js
const assert = require("node:assert");
const { step, pace } = require("./run.js");

const LAT = 43.66, MILE = 1609.344;
const fix = (x, y, seconds, accuracy = 8) =>
  ({ lat: LAT + y / 111195, lon: -116.27 + x / (111195 * Math.cos(LAT * Math.PI / 180)), accuracy, time: 1e12 + seconds * 1000 });
const track = (fixes) => fixes.reduce(step, null);
const range = (n, make) => Array.from({ length: n }, (_, i) => make(i));
const near = (actual, wanted, slack, name) => assert.ok(Math.abs(actual - wanted) <= slack, `${name}: ${actual}`);
const wobble = (i, size) => size * Math.sin(i * 0.7);

const mile = range(577, (i) => fix(i * MILE / 576, 0, i)); // 9:36 per mile, one fix a second
near(track(mile).miles, 1, 0.02, "straight mile");
near(pace(track(mile), mile.at(-1).time), 9.6, 0.25, "pace");
near(track(range(577, (i) => fix(i * MILE / 576, wobble(i, 3), i))).miles, 1, 0.04, "wobbly mile");
const r = 64; // a running track, about 400 m around
near(track(range(577, (i) => fix(r * Math.cos(i * MILE / 576 / r), r * Math.sin(i * MILE / 576 / r), i))).miles, 1, 0.03, "laps");
assert.equal(track(range(600, (i) => fix(wobble(i, 6), wobble(i + 2, 6), i))).miles, 0, "standing still");
assert.equal(track(range(120, (i) => fix(i * 15, 0, i))).miles, 0, "driving");
assert.equal(track([fix(0, 0, 0), fix(500, 0, 1), fix(0, 0, 2)]).miles, 0, "GPS jump");
near(track([fix(0, 0, 0), fix(800, 0, 285)]).miles, 800 / MILE, 0.001, "phone locked for a while");
assert.equal(track([fix(0, 0, 0, 2000), fix(0, 0, 1, 50)]), null, "weak signal does not start the clock");
console.log("All run tests passed");

// Run with: node reps.test.js
const assert = require("node:assert");
const { createCounter } = require("./reps.js");

const rad = (d) => d * Math.PI / 180;
function body(points, visibility = 1) {
  const lm = Array.from({ length: 33 }, () => ({ x: 0, y: 0, visibility: 0 }));
  const ids = { shoulder: 11, elbow: 13, wrist: 15, hip: 23, knee: 25, ankle: 27 };
  for (const k in ids) if (points[k]) lm[ids[k]] = { x: points[k][0], y: points[k][1], visibility };
  return lm;
}
const pushup = (elbow) => {
  const a = rad(90 - elbow);
  return body({ shoulder: [.3, .5], elbow: [.3, .6], wrist: [.3 + .1 * Math.cos(a), .6 - .1 * Math.sin(a)], hip: [.55, .52], knee: [.7, .54], ankle: [.85, .56] });
};
const situp = (tilt) => body({ hip: [.5, .7], shoulder: [.5 - .25 * Math.cos(rad(tilt)), .7 - .25 * Math.sin(rad(tilt))], knee: [.63, .57], ankle: [.72, .7] });
const squat = (knee) => {
  const a = rad(90 - knee);
  const hip = [.5 - .2 * Math.cos(a), .7 - .2 * Math.sin(a) * -1];
  return body({ ankle: [.5, .9], knee: [.5, .7], hip, shoulder: [hip[0] + .05, hip[1] - .25] });
};

// Moves smoothly between the given values and returns the reps counted
function run(name, pose, values, msPerMove = 700, visibility) {
  const update = createCounter(name);
  let reps = 0, t = 0;
  const frames = 20;
  for (let i = 0; i < values.length - 1; i++)
    for (let f = 0; f <= frames; f++) {
      const lm = pose(values[i] + (values[i + 1] - values[i]) * f / frames);
      if (visibility !== undefined) lm.forEach((p) => (p.visibility = visibility));
      if (update(lm, 1000, 1000, (t += msPerMove / frames)).rep) reps++;
    }
  return reps;
}

assert.equal(run("pushups", pushup, [170, 80, 170, 80, 170, 80, 170]), 3, "3 full push-ups");
assert.equal(run("pushups", pushup, [170, 120, 170, 120, 170]), 0, "half push-ups");
assert.equal(run("pushups", pushup, [170, 80, 130, 80, 130, 80, 170]), 1, "no lockout at the top");
assert.equal(run("pushups", pushup, [170, 80, 170], 100), 0, "too fast");
assert.equal(run("pushups", pushup, [170, 80, 170], 700, 0.2), 0, "body hidden");
assert.equal(run("situps", situp, [10, 75, 10, 75, 10]), 2, "2 sit-ups");
assert.equal(run("situps", situp, [10, 40, 10]), 0, "half sit-up");
assert.equal(run("squats", squat, [175, 85, 175, 85, 175]), 2, "2 squats");
assert.equal(run("squats", squat, [175, 125, 175]), 0, "half squat");
// Standing up and bending the arms must not count as push-ups
const standing = (e) => { const lm = pushup(e); lm[23] = { x: .3, y: .8, visibility: 1 }; lm[25] = { x: .3, y: .95, visibility: 1 }; return lm; };
assert.equal(run("pushups", standing, [170, 80, 170]), 0, "standing arm bends");
console.log("All rep tests passed");

// Rep counting from body landmarks. No camera or page code here, so it can be tested on its own.
(function (root) {
  // MediaPipe landmark numbers for each side of the body
  const SIDES = [
    { shoulder: 11, elbow: 13, wrist: 15, hip: 23, knee: 25, ankle: 27 },
    { shoulder: 12, elbow: 14, wrist: 16, hip: 24, knee: 26, ankle: 28 },
  ];

  // Angle at b, in degrees, 0..180
  function angle(a, b, c) {
    const d = Math.abs(Math.atan2(a.y - b.y, a.x - b.x) - Math.atan2(c.y - b.y, c.x - b.x)) * 180 / Math.PI;
    return d > 180 ? 360 - d : d;
  }
  // 0 = lying flat, 90 = upright
  function torsoTilt(p) {
    return Math.atan2(Math.abs(p.shoulder.y - p.hip.y), Math.abs(p.shoulder.x - p.hip.x)) * 180 / Math.PI;
  }

  // rest = starting position, work = the hard half of the rep. A rep is rest -> work -> rest.
  const EXERCISES = {
    pushups: {
      needs: ["shoulder", "elbow", "wrist", "hip", "knee"],
      measure: (p) => angle(p.shoulder, p.elbow, p.wrist),
      isRest: (v) => v > 150, isWork: (v) => v < 100,
      form: (p) => torsoTilt(p) > 40 ? "Get into push-up position"
        : angle(p.shoulder, p.hip, p.knee) < 140 ? "Straighten your body" : null,
      cue: ["Go lower", "Push all the way up"],
    },
    situps: {
      needs: ["shoulder", "hip", "knee"],
      measure: torsoTilt,
      isRest: (v) => v < 25, isWork: (v) => v > 55,
      form: (p) => p.knee.y > p.hip.y + 0.5 * Math.hypot(p.knee.x - p.hip.x, p.knee.y - p.hip.y)
        ? "Lie down with your knees bent" : null,
      cue: ["Sit all the way up", "Lie all the way back"],
    },
    squats: {
      needs: ["shoulder", "hip", "knee", "ankle"],
      measure: (p) => angle(p.hip, p.knee, p.ankle),
      isRest: (v) => v > 158, isWork: (v) => v < 105,
      form: (p) => torsoTilt(p) < 35 || p.ankle.y < p.knee.y ? "Stand up, side-on to the camera" : null,
      cue: ["Go lower", "Stand all the way up"],
    },
  };

  const MIN_REP_MS = 600; // faster than this is jitter or arm-waving
  const MIN_VISIBLE = 0.5;

  function createCounter(name) {
    const ex = EXERCISES[name];
    let phase = "find", smooth = null, startedAt = 0;
    const lost = (message) => { phase = "find"; smooth = null; return { rep: false, message }; };

    // landmarks: 33 points with x and y in 0..1. Returns { rep, message }
    return function update(landmarks, width, height, now) {
      if (!landmarks) return lost("Step into view");
      const seen = (s) => Math.min(...ex.needs.map((n) => landmarks[s[n]].visibility ?? 0));
      const side = seen(SIDES[0]) >= seen(SIDES[1]) ? SIDES[0] : SIDES[1];
      if (seen(side) < MIN_VISIBLE) return lost("Show your whole body, side-on");

      const p = {};
      for (const k in side) p[k] = { x: landmarks[side[k]].x * width, y: landmarks[side[k]].y * height };
      const problem = ex.form(p);
      if (problem) return lost(problem);

      const v = ex.measure(p);
      smooth = smooth === null ? v : smooth * 0.4 + v * 0.6;

      if (phase === "find") {
        if (ex.isRest(smooth)) phase = "rest";
        return { rep: false, message: phase === "rest" ? "Ready. Go!" : "Get into the starting position" };
      }
      if (phase === "rest") {
        if (ex.isRest(smooth)) startedAt = now;
        if (ex.isWork(smooth)) { phase = "work"; return { rep: false, message: ex.cue[1] }; }
        return { rep: false, message: ex.cue[0] };
      }
      if (ex.isRest(smooth)) {
        phase = "rest";
        const rep = now - startedAt >= MIN_REP_MS;
        startedAt = now;
        return { rep, message: rep ? "Good rep" : "Too fast, slow down" };
      }
      return { rep: false, message: ex.cue[1] };
    };
  }

  const api = { createCounter };
  if (typeof module !== "undefined") module.exports = api;
  else root.Reps = api;
})(globalThis);

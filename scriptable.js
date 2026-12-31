// Daily Quest for Scriptable. Name this script exactly: Daily Quest
// It keeps today's progress, draws the widget, checks the run, and answers "locked" or "open".
const PAGE = "https://coltbob.github.io/daily-quest/";
const REPS = 100;
const MILES = 1;
const GOAL_TEXT = `${MILES} ${MILES === 1 ? "mile" : "miles"}`;
const CREDIT = { "2026-12-31": 1.05 }; // a run confirmed another way, for that day only
const LOGGED = ["2026-12-30", "2026-12-31"]; // days completed before the log existed
const SLOWEST_PACE = 15; // minutes per mile. Slower than this is walking
const FASTEST_PACE = 4;  // faster than this is a car or a bike
const LOCK_STARTS_HOUR = 6; // apps stay open from midnight until 6 AM, whatever is done
const NAMES = { pushups: "Push-ups", situps: "Sit-ups", squats: "Squats" };

const files = FileManager.local();
const path = files.joinPath(files.documentsDirectory(), "daily-quest.json");
const now = new Date();
const today = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, "0")).join("-");

function load() {
  try {
    const saved = JSON.parse(files.readString(path));
    if (saved.day === today) return saved;
  } catch (e) {} // no file yet, or unreadable: start the day fresh
  return { day: today, pushups: 0, situps: 0, squats: 0, miles: 0, run: null };
}
const quest = load();
quest.miles = Math.max(quest.miles, CREDIT[today] ?? 0);
const isDone = () => Object.keys(NAMES).every((k) => quest[k] >= REPS) && quest.miles >= MILES;

// Every completed day, kept in its own file because the quest file starts over each day
const logPath = files.joinPath(files.documentsDirectory(), "daily-quest-log.json");
function loadLog() {
  try {
    return [...new Set([...LOGGED, ...JSON.parse(files.readString(logPath))])];
  } catch (e) {} // no log yet
  return [...LOGGED];
}
const log = loadLog();
function logToday() {
  if (!isDone()) return;
  if (!log.includes(today)) log.push(today);
  files.writeString(logPath, JSON.stringify(log));
}
logToday();
function save() {
  files.writeString(path, JSON.stringify(quest));
  logToday();
}

// The quest page with the saved counts attached, so it shows them in any browser tab
const pageLink = () => `${PAGE}?day=${quest.day}&pushups=${quest.pushups}&situps=${quest.situps}&squats=${quest.squats}&miles=${quest.miles.toFixed(2)}`
  + `&log=${log.map((day) => day.slice(2).replace(/-/g, "")).join("")}`; // six digits a day: YYMMDD

// total = miles walked and run so far today, from Apple Health
function trackRun(total) {
  if (!Number.isFinite(total)) return "Could not read your distance from Health.";
  if (quest.miles >= MILES) return "Today's run is already done.";
  if (!quest.run) {
    quest.run = { from: total, at: now.getTime() };
    quest.miles = 0;
    save();
    return `Run started. Go ${GOAL_TEXT}, then run this again.`;
  }
  const miles = Math.max(0, total - quest.run.from);
  const pace = (now.getTime() - quest.run.at) / 60000 / miles;
  if (miles < MILES) {
    quest.miles = miles;
    save();
    return `${miles.toFixed(2)} of ${GOAL_TEXT} so far. If you ran further, wait a minute and try again.`;
  }
  quest.run = null;
  quest.miles = pace > SLOWEST_PACE || pace < FASTEST_PACE ? 0 : miles;
  save();
  if (pace > SLOWEST_PACE) return `Not counted: ${pace.toFixed(1)} minutes per mile is walking pace.`;
  if (pace < FASTEST_PACE) return `Not counted: ${pace.toFixed(1)} minutes per mile is too fast to be a run.`;
  return `Run complete: ${miles.toFixed(2)} miles at ${pace.toFixed(1)} minutes per mile.`;
}

function saveProgress(sent) {
  if (sent.day !== today) return "That progress is from another day.";
  for (const k in NAMES) quest[k] = Math.max(quest[k], Math.min(REPS, parseInt(sent[k], 10) || 0));
  quest.miles = Math.max(quest.miles, parseFloat(sent.miles) || 0); // from the page's GPS run tracker
  if (quest.miles >= MILES) quest.run = null;
  save();
  return isDone() ? "Daily quest complete. Your apps are unlocked." : "Progress saved.";
}

// The Lock Screen gives about 160 x 72 points: a title and two rows of two goals
function drawLockScreen() {
  const w = new ListWidget();
  w.setPadding(0, 0, 0, 0);
  w.url = pageLink();
  const add = (stack, text, font) => {
    const t = stack.addText(text);
    t.textColor = Color.white();
    t.font = font;
    t.lineLimit = 1;
    t.minimumScaleFactor = 0.7;
  };
  add(w, isDone() ? "QUEST COMPLETE" : "DAILY QUEST", Font.boldSystemFont(13));
  const reps = (name, key) => quest[key] >= REPS ? `✓ ${name}` : `${name} ${quest[key]}`;
  const run = quest.miles >= MILES ? "✓ Run" : `Run ${Math.floor(quest.miles * 10) / 10} mi`;
  for (const pair of [[reps("Push", "pushups"), reps("Sit", "situps")], [reps("Squat", "squats"), run]]) {
    w.addSpacer(4);
    const row = w.addStack();
    for (const text of pair) {
      const cell = row.addStack();
      cell.size = new Size(72, 18);
      add(cell, text, Font.mediumSystemFont(14));
      cell.addSpacer();
    }
  }
  return w;
}

const WHITE = "#f2f9ff", GREEN = "#5dfa62", RED = "#ff5a4f", CYAN = "#45c4ec";
const FLOURISH = "M0 0C10 1 17 7 19 19C7 17 1 10 0 0M-4 44C-4 24 7 14 14 18C19 22 14 28 10 25M44 -4C24 -4 14 7 18 14C22 19 28 14 25 10M-4 58C-4 48 3 45 6 49C8 53 3 55 1 52M58 -4C48 -4 45 3 49 6C53 8 55 3 52 1";
const CREST = "M0 40C14 40 22 34 26 26M120 40C106 40 98 34 94 26M26 40C26 18 40 4 60 4C80 4 94 18 94 40M36 40C36 24 46 13 60 13C74 13 84 24 84 40M60 4V13M60 40C54 34 54 26 60 19C66 26 66 34 60 40M60 40C50 38 44 32 45 24C52 26 57 31 60 40M60 40C70 38 76 32 75 24C68 26 63 31 60 40M12 40C10 32 18 28 21 33M108 40C110 32 102 28 99 33";

// Draws SVG path text (only M, V, H and C) at x, y. scaleX and scaleY can be negative to mirror it
function drawPath(canvas, text, x, y, scaleX, scaleY) {
  const path = new Path();
  let px = 0, py = 0;
  const at = (a, b) => new Point(x + a * scaleX, y + b * scaleY);
  for (const [, command, rest] of text.matchAll(/([MVHC])([^MVHC]*)/g)) {
    const n = rest.trim().split(/[ ,]+/).map(Number);
    if (command === "V") py = n[0];
    else if (command === "H") px = n[0];
    else [px, py] = n.slice(-2);
    if (command === "M") path.move(at(px, py));
    else if (command === "C") path.addCurve(at(px, py), at(n[0], n[1]), at(n[2], n[3]));
    else path.addLine(at(px, py));
  }
  canvas.addPath(path);
  canvas.strokePath();
}

function drawImage(width, height, draw) {
  const canvas = new DrawContext();
  canvas.size = new Size(width, height);
  canvas.opaque = false;
  canvas.respectScreenScale = true; // sharp lines on iPhone screens
  canvas.setStrokeColor(new Color(CYAN));
  canvas.setLineWidth(1.3);
  draw(canvas);
  return canvas.getImage();
}

// One corner piece, for the very corner of the widget. The outer line runs beside the widget's round edge.
const WIDGET_RADIUS = 29, INSET = 7; // points, measured from a screenshot
function drawCorner(size, right, low) {
  return drawImage(size, size, (canvas) => {
    const x = right ? size : 0, y = low ? size : 0, sx = right ? -1 : 1, sy = low ? -1 : 1;
    const end = WIDGET_RADIUS, bend = INSET + (WIDGET_RADIUS - INSET) * 0.448; // 0.448 makes a quarter circle
    drawPath(canvas, `M${INSET} ${size}V${end}C${INSET} ${bend} ${bend} ${INSET} ${end} ${INSET}H${size}`, x, y, sx, sy);
    const start = INSET + 9, scale = (size - start) / 60;
    drawPath(canvas, FLOURISH, x + start * sx, y + start * sy, scale * sx, scale * sy);
  });
}

function drawWidget(family) {
  if (family.startsWith("accessory")) return drawLockScreen();
  const w = new ListWidget();
  const small = family === "small", large = family === "large", done = isDone();
  w.url = pageLink();
  w.setPadding(0, 0, 0, 0);
  const background = new LinearGradient();
  background.colors = [new Color("#0a1420"), new Color("#21496f")];
  background.locations = [0, 1];
  background.startPoint = new Point(0, 0);
  background.endPoint = new Point(0, 1);
  w.backgroundGradient = background;
  const add = (stack, text, color, size) => {
    const t = stack.addText(text);
    t.textColor = new Color(color);
    t.font = new Font("DINAlternate-Bold", size);
    t.lineLimit = 1;
    t.minimumScaleFactor = 0.7;
  };
  const centered = (fill) => {
    const row = w.addStack();
    row.centerAlignContent();
    row.addSpacer();
    fill(row);
    row.addSpacer();
    return row;
  };
  // A row along the top or bottom edge: corner piece, something in the middle, corner piece
  const cornerSize = large ? 46 : small ? 28 : 34;
  const addEdge = (low, fill) => {
    const edge = w.addStack();
    edge.size = new Size(0, cornerSize);
    const addCorner = (right) => {
      edge.addImage(drawCorner(cornerSize, right, low)).imageSize = new Size(cornerSize, cornerSize);
    };
    addCorner(false);
    edge.addSpacer();
    if (fill) {
      const middle = edge.addStack();
      middle.size = new Size(0, cornerSize);
      middle.centerAlignContent();
      fill(middle);
      edge.addSpacer();
    }
    addCorner(true);
  };
  const addIcon = (stack, name, color, size) => {
    const icon = stack.addImage(SFSymbol.named(name).image);
    icon.imageSize = new Size(size, size);
    icon.tintColor = new Color(color);
  };
  const addTimeLeft = (stack, size) => {
    addIcon(stack, "stopwatch", WHITE, size + 4);
    stack.addSpacer(6);
    const timer = stack.addDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
    timer.applyTimerStyle();
    timer.textColor = new Color(WHITE);
    timer.font = new Font("DINAlternate-Bold", size);
    timer.lineLimit = 1;
  };
  // Small widgets can only open one link, so they have no button
  const addRunButton = (stack, size) => {
    const button = stack.addStack();
    button.setPadding(6, 12, 6, 12);
    button.backgroundColor = new Color(CYAN, 0.2);
    button.borderColor = new Color(CYAN);
    button.borderWidth = 1;
    button.url = pageLink() + "&run=1";
    add(button, "START RUN", WHITE, size);
  };
  const addGoals = (stack, size, gap) => {
    const miles = Math.min(MILES, Math.floor(quest.miles * 10) / 10);
    const goals = Object.keys(NAMES).map((k) => [NAMES[k], `${quest[k]}/${REPS}`, quest[k] >= REPS]);
    goals.push(["Run", `${miles}/${MILES} MI`, quest.miles >= MILES]);
    goals.forEach(([name, count, met], i) => {
      if (i) stack.addSpacer(gap);
      const row = stack.addStack();
      add(row, "-" + name.toUpperCase(), met ? GREEN : WHITE, size);
      row.addSpacer();
      add(row, `${met ? "✓ " : ""}[${count}]`, met ? GREEN : WHITE, size);
    });
  };

  const fillTitle = (row) => {
    if (done && !small) {
      addIcon(row, "checkmark.circle", GREEN, large ? 22 : 17);
      row.addSpacer(8);
    }
    add(row, !done ? "QUEST INFO" : small ? "COMPLETE" : "QUEST COMPLETE", done ? GREEN : WHITE, large ? 21 : small ? 14 : 17);
  };
  if (large) {
    addEdge(false, (middle) => {
      middle.addImage(drawImage(86, 32, (canvas) => drawPath(canvas, CREST, 1, 2, 0.7, 0.7))).imageSize = new Size(86, 32);
    });
    const title = centered(fillTitle);
    title.setPadding(5, 0, 5, 0);
    const glow = new LinearGradient();
    glow.colors = [new Color(CYAN, 0), new Color(CYAN, 0.35), new Color(CYAN, 0)];
    glow.locations = [0, 0.5, 1];
    glow.startPoint = new Point(0, 0);
    glow.endPoint = new Point(1, 0);
    title.backgroundGradient = glow;
    w.addSpacer(8);
    centered((row) => add(row, "DAILY QUEST - TRAIN TO BECOME", WHITE, 13));
    centered((row) => add(row, "A FORMIDABLE COMBATANT", WHITE, 13));
    w.addSpacer();
    centered((row) => add(row, "GOALS", GREEN, 17));
    w.addSpacer(6);
  } else {
    addEdge(false, fillTitle);
    w.addSpacer();
  }

  const body = w.addStack();
  body.centerAlignContent();
  body.addSpacer();
  const goals = body.addStack();
  goals.layoutVertically();
  goals.size = new Size(large ? 256 : small ? 132 : done ? 270 : 180, 0); // a height of 0 fits the rows
  addGoals(goals, large ? 18 : small ? 12 : 15, large ? 6 : 5);
  if (!large && !small && !done) {
    body.addSpacer(20);
    const side = body.addStack();
    side.layoutVertically();
    side.size = new Size(100, 0);
    const time = side.addStack();
    time.centerAlignContent();
    addTimeLeft(time, 14);
    if (quest.miles < MILES) {
      side.addSpacer(12);
      addRunButton(side, 13);
    }
  }
  body.addSpacer();

  if (large) {
    w.addSpacer();
    if (done) centered((row) => add(row, "YOUR APPS ARE UNLOCKED", GREEN, 13));
    else {
      centered((row) => {
        add(row, "CAUTION!", RED, 13);
        add(row, " - IF THE DAILY QUEST REMAINS", WHITE, 13);
      });
      centered((row) => add(row, "INCOMPLETE, PENALTIES WILL BE GIVEN.", WHITE, 13));
    }
  }
  w.addSpacer();
  addEdge(true, large && !done ? (foot) => {
    addTimeLeft(foot, 17);
    if (quest.miles < MILES) {
      foot.addSpacer(24);
      addRunButton(foot, 14);
    }
  } : null);
  w.refreshAfterDate = new Date(Math.min(now.getTime() + 15 * 60000, new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime()));
  return w;
}

const input = String(args.shortcutParameter ?? "").trim();
if (config.runsInWidget) {
  Script.setWidget(drawWidget(config.widgetFamily));
} else if (input === "gate") {
  Script.setShortcutOutput(isDone() || now.getHours() < LOCK_STARTS_HOUR ? "open" : "locked");
} else if (input.startsWith("run")) {
  // Health gives nothing at all when you have not moved yet today
  const distance = input.slice(3).replace(/,/g, "").trim();
  Script.setShortcutOutput(trackRun(distance === "" ? 0 : parseFloat(distance)));
} else if (args.queryParameters.open) {
  Safari.open(pageLink()); // the app lock comes through here
} else if (args.queryParameters.day) {
  const alert = new Alert();
  alert.title = "Daily Quest";
  alert.message = saveProgress(args.queryParameters);
  alert.addAction("OK");
  await alert.present();
} else {
  await drawWidget("large").presentLarge();
}
Script.complete();

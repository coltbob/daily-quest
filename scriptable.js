// Daily Quest for Scriptable. Name this script exactly: Daily Quest
// It keeps today's progress, draws the widget, checks the run, and answers "locked" or "open".
const PAGE = "https://coltbob.github.io/daily-quest/";
const REPS = 100;
const MILES = 1;
const GOAL_TEXT = `${MILES} ${MILES === 1 ? "mile" : "miles"}`;
const CREDIT = { "2026-12-31": 1.05 }; // a run confirmed another way, for that day only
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
const save = () => files.writeString(path, JSON.stringify(quest));
const isDone = () => Object.keys(NAMES).every((k) => quest[k] >= REPS) && quest.miles >= MILES;

// The quest page with the saved counts attached, so it shows them in any browser tab
const pageLink = () => `${PAGE}?day=${quest.day}&pushups=${quest.pushups}&situps=${quest.situps}&squats=${quest.squats}&miles=${quest.miles.toFixed(2)}`;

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

function drawWidget(family) {
  if (family.startsWith("accessory")) return drawLockScreen();
  const w = new ListWidget();
  const small = family === "small", large = family === "large";
  const size = large ? 19 : small ? 13 : 15;
  w.backgroundColor = new Color("#10253f");
  w.url = pageLink();
  const add = (stack, text, color, font) => {
    const t = stack.addText(text);
    t.textColor = new Color(color);
    t.font = font;
    t.lineLimit = 1;
    t.minimumScaleFactor = 0.7;
    return t;
  };
  const top = w.addStack();
  top.centerAlignContent();
  add(top, isDone() ? "QUEST COMPLETE" : "DAILY QUEST", isDone() ? "#6df58a" : "#7fe0ff", Font.boldSystemFont(large ? 24 : small ? 13 : 17));
  // Small widgets can only open one link, so they have no button
  if (!small && quest.miles < MILES) {
    top.addSpacer();
    const button = top.addStack();
    button.setPadding(5, 12, 5, 12);
    button.cornerRadius = 12;
    button.backgroundColor = new Color("#2fa9d6");
    button.url = pageLink() + "&run=1";
    add(button, "Start run", "#04121f", Font.boldSystemFont(large ? 16 : 13));
  }
  w.addSpacer(large ? 20 : small ? 8 : 5);
  const rows = Object.keys(NAMES).map((k) => [NAMES[k], `${quest[k]}/${REPS}`, quest[k] >= REPS]);
  rows.push(["Run", `${Math.min(MILES, Math.floor(quest.miles * 10) / 10)}/${MILES} mi`, quest.miles >= MILES]);
  for (const [name, count, done] of rows) {
    const row = w.addStack();
    const color = done ? "#6df58a" : "#eaf6ff";
    add(row, name, color, Font.systemFont(size));
    row.addSpacer();
    add(row, done ? "✓" : count, color, Font.mediumSystemFont(size));
    w.addSpacer(large ? 16 : 4);
  }
  if (!small && !isDone()) {
    const row = w.addStack();
    add(row, "Time left ", "#a9c6dc", Font.systemFont(large ? 16 : 13));
    const timer = row.addDate(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1));
    timer.applyTimerStyle();
    timer.textColor = new Color("#a9c6dc");
    timer.font = Font.systemFont(large ? 16 : 13);
  }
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

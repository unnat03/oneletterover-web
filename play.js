// The page: draws the ladder, takes taps and keys, and keeps today's progress in the browser.
"use strict";

const SAVED = "one-letter-over-today";
const byId = (id) => document.getElementById(id);
const app = byId("app"), stage = byId("stage"), bands = byId("bands"), cap = byId("cap");
const isMouse = matchMedia("(hover: hover) and (pointer: fine)");
const isWide = matchMedia("(min-width: 700px)");
/** Room for the big numbers beside the ladder. */
const isRoomy = matchMedia("(min-width: 700px) and (min-height: 481px)");
const isCalm = matchMedia("(prefers-reduced-motion: reduce)");

let day, today, words, picked = -1, message = "";
let overflow = 0, pull = 0;

const isSolved = () => words.at(-1) === today.target;
const steps = () => words.length - 1;
const plural = (count) => (count === 1 ? "step" : "steps");
const heat = (word) => HEATS[matches(word, today.target)];

// MARK: Today

function open(number) {
  day = number;
  today = ladder(day);
  words = [today.start];
  picked = -1;
  message = "";
  try {
    const saved = JSON.parse(localStorage.getItem(SAVED));
    if (saved?.day === day && isLegal(saved.words, today)) words = saved.words;
  } catch { /* no storage, or something else in it: start from the first word */ }
  bands.replaceChildren();
  byId("target").innerHTML = `<span class="heard">${today.target.toLowerCase()}</span>` +
    [...today.target].map((letter) => `<span aria-hidden="true">${letter}</span>`).join("");
  document.querySelector(".date").textContent = dateText();
  draw(false);
}

function dateText() {
  return startOfDay(day).toLocaleDateString("en-US", { month: "long", day: "numeric" });
}

function save() {
  try { localStorage.setItem(SAVED, JSON.stringify({ day, words })); } catch { /* it only lasts until the page closes */ }
}

/** Runs every second and whenever the page comes back. An untouched ladder gives way to the new day's; a begun one stays. */
function checkDay() {
  const isOver = dayNumber() !== day;
  if (isOver && steps() === 0) {
    open(dayNumber());
    if (!isCalm.matches) app.animate([{ opacity: 0 }, { opacity: 1 }], 400);
    return;
  }
  if (!isSolved()) return;
  byId("next").hidden = !isOver;
  byId("countdown").hidden = isOver;
  if (isOver) return;
  const left = Math.max(0, Math.ceil((startOfDay(day + 1) - Date.now()) / 1000));
  const two = (number) => String(number).padStart(2, "0");
  const hours = Math.floor(left / 3600), minutes = Math.floor(left / 60) % 60;
  byId("countdown").textContent = `Next ladder in ${hours ? `${hours}:${two(minutes)}` : minutes}:${two(left % 60)}`;
}

// MARK: Drawing

function makeBand(word, index) {
  const [color, ink] = heat(word);
  const band = document.createElement("li");
  band.className = "band";
  band.word = word;
  band.style.cssText = `--color:${color};--ink:${ink};background:${color};color:${ink};z-index:${1000 - index}`;
  // The buttons stay plain and still, with the moving letters beside them: Safari's VoiceOver loses buttons whose contents scale.
  const glyph = (letter) => `<span class="glyph"><span class="regular">${letter}</span><span>${letter}</span></span>`;
  band.innerHTML = `<span class="name"></span><div class="row"><div role="group">${[...word].map((letter, position) =>
    `<div class="cell"><button class="letter" aria-pressed="false" aria-label="${letter.toLowerCase()}, letter ${position + 1} of 4${
      letter === today.target[position] ? ", matches the target" : ""}"></button><div class="face" aria-hidden="true">${glyph(letter)}<span class="pick">${glyph(letter)}</span></div></div>`
  ).join("")}</div></div><p class="message"></p>`;
  band.querySelectorAll(".letter").forEach((button, position) => button.addEventListener("click", (event) => {
    if (event.detail) button.blur();   // a pointer needs no outline; only someone going through with Tab does
    pick(position);
  }));
  return band;
}

/** Puts every band in its place. With `moves`, what was already there glides to it and a new word waits underneath. */
function draw(moves) {
  const solved = isSolved();
  app.classList.toggle("still", !moves);
  app.style.setProperty("--time", solved ? "0.85s" : "0.65s");
  app.style.setProperty("--top-ink", heat(today.start)[1]);
  const edge = isWide.matches ? HEATS[4][0] : heat(today.start)[0];
  document.querySelector("meta[name=theme-color]").content = edge;
  document.documentElement.style.setProperty("--first", firstColor(today));
  byId("playing").inert = solved;
  byId("solved").inert = !solved;
  drawText(moves);

  // Undo: the last word stays until the one before has come down over it.
  const live = [...bands.children].filter((band) => !band.isLeaving);
  for (const band of live.slice(words.length)) {
    band.isLeaving = true;
    band.classList.remove("current");
    band.inert = true;
    band.setAttribute("aria-hidden", "true");
    band.style.zIndex = 0;
    if (moves && !isCalm.matches) setTimeout(() => band.remove(), 700); else band.remove();
  }
  words.slice(live.length).forEach((word, index) => {
    const band = makeBand(word, live.length + index);
    band.classList.add("new");   // it lies in its final place from the start
    band.classList.toggle("arriving", solved && moves);
    bands.append(band);
  });
  if (solved && (moves || !picture)) prepareCard();
  place();
  app.offsetWidth;
  bands.querySelectorAll(".new").forEach((band) => band.classList.remove("new"));
  if (!moves) app.classList.remove("still");   // later changes move again
}

/** Sizes as in LadderBands.swift. */
function place() {
  const solved = isSolved(), wide = isWide.matches, count = words.length;
  const height = app.clientHeight, page = byId(solved ? "solved" : "playing");
  const top = wide ? 0 : page.querySelector(".top").offsetHeight;
  const bottom = wide ? height : height - page.querySelector(".bottom").offsetHeight;
  const room = bottom - top;
  const width = wide ? Math.min(stage.clientWidth - Math.max(40, 2 * parseFloat(getComputedStyle(stage).paddingLeft)), 620) : Math.min(app.clientWidth - 24, 480);
  const largest = wide ? Math.max(246, height * 0.32) : 206, largestTile = wide ? Math.max(150, height * 0.2) : 124;
  let current, past;
  if (solved) {
    current = past = Math.max(44, room / count);
  } else {
    current = count === 1 ? room : Math.min(largest, room * 0.62);
    // Browser bars make phones shorter than in the app: the large word gives way before the first ones slide off.
    if (count > 1) current = Math.min(current, Math.max(Math.min(current, 140), room - 38 * (count - 1)));
    past = Math.max(38, (room - current) / Math.max(1, count - 1));
  }
  overflow = Math.max(0, past * (count - 1) + current - room);
  pull = 0;
  bands.style.transform = "";
  const tile = Math.min(largestTile, current - 64);
  const size = width / 4 * 0.86;   // the largest a letter gets; the rest are scaled down from it
  const tall = height * 2;
  app.style.setProperty("--tall", `${tall}px`);
  app.style.setProperty("--row", `${width}px`);
  app.style.setProperty("--size", `${size}px`);
  // Solving leaves it alone, so the picked letter fades where it was. A page opened on a solved ladder has none yet.
  if (!solved || !app.style.getPropertyValue("--tile")) app.style.setProperty("--tile", `${Math.max(40, tile)}px`);
  stage.style.height = `${solved ? height : bottom}px`;
  cap.style.background = heat(today.start)[0];
  cap.style.transform = `translateY(${top - tall}px)`;

  const live = [...bands.children].filter((band) => !band.isLeaving);
  live.forEach((band, index) => {
    const isCurrent = index === count - 1 && !solved;
    const own = index === count - 1 ? current : past;
    const edge = top + past * index + own - overflow;
    const letter = Math.min(size, (isCurrent ? tile : own) * 0.7) * (isCurrent ? 0.95 : 1);
    const changed = changedIndex(words, index);
    band.classList.toggle("current", isCurrent);
    band.style.transform = `translateY(${edge - tall}px)`;
    const row = band.querySelector(".row");
    row.style.transform = `translateY(${-own / 2 - (isCurrent ? 15 : 0)}px)`;
    row.inert = !isCurrent;
    row.firstChild.setAttribute("aria-label", `Current word: ${band.word.toLowerCase()}`);
    band.firstChild.textContent = isCurrent ? "" : `${band.word.toLowerCase()}, ${matches(band.word, today.target)} of 4 letters match`;
    if (isCurrent) band.querySelector(".message").style.transform = `translateY(${-own / 2 + tile / 2 + 7}px)`;
    band.querySelectorAll(".letter").forEach((button, position) => {
      button.setAttribute("aria-pressed", isCurrent && picked === position);
      button.parentElement.querySelectorAll(".glyph").forEach((glyph) => {
        glyph.style.transform = `scale(${letter / size})`;
        glyph.classList.toggle("bold", isCurrent || changed < 0 || changed === position);
      });
    });
  });
  drawMessage();
}

function drawText(moves) {
  const count = steps(), isBest = count <= today.best;
  for (const place of [document.querySelector("#playing .count"), ...document.querySelectorAll(".counts")]) {
    const number = place.querySelector(".steps");
    if (number && number.textContent !== String(count) && moves && !isCalm.matches && count > 0) {
      const from = count > Number(number.textContent) ? 45 : -45;
      number.animate([{ transform: `translateY(${from}%)`, opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 300, easing: "ease-out" });
    }
    if (place.matches(".counts")) {
      if (!number) place.innerHTML = '<div class="count"><b class="steps"></b><span></span></div><div class="count"><b class="fewest"></b><span>fewest possible</span></div>';
      place.querySelector("span").textContent = plural(count) + (isSolved() ? "" : " so far");
      place.querySelector(".fewest").textContent = today.best;
    } else {
      place.classList.toggle("none", count === 0);
      place.querySelector(".best").textContent = `Best ${today.best}`;
      place.setAttribute("aria-label", `Steps: ${count}, best ${today.best}`);
    }
    place.querySelector(".steps").textContent = count;
  }
  byId("undo").disabled = count === 0;
  byId("headline").textContent = isBest ? "Warm at last" : "You got there";
  if (isRoomy.matches && isBest) byId("headline").textContent = "Warm\nat last";
  byId("summary").textContent = !isRoomy.matches ? summary() : isBest ? "It can’t be done in fewer." : "";   // big numbers say the rest
  checkDaySoon();
}

function summary() {
  return `${steps()} ${plural(steps())}. ` + (steps() <= today.best ? "It can’t be done in fewer." : `The fewest is ${today.best}.`);
}

function checkDaySoon() { if (isSolved() && dayNumber() === day) checkDay(); }

function drawMessage() {
  const usual = isMouse.matches ? "Click a letter, then type its replacement" : "Tap a letter, then its replacement";
  const place = bands.querySelector(".current .message");
  if (place) place.textContent = message || usual;
}

function say(text) {
  const live = byId("live");
  live.textContent = live.textContent === text ? `${text}\u00a0` : text;   // the same words twice are still news
}

// MARK: Playing

function pick(position) {
  if (isSolved()) return;
  picked = position;
  message = "";
  bands.querySelectorAll(".current .letter").forEach((button, index) => button.setAttribute("aria-pressed", index === picked));
  drawMessage();
}

function press(letter) {
  if (isSolved()) return;
  if (picked < 0) {
    message = isMouse.matches ? "First click the letter to replace" : "First tap the letter to replace";
    say(message);
    return drawMessage();
  }
  const move = change(words, picked, letter);
  if (move.result === "same") return;
  if (move.result !== "stepped") {
    message = move.result === "used" ? `${move.word} is already on your ladder` : `${move.word} isn’t in the word list`;
    say(message);
    drawMessage();
    if (!isCalm.matches) {
      const shake = Array.from({ length: 25 }, (_, frame) => ({ transform: `translateX(${8 * Math.sin(frame / 24 * Math.PI * 6)}px)` }));
      bands.querySelector(".current .row > div").animate(shake, 350);
    }
    return;
  }
  const focused = focusedLetter();
  words = [...words, move.word];
  settle();
  if (isSolved()) {
    say(`Solved. ${summary()}`);
    byId("headline").focus({ preventScroll: true });
  } else {
    say(`${move.word.toLowerCase()}. ${matches(move.word, today.target)} of 4 letters match`);
    focusLetter(focused);
  }
}

function undo() {
  if (steps() === 0 || isSolved()) return;
  const focused = focusedLetter();
  words = words.slice(0, -1);
  settle();
  say(`Undone. ${words.at(-1).toLowerCase()}`);
  focusLetter(focused);
}

function settle() {
  picked = -1;
  message = "";
  save();
  draw(true);
}

/** Someone going through the letters with Tab stays on the same one in the next word. */
function focusedLetter() {
  return [...bands.querySelectorAll(".current .letter")].findIndex((button) => button.matches(":focus-visible"));
}

function focusLetter(position) {
  if (position >= 0) bands.querySelectorAll(".current .letter")[position].focus({ preventScroll: true });
}

const keys = {};
for (const row of ["QWERTYUIOP", "ASDFGHJKL", "ZXCVBNM"]) {
  const line = document.createElement("div");
  for (const letter of row) {
    const key = keys[letter] = document.createElement("button");
    key.className = "key";
    key.textContent = letter;
    key.setAttribute("aria-label", letter.toLowerCase());
    key.addEventListener("click", () => press(letter));
    line.append(key);
  }
  byId("keyboard").append(line);
}

document.addEventListener("keydown", (event) => {
  if (isSolved() || event.altKey) return;
  const key = event.key;
  if (event.metaKey || event.ctrlKey) {
    if (key.toLowerCase() !== "z" || event.shiftKey) return;
    undo();
  } else if (/^[a-z]$/i.test(key)) {
    if (event.repeat) return;
    const button = keys[key.toUpperCase()];
    button.classList.add("typed");
    setTimeout(() => button.classList.remove("typed"), 120);
    press(key.toUpperCase());
  } else if (key === "Backspace") {
    undo();
  } else if (key === "Escape") {
    pick(-1);
  } else if (/^[1-4]$/.test(key)) {
    pick(Number(key) - 1);
  } else if (key === "ArrowLeft" || key === "ArrowRight") {
    const from = picked >= 0 ? picked : focusedLetter(), by = key === "ArrowRight" ? 1 : -1;
    const isFocused = focusedLetter() >= 0;
    pick(from < 0 ? (by > 0 ? 0 : 3) : Math.min(3, Math.max(0, from + by)));
    if (isFocused) focusLetter(picked);
  } else if (key === "ArrowUp" || key === "ArrowDown") {
    if (!overflow) return;
    setPull(pull + (key === "ArrowUp" ? 80 : -80), 300);
  } else {
    return;
  }
  event.preventDefault();
});
byId("undo").addEventListener("click", undo);

function scrollPage(to) { scrollTo({ top: to, behavior: isCalm.matches ? "auto" : "smooth" }); }
byId("help").addEventListener("click", () => {
  byId("how").focus({ preventScroll: true });
  scrollPage(byId("about").getBoundingClientRect().top + scrollY);
});
byId("back").addEventListener("click", () => {
  byId("help").focus({ preventScroll: true });
  scrollPage(0);
});

// MARK: A ladder too long for the screen is pulled down to see its first words

function setPull(to, time = 0) {
  pull = Math.min(overflow, Math.max(0, to));
  bands.style.transition = time && !isCalm.matches ? `transform ${time}ms ease-out` : "none";
  bands.style.transform = pull ? `translateY(${pull}px)` : "";
}

let drag = null;
stage.addEventListener("pointerdown", (event) => {
  if (overflow && event.isPrimary) drag = { from: event.clientY, pull, at: event.clientY, time: event.timeStamp, speed: 0, moved: false };
});
addEventListener("pointermove", (event) => {
  if (!drag || !event.isPrimary) return;
  if (!drag.moved && Math.abs(event.clientY - drag.from) < 6) return;
  drag.moved = true;
  drag.speed = (event.clientY - drag.at) / Math.max(1, event.timeStamp - drag.time);
  drag.at = event.clientY;
  drag.time = event.timeStamp;
  setPull(drag.pull + event.clientY - drag.from);
});
for (const end of ["pointerup", "pointercancel"]) {
  addEventListener(end, () => {
    if (drag?.moved) setPull(pull + drag.speed * 180, 400);
    setTimeout(() => { drag = null; });   // after the click it may end in
  });
}
stage.addEventListener("click", (event) => { if (drag?.moved) event.stopPropagation(); }, true);
stage.addEventListener("wheel", (event) => {
  const before = pull;
  if (overflow) setPull(pull - event.deltaY);
  if (pull !== before) event.preventDefault();   // the page scrolls only once the ladder can't
}, { passive: false });

// MARK: Solved

/** The app's picture (ShareCard in ShareButton.swift): the first word and the target, with the words between as blank tiles. */
function drawCard() {
  const width = 360, side = 24, hidden = words.slice(1, -1);
  const rowHeight = hidden.length ? Math.max(13, 166 / hidden.length) : 0;
  const top = 170, bottom = 132, height = top + rowHeight * hidden.length + bottom;
  const canvas = document.createElement("canvas");
  canvas.width = width * 3;
  canvas.height = Math.round(height * 3);
  const pen = canvas.getContext("2d");
  pen.scale(3, 3);
  const family = (name) => getComputedStyle(document.documentElement).getPropertyValue(name);
  const column = (index) => 12 + (width - 24) / 4 * (index + 0.5);
  const band = (color, y, tall) => { pen.fillStyle = color; pen.fillRect(0, y, width, tall + 1); };   // no hairline between bands
  const text = (string, x, middle, font, align = "left", room = width - 2 * side) => {
    pen.font = font;
    pen.textAlign = align;
    pen.fillText(string, x, middle + pen.measureText("H").actualBoundingBoxAscent / 2, room);
  };
  const word = (string, middle) => [...string].forEach((letter, index) =>
    text(letter, column(index), middle, `expanded 900 54px ${family("--black")}`, "center", 80));

  const [firstColor, firstInk] = heat(today.start), [hot, hotInk] = HEATS[4];
  band(firstColor, 0, top);
  pen.fillStyle = firstInk;
  text(`I did it in ${steps()} ${plural(steps())}`, side, 39, `expanded 900 25px ${family("--black")}`);
  text("Change one letter at a time. Can you?", side, 68, `700 15px ${family("--plain")}`);
  word(today.start, 126);

  hidden.forEach((hiddenWord, row) => {
    const [color, ink] = heat(hiddenWord), y = top + rowHeight * row, tall = Math.min(30, rowHeight * 0.56);
    band(color, y, rowHeight);
    pen.fillStyle = ink;
    for (let index = 0; index < 4; index++) {
      pen.globalAlpha = index === changedIndex(words, row + 1) ? 1 : 0.18;   // the solid tile is the letter that changed
      pen.beginPath();
      pen.roundRect(column(index) - 26, y + (rowHeight - tall) / 2, 52, tall, tall * 0.3);
      pen.fill();
    }
    pen.globalAlpha = 1;
  });

  band(hot, height - bottom, bottom);
  pen.fillStyle = hotInk;
  word(today.target, height - bottom + 46);
  text("One Letter Over", side, height - 30, `900 17px ${family("--plain")}`);
  text(dateText(), width - side, height - 30, `700 15px ${family("--plain")}`, "right");
  return canvas;
}

/** Drawn as soon as a ladder is solved: browsers only share or copy what is ready at the moment of the tap. */
let picture = null;
function prepareCard() {
  const drawn = words;
  picture = null;
  drawCard().toBlob((blob) => {
    if (blob && drawn === words) picture = new File([blob], "One Letter Over.png", { type: "image/png" });
  }, "image/png");
}

let shareLabel;
byId("share").addEventListener("click", async () => {
  if (!picture) return;
  const link = document.querySelector("link[rel=canonical]").href;
  if (!isMouse.matches && navigator.canShare?.({ files: [picture] })) {
    try { return await navigator.share({ files: [picture], text: link }); } catch (error) { if (error.name === "AbortError") return; }
  }
  let done = "Picture copied";
  try {
    await navigator.clipboard.write([new ClipboardItem({ "image/png": picture })]);
  } catch {   // a browser that keeps the clipboard from pages: save it instead
    const save = document.createElement("a");
    save.href = URL.createObjectURL(picture);
    save.download = picture.name;
    save.click();
    setTimeout(() => URL.revokeObjectURL(save.href), 10_000);
    done = "Picture saved";
  }
  const label = byId("share").querySelector("span");
  label.textContent = done;
  say(done);
  clearTimeout(shareLabel);
  shareLabel = setTimeout(() => { label.textContent = "Share"; }, 2000);
});
byId("next").addEventListener("click", () => open(dayNumber()));

// MARK: Start

/** Fonts without a wide cut are widened a little, up to an eighth, towards the width SF has. */
function widen() {
  const probe = document.createElement("span");
  probe.className = "glyph bold";
  probe.style.cssText = "position:absolute;visibility:hidden;font-size:100px";
  probe.innerHTML = "<span>HOME</span>";
  app.append(probe);
  const width = probe.firstChild.offsetWidth;
  probe.remove();
  app.style.setProperty("--stretch", Math.min(1.12, Math.max(1, 330 / width)).toFixed(3));
  return width;
}

widen();
open(dayNumber());
new ResizeObserver(() => draw(false)).observe(app);
isWide.addEventListener("change", () => draw(false));
setInterval(checkDay, 1000);
for (const event of ["visibilitychange", "pageshow"]) addEventListener(event, checkDay);

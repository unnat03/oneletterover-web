// The rules, the same as the app's (Sources/Logic: Day, Puzzle, WordBook, Climb, Warmth). No page code in here,
// so Design/web_check.sh can compare the two.
"use strict";

// Theme.swift: a band's colour and the text on it, from cold to hot.
const HEATS = [["#1B4AA0", "#fff"], ["#1C7793", "#fff"], ["#67BFA0", "#10231F"], ["#F5C93F", "#251C05"], ["#F26A33", "#260E04"]];

const accepted = new Set(ACCEPTED.match(/.{4}/g));

/** A calendar date where the player is, as days since the first daily ladder on 1 December 2026. */
function dayNumber(date = new Date()) {
  return Math.round((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - Date.UTC(2026, 11, 1)) / 86_400_000);
}

/** The moment a day begins where the player is. */
function startOfDay(number) {
  return new Date(2026, 11, 1 + number);
}

/** The ladder of a day. After the last one they start again. */
function ladder(number) {
  const count = LADDERS.length / 9;
  const index = ((number % count) + count) % count;
  let seed = index + 1;
  const codes = Array.from(LADDERS.substr(index * 9, 9), (letter) => {
    seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
    return (letter.charCodeAt(0) - 65 - ((seed >>> 16) % 26) + 26) % 26;
  });
  const text = String.fromCharCode(...codes.map((code) => code + 65));
  return { start: text.slice(0, 4), target: text.slice(4, 8), best: codes[8] };
}

/** What replacing one letter of the last word does: same, unknown, used or stepped. */
function change(words, index, letter) {
  const current = words[words.length - 1];
  const word = current.slice(0, index) + letter + current.slice(index + 1);
  if (word === current) return { result: "same", word };
  if (words.includes(word)) return { result: "used", word };
  return { result: accepted.has(word) ? "stepped" : "unknown", word };
}

/** Which letter a word changed. -1 for the first word. */
function changedIndex(words, position) {
  return position > 0 ? [...words[position]].findIndex((letter, index) => letter !== words[position - 1][index]) : -1;
}

/** How many letters are where the target has them: also the colour, from 0 (cold) to 4 (hot). */
function matches(word, target) {
  return [...word].filter((letter, index) => letter === target[index]).length;
}

/** What the page opens on, known before anything is drawn. */
function firstColor({ start, target }) {
  return HEATS[matches(start, target)][0];
}

/** Whether saved words are still a legal way up this ladder. */
function isLegal(words, { start, target }) {
  if (!Array.isArray(words) || words[0] !== start) return false;
  return words.every((word, position) => {
    if (position === 0) return true;
    if (typeof word !== "string" || word.length !== 4 || words[position - 1] === target) return false;
    const index = changedIndex(words, position);
    const move = index < 0 ? null : change(words.slice(0, position), index, word[index]);
    return move?.result === "stepped" && move.word === word;
  });
}

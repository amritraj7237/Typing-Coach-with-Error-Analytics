(function () {
  "use strict";

  const segmenter = new Intl.Segmenter(undefined, { granularity: "grapheme" });
  const opening = "the quiet rhythm of the morning made it easier to focus on the words in front of me every small step brings a little more clarity to the work ahead and gives the mind room to slow down and notice what matters";
  const vocabulary = [...new Set((opening + ` again about across almost along always another answer apple around arrive autumn balance before begin believe between better black bloom boat book border bright bring brush build cabin candle carry chair chance change chapter check choose city clear close cloud coast coffee color common corner course craft create dance daylight deep detail distant door dream early earth easy echo edge effort enough evening exact eyes field find finish fire first flame floor flower follow forest form frame fresh friend fruit garden glass glide gold good grain grass green ground grow guide happy harbor have heart heavy help hill home hope hour house idea image keep kind kitchen know label language last late lead learn leave letter level light line listen little local long look loop low lucky place magic make maple market matter maybe memory method middle mirror model month motion mountain music near need never night north note novel number ocean office often olive open order other outside page paper park part path pause pencil people phone phrase piece plain plant point press present price print proof puzzle question quick rabbit rain raise range reach read ready real reason record rest result right river road rock room rose round route rule sail sand save scene school score screen sea seat seed second sense shade shape share shell shift shine short shore silver simple single sketch sky small smooth snow soft sound south space speak spring stage stand star start state steady step still stone stop story street strong study such summer table take teach text thank thin thing think time today tone touch town track trail train tree trust turn under value visit voice wake walk warm water wave week west wheel where wide wild wind window winter wish wood world write young zero zebra zone extra exact exit fixed fox wax mixed pixel text quite quote queen query equal quilt quiz squeeze frozen breeze hazel size prize maze lazy blazer jacket major jump joy jaw jewel join juice enjoy adjust project object subject just joke jolly jury juniper jagged swift view vivid vault velvet visit vocal vote vase view verse avoid move cave save oven over ever gave cave five hive dive live wolf wool wide wait wake walk wall wand want wasp warm west what when whip wind wink wire wise wish with wore work worm worn wrap wren stem tend rent bent tent send rest best desk task mask bark dark mark park part dart cart card hard yard harp harm farm yarn barn warn tore sore core more pore rose pose nose hose lose dose roam foam form fork fort port sort court verb herb curb carb crab grip trip drip drop crop prop prep grow crow crew drew brew grew`).split(/\s+/))];

  const quotes = [
    { id: "piano", size: "short", text: "The piano had not been played all winter, but its notes still carried the warmth of an afternoon in June." },
    { id: "orchard", size: "short", text: "We walked to the orchard at first light, when the grass was wet and the birds had the road to themselves." },
    { id: "garden", size: "medium", text: "The garden took its time after the first rain. For a week there was little to see. Then a thin green row appeared beside the stone wall, and each morning after that brought something new to count." },
    { id: "station", size: "medium", text: "By the time the last train left, the station had grown quiet. A paper cup rolled beneath a bench, and the lights over the ticket windows flickered in the rain. Mira wrote one last sentence, closed her notebook, and went home." },
    { id: "workshop", size: "long", text: "On Thursday the old workshop opened for the first time in years. Sunlight fell through the tall windows and settled across the tools on the wall. At the back of the room was a table worn smooth by years of hands leaning over it. Someone laid down a fresh sheet of paper and drew the first line of a new plan." },
    { id: "harbor", size: "long", text: "The tide had turned before the harbor woke. At the far end of the pier, a small boat pulled against its rope and sent a soft knock through the boards. A door opened in the bakery, and warm air reached the water. Somewhere beyond the sea wall, a gull called once into the pale morning, then fell quiet again." },
  ];

  function graphemes(text) {
    return Array.from(segmenter.segment(text.normalize("NFC")), ({ segment }) => segment);
  }

  function shuffled(list, random = Math.random) {
    const copy = [...list];
    for (let index = copy.length - 1; index > 0; index--) {
      const other = Math.floor(random() * (index + 1));
      [copy[index], copy[other]] = [copy[other], copy[index]];
    }
    return copy;
  }

  function buildPrompt(mode, options, fresh = false, previous = "") {
    if (mode === "quotes") {
      const choices = quotes.filter((quote) => quote.size === options.quote);
      return (choices.find((quote) => quote.text !== previous) || choices[0]).text;
    }
    if (mode === "zen") return "";

    const count = mode === "timed" ? Math.max(120, options.seconds * 5) : options.words;
    const useOpening = !fresh && !options.punctuation && !options.numbers;
    const words = useOpening ? opening.split(" ").slice(0, count) : [];
    while (words.length < count) words.push(...shuffled(vocabulary).slice(0, count - words.length));
    return words.map((word, index) => {
      let token = options.numbers && index % 8 === 4 ? String(12 + Math.floor(Math.random() * 880)) : word;
      if (options.punctuation) {
        if (index % 9 === 0) token = token[0].toUpperCase() + token.slice(1);
        if (index % 9 === 8 || index === words.length - 1) token += ".";
        else if (index % 9 === 5) token += ",";
      }
      return token;
    }).join(" ");
  }

  class Attempt {
    constructor(text, { strict = false, zen = false } = {}) {
      this.prompt = graphemes(text);
      this.typed = [];
      this.first = [];
      this.entryTimes = [];
      this.errors = [];
      this.correctEntries = 0;
      this.entries = 0;
      this.finalCorrect = 0;
      this.started = null;
      this.lastInput = null;
      this.activeMs = 0;
      this.strict = strict;
      this.zen = zen;
      this.pendingErrors = [];
      this.recoveryBackspaces = 0;
      this.correctErased = 0;
      this.recoveryByKey = Object.create(null);
    }

    touch(now) {
      this.started ??= now;
      if (this.lastInput !== null) this.activeMs += Math.min(5000, now - this.lastInput);
      this.lastInput = now;
    }

    enter(character, now) {
      const index = this.typed.length;
      if (this.complete || (this.zen && index >= 1600)) return false;
      const expected = this.zen ? character : this.prompt[index];
      const correct = character === expected;
      this.touch(now);
      this.entries++;
      if (correct) this.correctEntries++;
      else this.recoveryTally(index).entries++;
      if (!this.zen && this.first[index] === undefined) {
        this.first[index] = correct;
        this.entryTimes[index] = now - this.started;
        if (!correct) this.errors.push({ index, expected, actual: character, at: now - this.started });
      }
      if (correct || !this.strict) {
        this.typed.push(character);
        if (correct) this.finalCorrect++;
        else this.pendingErrors.push(index);
      }
      return correct;
    }

    backspace(now) {
      if (!this.typed.length) return;
      const index = this.typed.length - 1;
      const correct = this.zen || this.typed[index] === this.prompt[index];
      const lastError = this.pendingErrors.at(-1);
      if (lastError !== undefined) {
        const tally = this.recoveryTally(lastError);
        tally.backspaces++;
        this.recoveryBackspaces++;
        if (correct) {
          tally.correctErased++;
          this.correctErased++;
        } else {
          this.pendingErrors.pop();
        }
      }
      if (correct) this.finalCorrect--;
      this.typed.pop();
      this.touch(now);
    }

    recoveryTally(index) {
      return this.recoveryByKey[this.prompt[index]] ??= { entries: 0, backspaces: 0, correctErased: 0 };
    }

    codePairs() {
      const pairs = Object.create(null);
      const symbol = /^[\p{P}\p{S}]$/u;
      for (let index = 1; index < this.first.length; index++) {
        const left = this.prompt[index - 1];
        const right = this.prompt[index];
        if (!symbol.test(left) || !symbol.test(right)) continue;
        const tally = pairs[left + right] ??= { seen: 0, misses: 0 };
        tally.seen++;
        if (!this.first[index - 1] || !this.first[index]) tally.misses++;
      }
      return pairs;
    }

    get complete() {
      return !this.zen && this.typed.length >= this.prompt.length;
    }

    stats(now) {
      const elapsed = this.started === null ? 0 : Math.max(0, now - this.started);
      const rate = 60000 / (5 * Math.max(elapsed, 1000));
      return {
        elapsed,
        wpm: Math.round(this.finalCorrect * rate),
        raw: Math.round(this.entries * rate),
        accuracy: this.entries ? Math.round(this.correctEntries / this.entries * 1000) / 10 : null,
      };
    }

    report(now, privateText = false, code = false) {
      const letters = Object.create(null);
      const pairs = Object.create(null);
      const codeKeys = Object.create(null);
      const missed = new Set();
      const wordTimes = [];
      let clean = 0;
      let longest = 0;
      let wordStart = 0;
      let wordMissed = false;
      let lineStart = true;
      this.first.forEach((correct, index) => {
        clean = correct ? clean + 1 : 0;
        longest = Math.max(longest, clean);
        const expected = this.prompt[index];
        const letter = expected.toLowerCase();
        const previous = this.prompt[index - 1]?.toLowerCase();
        if (code && !privateText) {
          const key = expected === "\n" ? "Enter" : lineStart && expected === " " ? "Indentation" : expected;
          if (key === "Enter" || key === "Indentation" || /^[\p{P}\p{S}]$/u.test(key)) {
            const tally = codeKeys[key] ??= { seen: 0, misses: 0 };
            tally.seen++;
            if (!correct) tally.misses++;
          }
          if (expected !== " ") lineStart = expected === "\n";
        }
        if (/^[a-z]$/.test(letter)) {
          const tally = letters[letter] ??= { seen: 0, misses: 0 };
          tally.seen++;
          if (!correct) tally.misses++;
          if (previous && /^[a-z]$/.test(previous)) {
            const pair = pairs[previous + letter] ??= { seen: 0, misses: 0 };
            pair.seen++;
            if (!correct) pair.misses++;
          }
        }
        const boundary = /^\s$/u.test(letter);
        if (!correct) wordMissed = true;
        if (boundary || index === this.prompt.length - 1) {
          const word = this.prompt.slice(wordStart, index + Number(!boundary)).join("").replace(/[^a-z]/gi, "").toLowerCase();
          if (word && !privateText) {
            if (wordMissed) missed.add(word);
            const duration = this.entryTimes[index] - (this.entryTimes[wordStart - 1] ?? 0);
            wordTimes.push({ word, pace: duration / word.length });
          }
          wordStart = index + 1;
          wordMissed = false;
        }
      });

      if (!privateText && wordMissed) {
        const remaining = this.prompt.slice(wordStart).join("");
        const unfinishedWord = remaining.split(/\s/u, 1)[0].replace(/[^a-z]/gi, "").toLowerCase();
        if (unfinishedWord) missed.add(unfinishedWord);
      }

      return {
        ...this.stats(now),
        activeMs: this.activeMs,
        longest: this.zen ? null : longest,
        letters: privateText ? {} : letters,
        pairs: privateText ? {} : pairs,
        codeKeys,
        codePairs: code && !privateText ? this.codePairs() : {},
        recovery: this.zen ? null : {
          wrongEntries: this.entries - this.correctEntries,
          backspaces: this.recoveryBackspaces,
          correctErased: this.correctErased,
          byKey: privateText ? {} : this.recoveryByKey,
        },
        mistakes: privateText ? [] : this.errors.slice(0, 120),
        missed: [...missed].slice(0, 24),
        slow: wordTimes.length < 3 ? [] : [...new Set(wordTimes.sort((a, b) => b.pace - a.pace).map(({ word }) => word))].slice(0, 6),
        entries: this.entries,
      };
    }
  }

  function ranked(tallies) {
    return Object.entries(tallies)
      .filter(([, { misses }]) => misses > 0)
      .sort(([keyA, a], [keyB, b]) => b.misses - a.misses || b.misses / b.seen - a.misses / a.seen || keyA.localeCompare(keyB));
  }

  function combine(records, field) {
    const combined = Object.create(null);
    for (const record of records) {
      for (const [key, { seen, misses }] of Object.entries(record[field] || {})) {
        const tally = combined[key] ??= { seen: 0, misses: 0 };
        tally.seen += seen;
        tally.misses += misses;
      }
    }
    return combined;
  }

  function drillFor(target) {
    const matches = vocabulary.filter((word) => word.includes(target));
    const words = shuffled(matches);
    return Array.from({ length: 16 }, (_, index) => words[index % words.length] || target).join(" ");
  }

  function assessmentSet(letter) {
    const groups = new Map();
    for (const word of vocabulary) {
      if (word.split(letter).length !== 2) continue;
      if (word.length < 4 || word.length > 7) continue;
      const group = groups.get(word.length) ?? [];
      group.push(word);
      groups.set(word.length, group);
    }
    const pool = [...groups.values()].sort((a, b) => b.length - a.length)[0] || [];
    if (pool.length < 6) return null;
    const words = shuffled(pool);
    const passages = [];
    for (let stage = 0; stage < 3; stage++) {
      const rotated = [...words.slice(stage), ...words.slice(0, stage)];
      const sample = Array.from({ length: 10 }, (_, index) => rotated[index % rotated.length]);
      passages.push([sample[0], ...shuffled(sample.slice(1))].join(" "));
    }
    return passages;
  }

  function dayKey(time = Date.now(), zone) {
    const parts = new Intl.DateTimeFormat("en", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(time);
    const fields = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
    return [fields.year, fields.month, fields.day].join("-");
  }

  function dayOffset(key, days) {
    const date = new Date(key + "T12:00:00Z");
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 10);
  }

  function daysBetween(from, to) {
    return Math.round((Date.parse(to) - Date.parse(from)) / 86400000);
  }

  function formatTime(seconds) {
    return [Math.floor(seconds / 60), seconds % 60].map((part) => String(part).padStart(2, "0")).join(":");
  }

  const api = { Attempt, graphemes, buildPrompt, ranked, combine, drillFor, assessmentSet, dayKey, dayOffset, daysBetween, formatTime };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else window.KeyTrailEngine = api;
})();

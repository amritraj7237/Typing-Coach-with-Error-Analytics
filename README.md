# KeyTrail

Maintained by [Amit Rai Amritraj](https://github.com/amritraj7237).

KeyTrail is a browser-based typing studio for practicing speed and accuracy, finding recurring mistakes, and checking whether a targeted drill helped on fresh material.

## Run the website

From this repository, run `python serve.py` and open the [KeyTrail homepage](http://127.0.0.1:4173/). It shows the available features and links to [Typing Practice](http://127.0.0.1:4173/#practice), [Code Practice](http://127.0.0.1:4173/#code), the [Why KeyTrail page](http://127.0.0.1:4173/why-keytrail), and feedback. The site runs without a build step or service credentials. Keep using the same browser and website address to access saved practice and follow-ups.

The [KeyTrail shipping guide](docs/SHIP_GUIDE.md) tracks release readiness and the order for moving feedback, accounts, and progress onto a hosted backend.

Opening `dist/index.html` directly supports the typing tools and the illustrated guide. Run the server for feedback, accounts, and ranked tests.

## Accounts and ranked typing

The [account portal](http://127.0.0.1:4173/#account) supports Google sign-in, a public handle, and private ranked history. The [leaderboard](http://127.0.0.1:4173/#leaderboard) compares best scores from 30-second English tests. See the [account and ranking guide](docs/ACCOUNTS_AND_RANKING.md) for Google setup, the ranking rules, and deployment steps.

## Code Practice

Choose Python, JavaScript, TypeScript, Java, C, C++, Go, Rust, SQL, or CSS. Practise language-specific functions and constructs, mixed code, or symbols. Choose a symbol from the sidebar for a short drill. Built-in exercises highlight syntax, show line numbers and line breaks, and report first-try symbol, indentation, and Enter misses.

Tab inserts four scored spaces while the code typing field has focus. Shift+Tab leaves the field, and the rest of the page uses normal Tab navigation. Built-in function exercises use four-space indentation. Custom code keeps its existing spaces, so use the Space bar when the prompt needs fewer than four. The US QWERTY keyboard guide shows the next key, its finger, and the opposite-hand Shift key for uppercase letters and shifted symbols.

Use your own code to practise other languages or conventions. The app displays that input as plain text with syntax cues. It expands tabs into four spaces and saves only summary scores. The built-in language profiles and exercise prompts live in `dist/code-practice.js`.

## Illustrated progress guide

The static anime robot in `dist/assets/progress-bot.png` accompanies the guide’s live text. It uses local scores, daily goals, and follow-up state. The coding guide scopes its scores to the selected built-in language. Pace comparisons use matching settings for timed and word sessions and the same named exercise for built-in code.

## Collect visitor feedback

Visitors can use the Feedback button without signing in. The form collects a rating, a topic, an optional studio name, and a comment. Successful submissions go into `var/feedback.sqlite3` outside the public site. For a private export, run `python serve.py --export-feedback` on the server.

To collect feedback from other people, run the app on a reachable Python host with a persistent disk for the database and HTTPS for the site. Keep the page and the feedback API on the same origin. Run `python serve.py --bind 0.0.0.0 --database <persistent-path>` behind your host’s HTTPS reverse proxy. The built-in HTTP server is intended for local or small pilot use. For a public rollout, use a production HTTP host with request limits and database backups.

## Feature research and implementation

Sources checked December 4, 2026. The workspace reference pack documents additional typing sites and screenshots.

| Feature | How it works in KeyTrail | Reference |
| --- | --- | --- |
| Quick-start tests | A shared input engine powers timed tests, word counts, quotes, custom text, and Zen. Timed and word tests have punctuation and number options. | [Monkeytype test and settings](https://dev.monkeytype.com/) |
| Language-specific code exercises | Use original snippets, isolated symbol drills, and your own code. Built-in reports distinguish first-try symbol and indentation misses from the final text. | [typing.io](https://typing.io/), [SpeedCoder](https://www.speedcoder.net/) |
| In-place feedback and controls | The first key starts timing. A visible caret, underlined mistakes, live WPM and accuracy, quick restart, and a keyboard command menu support continuous practice. Settings cover sound, text size, strict input, and a keyboard guide. | [Monkeytype test and settings](https://dev.monkeytype.com/) |
| Mistake review, word drills, and replay | Record the expected and entered characters at each first miss. Review the mistake timeline, replay mistakes, and build a new drill from missed or slower words. | [Monkeytype word practice](https://dev.monkeytype.com/), [TypingClub performance playback](https://typingclub.typingclub.com/m/edclubdocs/media/pdf/typing-jungle-handbook.pdf#page=126) |
| Key and letter-pair analytics | Count first attempts and misses for each letter. Rate the second character of a letter pair when both positions are observed. Show ranked counts and a keyboard heatmap, and generate drills from matching words. | [Keybr project](https://github.com/aradzie/keybr.com), [Typing.com Problem Keys](https://support.typing.com/en/articles/13785089), [KeyTapTest practice guide](https://keytaptest.com/blog/typing-practice-guide/) |
| Progress and a daily goal | Store summaries on the device, filter progress by mode, review past attempts and see a seven-day goal view. Active time sums gaps between keystrokes, with each gap capped at five seconds. | [Typing.com progress and goals](https://support.typing.com/en/articles/13786241) |
| Guided next-day follow-up | Choose a recurring letter, reserve three fresh passages, and run a baseline, a separate drill, and an immediate retest. The third assessment opens on the next calendar day in the original time zone. The comparison shows first-try misses and WPM with 10 target opportunities per passage. | [Presspace guided workouts](https://presspace.org/typing-practice/), [KeyTapTest fresh-text comparison](https://keytaptest.com/blog/typing-practice-guide/) |
| Reading practice | Short, medium, and long original passages let learners practice natural capitalization and punctuation. | [TypeLit.io](https://www.typelit.io/) |

## Code training features

1. **Adaptive symbol-pair drills.** The Code results show the most-missed adjacent symbol pair, based on first tries at both positions. Click **Practice** to repeat it. When an exercise is clean, the recommendation can use prior results in the same language once there are at least three observations. Standalone targeted drills and guided assessments are excluded from that historical recommendation. Custom code results can show immediate pair feedback while keeping the pair data out of saved history. [KeyTopia adaptive practice](https://keytopia.app/adaptive-practice)
2. **Typo recovery cost.** Results count wrong entries, Backspaces used while undoing mistakes, and correct characters that were typed and erased in the process. Open **Cost by expected key** to see the highest costs on built-in exercises. [typing.io typo cost analysis](https://typing.io/pricing)
3. **Real-project lesson packs.** Open **Project packs** on Code Practice to type short, attributed JavaScript and Python excerpts. Each pack links to its source and license, and its completed lessons are saved on the device. [is-plain-obj source](https://github.com/sindresorhus/is-plain-obj/blob/v4.1.0/index.js) · [ItsDangerous source](https://github.com/pallets/itsdangerous/blob/2.2.0/src/itsdangerous/encoding.py)
4. **Personal pace caret.** Repeat a built-in code exercise after saving a matching result, then turn on **Pace caret**. The dashed marker follows the previous matching attempt’s average speed. [Monkeytype pace settings](https://dev.monkeytype.com/settings)
5. **Next-day code retests.** Choose **Set up next-day check** beside a result’s symbol-pair recommendation. Complete a baseline, a focused repetition, and an immediate retest. The final assessment opens on the next local calendar day. The three assessments use equal-length text and eight chances for the same pair. Common operators use matched code snippets and other pairs use matched symbol sequences. [KeyTapTest fresh-text retesting](https://keytaptest.com/blog/typing-practice-guide/) · [Presspace guided sessions](https://presspace.org/typing-practice/)

## Add or extend a feature

1. Put new prompts, preset-independent scoring, or target analysis in `dist/engine.js`. Each typing mode uses the same `Attempt` class.
2. Add mode selection, session state, and result views in `dist/app.js`. Declare a button action once in the action map. Move a completed session through `finish()` to save its summary once.
3. Update the practice controls and dialogs in `dist/index.html`. Apply the shared color, spacing, and state styles from `dist/styles.css`.
4. Use versioned storage for data changes and keep support for existing records. Custom and Zen sessions save summary data only. Resetting an unfinished run discards it, while completed runs and guided stages survive reloads on the same browser and origin.

Net WPM uses finally correct characters, including spaces, divided by five and by elapsed minutes. Raw WPM uses every printable entry. Both use a one-second lower bound for very short samples. Accuracy keeps every scored entry, including corrections. Per-letter errors and the clean stretch use first attempts only.

The Studio theme uses graphite panels, a high-visibility yellow accent, and condensed italic headings. Warm Paper is available in Settings.

### Homepage artwork

The homepage has five scroll chapters. A desktop mouse or trackpad gesture at a chapter edge moves to the next scene. Touch and keyboard use native scrolling and chapter links. Reduced motion leaves the sections in standard document flow.

[Opening keyboard artwork](dist/assets/keytrail-chapter-hero.jpg)

[Training chapter artwork](dist/assets/keytrail-chapter-training.jpg)

## Checks

GitHub Actions checks the JavaScript, builds the static assets, and runs the account, ranking, and feedback tests with SQLite and a disposable PostgreSQL database.

`node --check dist/engine.js`, `node --check dist/code-practice.js`, and `node --check dist/app.js` check syntax. For a browser smoke test, finish a Python function and deliberately correct a colon error. Verify symbol reporting, language changes, custom snippets with indentation, and the guide’s updated scores. A prose attempt and the next-day check still use the same shared typing engine.

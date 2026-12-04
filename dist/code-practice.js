(() => {
  "use strict";

  const languages = {
    python: {
      name: "Python",
      focus: ["()", "[]", "{}", ":", "_", "=="],
      hint: "Use a colon to open a block. Indentation tells Python which statements belong inside it.",
      functions: [
        ["Average a list", "def average(values):\n    if not values:\n        return 0\n    return sum(values) / len(values)"],
        ["Find a price", "def find_price(prices, item):\n    return prices.get(item, 0)"],
      ],
      mixed: ["Build a lookup", "items = ['tea', 'rice', 'pear']\nby_index = {i: name for i, name in enumerate(items)}\nprint(by_index[1])"],
    },
    javascript: {
      name: "JavaScript",
      focus: ["=>", "===", "?.", "??", "{}", ";"],
      hint: "Practise arrow functions, object braces, and the operators used to check or supply values.",
      functions: [
        ["Filter active items", "const activeNames = (items) => {\n  return items.filter(item => item.active).map(item => item.name);\n};"],
        ["Read a display name", "function displayName(user) {\n  return user?.name ?? 'Guest';\n}"],
      ],
      mixed: ["Update a total", "const cart = { count: 0, total: 0 };\ncart.count += 1;\ncart.total += 12;\nconsole.log(cart.total === 12);"],
    },
    typescript: {
      name: "TypeScript",
      focus: [":", "<>", "[]", "=>", "|", "?"],
      hint: "Practise type annotations, generic parameters, optional fields, and unions.",
      functions: [
        ["Take the first item", "function first<T>(items: T[]): T | undefined {\n  return items[0];\n}"],
        ["Label an item", "const label = (id: number): string => {\n  return 'Item ' + id;\n};"],
      ],
      mixed: ["Describe a task", "type Task = { id: number; note?: string };\nconst task: Task = { id: 4 };\nconst note = task.note ?? 'No note';"],
    },
    java: {
      name: "Java",
      focus: ["()", "{}", "[]", ";", "++", ">="],
      hint: "Practise method signatures, block braces, array brackets, and statement endings.",
      functions: [
        ["Clamp a score", "static int clamp(int score) {\n    return Math.max(0, Math.min(score, 100));\n}"],
        ["Name a guest", 'static String label(String name) {\n    return "Hello, " + name;\n}'],
      ],
      mixed: ["Add array values", "int[] scores = {12, 8, 9};\nint total = 0;\nfor (int i = 0; i < scores.length; i++) {\n    total += scores[i];\n}"],
    },
    c: {
      name: "C",
      focus: ["()", "{}", "*", "&", "->", ";"],
      hint: "Practise pointers, addresses, function signatures, and semicolons.",
      functions: [
        ["Read the first value", "int first(const int *values, int count) {\n    return count > 0 ? values[0] : 0;\n}"],
        ["Store a value", "void set_value(int *out, int value) {\n    *out = value;\n}"],
      ],
      mixed: ["Pass an address", "int value = 0;\nset_value(&value, 42);\nprintf(\"%d\\n\", value);"],
    },
    cpp: {
      name: "C++",
      focus: ["::", "<>", "&", "{}", "<<", ";"],
      hint: "Practise scope resolution, template brackets, and references.",
      functions: [
        ["Count values", "std::size_t count(const std::vector<int>& values) {\n    return values.size();\n}"],
        ["Join two names", 'std::string join(const std::string& a, const std::string& b) {\n    return a + ", " + b;\n}'],
      ],
      mixed: ["Print vector values", "std::vector<int> values{1, 2, 3};\nfor (int value : values) {\n    std::cout << value << '\\n';\n}"],
    },
    go: {
      name: "Go",
      focus: [":=", "()", "{}", "[]", "<-", "!="],
      hint: "Practise short declarations, slice brackets, and channel operators. Type indentation as spaces.",
      functions: [
        ["Double a total", "func doubleSum(a int, b int) int {\n    total := a + b\n    return total * 2\n}"],
        ["Read a counter", 'func count(items []string) int {\n    return len(items)\n}'],
      ],
      mixed: ["Work with a channel", "done := make(chan bool, 1)\ndone <- true\nready := <-done\nfmt.Println(ready)"],
    },
    rust: {
      name: "Rust",
      focus: ["::", "->", "&", "<>", "!", "?"],
      hint: "Practise return arrows, references, path separators, and macro punctuation.",
      functions: [
        ["Get a name", "fn label(name: &str) -> String {\n    format!(\"Hello, {}\", name)\n}"],
        ["Find the largest value", "fn largest(values: &[i32]) -> Option<i32> {\n    values.iter().copied().max()\n}"],
      ],
      mixed: ["Collect doubled values", "let values = vec![1, 2, 3];\nlet doubled: Vec<_> = values.iter().map(|n| n * 2).collect();\nprintln!(\"{:?}\", doubled);"],
    },
    sql: {
      name: "SQL",
      focus: ["()", "'", ",", ".", ">=", ";"],
      hint: "Practise query clauses, quoted values, dots, and aggregate function calls.",
      functions: [
        ["Count recent orders", "SELECT status, COUNT(*) AS total\nFROM orders\nGROUP BY status\nORDER BY total DESC;"],
        ["Average scores", "SELECT ROUND(AVG(score), 2) AS mean_score\nFROM results\nWHERE score >= 50;"],
      ],
      mixed: ["Find open tasks", "SELECT task.id, task.title\nFROM task\nWHERE task.status = 'open'\nORDER BY task.id;"],
    },
    css: {
      name: "CSS",
      focus: ["{}", ":", ";", ".", "#", "%"],
      hint: "Practise selectors, property separators, units, and value functions.",
      functions: [
        ["Size a content panel", ".panel {\n  width: min(100%, 48rem);\n  padding: clamp(1rem, 4vw, 2rem);\n}"],
        ["Lay out cards", ".cards {\n  display: grid;\n  grid-template-columns: repeat(3, minmax(0, 1fr));\n}"],
      ],
      mixed: ["Set focus styles", "#search:focus-visible {\n  outline: 2px solid var(--accent);\n  outline-offset: 3px;\n}"],
    },
  };

  const lessons = { functions: "Functions", symbols: "Symbols", mixed: "Mixed code" };

  const packs = {
    "plain-obj": {
      title: "is-plain-obj",
      version: "4.1.0",
      language: "javascript",
      description: "Type the guard and prototype lookup from a small JavaScript utility.",
      source: "https://github.com/sindresorhus/is-plain-obj/blob/v4.1.0/index.js",
      license: "MIT",
      notice: "assets/licenses/is-plain-obj.txt",
      lessons: [
        ["Reject non-objects", "if (typeof value !== 'object' || value === null) {\n    return false;\n}"],
        ["Read the prototype", "const prototype = Object.getPrototypeOf(value);"],
      ],
    },
    "itsdangerous": {
      title: "ItsDangerous",
      version: "2.2.0",
      language: "python",
      description: "Type two integer conversion helpers from the Python library.",
      source: "https://github.com/pallets/itsdangerous/blob/2.2.0/src/itsdangerous/encoding.py",
      license: "BSD 3-Clause",
      notice: "assets/licenses/itsdangerous.txt",
      lessons: [
        ["Write an integer as bytes", 'def int_to_bytes(num: int) -> bytes:\n    return _int_to_bytes(num).lstrip(b"\\x00")'],
        ["Read an integer from bytes", 'def bytes_to_int(bytestr: bytes) -> int:\n    return _bytes_to_int(bytestr.rjust(8, b"\\x00"))[0]'],
      ],
    },
  };

  function symbolText(tokens) {
    return [tokens, [...tokens].reverse(), tokens].map((line) => line.join(" ")).join("\n");
  }

  function exercise(language, lesson, previousTitle) {
    const spec = languages[language];
    if (lesson === "symbols") {
      return { language, lesson, title: "Common " + spec.name + " symbols", text: symbolText(spec.focus) };
    }
    const [title, text] = lesson === "mixed" ? spec.mixed : spec.functions.find(([name]) => name !== previousTitle);
    const indented = text.replace(/(^|\n) {2}(?=\S)/g, "$1    ");
    return {
      language, lesson, title, text: indented,
      ...(indented !== text ? { revision: "four-space-indent" } : {}),
    };
  }

  function target(language, token) {
    const spec = languages[language];
    const pattern = spec.focus.includes(token) || /^[\p{P}\p{S}]{1,3}$/u.test(token);
    if (!pattern) return null;
    const alternate = spec.focus.find((candidate) => candidate !== token && candidate.includes(token))
      || spec.focus.find((candidate) => candidate !== token);
    return {
      language, lesson: "symbols", title: "Drill " + token,
      text: symbolText([token, alternate, token, token, alternate, token]),
    };
  }

  const assessmentRecipes = {
    python: {
      "):": (name) => `def ${name}():\n    return 0`,
      "==": (name) => `${name} = price == limit`,
      "!=": (name) => `${name} = price != limit`,
      "<=": (name) => `${name} = price <= limit`,
      ">=": (name) => `${name} = price >= limit`,
      "[]": (name) => `${name} = []`,
    },
    javascript: {
      "=>": (name) => `const ${name} = n => n + 1;`,
      "?.": (name) => `const ${name} = item?.value;`,
      "??": (name) => `const ${name} = value ?? 0;`,
      ");": (name) => `show(${name});`,
    },
    typescript: {
      "=>": (name) => `const ${name} = (n: number) => n + 1;`,
      "[]": (name) => `const ${name}: number[] = values;`,
    },
    rust: {
      "->": (name) => `fn ${name}() -> i32 { 1 }`,
      "::": (name) => `let ${name} = String::from("hi");`,
    },
    go: {
      ":=": (name) => `${name} := value + 1`,
      "<-": (name) => `${name} = <-queue`,
    },
    cpp: {
      "::": (name) => `std::string ${name} = "item";`,
      "<<": (name) => `out << ${name};`,
    },
  };

  function pairAssessments(language, pair, offset = Math.floor(Math.random() * 100)) {
    if (!languages[language] || !/^[\p{P}\p{S}]{2}$/u.test(pair)) return null;
    const recipe = assessmentRecipes[language]?.[pair];
    const name = (index) => "n" + String((offset + index) % 100).padStart(2, "0");
    const prompts = Array.from({ length: 3 }, (_, stage) => {
      const base = stage * 8;
      if (recipe) return Array.from({ length: 8 }, (_, index) => recipe(name(base + index))).join("\n");
      return Array.from({ length: 4 }, (_, line) =>
        `${pair} ${name(base + line * 2)} ${pair} ${name(base + line * 2 + 1)}`).join("\n");
    });
    return { prompts, count: 8, kind: recipe ? "snippets" : "symbol sequences" };
  }

  function readCustom(text) {
    const normalized = text.replace(/\r\n?/g, "\n").replace(/\t/g, "    ").replace(/\n+$/u, "");
    return normalized.trim() ? normalized : "";
  }

  const keywords = /^(?:as|bool|break|case|char|class|const|continue|def|else|enum|export|false|fn|for|from|func|if|import|in|int|interface|let|match|namespace|new|not|null|pub|return|static|string|struct|true|type|undefined|use|var|void|while|with|select|where|order|by|group|desc|join|limit)$/i;

  function tokens(line) {
    return Array.from(line.matchAll(/"[^"]*"|'[^']*'|[\p{L}_][\p{L}\p{N}_]*|\d+(?:\.\d+)?|[\p{P}\p{S}]|[^]/gu), ([text]) => {
      const style = /^["'].*["']$/u.test(text) ? "string"
        : keywords.test(text) ? "keyword"
          : /^\d/u.test(text) ? "number"
            : /^[\p{P}\p{S}]$/u.test(text) ? "symbol" : "";
      return { text, style };
    });
  }

  window.KeyTrailCode = { languages, lessons, packs, exercise, target, pairAssessments, readCustom, tokens };
})();

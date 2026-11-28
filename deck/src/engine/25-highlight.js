// A small highlighter for the four kinds of text the deck shows: YAML, Terraform
// (HCL), Python and terminal output. It only colours; it never changes a character.

const D = Deck;

const esc = D.esc; // 00-core.js: & < > and "
const span = (cls, s) => '<span class="' + cls + '">' + esc(s) + "</span>";

// Runs a list of [regex, class] rules over one line, left to right.
function rules(line, list) {
  let out = "", i = 0;
  while (i < line.length) {
    let hit = null;
    for (const [re, cls] of list) {
      re.lastIndex = i;
      const m = re.exec(line);
      if (m && m.index === i && m[0].length) {
        hit = [m[0], cls];
        break;
      }
    }
    if (hit) {
      out += hit[1] ? span(hit[1], hit[0]) : esc(hit[0]);
      i += hit[0].length;
    } else {
      out += esc(line[i]);
      i++;
    }
  }
  return out;
}

const HCL = [
  [/#.*|\/\/.*/y, "s-com"],
  [/"(?:[^"\\]|\\.)*"/y, "s-str"],
  [/<<-?[A-Z]+/y, "s-str"],
  [/\b(?:resource|variable|output|module|locals|provider|terraform|run|assert|check|mock_provider|variables|lifecycle|precondition|validation|provisioner|dynamic|content|backend|required_providers)\b/y, "s-kw"],
  [/\b(?:for|in|if|true|false|null|plan|apply|destroy)\b/y, "s-kw"],
  [/\b(?:var|local|module|each|self|output|path)\b(?=\.)/y, "s-bi"],
  [/\b[a-z_][a-z0-9_]*(?=\()/y, "s-fn"],
  [/\b\d+(?:\.\d+)?\b/y, "s-num"],
  [/[A-Za-z_][A-Za-z0-9_-]*/y, ""],
];

const PY = [
  [/#.*/y, "s-com"],
  [/[rbf]?"""(?:[^"\\]|\\.|"(?!""))*"""|[rbf]?"(?:[^"\\]|\\.)*"|[rbf]?'(?:[^'\\]|\\.)*'/y, "s-str"],
  [/@[A-Za-z_][A-Za-z0-9_.]*/y, "s-fn"],
  [/\b(?:def|class|return|if|elif|else|for|in|not|and|or|import|from|as|raise|try|except|with|None|True|False|is|lambda|pass)\b/y, "s-kw"],
  [/\b(?:str|int|list|dict|set|len|print|sorted|isinstance|Literal|Annotated|Field|ConfigDict|BaseModel)\b/y, "s-bi"],
  [/\b[A-Za-z_][A-Za-z0-9_]*(?=\()/y, "s-fn"],
  [/\b\d+(?:\.\d+)?\b/y, "s-num"],
  [/[A-Za-z_][A-Za-z0-9_]*/y, ""],
];

function yamlLine(line) {
  const m = /^(\s*)(#.*)$/.exec(line);
  if (m) return esc(m[1]) + span("s-com", m[2]);
  let out = "", rest = line;
  const lead = /^(\s*)(-\s+)?/.exec(rest);
  out += esc(lead[1]) + (lead[2] ? span("s-kw", lead[2]) : "");
  rest = rest.slice(lead[0].length);
  const kv = /^([A-Za-z_][A-Za-z0-9_.-]*)(:)(\s|$)/.exec(rest);
  if (kv) {
    out += span("s-fn", kv[1]) + esc(kv[2] + kv[3]);
    rest = rest.slice(kv[0].length);
  }
  return out + rules(rest, [
    [/#.*/y, "s-com"],
    [/"(?:[^"\\]|\\.)*"|'[^']*'/y, "s-str"],
    [/\b(?:true|false|null)\b/y, "s-kw"],
    [/\b\d+(?:\.\d+)?\b/y, "s-num"],
    [/[^\s#"']+/y, ""],
  ]);
}

const JSONR = [
  [/"(?:[^"\\]|\\.)*"(?=\s*:)/y, "s-fn"],
  [/"(?:[^"\\]|\\.)*"/y, "s-str"],
  [/\b(?:true|false|null)\b/y, "s-kw"],
  [/-?\b\d+(?:\.\d+)?\b/y, "s-num"],
];

// Terminal output keeps the tool's own colours: Terraform's green "+" and red "-".
function termLine(line) {
  if (/^\s*\+( |$)/.test(line) || /^\s+\+ /.test(line)) return span("t-add", line);
  if (/^\s*-( |$)/.test(line) && !/^\s*---/.test(line)) return span("t-del", line);
  if (/^\s*~ /.test(line)) return span("t-chg", line);
  if (/^\s*# /.test(line) || /^\s*# \(/.test(line)) return span("t-dim", line);
  if (/^Plan:|^Apply complete!|^No changes\./.test(line)) return span("t-strong", line);
  if (/^Success!|\.\.\. pass$|^OK /.test(line)) return span("t-pass", line);
  if (/^Failure!|\.\.\. fail$|^Error:|^\[ERROR\]|^FAILED/.test(line)) return span("t-fail", line);
  if (/^\[WARNING\]/.test(line)) return span("t-warn", line);
  if (/^\[exit code/.test(line) || /Refreshing state\.\.\./.test(line)) return span("t-dim", line);
  return esc(line);
}

// highlight(text, lang) -> array of HTML strings, one per line.
D.highlight = function (text, lang) {
  const lines = text.replace(/\r\n/g, "\n").replace(/\n$/, "").split("\n");
  let fn;
  if (lang === "yaml") fn = yamlLine;
  else if (lang === "hcl") fn = (l) => rules(l, HCL);
  else if (lang === "python") fn = (l) => rules(l, PY);
  else if (lang === "json") fn = (l) => rules(l, JSONR);
  else if (lang === "term") fn = termLine;
  else if (lang === "md") fn = (l) => (/^#/.test(l) ? span("s-kw", l) : /^\s*```/.test(l) ? span("s-com", l) : /^\s*[-*] /.test(l) ? esc(l) : rules(l, [[/`[^`]+`/y, "s-str"], [/[^`]+/y, ""]]));
  else fn = esc;
  return lines.map(fn);
};

D.langOf = function (path) {
  if (/\.ya?ml(@|$)/.test(path)) return "yaml";
  if (/\.(tf|hcl)(@|$)/.test(path)) return "hcl";
  if (/\.py(@|$)/.test(path)) return "python";
  if (/\.json(@|$)/.test(path)) return "json";
  if (/^captured\//.test(path)) return "term";
  if (/\.md(@|$)/.test(path)) return "md";
  return "text";
};

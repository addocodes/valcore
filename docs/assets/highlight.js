/*!
 * highlight.js: dependency-free syntax highlighter.
 *
 * Markup:  <pre data-lang="tsx"><code>...</code></pre>
 *          <pre><code class="language-python">...</code></pre>
 * Opt out: class="nohighlight" or data-no-highlight on <code> or <pre>.
 *
 * API:     Highlighter.highlight(source, lang)  -> HTML string
 *          Highlighter.detect(source)           -> language id
 *          Highlighter.highlightElement(codeEl, { force })
 *          Highlighter.highlightAll(root)
 *          Highlighter.observe(root) / Highlighter.disconnect()
 *          window.__rehighlight(codeEl)
 *
 * Guarantee: only the source text (HTML-escaped) and <span class="tok-*">
 * wrappers are emitted, so textContent after highlighting equals the input.
 */
(function (root) {
  'use strict';

  const MAX_LENGTH = 300000;
  const MAX_DEPTH = 50;

  // ============================================================ Core ====

  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;' };
  const esc = (s) => String(s).replace(/[&<>]/g, (c) => ESC[c]);
  const wrap = (cls, html) => `<span class="tok-${cls.split(' ').join(' tok-')}">${html}</span>`;
  const paint = (cls, s) => (cls ? wrap(cls, esc(s)) : esc(s));
  const words = (s) => new Set(s.trim().split(/\s+/));

  const RAW_STRING = /^(?:[rR][bB#"']|[bB][rR]|@")/;
  const ESCAPE = /\\(?:u\{[\da-fA-F]+\}|u[\da-fA-F]{4}|x[\da-fA-F]{2}|[nrtbfv0\\"'`$])/g;
  const NOTE = /\b(?:TODO|FIXME|HACK|XXX|BUG|NOTE|WARNING|IMPORTANT)\b|(?<![\w.@])@(?:param|returns?|throws|type|typedef|example|deprecated|see|since|default|template|property|async|link|file|author|version|license)\b/g;

  function span(cls, s) {
    if (!s) return '';
    let html = esc(s);
    if (cls === 'string' && !RAW_STRING.test(s)) html = html.replace(ESCAPE, (e) => wrap('escape', e));
    else if (cls === 'comment') html = html.replace(NOTE, (n) => wrap(n[0] === '@' ? 'doctag' : 'note', n));
    return wrap(cls, html);
  }

  function at(re, src, i) {
    re.lastIndex = i;
    return re.exec(src);
  }

  function run(src, rules, depth = 0) {
    if (depth > MAX_DEPTH) return esc(src);
    let out = '';
    let i = 0;
    const n = src.length;
    outer: while (i < n) {
      for (let r = 0; r < rules.length; r++) {
        const m = at(rules[r][0], src, i);
        if (!m || !m[0].length) continue;
        const action = rules[r][1];
        if (typeof action === 'function') {
          const res = action(m, src, i, depth);
          if (res === null) continue;
          if (typeof res === 'string') { out += res; i += m[0].length; }
          else { out += res.html; i = res.end; }
        } else {
          out += paint(action, m[0]);
          i += m[0].length;
        }
        continue outer;
      }
      out += esc(src[i]);
      i++;
    }
    return out;
  }

  const WS = [/\s+/y, null];
  const C_BLOCK = [/\/\*[\s\S]*?(?:\*\/|$)/y, 'comment'];
  const C_LINE = [/\/\/[^\n]*/y, 'comment'];
  const HASH_LINE = [/#[^\n]*/y, 'comment'];
  const DQ = [/"(?:\\[\s\S]|[^"\\\n])*"?/y, 'string'];
  const SQ = [/'(?:\\[\s\S]|[^'\\\n])*'?/y, 'string'];
  const NUMBER = [/(?:0[xX][\da-fA-F_']+|0[bB][01_']+|0[oO][0-7_]+|(?:\d[\d_']*(?:\.(?!\.)\d*)?|\.\d[\d_]*)(?:[eE][+-]?\d+)?)[a-zA-Z]{0,4}\b\.?/y, 'number'];
  const OPERATOR = [/[+\-*/%=<>!&|^~?:]+/y, 'operator'];
  const PUNCT = [/[{}()[\];,.]/y, 'punct'];

  // ======================================= JavaScript / TypeScript / JSX ====

  const JS_KEYWORDS = words(`
    as async await break case catch class const continue debugger default delete do else
    enum export extends finally for from function get if implements import in instanceof
    let new of return set static super switch this throw try typeof var void while with yield
    accessor using`);

  const TS_KEYWORDS = words(`
    abstract asserts declare infer interface is keyof module namespace override private
    protected public readonly satisfies type unique out`);

  const CONTEXTUAL = words('as async from get set of type is module namespace declare out unique infer accessor using override abstract asserts');

  const JS_LITERALS = words('true false null undefined NaN Infinity');

  const TS_TYPES = words('string number boolean any unknown never object symbol bigint unknown');

  const JS_BUILTINS = words(`
    console window document globalThis process module exports require Math JSON Object Array
    String Number Boolean Date RegExp Map Set WeakMap WeakSet Promise Symbol Error Reflect Proxy
    Intl fetch setTimeout setInterval clearTimeout clearInterval localStorage sessionStorage
    requestAnimationFrame cancelAnimationFrame queueMicrotask structuredClone crypto
    URL URLSearchParams FormData Headers Request Response AbortController AbortSignal
    TextEncoder TextDecoder Uint8Array Uint16Array Uint32Array Int8Array Int16Array Int32Array
    Float32Array Float64Array ArrayBuffer SharedArrayBuffer DataView`);

  const VALUE_KEYWORDS = words('this super');
  const NOT_METHODS = words('if for while switch catch with return await typeof function');

  function closingParen(src, open) {
    const re = /"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`?|\/\/[^\n]*|\/\*[\s\S]*?\*\/|[()]/g;
    re.lastIndex = open;
    const limit = open + 1000;
    let depth = 0;
    let m;
    while ((m = re.exec(src)) && m.index < limit) {
      if (m[0] === '(') depth++;
      else if (m[0] === ')' && !--depth) return m.index;
    }
    return -1;
  }

  function isParamList(src, open, declaring) {
    const close = closingParen(src, open);
    if (close < 0) return -1;
    if (declaring === 'function') return close;
    const after = declaring === 'method'
      ? /\s*(?::[^=;{}()\n]{0,80})?\{/y
      : /\s*(?::[^=;{}()\n]{0,80})?=>/y;
    return at(after, src, close + 1) ? close : -1;
  }

  const JS_IDENT = /#?[A-Za-z_$\u0080-\uFFFF][\w$\u0080-\uFFFF]*/y;
  const JS_REGEX = /\/(?![*/])(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\\n[])+\/[dgimsuvy]*/y;
  const JS_OP = /\?\.(?!\d)|\.\.\.|=>|\?\?=?|&&=?|\|\|=?|\*\*=?|>>>=?|<<=?|>>=?|[=!]==?|[<>]=|\+\+|--|[+\-*/%&|^]=?|[=<>!~?:@]/y;
  const ARROW_ASSIGN = /\s*(?::[^=;(){}\n]{0,80})?=(?!=)\s*(?:async\b\s*)?(?:function\b|(?:<[^<>()]{0,80}>\s*)?\((?:[^()]|\([^()]{0,80}\)){0,200}\)\s*(?::[^=;{}]{0,80})?=>|[A-Za-z_$][\w$]*\s*=>)/y;

  function scanJs(src, start, opts, stopAtBrace, depth) {
    let out = '';
    let i = start;
    let braces = 0;
    let exprAllowed = true;
    let prev = '';
    let declaring = '';
    const params = [];
    let parens = 0;
    const n = src.length;

    const emit = (cls, text) => { out += paint(cls, text); i += text.length; };

    while (i < n) {
      const c = src[i];
      let m;

      if ((m = at(/\s+/y, src, i))) { emit(null, m[0]); continue; }
      if (c === '/' && src[i + 1] === '/') { emit('comment', at(C_LINE[0], src, i)[0]); continue; }
      if (c === '/' && src[i + 1] === '*') { emit('comment', at(C_BLOCK[0], src, i)[0]); continue; }
      if (c === '#' && src[i + 1] === '!' && i === 0) { emit('meta', at(HASH_LINE[0], src, i)[0]); continue; }

      if (c === '"' || c === "'") {
        emit('string', at(c === '"' ? DQ[0] : SQ[0], src, i)[0]);
        exprAllowed = false; prev = 'value';
        continue;
      }
      if (c === '`') {
        const t = scanTemplate(src, i, opts, depth);
        out += t.html; i = t.end;
        exprAllowed = false; prev = 'value';
        continue;
      }
      if (c === '/' && exprAllowed && (m = at(JS_REGEX, src, i))) {
        emit('regex', m[0]);
        exprAllowed = false; prev = 'value';
        continue;
      }
      if (c === '<' && opts.jsx && exprAllowed) {
        const el = scanJsx(src, i, opts, depth + 1);
        if (el) { out += el.html; i = el.end; exprAllowed = false; prev = 'value'; continue; }
      }
      if (/\d/.test(c) || (c === '.' && /\d/.test(src[i + 1] || ''))) {
        m = at(NUMBER[0], src, i);
        if (m) { emit('number', m[0]); exprAllowed = false; prev = 'value'; continue; }
      }
      if (c === '@' && (m = at(/@[A-Za-z_$][\w$.]*/y, src, i))) {
        emit('decorator', m[0]);
        prev = 'decorator';
        continue;
      }

      if ((m = at(JS_IDENT, src, i))) {
        const word = m[0];
        const end = i + word.length;
        const next = (at(/\s*(\?\.\(|\?(?=\s*:)|[\s\S])?/y, src, end)[1] || '');
        const isProp = prev === '.';
        const isKey = (next === ':' || next === '?') && (prev === '{' || prev === ',' || prev === ';' || prev === '(' || prev === 'modifier');
        const isKeyword = !isProp && !isKey &&
          (JS_KEYWORDS.has(word) || (opts.ts && TS_KEYWORDS.has(word))) &&
          !(CONTEXTUAL.has(word) && /^[=.:,;)\]?(]?$/.test(next));
        let cls = null;

        const list = params[params.length - 1];
        const inParams = list && i < list.end && parens === list.depth &&
          (prev === '(' || prev === ',' || prev === '...' || prev === '{' || prev === '[' || prev === 'modifier');

        if (!isProp && (word === 'this' || word === 'super')) cls = 'this';
        else if ((inParams && !isKeyword && !JS_LITERALS.has(word)) || (!isProp && !isKeyword && next === '=' && at(/\s*=>/y, src, end))) cls = 'param';
        else if (word[0] === '#') cls = next === '(' ? 'function' : 'property';
        else if (isKeyword) cls = 'keyword';
        else if (!isProp && JS_LITERALS.has(word) && !isKey) cls = 'literal';
        else if (isKey) cls = 'property';
        else if (prev === 'class' || prev === 'interface' || prev === 'new' || prev === 'extends' || prev === 'implements' || prev === 'type' || prev === 'enum') cls = 'type';
        else if (prev === 'function') cls = 'function';
        else if (next === '(' || next === '?.(') cls = 'function';
        else if (at(ARROW_ASSIGN, src, end)) cls = 'function';
        else if (opts.ts && !isProp && TS_TYPES.has(word)) cls = 'type';
        else if (/^[A-Z][A-Z\d_]+$/.test(word)) cls = 'constant';
        else if (!isProp && JS_BUILTINS.has(word)) cls = 'builtin';
        else if (/^[A-Z]/.test(word)) cls = 'type';
        else if (isProp) cls = 'property';

        emit(cls, word);
        if (word === 'function' && isKeyword) declaring = 'function';
        else if (cls === 'function' && declaring !== 'function') {
          declaring = !isProp && !NOT_METHODS.has(word) && (prev === '{' || prev === ';' || prev === 'modifier' || prev === 'value' || prev === ',') ? 'method' : '';
        }
        if (isKeyword && /^(?:static|async|get|set|public|private|protected|override|readonly)$/.test(word)) {
          exprAllowed = false; prev = 'modifier';
          continue;
        }
        exprAllowed = isKeyword && !VALUE_KEYWORDS.has(word);
        prev = isKeyword ? word : 'value';
        continue;
      }

      if (c === '{') { braces++; emit('punct', c); exprAllowed = true; prev = '{'; continue; }
      if (c === '}') {
        if (stopAtBrace && braces === 0) break;
        braces--; emit('punct', c); exprAllowed = true; prev = ';';
        continue;
      }
      if ('()[];,'.includes(c)) {
        if (c === '(') {
          parens++;
          const close = isParamList(src, i, declaring);
          if (close >= 0) params.push({ end: close, depth: parens });
          declaring = '';
        } else if (c === ')') {
          if (params.length && i >= params[params.length - 1].end) params.pop();
          parens--;
        }
        emit('punct', c);
        exprAllowed = !(c === ')' || c === ']');
        prev = c === ')' || c === ']' ? 'value' : c;
        continue;
      }
      if (c === '.' && src[i + 1] !== '.') { emit('punct', c); prev = '.'; exprAllowed = false; continue; }

      if ((m = at(JS_OP, src, i))) {
        const op = m[0];
        const postfix = (op === '!' || op === '++' || op === '--') && prev === 'value';
        emit('operator', op);
        if (!postfix) { exprAllowed = true; prev = op === '?.' ? '.' : op; }
        continue;
      }

      emit(null, c);
      prev = c;
    }

    return { html: out, end: i };
  }

  function scanTemplate(src, start, opts, depth) {
    let out = '';
    let i = start + 1;
    let chunk = start;
    const n = src.length;
    while (i < n) {
      if (src[i] === '\\') { i += 2; continue; }
      if (src[i] === '`') { i++; break; }
      if (src[i] === '$' && src[i + 1] === '{' && depth < MAX_DEPTH) {
        out += span('string', src.slice(chunk, i)) + span('interp', '${');
        const inner = scanJs(src, i + 2, opts, true, depth + 1);
        out += inner.html;
        i = inner.end;
        if (src[i] === '}') { out += span('interp', '}'); i++; }
        chunk = i;
        continue;
      }
      i++;
    }
    i = Math.min(i, n);
    out += span('string', src.slice(chunk, i));
    return { html: out, end: i };
  }

  const TAG_CLASS = (name) => (/^[A-Z]|[.-]/.test(name) ? 'tag component' : 'tag');

  function scanJsx(src, start, opts, depth) {
    const memo = opts.memo || (opts.memo = new Map());
    const key = `${src.length}:${start}`;
    if (!memo.has(key)) memo.set(key, parseJsx(src, start, opts, depth));
    return memo.get(key);
  }

  function parseJsx(src, start, opts, depth) {
    if (depth > MAX_DEPTH) return null;
    if (opts.ts && at(/<\s*[A-Za-z_$][\w$]*\s*(?:,|extends\b|=)/y, src, start)) return null;
    let m = at(/<(?=>)|<([A-Za-z_$][\w$.:-]*)/y, src, start);
    if (!m) return null;
    const name = m[1] || '';
    let out = span('punct', '<') + (name ? span(TAG_CLASS(name), name) : '');
    let i = start + m[0].length;
    const n = src.length;

    for (;;) {
      if (i >= n) return { html: out, end: n };
      if ((m = at(/\s+/y, src, i))) { out += m[0]; i += m[0].length; continue; }
      if ((m = at(C_BLOCK[0], src, i) || at(C_LINE[0], src, i))) { out += span('comment', m[0]); i += m[0].length; continue; }
      if (src.startsWith('/>', i)) return { html: out + span('punct', '/>'), end: i + 2 };
      if (src[i] === '>') { out += span('punct', '>'); i++; break; }
      if (src[i] === '{') {
        const e = braceExpr(src, i, opts, depth);
        out += e.html; i = e.end; continue;
      }
      if ((m = at(/[A-Za-z_$][\w$:.-]*/y, src, i))) {
        out += span('attr', m[0]); i += m[0].length;
        if ((m = at(/\s*=\s*/y, src, i))) {
          out += span('operator', m[0]); i += m[0].length;
          if ((m = at(/"[^"]*"?|'[^']*'?/y, src, i))) { out += span('string', m[0]); i += m[0].length; }
          else if (src[i] === '{') { const e = braceExpr(src, i, opts, depth); out += e.html; i = e.end; }
        }
        continue;
      }
      if (opts.ts && (m = at(/<[\w$.,\s[\]|]{1,80}>/y, src, i))) { out += esc(m[0]); i += m[0].length; continue; }
      return null;
    }

    while (i < n) {
      if (src.startsWith('</', i)) {
        m = at(/<\/([\w$.:-]*)(\s*)(>?)/y, src, i);
        out += span('punct', '</') + (m[1] ? span(TAG_CLASS(m[1]), m[1]) : '') + m[2] + span('punct', m[3]);
        return { html: out, end: i + m[0].length };
      }
      if (src[i] === '{') { const e = braceExpr(src, i, opts, depth); out += e.html; i = e.end; continue; }
      if (src[i] === '<') {
        const child = scanJsx(src, i, opts, depth + 1);
        if (child) { out += child.html; i = child.end; continue; }
      }
      if ((m = at(/&(?:#\d+|#x[\da-fA-F]+|\w+);/y, src, i))) { out += span('entity', m[0]); i += m[0].length; continue; }
      m = at(/[^<{&]+|[\s\S]/y, src, i);
      out += esc(m[0]); i += m[0].length;
    }
    return { html: out, end: n };
  }

  function braceExpr(src, start, opts, depth) {
    const inner = scanJs(src, start + 1, opts, true, depth + 1);
    let out = span('interp', '{') + inner.html;
    let i = inner.end;
    if (src[i] === '}') { out += span('interp', '}'); i++; }
    return { html: out, end: i };
  }

  const js = (opts) => (src, depth = 0) => scanJs(src, 0, { ...opts }, false, depth).html;

  // ============================================================== CSS ====

  const CSS_WORDS = /-?(?:[A-Za-z_\u0080-\uFFFF]|\\.)(?:[\w\u0080-\uFFFF-]|\\.)*/y;

  function cssRules(flavor) {
    const scss = flavor === 'scss';
    const less = flavor === 'less';
    const common = [WS, C_BLOCK];
    if (scss || less) common.push(C_LINE);
    common.push(DQ, SQ);
    if (scss) common.push([/#\{[^{}\n]*\}?/y, 'interp']);
    if (less) common.push([/@\{[\w-]*\}?/y, 'interp']);
    common.push(
      [/url\(\s*(?!["'])[^)\n]*\)?/iy, 'string'],
      [/--[\w-]+/y, 'variable'],
      [scss ? /\$[\w-]+/y : less ? /@[\w-]+/y : /(?!)/y, 'variable'],
    );

    const selector = [...common,
      [/::?[A-Za-z-]+/y, 'pseudo'],
      [/\.(?:[\w-]|\\.)+/y, 'selector class'],
      [/%(?=[A-Za-z_-])[\w-]+/y, 'selector'],
      [/#(?:[\w-]|\\.)+/y, 'selector id'],
      [/\[[^\]\n]*\]?/y, 'attr'],
      [/\d+(?:\.\d+)?%?/y, 'number'],
      [/&/y, 'keyword'],
      [/[>+~*|]/y, 'operator'],
      [/(?:from|to)(?![\w-])/y, 'keyword'],
      [CSS_WORDS, 'tag'],
      PUNCT,
    ];

    const value = [...common,
      [/#[\da-fA-F]{3,8}(?![\w-])/y, 'number color'],
      [/!\s*[A-Za-z]+/y, 'keyword'],
      [/([+-]?(?:\d*\.)?\d+(?:[eE][+-]?\d+)?)(%|[A-Za-z]+)?/y, (m) => span('number', m[1]) + span('unit', m[2])],
      [/(?:and|or|not|only|in|through|from|to)(?![\w-(])/y, 'keyword'],
      [/[A-Za-z_-][\w-]*(?=\()/y, 'function'],
      [/[\w-]+(?=\s*:(?!:))/y, 'property'],
      [CSS_WORDS, 'value'],
      [/[+\-*/=<>]+/y, 'operator'],
      PUNCT, [/:/y, 'punct'],
    ];
    return { common, selector, value };
  }

  function cssStatementEnd(src, i, lineComments) {
    let parens = 0;
    const re = /\/\*[\s\S]*?(?:\*\/|$)|\/\/[^\n]*|"(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?|[#@]\{[^{}\n]*\}?|[(){};]/g;
    re.lastIndex = i;
    let m;
    while ((m = re.exec(src))) {
      const t = m[0];
      if (t[0] === '/' && t[1] === '/' && !lineComments) { re.lastIndex = m.index + 2; continue; }
      if (t === '(') parens++;
      else if (t === ')') parens--;
      else if ((t === '{' || t === '}' || (t === ';' && parens <= 0))) return { end: m.index, stop: t };
    }
    return { end: src.length, stop: '' };
  }

  function css(flavor) {
    const rules = cssRules(flavor);
    const lineComments = flavor === 'scss' || flavor === 'less';
    return function (src, depth = 0) {
      let out = '';
      let i = 0;
      const n = src.length;
      while (i < n) {
        let m = at(/\s+|\/\*[\s\S]*?(?:\*\/|$)/y, src, i) || (lineComments && at(C_LINE[0], src, i));
        if (m) { out += paint(m[0].trim() ? 'comment' : null, m[0]); i += m[0].length; continue; }
        if ('{};'.includes(src[i])) { out += span('punct', src[i]); i++; continue; }

        const { end, stop } = cssStatementEnd(src, i, lineComments);
        let chunk = src.slice(i, Math.max(end, i + 1));
        i += chunk.length;

        if ((m = /^@[\w-]+/.exec(chunk)) && !(flavor === 'less' && /^@[\w-]+\s*:/.test(chunk))) {
          out += span('atrule', m[0]) + run(chunk.slice(m[0].length), rules.value, depth);
        } else if (stop === '{' && !/^(?:--[\w-]+|[\w-]+)\s*:(?:\s|$)/.test(chunk)) {
          out += run(chunk, rules.selector, depth);
        } else if ((m = /^(\*?-{0,2}[\w-]+|\$[\w-]+|@[\w-]+)(\s*):/.exec(chunk))) {
          const cls = /^(\$|@|--)/.test(m[1]) ? 'variable' : 'property';
          out += span(cls, m[1]) + m[2] + span('punct', ':') + run(chunk.slice(m[0].length), rules.value, depth);
        } else if (/^[.#&]/.test(chunk)) {
          out += run(chunk, rules.selector, depth);
        } else {
          out += run(chunk, rules.value, depth);
        }
      }
      return out;
    };
  }

  function cssInline(src, depth) {
    const rules = cssRules('css');
    return run(src, [[/[\w-]+(?=\s*:)/y, 'property'], ...rules.value], depth);
  }

  // ================================= HTML / XML / Vue / Svelte / Astro ====

  const RAW_TAGS = words('script style textarea title');
  const ENTITY = /&(?:#\d+|#[xX][\da-fA-F]+|[A-Za-z][\w.-]*);/y;

  function embeddedLang(tag, attrs, mode) {
    const lang = (/\blang\s*=\s*["']?([\w-]+)/i.exec(attrs) || [])[1];
    if (tag === 'style') return /^(scss|sass)$/i.test(lang) ? 'scss' : /^less$/i.test(lang) ? 'less' : 'css';
    if (tag !== 'script') return null;
    const type = (/\btype\s*=\s*["']?([\w/+.-]+)/i.exec(attrs) || [])[1] || '';
    if (/json|importmap/i.test(type)) return 'json';
    if (/template|x-handlebars/i.test(type)) return 'html';
    if (/^tsx$/i.test(lang)) return 'tsx';
    if (/^ts|typescript/i.test(lang || type)) return 'typescript';
    return mode === 'html' || mode === 'vue' ? 'javascript' : 'typescript';
  }

  function markup(mode) {
    const framework = mode === 'vue' || mode === 'svelte' || mode === 'astro';
    const braces = mode === 'svelte' || mode === 'astro';

    return function (src, depth = 0) {
      if (depth > MAX_DEPTH) return esc(src);
      let out = '';
      let i = 0;
      const n = src.length;
      const jsOpts = () => ({ ts: framework, jsx: mode === 'astro' });
      let m;

      if (mode === 'astro' && (m = /^(\s*)(---)([\s\S]*?)(\n---|$)/.exec(src))) {
        out += m[1] + span('meta', m[2]) + LANGS.typescript(m[3], depth + 1) + span('meta', m[4]);
        i = m[0].length;
      }

      const mustache = () => {
        const open = at(/\{[#/:@]?(?:if|each|await|then|catch|else|key|snippet|html|debug|const|render)?\b|\{/y, src, i)[0];
        const inner = scanJs(src, i + open.length, jsOpts(), true, depth + 1);
        let h = span(open.length > 1 ? 'keyword' : 'interp', open) + inner.html;
        i = inner.end;
        if (src[i] === '}') { h += span(open.length > 1 ? 'keyword' : 'interp', '}'); i++; }
        return h;
      };

      while (i < n) {
        if ((m = at(/<!--[\s\S]*?(?:-->|$)/y, src, i))) { out += span('comment', m[0]); i += m[0].length; continue; }
        if ((m = at(/<!\[CDATA\[[\s\S]*?(?:\]\]>|$)/y, src, i))) { out += span('cdata', m[0]); i += m[0].length; continue; }
        if ((m = at(/<![A-Za-z][^>]*>?|<\?[\s\S]*?(?:\?>|$)/y, src, i))) { out += span('meta', m[0]); i += m[0].length; continue; }

        if ((m = at(/(<\/?)([A-Za-z][\w:.-]*)/y, src, i))) {
          const closing = m[1] === '</';
          const tag = m[2];
          out += span('punct', m[1]) + span(TAG_CLASS(tag), tag);
          i += m[0].length;
          const attrStart = i;
          let selfClosed = false;

          while (i < n) {
            if ((m = at(/\s+/y, src, i))) { out += m[0]; i += m[0].length; continue; }
            if (src[i] === '>') { out += span('punct', '>'); i++; break; }
            if (src.startsWith('/>', i)) { out += span('punct', '/>'); i += 2; selfClosed = true; break; }
            if (src[i] === '<') break;
            if (braces && src[i] === '{') { out += mustache(); continue; }
            if (!(m = at(/[^\s=<>"'/{]+|\{[^}\n]*\}/y, src, i))) { out += esc(src[i]); i++; continue; }

            const name = m[0];
            const directive = (framework && /^(v-|[:@#])/.test(name)) ||
              /^(\*|\[|\()/.test(name) ||
              ((mode === 'svelte' || mode === 'astro') && /^(on|bind|use|class|style|transition|in|out|animate|let|client|set|is):/.test(name));
            out += span(directive ? 'directive' : 'attr', name);
            i += name.length;

            if (!(m = at(/\s*=\s*/y, src, i))) continue;
            out += span('operator', m[0]);
            i += m[0].length;
            const script = (directive && !/^(#|v-slot)/.test(name)) || /^on[a-z]+$/i.test(name);

            if (src[i] === '"' || src[i] === "'") {
              const q = src[i];
              let end = src.indexOf(q, i + 1);
              const closed = end >= 0;
              if (!closed) end = n;
              const value = src.slice(i + 1, end);
              out += span('string', q);
              if (script) out += scanJs(value, 0, jsOpts(), false, depth + 1).html;
              else if (name.toLowerCase() === 'style') out += cssInline(value, depth + 1);
              else {
                const parts = [[ENTITY, 'entity'], [/[^&{]+|[&{]/y, 'string']];
                if (braces) parts.unshift([/\{/y, (mm, s, j, d) => {
                  const e = braceExpr(s, j, jsOpts(), d + 1);
                  return { html: e.html, end: e.end };
                }]);
                out += run(value, parts, depth + 1);
              }
              if (closed) out += span('string', q);
              i = closed ? end + 1 : n;
            } else if (braces && src[i] === '{') {
              out += mustache();
            } else if ((m = at(/[^\s>"'`=<]+/y, src, i))) {
              out += span('string', m[0]);
              i += m[0].length;
            }
          }

          const lower = tag.toLowerCase();
          if (!closing && !selfClosed && RAW_TAGS.has(lower) && mode !== 'xml' && src[i - 1] === '>') {
            const close = new RegExp(`</${lower}(?=[\\s/>]|$)`, 'gi');
            close.lastIndex = i;
            const found = close.exec(src);
            const end = found ? found.index : n;
            const body = src.slice(i, end);
            const lang = embeddedLang(lower, src.slice(attrStart, i), mode);
            out += lang ? LANGS[lang](body, depth + 1) : run(body, [[ENTITY, 'entity']], depth + 1);
            i = end;
          }
          continue;
        }

        if ((m = at(ENTITY, src, i))) { out += span('entity', m[0]); i += m[0].length; continue; }

        if (mode === 'vue' && src.startsWith('{{', i)) {
          let end = src.indexOf('}}', i + 2);
          if (end < 0) end = n;
          out += span('interp', '{{') + scanJs(src.slice(i + 2, end), 0, jsOpts(), false, depth + 1).html;
          if (end < n) out += span('interp', '}}');
          i = Math.min(end + 2, n);
          continue;
        }
        if (braces && src[i] === '{') { out += mustache(); continue; }

        m = at(/[^<&{]+|[\s\S]/y, src, i);
        out += esc(m[0]);
        i += m[0].length;
      }
      return out;
    };
  }

  // ====================================================== Data formats ====

  const json = (src, depth) => run(src, [
    WS, C_LINE, C_BLOCK,
    [/"(?:\\[\s\S]|[^"\\\n])*"(?=\s*:)/y, 'key'],
    DQ, SQ,
    [/-?(?:\d+(?:\.\d+)?)(?:[eE][+-]?\d+)?/y, 'number'],
    [/(?:true|false|null)\b/y, 'literal'],
    [/[A-Za-z_$][\w$]*(?=\s*:)/y, 'key'],
    [/[A-Za-z_$][\w$]*/y, null],
    PUNCT, [/:/y, 'punct'],
  ], depth);

  const YAML_VALUE = [
    [/[ \t]+/y, null],
    [/(?<![^\s[{,])#.*/y, 'comment'],
    [/"(?:\\.|[^"\\])*"(?=\s*:)|'(?:''|[^'])*'(?=\s*:)/y, 'key'],
    [/"(?:\\.|[^"\\])*"?|'(?:''|[^'])*'?/y, 'string'],
    [/[&*][^\s,[\]{}]+/y, 'variable'],
    [/![^\s,[\]{}]*/y, 'type'],
    [/(?:true|false|null|yes|no|on|off|~)(?=\s*(?:$|[,\]}]|#))/iy, 'literal'],
    [/[-+]?(?:0x[\da-fA-F]+|\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)(?=\s*(?:$|[,\]}]|\s#))/y, 'number'],
    [/[\w.-]+(?=\s*:(?:\s|$))/y, 'key'],
    [/[[\]{},:]/y, 'punct'],
    [/[^\s,[\]{}:#"']+/y, null],
  ];

  function yaml(src, depth) {
    let block = -1;
    return src.split('\n').map((line) => {
      const indent = line.length - line.trimStart().length;
      if (block >= 0) {
        if (!line.trim() || indent > block) return span('string', line);
        block = -1;
      }
      if (/^(---|\.\.\.)(\s|$)/.test(line)) return span('punct', line.slice(0, 3)) + run(line.slice(3), YAML_VALUE, depth);
      const head = /^(\s*(?:-(?:\s+|$))*)/.exec(line)[1];
      let out = head.replace(/-/g, '<span class="tok-punct">-</span>');
      let rest = line.slice(head.length);
      const key = /^("(?:\\.|[^"\\])*"|'(?:''|[^'])*'|[^\s#'"{[&*!|>][^#]*?)(\s*)(:)(?=\s|$)/.exec(rest);
      if (key) {
        out += span('key', key[1]) + key[2] + span('punct', ':');
        rest = rest.slice(key[0].length);
      }
      const scalar = /^(\s*)([|>][+\-\d]*)(\s*(?:#.*)?)$/.exec(rest);
      if (scalar) {
        block = indent;
        return out + scalar[1] + span('operator', scalar[2]) + run(scalar[3], YAML_VALUE, depth);
      }
      return out + run(rest, YAML_VALUE, depth);
    }).join('\n');
  }

  const toml = (src, depth) => run(src, [
    WS,
    [/(?<![^\s,\]}"'])[#;].*/y, 'comment'],
    [/^\[{1,2}[^\]\n]*\]{0,2}/my, 'selector'],
    [/"""[\s\S]*?(?:"""|$)|'''[\s\S]*?(?:'''|$)/y, 'string'],
    [/(?:[\w.-]+|"[^"\n]*")(?=[ \t]*=)/y, 'key'],
    DQ, SQ,
    [/\$\{[^}\n]*\}?/y, 'variable'],
    [/\d{4}-\d\d-\d\d(?:[T ][\d:.]+(?:Z|[+-]\d\d:\d\d)?)?/y, 'number'],
    [/(?:true|false)\b/y, 'literal'],
    [/[+-]?\d[\d_]*(?:\.\d+)?(?![\w.])/y, 'number'],
    [/[\w./:-]+/y, null],
    [/=/y, 'operator'], PUNCT,
  ], depth);

  // ============================================================= Shell ====

  const SH_KEYWORDS = words('if then else elif fi for while until do done case esac in function select return break continue exit local readonly declare export unset source set shift trap');

  const SH_COMMANDS = words(`
    npm npx yarn pnpm node deno bun git cd mkdir rmdir curl wget echo printf sudo docker podman
    kubectl wrangler fly rm cp mv ls cat touch chmod chown apt apt-get brew dnf yum pacman pip pip3
    python python3 deployctl ng nuxi composer php cargo go rustc java javac mvn gradle make cmake
    grep sed awk find xargs tar zip unzip ssh scp rsync systemctl service kill ps head tail sort uniq
    wc tee env which test read eval exec psql mysql mongosh redis-cli gh vercel netlify
    pnpm yarn npm npx`);

  function scanShell(src, start, closer, depth) {
    let out = '';
    let i = start;
    let command = true;
    let parens = 0;
    const heredocs = [];
    let tool = false;
    const n = src.length;
    const emit = (cls, text) => { out += paint(cls, text); i += text.length; };
    let m;

    const variable = () => {
      if (src.startsWith('$(', i) && depth < MAX_DEPTH) {
        out += span('interp', '$(');
        const inner = scanShell(src, i + 2, ')', depth + 1);
        out += inner.html;
        i = inner.end;
        if (src[i] === ')') emit('interp', ')');
        return true;
      }
      const v = at(/\$\{[^}\n]*\}?|\$(?:[A-Za-z_]\w*|[\d@*#?$!-])/y, src, i);
      if (v) emit('variable', v[0]);
      return !!v;
    };

    while (i < n) {
      const c = src[i];
      if (c === '\n') {
        emit(null, c);
        command = true;
        tool = false;
        while (heredocs.length && i < n) {
          const tag = heredocs.shift();
          const end = new RegExp(`^[\\t ]*${tag}[\\t ]*$`, 'gm');
          end.lastIndex = i;
          const found = end.exec(src);
          emit('string', src.slice(i, found ? found.index : n));
          if (found) { emit('meta', found[0]); if (src[i] === '\n') emit(null, '\n'); }
        }
        continue;
      }
      if ((m = at(/[ \t\r]+|\\\r?\n/y, src, i))) { emit(null, m[0]); continue; }
      if (command && (i === 0 || src[i - 1] === '\n') && (m = at(/[$>](?= )/y, src, i))) { emit('prompt', m[0]); continue; }
      if (c === '#' && (i === 0 || /[\s;(|&]/.test(src[i - 1]))) { emit('comment', at(HASH_LINE[0], src, i)[0]); continue; }
      if (closer === ')' && c === ')' && parens === 0) break;
      if ((m = at(/<<-?[ \t]*(["']?)([A-Za-z_]\w*)\1/y, src, i))) { heredocs.push(m[2]); emit('operator', m[0]); continue; }
      if (c === "'") { emit('string', at(/'[^']*'?/y, src, i)[0]); command = false; continue; }
      if (c === '"') {
        emit('string', c);
        while (i < n && src[i] !== '"') {
          if (src[i] === '$' && variable()) continue;
          emit('string', at(/(?:\\[\s\S]|[^"\\$])+|[\s\S]/y, src, i)[0]);
        }
        if (src[i] === '"') emit('string', '"');
        command = false;
        continue;
      }
      if (c === '$' && variable()) { command = false; continue; }
      if ((m = at(/&&|\|\||;;|[|;&]/y, src, i))) { emit('operator', m[0]); command = true; continue; }
      if (c === '(' || c === ')') { parens += c === '(' ? 1 : -1; emit('punct', c); command = true; continue; }
      if ((m = at(/\d*[<>]{1,2}&?\d*/y, src, i))) { emit('operator', m[0]); continue; }
      if (command && (m = at(/[A-Za-z_]\w*(?=\+?=)/y, src, i))) {
        emit('variable', m[0]);
        emit('operator', at(/\+?=/y, src, i)[0]);
        command = false;
        continue;
      }
      if ((m = at(/--?[A-Za-z][\w-]*/y, src, i)) && /[\s=(]|^$/.test(src[i - 1] || '')) { emit('attr', m[0]); command = false; continue; }
      if ((m = at(/[^\s"'$|&;()<>\\]+|\\[\s\S]|[\s\S]/y, src, i))) {
        const word = m[0];
        if (SH_KEYWORDS.has(word) && (command || word === 'in')) {
          emit('keyword', word);
          command = /^(then|else|do|if|elif|while|until)$/.test(word);
        } else if (command && (SH_COMMANDS.has(word) || /^[\w./-]+$/.test(word))) {
          emit('function', word);
          tool = /^(?:npm|npx|yarn|pnpm|bun|deno|git|docker|kubectl|cargo|go|pip|pip3|apt|apt-get|brew|gh|wrangler|vercel|netlify|fly|systemctl)$/.test(word);
          command = word === 'sudo' || word === 'xargs';
        } else {
          emit(/^\d+$/.test(word) ? 'number' : tool && /^[a-z][\w:-]*$/.test(word) ? 'builtin' : null, word);
          tool = false;
          command = false;
        }
      }
    }
    return { html: out, end: i };
  }

  const bash = (src, depth = 0) => scanShell(src, 0, '', depth).html;

  const DOCKER = /^[ \t]*(FROM|RUN|CMD|LABEL|MAINTAINER|EXPOSE|ENV|ADD|COPY|ENTRYPOINT|VOLUME|USER|WORKDIR|ARG|ONBUILD|STOPSIGNAL|HEALTHCHECK|SHELL)(?=\s|$)/i;

  function dockerfile(src, depth) {
    const rules = [
      WS, [/(?<![^\s])#.*/y, 'comment'], DQ, SQ,
      [/\$\{[^}\n]*\}?|\$\w+/y, 'variable'],
      [/--[\w-]+/y, 'attr'],
      [/(?:AS|CMD|NONE)(?![\w-])/iy, 'keyword'],
      [/\d+(?![\w.-])/y, 'number'],
      [/[\w./:@-]+/y, null],
      [/[[\],=\\]/y, 'punct'],
    ];
    const lines = src.split('\n');
    const out = [];
    for (let i = 0; i < lines.length; i++) {
      const m = DOCKER.exec(lines[i]);
      if (!m) { out.push(run(lines[i], rules, depth)); continue; }
      const lead = m[0].slice(0, m[0].length - m[1].length);
      let body = lines[i].slice(m[0].length);
      while (/\\\s*$/.test(lines[i]) && i + 1 < lines.length) body += '\n' + lines[++i];
      const isShell = m[1].toUpperCase() === 'RUN' && !/^\s*\[/.test(body);
      out.push(lead + span('keyword', m[1]) + (isShell ? bash(body, depth + 1) : run(body, rules, depth)));
    }
    return out.join('\n');
  }

  // ================================================ General languages ====

  function language(spec) {
    const keywords = words(spec.keywords);
    const literals = words(spec.literals || 'true false null');
    const types = words(spec.types || '_');
    const builtins = words(spec.builtins || '_');

    const identifier = [spec.ident || /[A-Za-z_]\w*/y, (m, src, i) => {
      const w = m[0];
      const key = spec.ignoreCase ? w.toLowerCase() : w;
      const before = src.slice(Math.max(0, i - 200), i);
      const member = /(?:[^.]\.|->|::)$/.test(before);
      const call = at(/[ \t]*\(/y, src, i + w.length);
      let cls = null;
      if (!member && (w === 'self' || w === 'this' || w === 'cls')) cls = 'this';
      else if (!member && !keywords.has(key) && !types.has(key) && !literals.has(key) &&
        /\b(?:def|fn|func|fun|function)\b[^(){}\n]*\((?:[^()\n]*,)?\s*(?:\*{1,2}|&|mut\s+)?$/.test(before)) cls = 'param';
      else if (!member && literals.has(key)) cls = 'literal';
      else if (!member && keywords.has(key)) cls = 'keyword';
      else if (/\b(?:class|struct|interface|enum|trait|record|protocol|object|extends|implements|new|impl|module)\s+$/.test(before)) cls = 'type';
      else if (/\b(?:def|func|fn|fun|function)\s+$/.test(before)) cls = 'function';
      else if (!member && types.has(key)) cls = 'type';
      else if (call) cls = 'function';
      else if (!member && builtins.has(key)) cls = 'builtin';
      else if (/^[A-Z][A-Z\d_]+$/.test(w)) cls = 'constant';
      else if (/^[A-Z]/.test(w) && !spec.ignoreCase) cls = 'type';
      else if (member) cls = 'property';
      return paint(cls, w);
    }];

    const rules = [
      ...(spec.first || []),
      WS,
      ...(spec.comments || [C_LINE, C_BLOCK]),
      ...(spec.strings || [DQ, SQ]),
      ...(spec.extra || []),
      identifier, NUMBER, OPERATOR, PUNCT,
    ];
    return (src, depth = 0) => run(src, rules, depth);
  }

  function interpolated(re, hole, inner) {
    return [re, (m, src, i, depth) => {
      let out = '';
      let last = 0;
      const s = m[0];
      s.replace(hole, (found, offset) => {
        const open = /^(?:\$\{|#\{|\{\$|\{)/.exec(found);
        if (!open) return found;
        const closed = found.endsWith('}');
        const body = found.slice(open[0].length, closed ? -1 : undefined);
        out += span('string', s.slice(last, offset)) + span('interp', open[0]) +
          (depth < MAX_DEPTH ? inner()(body, depth + 1) : esc(body)) +
          (closed ? span('interp', '}') : '');
        last = offset + found.length;
        return found;
      });
      return out + span('string', s.slice(last));
    }];
  }

  const PREPROCESSOR = [/^[ \t]*#[ \t]*[A-Za-z]+(?:[ \t]+<[^>\n]*>)?/my, 'meta'];
  const ANNOTATION = [/@[A-Za-z_][\w.]*/y, 'decorator'];
  const TRIPLE = [/"""[\s\S]*?(?:"""|$)/y, 'string'];
  const BACKTICK = [/`[^`]*`?/y, 'string'];
  const CHAR = [/'(?:\\(?:u\{?[\da-fA-F]+\}?|x[\da-fA-F]+|.)|[^'\\\n])'/y, 'string'];

  const python = language({
    keywords: 'and as assert async await break class continue def del elif else except finally for from global if import in is lambda nonlocal not or pass raise return try while with yield',
    literals: 'True False None',
    types: 'int float str bool bytes list dict set tuple object complex frozenset',
    builtins: 'print len range enumerate zip map filter sorted reversed sum min max abs open input isinstance issubclass type super self cls getattr setattr hasattr iter next any all round format repr id hash vars property staticmethod classmethod Exception ValueError TypeError KeyError',
    comments: [HASH_LINE],
    strings: [
      interpolated(/(?:[fF][rR]?|[rR][fF])(?:"""[\s\S]*?(?:"""|$)|'''[\s\S]*?(?:'''|$)|"(?:\\[\s\S]|[^"\\\n])*"?|'(?:\\[\s\S]|[^'\\\n])*'?)/y,
        /\{\{|\}\}|\{(?:[^{}]|\{[^{}]*\})*\}?/g, () => python),
      [/(?:[rR][bB]?|[bB][rR]?|[uU])?(?:"""[\s\S]*?(?:"""|$)|'''[\s\S]*?(?:'''|$)|"(?:\\[\s\S]|[^"\\\n])*"?|'(?:\\[\s\S]|[^'\\\n])*'?)/y, 'string'],
    ],
    extra: [
      [/(?<=^[ \t]*)@[\w.]+/my, 'decorator'],
      [/(?<=^[ \t]*)(?:match|case)(?=[ \t]+[^=.([\s][^\n]*:)/my, 'keyword'],
    ],
  });

  const java = language({
    keywords: 'abstract assert break case catch class const continue default do else enum extends final finally for goto if implements import instanceof interface native new package permits private protected public record return sealed static strictfp super switch synchronized this throw throws transient try var volatile while yield',
    types: 'boolean byte char double float int long short void String Integer Object',
    strings: [TRIPLE, DQ, CHAR], extra: [ANNOTATION],
  });

  const CPP_STRINGS = [
    [/(?:u8|[uUL])?R"([^()\\\s]{0,16})\([\s\S]*?(?:\)\1"|$)/y, 'string'], DQ, CHAR,
  ];

  const C_WORDS = 'auto break case const continue default do else enum extern for goto if inline register restrict return sizeof static struct switch typedef union volatile while _Atomic _Bool _Generic _Static_assert';
  const C_TYPES = 'char double float int long short signed unsigned void size_t ssize_t bool int8_t int16_t int32_t int64_t uint8_t uint16_t uint32_t uint64_t FILE wchar_t';

  const c = language({ keywords: C_WORDS, types: C_TYPES, literals: 'true false NULL', strings: CPP_STRINGS, extra: [PREPROCESSOR] });

  const cpp = language({
    keywords: C_WORDS + ' alignas alignof catch class concept consteval constexpr constinit const_cast co_await co_return co_yield decltype delete dynamic_cast explicit export final friend mutable namespace new noexcept operator override private protected public reinterpret_cast requires static_assert static_cast template this thread_local throw try typeid typename using virtual',
    types: C_TYPES + ' string vector map set unique_ptr shared_ptr optional',
    literals: 'true false NULL nullptr',
    builtins: 'std cout cin cerr endl',
    strings: CPP_STRINGS, extra: [PREPROCESSOR],
  });

  const csharp = language({
    keywords: 'abstract add as async await base break case catch checked class const continue default delegate do else enum event explicit extern finally fixed for foreach from get global goto group if implicit in init interface internal into is join let lock namespace new operator orderby out override params partial private protected public readonly record ref remove required return sealed select set sizeof stackalloc static struct switch this throw try typeof unchecked unsafe using value var virtual volatile when where while with yield',
    types: 'bool byte sbyte char decimal double dynamic float int uint long ulong nint object short ushort string void',
    strings: [
      [/\$*"""[\s\S]*?(?:"""|$)/y, 'string'],
      interpolated(/(?:\$@|@\$)"(?:""|[^"])*"?|\$"(?:\\.|[^"\\\n])*"?/y, /\{\{|\}\}|\{(?:[^{}]|\{[^{}]*\})*\}?/g, () => csharp),
      [/@"(?:""|[^"])*"?/y, 'string'], DQ, CHAR,
    ],
    extra: [PREPROCESSOR, [/(?<=^[ \t]*)\[[A-Z]\w*(?:\([^\n\]]*\))?\]/my, 'decorator']],
  });

  const go = language({
    keywords: 'break case chan const continue default defer else fallthrough for func go goto if import interface map package range return select struct switch type var',
    types: 'any bool byte comparable complex64 complex128 error float32 float64 int int8 int16 int32 int64 rune string uint uint8 uint16 uint32 uint64 uintptr',
    literals: 'true false nil iota',
    builtins: 'append cap clear close copy delete len make max min new panic print println recover',
    strings: [DQ, CHAR, BACKTICK],
  });

  const rust = language({
    keywords: 'as async await break const continue crate dyn else enum extern fn for if impl in let loop match mod move mut pub ref return self Self static struct super trait type unsafe use where while union',
    types: 'i8 i16 i32 i64 i128 isize u8 u16 u32 u64 u128 usize f32 f64 bool char str String Vec Option Result Box',
    literals: 'true false None Some Ok Err',
    comments: [C_LINE, [/\/\*/y, (m, src, i) => {
      const re = /\/\*|\*\//g;
      re.lastIndex = i;
      let depth = 0;
      let t;
      while ((t = re.exec(src))) {
        depth += t[0] === '/*' ? 1 : -1;
        if (!depth) return { html: span('comment', src.slice(i, re.lastIndex)), end: re.lastIndex };
      }
      return { html: span('comment', src.slice(i)), end: src.length };
    }]],
    strings: [
      [/b?r(#{0,8})"[\s\S]*?(?:"\1|$)/y, 'string'],
      [/b?"(?:\\[\s\S]|[^"\\])*"?/y, 'string'],
      [/b?'(?:\\(?:u\{[\da-fA-F]+\}|x[\da-fA-F]{2}|.)|[^'\\\n])'/y, 'string'],
      [/'[A-Za-z_]\w*/y, 'variable'],
    ],
    extra: [
      [/#!?\[(?:[^\]\n"]|"[^"\n]*")*\]?/y, 'decorator'],
      [/[A-Za-z_]\w*!(?!=)/y, 'function macro'],
    ],
  });

  const swift = language({
    keywords: 'actor as associatedtype async await break case catch class continue default defer deinit do else enum extension fallthrough fileprivate final for func guard if import in init inout internal is lazy let mutating open operator override private protocol public repeat rethrows return self Self some static struct subscript super switch throw throws try typealias var weak where while',
    types: 'Int Double Float Bool String Character Array Dictionary Set Optional Void Any',
    literals: 'true false nil',
    strings: [TRIPLE, DQ], extra: [ANNOTATION, PREPROCESSOR],
  });

  const kotlin = language({
    keywords: 'abstract actual as break by catch class companion const constructor continue crossinline data do else enum expect external final finally for fun get if import in infix init inline inner interface internal is lateinit noinline object open operator out override package private protected public reified return sealed set super suspend tailrec this throw try typealias val var vararg when where while',
    types: 'Any Boolean Byte Char Double Float Int Long Nothing Short String Unit List Map Set',
    strings: [
      interpolated(/"""[\s\S]*?(?:"""|$)|"(?:\\.|\$\{[^{}\n]*\}|[^"\\\n])*"?/y, /\\.|\$\{[^{}]*\}?/g, () => kotlin),
      CHAR,
    ],
    extra: [ANNOTATION],
  });

  const dart = language({
    keywords: 'abstract as assert async await base break case catch class const continue covariant default deferred do dynamic else enum export extends extension external factory final finally for get hide if implements import in interface is late library mixin new on operator part required rethrow return sealed set show static super switch sync this throw try typedef var when while with yield',
    types: 'int double num bool String List Map Set Object Future Stream void',
    strings: [TRIPLE, [/r?'''[\s\S]*?(?:'''|$)|r"[^"\n]*"?|r'[^'\n]*'?/y, 'string'], DQ, SQ],
    extra: [ANNOTATION],
  });

  const PHP_WORDS = 'abstract and array as break callable case catch class clone const continue declare default do echo else elseif empty enddeclare endfor endforeach endif endswitch endwhile enum eval exit extends final finally fn for foreach function global goto if implements include include_once instanceof insteadof interface isset list match namespace new or print private protected public readonly require require_once return static switch throw trait try unset use var while xor yield';

  const phpCode = language({
    keywords: PHP_WORDS,
    types: 'int float bool string object mixed void iterable never self parent',
    ignoreCase: true,
    first: [[/<\?(?:php\b|=)?|\?>/y, 'meta']],
    comments: [[/(?:\/\/|#(?!\[))(?:(?!\?>)[^\n])*/y, 'comment'], C_BLOCK],
    strings: [
      [/<<<[ \t]*(["']?)([A-Za-z_]\w*)\1[\s\S]*?(?:\n[ \t]*\2\b|$)/y, 'string'],
      interpolated(/"(?:\\[\s\S]|[^"\\])*"?/y, /\\.|\{\$[^{}]*\}?|\$\{[^{}]*\}?/g, () => phpCode),
      SQ,
    ],
    extra: [[/\$+[A-Za-z_]\w*/y, 'variable'], [/#\[[^\]\n]*\]?/y, 'decorator']],
  });

  function php(src, depth = 0) {
    if (!/<\?(?:php|=)/.test(src)) return phpCode(src, depth);
    let out = '';
    let i = 0;
    const html = markup('html');
    const close = /\/\*[\s\S]*?(?:\*\/|$)|"(?:\\[\s\S]|[^"\\])*"?|'(?:\\[\s\S]|[^'\\])*'?|\?>/g;
    while (i < src.length) {
      let open = src.indexOf('<?', i);
      if (open < 0) open = src.length;
      out += html(src.slice(i, open), depth + 1);
      if (open >= src.length) break;
      close.lastIndex = open + 2;
      let m;
      while ((m = close.exec(src)) && m[0] !== '?>') { /* skip */ }
      i = m ? close.lastIndex : src.length;
      out += phpCode(src.slice(open, i), depth + 1);
    }
    return out;
  }

  const ruby = language({
    keywords: 'alias and begin break case class def defined do else elsif end ensure for if in module next not or redo rescue retry return self super then undef unless until when while yield',
    literals: 'true false nil',
    builtins: 'puts print p require require_relative include extend attr_reader attr_writer attr_accessor raise lambda proc loop new',
    ident: /[A-Za-z_]\w*[?!]?(?!=)|[A-Za-z_]\w*/y,
    comments: [
      [/(?<![^\n])=begin[\s\S]*?(?:\n=end[^\n]*|$)/y, 'comment'], HASH_LINE,
    ],
    strings: [
      interpolated(/"(?:\\[\s\S]|#\{[^{}]*\}|[^"\\])*"?/y, /\\.|#\{[^{}]*\}?/g, () => ruby),
      SQ, BACKTICK,
      [/<<[~-]?(["']?)([A-Z_]\w*)\1[\s\S]*?(?:\n[ \t]*\2\b|$)/y, 'string'],
      [/%[qQwWiI]?(?:\[[^\]]*\]?|\([^)]*\)?|\{[^}]*\}?)/y, 'string'],
      [/(?<=(?:^|[=(,~!&|?:{;[])[ \t]*)\/(?![\s*])(?:\\.|[^/\\\n])+\/[imxo]*/my, 'regex'],
    ],
    extra: [
      [/@@?[A-Za-z_]\w*|\$[A-Za-z_]\w*/y, 'variable'],
      [/(?<!:):[A-Za-z_]\w*[?!]?|[A-Za-z_]\w*:(?!:)/y, 'constant symbol'],
    ],
  });

  const SQL_WORDS = `add all alter and any as asc begin between by case cascade check column commit
    conflict constraint create cross cursor database declare default delete desc distinct do drop
    each else elsif end except exists explain fetch for foreign from full function grant group having
    if ilike in index inner insert intersect into is join key lateral left like limit loop materialized
    merge natural not nulls of offset on only or order outer over partition primary procedure recursive
    references rename replace returning returns revoke right rollback row rows savepoint schema select
    set table temp temporary then to transaction trigger truncate union unique update upsert using
    values view when where window with language plpgsql`;

  const sql = language({
    keywords: SQL_WORDS,
    types: 'bigint bigserial binary bit blob boolean bytea char date datetime decimal double float int integer interval json jsonb money numeric precision real serial smallint text time timestamp timestamptz uuid varchar xml',
    builtins: 'count sum avg min max coalesce nullif now lower upper length substring trim round cast concat row_number rank dense_rank lag lead unixepoch strftime current_timestamp current_date',
    literals: 'true false null unknown',
    ignoreCase: true,
    comments: [[/--[^\n]*/y, 'comment'], C_BLOCK],
    strings: [
      [/'(?:''|\\.|[^'\\])*'?/y, 'string'],
      [/"(?:""|[^"])*"?|`[^`]*`?/y, 'property'],
      [/\$([A-Za-z_]*)\$[\s\S]*?(?:\$\1\$|$)/y, 'string'],
    ],
    extra: [[/\$\d+|(?<!:):[A-Za-z_]\w*|@@?\w+|\?/y, 'variable']],
  });

  const graphql = language({
    keywords: 'query mutation subscription fragment on type interface union enum input scalar schema extend implements directive repeatable',
    types: 'Int Float String Boolean ID',
    comments: [HASH_LINE],
    strings: [TRIPLE, DQ],
    extra: [
      [/\$[A-Za-z_]\w*/y, 'variable'],
      [/@[A-Za-z_]\w*/y, 'decorator'],
      [/[A-Za-z_]\w*(?=\s*:)/y, 'property'],
      [/\.\.\./y, 'operator'],
    ],
  });

  const prisma = language({
    keywords: 'model enum datasource generator type view',
    types: 'String Int BigInt Boolean DateTime Bytes Float Decimal Json Unsupported',
    strings: [DQ],
    extra: [
      [/@@?[A-Za-z_][\w.]*/y, 'attr'],
      [/(?<=^[ \t]*)(?!(?:model|enum|datasource|generator|type|view)\b)[A-Za-z_]\w*(?=[ \t]*=|[ \t]+[A-Z])/my, 'property'],
      [/[A-Za-z_]\w*(?=\s*:)/y, 'key'],
    ],
  });

  const nginx = (src, depth) => run(src, [
    WS, HASH_LINE, DQ, SQ,
    [/\$\w+|\$\{\w+\}/y, 'variable'],
    [/(?<=(?:^|[{};])[ \t]*)[A-Za-z_]\w*/my, 'keyword'],
    [/\d+[kKmMgGsSdhw]?(?![\w.])/y, 'number'],
    [/(?:on|off)(?![\w.-])/y, 'literal'],
    [/[^\s{};$"'#]+/y, null],
    PUNCT,
  ], depth);

  const lua = language({
    keywords: 'and break do else elseif end for function goto if in local not or repeat return then until while',
    literals: 'true false nil',
    builtins: 'print pairs ipairs type tostring tonumber require pcall error assert select unpack setmetatable getmetatable string table math io os',
    comments: [[/--\[\[[\s\S]*?(?:\]\]|$)|--[^\n]*/y, 'comment']],
    strings: [[/\[\[[\s\S]*?(?:\]\]|$)/y, 'string'], DQ, SQ],
  });

  const powershell = language({
    keywords: 'begin break catch class continue data do dynamicparam else elseif end enum exit filter finally for foreach from function if in param process return switch throw trap try until using while',
    literals: '_',
    ignoreCase: true,
    comments: [[/<#[\s\S]*?(?:#>|$)/y, 'comment'], HASH_LINE],
    strings: [[/"(?:`[\s\S]|""|[^"`])*"?|'(?:''|[^'])*'?/y, 'string']],
    extra: [
      [/\$(?:true|false|null)\b/iy, 'literal'],
      [/\$\{[^}\n]*\}?|\$[\w:?]+/y, 'variable'],
      [/[A-Za-z]+-[A-Za-z]+/y, 'function'],
      [/(?<=\s)-[A-Za-z]+/y, 'attr'],
    ],
  });

  function http(src, depth = 0) {
    const lines = src.split('\n');
    const out = [];
    let i = 0;
    let type = '';
    let started = false;
    for (; i < lines.length; i++) {
      const line = lines[i];
      let m;
      if (!line.trim()) { out.push(line); if (started) { i++; break; } continue; }
      started = true;
      if ((m = /^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS)( +)(\S+)(.*)$/.exec(line))) {
        out.push(span('keyword', m[1]) + m[2] + span('link', m[3]) + span('meta', m[4]));
      } else if ((m = /^(HTTP\/[\d.]+)( +)(\d{3})(.*)$/.exec(line))) {
        out.push(span('meta', m[1]) + m[2] + span('number', m[3]) + span('function', m[4]));
      } else if ((m = /^([\w-]+)(:)(.*)$/.exec(line))) {
        if (/^content-type$/i.test(m[1])) type = m[3];
        out.push(span('property', m[1]) + span('punct', m[2]) + span('string', m[3]));
      } else out.push(esc(line));
    }
    if (i < lines.length) {
      const body = lines.slice(i).join('\n');
      const lang = /json/i.test(type) || /^\s*[{[]/.test(body) ? 'json'
        : /xml|html/i.test(type) ? 'html'
        : null;
      out.push(lang ? LANGS[lang](body, depth + 1) : esc(body));
    }
    return out.join('\n');
  }

  // ================================= Markdown / diff / text / diagrams ====

  function markdown(src, depth = 0) {
    const inline = [
      [/\\./y, null],
      [/(`+)(?:(?!\1)[^\n])*\1/y, 'string'],
      [/!?\[[^\]\n]*\]\([^)\n]*\)|!?\[[^\]\n]*\]\[[^\]\n]*\]/y, (m) => {
        const cut = m[0].indexOf('](') >= 0 ? m[0].indexOf('](') + 1 : m[0].indexOf('][') + 1;
        return span('property', m[0].slice(0, cut)) + span('link', m[0].slice(cut));
      }],
      [/\*\*(?:(?!\*\*)[^\n])+\*\*|(?<!\w)__(?:(?!__)[^\n])+__(?!\w)/y, 'strong'],
      [/\*(?![\s*])[^*\n]+\*|(?<!\w)_(?![\s_])[^_\n]+_(?!\w)/y, 'emphasis'],
      [/~~(?:(?!~~)[^\n])+~~/y, 'comment'],
      [/<https?:[^>\s]*>|https?:\/\/[^\s)<]+/y, 'link'],
      [/<!--[\s\S]*?(?:-->|$)/y, 'comment'],
      [/[A-Za-z0-9 ]+/y, null],
    ];
    const lines = src.split('\n');
    const out = [];
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      let m = /^(\s*)(`{3,}|~{3,})([ \t]*)([\w+#.-]*)(.*)$/.exec(line);
      if (m) {
        const [, pad, fence, gap, lang, rest] = m;
        out.push(pad + span('meta', fence) + gap + span('type', lang) + esc(rest));
        const body = [];
        const closes = (l) => l.trim().startsWith(fence) && !l.trim().replace(new RegExp(`^\\${fence[0]}+`), '');
        while (++i < lines.length && !closes(lines[i])) body.push(lines[i]);
        if (body.length) out.push(depth < MAX_DEPTH ? highlight(body.join('\n'), lang || 'text', depth + 1) : esc(body.join('\n')));
        if (i < lines.length) out.push(span('meta', lines[i]));
        continue;
      }
      if (/^\s{0,3}#{1,6}(\s|$)/.test(line)) out.push(span('heading', line));
      else if (/^\s{0,3}([-*_])(\s*\1){2,}\s*$/.test(line)) out.push(span('punct', line));
      else if ((m = /^(\s*)(>+|[-*+](?=\s)|\d+[.)](?=\s))(.*)$/.exec(line))) {
        out.push(m[1] + span('operator', m[2]) + run(m[3], inline, depth));
      } else out.push(run(line, inline, depth));
    }
    return out.join('\n');
  }

  const diff = (src) => src.split('\n').map((line) => {
    if (/^(diff |index |\+\+\+|---|new file|deleted file|rename )/.test(line)) return span('meta', line);
    if (line.startsWith('@@')) return span('atrule', line);
    if (line[0] === '+') return span('inserted', line);
    if (line[0] === '-') return span('deleted', line);
    return esc(line);
  }).join('\n');

  const text = (src, depth) => run(src, [
    [/[\u2500-\u257F]+/y, 'flow'],
    [/[\u2190-\u21FF\u25B2-\u25C5]+|<?[-=]{1,}>|<[-=]{1,}/y, 'arrow'],
    [/[^\u2500-\u257F\u2190-\u21FF\u25B2-\u25C5<=-]+/y, null],
  ], depth);

  // ======================================================== Registry ====

  const LANGS = {
    javascript: js({}), jsx: js({ jsx: true }), typescript: js({ ts: true }), tsx: js({ ts: true, jsx: true }),
    html: markup('html'), xml: markup('xml'), vue: markup('vue'), svelte: markup('svelte'), astro: markup('astro'),
    css: css('css'), scss: css('scss'), less: css('less'),
    json, yaml, toml, bash, dockerfile, python, java, c, cpp, csharp, go, rust, ruby, php,
    swift, kotlin, dart, sql, graphql, prisma, nginx, markdown, diff, text, lua, powershell, http,
  };

  const ALIASES = {
    js: 'javascript', mjs: 'javascript', cjs: 'javascript', node: 'javascript',
    ts: 'typescript', mts: 'typescript', cts: 'typescript',
    react: 'jsx', preact: 'jsx', solid: 'tsx', qwik: 'tsx',
    htm: 'html', xhtml: 'html', svg: 'xml', rss: 'xml', nuxt: 'vue', angular: 'html',
    sass: 'scss', jsonc: 'json', json5: 'json', yml: 'yaml', ini: 'toml', env: 'toml', dotenv: 'toml',
    sh: 'bash', shell: 'bash', zsh: 'bash', console: 'bash', terminal: 'bash',
    docker: 'dockerfile', py: 'python', python3: 'python', h: 'c', 'c++': 'cpp', cc: 'cpp', hpp: 'cpp',
    cs: 'csharp', 'c#': 'csharp', dotnet: 'csharp', golang: 'go', rs: 'rust', rb: 'ruby',
    kt: 'kotlin', kts: 'kotlin', postgres: 'sql', postgresql: 'sql', mysql: 'sql', sqlite: 'sql',
    ps1: 'powershell', pwsh: 'powershell', https: 'http', gql: 'graphql', md: 'markdown', mdx: 'markdown',
    patch: 'diff', txt: 'text', plaintext: 'text', plain: 'text',
  };

  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

  function resolve(lang) {
    const id = String(lang || '').trim().toLowerCase();
    const real = has(ALIASES, id) ? ALIASES[id] : id;
    return has(LANGS, real) ? real : null;
  }

  // ======================================================= Detection ====

  function detect(source) {
    const s = String(source).slice(0, 4000);
    const t = s.trim();
    if (!t) return 'text';
    const shebang = /^#!.*?\b(bash|sh|zsh|python3?|node|ruby|php)\b/.exec(t);
    if (shebang) return resolve(shebang[1]) || 'bash';
    if (/^<\?xml/i.test(t)) return 'xml';
    if (/^(?:(?:GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS) \S+ HTTP\/|HTTP\/[\d.]+ \d{3})/.test(t)) return 'http';
    if (/^<\?(php|=)/i.test(t) || /^[ \t]*<\?php\b/m.test(s)) return 'php';
    if (/^(diff --git |@@ -\d)/.test(t) || /^--- .*\n\+\+\+ /m.test(s)) return 'diff';
    if (/^---\r?\n[\s\S]*?\n---\s*\n\s*</.test(t)) return 'astro';

    const markupStart = t.replace(/^(?:<!--[\s\S]*?-->\s*)+/, '');
    if (markupStart[0] === '<') {
      if (/<template[\s>]/.test(s) && /<script[\s>]|<style[\s>]/.test(s)) return 'vue';
      if (/\{#(if|each|await)\b|\bon:\w+=|\bbind:\w+/.test(s)) return 'svelte';
      if (/^<(!DOCTYPE|[a-z][\w-]*[\s/>])/i.test(markupStart) && !/className=|=\{/.test(s)) return 'html';
      return /^<[A-Za-z>]/.test(markupStart) ? 'jsx' : 'html';
    }

    if (/^[{[]/.test(t)) {
      try { JSON.parse(source); return 'json'; } catch (e) { /* not strict JSON */ }
      if (/^[{[][\s\[{]*"[^"\n]*"\s*:/.test(t)) return 'json';
    }

    const head = t.replace(/^(?:(?:\/\/|--|#(?![![a-z]))[^\n]*\n\s*|\/\*[\s\S]*?\*\/\s*)+/, '');
    const rules = [
      ['markdown', /^#{1,6} \S[\s\S]*?(^```|^\s*[-*>] |\*\*|\]\()|^```[\w-]*\s*$/m],
      ['text', /[┌└├│]|─{2,}/],
      ['dockerfile', /^(?=[\s\S]*^(?:FROM|ARG) \S)(?=[\s\S]*^(?:RUN|COPY|CMD|WORKDIR|ENTRYPOINT) )/m],
      ['prisma', /^\s*(model\s+\w+\s*\{|(datasource|generator)\s+\w+\s*\{)/m],
      ['graphql', /^(query|mutation|subscription|fragment)\b[^=\n]*\{|^type \w+[^=\n]*\{\s*\n\s*\w+(\([^)]*\))?:\s*\[?[A-Z]\w*!/],
      ['sql', /^(SELECT\b[\s\S]*?\bFROM\b|INSERT INTO|UPDATE \w+\s+SET|DELETE FROM|CREATE (TABLE|INDEX|VIEW|OR REPLACE|UNIQUE)|ALTER TABLE|WITH \w+ AS\s*\()/i, head],
      ['nginx', /^\s*(server|http|upstream \w+|location [^{\n]+)\s*\{[\s\S]*?\b(listen|proxy_pass|server_name|root|location|server)\b/m],
      ['go', /^package \w+\s*$[\s\S]*?^(func|import|type|var) /m],
      ['rust', /^\s*(pub )?(async )?fn \w+|^use (std|crate)::|\blet mut |^#\[(derive|cfg|test)|\bprintln!\(/m],
      ['csharp', /^using System|^namespace [\w.]+;|Console\.Write|^\[[A-Z]\w*(\(.*\))?\]\s*\n\s*(public |internal )?(sealed |static |partial )?class|\$"[^"\n]*\{/m],
      ['kotlin', /\b(data|sealed) class \w+|^\s*(private |override |suspend )?fun [\w<>.]+\s*\(|\bcompanion object\b/m],
      ['swift', /^import (SwiftUI|UIKit|Foundation)\b|\bfunc \w+[^\n{]*->|\bguard let\b|@State\b/m],
      ['dart', /^import ['"](dart|package):|\bWidget build\s*\(|^\s*void main\(\)\s*(async\s*)?\{[\s\S]*\bfinal /m],
      ['powershell', /^\s*(Get|Set|New|Remove|Write|Invoke)-[A-Za-z]+\b|^\s*param\s*\(\s*\[/m],
      ['lua', /^\s*local (function )?\w+[\s\S]*?\bend\b/m],
      ['java', /\bpublic (static )?(final )?(class|void|interface|record) |System\.out\./],
      ['cpp', /^#include\s*<(iostream|vector|string|map|memory)>|\bstd::/m],
      ['c', /^#include\s*[<"]/m],
      ['python', /^\s*(def \w+\(.*\).*:\s*(#.*)?$|class \w+.*:\s*$|from [\w.]+ import |elif .*:|if __name__ ==)|^import \w+(\.\w+)*\s*$/m],
      ['ruby', /^\s*(require(_relative)? ['"]|def [\w.]+[?!]?|class \w+ < \w+|attr_accessor )[\s\S]*?^\s*end\s*$|^\s*puts /m],
      ['bash', /^\s*(\$ )?(npm|npx|yarn|pnpm|git|cd|mkdir|curl|sudo|docker|apt|apt-get|brew|pip|deno|bun|wrangler|fly|deployctl|nuxi|chmod|echo|export \w+=)\s/m],
    ];
    for (const [lang, re, subject] of rules) if (re.test(subject || s)) return lang;

    const jsxLike = /(return\s*\(?\s*<[A-Za-z>])|=>\s*\(?\s*<[A-Za-z>]|className=|<\/[A-Za-z][\w.]*>|<>/.test(s);
    if (/:\s*(string|number|boolean)\b|^\s*(export )?(interface|type) \w+|\bReact\.FC\b|\bimplements \w/m.test(s)) return jsxLike ? 'tsx' : 'typescript';
    if (jsxLike) return 'jsx';
    if (/^\s*(const|let|var|function|import|export|async)\b|=>|\bconsole\./m.test(s)) return 'javascript';
    if (/^\s*\$[\w-]+\s*:[^\n]*;|^\s*@(mixin|include)\s/m.test(head)) return 'scss';
    if (/^---\s*$/m.test(t) && /^[\w."-]+:(\s|$)/m.test(s)) return 'yaml';
    if (/(^|[}\n])\s*(@media|@keyframes|@import|@use|@mixin|:root|[.#]?[A-Za-z*&:[][^{};\n]*)\s*\{\s*[^{}]*?[\w-]+\s*:[^{}]*[;}]|^\s*@(media|keyframes|mixin|include)\b/.test(head)) {
      if (/^\s*\$[\w-]+\s*:|@mixin|@include|#\{/m.test(s)) return 'scss';
      return /^\s*@[\w-]+\s*:|\b(darken|lighten)\(@/m.test(s) ? 'less' : 'css';
    }
    if (/^\[{1,2}[\w."-]+\]{1,2}[ \t]*(#.*)?$/m.test(s) && /^[\w.-]+[ \t]*=/m.test(s)) return 'toml';
    if (/^---\s*$/m.test(t) || (t.match(/^\s*(- )?[\w."-]+:(\s|$)/gm) || []).length >= 2) return 'yaml';
    if (/\[[^\]\n]+\]\(https?:|^#{1,6} \S/m.test(s)) return 'markdown';
    if (/^\s*(class|if|for|while)\b/m.test(s)) return 'javascript';
    return 'text';
  }

  // ====================================================== Public API ====

  function highlight(source, lang, depth = 0) {
    const src = String(source == null ? '' : source);
    if (src.length > MAX_LENGTH) return esc(src);
    const id = lang ? resolve(lang) : detect(src);
    if (!id) return esc(src);
    try {
      return LANGS[id](src, depth);
    } catch (error) {
      if (root.console) root.console.warn('highlight: showing plain text', error);
      return esc(src);
    }
  }

  // ============================================================= DOM ====

  const rendered = new WeakMap();
  let observer = null;

  function declaredLanguage(el) {
    const pre = el.parentElement;
    const cls = /(?:^|\s)(?:language|lang)-([\w+#-]+)/.exec(`${el.className} ${pre ? pre.className : ''}`);
    return el.dataset.lang || (pre && pre.dataset.lang) || (cls && cls[1]) || '';
  }

  function highlightElement(el, options) {
    if (!el) return;
    const force = options && options.force;
    const skip = el.closest && el.closest('.nohighlight, .language-none, [data-no-highlight]');
    if (skip) return;
    const source = el.textContent;
    if (!source.trim()) return;
    const declared = declaredLanguage(el);
    const previous = rendered.get(el);
    if (!force && previous && previous.lang === declared && previous.html === el.innerHTML) return;
    el.innerHTML = highlight(source, declared);
    el.dataset.highlighted = 'true';
    rendered.set(el, { lang: declared, html: el.innerHTML });
  }

  function highlightAll(scope) {
    const base = scope || root.document;
    if (!base) return;
    if (base.matches && base.matches('pre code')) highlightElement(base);
    base.querySelectorAll('pre code').forEach((el) => highlightElement(el));
  }

  function observe(scope) {
    const target = scope || (root.document && root.document.body);
    if (!target || !root.MutationObserver) return;
    disconnect();
    const pending = new Set();
    let scheduled = false;
    const flush = () => {
      scheduled = false;
      pending.forEach((el) => { if (el.isConnected) highlightElement(el); });
      pending.clear();
    };
    const queue = (node) => {
      const el = node.nodeType === 1 ? node : node.parentElement;
      if (!el) return;
      const own = el.closest('pre code');
      if (own) pending.add(own);
      else if (node.nodeType === 1) el.querySelectorAll('pre code').forEach((x) => pending.add(x));
    };
    observer = new root.MutationObserver((records) => {
      for (const r of records) {
        if (r.type === 'childList') {
          if (r.target.nodeType === 1 && r.target.closest('pre code')) queue(r.target);
          r.addedNodes.forEach(queue);
        } else queue(r.target);
      }
      if (pending.size && !scheduled) { scheduled = true; setTimeout(flush, 30); }
    });
    observer.observe(target, { childList: true, characterData: true, subtree: true });
  }

  function disconnect() {
    if (observer) observer.disconnect();
    observer = null;
  }

  const api = {
    highlight, detect, highlightElement, highlightAll, observe, disconnect,
    languages: Object.keys(LANGS),
  };

  if (typeof module === 'object' && module.exports) module.exports = api;

  if (root.document) {
    root.Highlighter = api;
    root.__rehighlight = (el) => highlightElement(el, { force: true });
    const start = () => { highlightAll(); observe(); };
    if (root.document.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', start);
    else start();
  }
})(typeof window !== 'undefined' ? window : globalThis);

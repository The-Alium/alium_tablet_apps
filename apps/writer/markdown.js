// A small Markdown: headings, bold, italic, strike, code, links, pictures, lists ( nested, numbered, with boxes ),
// quotes, tables, rules. Builds a string of HTML; everything from the text is escaped first, so a note from somebody
// else can not bring markup or scripts.
const Markdown = (() => {
    const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

    function inline(src) {
        const kept = [];
        const keep = html => '\u0001' + (kept.push(html) - 1) + '\u0002';
        let s = src.replace(/[\u0001\u0002]/g, '');
        s = s.replace(/(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)/g, (m, q, code) => keep('<code>' + esc(code.trim()) + '</code>'));
        s = s.replace(/\\([\\`*_{}[\]()#+\-.!~|>])/g, (m, c) => keep(esc(c)));
        s = s.replace(/!\[([^\]]*)\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g, (m, alt, url) => keep('<img data-src="' + esc(url) + '" alt="' + esc(alt) + '">'));
        const link = (url, label) => /^https?:\/\//i.test(url) ? keep('<span class="link hit" data-url="' + esc(url) + '">') + label + keep('</span>') : label;
        s = s.replace(/\[([^\]]+)\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g, (m, label, url) => link(url, label));
        s = s.replace(/(^|[\s(])(https?:\/\/[^\s<>"\u0001\u0002]+[^\s<>"\u0001\u0002.,;:!?)])/g, (m, a, url) => a + link(url, keep(esc(url))));
        s = esc(s);
        s = s.replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g, '<b>$1</b>').replace(/(^|[^\p{L}\p{N}_])__(?=\S)([\s\S]*?\S)__(?![\p{L}\p{N}_])/gu, '$1<b>$2</b>')
            .replace(/\*(?=[^\s*])([\s\S]*?[^\s*])\*(?!\*)/g, '<i>$1</i>').replace(/(^|[^\p{L}\p{N}_])_(?=[^\s_])([\s\S]*?[^\s_])_(?![\p{L}\p{N}_])/gu, '$1<i>$2</i>')
            .replace(/~~(?=\S)([\s\S]*?\S)~~/g, '<s>$1</s>');
        for (let i = 0; i < 3 && s.includes('\u0001'); i++) s = s.replace(/\u0001(\d+)\u0002/g, (m, n) => kept[+n]);
        return s;
    }

    const ITEM = /^(\s*)([-*+]|\d{1,9}[.)])\s+(.*)$/;
    const RULE = /^ {0,3}([-*_])(\s*\1){2,}\s*$/;
    const cells = l => l.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map(c => c.trim());

    // no: number of the first line in the note, so a box knows its line
    function blocks(lines, no) {
        let out = '', i = 0;
        while (i < lines.length) {
            const l = lines[i];
            let m;
            if (!l.trim()) { i++; continue; }
            if ((m = /^ {0,3}(```+|~~~+)\s*([\w+-]*)/.exec(l))) {
                const code = []; i++;
                while (i < lines.length && !lines[i].trim().startsWith(m[1])) code.push(lines[i++]);
                i++;
                out += '<pre><code>' + esc(code.join('\n')) + '</code></pre>';
            } else if ((m = /^ {0,3}(#{1,6})\s+(.*?)\s*#*\s*$/.exec(l))) { out += '<h' + m[1].length + '>' + inline(m[2]) + '</h' + m[1].length + '>'; i++; }
            else if (RULE.test(l)) { out += '<hr>'; i++; }
            else if (/^ {0,3}>/.test(l)) {
                const from = i, q = [];
                while (i < lines.length && /^ {0,3}>/.test(lines[i])) q.push(lines[i++].replace(/^ {0,3}> ?/, ''));
                out += '<blockquote>' + blocks(q, no + from) + '</blockquote>';
            } else if (ITEM.test(l)) {
                const r = list(lines, i, no); out += r.html; i = r.next;
            } else if (l.includes('|') && i + 1 < lines.length && /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/.test(lines[i + 1]) && lines[i + 1].includes('-') && cells(l).length === cells(lines[i + 1]).length) {
                const al = cells(lines[i + 1]).map(c => /^:-+:$/.test(c) ? 'center' : /-:$/.test(c) ? 'right' : 'left');
                const row = (c, t) => '<tr>' + al.map((a, k) => '<' + t + ' style="text-align:' + a + '">' + inline(c[k] || '') + '</' + t + '>').join('') + '</tr>';
                out += '<table>' + row(cells(l), 'th'); i += 2;
                while (i < lines.length && lines[i].trim() && lines[i].includes('|')) out += row(cells(lines[i++]), 'td');
                out += '</table>';
            } else {
                const p = [];
                while (i < lines.length && lines[i].trim() && !(p.length && (/^ {0,3}(#{1,6}\s|>|```|~~~)/.test(lines[i]) || ITEM.test(lines[i]) || RULE.test(lines[i])))) p.push(lines[i++]);
                out += '<p>' + p.map(inline).join('<br>') + '</p>';
            }
        }
        return out;
    }
    function list(lines, i, no) {
        const first = ITEM.exec(lines[i]), depth = first[1].length, num = /\d/.test(first[2]);
        let html = num ? '<ol start="' + parseInt(first[2], 10) + '">' : '<ul>';
        while (i < lines.length) {
            const m = ITEM.exec(lines[i]);
            if (!m || m[1].length < depth || m[1].length > depth + 1 || /\d/.test(m[2]) !== num) break;
            const at = i, sub = [];
            i++;
            // what stands deeper belongs to this point
            while (i < lines.length && (/^\s+\S/.test(lines[i]) && lines[i].search(/\S/) > depth + 1 || (!lines[i].trim() && i + 1 < lines.length && lines[i + 1].search(/\S/) > depth + 1))) sub.push(lines[i++]);
            const box = /^\[([ xX])\]\s+(.*)$/.exec(m[3]);
            const cut = Math.min(...sub.filter(x => x.trim()).map(x => x.search(/\S/)), 99);
            html += '<li' + (box ? ' class="task' + (box[1] === ' ' ? '' : ' done') + '"' : '') + '>' + (box ? '<i class="box hit" data-line="' + (no + at) + '"></i>' : '') +
                '<span>' + inline(box ? box[2] : m[3]) + '</span>' + (sub.length ? blocks(sub.map(x => x.slice(cut)), no + at + 1) : '') + '</li>';
            if (i < lines.length && !lines[i].trim() && ITEM.test(lines[i + 1] || '')) i++;
        }
        return { html: html + (num ? '</ol>' : '</ul>'), next: i };
    }
    return { html: text => blocks(text.replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n'), 0) };
})();
if (typeof module !== 'undefined') module.exports = Markdown;

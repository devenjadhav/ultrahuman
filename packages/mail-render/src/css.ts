import { parse, generate, walk, type CssNode } from 'css-tree';

const property =
  /^(?:color|background(?:-color|-image|-position|-repeat|-size)?|font(?:-size|-weight|-style|-family|-variant)?|line-height|letter-spacing|word-spacing|text-(?:align|decoration|transform|indent)|white-space|word-break|overflow-wrap|vertical-align|display|(?:min-|max-)?(?:width|height)|margin(?:-top|-bottom|-left|-right)?|padding(?:-top|-bottom|-left|-right)?|border(?:-(?:top|bottom|left|right|width|color|style|radius|collapse|spacing))*|table-layout|list-style-type|direction|float|clear|box-sizing)$/i;
type ImageUrl = (s: string) => string;

function declarations(node: CssNode, image: ImageUrl): string {
  if (node.type !== 'DeclarationList' && node.type !== 'Block') return '';
  const out: string[] = [];
  node.children.forEach((d) => {
    if (d.type !== 'Declaration' || !property.test(d.property)) return;
    let safe = true;
    walk(d.value, (n) => {
      if (n.type === 'Url') n.value = image(n.value);
      if (
        n.type === 'Raw' ||
        (n.type === 'Function' &&
          !/^(?:rgba?|hsla?|linear-gradient|calc|min|max|clamp)$/i.test(n.name))
      )
        safe = false;
    });
    const css = generate(d);
    if (safe && !/[<>\\{}]/.test(css)) out.push(css);
  });
  return out.join(';');
}

export function styles(
  css: string,
  sheet: boolean,
  scope: string,
  image: ImageUrl,
): string {
  try {
    const ast = parse(css, {
      context: sheet ? 'stylesheet' : 'declarationList',
    });
    if (ast.type !== 'StyleSheet') return declarations(ast, image);
    function rule(node: CssNode): string {
      if (
        node.type === 'Atrule' &&
        node.name === 'media' &&
        node.block &&
        node.prelude
      ) {
        const query = generate(node.prelude);
        if (/^[\w ():.,-]+$/.test(query))
          return (
            '@media ' +
            query +
            '{' +
            node.block.children.toArray().map(rule).join('') +
            '}'
          );
      }
      if (node.type !== 'Rule' || node.prelude.type !== 'SelectorList')
        return '';
      const selectors: string[] = [];
      node.prelude.children.forEach((s) => {
        const selector = generate(s);
        // Simple descendant/child selectors cover newsletter tables without sibling or host traversal.
        if (/^[a-zA-Z.#*][\w.#* >-]*$/.test(selector))
          selectors.push(
            '.' + scope + ' ' + selector.replace(/#([\w-]+)/g, '#email-$1'),
          );
      });
      const body = declarations(node.block, image);
      return selectors.length && body
        ? selectors.join(',') + '{' + body + '}'
        : '';
    }
    return ast.children.toArray().map(rule).join('');
  } catch {
    return '';
  }
}

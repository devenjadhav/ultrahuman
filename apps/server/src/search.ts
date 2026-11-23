import { parseSearch, toFts5, type Ast } from '@ultrahuman/core/search';
import { Fault } from './types.js';
import { searchTerms } from './model.js';

/** Incomplete text in the search bar is still a literal query. */
export function localSearch(query: string) {
  let ast: Ast;
  try {
    ast = parseSearch(query);
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    const children = searchTerms(query).map(
      ({ field, value, negative }): Ast => {
        const term: Ast = field
          ? {
              type: 'field',
              field: field as Extract<Ast, { type: 'field' }>['field'],
              value,
            }
          : { type: 'term', value, quoted: true };
        return negative ? { type: 'not', child: term } : term;
      },
    );
    ast = { type: 'and', children };
  }
  const highlights = new Set<string>();
  function visit(node: Ast, positive = true) {
    if (
      node.type === 'field' &&
      (node.field === 'before' || node.field === 'after') &&
      !/^\d{9,10}$/.test(node.value) &&
      !Number.isFinite(Date.parse(node.value.replaceAll('/', '-')))
    )
      throw new Fault(400, 'Invalid search date');
    if (node.type === 'or' || node.type === 'and')
      node.children.forEach((child) => visit(child, positive));
    else if (node.type === 'not') visit(node.child, !positive);
    else if (node.type === 'around') {
      visit(node.left, positive);
      visit(node.right, positive);
    } else if (
      positive &&
      (node.type === 'term' ||
        (node.type === 'field' &&
          ['subject', 'from', 'to', 'cc', 'bcc'].includes(node.field)))
    ) {
      const match = toFts5(node).match;
      if (match) highlights.add(match);
    }
  }
  visit(ast);
  try {
    return { ...toFts5(ast), highlight: [...highlights].join(' OR ') };
  } catch (error) {
    // An unfinished proximity clause cannot match a thread yet.
    if (error instanceof SyntaxError)
      return { highlight: '', match: '', where: [{ sql: '0', params: [] }] };
    throw error;
  }
}

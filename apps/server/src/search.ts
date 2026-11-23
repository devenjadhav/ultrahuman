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
  function validateDates(node: Ast) {
    if (
      node.type === 'field' &&
      (node.field === 'before' || node.field === 'after') &&
      !/^\d{9,10}$/.test(node.value) &&
      !Number.isFinite(Date.parse(node.value.replaceAll('/', '-')))
    )
      throw new Fault(400, 'Invalid search date');
    if (node.type === 'and' || node.type === 'or')
      node.children.forEach(validateDates);
    if (node.type === 'not') validateDates(node.child);
  }
  validateDates(ast);
  try {
    return toFts5(ast);
  } catch (error) {
    // An unfinished proximity clause cannot match a thread yet.
    if (error instanceof SyntaxError)
      return { match: '', where: [{ sql: '0', params: [] }] };
    throw error;
  }
}

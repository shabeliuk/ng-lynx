/**
 * Queries over the mock native tree, in the spirit of Testing Library: `getByText`
 * and friends return the **element**, and `within(el)` scopes every query to one
 * subtree. Besides the text, an element can be found by what a screen reader hears
 * (`getByRole`, `getByLabelText`), by what a person typed or will type
 * (`getByPlaceholderText`, `getByDisplayValue`), or by a test id (`getByTestId`).
 */
import { findAllByClass, findByClass, findByType, type MockEl, printTree } from './mock-papi.js';

/** A text to find: the whole text (trimmed, whitespace collapsed), or a pattern. @public */
export type LynxTextMatch = string | RegExp;

/** Options for the text queries. @public */
export interface LynxTextMatchOptions {
  /**
   * `true` (the default): a string must equal the element's whole text.
   * `false`: a case-insensitive substring is enough.
   */
  exact?: boolean;
}

/** Options for {@link LynxQueries.getByRole}. @public */
export interface LynxRoleOptions extends LynxTextMatchOptions {
  /** The accessible name: the `accessibility-label`, or else the element's text. */
  name?: LynxTextMatch;
  /** Also find an element whose `accessibility-element` is `false`. Off by default. */
  hidden?: boolean;
}

/** Text queries and element queries, scoped to one subtree. @public */
export interface LynxQueries {
  /** The one element showing `text`. Throws if none, or more than one, does. */
  getByText(text: LynxTextMatch, options?: LynxTextMatchOptions): MockEl;
  /** Like {@link getByText}, but `null` when nothing matches. Still throws on several. */
  queryByText(text: LynxTextMatch, options?: LynxTextMatchOptions): MockEl | null;
  /** Every element showing `text`, in document order. Throws if none does. */
  getAllByText(text: LynxTextMatch, options?: LynxTextMatchOptions): MockEl[];
  /** Every element showing `text`, in document order; empty when none does. */
  queryAllByText(text: LynxTextMatch, options?: LynxTextMatchOptions): MockEl[];
  /** First element carrying the class. */
  findByClass(cls: string): MockEl | undefined;
  /** Every element carrying the class, in document order. */
  findAllByClass(cls: string): MockEl[];
  /** First element of a native type (`'view'`, `'input'`, …). */
  findByType(type: string): MockEl | undefined;

  /**
   * The one element with the role. A role is one of `accessibility-traits` (`button`, `link`,
   * `header` as `heading`, `image` as `img`, `search`, …) or what the element type implies:
   * `<input>` and `<textarea>` are `textbox`, `<image>` is `img`, `<list>` is `list`.
   */
  getByRole(role: string, options?: LynxRoleOptions): MockEl;
  queryByRole(role: string, options?: LynxRoleOptions): MockEl | null;
  getAllByRole(role: string, options?: LynxRoleOptions): MockEl[];
  queryAllByRole(role: string, options?: LynxRoleOptions): MockEl[];

  /** The one element whose `accessibility-label` matches: what a screen reader speaks. */
  getByLabelText(text: LynxTextMatch, options?: LynxTextMatchOptions): MockEl;
  queryByLabelText(text: LynxTextMatch, options?: LynxTextMatchOptions): MockEl | null;
  getAllByLabelText(text: LynxTextMatch, options?: LynxTextMatchOptions): MockEl[];
  queryAllByLabelText(text: LynxTextMatch, options?: LynxTextMatchOptions): MockEl[];

  /** The one `<input>` or `<textarea>` whose `placeholder` matches. */
  getByPlaceholderText(text: LynxTextMatch, options?: LynxTextMatchOptions): MockEl;
  queryByPlaceholderText(text: LynxTextMatch, options?: LynxTextMatchOptions): MockEl | null;
  getAllByPlaceholderText(text: LynxTextMatch, options?: LynxTextMatchOptions): MockEl[];
  queryAllByPlaceholderText(text: LynxTextMatch, options?: LynxTextMatchOptions): MockEl[];

  /** The one `<input>` or `<textarea>` whose current `value` matches. */
  getByDisplayValue(text: LynxTextMatch, options?: LynxTextMatchOptions): MockEl;
  queryByDisplayValue(text: LynxTextMatch, options?: LynxTextMatchOptions): MockEl | null;
  getAllByDisplayValue(text: LynxTextMatch, options?: LynxTextMatchOptions): MockEl[];
  queryAllByDisplayValue(text: LynxTextMatch, options?: LynxTextMatchOptions): MockEl[];

  /** The one element with `data-testid="…"`. */
  getByTestId(id: LynxTextMatch, options?: LynxTextMatchOptions): MockEl;
  queryByTestId(id: LynxTextMatch, options?: LynxTextMatchOptions): MockEl | null;
  getAllByTestId(id: LynxTextMatch, options?: LynxTextMatchOptions): MockEl[];
  queryAllByTestId(id: LynxTextMatch, options?: LynxTextMatchOptions): MockEl[];
}

const RAW_TEXT = '#raw-text';

/**
 * The text an element shows: its own `text` plus every text node below it,
 * trimmed, with runs of whitespace collapsed to one space.
 *
 * @public
 */
export function textContent(el: MockEl): string {
  const parts: string[] = [];
  const walk = (node: MockEl): void => {
    if (node.text != null) parts.push(node.text);
    for (const child of node.children) walk(child);
  };
  walk(el);
  return parts.join('').replace(/\s+/g, ' ').trim();
}

/** An element that shows text itself, rather than only through its children's elements. */
function showsText(el: MockEl): boolean {
  if (el.type === RAW_TEXT) return false;
  return el.text != null || el.children.some((child) => child.type === RAW_TEXT);
}

function describe(text: LynxTextMatch, options: LynxTextMatchOptions): string {
  if (typeof text !== 'string') return String(text);
  return options.exact === false ? `"${text}" (substring)` : `"${text}"`;
}

/**
 * Every matching element, innermost only: `<text>Count: <inline-text>2</inline-text></text>`
 * matches "2" at the `<inline-text>`, not again at the `<text>` around it.
 */
function allByText(root: MockEl, text: LynxTextMatch, options: LynxTextMatchOptions): MockEl[] {
  const out: MockEl[] = [];
  const walk = (el: MockEl): boolean => {
    let childMatched = false;
    for (const child of el.children) childMatched = walk(child) || childMatched;
    if (!childMatched && showsText(el) && textMatches(textContent(el), text, options)) {
      out.push(el);
      return true;
    }
    return childMatched;
  };
  walk(root);
  // Collected children-first; put them back in document order.
  const order = new Map<MockEl, number>();
  let index = 0;
  const number = (el: MockEl): void => {
    order.set(el, index++);
    el.children.forEach(number);
  };
  number(root);
  return out.sort((a, b) => order.get(a)! - order.get(b)!);
}

/** A string against a text: whole (whitespace collapsed) or, with `exact: false`, a case-insensitive substring. */
function textMatches(content: string, text: LynxTextMatch, options: LynxTextMatchOptions): boolean {
  if (typeof text !== 'string') return text.test(content);
  if (options.exact === false) return content.toLowerCase().includes(text.toLowerCase());
  return content.replace(/\s+/g, ' ').trim() === text.replace(/\s+/g, ' ').trim();
}

const TRAIT_ROLES: Record<string, string> = { header: 'heading', image: 'img' };
const TYPE_ROLES: Record<string, string> = {
  input: 'textbox',
  textarea: 'textbox',
  image: 'img',
  list: 'list',
  'list-item': 'listitem',
};

/** What an element is to a screen reader: its `accessibility-traits`, plus what its type implies. */
function rolesOf(el: MockEl): Set<string> {
  const roles = new Set<string>();
  const traits = el.attrs['accessibility-traits'];
  if (typeof traits === 'string') {
    for (const trait of traits.split(/[\s,]+/).filter(Boolean)) {
      roles.add(trait);
      const alias = TRAIT_ROLES[trait];
      if (alias) roles.add(alias);
    }
  }
  const implied = TYPE_ROLES[el.type];
  if (implied) roles.add(implied);
  return roles;
}

function isHidden(el: MockEl): boolean {
  const value = el.attrs['accessibility-element'];
  return value === false || value === 'false';
}

/** The name a screen reader gives the element: its `accessibility-label`, or else its text. */
function accessibleName(el: MockEl): string {
  const label = el.attrs['accessibility-label'];
  return typeof label === 'string' && label !== '' ? label : textContent(el);
}

function attrString(el: MockEl, name: string): string | undefined {
  const value = el.attrs[name];
  return value == null ? undefined : String(value);
}

function walkAll(root: MockEl): MockEl[] {
  const out: MockEl[] = [];
  const walk = (el: MockEl): void => {
    out.push(el);
    el.children.forEach(walk);
  };
  walk(root);
  return out;
}

/** The four forms (`get`, `query`, and each `All`) of one way to find elements. */
function family<A extends unknown[]>(
  root: MockEl,
  getAllName: string,
  what: (...args: A) => readonly [verb: 'shows' | 'has', rest: string],
  all: (...args: A) => MockEl[],
): {
  queryAll: (...args: A) => MockEl[];
  query: (...args: A) => MockEl | null;
  getAll: (...args: A) => MockEl[];
  get: (...args: A) => MockEl;
} {
  const fail = (message: string): never => {
    throw new Error(`[ng-lynx/testing] ${message}\n\n${printTree(root).join('\n')}`);
  };
  const query = (...args: A): MockEl | null => {
    const found = all(...args);
    if (found.length > 1) {
      const [verb, rest] = what(...args);
      fail(`${found.length} elements ${verb === 'shows' ? 'show' : 'have'} ${rest}; use ${getAllName}.`);
    }
    return found[0] ?? null;
  };
  return {
    queryAll: all,
    query,
    getAll: (...args) => {
      const found = all(...args);
      if (found.length === 0) fail(`no element ${what(...args).join(' ')}.`);
      return found;
    },
    get: (...args) => query(...args) ?? fail(`no element ${what(...args).join(' ')}.`),
  };
}

/**
 * The query set for one subtree: `within(fixture.findByClass('card')!).getByText('Buy')`.
 *
 * @public
 */
export function within(root: MockEl): LynxQueries {
  const nodes = (): MockEl[] => walkAll(root);

  const text = family(
    root,
    'getAllByText',
    (t: LynxTextMatch, o: LynxTextMatchOptions = {}) => ['shows', describe(t, o)] as const,
    (t, o = {}) => allByText(root, t, o),
  );
  const role = family(
    root,
    'getAllByRole',
    (r: string, o: LynxRoleOptions = {}) =>
      ['has', `the role "${r}"${o.name === undefined ? '' : ` named ${describe(o.name, o)}`}`] as const,
    (r, o = {}) =>
      nodes().filter(
        (el) =>
          rolesOf(el).has(r) &&
          (o.hidden || !isHidden(el)) &&
          (o.name === undefined || textMatches(accessibleName(el), o.name, o)),
      ),
  );
  const byAttr = (attr: string, types?: readonly string[]) => (value: LynxTextMatch, o: LynxTextMatchOptions = {}) =>
    nodes().filter((el) => {
      if (types && !types.includes(el.type)) return false;
      const actual = attrString(el, attr);
      return actual !== undefined && textMatches(actual, value, o);
    });
  const FIELDS = ['input', 'textarea'] as const;
  const label = family(root, 'getAllByLabelText', (t: LynxTextMatch, o: LynxTextMatchOptions = {}) => ['has', `the label ${describe(t, o)}`] as const, byAttr('accessibility-label'));
  const placeholder = family(root, 'getAllByPlaceholderText', (t: LynxTextMatch, o: LynxTextMatchOptions = {}) => ['has', `the placeholder ${describe(t, o)}`] as const, byAttr('placeholder', FIELDS));
  const displayValue = family(root, 'getAllByDisplayValue', (t: LynxTextMatch, o: LynxTextMatchOptions = {}) => ['shows', `the value ${describe(t, o)}`] as const, byAttr('value', FIELDS));
  const testId = family(
    root,
    'getAllByTestId',
    (t: LynxTextMatch, o: LynxTextMatchOptions = {}) => ['has', `data-testid ${describe(t, o)}`] as const,
    (t, o = {}) =>
      nodes().filter((el) => {
        const id = el.dataset?.['testid'];
        return id != null && textMatches(String(id), t, o);
      }),
  );

  return {
    queryAllByText: text.queryAll,
    queryByText: text.query,
    getAllByText: text.getAll,
    getByText: text.get,
    queryAllByRole: role.queryAll,
    queryByRole: role.query,
    getAllByRole: role.getAll,
    getByRole: role.get,
    queryAllByLabelText: label.queryAll,
    queryByLabelText: label.query,
    getAllByLabelText: label.getAll,
    getByLabelText: label.get,
    queryAllByPlaceholderText: placeholder.queryAll,
    queryByPlaceholderText: placeholder.query,
    getAllByPlaceholderText: placeholder.getAll,
    getByPlaceholderText: placeholder.get,
    queryAllByDisplayValue: displayValue.queryAll,
    queryByDisplayValue: displayValue.query,
    getAllByDisplayValue: displayValue.getAll,
    getByDisplayValue: displayValue.get,
    queryAllByTestId: testId.queryAll,
    queryByTestId: testId.query,
    getAllByTestId: testId.getAll,
    getByTestId: testId.get,
    findByClass: (cls) => findByClass(root, cls),
    findAllByClass: (cls) => findAllByClass(root, cls),
    findByType: (type) => findByType(root, type),
  };
}

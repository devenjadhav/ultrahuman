import { parse } from 'acorn'
import { ancestor } from 'acorn-walk'
import { createHash } from 'node:crypto'
import {
  existsSync,
  mkdirSync,
  readFileSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { basename } from 'node:path'

const bundle =
  process.argv[2] ??
  '/root/projects/Ultrahuman/_extracted/pretty/web_38dcdc18d91b0a52a609.page.js'
const dir = new URL('../src/icons/', import.meta.url)
mkdirSync(dir, { recursive: true })
const write = (name, data) => writeFileSync(new URL(name, dir), data)
const oldCatalog = new URL('CATALOG.md', dir)
const previousNames = existsSync(oldCatalog)
  ? [...readFileSync(oldCatalog, 'utf8').matchAll(/^\| (Icon\w+) \|/gm)].map(
      (m) => m[1],
    )
  : []
const source = readFileSync(bundle, 'utf8')
const ast = parse(source, {
  ecmaVersion: 'latest',
  locations: true,
  sourceType: 'module',
})
const catalog = [],
  hashes = new Map(),
  names = new Set(),
  skipped = []
const tags = new Set(
  'svg path rect circle ellipse line polyline polygon g defs clipPath mask linearGradient radialGradient stop use pattern symbol filter feGaussianBlur feOffset feColorMatrix feBlend feFlood feComposite'.split(
    ' ',
  ),
)
const geometry =
  /^(d|x|y|x1|x2|y1|y2|cx|cy|r|rx|ry|width|height|points|viewBox|fill|stroke|opacity|fillRule|clipRule|transform|clipPath|mask|id|href|xlinkHref|offset|stopColor|stopOpacity|fillOpacity|strokeWidth|strokeOpacity|strokeLinecap|strokeLinejoin|strokeMiterlimit|strokeDasharray|strokeDashoffset|gradientUnits|gradientTransform|spreadMethod|maskUnits|maskContentUnits|clipPathUnits|preserveAspectRatio|filter|filterUnits|patternUnits|patternContentUnits|vectorEffect|colorInterpolationFilters|in|in2|result|values|type|mode|dx|dy|stdDeviation|floodOpacity|floodColor|operator)$/
function properties(node) {
  if (node?.type === 'CallExpression') return node.arguments.flatMap(properties)
  if (node?.type !== 'ObjectExpression') return []
  return node.properties
    .filter((p) => p.type === 'Property')
    .map((p) => [p.key.name ?? p.key.value, p.value])
}
function literal(node) {
  if (node.type === 'Literal') return node.value
  if (
    node.type === 'UnaryExpression' &&
    node.operator === '-' &&
    node.argument.type === 'Literal'
  )
    return -node.argument.value
  if (
    node.type === 'TemplateLiteral' &&
    /^(url\(#|[\w-]*$)/.test(node.quasis[0].value.cooked) &&
    node.expressions.every((e) => e.type === 'Identifier')
  )
    return node.quasis.map((q) => q.value.cooked).join('RESOURCE')
}

function readTree(node) {
  if (!node) return []
  if (node.type === 'ArrayExpression') return node.elements.flatMap(readTree)
  if (node.type === 'LogicalExpression') return readTree(node.right)
  if (node.type === 'ConditionalExpression')
    return [...readTree(node.alternate), ...readTree(node.consequent)].slice(
      0,
      1,
    )
  const tag = node.arguments?.[0]?.value
  if (!tags.has(tag)) return []
  const props = {},
    children = []
  for (const [key, value] of properties(node.arguments[1])) {
    if (key === 'children') children.push(...readTree(value))
    else if (
      geometry.test(key) ||
      ['className', 'data-icon', 'data-icon-name', 'aria-label'].includes(key)
    ) {
      const val = literal(value)
      if (val !== undefined) props[key] = val
    }
  }
  for (const child of node.arguments.slice(2)) children.push(...readTree(child))
  return [{ tag, props, children }]
}
const pascal = (s) =>
  s
    .replace(/(?:^|[^a-z0-9]+)([a-z0-9])/gi, (_, c) => c.toUpperCase())
    .replace(/[^a-z0-9]/gi, '')
const aliases = {
  LegacyGrayArchive: 'Archive',
  ArrowReply: 'Reply',
  ClockSnooze: 'Snooze',
  Paperclip: 'Attachment',
  Gear: 'Settings',
  ArrowsSplit: 'Split',
  Sparkles: 'AI',
}
ancestor(ast, {
  CallExpression(node, parents) {
    if (node.arguments[0]?.value !== 'svg') return
    const [tree] = readTree(node)
    const line = node.loc.start.line
    if (!tree.children.length) {
      skipped.push(line)
      return
    }
    const p = tree.props
    const scope = parents
      .toReversed()
      .flatMap((n) => [n.key?.name, n.id?.name])
      .find(
        (s) =>
          typeof s === 'string' &&
          s.length > 3 &&
          !['render', 'children'].includes(s),
      )
    // These SVGs draw runtime layout, text or progress, with no fixed icon geometry.
    if ([163453, 170672, 177585, 227692, 341400, 419747].includes(line)) {
      skipped.push(line)
      return
    }
    const usage = {
      227833: 'RsvpAccepted',
      227849: 'RsvpDeclined',
      227865: 'RsvpTentative',
      236587: 'SparklesGradient',
    }
    const context =
      p['data-icon'] ||
      p['data-icon-name'] ||
      usage[line] ||
      p['aria-label'] ||
      p.className ||
      scope ||
      'Inline'
    let name =
      'Icon' +
      pascal(
        (context === 'ReplyIcon' ? 'AgentReply' : context)
          .replace(/^DEPRECATED_/, 'Legacy ')
          .replace(/Icon$/, ''),
      )
    if (!p.viewBox && p.width && p.height)
      p.viewBox = '0 0 ' + parseFloat(p.width) + ' ' + parseFloat(p.height)
    const { width = 20, height = width } = p
    for (const k of [
      'width',
      'height',
      'className',
      'data-icon',
      'data-icon-name',
      'aria-label',
    ])
      delete p[k]
    const paints = new Set()
    function walk(n, callback) {
      callback(n)
      n.children.forEach((c) => walk(c, callback))
    }
    walk(tree, (n) => {
      for (const key of ['fill', 'stroke']) {
        const value = n.props[key]
        if (value && !/^(none|transparent|url|currentColor|var\()/.test(value))
          paints.add(value)
      }
    })
    walk(tree, (n) => {
      for (const key of ['data-icon', 'data-icon-name', 'aria-label'])
        delete n.props[key]
      for (const key of ['fill', 'stroke'])
        if (
          context !== 'statusBadge' &&
          paints.size === 1 &&
          paints.has(n.props[key])
        )
          n.props[key] = 'currentColor'
      for (const [key, value] of Object.entries(n.props)) {
        if (key === 'id')
          n.props[key] = 'RESOURCE-' + String(value).replace(/^RESOURCE-?/, '')
        else if (typeof value === 'string')
          n.props[key] = value
            .replace(/url\(#(?:RESOURCE-?)?([^)]+)\)/g, 'url(#RESOURCE-$1)')
            .replace(/^#(?:RESOURCE-?)?(.+)$/, (m, id) =>
              ['href', 'xlinkHref'].includes(key) ? '#RESOURCE-' + id : m,
            )
      }
    })
    p.fill ??= 'currentColor'
    const hash = createHash('sha256').update(JSON.stringify(tree)).digest('hex')
    if (hashes.has(hash)) {
      hashes.get(hash).lines.push(line)
      return
    }
    if (names.has(name) || name === 'IconInline') name += line
    names.add(name)
    function jsx(n, depth) {
      const indent = '  '.repeat(depth)
      const attrs = Object.entries(n.props)
        .map(([k, v]) => {
          const expr = String(v)
            .split('RESOURCE')
            .map(JSON.stringify)
            .join(' + id + ')
          return ` ${k}={${expr}}`
        })
        .join('')
      const rootProps =
        depth === 2
          ? ` width={size ?? ${JSON.stringify(width)}} height={size ?? ${JSON.stringify(height)}} {...props} aria-hidden="true" focusable="false"`
          : ''
      return (
        indent +
        '<' +
        n.tag +
        attrs +
        rootProps +
        (n.children.length
          ? '>\n' +
            n.children.map((c) => jsx(c, depth + 1)).join('\n') +
            '\n' +
            indent +
            '</' +
            n.tag +
            '>'
          : ' />')
      )
    }
    const body = jsx(tree, 2)
    write(
      name + '.tsx',
      (body.includes(' + id + ') ? "import { useId } from 'react'\n" : '') +
        "import type { IconProps } from './types'\n\n" +
        `export function ${name}({size, ...props}: IconProps) {\n` +
        (body.includes(' + id + ') ? '  const id = useId()\n' : '') +
        '  return (\n' +
        body +
        '\n  )\n}\n',
    )
    const row = {
      name,
      viewBox: p.viewBox ?? 'unspecified',
      context,
      lines: [line],
    }
    hashes.set(hash, row)
    catalog.push(row)
  },
})
for (const obsolete of previousNames.filter((n) => !names.has(n))) {
  const file = new URL(obsolete + '.tsx', dir)
  if (existsSync(file)) unlinkSync(file)
}
catalog.sort((a, b) => a.name.localeCompare(b.name))
write(
  'types.ts',
  "import type { SVGProps } from 'react'\nexport type IconProps = SVGProps<SVGSVGElement> & { size?: number | string }\n",
)
const exports = catalog.map((r) => `export { ${r.name} } from './${r.name}'`)
for (const [from, to] of Object.entries(aliases))
  if (names.has('Icon' + from) && !names.has('Icon' + to))
    exports.push(`export { Icon${from} as Icon${to} } from './Icon${from}'`)
write(
  'index.ts',
  exports.join('\n') + '\nexport type { IconProps } from "./types"\n',
)
write(
  'CATALOG.md',
  '# Inline SVG catalog\n\nGenerated from ' +
    basename(bundle) +
    '. Line numbers refer to the pretty bundle.\n\n| Component | View box | Source context | Lines |\n|---|---|---|---|\n' +
    catalog
      .map(
        (r) =>
          `| ${r.name} | ${r.viewBox} | ${r.context} | ${r.lines.join(', ')} |`,
      )
      .join('\n') +
    '\n\nCalls with runtime-only geometry or DOM construction at lines ' +
    skipped.join(', ') +
    '.\n',
)
console.log(catalog.length + ' unique SVG components')

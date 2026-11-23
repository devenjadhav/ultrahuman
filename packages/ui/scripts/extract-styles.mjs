import postcss from 'postcss'
import { readFileSync, writeFileSync } from 'node:fs'
const path =
  process.argv[2] ??
  '/root/projects/Ultrahuman/_extracted/pretty/web_style.page.css'
const root = postcss.parse(readFileSync(path, 'utf8'), { from: path })
const primitive =
  /\.(?:Key(?:Code)?|GenericList|GenericDropdown|Dropdown(?:Selector)?|CreateUpdateAutoLabelDialog(?:-container)?|StatusBadgeCircle|crm-badge|RightPane-nudge|Nudge|Notification(?:sStack)?|Tooltip|MessageBar|Alert|Overlay|Loading-skeleton|SliderContainer|Checkbox|PrimaryOption|SecondaryOption|CssRadioButton|RadioOption|Avatar|origin-(?:modal|button|flex|icon-button|icon|typography|text|input|checkbox|switch|avatar|badge|circular-loader|skeleton|divider|menu-dropdown)|Dialog(?:-(?:header|footer|action|close|content|scrollable|with-sticky-footer|input|subheader|container|field-label|radio|selected|with-preview|thread-preview))?)(?![A-Za-z0-9_])/
const keyframes = new Map()
root.walkAtRules('keyframes', (r) => keyframes.set(r.params, r.toString()))
function filter(container) {
  const result = container.clone({ nodes: [] })
  for (const node of container.nodes ?? []) {
    if (node.type === 'rule') {
      const selectors = node.selectors.filter(
        (s) => primitive.test(s) && !/\.Dialog-[A-Z]/.test(s),
      )
      if (selectors.length) result.append(node.clone({ selectors }))
    } else if (
      node.type === 'atrule' &&
      ['media', 'supports', 'container', 'layer'].includes(node.name)
    ) {
      const child = filter(node)
      if (child.nodes.length) result.append(child)
    }
  }
  return result
}
const write = (file, css) =>
  writeFileSync(new URL('../src/styles/' + file, import.meta.url), css + '\n')
write('motion.css', [...keyframes.values()].join('\n\n'))
write('primitives.css', filter(root).toString().trim())

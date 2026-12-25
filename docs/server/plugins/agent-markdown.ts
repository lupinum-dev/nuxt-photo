import exampleSources from '#docs/example-sources'

// Agents read the Markdown version of each page (`<page>.md`, `llms-full.txt`, the MCP server). A live example is
// useless there unless it becomes plain code, so this plugin writes the same source the page renders.

function fileName(name: string) {
  return (
    name
      .trim()
      .split('-')
      .map((part) => part[0]!.toUpperCase() + part.slice(1))
      .join('') + '.vue'
  )
}

function codeBlock(file: string) {
  const source = exampleSources[file]
  if (source === undefined) throw new Error(`[docs] No example named "${file}" in app/examples.`)
  return `\`\`\`vue [app/components/${file}]\n${source}\n\`\`\``
}

function example(attributes: string) {
  const prop = (name: string) => attributes.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1] ?? ''
  const files = [prop('name'), ...prop('also').split(',')]
    .filter((name) => name.trim())
    .map(fileName)
  const usage = `<${files[0]!.slice(0, -'.vue'.length)} :photos="photos" />`
  return [
    `Complete example in ${files.length === 1 ? 'one file' : `${files.length} files`}. ` +
      `Use it as \`${usage}\` with your own \`PhotoItem[]\`.`,
    ...files.map(codeBlock),
  ].join('\n\n')
}

export default defineNitroPlugin((nitroApp) => {
  nitroApp.hooks.hook('beforeResponse', (event, response) => {
    const path = event.path.split('?')[0]!
    if (typeof response.body !== 'string') return
    if (!path.endsWith('.md') && path !== '/llms-full.txt') return
    response.body = response.body
      .replace(/^::photo-example\{(.*)\}\n::$/gm, (_, attributes: string) => example(attributes))
      // The lab only lets a reader try settings that the prose and tables already state.
      .replace(/^::album-layout-lab\n::\n\n/gm, '')
  })
})

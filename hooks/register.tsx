import { atom, read, update } from 'claude-code'
import type { EngineInterface as Engine, FsEntry, Register } from 'claude-code'

import type { Skill } from '../types'
import { ICONS, SKILL_ICONS } from './icons'

// Mude a etiqueta quando os campos de Skill mudarem: ela descarta a lista antiga guardada.
const catalog = atom({ plugin: 'barra-de-skills', key: 'catalog' } as const, [], { shape: 'catalog-2' })
const favs = atom({ plugin: 'barra-de-skills', key: 'favs' } as const, [])
const uses = atom({ plugin: 'barra-de-skills', key: 'uses' } as const, {})
const query = atom({ plugin: 'barra-de-skills', key: 'query' } as const, '')
const cat = atom({ plugin: 'barra-de-skills', key: 'cat' } as const, null)
const page = atom({ plugin: 'barra-de-skills', key: 'page' } as const, 0)
const isHidden = atom({ plugin: 'barra-de-skills', key: 'isHidden' } as const, false)
// O atalho digitado que abre e fecha a barra; vazio desliga.
const shortcut = atom({ plugin: 'barra-de-skills', key: 'shortcut' } as const, ';;')
// A combinação de teclas que abre e fecha a barra; vazio desliga.
const chord = atom({ plugin: 'barra-de-skills', key: 'chord' } as const, 'ctrl+;')
// Esperando a pessoa apertar a combinação nova (/barra-skills atalho gravar).
const isRecording = atom({ plugin: 'barra-de-skills', key: 'isRecording' } as const, false)

const MAX_FAVS = 24
const WEEK = 7 * 24 * 60 * 60 * 1000
const GOLD = '#EF9F27'
const CARD_BG = '#0c0a10'
const CARD_COLS = 40
// Uma casinha: 34 px de desenho, mais uma coluna de espaço.
const SLOT_PX = 34
const SLOT_COLS = 5
const TAB_PX = 26

type Cat = { label: string; icon: string; glyph: string; color: string; bg: string }

// Categoria: nome, ícone, símbolo do terminal, cor forte e fundo escuro.
const CATS: Record<string, Cat> = {
  video: { label: 'Vídeo e edição', icon: 'movie', glyph: '►', color: '#F0997B', bg: '#2a1a14' },
  audio: { label: 'Áudio', icon: 'music', glyph: '♫', color: '#EF9F27', bg: '#2a1f0e' },
  carrossel: { label: 'Carrossel e posts', icon: 'cards', glyph: '▤', color: '#AFA9EC', bg: '#1f1c33' },
  roteiro: { label: 'Roteiro e copy', icon: 'pencil', glyph: '✎', color: '#5DCAA5', bg: '#0e2420' },
  analise: { label: 'Análise e pesquisa', icon: 'chart', glyph: '◎', color: '#85B7EB', bg: '#111f30' },
  design: { label: 'Design e imagem', icon: 'palette', glyph: '✦', color: '#ED93B1', bg: '#2a1520' },
  docs: { label: 'Docs e trabalho', icon: 'file', glyph: '☰', color: '#B4B2A9', bg: '#1f1f1d' },
  ia: { label: 'IA e sistema', icon: 'cpu', glyph: '◈', color: '#97C459', bg: '#16220c' },
  outros: { label: 'Outras', icon: 'dot', glyph: '•', color: '#888780', bg: '#1a1a1a' },
}
const OTHER: Cat = { label: 'Outras', icon: 'dot', glyph: '•', color: '#888780', bg: '#1a1a1a' }
const catOf = (key: string): Cat => CATS[key] ?? OTHER

// A ordem conta: a primeira regra que bate decide.
const CAT_RULES: [string, RegExp][] = [
  ['carrossel', /carrossel|carousel|3-posts|linkedin|post viral/],
  ['analise', /autopsia|raio-x|radar|desmonte|research|pesquisa|graphify|anális|analis|report|seo|competitive|insight|synthesis/],
  ['roteiro', /roteiro|copy|gancho|hook|kreator-stack-voz|brand-voice|anuncio|anúncio|criativo|marketing|email|content|draft|ux-copy|head-de-marketing/],
  ['audio', /earshot|real-sound|sound|áudio|audio|trilha|music|música/],
  ['video', /reel|video|vídeo|edicao|edição|hyperframes|remotion|motion|corte|cortes|legenda|caption|reverse|omni|quick-cut/],
  ['design', /design|impeccable|unslop|interface|dataviz|chart|canvas|artifact|figma|brand-kit|photo|foto|image|imagem|adobe|style-sampling|headshot|portrait/],
  ['docs', /docx|pdf|pptx|xlsx|excel|\bdocs\b|slides|proposta|document|planilha|spreadsheet|google|operations|process|runbook|policy|human-resources|offer|onboarding|interview|task|productivity|status|compliance|vendor|capacity|risk|performance|recruit|comp-|people|org-plan/],
  ['ia', /gemini|claude|code|plugin|config|keybinding|loop|schedule|memory|workflow|security|init|simplify|review|ship|steward|run|setup|morning|usage|browser|computer|import|consolidate/],
]

function categorize(name: string, desc: string): string {
  const bare = name.toLowerCase()
  const text = `${bare} ${desc.toLowerCase()}`
  // Primeiro pelo nome, depois pelo nome com a descrição.
  for (const [key, rule] of CAT_RULES) if (rule.test(bare)) return key
  for (const [key, rule] of CAT_RULES) if (rule.test(text)) return key

  return 'outros'
}

function iconFor(name: string, catKey: string): string {
  const bare = (name.split(':').pop() ?? name).toLowerCase()
  for (const [rule, icon] of SKILL_ICONS) if (rule.test(bare)) return icon

  return catOf(catKey).icon
}

// Uma casinha desenhada: fundo escuro, borda e ícone na cor da categoria,
// contagem de usos no canto e um ponto verde quando a skill é nova.
function slotSvg(icon: string, color: string, bg: string, opts: { size?: number; count?: number; isNew?: boolean; isLit?: boolean; isEmpty?: boolean } = {}): string {
  const size = opts.size ?? SLOT_PX
  const inner = ICONS[icon] ?? ICONS.dot ?? ''
  const scale = (size * 0.6) / 24
  const pad = (size - 24 * scale) / 2
  const frame = opts.isEmpty
    ? `<rect x="1" y="1" width="${size - 2}" height="${size - 2}" rx="6" fill="#141119" stroke="#3a3346" stroke-dasharray="3 3"/>`
    : `<rect x="1" y="1" width="${size - 2}" height="${size - 2}" rx="6" fill="${opts.isLit ? color : bg}" fill-opacity="${opts.isLit ? 0.22 : 1}" stroke="${color}" stroke-opacity="${opts.isLit ? 1 : 0.55}" stroke-width="${opts.isLit ? 1.6 : 1.1}"/>`
  const glyph = opts.isEmpty
    ? ''
    : `<g transform="translate(${pad} ${pad}) scale(${scale})" fill="none" stroke="${color}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${inner}</g>`
  const count = opts.count
    ? `<text x="${size - 3}" y="${size - 3}" text-anchor="end" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="9" font-weight="700" fill="#F1EFE8" stroke="${CARD_BG}" stroke-width="2.5" paint-order="stroke">${opts.count}</text>`
    : ''
  const dot = opts.isNew ? `<circle cx="${size - 5}" cy="5" r="3" fill="#97C459" stroke="${CARD_BG}" stroke-width="1"/>` : ''

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">${frame}${glyph}${count}${dot}</svg>`
}

// Lê `name:` e `description:` do topo de um SKILL.md.
function parseFrontmatter(text: string): { name?: string; desc?: string } {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text)
  if (!m) return {}
  const lines = (m[1] ?? '').split(/\r?\n/)
  const out: { name?: string; desc?: string } = {}
  for (let i = 0; i < lines.length; i++) {
    const kv = /^(name|description):\s*(.*)$/.exec(lines[i] ?? '')
    if (!kv) continue
    let value = (kv[2] ?? '').trim()
    if (value === '' || value === '>' || value === '|' || value === '>-' || value === '|-') {
      const parts: string[] = []
      while (i + 1 < lines.length && /^\s+/.test(lines[i + 1] ?? '')) parts.push((lines[++i] ?? '').trim())
      value = parts.join(' ')
    }
    value = value.replace(/^["']|["']$/g, '').trim()
    if (kv[1] === 'name') out.name = value
    else out.desc = value
  }

  return out
}

function shorten(text: string): string {
  const first = text.split(/(?<=[.!?])\s/)[0] ?? text

  return first.length > 150 ? `${first.slice(0, 147)}…` : first
}

type Found = { desc: string; mtime: number }
const SKIP = new Set(['node_modules', 'references', 'assets', 'scripts', 'examples', 'dist', 'templates', 'evals'])

let building = false

async function walk($: Engine, dir: string, depth: number, into: Map<string, Found>) {
  if (depth < 0) return
  const entries = await $.fs.list(dir).catch((): FsEntry[] => [])
  const skill = entries.find(x => x.name === 'SKILL.md' && x.kind === 'file')
  if (skill) {
    const text = await $.fs.read(`${dir}/SKILL.md`, { length: 8192 }).catch(() => '')
    const fm = parseFrontmatter(typeof text === 'string' ? text : '')
    const name = fm.name || (dir.split(/[\\/]/).pop() ?? '')
    const had = into.get(name)
    if (name && (!had || had.mtime < skill.mtimeMs)) into.set(name, { desc: shorten(fm.desc ?? ''), mtime: skill.mtimeMs })

    return
  }
  for (const x of entries) {
    if (x.kind === 'dir' && !SKIP.has(x.name) && !x.name.startsWith('.')) await walk($, `${dir}/${x.name}`, depth - 1, into)
  }
}

async function buildCatalog($: Engine, cwd: string) {
  if (building) return
  building = true
  try {
    const home = ((await $.env.get('USERPROFILE')) ?? (await $.env.get('HOME')) ?? '').replace(/\\/g, '/')
    const found = new Map<string, Found>()
    const roots = [`${cwd.replace(/\\/g, '/')}/.claude/skills`]
    if (home) roots.push(`${home}/.claude/skills`, `${home}/.claude/plugins`)
    for (const root of roots) await walk($, root, 7, found)

    const usage = await $.session.usage({ breakdown: 'summary' }).catch(() => undefined)
    const listed = usage?.context.breakdown?.skills?.skillFrontmatter ?? []
    const names = listed.length > 0 ? listed.map((x: { name: string }) => x.name) : [...found.keys()]
    const now = await $.clock.now()
    const seen = new Set<string>()
    const list: Skill[] = []
    for (const name of names) {
      if (seen.has(name)) continue
      seen.add(name)
      const info = found.get(name.split(':').pop() ?? name) ?? found.get(name)
      const desc = info?.desc ?? ''
      const key = categorize(name, desc)
      list.push({ name, desc, cat: key, icon: iconFor(name, key), isNew: info ? now - info.mtime < WEEK : false })
    }
    list.sort((a, b) => a.name.localeCompare(b.name))
    if (list.length > 0) {
      await update($, catalog, () => list)
      await $.store.set('catalog', list)
    }
  } finally {
    building = false
  }
}

// Combinação de teclas como texto: "ctrl+shift+k". A ordem é sempre ctrl, shift, meta.
function chordOf(k: { key: string; ctrl?: true; shift?: true; meta?: true }): string {
  const mods = [k.ctrl && 'ctrl', k.shift && 'shift', k.meta && 'meta'].filter(Boolean)
  return [...mods, k.key.toLowerCase()].join('+')
}

// Lê o que a pessoa escreveu ("Ctrl+;", "cmd+k", "alt+s") e devolve no formato de chordOf.
function normalizeChord(text: string): string | null {
  const parts = text.toLowerCase().split('+')
  const key = parts.pop()
  if (!key || parts.length === 0) return null
  const has = (names: string[]) => parts.some(p => names.includes(p))
  if (!parts.every(p => ['ctrl', 'control', 'shift', 'meta', 'cmd', 'command', 'win', 'alt', 'option'].includes(p))) return null
  return chordOf({ key, ctrl: has(['ctrl', 'control']) || undefined, shift: has(['shift']) || undefined, meta: has(['meta', 'cmd', 'command', 'win', 'alt', 'option']) || undefined } as never)
}

function prettyChord(c: string): string {
  return c
    .split('+')
    .map(p => ({ ctrl: 'Ctrl', shift: 'Shift', meta: 'Cmd' })[p] ?? p.toUpperCase())
    .join('+')
}

function describeShortcuts(c: string, text: string): string {
  return [c && prettyChord(c), text].filter(Boolean).join(' ou ')
}

async function saveChord($: Engine, c: string) {
  await update($, chord, () => c)
  await $.store.set('chord', c)
}

async function saveText($: Engine, text: string) {
  await update($, shortcut, () => text)
  await $.store.set('shortcut', text)
}

// Abre ou fecha a barra, guarda a escolha e, ao abrir, lê de novo as skills. Devolve se ficou escondida.
async function toggleBar($: Engine): Promise<boolean> {
  const hidden = await update($, isHidden, h => !h)
  await $.store.set('isHidden', hidden)
  if (!hidden) void buildCatalog($, await $.session.root()).catch(() => undefined)
  return hidden
}

async function useSkill($: Engine, name: string) {
  const box = await $.prompt.read()
  const text = `/${name} `
  await $.prompt.fill(box.text.trim() === '' ? { text, mode: 'replace' } : { text, mode: 'insert' })
}

async function saveFavs($: Engine, change: (list: string[]) => string[]) {
  const list = await update($, favs, all => [...new Set(change(all))].slice(0, MAX_FAVS))
  await $.store.set('favs', list)
}

const toggleFav = ($: Engine, name: string) => saveFavs($, all => (all.includes(name) ? all.filter(n => n !== name) : [...all, name]))

function moveFav($: Engine, name: string, by: number) {
  return saveFavs($, all => {
    const from = all.indexOf(name)
    const to = Math.max(0, Math.min(all.length - 1, from + by))
    if (from < 0 || from === to) return all
    const next = [...all]
    next.splice(from, 1)
    next.splice(to, 0, name)
    return next
  })
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const result = await next(e)
    const stored = await $.store.get('catalog')
    const isCurrent = Array.isArray(stored) && stored.length > 0 && typeof (stored[0] as Skill).icon === 'string'
    if (isCurrent) await update($, catalog, () => stored as Skill[])
    const f = await $.store.get('favs')
    if (Array.isArray(f)) await update($, favs, () => f as string[])
    const u = await $.store.get('uses')
    if (u && typeof u === 'object') await update($, uses, () => u as Record<string, number>)
    const h = await $.store.get('isHidden')
    if (typeof h === 'boolean') await update($, isHidden, () => h)
    const sc = await $.store.get('shortcut')
    if (typeof sc === 'string') await update($, shortcut, () => sc)
    const ch = await $.store.get('chord')
    if (typeof ch === 'string') await update($, chord, () => ch)
    await $.command.register({
      name: 'barra-skills',
      description: 'Mostra ou esconde a barra de skills. "atalho" mostra ou troca os atalhos',
      argumentHint: '[atalho gravar | atalho ctrl+k | atalho ;; | atalho nenhum]',
    })
    void buildCatalog($, e.cwd).catch(() => undefined)

    return result
  })

  on('command.run', { command: 'barra-skills' }, async ($, e) => {
    const m = /^atalho(?:\s+(.*))?$/i.exec(e.args.trim())
    if (m) {
      const wanted = (m[1] ?? '').trim()
      if (!wanted) {
        const both = describeShortcuts(await read($, chord), await read($, shortcut))
        return { text: both ? `Abre e fecha a barra: ${both}. Troque com /barra-skills atalho gravar (aperta a combinação), /barra-skills atalho ctrl+k, /barra-skills atalho ;; ou desligue com /barra-skills atalho nenhum.` : 'Os atalhos estão desligados. Ligue com /barra-skills atalho gravar.' }
      }
      if (/^gravar$/i.test(wanted)) {
        await update($, isRecording, () => true)
        return { text: 'Aperte agora, na caixa do chat, a combinação que vai abrir e fechar a barra: Ctrl ou Cmd junto com outra tecla (ex.: Ctrl+;). Se nada acontecer, o app não repassa essa combinação: escolha outra ou use um atalho digitado, como ;;.' }
      }
      if (/^(nenhum|off|desligar)$/i.test(wanted)) {
        await saveChord($, '')
        await saveText($, '')
        return { text: 'Atalhos desligados. /barra-skills continua abrindo e fechando a barra.' }
      }
      const parsed = normalizeChord(wanted)
      if (parsed) {
        await saveChord($, parsed)
        return { text: `Pronto: ${prettyChord(parsed)} abre e fecha a barra. Se não funcionar no app, use /barra-skills atalho gravar para testar outra combinação.` }
      }
      if (wanted.length > 12 || /\s/.test(wanted)) return { text: 'Use um atalho curto e sem espaços, de até 12 caracteres (ex.: ;;), ou uma combinação como ctrl+k.' }
      await saveText($, wanted)
      return { text: `Pronto: digite ${wanted} na caixa do chat para abrir ou fechar a barra.` }
    }

    const hidden = await toggleBar($)
    return { text: hidden ? 'Barra de skills minimizada. /barra-skills ou o ícone abrem de novo.' : 'Barra de skills aberta e lista atualizada.' }
  })

  // Os atalhos: uma combinação de teclas (Ctrl+;) ou um texto digitado (;;).
  // Os dois abrem ou fecham a barra sem Enter e não deixam nada no texto.
  on('prompt.edit', async ($, e, next) => {
    const k = e.key
    if (k && (k.ctrl || k.meta)) {
      const pressed = chordOf(k)
      if (await read($, isRecording)) {
        await update($, isRecording, () => false)
        await saveChord($, pressed)
        $.ui.toast(`Atalho gravado: ${prettyChord(pressed)} abre e fecha a barra.`)
        return { text: e.text, cursor: e.cursor }
      }
      if (pressed === (await read($, chord))) {
        const hidden = await toggleBar($)
        $.ui.toast(hidden ? `Barra de skills minimizada. ${prettyChord(pressed)} abre de novo.` : 'Barra de skills aberta.')
        return { text: e.text, cursor: e.cursor }
      }
    }

    const sc = await read($, shortcut)
    if (!sc || !e.inputText) return next(e)
    const after = e.text.slice(0, e.start) + e.inputText + e.text.slice(e.end)
    const at = e.start + e.inputText.length
    if (at < sc.length || after.slice(at - sc.length, at) !== sc) return next(e)

    const hidden = await toggleBar($)
    $.ui.toast(hidden ? `Barra de skills minimizada. Digite ${sc} para abrir.` : 'Barra de skills aberta.')
    return { text: after.slice(0, at - sc.length) + after.slice(at), cursor: at - sc.length }
  })

  // Conta cada vez que uma skill roda, pelo / ou pelo Claude.
  on('skill.prompt', async ($, e, next) => {
    const name = e.skill
    const all = await update($, uses, counts => ({ ...counts, [name]: (counts[name] ?? 0) + 1 }))
    await $.store.set('uses', all)

    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)
    const isMini = await read($, isHidden)

    const all = await read($, catalog)
    const favNames = await read($, favs)
    const counts = await read($, uses)
    const typed = await read($, query)
    const q = typed.toLowerCase().trim()
    const c = await read($, cat)
    const width = e.props.bodyColumns
    const sc = describeShortcuts(await read($, chord), await read($, shortcut))

    const byName = new Map(all.map(s => [s.name, s]))
    const usesOf = (s: Skill) => counts[s.name] ?? 0
    const favList = favNames.map(n => byName.get(n)).filter((s): s is Skill => !!s)

    let row2: Skill[]
    let label2 = { icon: 'flame', color: '#F0997B', title: 'Mais usadas', hint: 'As skills que você mais usa, com o número de vezes no canto.' }
    if (q || c) {
      row2 = all.filter(s => (!c || s.cat === c) && (!q || `${s.name} ${s.desc} ${catOf(s.cat).label}`.toLowerCase().includes(q)))
      label2 = c
        ? { icon: catOf(c).icon, color: catOf(c).color, title: catOf(c).label, hint: `${row2.length} skills nesta categoria.` }
        : { icon: 'search', color: '#B4B2A9', title: 'Busca', hint: `${row2.length} skills com "${typed}".` }
    } else {
      const used = all.filter(s => usesOf(s) > 0).sort((a, b) => usesOf(b) - usesOf(a))
      // Sem uso ainda: mostra as novas e depois o resto, para a fileira não ficar vazia.
      row2 = used.length > 0 ? used : [...all].sort((a, b) => Number(b.isNew) - Number(a.isNew))
      if (used.length === 0) label2 = { ...label2, hint: 'Ainda sem contagem: por enquanto, todas as skills, as novas primeiro.' }
    }

    if (e.surface === 'terminal') {
      if (isMini) return next(e)
      // O terminal não desenha SVG: favoritas e a segunda fileira viram botões de texto.
      const { Box, Text, Button } = $.ui.resolve(e)
      const quick = (favList.length > 0 ? favList : row2).slice(0, 12)
      return (
        <Box flexDirection="row" flexWrap="wrap">
          {quick.map(s => (
            <Button key={`q-${s.name}`} plain onPress={() => useSkill($, s.name)}>
              <Text color={catOf(s.cat).color}>{catOf(s.cat).glyph}</Text> {s.name}{'  '}
            </Button>
          ))}
        </Box>
      )
    }

    const { Box, Text, Button, Input, Svg } = $.ui.resolve(e)

    // Um botão por cima de um ícone pequeno, com a caixinha flutuante ao passar o mouse.
    const iconButton = (id: string, icon: string, color: string, size: number, onPress: () => unknown, title: string, hint: string, cardLeft: number, cardTop: number) => (
      <Box key={`ib-${id}`} position="relative">
        <Svg source={slotSvg(icon, color, '#141119', { size })} alt={title} width={size} height={size} />
        <Box position="absolute" top={0} left={0} display="none" hover={{ display: 'flex' }}>
          <Svg source={slotSvg(icon, color, '#141119', { size, isLit: true })} alt={title} width={size} height={size} />
        </Box>
        <Box position="absolute" top={0} left={0}>
          <Button key={id} plain onPress={onPress}>
            {'   '}
          </Button>
        </Box>
        <Box
          position="absolute"
          display="none"
          hover={{ display: 'flex' }}
          top={cardTop}
          left={cardLeft}
          width={34}
          flexDirection="column"
          borderStyle="round"
          borderColor={color}
          backgroundColor={CARD_BG}
          paddingX={1}
        >
          <Text color={color} bold>{title}</Text>
          <Text dimColor maxLines={2}>{hint}</Text>
        </Box>
      </Box>
    )

    // Minimizada: só um ícone pequeno; o clique abre a barra de novo.
    if (isMini) {
      return (
        <Box flexDirection="row">
          {iconButton('abrir', 'hotbar', GOLD, TAB_PX, () => toggleBar($), 'Barra de skills', sc ? `Clique para abrir. Atalho: ${sc}.` : 'Clique para abrir.', 4, -1)}
        </Box>
      )
    }
    const cap = Math.max(4, Math.floor((width - SLOT_COLS) / SLOT_COLS))
    const hasMore = row2.length > cap
    // Com mais skills do que cabem, « e » ocupam a primeira e a última casinha.
    const per = hasMore ? cap - 2 : cap
    const pages = Math.max(1, Math.ceil(row2.length / per))
    const pg = Math.min(await read($, page), pages - 1)
    const shown2 = row2.slice(pg * per, pg * per + per)

    // Caixinha flutuante: aparece só com o mouse em cima da casinha que a contém.
    const card = (color: string, i: number, isUp: boolean, rows: number, body: JSX.Element) => {
      const x = SLOT_COLS + i * SLOT_COLS
      const left = Math.max(-x, Math.min(0, width - CARD_COLS - x - 1))
      return (
        <Box
          position="absolute"
          display="none"
          hover={{ display: 'flex' }}
          top={isUp ? -rows : 2}
          left={left}
          width={CARD_COLS}
          flexDirection="column"
          borderStyle="round"
          borderColor={color}
          backgroundColor={CARD_BG}
          paddingX={1}
        >
          {body}
        </Box>
      )
    }

    const skillSlot = (s: Skill, row: number, i: number) => {
      const k = catOf(s.cat)
      const n = usesOf(s)
      const isFav = favNames.includes(s.name)
      const id = `${row}-${s.name}`
      return (
        <Box key={`s${id}`} position="relative" marginRight={1}>
          <Svg source={slotSvg(s.icon, k.color, k.bg, { count: n, isNew: s.isNew })} alt={s.name} width={SLOT_PX} height={SLOT_PX} />
          <Box position="absolute" top={0} left={0} display="none" hover={{ display: 'flex' }}>
            <Svg source={slotSvg(s.icon, k.color, k.bg, { count: n, isNew: s.isNew, isLit: true })} alt={s.name} width={SLOT_PX} height={SLOT_PX} />
          </Box>
          <Box position="absolute" top={0} left={0}>
            <Button key={`use${id}`} plain onPress={() => useSkill($, s.name)}>
              {'    '}
            </Button>
          </Box>
          {card(
            k.color,
            i,
            row === 1,
            7,
            <Box flexDirection="column">
              <Text color={k.color} bold wrap="truncate-end">{`/${s.name}`}</Text>
              <Text maxLines={2}>{s.desc || 'Sem descrição no SKILL.md.'}</Text>
              <Text dimColor wrap="truncate-end">{`${k.label}${n > 0 ? ` · usada ${n}x` : ''}${s.isNew ? ' · nova' : ''}`}</Text>
              <Box flexDirection="row" gap={1}>
                <Button key={`go${id}`} plain onPress={() => useSkill($, s.name)}>
                  <Text color={k.color}>Usar</Text>
                </Button>
                <Button key={`fav${id}`} plain onPress={() => toggleFav($, s.name)}>
                  <Text color={GOLD}>{isFav ? '☆ Tirar' : '★ Favoritar'}</Text>
                </Button>
                {isFav && row === 0 && (
                  <Button key={`l${id}`} plain onPress={() => moveFav($, s.name, -1)}>
                    <Text dimColor>◀</Text>
                  </Button>
                )}
                {isFav && row === 0 && (
                  <Button key={`r${id}`} plain onPress={() => moveFav($, s.name, 1)}>
                    <Text dimColor>▶</Text>
                  </Button>
                )}
              </Box>
            </Box>,
          )}
        </Box>
      )
    }

    const emptySlot = (i: number) => (
      <Box key={`e${i}`} position="relative" marginRight={1}>
        <Svg source={slotSvg('dot', '#3a3346', '#141119', { isEmpty: true })} alt="vaga" width={SLOT_PX} height={SLOT_PX} />
        {i === 0 &&
          card(
            GOLD,
            i,
            false,
            4,
            <Text dimColor maxLines={2}>Passe o mouse numa skill e clique em ★ Favoritar para ela ficar aqui.</Text>,
          )}
      </Box>
    )

    const rowLabel = (key: string, icon: string, color: string, title: string, hint: string) => (
      <Box key={key} position="relative" marginRight={1} width={4} alignItems="center">
        <Svg source={`<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${ICONS[icon] ?? ''}</svg>`} alt={title} width={20} height={20} />
        {card(
          color,
          -1,
          false,
          4,
          <Box flexDirection="column">
            <Text color={color} bold>{title}</Text>
            <Text dimColor maxLines={2}>{hint}</Text>
          </Box>,
        )}
      </Box>
    )

    const catTab = (key: string, v: Cat, i: number) => {
      const isOn = c === key
      const total = all.filter(s => s.cat === key).length
      const pick = () => update($, cat, cur => (cur === key ? null : key)).then(() => update($, page, () => 0))
      return (
        <Box key={`t-${key}`} position="relative" marginRight={1}>
          <Svg source={slotSvg(v.icon, isOn ? v.color : '#888780', isOn ? v.bg : '#141119', { size: TAB_PX, isLit: isOn })} alt={v.label} width={TAB_PX} height={TAB_PX} />
          <Box position="absolute" top={0} left={0} display="none" hover={{ display: 'flex' }}>
            <Svg source={slotSvg(v.icon, v.color, v.bg, { size: TAB_PX, isLit: true })} alt={v.label} width={TAB_PX} height={TAB_PX} />
          </Box>
          <Box position="absolute" top={0} left={0}>
            <Button key={`cat-${key}`} plain onPress={pick}>
              {'   '}
            </Button>
          </Box>
          {card(
            v.color,
            i + 5,
            false,
            4,
            <Box flexDirection="column">
              <Text color={v.color} bold>{v.label}</Text>
              <Box flexDirection="row" gap={1}>
                <Text dimColor>{`${total} skills`}</Text>
                <Button key={`catgo-${key}`} plain onPress={pick}>
                  <Text color={v.color}>{isOn ? 'Ver todas' : 'Mostrar só estas'}</Text>
                </Button>
              </Box>
            </Box>,
          )}
        </Box>
      )
    }

    // « volta e » avança uma página; na ponta, o botão fica apagado e não faz nada.
    const pager = (dir: -1 | 1, i: number) => {
      const isBack = dir < 0
      const isEdge = isBack ? pg === 0 : pg >= pages - 1
      const color = isEdge ? '#3a3346' : '#B4B2A9'
      const where = `Página ${pg + 1} de ${pages}.`
      const hint = isEdge ? (isBack ? 'Você já está na primeira página.' : 'Você já está na última página.') : isBack ? 'Clique para voltar.' : 'Clique para ver mais.'
      return (
        <Box key={isBack ? 'voltar' : 'mais'} position="relative" marginRight={1}>
          <Svg source={slotSvg(isBack ? 'chevronsLeft' : 'chevrons', color, '#141119')} alt={isBack ? 'voltar' : 'mais'} width={SLOT_PX} height={SLOT_PX} />
          {!isEdge && (
            <Box position="absolute" top={0} left={0} display="none" hover={{ display: 'flex' }}>
              <Svg source={slotSvg(isBack ? 'chevronsLeft' : 'chevrons', color, '#2a2733', { isLit: true })} alt={isBack ? 'voltar' : 'mais'} width={SLOT_PX} height={SLOT_PX} />
            </Box>
          )}
          <Box position="absolute" top={0} left={0}>
            <Button key={isBack ? 'pagina-anterior' : 'pagina-seguinte'} plain onPress={() => update($, page, () => Math.max(0, Math.min(pages - 1, pg + dir)))}>
              {'    '}
            </Button>
          </Box>
          {card('#B4B2A9', i, true, 4, <Text dimColor>{`${where} ${hint}`}</Text>)}
        </Box>
      )
    }

    const catKeys = Object.keys(CATS).filter(k => k !== 'outros' || all.some(s => s.cat === 'outros'))

    return (
      <Box flexDirection="column" rowGap={1}>
        <Box flexDirection="row" alignItems="center">
          <Box width={24} marginRight={1}>
            <Input
              key="busca"
              placeholder="buscar skill"
              value={typed}
              onInput={v => void update($, query, () => v).then(() => update($, page, () => 0))}
              onSubmit={v => void update($, query, () => v)}
            />
          </Box>
          {catKeys.map((k, i) => catTab(k, catOf(k), i))}
          {(q || c) && (
            <Button key="limpar" plain onPress={async () => { await update($, query, () => ''); await update($, cat, () => null) }}>
              <Text dimColor>limpar</Text>
            </Button>
          )}
          <Box flexGrow={1} />
          <Text dimColor>{all.length === 0 ? 'lendo as skills…' : `${all.length} skills `}</Text>
          {iconButton('minimizar', 'minus', '#B4B2A9', 22, () => toggleBar($), 'Minimizar', sc ? `A barra vira um ícone pequeno. Atalho: ${sc}.` : 'A barra vira um ícone pequeno.', -30, 2)}
        </Box>
        <Box flexDirection="row" alignItems="center">
          {rowLabel('l-fav', 'star', GOLD, 'Favoritas', 'Suas skills fixas. Use ★ Favoritar na caixinha de uma skill, e ◀ ▶ para mudar a ordem.')}
          {Array.from({ length: cap }, (_, i) => {
            const s = favList[i]
            return s ? skillSlot(s, 0, i) : emptySlot(i)
          })}
        </Box>
        <Box flexDirection="row" alignItems="center">
          {rowLabel('l-row2', label2.icon, label2.color, label2.title, label2.hint)}
          {hasMore && pager(-1, 0)}
          {shown2.map((s, i) => skillSlot(s, 1, hasMore ? i + 1 : i))}
          {hasMore && pager(1, per + 1)}
        </Box>
      </Box>
    )
  })
}

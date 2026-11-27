import { expect, test } from 'claude-code/testing'
import type { TestBody } from 'claude-code/testing'

const SKILLS = [
  { name: 'earshot', desc: 'Gera e escuta sons', cat: 'audio', icon: 'ear', isNew: true },
  { name: 'pdf', desc: 'Lê e cria PDF', cat: 'docs', icon: 'file', isNew: false },
  { name: 'reel', desc: 'Corta e edita reel', cat: 'video', icon: 'phone', isNew: false },
]

const BAND = {
  plugin: 'barra-de-skills',
  component: 'AbovePrompt',
  requestId: 'band',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: false,
    maxRows: 14,
    bodyColumns: 90,
    scroll: { offset: 0, bodyRows: 13 },
    view: {},
  },
} as const

type On = Parameters<TestBody>[1]

function engine(on: On, saved: Record<string, unknown>, filled: string[], list: unknown[] = SKILLS) {
  on('store.get', (_, e) => ({ value: e.key === 'catalog' ? list : saved[e.key] }))
  on('store.set', (_, e) => {
    saved[e.key] = e.value
    return { value: undefined }
  })
  on('env.get', () => ({ value: undefined }))
  on('fs.list', () => ({ value: [] }))
  on('session.usage', () => ({ value: { context: {} } as never }))
  on('clock.now', () => ({ value: 0 }))
  on('command.register', () => ({ value: { command: 'barra-skills' } }))
  on('prompt.read', () => ({ value: { text: '', cursor: 0 } }))
  on('prompt.fill', (_, e) => {
    filled.push(e.text)
    return { isFilled: true }
  })
  on('session.start', (_, e) => ({ cwd: e.cwd }))
}

test('clicar usa, ★ favorita e ◀ ▶ mudam a ordem', async ($, on) => {
  const saved: Record<string, unknown> = {}
  const filled: string[] = []
  engine(on, saved, filled)

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })

  // A caixinha da skill traz nome, descrição e categoria.
  expect((await ui.find({ type: 'Text', text: /^\/earshot$/ }))?.text).toBe('/earshot')
  expect(await ui.find({ type: 'Text', text: /Gera e escuta sons/ })).toBeDefined()

  // Clique no ícone põe o comando no chat.
  await ui.press({ key: 'use1-earshot' })
  expect(filled).toEqual(['/earshot '])

  // Favoritar duas e trocar a ordem.
  await ui.press({ key: 'fav1-earshot' })
  await ui.press({ key: 'fav1-reel' })
  expect(saved.favs).toEqual(['earshot', 'reel'])
  await ui.press({ key: 'l0-reel' })
  expect(saved.favs).toEqual(['reel', 'earshot'])

  // Tirar das favoritas.
  await ui.press({ key: 'fav0-reel' })
  expect(saved.favs).toEqual(['earshot'])
  await ui.unmount()
})

test('categoria e busca filtram a segunda fileira, e a categoria tem caixinha com o nome', async ($, on) => {
  engine(on, {}, [])

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /^Vídeo e edição$/ })).toBeDefined()

  await ui.press({ key: 'cat-video' })
  expect(await ui.find({ type: 'Button', key: 'use1-reel' })).toBeDefined()
  expect(await ui.find({ type: 'Button', key: 'use1-pdf' })).toBeUndefined()

  await ui.press({ key: 'limpar' })
  await ui.input({ key: 'busca', text: 'pdf', kind: 'change' })
  expect(await ui.find({ type: 'Button', key: 'use1-pdf' })).toBeDefined()
  expect(await ui.find({ type: 'Button', key: 'use1-reel' })).toBeUndefined()
  await ui.unmount()
})

test('desenha em todas as telas', async ($, on) => {
  engine(on, {}, [])
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })

  for (const surface of ['desktop', 'mobile', 'vscode', 'terminal'] as const) {
    const ui = await $.ui.mount({ ...BAND, surface })
    expect(await ui.find({ type: 'Button' })).toBeDefined()
    await ui.unmount()
  }
})

test('« volta e » avança as páginas, sem dar a volta', async ($, on) => {
  const many = Array.from({ length: 40 }, (_, i) => ({
    name: `skill-${String(i).padStart(2, '0')}`,
    desc: 'Teste',
    cat: 'outros',
    icon: 'dot',
    isNew: false,
  }))
  engine(on, {}, [], many)

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  const first = async () => (await ui.findAll({ type: 'Button' })).find(b => b.key?.startsWith('use1-'))?.key

  expect(await first()).toBe('use1-skill-00')
  await ui.press({ key: 'pagina-anterior' })
  expect(await first()).toBe('use1-skill-00')

  await ui.press({ key: 'pagina-seguinte' })
  const second = await first()
  expect(second).not.toBe('use1-skill-00')

  await ui.press({ key: 'pagina-anterior' })
  expect(await first()).toBe('use1-skill-00')

  for (let i = 0; i < 5; i++) await ui.press({ key: 'pagina-seguinte' })
  const last = await first()
  await ui.press({ key: 'pagina-seguinte' })
  expect(await first()).toBe(last)
  await ui.unmount()
})

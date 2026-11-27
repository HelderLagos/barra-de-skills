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

test('o atalho ;; digitado some do texto e abre ou fecha a barra; dá para trocar', async ($, on) => {
  const saved: Record<string, unknown> = {}
  engine(on, saved, [])
  on('session.root', () => ({ value: '/' }))
  on('ui.toast', () => ({ value: undefined }))
  on('prompt.edit', (_, e) => {
    const text = e.text.slice(0, e.start) + e.inputText + e.text.slice(e.end)
    return { text, cursor: e.start + e.inputText.length }
  })

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const type = (text: string, ch: string) =>
    // O kit levanta o evento prompt.edit como o editor faz ao digitar.
    ($.prompt as unknown as { edit: (e: unknown) => Promise<{ text: string }> }).edit({ origin: { kind: 'composer' }, text, cursor: text.length, start: text.length, end: text.length, inputText: ch })

  // Um ; só não faz nada.
  expect((await type('oi', ';')).text).toBe('oi;')
  // O segundo ; completa o atalho: ele some e a barra fecha.
  const box = await type('oi;', ';')
  expect(box.text).toBe('oi')
  expect(saved.isHidden).toBe(true)
  await type('', ';;'.slice(0, 1))
  await type(';', ';')
  expect(saved.isHidden).toBe(false)

  // Trocar o atalho.
  await $.command.run({ command: 'barra-skills', args: 'atalho ºº' } as never)
  expect(saved.shortcut).toBe('ºº')
  expect((await type('a;', ';')).text).toBe('a;;')
  expect((await type('aº', 'º')).text).toBe('a')

  // Desligar.
  await $.command.run({ command: 'barra-skills', args: 'atalho nenhum' } as never)
  expect(saved.shortcut).toBe('')
  expect((await type('aº', 'º')).text).toBe('aºº')
})

test('Ctrl+; abre e fecha; gravar troca a combinação', async ($, on) => {
  const saved: Record<string, unknown> = {}
  engine(on, saved, [])
  on('session.root', () => ({ value: '/' }))
  on('ui.toast', () => ({ value: undefined }))
  on('prompt.edit', (_, e) => ({ text: e.text, cursor: e.cursor }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const press = (key: string, mods: { ctrl?: true; shift?: true; meta?: true }) =>
    ($.prompt as unknown as { edit: (e: unknown) => Promise<{ text: string }> }).edit({
      origin: { kind: 'composer' }, key: { key, ...mods }, text: 'oi', cursor: 2, start: 2, end: 2, inputText: '',
    })

  await press(';', { ctrl: true })
  expect(saved.isHidden).toBe(true)
  await press(';', { ctrl: true })
  expect(saved.isHidden).toBe(false)

  // Combinação escrita no comando.
  await $.command.run({ command: 'barra-skills', args: 'atalho Ctrl+Shift+K' } as never)
  expect(saved.chord).toBe('ctrl+shift+k')
  await press('K', { ctrl: true, shift: true })
  expect(saved.isHidden).toBe(true)

  // Gravar: a próxima combinação com Ctrl vira o atalho, sem abrir nem fechar a barra.
  await $.command.run({ command: 'barra-skills', args: 'atalho gravar' } as never)
  await press('j', { ctrl: true })
  expect(saved.chord).toBe('ctrl+j')
  expect(saved.isHidden).toBe(true)
  await press('j', { ctrl: true })
  expect(saved.isHidden).toBe(false)
})

test('minimizar vira um ícone pequeno, e o clique nele abre de novo', async ($, on) => {
  const saved: Record<string, unknown> = {}
  engine(on, saved, [])
  on('session.root', () => ({ value: '/' }))

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /fecha/ })).toBeUndefined()

  await ui.press({ key: 'minimizar' })
  expect(saved.isHidden).toBe(true)
  expect(await ui.find({ type: 'Button', key: 'use1-earshot' })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: /^Barra de skills$/ })).toBeDefined()

  await ui.press({ key: 'abrir' })
  expect(saved.isHidden).toBe(false)
  expect(await ui.find({ type: 'Button', key: 'use1-earshot' })).toBeDefined()
  await ui.unmount()
})

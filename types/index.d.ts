/** Uma skill da barra, já com categoria e ícone. */
export type Skill = {
  /** O nome como o `/` usa: `reel`, `brand-voice:discover-brand`. */
  name: string
  /** Descrição curta, tirada do SKILL.md. */
  desc: string
  /** Chave da categoria: video, audio, carrossel, roteiro, analise, design, docs, ia, outros. */
  cat: string
  /** Chave do ícone em hooks/icons.ts. */
  icon: string
  /** Instalada ou mudada nos últimos 7 dias. */
  isNew: boolean
}

declare module 'claude-code' {
  interface PluginState {
    'barra-de-skills': {
      catalog: Shaped<Skill[]>
      favs: string[]
      uses: Record<string, number>
      query: string
      cat: string | null
      page: number
      isHidden: boolean
      shortcut: string
      chord: string
      isRecording: boolean
    }
  }
}

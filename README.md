# Barra de skills

Uma barra no estilo de jogo de RPG que fica colada na caixa de escrever do Claude Code. Ela mostra todas as skills que você tem instaladas, cada uma numa casinha com ícone e cor da sua categoria. Assim você vê na hora o que tem à mão, sem decorar nome de comando.

## Para que serve

Quem instala muitas skills esquece o que tem. A barra resolve isso:

- **Linha de cima:** busca e um ícone para cada categoria.
- **Fileira da estrela:** suas favoritas, na ordem que você escolher.
- **Fileira da chama:** as skills que você mais usa, com o número de usos no canto da casinha. A barra conta sozinha toda vez que uma skill roda, seja pelo `/nome`, seja quando o Claude chama a skill.
- **Caixinha flutuante:** passe o mouse em qualquer skill, categoria ou rótulo de fileira para ver o nome e o que é.

Cada skill tem um ícone próprio, desenhado para este mod, na cor da categoria. Skill nova (instalada ou mudada nos últimos 7 dias) ganha um ponto verde no canto.

## Como usar

| Ação | O que acontece |
| --- | --- |
| Passar o mouse numa skill | Abre a caixinha com o `/nome`, a descrição, a categoria e o número de usos |
| Clicar no ícone, ou em **Usar** na caixinha | Coloca `/nome` na caixa do chat, pronto para você completar e enviar |
| **★ Favoritar** na caixinha | A skill vai para a fileira da estrela |
| **◀ ▶** na caixinha de uma favorita | Muda a ordem das favoritas |
| **☆ Tirar** na caixinha de uma favorita | Tira das favoritas |
| Passar o mouse numa categoria | Mostra o nome da categoria e quantas skills ela tem |
| Clicar numa categoria | A fileira de baixo mostra só aquela categoria. Clique de novo, ou em **limpar**, para voltar |
| Digitar na busca | A fileira de baixo mostra só as skills que batem com o texto |
| Clicar em » ou « nas pontas da fileira | Avança ou volta uma página quando há mais skills do que cabem. Na primeira e na última página, o botão da ponta fica apagado |
| `/barra-skills` | Esconde ou mostra a barra e lê de novo as skills instaladas |

### Categorias

| Ícone | Categoria |
| --- | --- |
| claquete | Vídeo e edição |
| nota musical | Áudio |
| cartões | Carrossel e posts |
| lápis | Roteiro e copy |
| gráfico | Análise e pesquisa |
| paleta | Design e imagem |
| documento | Docs e trabalho |
| chip | IA e sistema |
| ponto | Outras |

A categoria sai do nome e da descrição de cada skill, por palavras-chave (`reel`, `carrossel`, `roteiro`, `pdf`…). Se alguma cair no lugar errado, mude a lista `CAT_RULES` em `hooks/register.tsx`. Os ícones estão em `hooks/icons.ts`: `ICONS` guarda os desenhos e `SKILL_ICONS` diz qual ícone cada skill usa.

## Instalar

No terminal do Claude Code:

```
/plugin install barra-de-skills --marketplace HelderLagos/barra-de-skills
```

Ele pergunta se pode adicionar o marketplace: responda `y` e escolha o escopo (o primeiro, de usuário, vale para todas as sessões).

Direto do shell:

```
claude plugin install barra-de-skills --marketplace HelderLagos/barra-de-skills
```

No app desktop, onde o `/plugin` não roda: clique no **+** ao lado da caixa de escrever, depois em **Plugins**, **Add marketplace** com `HelderLagos/barra-de-skills` e, por fim, **Add plugin**.

## Onde ela aparece

- **App desktop, celular e VS Code:** a barra completa, com ícones e caixinhas flutuantes.
- **Terminal:** o terminal não desenha ícones. A barra vira uma fileira de botões com as favoritas (ou as mais usadas).

## O que ela lê e guarda

- Lê o topo (`name` e `description`) dos arquivos `SKILL.md` em `~/.claude/skills`, em `~/.claude/plugins` e na pasta `.claude/skills` do projeto aberto. A lista de skills ativas vem do próprio Claude Code.
- Guarda as favoritas, a contagem de usos e a lista de skills no armazenamento do próprio mod, dentro da sua configuração do Claude Code. Nada sai do seu computador.

## Requisitos

Claude Code com suporte a mods (function hooks). Esse recurso está em acesso antecipado e pode mudar entre versões.

## Licença

MIT. Veja o arquivo `LICENSE`.

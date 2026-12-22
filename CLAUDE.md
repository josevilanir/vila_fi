# vila_fi

Diário em que cada atividade registrada faz a vila crescer; rádio, sons, cenas
e timer são o clima. Hoje o código tem só o ambiente (rádio, sons, vídeo,
Pomodoro), presets, conta e assinatura; diário e vila ainda não existem.
Proposta de 2027: https://claude.ai/artifact/VpTXz3A5Gtqj65ApY3o1t9

Next.js 16 (App Router) + React 19, Tailwind v4, Zustand, Prisma 7 +
PostgreSQL, Stripe, Howler, Vitest e Playwright. Deploy na Vercel.

## Layout

- `app/page.tsx`: landing. `app/app/`: o produto, montado em `components/Hub.tsx`.
- `app/api/v1/`: rotas finas. Validam com Zod (`lib/schemas/`), autenticam com
  `withAuth` (`lib/route-handler.ts`) e respondem com `ok`/`err`
  (`lib/api-response.ts`).
- `services/`: regra de negócio e acesso ao Prisma. Rota nova não importa o
  Prisma; as duas do Stripe que importam são exceção a desfazer.
- `lib/env.ts`: toda variável de servidor passa por aqui e entra também no
  `.env.local.example` e no `ci.yml`.
- `lib/planFeatures.ts`: única fonte do que é grátis e do que é Premium.
- `store/`: estado do cliente em Zustand. `hooks/`: áudio, vídeo e timer.
- `data/`: catálogos de sons, rádios e regras de vídeo.

## Comandos

```
npm run dev
npm test                   # Vitest
npx vitest run <arquivo>   # um arquivo
npm run test:e2e           # Playwright; sobe o dev server sozinho
npm run lint
npm run build
npx prisma migrate dev     # migration nova; nunca editar uma aplicada
```

## Regras do produto

- Não ativar cobrança antes de resolver a licença da rádio (YouTube) e dos sons
  (Freesound) e a privacidade do diário.
- Diário privado por padrão. Texto criptografado no servidor; nunca em log,
  métrica, sala ou cartão compartilhável.
- Humor é dado sensível: exige consentimento explícito.
- Ler, escrever, exportar e excluir a conta são sempre grátis, inclusive depois
  de cancelar o Premium.
- Registrar cabe em 15 segundos. Falhar um dia nunca destrói a vila.
- Fora de 2027: app nativo, IA que lê o diário, rede social de entradas, aulas.

## Convenções

- Texto de interface e mensagem de erro em pt-BR.
- Teste ao lado do arquivo (`x.test.ts`); fluxo de ponta a ponta em `e2e/`.
- Comentário novo só se for diretiva de ferramenta, licença ou `lição
  AAAA-MM-DD` de `tasks/lessons.md`. O porquê vai no nome ou no teste.
- UI nova: ler a skill `frontend-design` antes (lição de 2026-05-30).

## Kit

Seleção e curadoria em `.claude/kit.json`; clone novo: `kit sync <projeto> --apply`.

| tema | skills e agents |
| --- | --- |
| Banco | `prisma-patterns`, `postgres-patterns`, `database-migrations`, `database-reviewer` |
| API e integrações | `api-design`, `backend-patterns`, `api-connector-builder`, `error-handling`, `redis-patterns` |
| Auth, pagamento, privacidade | `security-reviewer` |
| Interface | `frontend-design`, `frontend-patterns`, `frontend-a11y`, `react-patterns`, `react-performance`, `nextjs-developer`, `seo` |
| Testes | `tdd-workflow`, `react-testing`, `e2e-testing` |

Stripe/Pix, PWA e LGPD não têm skill na biblioteca: usar a doc oficial.

## Antes de dizer "pronto"

Os passos do `ci.yml` passando: `npm run lint`, `npm test` e `npm run build`.
O lint tem 9 erros antigos (landing e `useIsMobile`, 2026-12-22): não
acrescentar nenhum e tirar esta linha quando zerar.
Mudou bloqueio, plano ou permissão: conferir contra a API com `curl`, não só
pela tela.

<!-- kit:rules:start -->
## Rules do kit — leitura sob demanda

Não estão carregadas nesta sessão e não foram copiadas para cá: só o índice
abaixo custa tokens. Leia o arquivo quando a tarefa tocar o assunto. A raiz do
kit nesta máquina está em `~/.claude/kit-root`:

```bash
cat "$(cat ~/.claude/kit-root)/library/rules/ecc/common/security.md"
```

| ler quando | arquivo |
| --- | --- |
| TypeScript/JavaScript Coding Style (.ts .tsx .js .jsx) | `<kit-root>/library/rules/ecc/typescript/coding-style.md` |
| TypeScript/JavaScript Hooks (.ts .tsx .js .jsx) | `<kit-root>/library/rules/ecc/typescript/hooks.md` |
| TypeScript/JavaScript Testing (.ts .tsx .js .jsx) | `<kit-root>/library/rules/ecc/typescript/testing.md` |

<!-- gerado por `kit`. Edição à mão é sobrescrita no próximo sync. -->
<!-- kit:rules:end -->

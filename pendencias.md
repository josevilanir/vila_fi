# Pendências

O que falta fazer no Vila Fi, na ordem do roteiro de 2027. O porquê, os preços
e as fontes estão na proposta: https://claude.ai/artifact/VpTXz3A5Gtqj65ApY3o1t9

Uma fase só começa quando o critério da anterior foi atingido. As datas são
uma proposta.

## Decisões que só o dono toma

- [ ] Quais 4 atividades abrem a vila (sugestão: ler, estudar ou trabalhar, mover o corpo, escrever)
- [ ] Idade mínima para criar conta (ECA Digital; conferir com advogado)
- [ ] Orçamento e horas por semana
- [ ] CNPJ: define a conta de pagamento e o acesso ao Pix Automático
- [ ] Domínio vilafi.com: confirmar se é nosso; buscar a marca no INPI
- [ ] Testar o cozyspace, rival mais próximo, antes de começar o diário

## Configurar fora do código, antes de cobrar

- [ ] Vercel: `STRIPE_PRICE_ID_MONTHLY` e novo deploy
- [ ] Stripe: seis eventos do webhook e portal do cliente (ver README)
- [ ] Stripe: cancelar ou marcar `unpaid` ao fim das tentativas de cobrança
- [ ] Compra completa em modo de teste no Stripe real
- [ ] Antes de trocar para a chave real: limpar as assinaturas de teste do banco

## Fase 1: arrumar a casa (jan a fev)

Critério para seguir: licenças por escrito e privacidade pronta.

### Licenças
- [ ] Rádio: player do YouTube visível, com no mínimo 200×200 px
- [ ] Rádio própria, com faixas licenciadas por escrito para app pago
- [ ] Sons: licença comercial do Freesound ou sons próprios; conferir a de cada um dos 10

### Promessas da página
- [ ] Painel com os 10 sons e volume individual (hoje só chuva e lareira têm botão)
- [ ] `public/videos/storm-night.mp4`
- [ ] `public/videos/forest-day.mp4`
- [ ] `public/videos/beach-sunset.mp4`
- [ ] `public/audio/sfx/bell.mp3` (sino do Pomodoro)
- [ ] Pomodoro: notificação, tempos ajustáveis e relógio preciso em segundo plano
- [ ] Tirar da página e do banner, ou entregar: cenas exclusivas, fundo personalizado, widgets extras
- [ ] Landing e README anunciam o plano anual, que não dá para comprar

### Conta e privacidade
- [ ] Recuperação de senha
- [ ] Exportar tudo e excluir a conta
- [ ] Termos de uso e política de privacidade
- [ ] Consentimento explícito para humor
- [ ] Criptografia do texto do diário no servidor: desenho e guarda da chave
- [ ] Métricas de uso, sem conteúdo do diário
- [ ] Limite de tentativas de login compartilhado entre servidores (hoje em memória)

### Pagamento
- [x] Webhook reprocessa evento que falhou
- [x] Premium em teste grátis e em atraso
- [x] Preço definido no servidor e recusa de segunda assinatura
- [x] Aviso na volta do pagamento
- [ ] Limite de chamadas na rota de checkout
- [ ] Duas abas de pagamento antes da primeira compra ainda geram duas assinaturas
- [ ] Duas chamadas simultâneas criam dois clientes no Stripe (`getOrCreateStripeCustomer`)
- [ ] Timeout de 10 s ao criar cliente e sessão no Stripe
- [ ] "Gerenciar assinatura" falha sem mensagem (`UserMenu`)
- [ ] `login()` não carrega a assinatura: o PRO só aparece ao recarregar
- [ ] O aviso "Entre na sua conta" continua na tela depois do login

## Fase 2: beta do diário (mar a abr)

Critério para seguir: 20% ainda registram na 4ª semana, com 3 registros por
semana ou mais. Se não, não lançar o Premium e simplificar o registro.

- [ ] Diário: entradas livres ou com perguntas do dia
- [ ] Registro de atividades pelo timer ou à mão: tipo, duração, humor e etiquetas
- [ ] Vila que cresce, com 4 lugares grátis
- [ ] Calendário e "neste dia"
- [ ] Estatísticas e sequência de dias, sem punição (30 dias no grátis)
- [ ] Projetos e matérias (3 no grátis)
- [ ] Tarefas da sessão
- [ ] Contagem regressiva
- [ ] App instalável (PWA) com lembrete diário
- [ ] Beta fechado com 100 pessoas e conversa com pelo menos 15

## Fase 3: lançar o Premium (mai a jul)

Critério para seguir: 50 pagantes e 1,5% de conversão em 90 dias.

- [ ] Novos preços; anual no cartão ou Pix e passe de 6 meses no Pix
- [ ] 7 dias de Premium sem cartão, oferecidos depois do quinto registro
- [ ] Vila ampliada: mais lugares e decorações
- [ ] Fotos nas entradas (1 por entrada no grátis)
- [ ] Salas ao vivo: públicas grátis, privadas no Premium
- [ ] Cartão da semana, sem expor o texto
- [ ] Cenas, sons e temas sazonais, com cara brasileira
- [ ] Fundo personalizado
- [ ] Mais sons e estações, conforme a licença
- [ ] Link compartilhável com imagem de prévia
- [ ] Páginas em português para busca: diário online, perguntas para journaling, diário de leitura, pomodoro online

## Fase 4: campanhas e retrospectiva (ago a dez)

- [ ] Retrospectiva do ano: resumo grátis, completa no Premium
- [ ] Sons binaurais e 40 Hz, sem prometer efeito na saúde
- [ ] Integração com Notion e Obsidian
- [ ] Campanhas por atividade (Enem, retrospectiva) e criadores pequenos

## Depois de validar

- [ ] Decorações avulsas, assinatura de presente e caderno impresso

Fora de 2027: app nativo, IA que lê o diário, rede social de entradas e aulas.

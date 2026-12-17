# IT Trust Solutions

Portal institucional corporativo e sistema automatizado de captação de propostas e monitoramento de infraestrutura da **IT Trust Solutions** — consultoria estratégica de tecnologia especializada em engenharia de software, aplicativos mobile, RPA/automação, Cloud e Inteligência Artificial.

- **Site em Produção:** [https://www.ittrust.com.br](https://www.ittrust.com.br)
- **URL Canônica (Vercel):** [https://it-trust-solutions-complete.vercel.app](https://it-trust-solutions-complete.vercel.app)
- **Repositório:** [https://github.com/LeandroDuarte28/it-trust-solutions-complete](https://github.com/LeandroDuarte28/it-trust-solutions-complete)
- **Sede:** Av. Paulista, 1106 - Bela Vista, São Paulo - SP, 01310-914
- **Contato:** `contato@ittrust.com.br` • WhatsApp `(11) 92090-0742`

---

## Principais Funcionalidades

### 1. Portal Institucional Corporativo
- **Hero dinâmico** com efeitos de ondas animadas em SVG e contadores animados de indicadores (`Projetos Entregues`, `Satisfação`, `Anos de Experiência`).
- **Quem Somos & Trajetória:** apresentação institucional, Missão, Visão, Valores, linha do tempo (incluindo associação com a ACSP) e vitrine de especialistas (IA, Multi-Cloud e Compliance/Segurança).
- **Soluções:** Sistemas Web Customizados, Aplicativos Mobile, RPA & Automação e Cloud & Integrações.
- **Contato & Localização:** formulário de contato com máscara de telefone, link direto para WhatsApp e Google Maps incorporado apontando para a **Av. Paulista, 1106**.

### 2. Assistente Guiado — *Avaliar Transformação* (Wizard em 4 Etapas)
Modal interativo para qualificação de projetos B2B com barra de progresso e validação por etapa:
1. **Dados da Empresa:** Razão Social/Nome Fantasia, CNPJ (com máscara automática), Nome do Contato e Celular (com máscara automática).
2. **Segmento e Necessidade:** seleção do segmento de mercado e descrição do desafio (mínimo de 100 caracteres com contador dinâmico).
3. **Detalhes do Sistema:** funcionalidades desejadas e regras de negócio.
4. **Tipo de Solução e Confirmação:** seleção de escopo (`Sistema Web`, `Aplicativo Mobile`, `RPA/Automação`), opção de Dashboard/Relatórios, resumo automático e confirmação.
5. **Persistência & Protocolo:** gravação direta via PostgREST na tabela `orcamentos` do **Supabase** e exibição imediata de número de protocolo único (`YYYYMM-XXXX`).

### 3. Monitoramento & Relatórios Automáticos (08:00 AM e 16:00 BRT)
Rotina automatizada executada via **GitHub Actions** todos os dias às **08:00 AM** e **16:00** (Horário de Brasília / UTC-3), enviando um e-mail HTML responsivo (mobile-first) via **Resend** para `tecnologia.duarte@gmail.com` contendo:
- **Saúde do Sistema:** verificação em tempo real de disponibilidade e latência do Site Institucional, Deployment Vercel, Banco de Dados Supabase, API & Auth Supabase, API de E-mail Resend e status oficial das plataformas (**Supabase**, **Vercel**, **GitHub** e **Resend**).
- **Uso do Plano Gratuito (Supabase):** acompanhamento do consumo de Banco de Dados (`500 MB`) e Storage (`1 GB`).
- **Indicadores do Resend (Plano Gratuito):** saúde ao vivo de todos os componentes do Resend (`Single Email`, `General API`, `SMTP`, etc.) e acompanhamento das cotas diária (`100/dia`) e mensal (`3.000/mês`).
- **Indicadores e Fila de Propostas:** totais de propostas (`Total`, `Em Aberto`, `Respondidas`) e cards detalhados de cada orçamento pendente.

### 4. Telemetria de Acesso
- Integração com **Google Analytics 4 (`G-KWF2NR89KL`)** via `gtag.js` no `<head>` de `index.html`.

---

## Arquitetura

```mermaid
graph TD
    Visitor["Visitante / Cliente B2B"] -->|HTTPS| Vercel["Vercel CDN (www.ittrust.com.br)"]
    Vercel -->|HTML5 / CSS3 / Vanilla JS| Browser["Navegador"]
    Browser -->|Eventos & Tráfego| GA4["Google Analytics 4 (G-KWF2NR89KL)"]

    subgraph Captação ["Fluxo de Propostas"]
        Browser -->|Wizard 4 Etapas| Wizard["Avaliar Transformação"]
        Wizard -->|POST REST + apikey| SupabaseAPI["Supabase PostgREST API"]
        SupabaseAPI -->|INSERT + Protocolo| Orcamentos[("Tabela orcamentos")]
    end

    subgraph Monitoramento ["Observabilidade Diária (08:00 e 16:00 BRT)"]
        GHA["GitHub Actions (cron 11:00 e 19:00 UTC)"] -->|node send_report_now.js| Runner["Node.js 22 Runner"]
        Runner -->|Health & Latência| Vercel
        Runner -->|DB, Auth, Storage & RPC| SupabaseAPI
        Runner -->|Status Oficial| Platforms["Status Pages (Supabase, Vercel, GitHub, Resend)"]
        Runner -->|Envio HTML Responsivo| Resend["Resend API"]
        Resend -->|Relatório Diário| Admin["tecnologia.duarte@gmail.com"]
    end
```

---

## Stack Tecnológica e Serviços

| Camada | Tecnologia / Serviço | Finalidade |
| :--- | :--- | :--- |
| **Frontend** | HTML5, CSS3, Vanilla JavaScript, Font Awesome, Google Fonts (`Inter`) | Portal estático leve, responsivo e sem dependências de build |
| **Hospedagem & CDN** | Vercel (deploy contínuo via GitHub) + `wrangler.jsonc` opcional para Cloudflare | Publicação em `www.ittrust.com.br` |
| **Banco de Dados** | Supabase (PostgreSQL + PostgREST + Edge Functions + `pg_cron`) | Persistência da tabela `orcamentos` e RPC de métricas |
| **E-mail Transacional** | Resend (`api.resend.com`) | Disparo dos relatórios automáticos diários |
| **Automação / CI** | GitHub Actions (`.github/workflows/daily-report.yml`) | Agendamento diário às 08:00 AM e 16:00 BRT + disparo manual |
| **Analytics** | Google Analytics 4 (`G-KWF2NR89KL`) | Métricas de visitantes e conversão |

---

## Estrutura do Projeto

```text
ITTrustSolutions/
├── .github/
│   └── workflows/
│       └── daily-report.yml                 # Workflow agendado às 08:00 e 16:00 BRT
├── assets/
│   ├── logo.png                             # Logotipo oficial
│   ├── prof_ia_real.jpg                     # Retrato — Time de IA Especializado
│   ├── prof_cloud_real.jpg                  # Retrato — Profissionais Cloud
│   └── prof_security_real.jpg               # Retrato — Compliance e Segurança
├── supabase/
│   ├── functions/
│   │   └── daily-status-report/
│   │       └── index.ts                     # Edge Function Deno equivalente do relatório
│   └── migrations/
│       ├── 20261020_add_status_and_cron.sql # Coluna status em orcamentos + pg_cron
│       └── 20261203_add_system_usage_rpc.sql# RPC get_system_usage() para uso em MB do DB/Storage
├── .env                                     # Segredos locais (ignorado pelo Git)
├── .gitignore                               # Arquivos excluídos do versionamento
├── index.html                               # Estrutura principal do portal e Wizard modal
├── style.css                                # Identidade visual, animações e responsividade
├── app.js                                   # Máscaras, validações do Wizard e envio ao Supabase
├── send_report_now.js                       # Coleta métricas e dispara o relatório via Resend
├── generate_preview.js                      # Gera pré-visualização local do e-mail sem disparar
├── email-preview.html                       # Último HTML gerado do relatório de status
├── wrangler.jsonc                           # Configuração opcional para Cloudflare Workers Assets
├── DOCUMENTATION.md                         # Documentação técnica estendida e histórico de incidentes
└── README.md                                # Este documento
```

---

## Configuração e Uso Local

### Pré-requisitos
- **Node.js 20+** (recomendado **Node.js 22 LTS**) para os scripts de relatório e pré-visualização.
- Um arquivo `.env` na raiz do projeto (nunca versionado no Git):

```env
RESEND_API_KEY=re_sua_chave_aqui
# Opcional: chave Full Access do Resend para preencher barras exatas de envios diário/mensal
# RESEND_READ_API_KEY=re_sua_chave_full_access
```

### Visualizar o site localmente
Como o site é 100% estático, você pode abrir `index.html` diretamente no navegador ou servir localmente com:

```bash
npx serve .
```

### Gerar pré-visualização do e-mail (sem enviar)
```bash
node generate_preview.js
```
O resultado é salvo em `email-preview.html`.

### Disparar o relatório de monitoramento manualmente
```bash
node send_report_now.js
```

---

## Configuração em Produção

### 1. Secrets no GitHub Actions
No repositório GitHub, acesse **Settings → Secrets and variables → Actions** e configure:
- `RESEND_API_KEY` *(obrigatória)* — chave da API do Resend para disparo dos e-mails.
- `RESEND_READ_API_KEY` *(opcional)* — chave com permissão de leitura (*Full Access*) caso deseje exibir os contadores exatos de envios diários/mensais nas barras do Resend.

### 2. Migrations no Supabase
Execute os scripts de `supabase/migrations/` no **SQL Editor** do projeto Supabase (`kcyxgolqpxyxalxoxvwp`):
1. `20261020_add_status_and_cron.sql` — garante a coluna `status` (`Pendente` / `Respondido`) na tabela `orcamentos` e configura o agendamento `pg_cron`.
2. `20261203_add_system_usage_rpc.sql` — cria a função RPC `get_system_usage()` para exibir no relatório o tamanho real em MB do banco de dados e do Storage.

### 3. Deploy (GitHub + Vercel)
Sempre sincronize as branches `main` e `master` para manter a Vercel e os pipelines alinhados:

```bash
git add .
git commit -m "feat/fix: descricao da alteracao"
git push origin main
git push origin main:master
```

---

## Documentação Complementar
Para detalhes históricos de incidentes resolvidos e especificações adicionais de infraestrutura, consulte [DOCUMENTATION.md](./DOCUMENTATION.md).

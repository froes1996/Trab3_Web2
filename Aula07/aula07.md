# Aula 07 — Serviço de notificações multicanal (Ports and Adapters)

API de notificações multicanal refatorada de um arquivo único (`src/index.ts`) para a arquitetura **Ports and Adapters (Arquitetura Hexagonal)**, preservando 100% do contrato HTTP original e isolando completamente o domínio e os casos de uso de frameworks e bancos de dados.

| Canal      | Comportamento                                                                 |
| ---------- | ----------------------------------------------------------------------------- |
| `fake`     | Armazena a mensagem em uma caixa de entrada em memória (`GET /fake-inbox/:contactId`). |
| `sms`      | Imprime no console e simula falha configurável via `SMS_FAILURE_RATE` no `.env`. |
| `email`    | Imprime no console ou envia via SMTP real (`Nodemailer`) quando configurado.   |
| `whatsapp` | Canal adicionado na Etapa 9 sem alterar nenhuma linha do domínio ou dos casos de uso. |

---

## Como rodar

```bash
cd Aula07/notificacoes
cp .env.example .env
npm install
npm run prisma:migrate    # cria o banco SQLite (dev.db) e gera o Prisma Client
npm run dev               # inicia a API em http://localhost:3007
```

### Modos de execução e testes (Etapas 8 e 9)

* **Modo padrão (SQLite + Prisma):**
  ```bash
  npm run dev
  ```
* **Modo 100% em memória (sem Prisma/SQLite):**
  ```bash
  # Linux / macOS
  PERSISTENCE_MODE=memory npm run dev

  # Windows (PowerShell)
  $env:PERSISTENCE_MODE="memory"; npm run dev
  ```
* **Adaptador primário CLI (envio direto pelo terminal):**
  ```bash
  # Uso: npm run cli -- <contactId> <canal> <mensagem> [assunto]
  $env:PERSISTENCE_MODE="memory"; npm run cli -- 1 whatsapp "Notificação enviada via terminal!"
  ```
* **Suíte de testes em camadas (Domínio, Casos de Uso e API Caixa-Preta):**
  ```bash
  npm test
  ```
* **Build TypeScript:**
  ```bash
  npm run build
  ```

---

## Rotas da API (Contrato Preservado)

| Método | Rota                       | Descrição                                                 |
| ------ | -------------------------- | --------------------------------------------------------- |
| POST   | `/contacts`                | Cria contato (`name`, `email?`, `phone?`, `optOut?`)      |
| GET    | `/contacts`                | Lista contatos                                            |
| GET    | `/contacts/:id`            | Detalhe de um contato                                     |
| POST   | `/notifications`           | Envia (`contactId`, `channels[]`, `message`, `subject?`)  |
| GET    | `/notifications`           | Lista, com filtros `?status=`, `?channel=`, `?contactId=` |
| GET    | `/notifications/:id`       | Detalhe de uma notificação (inclui `contact`)             |
| POST   | `/notifications/:id/retry` | Reenvia uma notificação que falhou (máx. 3 tentativas)    |
| GET    | `/fake-inbox/:contactId`   | Mensagens recebidas pelo canal `fake`                     |

---

## Estrutura de Pastas

```text
notificacoes/
├── prisma/
│   ├── migrations/
│   └── schema.prisma
├── src/
│   ├── domain/                          # NÚCLEO PURO (Zero imports externos)
│   │   ├── entities/
│   │   │   ├── Contact.ts               # Regras de validação de contato e optOut
│   │   │   └── Notification.ts          # Máquina de estados (PENDING/SENT/FAILED) e limite de retry
│   │   ├── errors/
│   │   │   └── DomainError.ts           # Erros semânticos do domínio
│   │   └── services/
│   │       └── ChannelRuleRegistry.ts   # Regras específicas por canal (extensível)
│   ├── application/                     # CASOS DE USO E PORTAS
│   │   ├── ports/
│   │   │   ├── inbound/
│   │   │   │   └── NotificationUseCases.ts
│   │   │   └── outbound/
│   │   │       ├── Clock.ts
│   │   │       ├── ContactRepository.ts
│   │   │       ├── FakeInboxStore.ts
│   │   │       ├── NotificationRepository.ts
│   │   │       └── NotificationSender.ts
│   │   └── use-cases/
│   │       ├── ContactUseCases.ts
│   │       └── NotificationUseCases.ts
│   ├── adapters/                        # ADAPTADORES DE INFRAESTRUTURA
│   │   ├── inbound/                     # Adaptadores Primários (Driving)
│   │   │   ├── cli/
│   │   │   │   └── send-cli.ts
│   │   │   └── http/
│   │   │       └── createHttpApp.ts
│   │   └── outbound/                    # Adaptadores Secundários (Driven)
│   │       ├── persistence/
│   │       │   ├── memory/
│   │       │   │   └── InMemoryRepositories.ts
│   │       │   └── prisma/
│   │       │       └── PrismaRepositories.ts
│   │       └── senders/
│   │           └── ChannelSenders.ts
│   ├── main/
│   │   └── container.ts                 # Composition Root (instancia e conecta dependências)
│   └── index.ts                         # Ponto de entrada HTTP (lê process.env)
├── tests/
│   └── layers.spec.ts                   # Testes de domínio, casos de uso e API caixa-preta
├── prisma.config.ts
├── test.http
└── package.json
```

---

## Arquitetura Hexagonal (Ports and Adapters)

### Diagrama do Hexágono

```mermaid
flowchart LR
    subgraph Driving["Adaptadores Primários (Driving)"]
        HTTP["HTTP REST (Express 5)"]
        CLI["CLI (send-cli.ts)"]
    end

    subgraph Hexagon["Núcleo da Aplicação (Zero Dependências Externas)"]
        subgraph Inbound["Portas de Entrada (Use Cases)"]
            UC1["ContactUseCases"]
            UC2["NotificationUseCases"]
        end

        subgraph Domain["Domínio"]
            Ent1["Contact"]
            Ent2["Notification"]
            Svc["ChannelRuleRegistry"]
        end

        subgraph Outbound["Portas de Saída"]
            P1["ContactRepository"]
            P2["NotificationRepository"]
            P3["NotificationSender"]
            P4["FakeInboxStore / Clock"]
        end
    end

    subgraph Driven["Adaptadores Secundários (Driven)"]
        Prisma["PrismaRepositories (SQLite)"]
        Mem["InMemoryRepositories"]
        Router["CompositeChannelRouter"]
        Ch["Fake / SMS / ConsoleEmail / Nodemailer / WhatsApp"]
    end

    HTTP --> UC1 & UC2
    CLI --> UC1 & UC2

    UC1 & UC2 --> Ent1 & Ent2 & Svc
    UC1 & UC2 --> P1 & P2 & P3 & P4

    Prisma -.-> P1 & P2
    Mem -.-> P1 & P2
    Router -.-> P3
    Router --> Ch
```

### Justificativa da Granularidade das Portas

Separamos as portas de saída de persistência por agregado (`ContactRepository` e `NotificationRepository`) para manter a coesão transacional de cada entidade e evitar interfaces inchadas. Para o envio de mensagens, optamos por uma **única porta de saída (`NotificationSender`)** orientada à intenção de entregar uma notificação, combinada com um roteador composto (`CompositeChannelRouter`) na camada de infraestrutura e um registro extensível de validações no domínio (`ChannelRuleRegistry`). Essa granularidade impede que os casos de uso precisem alterar seus construtores à medida que novos canais surgem (como o `WhatsAppSenderAdapter`), permitindo adicionar novos provedores sem modificar nenhuma linha do domínio ou da aplicação.

### Diagnóstico da Etapa 0: Regras e Divergências Encontradas

No arquivo original (`src/index.ts`), todas as responsabilidades (leitura de `process.env`, validação HTTP, regras de domínio, chamadas ao Prisma e integração com provedores) estavam acopladas em um único arquivo, gerando duplicação entre `POST /notifications` e `POST /notifications/:id/retry` com duas divergências importantes:

1. **Validação de tamanho do SMS (`> 160` caracteres):** Existia na criação (`POST /notifications`), mas havia sido omitida na cópia e cola do reenvio (`POST /notifications/:id/retry`). Na refatoração, a regra foi centralizada no `ChannelRuleRegistry` do domínio.
2. **Tratamento de `optOut` e dados ausentes (`phone`/`email`):** Na criação (`POST /notifications`), o sistema persiste a notificação com `status: "FAILED"` e retorna HTTP `201`; já no reenvio (`POST /notifications/:id/retry`), o sistema bloqueia antes da tentativa e retorna HTTP `422`. Ambos os fluxos agora compartilham a mesma validação de domínio mantendo os respectivos códigos HTTP do contrato original.

---

## Checklist de entrega

- [x] Todas as rotas respondem com os mesmos status e formatos da versão original.
- [x] Domínio e casos de uso não importam `express`, `@prisma/client` nem nada de `node_modules` de infraestrutura.
- [x] Nenhuma regra de negócio está duplicada.
- [x] Existe um único lugar que instancia e conecta as dependências (`src/main/container.ts` + `src/index.ts`).
- [x] Os casos de uso são testáveis sem banco, sem HTTP e sem aleatoriedade.
- [x] Um canal novo (`whatsapp`) foi adicionado sem tocar no domínio nem nos casos de uso.
- [x] Um diagrama (Mermaid) mostra o hexágono, as portas e os adaptadores do projeto final.
- [x] Um parágrafo no README justifica as principais decisões de granularidade das portas.
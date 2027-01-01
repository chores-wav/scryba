# Etapa 2.6 — concorrência e conflitos finais

## Estado inicial

O Desktop já possuía alterações rastreadas e numerosos arquivos novos não rastreados. Foram preservados. O Mobile 2 não contém repositório Git na raiz. O mecanismo Mobile de recibos v3 fazia uma leitura seguida de gravação sem exclusividade transacional, permitindo que duas importações observassem ausência simultaneamente.

## Correções

### Recibos concorrentes

O IndexedDB foi migrado de versão 3 para 4 com a store aditiva `importReceipts`, chaveada por fingerprint e indexada pelo ID do projeto. A transação final agora inclui projetos, dados, blobs e recibos. Ela confirma projeto e recibo atomicamente; uma importação concorrente com o mesmo fingerprint remove apenas seu staging e retorna o projeto já confirmado. O recibo é apagado junto com o projeto.

O fingerprint usa a origem, intenção, caminhos/tamanhos/SHA-256 dos arquivos validados, referências, avisos e completude do manifesto. Pacotes diferentes da mesma origem não colidem; uma reexportação alterada ganha outro fingerprint e cria uma importação independente, sem atualizar um projeto existente automaticamente.

### Recursos binários

O importador comparava referências repetidas contra o IndexedDB antes de gravar em lote. Duas entradas com o mesmo `assetId` viam o armazenamento vazio e a última podia sobrescrever a primeira. Agora também verifica recursos pendentes no lote. Bytes diferentes são gravados sob ID alternativo derivado do SHA-256 completo, com conflito persistente contendo IDs, caminhos e hashes. Bytes iguais para o mesmo `assetId` são gravados uma vez; referências lógicas com IDs diferentes continuam distintas.

### Arrays e exclusões

Arrays de entidades com IDs agora preservam IDs únicos de ambos os lados. Divergências do mesmo ID registram as duas entidades completas; divergências de ordem registram as duas ordens; campos desconhecidos continuam no objeto ativo e nas alternativas. Para arrays compartilhados entre plataformas, presença de um elemento em apenas um snapshot gera `entity-presence-ambiguity`, mantendo o item e deixando explícito que não há informação para distinguir adição de exclusão concorrente.

## Regressões adicionadas

- Duas importações iguais são sincronizadas após ambas observarem a ausência do recibo; confirmam um projeto, um recibo, mesmo ID de retorno e conteúdo persistido.
- Dois pacotes diferentes importados simultaneamente ficam em projetos/recibos distintos.
- Colisão binária do mesmo `assetId` e nome com bytes diferentes preserva e lê os dois blobs por nova conexão IndexedDB; SHA-256 confere. Repetição idempotente não aumenta a quantidade de assets.
- Mesmo hash sob IDs lógicos diferentes mantém as referências distintas.
- Arrays de metas verificam ordem divergente, objetos aninhados, campos futuros e as duas alternativas após persistir.
- Cenários de presença ausente em `writing.chapters` e `planner-goals.goals` cobrem ambos os sentidos de exclusão versus elemento divergente; registram a ambiguidade sem apagar o elemento presente.
- Os quatro fluxos cross-platform completos continuam aprovados.

## Suítes completas

- Desktop: `npm.cmd test` — **56 aprovados, 0 reprovados**.
- Mobile 2: `npm.cmd test` — **55 aprovados, 0 reprovados**.

## Limitações restantes

- O fingerprint é semântico ao inventário: uma reexportação com bytes, referências ou manifesto diferentes é uma operação distinta. Não há identidade de revisão compartilhada no contrato v1.
- A store única de recibos serializa a transação final no IndexedDB. Operações diferentes não compartilham recibo, mas a gravação final pode aguardar outra transação curta.
- Assets com mesmo conteúdo e IDs lógicos diferentes permanecem registros lógicos separados; não foi introduzido armazenamento global content-addressed para deduplicação física, pois isso exigiria alterar APIs de ferramentas e referências.
- Quando duas referências do mesmo `assetId` apontam para conteúdos diferentes e não carregam identidade por elemento referenciador, o binário alternativo e o conflito são preservados, mas não é possível atribuir automaticamente qual entidade deve apontar para qual blob.
- A v1 não possui tombstones. Um item presente em apenas uma plataforma pode significar adição ou exclusão na outra. O código registra ambiguidade e mantém o conteúdo presente; exclusão versus exclusão não deixa evidência observável. Resolução segura requer histórico de operações/tombstones do runtime v2.
- Campos e arrays não reconhecidos sem IDs são preservados em snapshots de conflito, sem merge automático. Resolução de conflitos continua sem interface dedicada.
- Testes usam fake-indexeddb e diretórios temporários; não simulam crash físico, interrupção durante commit no dispositivo nem processos Electron/Android concorrentes.

## Veredito

**APROVADO COM RESSALVAS** para concorrência sequencializada na confirmação Mobile, colisões binárias no lote e cenários de arrays/exclusão explicitamente testados. A ausência de tombstones na v1 impede a resolução segura de exclusões concorrentes. A Etapa 3 só deve começar com runtime v2 que carregue identidade de revisão, operações aplicadas, tombstones e recuperação transacional; transporte Wi-Fi vem depois dessa base.

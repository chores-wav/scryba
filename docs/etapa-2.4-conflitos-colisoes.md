# Etapa 2.4 â€” conflitos, colisÃµes e preservaÃ§Ã£o

## DiagnÃ³stico reproduzido

No Mobile 2, a restauraÃ§Ã£o do sidecar usava o mesmo merge recursivo para mapas com IDs iguais. Isso combinava valores diferentes e mantinha apenas um valor ativo, com registros parciais de conflito. A conversÃ£o de mapas Mobile para o diagrama portÃ¡til Desktop tambÃ©m elimina campos que nÃ£o existem no modelo Desktop. A comparaÃ§Ã£o literal de mapas gerava divergÃªncias artificiais, por exemplo timestamps novos e campos desconhecidos ausentes na projeÃ§Ã£o.

TambÃ©m foi reproduzido o risco de um conflito persistente ganhar novos registros em ciclos por timestamps de conversÃ£o diferentes. A importaÃ§Ã£o Mobile cria um novo ID de armazenamento em toda chamada `copy`/`preserve`, portanto repetir a importaÃ§Ã£o completa cria outro projeto; a arquitetura nÃ£o tem chave persistente de operaÃ§Ã£o para deduplicar essa chamada com seguranÃ§a.

## CorreÃ§Ã£o

Em `SCRYBA MOBILE 2/www/js/project-transfer.js`:

- Para mapas com mesmo ID e conteÃºdo divergente, mantÃ©m a alternativa atual na coleÃ§Ã£o e registra em `transferConflicts` um conflito `map-id-collision` com as duas alternativas completas, seu caminho, ID e `conflictId` determinÃ­stico.
- Deduplica alternativas semanticamente, ignorando apenas timestamps `createdAt`/`updatedAt` para comparaÃ§Ã£o. O conteÃºdo integral e timestamps originais continuam armazenados nas alternativas.
- Consolida conflitos de mapa repetidos por caminho/ID e conjunto de alternativas, evitando crescimento do mesmo registro a cada ciclo.
- Reconhece quando o mapa Desktop Ã© apenas projeÃ§Ã£o parcial do mapa Mobile: se os dados que o diagrama consegue representar coincidem, preserva o mapa completo do sidecar sem classificar perda de extensÃµes como conflito.
- Devolve aviso de importaÃ§Ã£o e integridade parcial quando hÃ¡ conflitos persistentes, mantendo sua identificaÃ§Ã£o posterior no registro `transferConflicts`.

O teste de regressÃ£o importa mapas divergentes com nÃ³s/conexÃµes de mesmo ID, posiÃ§Ãµes, cores, referÃªncias, ordem e campos desconhecidos; lÃª a persistÃªncia por uma nova conexÃ£o IndexedDB, exporta e reimporta, conferindo alternativas e identidade estÃ¡vel do conflito. Os quatro round-trips cross-platform tambÃ©m comparam sidecars, mapas, campos desconhecidos e hashes de mÃ­dia.

## Resultado das suÃ­tes

- Desktop: `npm.cmd test` â€” 56 aprovados, 0 reprovados.
- Mobile 2: `npm.cmd test` â€” 50 aprovados, 0 reprovados.
- Quatro fluxos cross-platform: aprovados apÃ³s a correÃ§Ã£o da comparaÃ§Ã£o de projeÃ§Ã£o de mapas.

## LimitaÃ§Ãµes

- A coleÃ§Ã£o ativa ainda expÃµe uma versÃ£o por ID de mapa. As duas alternativas completas ficam persistidas no conflito para inspeÃ§Ã£o/recuperaÃ§Ã£o futura; nÃ£o hÃ¡ interface para escolher ou resolver a colisÃ£o.
- Cada importaÃ§Ã£o completa cria projeto local novo, mesmo ao repetir o mesmo arquivo e intenÃ§Ã£o. Evitar isso requer identidade estÃ¡vel de operaÃ§Ã£o/pacote e polÃ­tica de correspondÃªncia; deduzir equivalÃªncia apenas pelo projeto de origem poderia ocultar uma importaÃ§Ã£o intencional ou mudanÃ§as locais.
- PersistÃªncia verificada com IndexedDB fake por nova conexÃ£o e Desktop por arquivos temporÃ¡rios. NÃ£o foi simulada queda fÃ­sica do processo ou dispositivo.
- A colisÃ£o de bytes de recurso pelo mesmo `assetId` nÃ£o pode ser gerada de forma determinÃ­stica pelo fluxo pÃºblico atual: o importador nativo cria IDs novos antes de restaurar sidecars. A lÃ³gica preserva bytes divergentes sob um ID sufixado por hash quando encontra um ID jÃ¡ ocupado, mas falta um teste pÃºblico que provoque esse estado sem injetar/alterar o armazenamento durante a transaÃ§Ã£o.
- O merge de entidades genÃ©ricas ainda registra valores conflitantes, mas nÃ£o possui uma semÃ¢ntica por ferramenta abrangente para remoÃ§Ã£o concorrente, ordem significativa e tombstones. NÃ£o se deve interpretar os testes de mapas como aprovaÃ§Ã£o de todos os arrays.

## Veredito

**APROVADO COM RESSALVAS** para colisÃµes de mapas e round-trips v1 testados. A coleÃ§Ã£o ativa mantÃ©m uma alternativa e guarda ambas em um conflito persistente; nÃ£o hÃ¡ resoluÃ§Ã£o automÃ¡tica nem interface de resoluÃ§Ã£o. IdempotÃªncia de importaÃ§Ã£o completa e semÃ¢ntica geral de conflitos continuam pendentes antes de runtime v2/sincronizaÃ§Ã£o.

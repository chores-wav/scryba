# Etapa 2.5 — integridade, conflitos e idempotência

## Implementação

O Mobile 2 agora grava em cada projeto importado um recibo persistente com origem, intenção e fingerprint do conteúdo do pacote. O fingerprint é derivado dos caminhos, tamanhos e SHA-256 do inventário já validado, além de referências, avisos e completude do manifesto. Se o mesmo pacote for importado de novo com a mesma intenção, a operação retorna o projeto existente sem reescrever seus dados. Edições locais permanecem intactas. Recibos guardam avisos de integridade; importações repetidas continuam reportando conflitos e recursos ausentes.

Para mapas divergentes, mantém uma versão na coleção ativa e conserva ambas as alternativas completas em `transferConflicts`. Para mapas cujo diagrama Desktop coincide nos campos representáveis, preserva o mapa Mobile integral do sidecar, inclusive dados desconhecidos. A comparação desconsidera timestamps gerados pela conversão para não criar um conflito artificial em cada ciclo.

## Reprodução e cobertura

- O teste cross-platform anterior esperava que duas importações `copy` do mesmo pacote criassem dois projetos. Isso reproduzia a falta de idempotência; agora espera o mesmo ID local e `idempotent: true`.
- Regressão específica importa dois mapas de mesmo ID com nós, arestas, posições, estilos, referências, ordem e extensões divergentes; verifica ambas as alternativas via uma nova conexão IndexedDB; exporta e importa novamente; confirma que o conflito não se multiplica.
- Reimporta o mesmo pacote após editar um campo local e confirma que a edição é mantida.
- Reimporta pacote com referência ausente e confirma que o resultado continua marcado incompleto.
- Os quatro fluxos cross-platform verificam sidecars, mapas, campos desconhecidos, histórico e hashes de mídia.

## Suítes

- Desktop: `npm.cmd test` — **56/56 aprovados**.
- Mobile 2: `npm.cmd test` — **50/50 aprovados**.

## Limitações

- Duas importações simultâneas do mesmo pacote podem passar pela verificação antes de qualquer uma gravar o recibo e criar dois projetos. A prevenção transacional exigiria registro único de operações no IndexedDB ou coordenação por transação, mudança de armazenamento não feita nesta etapa.
- Repetir pacote byte-equivalente é deduplicado; um pacote reexportado com projeto/manifesto diferente recebe fingerprint distinto e pode criar outro projeto. A identidade de revisão/pacote cross-platform ainda não é parte do contrato v1.
- Uma nova cópia deliberada do mesmo pacote com a mesma intenção também será deduplicada. A interface/API ainda não oferece ação explícita “criar outra cópia mesmo assim”.
- As alternativas de conflito são persistidas e os avisos são apresentados no ato da importação, mas não existe interface posterior para comparar/escolher versões.
- A colisão de `assetId` com bytes divergentes ainda não tem um teste pelo fluxo público; a preparação do projeto cria IDs locais antes de restaurar os sidecars. A lógica existente preserva o binário alternativo com ID derivado do hash quando a colisão ocorre, mas esse caso precisa de uma seam de teste ou operação de merge persistente antes de ser considerado aprovado.
- Semântica de arrays genéricos, remoções concorrentes e tombstones ainda não é uniforme por ferramenta. Conflitos não devem ser resolvidos automaticamente por recência.
- IndexedDB foi validado com fake-indexeddb através de conexão independente e o Desktop com seus testes de arquivos temporários; encerramento abrupto de processo/dispositivo não foi simulado.

## Veredito

**APROVADO COM RESSALVAS** para as colisões de mapas e repetição sequencial do mesmo pacote nos cenários testados. Não representa aprovação de concorrência simultânea, de todos os conflitos em arrays/recursos, nem do runtime v2 ou sincronização em rede.

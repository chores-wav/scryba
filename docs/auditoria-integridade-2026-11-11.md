# Auditoria de integridade — 11/11/2026

## Escopo e estado inicial

Foram inspecionados os fluxos `.scryba` v1, persistência local, sidecars Mobile, recursos referenciados e suítes automatizadas de `SCRYBA DESKTOP` e `SCRYBA MOBILE 2`. O Desktop já continha numerosas alterações rastreadas e arquivos novos não rastreados antes desta auditoria; foram preservados. O Mobile 2 não tem Git na raiz.

## Problemas encontrados e correções

1. **Desktop tratava importação incompleta como integralmente concluída (MÉDIO).** O exportador marcava recursos ausentes e o validador classificava o pacote como `incomplete`, mas o commit retornava apenas `success: true`; a interface registrava e abria o projeto sem comunicar a integridade parcial. O resultado agora inclui `integrity` e `warnings`; a interface avisa explicitamente e a regressão confirma a leitura do projeto persistido após reabertura.
2. **Sidecar Mobile incompleto impedia restaurar todas as ferramentas (ALTO).** `restoreMobileSidecar` retornava antes de processar `tools` quando `assetRefs` não era array. A guarda agora valida o sidecar de ferramentas separadamente, restaura capítulos/histórico e registra incompletude. Arrays `writing.chapters` ausentes também são recuperados no merge.
3. **Referências de recursos do sidecar eram ignoradas sem aviso (ALTO).** Itens malformados e recursos sem arquivo/data URL resolvível agora geram avisos estruturados. O retorno de importação indica `integrity: "incomplete"`, e a interface apresenta essa condição.

## Evidência de testes

- Desktop: `npm.cmd test` — **56/56 aprovados** após as alterações.
- Mobile 2: `npm.cmd test` — **49/49 aprovados** após as alterações.
- Transferências cobertas: Desktop → Mobile 2; Mobile 2 → Desktop; Desktop → Mobile 2 → Desktop; Mobile 2 → Desktop → Mobile 2 com repetição.
- Fixtures cobrem campos desconhecidos, arrays e objetos opacos aninhados, mapas múltiplos, histórico, recursos binários e hashes. Os testes de importação usam diretórios/armazenamentos isolados.
- Novas regressões: importação Desktop incompleta reportada após persistir; sidecar Mobile sem `assetRefs` restaura capítulos/histórico e dados `document.opaque`; referência Mobile ausente gera aviso em vez de descarte silencioso.

## Limites e riscos restantes

- **MÉDIO — colisão entre mapas nativos e sidecar:** há cobertura de múltiplos mapas nos round-trips, mas a suíte não demonstra todos os cenários de mesmo ID com conteúdo divergente e preservação de ambas as alternativas na reabertura.
- **MÉDIO — integridade visual e durabilidade física:** testes exercitam gravação/reabertura em diretórios temporários e IndexedDB falso; não comprovam encerramento abrupto do processo Electron/Android nem falha física do dispositivo.
- **MÉDIO — contrato v2 em runtime:** schemas e testes estruturais v2 existem, mas as aplicações ainda transferem o formato v1; changesets e resolução de conflito não são runtime implementado.
- **BAIXO — relatórios de integridade são locais à importação:** avisos são devolvidos e exibidos no ato, mas não existe painel persistente para consultar avisos após a importação.

## Veredito

**APROVADO COM RESSALVAS** para os fluxos de transferência v1 cobertos pelas suítes. Não constitui aprovação para sincronização em rede ou para runtime `.scryba` v2.

<div align="center">

  # 🔮 Scryba

  **Um santuário digital para criadores de mundos, escritores e mestres de RPG.**

  [![Electron](https://img.shields.io/badge/Electron-30.0+-47A248?style=for-the-badge&logo=electron&logoColor=white)](https://www.electronjs.org/)
  [![Node.js](https://img.shields.io/badge/Node.js-18.x-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
  [![Status](https://img.shields.io/badge/Status-Em_Desenvolvimento-D4AF37?style=for-the-badge)](#)

</div>

---

## 📖 Sobre o Projeto

O **Scryba** é uma aplicação desktop desenvolvida em Electron utilizando de vibe coding, a aplicação é focada em oferecer um ambiente de escrita e organização de campanhas de RPG imersivo, fluido e livre de distrações. Com uma estética inspirada em fanzines obscuros, grimórios e fantasia sombria, ele une a praticidade de um editor modular (estilo Notion) com a atmosfera de um estúdio de escrita místico.

---

## ✨ Funcionalidades Principais

* **🖋️ Editor de Escrita Avançado:** Organização em sessões e capítulos, contagem dinâmica de palavras/caracteres e Modo Foco.
* **📜 Módulo de Worldbuilding:** Criação de fichas de personagens, locais, facções, magias e linhas do tempo.
* **🎲 Suporte a Múltiplos Sistemas:** Identificadores e seletores para D&D 5e, Daggerheart, Ordem Paranormal, Vampiro: A Máscara e mais.
* **🎨 Temas Imersivos Customizáveis:**
  * **Dark Abissal:** Fundo OLED sóbrio focado em ergonomia visual.
  * **Vampire:** Tons de vermelho escuro para atmosferas góticas.
  * **Witchcraft (Bruxaria):** Estética de grimório antigo com tons violeta noturno, detalhes em ouro místico e símbolos lunares.
* **🗺️ Mural de Estética & Moodboard:** Infinite canvas para visualização de referências e organização de ideias.

---

Para baixar o programa acesse as [RELEASES](https://github.com/chores-wav/scryba/releases)

---

## 🛠️ Tecnologias Utilizadas

* **Runtime:** [Electron](https://www.electronjs.org/)
* **Backend Local:** Node.js
* **Frontend:** HTML5, CSS3 Moderno (Glassmorphism, CSS Variables) e JavaScript (ES6+)

---

## 🚀 Como Executar o Projeto

### Pré-requisitos
Certifique-se de ter o [Node.js](https://nodejs.org/) e o **Git** instalados na sua máquina.

### Passo a Passo

1. **Clone o repositório:**
   ```bash
   git clone [https://github.com/chores-wav/scryba.git](https://github.com/chores-wav/scryba.git)

# Atualizações automáticas (Windows)

O instalador NSIS consulta os Releases públicos de `chores-wav/scryba` ao iniciar, baixa versões novas e pede para reiniciar. Para preparar este computador para compilar releases, gere uma chave Ed25519 uma única vez com `npm run updates:keygen`; a chave privada fica em `.secrets/update-private-key.pem`, que é ignorada pelo Git. Preserve essa chave para todas as versões futuras.

`npm run dist:win` gera o instalador sem publicar. Para publicar uma versão no GitHub, configure `GH_TOKEN` com permissão de Releases e rode `npm run dist:win -- --publish always`. O empacotamento Windows não exige certificado Authenticode: a verificação Authenticode do electron-updater fica desativada, mas cada manifesto continua exigindo uma assinatura Ed25519 válida verificada pela chave pública incorporada ao app. Sem Authenticode, o Windows SmartScreen pode exibir avisos de editor desconhecido ou de segurança. A configuração `win.sign` permanece disponível para adoção futura de um certificado OV/EV.

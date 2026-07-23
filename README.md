<p align="center">
  <img src="./public/logo.png" alt="Logo do KahooTomático" width="900">
</p>

<h1 align="center">KahooTomático</h1>

<p align="center">
  Automação para importar perguntas de arquivos CSV ou Excel diretamente no editor de quizzes do Kahoot.
</p>

---

## Sobre o projeto

O **KahooTomático** é uma extensão para Google Chrome, desenvolvida com **Manifest V3**, que automatiza o preenchimento de quizzes no editor do Kahoot.

A ferramenta lê uma planilha local, valida os dados e cria as perguntas automaticamente, reduzindo o trabalho repetitivo de inserir enunciados, alternativas e respostas corretas manualmente.

> O processamento acontece localmente no navegador. Nenhum arquivo é enviado para servidores externos e a extensão não utiliza a API do Kahoot.

## Funcionalidades

1. Lê arquivos `.csv`, `.xlsx`, `.xls` e `.xlsm`.
2. Valida a pergunta, as quatro alternativas e a resposta correta.
3. Exibe uma prévia dos dados antes da importação.
4. Substitui, opcionalmente, a primeira pergunta aberta no editor.
5. Cria novas perguntas pelo fluxo **Adicionar → Quiz**.
6. Preenche o enunciado e as quatro alternativas.
7. Marca automaticamente a alternativa correta.
8. Exibe o progresso da importação.
9. Permite cancelar o processo.
10. Interrompe antes do salvamento para permitir a revisão manual.

## Formato da planilha

A planilha deve utilizar a seguinte estrutura:

| pergunta | opcao1 | opcao2 | opcao3 | opcao4 | correta |
|---|---|---|---|---|---|
| Qual linguagem é executada diretamente no navegador? | Python | JavaScript | C# | SQL | 2 |

A coluna `correta` aceita:

- Número da alternativa: `1`, `2`, `3` ou `4`;
- Letra da alternativa: `A`, `B`, `C` ou `D`;
- Texto exato da alternativa correta.

Cabeçalhos equivalentes também são reconhecidos, como:

- `questão`;
- `enunciado`;
- `alternativa1`;
- `resposta`;
- `gabarito`.

Arquivos de exemplo estão disponíveis na pasta [`templates`](./templates).

## Instalação manual

1. Baixe o arquivo ZIP da versão mais recente na área de **Releases**.
2. Extraia o conteúdo do arquivo.
3. Abra `chrome://extensions` no Google Chrome.
4. Ative o **Modo do desenvolvedor**.
5. Clique em **Carregar sem compactação**.
6. Selecione a pasta extraída da extensão.

## Como usar

1. Acesse o editor em `create.kahoot.it`.
2. Crie um novo Kahoot.
3. Mantenha exatamente uma pergunta aberta no projeto.
4. Clique no ícone do **KahooTomático**.
5. Selecione o arquivo CSV ou Excel.
6. Confira a prévia das perguntas.
7. Mantenha marcada a opção de substituir a primeira pergunta, quando necessário.
8. Clique em **Iniciar importação**.
9. Não interaja com a página enquanto a automação estiver em execução.
10. Revise as perguntas e salve o Kahoot manualmente.

## Versão 0.1.3

Principais melhorias:

- Remoção do fluxo de duplicação de cards;
- Implementação do fluxo **Adicionar → Quiz**;
- Prevenção de perguntas ou alternativas duplicadas;
- Relocalização dos campos após cada renderização do editor;
- Ampliação dos tempos de espera;
- Mensagens de erro mais detalhadas;
- Pré-visualização dos dados antes da importação;
- Indicador de progresso e opção de cancelamento.

## Limitações atuais

- Compatível apenas com perguntas do tipo **Quiz**;
- Cada questão deve possuir quatro alternativas;
- Apenas uma alternativa correta é aceita;
- Não adiciona imagens;
- Não define título ou descrição do Kahoot;
- Não altera o tempo de resposta das questões;
- Não salva o projeto automaticamente;
- Mudanças internas no editor do Kahoot podem exigir a atualização dos seletores em `content.js`.

## Tecnologias utilizadas

- JavaScript;
- HTML;
- CSS;
- Chrome Extension Manifest V3;
- [SheetJS Community Edition](https://sheetjs.com/) para leitura de arquivos Excel.

A licença da biblioteca SheetJS incluída no projeto está disponível em [`lib/XLSX-LICENSE.txt`](./lib/XLSX-LICENSE.txt).

## Estrutura principal

```text
.
├── icons/
├── lib/
├── templates/
├── content.js
├── manifest.json
├── popup.css
├── popup.html
├── popup.js
└── README.md
```

## Segurança e privacidade

- Os arquivos são processados localmente;
- Nenhuma planilha é enviada para servidores externos;
- A extensão solicita acesso somente ao editor `create.kahoot.it`;
- O salvamento final permanece sob controle do usuário.

## Aviso

Este é um projeto independente e não oficial. O **KahooTomático** não possui vínculo, parceria ou afiliação com a Kahoot! ASA.

Os nomes e marcas citados pertencem aos seus respectivos proprietários.

# Kahoot CSV Automator

Extensão Chrome Manifest V3 que preenche automaticamente o editor de quizzes do Kahoot usando um arquivo CSV ou Excel.

## O que a extensão faz

1. Lê um arquivo `.csv`, `.xlsx`, `.xls` ou `.xlsm` localmente.
2. Valida pergunta, quatro alternativas e resposta correta.
3. Substitui o conteúdo da primeira pergunta aberta.
4. Para cada pergunta seguinte, clica em **Adicionar**, escolhe **Quiz** e cria um card novo.
5. Preenche a pergunta e as quatro alternativas sem repetir o texto.
6. Marca a alternativa correta de cada questão.
7. Para ao terminar, permitindo revisão antes de clicar em **Salvar**.

A extensão não envia o arquivo para nenhum servidor e não usa API do Kahoot.

## Correções da versão 0.1.2

- Removido o fluxo de duplicação de cards.
- Implementado o fluxo **Adicionar → Quiz**.
- Removidos eventos sintéticos que podiam repetir a pergunta duas ou três vezes.
- A confirmação dos campos agora relocaliza o editor após cada renderização do Kahoot.
- O tempo de espera foi ampliado e as mensagens de erro mostram o conteúdo encontrado.

## Formato da planilha

| pergunta | opcao1 | opcao2 | opcao3 | opcao4 | correta |
|---|---|---|---|---|---|
| Texto da pergunta | A | B | C | D | 1, 2, 3, 4, A, B, C, D ou o texto exato |

Cabeçalhos equivalentes como `questão`, `enunciado`, `alternativa1` e `gabarito` também são reconhecidos.

## Instalação manual

1. Extraia o arquivo ZIP.
2. Abra `chrome://extensions`.
3. Ative **Modo do desenvolvedor**.
4. Remova ou desative a versão antiga.
5. Clique em **Carregar sem compactação**.
6. Selecione a pasta extraída `kahoot-csv-automator-v0.1.3`.

## Uso

1. Abra um Kahoot novo no editor `create.kahoot.it`.
2. Mantenha exatamente uma pergunta no projeto.
3. Clique no ícone da extensão.
4. Selecione o CSV ou Excel e confira a prévia.
5. Mantenha marcada a opção de substituir a primeira pergunta quando necessário.
6. Clique em **Iniciar importação**.
7. Não interaja com a página enquanto a automação estiver rodando.
8. Revise tudo e salve manualmente.

## Limitações do MVP

- Compatível com perguntas do tipo **Quiz**, quatro alternativas e uma resposta correta.
- A opção para criar a pergunta deve aparecer com o texto **Quiz** no menu do Kahoot.
- Não adiciona imagens, título do Kahoot, descrição ou tempo personalizado.
- Não clica em **Salvar** ao final.
- O Kahoot pode alterar os seletores internos da página. Nesse caso, o arquivo `content.js` deverá ser atualizado.

## Biblioteca incluída

A leitura de arquivos Excel utiliza SheetJS Community Edition (`xlsx`), distribuída com a licença incluída em `lib/XLSX-LICENSE.txt`.

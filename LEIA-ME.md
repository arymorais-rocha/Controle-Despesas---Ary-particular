# Minhas Despesas — como colocar no ar

São 3 etapas: planilha, Apps Script e GitHub. Leva uns 10 minutos.

## 1. Planilha + Apps Script
1. Crie uma planilha nova no Google Sheets, por exemplo "Minhas Despesas".
2. Abra **Extensões > Apps Script**, apague o que estiver escrito e cole o conteúdo inteiro do `Code.gs`.
3. Salve (ícone de disquete). No menu de funções, lá em cima, escolha **configurar** e clique em **Executar**.
   - O Google vai pedir autorização. Clique em *Revisar permissões* > sua conta > *Avançado* > *Acessar (não seguro)* > *Permitir*.
     Isso aparece porque o script é seu e não foi publicado; a autorização é para mexer na planilha e na pasta de anexos do seu Drive.
   - Depois disso aparecem na planilha as abas **Despesas**, **Planos** (já com Casa, Carro, Pessoal / Saúde e Lazer / Assinaturas) e **FixasIgnoradas**.
4. Clique em **Implantar > Nova implantação**, engrenagem > **App da Web**:
   - Executar como: **Eu**
   - Quem pode acessar: **Qualquer pessoa**
5. Clique em **Implantar** e copie a URL que termina em `/exec`.

## 2. index.html
Abra o `index.html` num editor de texto (Bloco de Notas serve), procure `COLE_AQUI_A_URL_DO_APPS_SCRIPT` e troque pela URL copiada (deixe as aspas simples).
O `ACCESS_TOKEN` já está igual nos dois arquivos, não precisa mexer.

## 3. GitHub Pages
1. Crie um repositório novo (ex.: `minhas-despesas`) e envie todos os arquivos desta pasta, **menos** o `Code.gs` (ele só vive no Apps Script).
2. Em **Settings > Pages**, escolha a branch `main` e a pasta `/ (root)`. Em um minuto o endereço fica pronto.
3. No celular, abra o endereço e use *Adicionar à tela de início* para ter o ícone.

## Se mudar o Code.gs depois
Use **Implantar > Gerenciar implantações > lápis > Versão: Nova versão**. Assim a URL continua a mesma.

## Observações
- Os anexos ficam na pasta **Minhas Despesas - Anexos** do seu Google Drive e abrem com a sua conta Google.
- Esta versão não tem tela de senha. Quem tiver o endereço do app consegue abrir. Use um nome de repositório discreto e não divulgue o link.
- Dá pra trazer despesas de outra planilha pelo botão **Importar CSV** (colunas separadas por `;`: Fornecedor; Valor; Plano de contas; Vencimento; Pagamento…). O mais fácil é exportar um CSV pelo próprio app para ver o modelo.

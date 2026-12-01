# Fortress Cave Launcher para Windows

O instalador x64 instala só o launcher Electron. Na primeira abertura, o launcher baixa o pacote separado do jogo, instala os arquivos na pasta local do usuário e abre a campanha. O jogo atualiza sem reinstalar o launcher; o app também atualiza a si próprio pelo `electron-updater`. Saves e versão do jogo ficam na pasta de dados deste usuário.

## Instalação do jogador

1. Abre a página de downloads oficial e baixa `Fortress-Cave-Launcher-Setup-0.1.14.exe`.
2. Abre o instalador, escolhe a pasta e conclui.
3. Na primeira abertura, aguarda o launcher baixar os arquivos do jogo. Depois ele abre a campanha.
4. Em outras aberturas, o launcher compara com os pacotes Windows publicados e baixa só o pacote novo do jogo se houver. Sem internet, abre a última versão já instalada.

## Atualizações separadas

- **Jogo:** consulta as publicações `windows-vX.Y.Z-test` em GitHub Releases; compara a versão local e baixa `Fortress-Cave-Game-X.Y.Z.zip` quando uma versão maior estiver publicada. O launcher guarda a pasta do jogo em `app.getPath('userData')/game` e troca os arquivos com backup, sem apagar localStorage/saves.
- **Launcher:** `electron-updater` verifica o `latest.yml` da pré-release Windows; o pacote do launcher baixa em segundo plano e pergunta antes de reiniciar para instalar. Menu `Launcher` oferece uma verificação manual para jogo e aplicativo.
- O HTML é executado localmente; a página de jogo não recebe acesso às APIs do Node/Electron. Não há pacote offline grande dentro do instalador do launcher.

O instalador inicial é de teste sem certificado comercial; o Windows pode avisar que o publicador é desconhecido. Baixar apenas pela página oficial do GitHub e não desativar o Defender.

## Criar e publicar uma versão

O workflow `.github/workflows/build-windows.yml` roda em `windows-latest`. Inicia manualmente com a nova versão do launcher (por exemplo `0.1.14`), empacota `index.html` + `assets/` em `Fortress-Cave-Game-<versão>.zip`, compila o instalador NSIS x64 e publica os dois na pré-release `windows-v<versão>-test`, junto com `latest.yml` e `.blockmap`. O arquivo `.zip` separado é o pacote que o launcher usa para atualizar o jogo.

A pasta do jogo e os saves ficam neste PC e não se misturam automaticamente com Chrome, APK Android ou outro computador.

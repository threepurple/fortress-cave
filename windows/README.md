# Three Purple Launcher para Windows

A biblioteca desktop da Three Purple mostra os jogos como cartões clicáveis. Fortress Cave abre o jogo atual; Battle draw: ww2 abre seu cartão de projeto com “Em breve / Coming soon”.

## O que é instalado

O instalador x64 instala só o launcher (Electron), não o jogo completo. O Fortress Cave fica num pacote ZIP separado de aproximadamente 3 MiB; na primeira vez que o jogador clica em JOGAR, o launcher baixa os arquivos, verifica se `index.html` e `assets/` chegaram corretamente e abre o jogo. Esse primeiro download exige internet.

As atualizações do jogo são independentes das atualizações da biblioteca. Ao pedir para jogar/verificar o Fortress Cave, o launcher consulta as pré-releases Windows e baixa o ZIP do jogo se a versão publicada for mais nova. Os arquivos locais são trocados com backup; os dados locais do navegador não são removidos. Sem internet, abre a última versão que foi instalada com sucesso.

A própria biblioteca usa `electron-updater` para procurar o `latest.yml`, baixar uma versão nova em segundo plano e perguntar antes de reiniciar. Há verificações manuais no menu Biblioteca e na aba Atualizações.

O pacote do jogo instalado fica sob a pasta de dados do usuário Electron em `game/`; saves são locais e não se misturam automaticamente com Chrome, Android ou outro PC.

## Build e publicação

O workflow `.github/workflows/build-windows.yml` roda em `windows-latest`; inicia manualmente com uma versão de launcher, por exemplo `0.1.15`. Publica:

- `Three-Purple-Launcher-Setup-0.1.15.exe`, `.blockmap` e `latest.yml` para atualizar a biblioteca;
- `Fortress-Cave-Game-0.1.15.zip` para atualizar o jogo separadamente.

O launcher procura pacotes com nomes `Fortress-Cave-Game-X.Y.Z.zip` em releases `windows-vX.Y.Z-test`. Preserve os dois assets numa release de launcher para continuar atualizações futuras.

O instalador é um build de teste sem certificado comercial; o Windows pode avisar que o publicador é desconhecido. Baixar apenas pela página oficial do projeto e nunca mandar chaves/certificados privados para o repositório.

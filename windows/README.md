# Fortress Cave para Windows

Aplicativo desktop x64 instalável. A janela carrega a edição publicada do jogo pela internet e, quando não consegue acessar o site, abre a cópia offline incluída no instalador. O jogo continua HTML/Canvas; a camada desktop não expõe APIs Node para a página.

## Instalação do jogador

1. Acesse a página oficial de download do Fortress Cave.
2. Baixe `Fortress-Cave-Setup-0.1.13.exe` e abra o instalador.
3. Escolha a pasta (se quiser), instale e marque a opção para abrir ao terminar.
4. O jogo também fica no Menu Iniciar e, se escolhido, na área de trabalho.

## Atualizações

O aplicativo verifica versões quando inicia e também no menu `Jogo → Verificar atualizações`. Com atualização disponível, ela baixa em segundo plano e pergunta se o jogador quer reiniciar para instalar agora ou depois. Se escolher depois, instala ao fechar o jogo. A verificação do app é separada da versão online do jogo: a online é carregada sempre que está acessível, e a cópia offline serve de reserva.

Os instaladores iniciais são de teste e não têm certificado comercial de assinatura; o Windows pode exibir um aviso de publicador desconhecido. Baixar apenas pela página oficial do GitHub.

## Criar e publicar uma versão

O workflow `.github/workflows/build-windows.yml` roda em `windows-latest`. Inicia manualmente com `version` (por exemplo `0.1.13`); ele compila o instalador NSIS x64, cria/atualiza a pré-release `windows-v<version>-test` e envia o `.exe`, `.blockmap` e `latest.yml`. Esses arquivos de update do GitHub Releases são usados pelo `electron-updater`.

O build embala a página e a pasta toda `assets/` como reserva offline. Saves continuam no navegador local do app. Não são automaticamente compartilhados com Chrome, com o APK Android ou com outro computador.

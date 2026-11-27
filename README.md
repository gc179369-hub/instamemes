# InstaMemes

Feed vertical estilo Instagram Reels com estética **Black Piano & Liquid Glass**, otimizado para **Smart TVs** (controle remoto / setas do teclado com foco visível e QR Code para celular) e **smartphones** (gestos de swipe vertical com `scroll-snap`).

## Recursos

- **Início (Explorar):** Grade responsiva ordenada do mais recente para o mais antigo, com filtro por pasta/fonte e busca instantânea por nome.
- **Reels (Feed Vertical Infinito):** Player em tela cheia (`100dvh`) com autoplay, loop contínuo, barra de progresso interativa, toque duplo para curtir e atalhos de TV (`↑`/`↓`, `M` som, `L` curtir, `C` comentários, `S` compartilhar, `Esc` voltar).
- **+ Adicionar pela Interface:** Adicione novas pastas do Google Drive (extraindo o ID automaticamente) ou vídeos avulsos (`.mp4` ou links de compartilhamento do Drive) sem alterar o código.
- **Sincronização em Nuvem (Sem Login):** Persistência em tempo real via Firebase Firestore (`folders`, `single_videos`, `likes`, `comments`) com fallback automático para `localStorage` caso nenhuma chave esteja configurada.

---

## Como deixar pastas e vídeos do Google Drive públicos

1. No **Google Drive**, clique com o botão direito na pasta (ou no arquivo `.mp4`) e selecione **Compartilhar**.
2. Em **Acesso geral**, altere de *Restrito* para **Qualquer pessoa com o link** (papel **Leitor**).
3. Copie o link da pasta (`https://drive.google.com/drive/folders/ID`) ou do vídeo (`https://drive.google.com/file/d/ID/view`).

> **Importante:** Para que o player `<video>` consiga reproduzir arquivos diretamente, os vídeos devem estar no formato `.mp4` (H.264/AAC) e compartilhados publicamente como "Qualquer pessoa com o link".

---

## Deploy na Vercel

1. Suba o repositório para o GitHub e importe o projeto na **Vercel**.
2. Em **Settings → Environment Variables**, configure:

### Obrigatório para listar pastas via API oficial do Google Drive
- `GOOGLE_DRIVE_API_KEY`: Sua chave da **Google Drive API v3** (criada no [Google Cloud Console](https://console.cloud.google.com/) com a *Google Drive API* ativada).  
  *(Caso não configure ainda, a rota `/api/memes` entra em modo de demonstração automaticamente).*

### Opcional para sincronização global na nuvem (Firebase Firestore)
- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`
- `VITE_FIREBASE_DATABASE_ID` *(opcional; deixe vazio se usar o banco `(default)`)*

3. Publique as regras do arquivo `firestore.rules` no seu projeto Firebase para liberar leitura/escrita validada das coleções `folders`, `single_videos`, `likes` e `comments` sem exigir autenticação.
4. Faça o **Deploy** — a Vercel executará `npm run build` (`dist/`) e publicará `/api/memes.ts` como Serverless Function automaticamente via `vercel.json`.

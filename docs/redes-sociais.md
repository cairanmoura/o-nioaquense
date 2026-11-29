# Artes para Instagram

Os modelos ficam em `src/scripts/social/motor.ts` e valem para as duas formas de gerar.
Só entram texto e foto da matéria publicada.

| Formato | Tamanho | Modelos |
| --- | --- | --- |
| Post de imagem única | 1080 x 1350 | clássico (papel), foto grande (verde), Plantão (vermelho) |
| Carrossel | 1080 x 1350 | capa, uma lâmina por destaque do Direto ao Ponto (até 5), chamada final para ler no site |
| Story | 1080 x 1920 | clássico, verde, Plantão (com área para o adesivo de link) |
| Reels | 1080 x 1920, 30 s | foto, título e resumo desde o primeiro quadro; faixas verde, branca e vermelha que avançam até a largura total no fim, e uma faixa reta com texto correndo |

## Boca no Trombone

Imagem única, carrossel e Reels com o megafone, o nome da seção e chamada para envio em
`onioaquense.com/mande-sua-noticia`. No Reels a chamada entra aos 23 s. Os modelos são escolhidos
sozinhos quando a matéria veio de um relato (rascunho criado a partir da pista); no
painel há a caixa "Matéria do Boca no Trombone" e no PC a opção `--boca`. O rascunho não copia nome
nem telefone de quem denunciou; confira se o próprio relato cita dados pessoais antes de publicar.

## Transparência

Carrosséis com gráficos, tabelas e fotos em `/admin/redes-transparencia` (ou
`npm run redes:transparencia -- camara --ano 2026`). Os dados vêm da página pública
`/transparencia`. Regras: `docs/diretrizes-transparencia-redes.md`.

## No painel

`/admin/redes` (menu "Redes sociais" ou botão "Artes" em Matérias). Escolha a matéria e o formato,
baixe as imagens e copie a legenda. O Reels é gravado no navegador em tempo real: deixe a tela
visível. Precisa de navegador que grave MP4 (Chrome ou Edge atualizados, Safari no iPhone).

## No PC

```
npm run redes
npm run redes -- <link-da-materia>
npm run redes -- <link-da-materia> --musica trilha.mp3 --inicio 15
```

Os arquivos saem em `redes-saida/<materia>/`. Opções: `--sem-video`, `--saida <pasta>`.
Precisa de `.env` com o Supabase, Edge ou Chrome e ffmpeg. O vídeo leva alguns minutos.

## Música

Use só áudio que o jornal tem direito de usar. Sem arquivo, o vídeo sai mudo e a música é
escolhida na biblioteca do Instagram ao publicar.

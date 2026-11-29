# Artes para Instagram

Os modelos ficam em `src/scripts/social/motor.ts` e valem para as duas formas de gerar.
Só entram texto e foto da matéria publicada.

| Formato | Tamanho | Modelos |
| --- | --- | --- |
| Post de imagem única | 1080 x 1350 | clássico (papel), foto grande (verde), Plantão (vermelho) |
| Carrossel | 1080 x 1350 | capa, uma lâmina por destaque do Direto ao Ponto (até 5), chamada final |
| Story | 1080 x 1920 | clássico, verde, Plantão (com área para o adesivo de link) |
| Reels | 1080 x 1920, 30 s | foto, título e resumo desde o primeiro quadro; só a moldura se move |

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

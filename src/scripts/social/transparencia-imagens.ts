/** Carrega fontes, marcas e fotos oficiais usadas nos carrosseis de transparencia. */
import { carregarImagem, prepararFontes } from '../png-kit';
import { carregarImagens } from './navegador';
import { registrarFotos, type ImagensT } from './transparencia';

export async function carregarMarcas(e: { logo: string; cavaleiro: string }): Promise<Pick<ImagensT, 'logo' | 'cavaleiro'>> {
  await prepararFontes();
  const { imagens } = await carregarImagens({ logoBranca: e.logo, logoVerde: e.logo, cavaleiroBranco: e.cavaleiro, cavaleiroVerde: e.cavaleiro }, null);
  return { logo: imagens.logoBranca as HTMLImageElement, cavaleiro: imagens.cavaleiroBranco as HTMLImageElement };
}

/** `origem` troca o endereco de onde a foto e' lida (o programa de PC envia data URLs). */
export async function carregarFotos(
  marcas: Pick<ImagensT, 'logo' | 'cavaleiro'>,
  pessoas: { slug: string; foto: string }[],
  origem: (foto: string) => string = (foto) => foto,
): Promise<ImagensT> {
  const fotos = new Map(await Promise.all(pessoas.map(async (p) => [p.slug, await carregarImagem(origem(p.foto))] as const)));
  const im: ImagensT = { ...marcas, fotos };
  registrarFotos(im, pessoas);
  return im;
}

const media = (file) => new URL(`${import.meta.env.BASE_URL}media/${file}`, location.origin).href;

export const IMAGERY_ASSETS = {
  coast: { src: media('coast.svg'), width: 1200, height: 800 },
  ledger: { src: media('ledger.svg'), width: 1200, height: 800 },
  table: { src: media('table.svg'), width: 1200, height: 800 },
  sound: { src: media('sound.svg'), width: 1200, height: 800 },
  folio: { src: media('folio.svg'), width: 1200, height: 800 },
};

export const imagerySource = (id) => IMAGERY_ASSETS[id]?.src ?? null;

export function createImage(id, profile) {
  const asset = IMAGERY_ASSETS[id];
  if (!asset) throw new Error('Unknown imagery asset.');
  const image = document.createElement('img');
  image.src = asset.src;
  image.width = asset.width;
  image.height = asset.height;
  image.alt = profile.design.imagery.alt;
  if (asset.photo) image.fetchPriority = 'high';
  return image;
}

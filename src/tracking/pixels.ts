import type { ReadPicture } from '../core/activity';

/**
 * Boils a piece of the camera's picture down to a small grid of greys, for telling whether she
 * moved. It's kept in memory for a moment and nowhere else: the canvas is never in the page.
 */
export function pictureReader(video: HTMLVideoElement): ReadPicture {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d', { willReadFrequently: true });
  return (crop, columns, rows) => {
    const { videoWidth, videoHeight } = video;
    if (!context || videoWidth === 0) return null;
    if (canvas.width !== columns || canvas.height !== rows) {
      canvas.width = columns;
      canvas.height = rows;
    }
    context.imageSmoothingQuality = 'high';
    context.clearRect(0, 0, columns, rows);
    context.drawImage(
      video,
      crop.x * videoWidth,
      crop.y * videoHeight,
      crop.width * videoWidth,
      crop.height * videoHeight,
      0,
      0,
      columns,
      rows,
    );
    const { data } = context.getImageData(0, 0, columns, rows);
    const light = new Uint8Array(columns * rows);
    for (let i = 0; i < light.length; i++) {
      const at = i * 4;
      light[i] = 0.3 * (data[at] ?? 0) + 0.59 * (data[at + 1] ?? 0) + 0.11 * (data[at + 2] ?? 0);
    }
    return light;
  };
}

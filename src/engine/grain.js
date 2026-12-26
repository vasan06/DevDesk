// Paint the original two translucent speckle colours directly into the mat's
// full-resolution pixels, avoiding hundreds of thousands of canvas draw calls.
export function speckle(
  data,
  width,
  height,
  count = 340000,
  random = Math.random,
) {
  const light = [239, 255, 255],
    dark = [0, 23, 24];
  for (let i = 0; i < count; i++) {
    const x = (random() * width) | 0,
      y = (random() * height) | 0;
    const rgb = i % 2 ? light : dark;
    const alpha = i % 2 ? 18 / 255 : 51 / 255;
    for (let dy = 0; dy < 2 && y + dy < height; dy++)
      for (let dx = 0; dx < 2 && x + dx < width; dx++) {
        const p = ((y + dy) * width + x + dx) * 4;
        data[p] += (rgb[0] - data[p]) * alpha;
        data[p + 1] += (rgb[1] - data[p + 1]) * alpha;
        data[p + 2] += (rgb[2] - data[p + 2]) * alpha;
      }
  }
  return data;
}

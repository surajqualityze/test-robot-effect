export type Resolution = 256 | 512 | 1024;
export const brand = new URL("./assets/sr-logo.svg", import.meta.url).href;
export const logoWidth = 0.44;
export function mipBytes(w: number, h: number) {
  let bytes = 0;
  for (;;) {
    bytes += w * h;
    if (w === 1 && h === 1) return bytes;
    w = Math.max(1, w >> 1);
    h = Math.max(1, h >> 1);
  }
}
function allocate(
  gl: WebGL2RenderingContext,
  src: string | null,
  width: Resolution,
) {
  const texture = gl.createTexture();
  if (!texture) throw Error("Texture allocation failed");
  const mask = src === brand;
  const extent = [1, 1];
  let released = false;
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(
    gl.TEXTURE_2D,
    gl.TEXTURE_MIN_FILTER,
    gl.LINEAR_MIPMAP_LINEAR,
  );
  gl.texImage2D(
    gl.TEXTURE_2D,
    0,
    gl.RGBA,
    1,
    1,
    0,
    gl.RGBA,
    gl.UNSIGNED_BYTE,
    null,
  );
  async function upload() {
    if (!src) return 4;
    const image = new Image();
    image.src = src;
    await image.decode();
    if (released || gl.isContextLost()) return 0;
    const stamp = document.createElement("canvas");
    stamp.width = width;
    stamp.height = Math.max(
      1,
      Math.round((width * image.naturalHeight) / image.naturalWidth),
    );
    const ctx = stamp.getContext("2d")!;
    ctx.drawImage(image, 0, 0, width, stamp.height);
    extent[0] = logoWidth;
    extent[1] = (logoWidth * image.naturalHeight) / image.naturalWidth;
    gl.bindTexture(gl.TEXTURE_2D, texture);
    if (mask) {
      const rgba = ctx.getImageData(0, 0, width, stamp.height).data;
      const alpha = new Uint8Array(width * stamp.height);
      for (let i = 0; i < alpha.length; i++) alpha[i] = rgba[i * 4 + 3];
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.R8,
        width,
        stamp.height,
        0,
        gl.RED,
        gl.UNSIGNED_BYTE,
        alpha,
      );
    } else
      gl.texImage2D(
        gl.TEXTURE_2D,
        0,
        gl.RGBA,
        gl.RGBA,
        gl.UNSIGNED_BYTE,
        stamp,
      );
    gl.generateMipmap(gl.TEXTURE_2D);
    return mipBytes(width, stamp.height) * (mask ? 1 : 4);
  }
  const ready = upload();
  // A shader failure can dispose this lease before the decode settles.
  ready.catch(() => {});
  return {
    texture,
    extent,
    mask,
    ready,
    refs: 0,
    free() {
      released = true;
      gl.deleteTexture(texture);
    },
  };
}
type Asset = ReturnType<typeof allocate>;
const cache = new WeakMap<WebGL2RenderingContext, Map<string, Asset>>();
export function loadLogo(
  gl: WebGL2RenderingContext,
  src: string | null = brand,
  width: Resolution = 256,
) {
  const entries = cache.get(gl) ?? new Map<string, Asset>();
  cache.set(gl, entries);
  const key = width + ":" + src;
  const asset = entries.get(key) ?? allocate(gl, src, width);
  entries.set(key, asset);
  asset.refs++;
  let live = true;
  return {
    ...asset,
    dispose() {
      if (!live) return;
      live = false;
      if (!--asset.refs) {
        asset.free();
        entries.delete(key);
      }
    },
  };
}
export type Logo = ReturnType<typeof loadLogo>;

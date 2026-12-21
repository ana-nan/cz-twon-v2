export const acceptedImages = ['image/png','image/jpeg','image/webp'];

// Crop to the same frame used in the preview and strip the original metadata.
export async function prepareImage(file:File, limit:number, ratio=1, maxWidth=200) {
  if (!acceptedImages.includes(file.type) || file.size > 5 * 1024 * 1024)
    throw new Error('请选择 5 MB 以内的 JPG、PNG 或 WebP 图片。');
  const photo = await createImageBitmap(file).catch(()=>{throw new Error('图片读取失败，请换一张图片。');});
  try {
    const w = Math.min(photo.width,photo.height*ratio);
    const h = w/ratio;
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('当前浏览器无法处理图片。');
    for (const scale of [1, .8, .6, .4]) {
      canvas.width = Math.max(1,Math.round(Math.min(w,maxWidth)*scale));
      canvas.height = Math.max(1,Math.round(canvas.width/ratio));
      ctx.fillStyle = '#edf1f6';
      ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(photo,(photo.width-w)/2,(photo.height-h)/2,w,h,0,0,canvas.width,canvas.height);
      const src = canvas.toDataURL('image/jpeg',.87);
      if (src.startsWith('data:image/jpeg;base64,') && src.length<=limit) return src;
    }
    throw new Error('图片处理失败，请换一张图片。');
  } finally { photo.close(); }
}

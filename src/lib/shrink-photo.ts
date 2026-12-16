/** Phone photos are far bigger than the page needs, so shrink them in the browser before upload. */
export async function shrinkPhoto(file: File, maxBytes: number): Promise<Blob> {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height);
  let blob: Blob | null = null;
  for (const quality of [0.88, 0.75, 0.6, 0.4]) {
    blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", quality));
    if (blob && blob.size <= maxBytes) break;
  }
  if (!blob) throw new Error("Could not process photo");
  return blob;
}

import "server-only";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, prune, quantize, simplify, textureCompress, weld } from "@gltf-transform/functions";
import { MeshoptSimplifier } from "meshoptimizer";
import sharp from "sharp";

/** Models arrive at about 50 MB. This brings them down to a size phones can load. */
export async function shrinkModel(bytes: Buffer): Promise<Buffer> {
  await MeshoptSimplifier.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  const model = await io.readBinary(new Uint8Array(bytes));
  await model.transform(
    dedup(),
    weld(),
    simplify({ simplifier: MeshoptSimplifier, ratio: 0.06, error: 0.001 }),
    prune(),
    textureCompress({ encoder: sharp, targetFormat: "webp", resize: [2048, 2048] }),
    quantize(),
  );
  return Buffer.from(await io.writeBinary(model));
}

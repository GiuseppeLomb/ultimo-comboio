// Carregador de modelos partilhado: glTF com geometria meshopt e texturas KTX2 (Basis), as duas saídas de
// tools/pipeline/modelos.mjs. O KTX2 precisa do renderizador para saber que formatos a GPU aceita.
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

let ktx2 = null;
export function gltfLoader(renderer) {
  const l = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  if (renderer) {
    if (!ktx2) ktx2 = new KTX2Loader().setTranscoderPath(new URL('../../vendor/three/addons/libs/basis/', import.meta.url).href).detectSupport(renderer);
    l.setKTX2Loader(ktx2);
  }
  return l;
}

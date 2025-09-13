declare module "image-size" {
  export interface ImageSizeResult {
    width?: number;
    height?: number;
    type?: string;
  }
  function imageSize(input: ArrayBuffer | Buffer | Uint8Array): ImageSizeResult;
  export default imageSize;
}

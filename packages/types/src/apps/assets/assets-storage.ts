import { Readable } from "stream";

export type SaveFileOptions = {
  contentType?: string;
  publicRead?: boolean;
  cacheControl?: string;
  contentDisposition?: string;
};

export interface IAssetsStorage {
  getFile(
    filename: string,
  ): Promise<{ stream: Readable; contentLength: number } | null>;
  saveFile(
    filename: string,
    file: Readable,
    fileLength: number,
    options?: SaveFileOptions,
  ): Promise<void>;
  deleteFile(filename: string): Promise<void>;
  deleteFiles(filenames: string[]): Promise<void>;
  checkExists(filename: string): Promise<boolean>;
  copyFile?(
    sourceFilename: string,
    destFilename: string,
    options?: SaveFileOptions,
  ): Promise<void>;
  getPublicFileUrl?(filename: string): string | null;
}

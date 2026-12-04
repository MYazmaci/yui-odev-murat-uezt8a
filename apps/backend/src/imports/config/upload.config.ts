import { BadRequestException } from '@nestjs/common';
import type { MulterOptions } from '@nestjs/platform-express/multer/interfaces/multer-options.interface';

import { diskStorage } from 'multer';
import { randomUUID } from 'node:crypto';
import { resolve, extname } from 'node:path';

import {
  CSV_MAX_FILE_SIZE,
  CSV_FILE_EXTENSION,
} from '../constants/csv.constants';

// Yüklenen dosyaların saklanacağı ana dizin.
export const UPLOAD_DIRECTORY = resolve(process.cwd(), '../../uploads');

/** Ortama göre dosya yükleme ayarlarını oluşturur. */
export function createCsvUploadOptions(
  directory = UPLOAD_DIRECTORY,
  maxFileSize = CSV_MAX_FILE_SIZE,
): MulterOptions {
  return {
    storage: diskStorage({
      destination: directory,

      /** Dosya çakışmalarını önlemek için UUID üretir. */
      filename: (_request, _file, callback) => {
        callback(null, `${randomUUID()}.csv`);
      },
    }),

    // Dosya boyutunu ve yükleme sayısını sınırlar.
    limits: {
      fileSize: maxFileSize,
      files: 1,
      fields: 0,
    },

    /** Dosyanın CSV uzantısına sahip olduğunu doğrular. */
    fileFilter: (_request, file, callback) => {
      const extension = extname(file.originalname).toLowerCase();

      if (extension !== CSV_FILE_EXTENSION) {
        return callback(
          new BadRequestException('Only CSV files are allowed'),
          false,
        );
      }

      callback(null, true);
    },
  };
}

// Uygulamanın varsayılan dosya yükleme ayarları.
export const csvUploadOptions = createCsvUploadOptions();
